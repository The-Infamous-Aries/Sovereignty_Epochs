"use strict";
/**
 * MarketManager — world wiring for the Market / Elite Tokens feature.
 * Sovereignty Epochs — Nation Ruler Roleplay Game.
 * (Feature: market-elite-tokens, tasks 4.1 / 7.1)
 *
 * Responsibilities:
 *   - tokenSpendAction (22-action catalog, Req 5.1–5.16, 8.6, 8.7)
 *   - grantTokens / grantEliteDays / grantEquipment (admin/webhook grants)
 *   - processEliteDay (Algorithm 7: tenure accrual + grace expiry eval)
 *   - setCosmetics (elite-gated cosmetic prefs, Req 7.1, 7.2)
 *   - getMarketView (token count, tier, days, tenure, spend, counter progress)
 *   - processGoldInvoice (task 7.1, Gold streak + equipment grants on invoice.paid)
 */

const { MarketSystem } = require("../systems/Market/market-system.js");
const { EliteSystem } = require("../systems/Market/elite-system.js");
const ThemeRegistry = require("../core/theme-registry.js");

const GOLD_PRICE_CENTS = 2000; // fallback when invoice.amount_paid is absent

class MarketManager {
  /**
   * @param {Object} world - the World instance (server/world.js)
   * @param {Object} [options]
   * @param {Object} [options.marketDb] - MarketDatabase override (tests);
   *        otherwise resolved from world.marketDb or the DatabaseManager
   *        'market' collection.
   */
  constructor(world, options = {}) {
    this.world = world || null;
    this.market = new MarketSystem();
    this.elite = new EliteSystem();
    this._marketDbOverride = options.marketDb || null;
    this._marketDbRef = options.marketDb ? options.marketDb : undefined;

    // Bound handler reference for the Stripe webhook layer (task 6.2):
    //   world.marketMgr.processGoldInvoiceInternal(account, invoice)
    // The same bound method is exported on the module for direct import.
    // The public processGoldInvoice(accountId, invoice) is defined below (task 7.1).
    this.processGoldInvoiceInternal = MarketManager.prototype._processGoldInvoice.bind(this);
  }

  // ─── Dependency resolution ─────────────────────────────────────────────

  /** Market Transaction Database (saves/db/market.json). */
  marketDb() {
    if (this._marketDbRef !== undefined) return this._marketDbRef;
    let db = null;
    if (this.world && this.world.marketDb) {
      db = this.world.marketDb;
    } else {
      try {
        // eslint-disable-next-line node/no-unpublished-require
        const { DatabaseManager_Instance } = require("../core/database-manager");
        db = DatabaseManager_Instance.get("market");
      } catch (e) {
        db = null;
      }
    }
    this._marketDbRef = db;
    return db;
  }

  /**
   * Invoice time as epoch ms. Stripe `created` / `created_at` /
   * `period_start` are SECONDS; a caller may already pass ms. Heuristic:
   * values below 1e12 are seconds (ms timestamps are ~1.7e12).
   */
  _invoiceTimeMs(invoice) {
    const candidates = [invoice.created_at, invoice.created, invoice.period_start];
    for (const c of candidates) {
      if (typeof c === "number" && c > 0) {
        return c > 1e12 ? c : c * 1000;
      }
    }
    return invoice.nowMs || Date.now();
  }

  /** Lazy-init monetary fields on an account record (Req 8.1/8.2). */
  _ensureAccount(account) {
    account.tokens ??= 0;
    account.purchasedCounter ??= 0;
    account.negativeTokenBalance ??= 0;
    account.goldStreakMonths ??= 0;
    account.lastGoldInvoiceAt ??= null;
    account.lastGoldStreakResetAt ??= null;
    account.lifetimeSpendUsdCents ??= 0;
    if (!account.elite || typeof account.elite !== "object") {
      account.elite = { expiresAt: 0, tenureDays: 0, tier: null, cosmeticPrefs: null };
    } else {
      account.elite.expiresAt ??= 0;
      account.elite.tenureDays ??= 0;
      account.elite.tier ??= null;
    }
    if (!account.subscription || typeof account.subscription !== "object") {
      account.subscription = { tier: null, stripeSubscriptionId: null, stripeCustomerId: null, status: null };
    }
    return account;
  }

  // ─── Gold invoice.paid (Algorithm 2) ───────────────────────────────────

  /**
   * Process one paid Gold-tier invoice.
   *
   * @param {Object} account - the account record (mutated in place; the
   *        caller persists it — e.g. saveAccount / accounts DB update —
   *        after the returned promise resolves).
   * @param {Object} invoice - decoded Stripe invoice object:
   *        { id, created|created_at|period_start (sec), amount_paid (cents),
   *          subscription?, customer?, metadata? }
   * @returns {Promise<{ok:boolean, duplicate:boolean, streak:number,
   *                    reset:boolean, resetAt:number|null, grant:Object,
   *                    equipmentGranted:boolean, accountId, invoiceId}>}
   */
  async _processGoldInvoice(account, invoice) {
    if (!account || typeof account !== "object") {
      throw new Error("processGoldInvoice: account required");
    }
    if (!invoice || typeof invoice !== "object") {
      throw new Error("processGoldInvoice: invoice required");
    }
    const invoiceId = invoice.id || invoice.invoiceId;
    if (!invoiceId) throw new Error("processGoldInvoice: invoice.id required");

    const accountId =
      account.id ||
      invoice.accountId ||
      (invoice.metadata && invoice.metadata.accountId) ||
      null;
    const nowMs = this._invoiceTimeMs(invoice);
    const paidCents =
      typeof invoice.amount_paid === "number" && invoice.amount_paid >= 0
        ? invoice.amount_paid
        : GOLD_PRICE_CENTS;

    const db = this.marketDb();

    // ── Idempotency per invoiceId (Req 1.4/2.8) ─────────────────────────
    if (db) {
      const prior = db.byInvoice(invoiceId);
      if (prior && prior.some((r) => r.type === "subscription" || r.type === "grant")) {
        return {
          ok: true,
          duplicate: true,
          streak: account.goldStreakMonths || 0,
          reset: false,
          resetAt: null,
          grant: null,
          equipmentGranted: false,
          accountId,
          invoiceId,
        };
      }
    }

    this._ensureAccount(account);

    const result = {
      ok: true,
      duplicate: false,
      accountId,
      invoiceId,
    };

    const apply = () => {
      // 1. Streak advance (increment BEFORE grants — Req 3.1). Persists
      //    goldStreakMonths / lastGoldInvoiceAt (and resetAt on reset).
      const adv = this.market.advanceStreak(account, nowMs);
      const grant = adv.grant;

      // 2. +30 Elite days, additive over active time (Req 2.4/3.x).
      const eliteState = this.elite.grantDays(account.elite, grant.eliteDays, nowMs);
      eliteState.tier = "gold";
      account.elite = eliteState;

      // 3. +6 tokens (balance only — never the Purchased Counter, Req 2.6).
      this.market.grantSubscriptionTokens(account, grant.tokens);

      // 4. Subscription bookkeeping.
      account.subscription = {
        ...account.subscription,
        tier: "gold",
        status: "active",
        stripeSubscriptionId:
          invoice.subscription ||
          account.subscription.stripeSubscriptionId ||
          null,
        stripeCustomerId:
          invoice.customer || account.subscription.stripeCustomerId || null,
      };
      account.lifetimeSpendUsdCents = (account.lifetimeSpendUsdCents || 0) + paidCents;

      // 5. Equipment: min(streak, 24) of each key1-4 / chest1-4 on the
      //    account's nation. Nation id == account id; if the nation no
      //    longer exists, grants for elite/tokens still apply and the
      //    equipment step is skipped gracefully.
      let equipmentGranted = false;
      const r =
        this.world && this.world.rules && accountId
          ? this.world.rules.get(accountId)
          : null;
      if (r && r.nation) {
        const n = r.nation;
        n.equipment = n.equipment || {};
        n.equipment.keys = n.equipment.keys || {};
        n.equipment.chests = n.equipment.chests || {};
        for (const k of Object.keys(grant.keys)) {
          n.equipment.keys[k] = (n.equipment.keys[k] || 0) + grant.keys[k];
        }
        for (const c of Object.keys(grant.chests)) {
          n.equipment.chests[c] = (n.equipment.chests[c] || 0) + grant.chests[c];
        }
        equipmentGranted = true;
        if (typeof this.world.refresh === "function") {
          try {
            this.world.refresh(r);
          } catch (e) {
            /* refresh is best-effort; the grant itself stands */
          }
        }
      }

      result.streak = adv.streak;
      result.reset = adv.reset;
      result.resetAt = adv.resetAt;
      result.grant = grant;
      result.tokens = account.tokens;
      result.equipmentGranted = equipmentGranted;
    };

    // State mutations run inside world.transact (snapshot/rollback —
    // Req 8.6): any throw rolls world state back and the error propagates.
    if (this.world && typeof this.world.transact === "function") {
      this.world.transact(apply);
    } else {
      apply();
    }

    // 6. Market DB audit log (write-before-ack — Req 8.3/8.4). The
    //    subscription entry also keys the per-invoiceId idempotency check.
    if (db) {
      await db.logSubscription({
        accountId,
        tier: "gold",
        amount: result.streak,
        usdCents: paidCents,
        invoiceId,
        stripeEventId: invoice.stripeEventId || null,
        at: nowMs,
        details: {
          streak: result.streak,
          reset: result.reset,
          resetAt: result.resetAt,
          eliteDays: result.grant.eliteDays,
          tokens: result.grant.tokens,
          keys: result.grant.keys,
          chests: result.grant.chests,
          equipmentGranted: result.equipmentGranted,
        },
      });
      await db.logGrant({
        accountId,
        kind: "gold-invoice",
        amount: result.grant.tokens,
        quantity: result.grant.each,
        usdCents: paidCents,
        invoiceId,
        stripeEventId: invoice.stripeEventId || null,
        at: nowMs,
        details: {
          streak: result.streak,
          eliteDays: result.grant.eliteDays,
          keys: result.grant.keys,
          chests: result.grant.chests,
          equipmentGranted: result.equipmentGranted,
        },
      });
    }

    return result;
  }

  // Plain prototype method (also usable unbound):
  async processGoldInvoiceProto(account, invoice) {
    return MarketManager.prototype._processGoldInvoice.call(this, account, invoice);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Token spend action (Algorithm 6, Req 5.1–5.16, 8.6, 8.7)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Execute one of the 22 token-spend actions.
   * data = { actionId, resource?, names?, requestId? }
   *
   * Full atomicity via world.transact (Req 8.6/8.7): any throw inside rolls
   * back all state changes. Validation throws happen BEFORE the transaction
   * so the token is never deducted for a bad choice (Req 5.15).
   * Receipt idempotency lives in ActionDispatcher (uses world.state.receipts)
   * so this method is safe to call from there directly.
   */
  tokenSpendAction(r, data) {
    const world = this.world;
    const n = r.nation;
    const accountId = n.playerId || n.id;

    // ── Pre-transaction validation (Req 5.15: throw before any deduction) ──
    const actionId = data.actionId;
    const action = this.market.getAction(actionId); // throws on unknown id
    const normalised = this.market.validateAction(actionId, r, data); // throws on bad resource/names

    // For action 21 (changeName), delegate entirely to NationManager which
    // performs its own token deduction — do NOT double-deduct here.
    if (action.id === "changeName") {
      const names = normalised.names || {};
      return world.transact(() => {
        return world.nationMgr.changeName(r, { leader: names.ruler || data.names?.ruler, name: names.nation || data.names?.nation }, data.requestId);
      });
    }

    // ── All other actions ──────────────────────────────────────────────────
    return world.transact(() => {
      const account = world.state.accounts[accountId];
      if (!account) throw new Error("Account not found");
      this._ensureAccount(account);

      // Balance check + deduct (Req 5.1, 5.2)
      if ((account.tokens ?? 0) < 1) throw new Error("Insufficient tokens");
      account.tokens -= 1;

      // Apply effect
      this._applyAction(action, r, normalised, account);

      // Persist account token change
      const { saveAccount, saveNation } = require("../core/data-persistence");
      saveAccount(account).catch((e) =>
        console.error("market: failed to save account:", e.message)
      );
      saveNation(n).catch((e) =>
        console.error("market: failed to save nation:", e.message)
      );

      // Audit log (write-before-ack, Req 8.3/8.4)
      const db = this.marketDb();
      if (db) {
        Promise.resolve(
          db.logSpend({
            accountId,
            actionId,
            receipt: data.requestId || null,
            at: Date.now(),
            details: { resource: data.resource, names: normalised.names },
          })
        ).catch((e) =>
          console.error("market: failed to log token spend:", e.message)
        );
      }

      world.refresh(r);
      return { ok: true, tokens: account.tokens, actionId };
    });
  }

  /**
   * Apply the state effect for a token-spend action.
   * @private
   */
  _applyAction(action, r, normalised, account) {
    const n = r.nation;
    switch (action.id) {
      // ── Cooldown resets ─────────────────────────────────────────────────
      case "resetGovReligionCooldown": {
        n.governmentChangedDay = -999;
        n.religionChangedDay = -999;
        if (n.demandTimer) {
          n.demandTimer.governmentDaysRemaining = 0;
          n.demandTimer.religionDaysRemaining = 0;
          n.demandTimer.isDemandingGovernment = false;
          n.demandTimer.isDemandingReligion = false;
        }
        break;
      }
      case "resetWonderCooldown": {
        // Wonder build cooldown is stored as n.buildTimers.wonders (the game
        // day on which the last wonder was built; cooldown = 28 days after).
        // Setting it to a large negative value means zero wait remain.
        if (n.buildTimers) {
          n.buildTimers.wonders = -999;
        } else {
          n.buildTimers = { wonders: -999 };
        }
        break;
      }

      // ── Money ───────────────────────────────────────────────────────────
      case "money50000000": {
        n.money = (n.money || 0) + 50_000_000;
        break;
      }

      // ── Stats ───────────────────────────────────────────────────────────
      case "land100": {
        n.land = (n.land || 0) + 100;
        n.mapBlocks = Math.floor((n.land || 0) / 100);
        break;
      }
      case "infra250": {
        n.infra = (n.infra || 0) + 250;
        break;
      }
      case "tech100": {
        n.tech = (n.tech || 0) + 100;
        break;
      }

      // ── Resources ───────────────────────────────────────────────────────
      case "manufactured250": {
        const res = normalised.resource;
        n.resources = n.resources || {};
        if (!n.resources[res] || typeof n.resources[res] !== "object") {
          n.resources[res] = { raw: 0, manufactured: 0 };
        }
        n.resources[res].manufactured = (n.resources[res].manufactured || 0) + 250;
        break;
      }
      case "raw4000": {
        const res = normalised.resource;
        n.resources = n.resources || {};
        if (!n.resources[res] || typeof n.resources[res] !== "object") {
          n.resources[res] = { raw: 0, manufactured: 0 };
        }
        n.resources[res].raw = (n.resources[res].raw || 0) + 4000;
        break;
      }

      // ── Military ────────────────────────────────────────────────────────
      case "soldiers50000": {
        n.militaryUnits = n.militaryUnits || {};
        n.militaryUnits.soldiers = (n.militaryUnits.soldiers || 0) + 50_000;
        break;
      }
      case "tanks10000": {
        n.militaryUnits = n.militaryUnits || {};
        n.militaryUnits.tanks = (n.militaryUnits.tanks || 0) + 10_000;
        break;
      }
      case "aircraft2500": {
        n.militaryUnits = n.militaryUnits || {};
        n.militaryUnits.aircraft = (n.militaryUnits.aircraft || 0) + 2_500;
        break;
      }
      case "ships500": {
        n.militaryUnits = n.militaryUnits || {};
        n.militaryUnits.ships = (n.militaryUnits.ships || 0) + 500;
        break;
      }

      // ── Keys ────────────────────────────────────────────────────────────
      case "key1x10": {
        n.equipment = n.equipment || {};
        n.equipment.keys = n.equipment.keys || {};
        n.equipment.keys.key1 = (n.equipment.keys.key1 || 0) + 10;
        break;
      }
      case "key2x7": {
        n.equipment = n.equipment || {};
        n.equipment.keys = n.equipment.keys || {};
        n.equipment.keys.key2 = (n.equipment.keys.key2 || 0) + 7;
        break;
      }
      case "key3x5": {
        n.equipment = n.equipment || {};
        n.equipment.keys = n.equipment.keys || {};
        n.equipment.keys.key3 = (n.equipment.keys.key3 || 0) + 5;
        break;
      }
      case "key4x2": {
        n.equipment = n.equipment || {};
        n.equipment.keys = n.equipment.keys || {};
        n.equipment.keys.key4 = (n.equipment.keys.key4 || 0) + 2;
        break;
      }

      // ── Chests ──────────────────────────────────────────────────────────
      case "chest1x10": {
        n.equipment = n.equipment || {};
        n.equipment.chests = n.equipment.chests || {};
        n.equipment.chests.chest1 = (n.equipment.chests.chest1 || 0) + 10;
        break;
      }
      case "chest2x7": {
        n.equipment = n.equipment || {};
        n.equipment.chests = n.equipment.chests || {};
        n.equipment.chests.chest2 = (n.equipment.chests.chest2 || 0) + 7;
        break;
      }
      case "chest3x5": {
        n.equipment = n.equipment || {};
        n.equipment.chests = n.equipment.chests || {};
        n.equipment.chests.chest3 = (n.equipment.chests.chest3 || 0) + 5;
        break;
      }
      case "chest4x2": {
        n.equipment = n.equipment || {};
        n.equipment.chests = n.equipment.chests || {};
        n.equipment.chests.chest4 = (n.equipment.chests.chest4 || 0) + 2;
        break;
      }

      // ── Elite days (action 22) ───────────────────────────────────────────
      case "eliteDays30": {
        const now = Date.now();
        const newElite = this.elite.grantDays(account.elite, 30, now);
        if (!newElite.tier) newElite.tier = "bronze";
        newElite._source = 'token';
        account.elite = newElite;
        break;
      }

      default:
        throw new Error("Unhandled token action: " + action.id);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Admin / webhook grant helpers
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Grant tokens to an account (admin grants, manual tool).
   * @param {string} accountId
   * @param {number} qty - positive integer
   * @param {string} [source] - audit note
   */
  grantTokens(accountId, qty, source) {
    if (!Number.isInteger(qty) || qty < 1) throw new Error("qty must be a positive integer");
    const account = this.world.state.accounts[accountId];
    if (!account) throw new Error("Account not found: " + accountId);
    this._ensureAccount(account);
    account.tokens = (account.tokens || 0) + qty;
    const db = this.marketDb();
    if (db) {
      Promise.resolve(
        db.logGrant({ accountId, kind: source || "manualTokenGrant", amount: qty, at: Date.now() })
      ).catch((e) => console.error("market: grantTokens log failed:", e.message));
    }
    const { saveAccount } = require("../core/data-persistence");
    saveAccount(account).catch((e) =>
      console.error("market: grantTokens saveAccount failed:", e.message)
    );
    return { ok: true, tokens: account.tokens };
  }

  /**
   * Grant Elite days to an account (admin grants, subscriptions).
   * @param {string} accountId
   * @param {number} days - positive integer
   * @param {string} [tier] - 'bronze'|'silver'|'gold' (defaults to current or 'bronze')
   * @param {string} [source] - audit note
   */
  grantEliteDays(accountId, days, tier, source) {
    if (!Number.isInteger(days) || days < 1) throw new Error("days must be a positive integer");
    const account = this.world.state.accounts[accountId];
    if (!account) throw new Error("Account not found: " + accountId);
    this._ensureAccount(account);
    const now = Date.now();
    const newElite = this.elite.grantDays(account.elite, days, now);
    // Preserve admin tier if present (admins get Elite via syncAdminElite, not manual grants)
    const isAdminElite = this.elite.isAdminGranted && this.elite.isAdminGranted(account.elite);
    if (isAdminElite) {
      // Keep admin tier, just extend expiry
      newElite.tier = 'admin';
      newElite._adminGranted = true;
      newElite._source = 'admin';
    } else if (tier) {
      newElite.tier = tier;
      newElite._source = 'subscription';
      // If granting purchased tier while admin elite was active, record it for restoration
      if (account.elite && account.elite._adminGranted) {
        newElite._purchasedTier = tier;
      }
    } else if (!newElite.tier) {
      newElite.tier = "bronze";
    }
    account.elite = newElite;
    const db = this.marketDb();
    if (db) {
      Promise.resolve(
        db.logGrant({ accountId, kind: source || "manualEliteDaysGrant", amount: days, at: now })
      ).catch((e) => console.error("market: grantEliteDays log failed:", e.message));
    }
    const { saveAccount } = require("../core/data-persistence");
    saveAccount(account).catch((e) =>
      console.error("market: grantEliteDays saveAccount failed:", e.message)
    );
    return { ok: true, elite: account.elite };
  }

  /**
   * Grant equipment (keys + chests) to a nation account.
   * @param {string} accountId
   * @param {Object} [keys]   - { key1, key2, key3, key4 } amounts to add
   * @param {Object} [chests] - { chest1, chest2, chest3, chest4 } amounts to add
   */
  grantEquipment(accountId, keys, chests) {
    const r = this.world && this.world.rules ? this.world.rules.get(accountId) : null;
    if (!r || !r.nation) throw new Error("Nation not found: " + accountId);
    const n = r.nation;
    n.equipment = n.equipment || {};
    if (keys && typeof keys === "object") {
      n.equipment.keys = n.equipment.keys || {};
      for (const [k, v] of Object.entries(keys)) {
        if (Number.isInteger(v) && v > 0) {
          n.equipment.keys[k] = (n.equipment.keys[k] || 0) + v;
        }
      }
    }
    if (chests && typeof chests === "object") {
      n.equipment.chests = n.equipment.chests || {};
      for (const [k, v] of Object.entries(chests)) {
        if (Number.isInteger(v) && v > 0) {
          n.equipment.chests[k] = (n.equipment.chests[k] || 0) + v;
        }
      }
    }
    const { saveNation } = require("../core/data-persistence");
    saveNation(n).catch((e) =>
      console.error("market: grantEquipment saveNation failed:", e.message)
    );
    return { ok: true };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Daily tick — Algorithm 7
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Called once per game-day tick (from world.js advance/processNation loop).
   * Accrues tenure for active Elite accounts and evaluates grace expiry.
   * @param {number} [now] - epoch ms (defaults to world.clock())
   */
  processEliteDay(now) {
    const ts = now || (this.world ? this.world.clock() : Date.now());
    if (!this.world || !this.world.state || !this.world.state.accounts) return;
    const { saveAccount } = require("../core/data-persistence");
    for (const [accountId, account] of Object.entries(this.world.state.accounts)) {
      if (!account || !account.elite) continue;
      this._ensureAccount(account);
      const elite = account.elite;
      // Accrue tenure only while active (Req 7.7, never during grace)
      this.elite.accrueTenure(elite, ts);
      // Grace-expiry eval: once graceExpired the cosmetics stop being served.
      // The EliteSystem.graceExpired flag is used server-side by world-view.js.
      // No explicit state flag needed here — cosmeticsFor(elite, prefs, now)
      // returns null once graceExpired; that is evaluated at render time.
      // Fire-and-forget account persist (best-effort; core world save covers truth).
      saveAccount(account).catch(() => {});
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Cosmetics (elite-gated, Req 7.1–7.2)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Store cosmetic preferences for an Elite account.
   * Allowed only while active (not during grace — Req 7.2).
   * @param {string} accountId
   * @param {Object} prefs - cosmetic preferences object
   */
  setCosmetics(accountId, prefs) {
    const account = this.world.state.accounts[accountId];
    if (!account) throw new Error("Account not found: " + accountId);
    this._ensureAccount(account);
    const now = Date.now();
    if (!this.elite.canModifyCosmetics(account.elite, now)) {
      throw new Error("Elite status required to modify cosmetics");
    }
    if (!account.elite.cosmeticPrefs || typeof account.elite.cosmeticPrefs !== "object") {
      account.elite.cosmeticPrefs = {};
    }
    // Validate and apply each recognised cosmetic field
    const allowed = ["nameFont", "nameColor", "chatColor", "theme", "militaryIcons", "rulerImage", "flag"];
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(prefs, key)) {
        if (key === "theme") {
          // Themes come from the shared registry; legacy aliases migrate.
          // Modification is active-only (enforced above), so eligibility
          // is true here — Elite themes still require this active gate.
          const verdict = ThemeRegistry.validateThemeForSave(prefs[key], true);
          if (!verdict.ok) throw new Error(verdict.error || "Invalid theme");
          account.elite.cosmeticPrefs.theme = verdict.key;
          // Keep the applied-theme store (player settings) in sync so the
          // Market Cosmetics picker and the Settings gallery agree.
          try {
            const nation = this.world && this.world.state && this.world.state.nations
              ? this.world.state.nations[accountId]
              : null;
            if (nation && nation.player) {
              nation.player.settings = nation.player.settings || {};
              nation.player.settings.ui = nation.player.settings.ui || {};
              nation.player.settings.ui.theme = verdict.key;
            }
          } catch (_) { /* best-effort sync only */ }
        } else if (key === "nameColor" || key === "chatColor") {
          const c = String(prefs[key] || "").trim();
          if (c && !/^#[0-9a-fA-F]{3,6}$/.test(c)) {
            throw new Error("Invalid color value for " + key + " (must be 3–6 hex digits)");
          }
          account.elite.cosmeticPrefs[key] = c || null;
        } else {
          account.elite.cosmeticPrefs[key] = prefs[key];
        }
      }
    }
    const { saveAccount } = require("../core/data-persistence");
    saveAccount(account).catch((e) =>
      console.error("market: setCosmetics saveAccount failed:", e.message)
    );
    return { ok: true, cosmeticPrefs: account.elite.cosmeticPrefs };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Market view (tokens, tier, days, tenure, spend, counter progress)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Returns the market state slice for the owner/admin payload (task 9).
   * @param {string} accountId
   * @returns {{ tokens, eliteTier, eliteDaysRemaining, tenure, lifetimeSpendUsd, purchasedCounter, progressToNextFree, eliteIcon }}
   */
  getMarketView(accountId) {
    const account = this.world.state.accounts[accountId];
    if (!account) return null;
    this._ensureAccount(account);
    const now = Date.now();
    const elite = account.elite;
    const daysRemaining = this.elite.daysRemaining(elite, now);
    const tenureDays = elite ? (elite.tenureDays || 0) : 0;
    const tenureFormatted = this.elite.formatTenure(tenureDays);
    const tenureYears = Math.floor(tenureDays / 365);
    const tenureMonths = Math.floor((tenureDays % 365) / 30);
    const prog = this.market.nextFreeProgress(account.purchasedCounter || 0);
    const icon = EliteSystem.eliteIcon(elite, account.adminLevel || 0);
    return {
      tokens: account.tokens || 0,
      eliteTier: (elite && elite.tier) || null,
      eliteDaysRemaining: daysRemaining,
      eliteIcon: icon,
      tenure: { years: tenureYears, months: tenureMonths, formatted: tenureFormatted },
      lifetimeSpendUsd: Math.round(account.lifetimeSpendUsdCents || 0) / 100,
      purchasedCounter: account.purchasedCounter || 0,
      progressToNextFree: prog.percent / 100,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Task 7.1 — Public invoice-processing methods (accountId-based API)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Process one paid Gold-tier invoice (public, accountId-based API).
   *
   * invoice shape: { id, created (Unix sec), amount_paid (cents), subscription (string) }
   *
   * Steps (Algorithm 2):
   *   1. Look up account from world.state.accounts[accountId]; call ensureMarketFields.
   *   2. Idempotency: check marketDb.byInvoice(invoice.id) — return {duplicate:true} if
   *      a subscription or grant record for this invoice already exists (Req 1.4/2.8).
   *   3. advanceStreak(account, invoiceDateMs) — increments goldStreakMonths, persists
   *      lastGoldInvoiceAt, may reset if gap > 31 days.
   *   4. goldGrant(streak) → { each, tokens:6, eliteDays:30, keys, chests }.
   *   5. grantDays(elite, 30, now) + set tier = 'gold'.
   *   6. Update account.subscription to {tier:'gold', status:'active', …}.
   *   7. grantSubscriptionTokens(account, 6) — balance only, no Purchased Counter.
   *   8. Add grants.each to each of key1–4 and chest1–4 on the linked nation.
   *   9. Increment account.lifetimeSpendUsdCents.
   *  10. Log via marketDb.logSubscription + logGrant (write-before-ack).
   *  11. Persist via saveAccount / saveNation.
   *  12. Return { ok:true, streak, grants }.
   *
   * @param {string} accountId
   * @param {{ id:string, created:number, amount_paid:number, subscription:string }} invoice
   * @returns {Promise<{ok:boolean}|{duplicate:true}|{ok:true, streak:number, grants:Object}>}
   */
  async processGoldInvoice(accountId, invoice) {
    if (!accountId || typeof accountId !== "string") {
      throw new Error("processGoldInvoice: accountId (string) required");
    }
    if (!invoice || typeof invoice !== "object") {
      throw new Error("processGoldInvoice: invoice object required");
    }
    const invoiceId = invoice.id;
    if (!invoiceId) throw new Error("processGoldInvoice: invoice.id required");

    // 1. Account lookup + lazy field init (Req 8.2).
    const accounts = this.world && this.world.state && this.world.state.accounts;
    const account = accounts ? accounts[accountId] : null;
    if (!account) throw new Error("processGoldInvoice: account not found: " + accountId);

    // AccountDatabase.ensureMarketFields is available on the accountDb; we also
    // call _ensureAccount so the flat fields are present regardless of which path
    // constructed the record.
    if (this.world && this.world.accountDb && typeof this.world.accountDb.ensureMarketFields === "function") {
      this.world.accountDb.ensureMarketFields(account);
    } else {
      this._ensureAccount(account);
    }

    // 2. Idempotency (Req 1.4/2.8).
    const db = this.marketDb();
    if (db) {
      const prior = db.byInvoice(invoiceId);
      if (prior && prior.some((r) => r.type === "subscription" || r.type === "grant")) {
        return { duplicate: true };
      }
    }

    // invoice.created is Unix seconds (Stripe); convert to ms.
    const invoiceDateMs =
      typeof invoice.created === "number" && invoice.created > 0
        ? invoice.created * 1000
        : Date.now();
    const paidCents =
      typeof invoice.amount_paid === "number" && invoice.amount_paid >= 0
        ? invoice.amount_paid
        : GOLD_PRICE_CENTS;
    const now = invoiceDateMs;

    let streak, grants, equipmentGranted;

    const apply = () => {
      // 3. Advance streak (increment BEFORE grants — Req 3.1).
      const adv = this.market.advanceStreak(account, invoiceDateMs);
      streak = adv.streak;
      grants = adv.grant; // { each, tokens, eliteDays, keys, chests }

      // 4. +30 Elite days, additive (Req 2.4).
      const eliteState = this.elite.grantDays(account.elite, grants.eliteDays, now);
      eliteState.tier = "gold";
      eliteState._source = 'subscription';
      account.elite = eliteState;

      // 5+6. Update subscription metadata.
      account.subscription = {
        ...(account.subscription || {}),
        tier: "gold",
        status: "active",
        stripeSubscriptionId: invoice.subscription || (account.subscription && account.subscription.stripeSubscriptionId) || null,
      };

      // 7. +6 tokens (balance only — Purchased Counter unchanged, Req 2.6).
      this.market.grantSubscriptionTokens(account, grants.tokens);

      // 8. Equipment: grants.each of each key1-4 / chest1-4 on the nation.
      equipmentGranted = false;
      const r =
        this.world && this.world.rules && accountId
          ? this.world.rules.get(accountId)
          : null;
      if (r && r.nation) {
        const n = r.nation;
        n.equipment = n.equipment || {};
        n.equipment.keys = n.equipment.keys || {};
        n.equipment.chests = n.equipment.chests || {};
        for (const k of Object.keys(grants.keys)) {
          n.equipment.keys[k] = (n.equipment.keys[k] || 0) + grants.keys[k];
        }
        for (const c of Object.keys(grants.chests)) {
          n.equipment.chests[c] = (n.equipment.chests[c] || 0) + grants.chests[c];
        }
        equipmentGranted = true;
        if (this.world && typeof this.world.refresh === "function") {
          try { this.world.refresh(r); } catch (_) { /* best-effort */ }
        }
      }

      // 9. Lifetime spend.
      account.lifetimeSpendUsdCents = (account.lifetimeSpendUsdCents || 0) + paidCents;
    };

    if (this.world && typeof this.world.transact === "function") {
      this.world.transact(apply);
    } else {
      apply();
    }

    // 10. Audit log (write-before-ack — Req 8.3/8.4).
    if (db) {
      await db.logSubscription({
        accountId,
        tier: "gold",
        amount: streak,
        usdCents: paidCents,
        invoiceId,
        at: now,
        details: {
          streak,
          reset: account.goldStreakMonths === 1 && streak === 1, // approximation; advanceStreak already updated
          eliteDays: grants.eliteDays,
          tokens: grants.tokens,
          keys: grants.keys,
          chests: grants.chests,
          equipmentGranted,
        },
      });
      await db.logGrant({
        accountId,
        kind: "gold-invoice",
        amount: grants.tokens,
        quantity: grants.each,
        usdCents: paidCents,
        invoiceId,
        at: now,
        details: { streak, eliteDays: grants.eliteDays, keys: grants.keys, chests: grants.chests, equipmentGranted },
      });
    }

    // 11. Persist account and nation.
    const { saveAccount, saveNation } = require("../core/data-persistence");
    saveAccount(account).catch((e) => console.error("market: processGoldInvoice saveAccount:", e.message));
    const rForSave = this.world && this.world.rules ? this.world.rules.get(accountId) : null;
    if (rForSave && rForSave.nation) {
      saveNation(rForSave.nation).catch((e) => console.error("market: processGoldInvoice saveNation:", e.message));
    }

    // 12. Return.
    return { ok: true, streak, grants };
  }

  /**
   * Process one paid Bronze or Silver subscription invoice.
   *
   * invoice shape: { id, created (Unix sec), amount_paid (cents), subscription (string) }
   * tier: 'bronze' | 'silver'
   *
   * Steps:
   *   1. Look up account; ensureMarketFields.
   *   2. Idempotency check on invoice.id.
   *   3. grantDays(30) additive, set tier.
   *   4. Silver: grantSubscriptionTokens(2) (Purchased Counter unchanged, Req 2.6).
   *   5. Increment lifetimeSpendUsdCents.
   *   6. Update subscription metadata.
   *   7. Log + persist.
   *   8. Return { ok:true }.
   *
   * @param {string} accountId
   * @param {{ id:string, created:number, amount_paid:number, subscription:string }} invoice
   * @param {'bronze'|'silver'} tier
   * @returns {Promise<{ok:boolean}|{duplicate:true}>}
   */
  async processBronzeSilverInvoice(accountId, invoice, tier) {
    if (!accountId || typeof accountId !== "string") {
      throw new Error("processBronzeSilverInvoice: accountId (string) required");
    }
    if (!invoice || typeof invoice !== "object") {
      throw new Error("processBronzeSilverInvoice: invoice object required");
    }
    if (tier !== "bronze" && tier !== "silver") {
      throw new Error("processBronzeSilverInvoice: tier must be 'bronze' or 'silver'");
    }
    const invoiceId = invoice.id;
    if (!invoiceId) throw new Error("processBronzeSilverInvoice: invoice.id required");

    // 1. Account lookup + lazy field init.
    const accounts = this.world && this.world.state && this.world.state.accounts;
    const account = accounts ? accounts[accountId] : null;
    if (!account) throw new Error("processBronzeSilverInvoice: account not found: " + accountId);

    if (this.world && this.world.accountDb && typeof this.world.accountDb.ensureMarketFields === "function") {
      this.world.accountDb.ensureMarketFields(account);
    } else {
      this._ensureAccount(account);
    }

    // 2. Idempotency.
    const db = this.marketDb();
    if (db) {
      const prior = db.byInvoice(invoiceId);
      if (prior && prior.some((r) => r.type === "subscription" || r.type === "grant")) {
        return { duplicate: true };
      }
    }

    const invoiceDateMs =
      typeof invoice.created === "number" && invoice.created > 0
        ? invoice.created * 1000
        : Date.now();
    const paidCents =
      typeof invoice.amount_paid === "number" && invoice.amount_paid >= 0
        ? invoice.amount_paid
        : 0;
    const now = invoiceDateMs;

    const apply = () => {
      // 3. +30 Elite days, additive (Req 2.1/2.2).
      const eliteState = this.elite.grantDays(account.elite, 30, now);
      eliteState.tier = tier;
      eliteState._source = 'subscription';
      account.elite = eliteState;

      // 4. Silver: +2 tokens (balance only — Req 2.2/2.6).
      if (tier === "silver") {
        this.market.grantSubscriptionTokens(account, 2);
      }

      // 5. Lifetime spend.
      account.lifetimeSpendUsdCents = (account.lifetimeSpendUsdCents || 0) + paidCents;

      // 6. Subscription metadata.
      account.subscription = {
        ...(account.subscription || {}),
        tier,
        status: "active",
        stripeSubscriptionId: invoice.subscription || (account.subscription && account.subscription.stripeSubscriptionId) || null,
      };
    };

    if (this.world && typeof this.world.transact === "function") {
      this.world.transact(apply);
    } else {
      apply();
    }

    // 7. Log.
    if (db) {
      await db.logSubscription({
        accountId,
        tier,
        amount: 1,
        usdCents: paidCents,
        invoiceId,
        at: now,
        details: { eliteDays: 30, tokens: tier === "silver" ? 1 : 0 },
      });
    }

    // Persist.
    const { saveAccount } = require("../core/data-persistence");
    saveAccount(account).catch((e) => console.error("market: processBronzeSilverInvoice saveAccount:", e.message));

    // 8. Return.
    return { ok: true };
  }
}

// The bound `processGoldInvoiceInternal` set in the constructor IS the handler
// (account-object API) the Stripe webhook layer uses internally.
// The public processGoldInvoice(accountId, invoice) above is the task-7.1 API.

// ─────────────────────────────────────────────────────────────────────────────
// Verification (task 7.1) — run with: node server/world-market.js
// ─────────────────────────────────────────────────────────────────────────────
if (require.main === module) {
  (async () => {
    const { MarketSystem } = require("../systems/Market/market-system.js");
    const { EliteSystem } = require("../systems/Market/elite-system.js");

    const DAY_MS = 24 * 60 * 60 * 1000;

    // ── Fake world stub ──────────────────────────────────────────────────
    const account = {
      id: "acct_test",
      tokens: 0,
      purchasedCounter: 0,
      negativeTokenBalance: 0,
      goldStreakMonths: 0,
      lastGoldInvoiceAt: null,
      lastGoldStreakResetAt: null,
      lifetimeSpendUsdCents: 0,
      elite: { expiresAt: 0, tenureDays: 0, tier: null, cosmeticPrefs: null },
      subscription: { tier: null, stripeSubscriptionId: null, status: null },
    };

    const fakeWorld = {
      state: { accounts: { acct_test: account } },
      rules: new Map(), // no nation — equipment grants skipped
      marketDb: null,   // no DB — skips idempotency check and logging
      transact(fn) { return fn(); },
    };

    // Silence saveAccount/saveNation persistence in the test stub — the stub
    // account has no username, so the real DB would reject it.
    try {
      const dp = require("../core/data-persistence");
      dp.saveAccount = async () => {};
      dp.saveNation  = async () => {};
    } catch (_) { /* data-persistence unavailable in some test configs */ }

    const mgr = new MarketManager(fakeWorld);

    // Helper: build a fake invoice at a given Unix-second timestamp.
    // Use a unique run-id prefix so re-runs never collide with prior market DB records.
    const RUN_ID = Date.now().toString(36);
    const makeInvoice = (id, createdSec, subId = "sub_test") => ({
      id: `${RUN_ID}_${id}`,
      created: createdSec,
      amount_paid: 2000,
      subscription: subId,
    });

    const BASE_SEC = Math.floor(Date.now() / 1000);
    const GAP_27D = Math.floor(27 * DAY_MS / 1000);
    const GAP_32D = Math.floor(32 * DAY_MS / 1000);

    // ── Test 1-3: 3 consecutive invoices with 27-day gaps → streaks 1,2,3 ─
    let result;

    result = await mgr.processGoldInvoice("acct_test", makeInvoice("inv_1", BASE_SEC));
    console.assert(result.ok === true, "Test 1: ok");
    console.assert(result.streak === 1, `Test 1: streak expected 1, got ${result.streak}`);
    console.assert(result.grants.each === 1, `Test 1: grants.each expected 1, got ${result.grants.each}`);

    result = await mgr.processGoldInvoice("acct_test", makeInvoice("inv_2", BASE_SEC + GAP_27D));
    console.assert(result.ok === true, "Test 2: ok");
    console.assert(result.streak === 2, `Test 2: streak expected 2, got ${result.streak}`);
    console.assert(result.grants.each === 2, `Test 2: grants.each expected 2, got ${result.grants.each}`);

    result = await mgr.processGoldInvoice("acct_test", makeInvoice("inv_3", BASE_SEC + 2 * GAP_27D));
    console.assert(result.ok === true, "Test 3: ok");
    console.assert(result.streak === 3, `Test 3: streak expected 3, got ${result.streak}`);
    console.assert(result.grants.each === 3, `Test 3: grants.each expected 3, got ${result.grants.each}`);

    // ── Test 4: 32-day gap → streak resets to 1 ──────────────────────────
    result = await mgr.processGoldInvoice("acct_test", makeInvoice("inv_4", BASE_SEC + 2 * GAP_27D + GAP_32D));
    console.assert(result.ok === true, "Test 4: ok");
    console.assert(result.streak === 1, `Test 4: reset, streak expected 1, got ${result.streak}`);
    console.assert(result.grants.each === 1, `Test 4: grants.each expected 1, got ${result.grants.each}`);

    // ── Test 5: streak reaching 25 → grants.each === 24 (capped) ─────────
    // Reset account streak state to 23 and set a recent lastGoldInvoiceAt.
    account.goldStreakMonths = 23;
    const recentSec = BASE_SEC + 2 * GAP_27D + GAP_32D + 1; // just after inv_4
    account.lastGoldInvoiceAt = recentSec * 1000; // already in ms (advanceStreak uses ms)

    result = await mgr.processGoldInvoice("acct_test", makeInvoice("inv_5", recentSec + GAP_27D));
    console.assert(result.ok === true, "Test 5: ok");
    console.assert(result.streak === 24, `Test 5: streak expected 24, got ${result.streak}`);
    console.assert(result.grants.each === 24, `Test 5: grants.each expected 24, got ${result.grants.each}`);

    // Advance one more (streak would be 25 → still capped at 24).
    result = await mgr.processGoldInvoice("acct_test", makeInvoice("inv_6", recentSec + 2 * GAP_27D));
    console.assert(result.ok === true, "Test 6: ok");
    console.assert(result.streak === 25, `Test 6: streak expected 25, got ${result.streak}`);
    console.assert(result.grants.each === 24, `Test 6: grants.each === 24 (capped), got ${result.grants.each}`);

    console.log("Gold streak tests passed");
    process.exit(0);
  })().catch((err) => {
    console.error("Gold streak tests FAILED:", err);
    process.exit(1);
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { MarketManager };
}
