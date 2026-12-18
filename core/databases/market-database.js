<<<<<<< HEAD
/**
 * Market Transaction Database
 * Auditable log of all monetary transactions: purchases, grants, token
 * spends, reversals, Stripe event claims, manual grants, subscriptions.
 *
 * Persistence: saves/db/market.json (BaseDatabase, write-through on every
 * mutating operation). On restart, loadData() restores the full history.
 *
 * Write-before-ack semantics (Req 8.4): every log write happens BEFORE the
 * purchase/grant/spend is acknowledged to the player or to Stripe. The
 * Stripe event claim is recorded before the grant is applied, so a crash
 * between claim and grant can never double-grant (replays short-circuit on
 * the claim, Req 1.4).
 *
 * Record shape (single record type, `type` discriminator):
 *   { id, ts (UTC ISO), accountId, type:
 *       'purchase'|'grant'|'tokenSpend'|'reversal'|'stripeEvent'|
 *       'manualGrant'|'subscription',
 *     amount/quantity, stripeEventId?, invoiceId?, details }
 */

const { BaseDatabase } = require('./base-database');

const RECORD_TYPES = [
    'purchase',
    'grant',
    'tokenSpend',
    'reversal',
    'stripeEvent',
    'manualGrant',
    'subscription'
];

class MarketDatabase extends BaseDatabase {
    constructor(options = {}) {
        const schema = {
            id: { type: 'string', required: true, indexed: true },
            ts: { type: 'string' },          // UTC ISO timestamp
            atMs: { type: 'number' },                        // epoch ms (sorting)
            kind: { type: 'string', indexed: true },         // bridge receipt mirror discriminator
            accountId: { type: 'string', indexed: true },
            type: { type: 'string', indexed: true },
            amount: { type: 'number' },                      // tokens / days / units
            quantity: { type: 'number' },                    // purchased qty
            usdCents: { type: 'number' },                    // exact paid USD in cents
            stripeEventId: { type: 'string', indexed: true },// unique per event
            invoiceId: { type: 'string', indexed: true },
            details: { type: 'object' }
        };

        super('market', schema, options);
    }

    // ─── ID generation ───────────────────────────────────────────────────

    generateTxnId(prefix = 'txn') {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    }

    nowIso() {
        return new Date().toISOString();
    }

    // ─── Core writer ─────────────────────────────────────────────────────

    /**
     * Insert one transaction record. Persists to disk immediately
     * (BaseDatabase.insert → saveData) — i.e. write-before-ack when callers
     * await this before acknowledging.
     */
    async write(record) {
        if (!RECORD_TYPES.includes(record.type)) {
            throw new Error(`Invalid market transaction type: ${record.type}`);
        }
        const id = record.id || this.generateTxnId(record.type);
        const atMs = record.atMs || Date.now();
        const ts = record.ts || this.nowIso();

        const full = {
            id,
            ts,
            atMs,
            accountId: record.accountId || null,
            type: record.type,
            amount: record.amount !== undefined ? record.amount : null,
            quantity: record.quantity !== undefined ? record.quantity : null,
            usdCents: record.usdCents !== undefined ? record.usdCents : null,
            stripeEventId: record.stripeEventId || null,
            invoiceId: record.invoiceId || null,
            details: record.details || {}
        };

        return await this.insert(id, full);
    }

    // ─── Stripe event idempotency (write-BEFORE-ack) ──────────────────────

    /**
     * Has this Stripe event ID already been claimed/processed?
     * Idempotency check (Req 1.4). Only 'stripeEvent' claims count — grant
     * log entries may reference the same event ID for audit without blocking.
     */
    async hasStripeEvent(eventId) {
        if (!eventId) return false;
        const records = this.findByIndex('stripeEventId', eventId, ['admin']);
        return records.some(r => r.type === 'stripeEvent');
    }

    // Design-doc alias
    async hasEvent(eventId) {
        return this.hasStripeEvent(eventId);
    }

    /**
     * Claim a Stripe event ID BEFORE processing (write-ahead). Returns
     * false if the event was already claimed (duplicate — do not process).
     */
    async recordStripeEvent(eventId, at = Date.now()) {
        if (!eventId) throw new Error('recordStripeEvent requires an eventId');
        if (await this.hasStripeEvent(eventId)) return false;
        await this.write({
            type: 'stripeEvent',
            accountId: null,
            stripeEventId: eventId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { claimed: true }
        });
        return true;
    }

    // Design-doc alias
    async recordEvent(eventId, at = Date.now()) {
        return this.recordStripeEvent(eventId, at);
    }

    /**
     * Transactional helper for the webhook layer:
     *   1. claim the event ID first (persisted to disk),
     *   2. run the grant/charge/reversal (which logs its own record),
     *   3. on success return the grant result;
     *      on throw, RELEASE the claim so the event can be reprocessed on
     *      redelivery (at-least-once with claim dedupe).
     *
     * A duplicate event (claim already present) short-circuits with
     * { duplicate: true } and no re-grant.
     */
    async withStripeEvent(eventId, processFn, at = Date.now()) {
        const claimed = await this.recordStripeEvent(eventId, at);
        if (!claimed) {
            return { duplicate: true, ok: true };
        }
        try {
            const result = await processFn();
            return { duplicate: false, ok: true, result };
        } catch (error) {
            // Release the claim so Stripe redelivery can retry
            const records = this.findByIndex('stripeEventId', eventId, ['admin']);
            for (const r of records) {
                if (r.type === 'stripeEvent') await this.delete(r.id);
            }
            throw error;
        }
    }

    // ─── Log helpers ──────────────────────────────────────────────────────

    /** Token bundle purchase (real money). */
    async logPurchase({ accountId, bundleId, quantity, amount, usdCents, stripeEventId, invoiceId, at = Date.now(), details }) {
        return this.write({
            type: 'purchase',
            accountId,
            quantity,
            amount,
            usdCents,
            stripeEventId,
            invoiceId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { bundleId, ...details }
        });
    }

    /** Any grant of tokens / elite days / keys / chests (subscription or otherwise). */
    async logGrant({ accountId, kind, amount, quantity, usdCents, stripeEventId, invoiceId, at = Date.now(), details }) {
        return this.write({
            type: 'grant',
            accountId,
            amount,
            quantity,
            usdCents,
            stripeEventId,
            invoiceId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { kind, ...details }
        });
    }

    /** Subscription payment / tier grant. */
    async logSubscription({ accountId, tier, amount, usdCents, stripeEventId, invoiceId, at = Date.now(), details }) {
        return this.write({
            type: 'subscription',
            accountId,
            amount,
            usdCents,
            stripeEventId,
            invoiceId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { tier, ...details }
        });
    }

    /** Token spend (one of the 22 actions). amount = actionId, receipt in details. */
    async logTokenSpend({ accountId, actionId, receipt, at = Date.now(), details }) {
        return this.write({
            type: 'tokenSpend',
            accountId,
            amount: 1,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { actionId, receipt, ...details }
        });
    }

    // Design-doc alias (world-market.js calls this)
    async logSpend(entry) {
        return this.logTokenSpend(entry);
    }

    /** Refund reversal (full or partial), incl. shortfall. */
    async logReversal({ accountId, kind, amount, shortfall, stripeEventId, at = Date.now(), details }) {
        return this.write({
            type: 'reversal',
            accountId,
            amount,
            stripeEventId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { kind, shortfall, ...details }
        });
    }

    /** Manual admin grant (Req 10.7: adminId, targetId, grantType, amount, ts). */
    async logManualGrant({ adminId, targetId, grantType, amount, at = Date.now(), details }) {
        return this.write({
            type: 'manualGrant',
            accountId: targetId,
            amount,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { adminId, grantType, ...details }
        });
    }

    // ─── Queries ──────────────────────────────────────────────────────────

    /** Most recent transactions (newest first). */
    recentLog(limit = 50) {
        const all = Array.from(this.data.values());
        all.sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
        return all.slice(0, limit);
    }

    async byAccount(accountId, limit = 50) {
        const records = this.findByIndex('accountId', accountId, ['admin']);
        records.sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
        return records.slice(0, limit);
    }

    // Design-doc alias
    async getAccountHistory(accountId, limit = 50) {
        return this.byAccount(accountId, limit);
    }

    /** All log entries for a Stripe event ID (claim + grant audit trail). */
    byStripeEvent(eventId) {
        return this.findByIndex('stripeEventId', eventId, ['admin']);
    }

    /** All entries referencing a Stripe invoice ID. */
    byInvoice(invoiceId) {
        return this.findByIndex('invoiceId', invoiceId, ['admin']);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MarketDatabase, RECORD_TYPES };
}
=======
/**
 * Market Transaction Database
 * Auditable log of all monetary transactions: purchases, grants, token
 * spends, reversals, Stripe event claims, manual grants, subscriptions.
 *
 * Persistence: saves/db/market.json (BaseDatabase, write-through on every
 * mutating operation). On restart, loadData() restores the full history.
 *
 * Write-before-ack semantics (Req 8.4): every log write happens BEFORE the
 * purchase/grant/spend is acknowledged to the player or to Stripe. The
 * Stripe event claim is recorded before the grant is applied, so a crash
 * between claim and grant can never double-grant (replays short-circuit on
 * the claim, Req 1.4).
 *
 * Record shape (single record type, `type` discriminator):
 *   { id, ts (UTC ISO), accountId, type:
 *       'purchase'|'grant'|'tokenSpend'|'reversal'|'stripeEvent'|
 *       'manualGrant'|'subscription',
 *     amount/quantity, stripeEventId?, invoiceId?, details }
 */

const { BaseDatabase } = require('./base-database');

const RECORD_TYPES = [
    'purchase',
    'grant',
    'tokenSpend',
    'reversal',
    'stripeEvent',
    'manualGrant',
    'subscription'
];

class MarketDatabase extends BaseDatabase {
    constructor(options = {}) {
        const schema = {
            id: { type: 'string', required: true, indexed: true },
            ts: { type: 'string' },          // UTC ISO timestamp
            atMs: { type: 'number' },                        // epoch ms (sorting)
            kind: { type: 'string', indexed: true },         // bridge receipt mirror discriminator
            accountId: { type: 'string', indexed: true },
            type: { type: 'string', indexed: true },
            amount: { type: 'number' },                      // tokens / days / units
            quantity: { type: 'number' },                    // purchased qty
            usdCents: { type: 'number' },                    // exact paid USD in cents
            stripeEventId: { type: 'string', indexed: true },// unique per event
            invoiceId: { type: 'string', indexed: true },
            details: { type: 'object' }
        };

        super('market', schema, options);
    }

    // ─── ID generation ───────────────────────────────────────────────────

    generateTxnId(prefix = 'txn') {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    }

    nowIso() {
        return new Date().toISOString();
    }

    // ─── Core writer ─────────────────────────────────────────────────────

    /**
     * Insert one transaction record. Persists to disk immediately
     * (BaseDatabase.insert → saveData) — i.e. write-before-ack when callers
     * await this before acknowledging.
     */
    async write(record) {
        if (!RECORD_TYPES.includes(record.type)) {
            throw new Error(`Invalid market transaction type: ${record.type}`);
        }
        const id = record.id || this.generateTxnId(record.type);
        const atMs = record.atMs || Date.now();
        const ts = record.ts || this.nowIso();

        const full = {
            id,
            ts,
            atMs,
            accountId: record.accountId || null,
            type: record.type,
            amount: record.amount !== undefined ? record.amount : null,
            quantity: record.quantity !== undefined ? record.quantity : null,
            usdCents: record.usdCents !== undefined ? record.usdCents : null,
            stripeEventId: record.stripeEventId || null,
            invoiceId: record.invoiceId || null,
            details: record.details || {}
        };

        return await this.insert(id, full);
    }

    // ─── Stripe event idempotency (write-BEFORE-ack) ──────────────────────

    /**
     * Has this Stripe event ID already been claimed/processed?
     * Idempotency check (Req 1.4). Only 'stripeEvent' claims count — grant
     * log entries may reference the same event ID for audit without blocking.
     */
    async hasStripeEvent(eventId) {
        if (!eventId) return false;
        const records = this.findByIndex('stripeEventId', eventId, ['admin']);
        return records.some(r => r.type === 'stripeEvent');
    }

    // Design-doc alias
    async hasEvent(eventId) {
        return this.hasStripeEvent(eventId);
    }

    /**
     * Claim a Stripe event ID BEFORE processing (write-ahead). Returns
     * false if the event was already claimed (duplicate — do not process).
     */
    async recordStripeEvent(eventId, at = Date.now()) {
        if (!eventId) throw new Error('recordStripeEvent requires an eventId');
        if (await this.hasStripeEvent(eventId)) return false;
        await this.write({
            type: 'stripeEvent',
            accountId: null,
            stripeEventId: eventId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { claimed: true }
        });
        return true;
    }

    // Design-doc alias
    async recordEvent(eventId, at = Date.now()) {
        return this.recordStripeEvent(eventId, at);
    }

    /**
     * Transactional helper for the webhook layer:
     *   1. claim the event ID first (persisted to disk),
     *   2. run the grant/charge/reversal (which logs its own record),
     *   3. on success return the grant result;
     *      on throw, RELEASE the claim so the event can be reprocessed on
     *      redelivery (at-least-once with claim dedupe).
     *
     * A duplicate event (claim already present) short-circuits with
     * { duplicate: true } and no re-grant.
     */
    async withStripeEvent(eventId, processFn, at = Date.now()) {
        const claimed = await this.recordStripeEvent(eventId, at);
        if (!claimed) {
            return { duplicate: true, ok: true };
        }
        try {
            const result = await processFn();
            return { duplicate: false, ok: true, result };
        } catch (error) {
            // Release the claim so Stripe redelivery can retry
            const records = this.findByIndex('stripeEventId', eventId, ['admin']);
            for (const r of records) {
                if (r.type === 'stripeEvent') await this.delete(r.id);
            }
            throw error;
        }
    }

    // ─── Log helpers ──────────────────────────────────────────────────────

    /** Token bundle purchase (real money). */
    async logPurchase({ accountId, bundleId, quantity, amount, usdCents, stripeEventId, invoiceId, at = Date.now(), details }) {
        return this.write({
            type: 'purchase',
            accountId,
            quantity,
            amount,
            usdCents,
            stripeEventId,
            invoiceId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { bundleId, ...details }
        });
    }

    /** Any grant of tokens / elite days / keys / chests (subscription or otherwise). */
    async logGrant({ accountId, kind, amount, quantity, usdCents, stripeEventId, invoiceId, at = Date.now(), details }) {
        return this.write({
            type: 'grant',
            accountId,
            amount,
            quantity,
            usdCents,
            stripeEventId,
            invoiceId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { kind, ...details }
        });
    }

    /** Subscription payment / tier grant. */
    async logSubscription({ accountId, tier, amount, usdCents, stripeEventId, invoiceId, at = Date.now(), details }) {
        return this.write({
            type: 'subscription',
            accountId,
            amount,
            usdCents,
            stripeEventId,
            invoiceId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { tier, ...details }
        });
    }

    /** Token spend (one of the 22 actions). amount = actionId, receipt in details. */
    async logTokenSpend({ accountId, actionId, receipt, at = Date.now(), details }) {
        return this.write({
            type: 'tokenSpend',
            accountId,
            amount: 1,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { actionId, receipt, ...details }
        });
    }

    // Design-doc alias (world-market.js calls this)
    async logSpend(entry) {
        return this.logTokenSpend(entry);
    }

    /** Refund reversal (full or partial), incl. shortfall. */
    async logReversal({ accountId, kind, amount, shortfall, stripeEventId, at = Date.now(), details }) {
        return this.write({
            type: 'reversal',
            accountId,
            amount,
            stripeEventId,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { kind, shortfall, ...details }
        });
    }

    /** Manual admin grant (Req 10.7: adminId, targetId, grantType, amount, ts). */
    async logManualGrant({ adminId, targetId, grantType, amount, at = Date.now(), details }) {
        return this.write({
            type: 'manualGrant',
            accountId: targetId,
            amount,
            atMs: at,
            ts: new Date(at).toISOString(),
            details: { adminId, grantType, ...details }
        });
    }

    // ─── Queries ──────────────────────────────────────────────────────────

    /** Most recent transactions (newest first). */
    recentLog(limit = 50) {
        const all = Array.from(this.data.values());
        all.sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
        return all.slice(0, limit);
    }

    async byAccount(accountId, limit = 50) {
        const records = this.findByIndex('accountId', accountId, ['admin']);
        records.sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
        return records.slice(0, limit);
    }

    // Design-doc alias
    async getAccountHistory(accountId, limit = 50) {
        return this.byAccount(accountId, limit);
    }

    /** All log entries for a Stripe event ID (claim + grant audit trail). */
    byStripeEvent(eventId) {
        return this.findByIndex('stripeEventId', eventId, ['admin']);
    }

    /** All entries referencing a Stripe invoice ID. */
    byInvoice(invoiceId) {
        return this.findByIndex('invoiceId', invoiceId, ['admin']);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MarketDatabase, RECORD_TYPES };
}
>>>>>>> origin/main
