"use strict";
/**
 * server/payments/stripe-webhooks.js
 * Webhook router for the Market / Elite Tokens feature.
 *
 * Handles POST /api/payments/webhook (mounted in server.js with express.raw
 * before session middleware so the raw body bytes reach here intact).
 *
 * Flow (Algorithm 5, design §Components/5):
 *   1. Verify HMAC-SHA256 signature — fail → 200 + log rejection, zero state change (Req 1.3).
 *   2. Check event-id idempotency via marketDb.hasStripeEvent — duplicate → 200 (Req 1.4).
 *   3. Claim the event ID via marketDb.recordStripeEvent BEFORE dispatch (write-before-ack).
 *   4. Dispatch to the appropriate MarketManager method inside world.transact.
 *   5. Return { ok, eventId, type, result } to the caller (server.js replies 200).
 *
 * Supported event types (Req 1.5):
 *   checkout.session.completed  — bundle purchase OR first sub month
 *   invoice.paid                — subscription renewal (bronze/silver/gold)
 *   invoice.payment_failed      — log only; elite stands until expiry (Req 2.7)
 *   customer.subscription.created — subscription record book-keeping
 *   customer.subscription.deleted — cancel; no expiry change (Req 2.5)
 *   charge.refunded             — Algorithm 4 token reversal (Req 1.8/1.9)
 *   <anything else>             — 200 ack + log "unhandled:<type>" (Req 1.5)
 *
 * Feature: market-elite-tokens, task 6.2
 * Requirements: 1.3–1.9, 2.1–2.9
 */

const { StripeApi } = require('./stripe-api');
const { saveAccount } = require('../../core/data-persistence');

class StripeWebhooks {
  /**
   * @param {Object} world - the World singleton (server/world.js)
   */
  constructor(world) {
    this.world = world;
  }

  // ─── Dependency helpers ───────────────────────────────────────────────────

  /** Market Transaction Database, resolved from world.marketDb. */
  _marketDb() {
    return this.world && this.world.marketDb ? this.world.marketDb : null;
  }

  /** MarketManager, resolved from world.marketMgr. */
  _marketMgr() {
    return this.world && this.world.marketMgr ? this.world.marketMgr : null;
  }

  /**
   * Account record from world.state.accounts, with lazy monetary-field init.
   * Returns null when not found.
   */
  _account(accountId) {
    const account =
      this.world &&
      this.world.state &&
      this.world.state.accounts &&
      this.world.state.accounts[accountId]
        ? this.world.state.accounts[accountId]
        : null;
    if (!account) return null;
    // Ensure monetary fields are present (Req 8.2 — lazy migration).
    // AccountDatabase.ensureMarketFields is available on world.accountDb;
    // fall back to inline init so the webhook layer is not coupled to it.
    if (this.world.accountDb && typeof this.world.accountDb.ensureMarketFields === 'function') {
      this.world.accountDb.ensureMarketFields(account);
    } else {
      account.tokens ??= 0;
      account.purchasedCounter ??= 0;
      account.negativeTokenBalance ??= 0;
      account.goldStreakMonths ??= 0;
      account.lastGoldInvoiceAt ??= null;
      account.lifetimeSpendUsdCents ??= 0;
      account.elite ??= { expiresAt: 0, tenureDays: 0, tier: null, cosmeticPrefs: null };
      account.subscription ??= { tier: null, stripeSubscriptionId: null, stripeCustomerId: null, status: null };
    }
    return account;
  }

  // ─── Public entry point ───────────────────────────────────────────────────

  /**
   * Handle one incoming Stripe webhook delivery.
   *
   * Called from server.js for `POST /api/payments/webhook`.
   * `req` must have been parsed with `express.raw({ type: 'application/json' })`
   * so that `rawBody` is the exact Buffer/string Stripe signed.
   *
   * @param {Buffer|string} rawBody       exact bytes from the HTTP body
   * @param {string}        signatureHeader  value of the Stripe-Signature header
   * @returns {Promise<{ok:boolean, duplicate?:boolean, eventId:string, type:string, result?:any}>}
   * @throws  on routing errors (server.js should return 500 so Stripe retries)
   */
  async handle(rawBody, signatureHeader) {
    // 1. Signature verification (Req 1.2 / 1.3).
    //    Invalid signature → return a "200 no-op" result so we don't expose
    //    rejection to Stripe (the design says "log rejection reason; return 200").
    //    We surface that as a thrown error carrying { signatureRejected: true }
    //    so server.js can still respond 200 while logging.
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      const e = new Error('STRIPE_WEBHOOK_SECRET not configured');
      e.signatureRejected = true;
      throw e;
    }

    let event;
    try {
      const verified = StripeApi.verifyWebhookSignature(rawBody, signatureHeader, webhookSecret);
      event = verified.event;
    } catch (err) {
      // Log the rejection reason (never log the secret value — Req 1.3).
      console.warn('[stripe-webhooks] Signature rejected:', err.message);
      const e = new Error('Invalid webhook signature');
      e.signatureRejected = true;
      throw e;
    }

    const eventId = event.id;
    const eventType = event.type;

    // 2 + 3. Idempotency + write-before-ack via withStripeEvent (Algorithm 5).
    const db = this._marketDb();
    if (db) {
      const idempotencyResult = await db.withStripeEvent(eventId, async () => {
        return await this._route(event);
      });

      if (idempotencyResult.duplicate) {
        // Event was already processed — ack idempotently (Req 1.4).
        return { ok: true, duplicate: true, eventId, type: eventType };
      }

      return { ok: true, duplicate: false, eventId, type: eventType, result: idempotencyResult.result };
    }

    // No marketDb available (e.g. test stub without DB) — route directly
    // without idempotency protection. This is the graceful-degradation path.
    console.warn('[stripe-webhooks] marketDb unavailable; processing without idempotency guard');
    const result = await this._route(event);
    return { ok: true, eventId, type: eventType, result };
  }

  // ─── Event router ─────────────────────────────────────────────────────────

  /**
   * Dispatch one Stripe event to the appropriate handler.
   * @private
   */
  async _route(event) {
    const data = event.data && event.data.object ? event.data.object : {};

    switch (event.type) {

      case 'checkout.session.completed':
        return this._onCheckoutCompleted(event, data);

      case 'customer.subscription.created':
        return this._onSubscriptionCreated(event, data);

      case 'invoice.paid':
        return this._onInvoicePaid(event, data);

      case 'invoice.payment_failed':
        return this._onInvoicePaymentFailed(event, data);

      case 'customer.subscription.deleted':
        return this._onSubscriptionDeleted(event, data);

      case 'charge.refunded':
        return this._onChargeRefunded(event, data);

      default:
        // Any unrecognised event type: ack 200, log, no state change (Req 1.5).
        console.log('[stripe-webhooks] unhandled:' + event.type, event.id);
        return { unhandled: true };
    }
  }

  // ─── checkout.session.completed ───────────────────────────────────────────

  /**
   * First payment: either a one-time token bundle or the first month of a
   * subscription.  Metadata must carry { accountId, kind: 'bundle'|'sub',
   * bundleId? (bundle) | tier? (sub) }.
   */
  async _onCheckoutCompleted(event, data) {
    const metadata = data.metadata || {};
    const accountId = metadata.accountId || data.client_reference_id;
    if (!accountId) {
      throw new Error('checkout.session.completed missing accountId in metadata/client_reference_id');
    }

    const account = this._account(accountId);
    if (!account) {
      throw new Error('checkout.session.completed: account not found: ' + accountId);
    }

    const kind = metadata.kind; // 'bundle' | 'sub'

    if (kind === 'bundle') {
      return this._handleBundleCheckout(event, data, metadata, accountId, account);
    }

    if (kind === 'sub') {
      return this._handleSubCheckout(event, data, metadata, accountId);
    }

    throw new Error('checkout.session.completed: unknown kind: ' + kind);
  }

  /** One-time token bundle purchase via checkout.session.completed. */
  async _handleBundleCheckout(event, data, metadata, accountId, account) {
    const bundleId = metadata.bundleId;
    if (!bundleId) {
      throw new Error('checkout.session.completed (bundle): missing bundleId in metadata');
    }

    const { MarketSystem } = require('../../systems/Market/market-system');
    const market = new MarketSystem();

    // Apply purchase math (Algorithm 1).
    const lifetimeBefore = account.purchasedCounter || 0;
    const grant = market.computeBundleGrant(bundleId, lifetimeBefore);

    const paidCents = typeof data.amount_total === 'number' ? data.amount_total : 0;
    const invoiceId = data.payment_intent || ('checkout_' + data.id);

    // All mutations inside world.transact (Req 8.6).
    const world = this.world;
    if (world && typeof world.transact === 'function') {
      world.transact(() => {
        account.tokens = (account.tokens || 0) + grant.total;
        // Purchased Counter grows by qty only — never by free/bonus tokens (Req 4.4/4.5).
        account.purchasedCounter = (account.purchasedCounter || 0) + grant.purchased;
        account.lifetimeSpendUsdCents = (account.lifetimeSpendUsdCents || 0) + paidCents;
      });
    } else {
      account.tokens = (account.tokens || 0) + grant.total;
      account.purchasedCounter = (account.purchasedCounter || 0) + grant.purchased;
      account.lifetimeSpendUsdCents = (account.lifetimeSpendUsdCents || 0) + paidCents;
    }

    // Audit log (write-before-ack — Req 8.3/8.4).
    const db = this._marketDb();
    if (db) {
      await db.logPurchase({
        accountId,
        bundleId,
        quantity: grant.purchased,
        amount: grant.total,
        usdCents: paidCents,
        stripeEventId: event.id,
        invoiceId,
        at: Date.now(),
        details: {
          bundleFree: grant.bundleFree,
          bonusMultipleOfFour: grant.bonusMultipleOfFour,
          lifetimeBefore,
          lifetimeAfter: grant.lifetimeAfter,
        },
      });
    }

    // Persist account.
    saveAccount(account).catch((e) =>
      console.error('[stripe-webhooks] bundle checkout saveAccount:', e.message)
    );

    return { tokens: grant.total, purchased: grant.purchased };
  }

  /** First subscription month via checkout.session.completed. */
  async _handleSubCheckout(event, data, metadata, accountId) {
    const tier = metadata.tier;
    if (!tier) {
      throw new Error('checkout.session.completed (sub): missing tier in metadata');
    }

    // Build a minimal invoice object from the checkout session so we can
    // reuse processGoldInvoice / processBronzeSilverInvoice.
    const fakeInvoice = {
      id: 'checkout_' + data.id,
      created: Math.floor(Date.now() / 1000),
      amount_paid: typeof data.amount_total === 'number' ? data.amount_total : 0,
      subscription: data.subscription || null,
      customer: data.customer || null,
      stripeEventId: event.id,
      metadata: { accountId },
    };

    const mgr = this._marketMgr();
    if (!mgr) throw new Error('MarketManager not available');

    if (tier === 'gold') {
      return mgr.processGoldInvoice(accountId, fakeInvoice);
    }
    return mgr.processBronzeSilverInvoice(accountId, fakeInvoice, tier);
  }

  // ─── customer.subscription.created ───────────────────────────────────────

  /**
   * Record the Stripe subscription ID and customer ID on the account.
   * The actual grant comes from checkout.session.completed or invoice.paid.
   */
  async _onSubscriptionCreated(event, data) {
    const accountId = (data.metadata && data.metadata.accountId) || null;
    if (!accountId) {
      // Cannot resolve — ack without state change.
      return { skipped: true, reason: 'no accountId in metadata' };
    }

    const account = this._account(accountId);
    if (!account) {
      return { skipped: true, reason: 'account not found: ' + accountId };
    }

    account.subscription = account.subscription || {};
    account.subscription.stripeSubscriptionId = data.id;
    account.subscription.stripeCustomerId = data.customer || account.subscription.stripeCustomerId;
    account.subscription.status = data.status || 'active';
    // Tier from metadata (set when the checkout session was created).
    if (data.metadata && data.metadata.tier) {
      account.subscription.tier = data.metadata.tier;
    }

    saveAccount(account).catch((e) =>
      console.error('[stripe-webhooks] subscription.created saveAccount:', e.message)
    );

    return { ok: true };
  }

  // ─── invoice.paid ─────────────────────────────────────────────────────────

  /**
   * Subscription renewal payment.  Determine tier from invoice line items
   * (price ID → STRIPE_PRICE_* env vars) and dispatch to the appropriate
   * MarketManager method.
   */
  async _onInvoicePaid(event, data) {
    // Resolve accountId from metadata or subscription metadata.
    const accountId = this._resolveAccountId(data);
    if (!accountId) {
      console.warn('[stripe-webhooks] invoice.paid: could not resolve accountId for invoice', data.id);
      return { skipped: true, reason: 'could not resolve accountId' };
    }

    const tier = this._tierFromInvoice(data);
    const invoice = {
      id: data.id,
      created: data.created,
      amount_paid: data.amount_paid || 0,
      subscription: data.subscription || null,
      customer: data.customer || null,
      stripeEventId: event.id,
      metadata: data.metadata || { accountId },
    };

    const mgr = this._marketMgr();
    if (!mgr) throw new Error('MarketManager not available');

    if (tier === 'gold') {
      return mgr.processGoldInvoice(accountId, invoice);
    }
    return mgr.processBronzeSilverInvoice(accountId, invoice, tier);
  }

  // ─── invoice.payment_failed ───────────────────────────────────────────────

  /**
   * Log payment failure only; elite stays active until expiry (Req 2.7).
   * Stripe will subsequently fire customer.subscription.deleted after
   * exhausting retries.
   */
  async _onInvoicePaymentFailed(event, data) {
    const accountId = this._resolveAccountId(data);
    const db = this._marketDb();

    if (db) {
      await db.logGrant({
        accountId: accountId || 'unknown',
        kind: 'paymentFailed',
        amount: 0,
        invoiceId: data.id || null,
        stripeEventId: event.id,
        at: Date.now(),
        details: {
          attemptCount: data.attempt_count || null,
          nextPaymentAttempt: data.next_payment_attempt || null,
        },
      });
    }

    // Set a flag on the account so the client can display a payment-failed
    // notice; elite is NOT changed here (Req 2.7 — stays until paid-for expiry).
    if (accountId) {
      const account = this._account(accountId);
      if (account) {
        account.paymentFailedAt = Date.now();
        saveAccount(account).catch((e) =>
          console.error('[stripe-webhooks] invoice.payment_failed saveAccount:', e.message)
        );
      }
    }

    return { ok: true, logged: true };
  }

  // ─── customer.subscription.deleted ───────────────────────────────────────

  /**
   * Subscription cancelled (by customer or after payment failure retries).
   * No expiry change — perks until paid-for expiry (Req 2.5).
   */
  async _onSubscriptionDeleted(event, data) {
    const accountId = (data.metadata && data.metadata.accountId) || null;
    if (!accountId) {
      return { skipped: true, reason: 'no accountId in metadata' };
    }

    const account = this._account(accountId);
    if (!account) {
      return { skipped: true, reason: 'account not found: ' + accountId };
    }

    // Update subscription status; leave elite.expiresAt untouched (Req 2.5).
    if (account.subscription) {
      account.subscription.status = 'canceled';
    }

    const db = this._marketDb();
    if (db) {
      await db.logGrant({
        accountId,
        kind: 'subscriptionCancelled',
        amount: 0,
        stripeEventId: event.id,
        at: Date.now(),
        details: {
          subId: data.id,
          cancelAt: data.cancel_at || null,
          canceledAt: data.canceled_at || null,
          eliteExpiresAt: account.elite ? account.elite.expiresAt : null,
        },
      });
    }

    saveAccount(account).catch((e) =>
      console.error('[stripe-webhooks] subscription.deleted saveAccount:', e.message)
    );

    return { ok: true };
  }

  // ─── charge.refunded ─────────────────────────────────────────────────────

  /**
   * Algorithm 4 — Refund reversal.
   *
   * Full refund: reverse min(grant.tokens, account.tokens); shortfall →
   *   negativeTokenBalance; lifetimeSpendUsd decreases by refund amount (Req 1.8/1.9).
   * Partial refund: reverse proportional floor share.
   * Token balance floor: 0 (Req 1.9 shortfall tracking instead of negative balance).
   */
  async _onChargeRefunded(event, data) {
    const accountId = (data.metadata && data.metadata.accountId) || null;
    if (!accountId) {
      // Without accountId we cannot reverse — log and ack.
      console.warn('[stripe-webhooks] charge.refunded: no accountId in metadata for charge', data.id);
      return { skipped: true, reason: 'no accountId in metadata' };
    }

    const account = this._account(accountId);
    if (!account) {
      return { skipped: true, reason: 'account not found: ' + accountId };
    }

    const refundAmountCents = typeof data.amount_refunded === 'number' ? data.amount_refunded : 0;
    const totalChargeCents = typeof data.amount === 'number' && data.amount > 0 ? data.amount : 1;
    const isFullRefund = refundAmountCents >= totalChargeCents;

    // Determine how many tokens to reverse.
    const originalTokens =
      data.metadata && data.metadata.tokensGranted
        ? Number(data.metadata.tokensGranted)
        : 0;
    const tokensToRevoke = isFullRefund
      ? originalTokens
      : Math.floor((originalTokens * refundAmountCents) / totalChargeCents);

    // Revoke only what is available; track shortfall (Req 1.9).
    const world = this.world;
    let tokensRevoked = 0;
    let shortfall = 0;

    if (world && typeof world.transact === 'function') {
      world.transact(() => {
        const available = account.tokens || 0;
        const actual = Math.min(tokensToRevoke, available);
        shortfall = tokensToRevoke - actual;
        account.tokens = available - actual;
        account.negativeTokenBalance = (account.negativeTokenBalance || 0) + shortfall;
        account.lifetimeSpendUsdCents = Math.max(
          0,
          (account.lifetimeSpendUsdCents || 0) - refundAmountCents
        );
        tokensRevoked = actual;
      });
    } else {
      const available = account.tokens || 0;
      const actual = Math.min(tokensToRevoke, available);
      shortfall = tokensToRevoke - actual;
      account.tokens = available - actual;
      account.negativeTokenBalance = (account.negativeTokenBalance || 0) + shortfall;
      account.lifetimeSpendUsdCents = Math.max(
        0,
        (account.lifetimeSpendUsdCents || 0) - refundAmountCents
      );
      tokensRevoked = actual;
    }

    // Audit log.
    const db = this._marketDb();
    if (db) {
      await db.logReversal({
        accountId,
        kind: isFullRefund ? 'fullRefund' : 'partialRefund',
        amount: tokensRevoked,
        shortfall,
        stripeEventId: event.id,
        at: Date.now(),
        details: {
          chargeId: data.id,
          refundAmountCents,
          totalChargeCents,
          originalTokens,
          tokensRevoked,
          shortfall,
        },
      });
    }

    saveAccount(account).catch((e) =>
      console.error('[stripe-webhooks] charge.refunded saveAccount:', e.message)
    );

    return { ok: true, tokensRevoked, shortfall };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  /**
   * Resolve accountId from an invoice object.
   * Stripe invoices may carry accountId in top-level metadata, or the caller
   * may have stored it on the subscription metadata.
   */
  _resolveAccountId(invoice) {
    if (invoice.metadata && invoice.metadata.accountId) {
      return invoice.metadata.accountId;
    }
    // Some invoice lines carry subscription metadata via the subscription object.
    // We cannot expand that inline, so callers should ensure metadata is present.
    return null;
  }

  /**
   * Determine the Elite tier from an invoice's line items by matching the
   * price ID against STRIPE_PRICE_GOLD / STRIPE_PRICE_SILVER / STRIPE_PRICE_BRONZE
   * environment variables.
   *
   * Falls back to 'bronze' when no match is found.
   */
  _tierFromInvoice(invoice) {
    const goldPrice   = process.env.STRIPE_PRICE_GOLD;
    const silverPrice = process.env.STRIPE_PRICE_SILVER;
    const bronzePrice = process.env.STRIPE_PRICE_BRONZE;

    const lines = (invoice.lines && invoice.lines.data) ? invoice.lines.data : [];
    for (const line of lines) {
      const priceId = (line.price && line.price.id) || (line.plan && line.plan.id) || null;
      if (!priceId) continue;
      if (goldPrice   && priceId === goldPrice)   return 'gold';
      if (silverPrice && priceId === silverPrice) return 'silver';
      if (bronzePrice && priceId === bronzePrice) return 'bronze';
    }

    // Check top-level metadata as a fallback (some checkout flows write it there).
    if (invoice.metadata && invoice.metadata.tier) {
      const t = invoice.metadata.tier;
      if (t === 'gold' || t === 'silver' || t === 'bronze') return t;
    }

    return 'bronze'; // safe fallback
  }
}

module.exports = { StripeWebhooks };
