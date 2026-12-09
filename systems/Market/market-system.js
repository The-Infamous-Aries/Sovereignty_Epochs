/**
 * MarketSystem — Pure market / token / Gold-streak logic.
 * Sovereignty Epochs — Nation Ruler Roleplay Game.
 *
 * Handles (all pure, no I/O):
 *   - Token bundle table (8 bundles, tok1..tok20)
 *   - Bundle grant math (Algorithm 1): qty + bundleFree + extra multiple-of-4 crossings
 *   - Purchased Counter bookkeeping (free/subscription tokens NEVER increment it)
 *   - Subscription token grants (balance only)
 *   - Atomic token spend (check + deduct)
 *   - Gold Streak advance (Algorithm 2) and gold grant computation
 *   - The 22 token-spend action catalog (definition + choice validation;
 *     full apply effects live in MarketManager, server/world-market.js)
 *   - Purchased-counter free-token progress display
 *
 * Account monetary field schema (design §Data Models), accessed through
 * `mkt(acct)` which resolves to `acct.market` when present (else the account
 * itself, matching the flat account-record layout):
 *   tokens, negativeTokenBalance, purchasedCounter, goldStreakMonths,
 *   lastGoldInvoiceAt, lastGoldStreakResetAt, lifetimeSpendUsdCents
 */

var DAY_MS = 24 * 60 * 60 * 1000;
var GOLD_STREAK_GAP_MS = 31 * DAY_MS;
var GOLD_STREAK_CAP = 24;
var GOLD_TOKENS_PER_MONTH = 3;
var GOLD_ELITE_DAYS_PER_MONTH = 30;

// Raw/Manufactured resource choices shared by token actions 7 and 8.
var RESOURCE_CHOICES = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];

class MarketSystem {
  constructor() {
    // ── Token bundles ────────────────────────────────────────────────────────
    // freeTokens ALREADY INCLUDES the multiple-of-4 base component AND the
    // bulk bonus for the price point. Never grant either a second time.
    this.TOKEN_BUNDLES = [
      { id: 'tok1',  qty: 1,  priceUsd: 5,   freeTokens: 0 },
      { id: 'tok2',  qty: 2,  priceUsd: 10,  freeTokens: 0 },
      { id: 'tok3',  qty: 3,  priceUsd: 15,  freeTokens: 0 },
      { id: 'tok4',  qty: 4,  priceUsd: 20,  freeTokens: 1 },
      { id: 'tok8',  qty: 8,  priceUsd: 40,  freeTokens: 3 },
      { id: 'tok12', qty: 12, priceUsd: 60,  freeTokens: 5 },
      { id: 'tok16', qty: 16, priceUsd: 80,  freeTokens: 7 },
      { id: 'tok20', qty: 20, priceUsd: 100, freeTokens: 10 },
    ];

    // Multiple-of-4 base component embedded inside freeTokens (floor(qty/4)).
    this.BUNDLE_BASE_FREE = { tok4: 1, tok8: 2, tok12: 3, tok16: 4, tok20: 5 };

    // Bulk bonus by exact single-purchase USD total (already inside freeTokens).
    this.BULK_BONUS = { 40: 1, 60: 2, 80: 3, 100: 5 };

    // ── 22 token-spend action catalog ────────────────────────────────────────
    // kind: 'cooldown' | 'funds' | 'stat' | 'resource' | 'military' |
    //       'equipment' | 'name' | 'elite'
    // choiceType: 'manufactured' | 'raw' | 'names' for actions 7/8/21, else null.
    this.TOKEN_ACTIONS = [
      { id: 'resetGovReligionCooldown', num: 1,  label: 'Reset Government & Religion Cooldowns', kind: 'cooldown',   amount: 0,      choiceType: null },
      { id: 'resetWonderCooldown',      num: 2,  label: 'Reset Wonder Cooldown',                 kind: 'cooldown',   amount: 0,      choiceType: null },
      { id: 'money50000000',            num: 3,  label: '+$50,000,000 Funds',                  kind: 'funds',     amount: 50000000, choiceType: null },
      { id: 'land100',                  num: 4,  label: '+100 Land',                            kind: 'stat',      amount: 100,    choiceType: null },
      { id: 'infra250',                 num: 5,  label: '+250 Infrastructure',                 kind: 'stat',      amount: 250,    choiceType: null },
      { id: 'tech100',                  num: 6,  label: '+100 Technology',                      kind: 'stat',      amount: 100,    choiceType: null },
      { id: 'manufactured250',          num: 7,  label: '+250 Manufactured Resource',           kind: 'resource',  amount: 250,    choiceType: 'manufactured' },
      { id: 'raw4000',                  num: 8,  label: '+4,000 Raw Resource',                  kind: 'resource',  amount: 4000,   choiceType: 'raw' },
      { id: 'soldiers50000',            num: 9,  label: '+50,000 Soldiers',                     kind: 'military',  amount: 50000,  choiceType: null },
      { id: 'tanks10000',               num: 10, label: '+10,000 Tanks',                        kind: 'military',  amount: 10000,  choiceType: null },
      { id: 'aircraft2500',             num: 11, label: '+2,500 Aircraft',                      kind: 'military',  amount: 2500,   choiceType: null },
      { id: 'ships500',                 num: 12, label: '+500 Ships',                           kind: 'military',  amount: 500,    choiceType: null },
      { id: 'key1x10',                  num: 13, label: '+10 Key 1',                            kind: 'equipment', amount: 10,    choiceType: null, target: 'key1' },
      { id: 'key2x7',                   num: 14, label: '+7 Key 2',                             kind: 'equipment', amount: 7,     choiceType: null, target: 'key2' },
      { id: 'key3x5',                   num: 15, label: '+5 Key 3',                             kind: 'equipment', amount: 5,     choiceType: null, target: 'key3' },
      { id: 'key4x2',                   num: 16, label: '+2 Key 4',                             kind: 'equipment', amount: 2,     choiceType: null, target: 'key4' },
      { id: 'chest1x10',                num: 17, label: '+10 Chest 1',                          kind: 'equipment', amount: 10,    choiceType: null, target: 'chest1' },
      { id: 'chest2x7',                 num: 18, label: '+7 Chest 2',                           kind: 'equipment', amount: 7,     choiceType: null, target: 'chest2' },
      { id: 'chest3x5',                 num: 19, label: '+5 Chest 3',                           kind: 'equipment', amount: 5,     choiceType: null, target: 'chest3' },
      { id: 'chest4x2',                 num: 20, label: '+2 Chest 4',                          kind: 'equipment', amount: 2,     choiceType: null, target: 'chest4' },
      { id: 'changeName',               num: 21, label: 'Change Ruler & Nation Name',           kind: 'name',      amount: 1,      choiceType: 'names' },
      { id: 'eliteDays30',              num: 22, label: '+30 Days Elite Status',                 kind: 'elite',     amount: 30,    choiceType: null },
    ];
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Internal helpers
  // ═══════════════════════════════════════════════════════════════════════════

  /** Resolve the monetary field holder: acct.market when present, else acct. */
  _mkt(acct) {
    if (!acct || typeof acct !== 'object') throw new Error('MarketSystem: account required');
    return acct.market || acct;
  }

  /** Lazy-init one account's monetary fields (design §Data Models defaults). */
  _ensure(acct) {
    var m = this._mkt(acct);
    if (m.tokens == null) m.tokens = 0;
    if (m.negativeTokenBalance == null) m.negativeTokenBalance = 0;
    if (m.purchasedCounter == null) m.purchasedCounter = 0;
    if (m.goldStreakMonths == null) m.goldStreakMonths = 0;
    if (m.lastGoldInvoiceAt == null) m.lastGoldInvoiceAt = null;
    if (m.lastGoldStreakResetAt == null) m.lastGoldStreakResetAt = null;
    if (m.lifetimeSpendUsdCents == null) m.lifetimeSpendUsdCents = 0;
    return m;
  }

  getBundle(bundleId) {
    var b = this.TOKEN_BUNDLES.find(function (x) { return x.id === bundleId; });
    if (!b) throw new Error('Unknown token bundle: ' + bundleId);
    return b;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Bundle grant math (Algorithm 1)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Full grant computation for a bundle purchase.
   *
   *   total = qty + bundleFree + max(0, crossed - bundleBaseFree)
   *   crossed = floor((L + qty) / 4) - floor(L / 4)
   *
   * bundleFree already embeds the multiple-of-4 base free tokens AND the
   * bulk bonus for the price point, so neither is ever double-granted.
   * The Purchased Counter grows by exactly qty (free/bonus excluded).
   *
   * @param {string} bundleId
   * @param {number} lifetimeBefore - purchased counter before this purchase
   * @returns {{purchased:number, bundleFree:number, bulkBonus:number,
   *            bonusMultipleOfFour:number, total:number, lifetimeAfter:number}}
   */
  computeBundleGrant(bundleId, lifetimeBefore) {
    var b = this.getBundle(bundleId);
    var L = Math.max(0, Math.floor(lifetimeBefore || 0));
    var baseFree = this.BUNDLE_BASE_FREE[bundleId] || 0;
    var bulk = b.freeTokens - baseFree;
    var crossed = Math.floor((L + b.qty) / 4) - Math.floor(L / 4);
    var extraMultipleOfFour = Math.max(0, crossed - baseFree);
    return {
      purchased: b.qty,
      bundleFree: b.freeTokens,
      bulkBonus: bulk,
      bonusMultipleOfFour: extraMultipleOfFour,
      total: b.qty + b.freeTokens + extraMultipleOfFour,
      lifetimeAfter: L + b.qty, // counter grows by purchased tokens only
    };
  }

  /**
   * Total tokens granted for a bundle purchase (convenience wrapper).
   * @returns {number}
   */
  grantTotal(bundleId, lifetimeBefore) {
    return this.computeBundleGrant(bundleId, lifetimeBefore).total;
  }

  /**
   * Apply a completed bundle purchase to an account (pure ledger mutation —
   * no I/O; callers wrap in world.transact()).
   *
   * Mutates: tokens += grant.total, purchasedCounter += qty,
   *          lifetimeSpendUsdCents += priceUsd * 100.
   * Free/bulk/multiple-of-4 tokens never increment the counter (Req 4.4/4.5).
   *
   * @returns {Object} the grant record (with bundleId and timestamp)
   */
  applyPurchase(acct, bundleId) {
    var b = this.getBundle(bundleId);
    var m = this._ensure(acct);
    var grant = this.computeBundleGrant(bundleId, m.purchasedCounter);
    grant.bundleId = bundleId;
    grant.priceUsd = b.priceUsd;
    grant.at = Date.now();
    m.tokens += grant.total;
    m.purchasedCounter += b.qty;
    m.lifetimeSpendUsdCents += b.priceUsd * 100;
    return grant;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Subscription token grants (balance only — never the counter, Req 2.6/4.5)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Grant subscription tokens (silver +1, gold +3). Balance only.
   * @returns {{ok:true, tokens:number, granted:number}}
   */
  grantSubscriptionTokens(acct, qty) {
    var n = Math.max(0, Math.floor(qty || 0));
    var m = this._ensure(acct);
    m.tokens += n;
    return { ok: true, tokens: m.tokens, granted: n };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Token spend (atomic check-and-deduct; the surrounding world.transact()
  // in MarketManager guarantees effect atomicity — Req 5.1/5.2/8.6)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Atomically validate the balance and deduct exactly 1 token.
   * Throws Error('Insufficient tokens') when the balance is below 1 —
   * callers must treat the throw as "deduct nothing, apply no effects".
   * @returns {{ok:true, tokens:number}}
   */
  spendToken(acct) {
    var m = this._ensure(acct);
    if (typeof m.tokens !== 'number' || m.tokens < 1) {
      throw new Error('Insufficient tokens');
    }
    m.tokens -= 1;
    return { ok: true, tokens: m.tokens };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Gold Streak (Algorithm 2)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Advance the Gold streak on a paid Gold invoice.
   *   gap > 31 days since lastGoldInvoiceAt  → streak resets to 0, then ++
   *   gap <= 31 days (or first ever)         → streak ++
   * Persists goldStreakMonths / lastGoldInvoiceAt (and resetAt on reset).
   * @param {Object} acct
   * @param {number} invoiceDateMs - epoch ms of the paid invoice
   * @returns {{streak:number, reset:boolean, resetAt:number|null, grant:Object}}
   */
  advanceStreak(acct, invoiceDateMs) {
    var m = this._ensure(acct);
    var now = invoiceDateMs;
    var reset = m.lastGoldInvoiceAt !== null && m.lastGoldInvoiceAt !== undefined
      && (now - m.lastGoldInvoiceAt) > GOLD_STREAK_GAP_MS;
    var streak = (reset ? 0 : m.goldStreakMonths) + 1; // increment BEFORE grants
    m.goldStreakMonths = streak;
    m.lastGoldInvoiceAt = now;
    if (reset) m.lastGoldStreakResetAt = now;
    return {
      streak: streak,
      reset: reset,
      resetAt: reset ? now : null,
      grant: this.goldGrant(streak),
    };
  }

  /**
   * Grants for a Gold month at streak N:
   *   each = min(N, 24) of every key1-4 and chest1-4, plus 3 tokens,
   *   plus 30 Elite days. Never increments the Purchased Counter (Req 2.6).
   * @returns {{each:number, tokens:number, eliteDays:number,
   *            keys:Object, chests:Object}}
   */
  goldGrant(streak) {
    var n = Math.min(Math.max(1, Math.floor(streak || 1)), GOLD_STREAK_CAP);
    return {
      each: n,
      tokens: GOLD_TOKENS_PER_MONTH,
      eliteDays: GOLD_ELITE_DAYS_PER_MONTH,
      keys:   { key1: n, key2: n, key3: n, key4: n },
      chests: { chest1: n, chest2: n, chest3: n, chest4: n },
    };
  }

  /**
   * Pure Gold-grant computation (design name). Identical math to
   * advanceStreak but takes explicit state instead of an account.
   */
  computeGoldGrants(goldStreak, lastGoldInvoiceAt, now) {
    var reset = lastGoldInvoiceAt !== null && lastGoldInvoiceAt !== undefined
      && (now - lastGoldInvoiceAt) > GOLD_STREAK_GAP_MS;
    var streak = (reset ? 0 : goldStreak) + 1;
    var grant = this.goldGrant(streak);
    grant.streak = streak;
    grant.reset = reset;
    grant.resetAt = reset ? now : null;
    return grant;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Purchased Counter free-token progress (Req 4.7)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Progress toward the next multiple-of-4 free token.
   * remaining is 0-3 (0 when the counter sits exactly on a multiple of 4,
   * i.e. the crossing bonus for that multiple has already been granted);
   * percent follows the design's `(purchasedCounter % 4) / 4` display rule.
   */
  nextFreeProgress(purchasedCounter) {
    var p = Math.max(0, Math.floor(purchasedCounter || 0));
    var phase = p % 4;
    return {
      purchased: p,
      remaining: (4 - phase) % 4,
      percent: Math.round((phase / 4) * 100),
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 22-action catalog: lookup + validation (apply effects live in
  // MarketManager — server/world-market.js — which owns world/resource refs)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Accepts the action id string or its number 1..22. */
  getAction(actionId) {
    var a = this.TOKEN_ACTIONS.find(function (x) {
      return x.id === actionId || x.num === actionId;
    });
    if (!a) throw new Error('Unknown token action: ' + actionId);
    return a;
  }

  /**
   * Choice validation helper for resource actions 7/8.
   * @param {string} choice - resource name
   * @param {string} [choiceType] - 'manufactured' | 'raw' (default manufactured)
   * @returns {string} the validated lowercase resource name
   */
  validateResourceChoice(choice, choiceType) {
    var r = String(choice || '').trim().toLowerCase();
    if (RESOURCE_CHOICES.indexOf(r) === -1) {
      throw new Error('Invalid ' + (choiceType || 'manufactured') + ' resource choice: ' + choice +
        ' (must be one of ' + RESOURCE_CHOICES.join(', ') + ')');
    }
    return r;
  }

  /**
   * Validate a token-spend dispatch BEFORE any transaction/deduction
   * (Req 5.15). Throws on invalid action id or missing/invalid choice.
   *   - actions 7/8: data.resource must be a valid resource name
   *   - action 21: data.names.{ruler, nation} each 3-60 chars after trim
   * @param {number|string} actionId
   * @param {Object} r - request context (unused here; reserved for world refs)
   * @param {Object} data - { resource?, names? }
   * @returns {Object} normalized choice data for applyAction
   */
  validateAction(actionId, r, data) {
    var a = this.getAction(actionId);
    data = data || {};
    if (a.choiceType === 'manufactured' || a.choiceType === 'raw') {
      return { resource: this.validateResourceChoice(data.resource, a.choiceType) };
    }
    if (a.choiceType === 'names') {
      var ruler = String((data.names && data.names.ruler) || '').trim();
      var nation = String((data.names && data.names.nation) || '').trim();
      if (ruler.length < 3 || ruler.length > 60) {
        throw new Error('Invalid ruler name: must be 3-60 characters (got ' + ruler.length + ')');
      }
      if (nation.length < 3 || nation.length > 60) {
        throw new Error('Invalid nation name: must be 3-60 characters (got ' + nation.length + ')');
      }
      // Nation-name uniqueness is enforced by MarketManager against world state.
      return { names: { ruler: ruler, nation: nation } };
    }
    return {};
  }

  /**
   * Apply a token action's effects. The pure catalog only defines and
   * validates actions; effect application requires world/resourceSystem
   * references and is implemented in MarketManager (server/world-market.js).
   */
  applyAction(actionId, r, data) {
    var a = this.getAction(actionId); // validate the id even at this layer
    throw new Error('MarketSystem.applyAction is implemented by MarketManager ' +
      '(server/world-market.js) for action: ' + a.id);
  }
}

var MarketSystemInstance = new MarketSystem();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MarketSystem: MarketSystem,
    MarketSystemInstance: MarketSystemInstance,
    TOKEN_ACTIONS_REF: MarketSystemInstance.TOKEN_ACTIONS,
    RESOURCE_CHOICES: RESOURCE_CHOICES,
    DAY_MS: DAY_MS,
    GOLD_STREAK_GAP_MS: GOLD_STREAK_GAP_MS,
  };
} else {
  window.MarketSystem = MarketSystem;
  window.MarketSystemInstance = MarketSystemInstance;
}
