'use strict';

/**
 * Tests for Task 9.1 (world-bank-fix spec): Property 13 — multi-currency
 * acceptance in all seven money actions.
 *
 * Property 13: Multi-currency acceptance
 *   For any nation whose money is 0 but whose currencyBalances have sufficient
 *   epoch-equivalent value, each of lotteryPurchase, worldBankLoan,
 *   worldBankRepay, worldBankBuy, worldBankSell, and currencyBuy succeeds, and
 *   the same action fails for a nation with 0 money and empty balances.
 *   Validates: Requirements 8.1, 8.2
 *
 * REWIRE STATUS (checked against server/ before writing):
 *
 *   ALREADY rewired (task 5.3):
 *     worldBankRepay   → world.affordabilityMulti + world.payMulti  ✅ passes
 *     worldBankLoan    → world.creditMulti for proceeds             ✅ passes
 *
 *   NOT YET rewired (use legacy world.affordability / world.pay / n.money):
 *     lotteryPurchase  → world.affordability + world.pay           ❌ fails
 *     lotteryClaim     → n.money += prize directly                 ❌ fails
 *     worldBankBuy     → world.affordability + world.pay           ❌ fails
 *     worldBankSell    → n.money += revenue directly               ❌ fails
 *     currencyBuy      → world.affordability + world.pay           ❌ fails
 *
 * Expected run result before task 9.2:
 *   tests 1–6 (un-rewired actions)   → FAIL  (confirms TDD red state)
 *   tests 7–8 (already rewired)      → PASS
 */

const test   = require('node:test');
const assert = require('node:assert');
const { TradeManager }   = require('../server/world/world-trade.js');
const { LotteryManager } = require('../server/world/world-lottery.js');
const { World }          = require('../server/world/world.js');

// ─── Constants (must stay in sync with server/world.js) ─────────────────────

const TICKET_COST         = 100_000;
const MAX_TICKETS         = 25;
const TICKET_PICK_COUNT   = 6;

const PET_ICONS = [
  '🐶','🐱','🐭','🐹','🐰','🐻','🐼','🐨','🐯','🦁',
  '🐮','🐷','🐸','🐵','🐔','🐧','🐦','🦆','🦅','🦉',
  '🦇','🐺','🐗','🐴','🦄','🐝','🐛','🦋','🐌','🐞',
];
const PET_ICONS_UNIQUE = [...new Set(PET_ICONS)];

// ─── PRNG (deterministic, same seeding style as other test files) ────────────

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// ─── Minimal world harness ───────────────────────────────────────────────────
//
// We build a world stub that satisfies every dependency called by TradeManager
// and LotteryManager without loading the full World (which requires DB, the
// whole manager graph, and a valid save file).
//
// Key design decisions:
//   • getCurrencyRate / balanceFor / affordabilityMulti / payMulti / creditMulti
//     are bound from World.prototype so the REAL implementation runs.
//   • affordability / pay stay as the REAL legacy implementations so we can
//     observe whether a accord-only nation passes or fails them.
//   • resourceSystem is a stub returning controllable prices.

function defaultRates() {
  return { epoch: 100, imperium: 100, accord: 200, tally: 100, aegis: 100, demesne: 100 };
}

/**
 * Builds a minimal world-like object.
 *
 * @param {object} opts
 * @param {object} [opts.rateOverrides]      – override specific currency rates
 * @param {number} [opts.wbBuyPrice]         – stub buy price for all WB resources
 * @param {number} [opts.wbSellPrice]        – stub sell price for all WB resources
 */
function makeWorld({ rateOverrides = {}, wbBuyPrice = 500, wbSellPrice = 400 } = {}) {
  const PRE_TAX = Math.floor(wbBuyPrice / 1.1);
  const TAX_RATE = 0.1;

  const world = {
    state: {
      worldBank: {
        currencyRates: Object.assign(defaultRates(), rateOverrides),
        inventory: {
          food: 999_999, water: 999_999,
          key1: 999_999, chest1: 999_999,
        },
      },
      lottery: {
        pool: 10_000_000,
        tickets: {},
        nextTicketId: 1,
        drawings: [],
        currentDrawing: null,
        lastDrawing: null,
        seeded10M: true,
        unclaimed: {},
      },
      globalResources: {},
      day: 0,
    },

    // ── constants ──────────────────────────────────────────────────────────
    PET_ICONS_UNIQUE,
    TICKET_COST,
    MAX_TICKETS_PER_NATION: MAX_TICKETS,
    TICKET_PICK_COUNT,
    CLAIM_WINDOW_MS: 14 * 24 * 60 * 60 * 1000,

    // ── utilities (real implementations from World.prototype) ──────────────
    // Bound in init() below after the object is constructed.

    // ── infrastructure stubs ───────────────────────────────────────────────
    check(condition, message) {
      if (!condition) throw new Error(message);
    },
    refresh() {},

    catalog() {
      return { resources: ['food', 'water', 'oil', 'minerals'] };
    },

    // ── Resource system stub ───────────────────────────────────────────────
    resourceSystem: {
      getWorldBankPrice(_resourceKey, _stage, _globalResources, _nation, _wb) {
        return {
          buyPrice:    wbBuyPrice,
          sellPrice:   wbSellPrice,
          preTaxPrice: PRE_TAX,
          taxRate:     TAX_RATE,
        };
      },
      addResource(n, key, amount) {
        n.resources = n.resources || {};
        n.resources[key] = (n.resources[key] || 0) + amount;
      },
      deductResource(n, key, amount) {
        n.resources = n.resources || {};
        n.resources[key] = Math.max(0, (n.resources[key] || 0) - amount);
      },
      getResourceAmount(n, key) {
        return (n.resources || {})[key] || 0;
      },
      recordFoodWaterPurchase() {},
    },
  };

  // Bind real multi-currency helpers from World.prototype.
  // They depend only on this.state.worldBank.currencyRates and each other.
  world.getCurrencyRate  = World.prototype.getCurrencyRate.bind(world);
  world.balanceFor       = World.prototype.balanceFor.bind(world);
  world.affordabilityMulti = World.prototype.affordabilityMulti.bind(world);
  world.payMulti         = World.prototype.payMulti.bind(world);
  world.creditMulti      = World.prototype.creditMulti.bind(world);

  // Legacy epoch-only helpers (still used by un-rewired actions).
  // WorldCore.affordability / pay only check/touch n.money, so we implement
  // them inline here — same semantics as WorldCore without needing the full
  // core manager graph.
  world.affordability = function (n, cost) {
    const reasons = [];
    if (cost.money !== undefined && n.money + 1e-9 < cost.money) {
      reasons.push(`Need ${cost.money.toLocaleString()} money`);
    }
    return reasons;
  };
  world.pay = function (n, cost, factor = 1) {
    for (const [key, amount] of Object.entries(cost)) {
      if (key === 'money') { n.money -= amount * factor; }
      // resource keys not needed for these tests
    }
  };

  // loanLimitFor bound from World.prototype.
  world.loanLimitFor     = World.prototype.loanLimitFor.bind(world);

  // _getLotteryState is called inside lottery helpers.
  world._getLotteryState = function () {
    return this.state.lottery;
  };

  return world;
}

/**
 * Build a nation with money=0, accord balance = `kronaBalance`, primary
 * currency = 'epoch'.  With accord rate 200, kronaBalance * 200 = epoch value.
 */
function kronaOnlyNation(kronaBalance, opts = {}) {
  return {
    id: opts.id || 'test-nation',
    name: opts.name || 'Kronia',
    money: 0,
    currency: opts.currency || 'epoch',
    currencyBalances: { accord: kronaBalance },
    currencyInvestments: {},
    loans: [],
    taxRevenue: opts.taxRevenue !== undefined ? opts.taxRevenue : 10_000,
    resources: opts.resources || {},
  };
}

/** Build a nation with money=0 and all empty balances (truly empty). */
function emptyNation(opts = {}) {
  return {
    id: opts.id || 'empty-nation',
    name: opts.name || 'Emptonia',
    money: 0,
    currency: opts.currency || 'epoch',
    currencyBalances: {},
    currencyInvestments: {},
    loans: [],
    taxRevenue: opts.taxRevenue !== undefined ? opts.taxRevenue : 10_000,
    resources: opts.resources || {},
  };
}

/** Minimal request-record object (r.nation) the managers expect. */
function makeRequest(nation) {
  return { nation };
}

/** Open an active drawing so lotteryPurchase passes its guard. */
function openDrawing(world) {
  world.state.lottery.currentDrawing = {
    weekStart: Date.now(),
    drawTime: Date.now() + 3_600_000,
    status: 'open',
    ticketsSold: 0,
  };
}

/**
 * Inject an unclaimed prize so lotteryClaim has something to claim.
 * Returns the ticket id.
 */
function injectUnclaimedPrize(world, nation, prize) {
  const ticketId = 999;
  world.state.lottery.unclaimed = world.state.lottery.unclaimed || {};
  world.state.lottery.unclaimed[`uc_${ticketId}`] = {
    ticketId,
    nationId: nation.id,
    nationName: nation.name,
    prize,
    tier: 'FOUR',
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    claimed: false,
  };
  return ticketId;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Total epoch-equivalent value of a nation's balances at current rates. */
function totalBalance(world, n) {
  return World.prototype.balanceFor.call(world, n);
}

// ─── Tests 1-5: un-rewired actions (EXPECTED TO FAIL before task 9.2) ────────

test(
  'test-1 [FAIL before 9.2]: lotteryPurchase — accord-only nation (money=0, accord=600→120k epoch) should succeed but FAILS (uses legacy affordability)',
  () => {
    // accord rate = 200, so 600 accord points = 120,000 epoch ≥ TICKET_COST 100,000
    const world  = makeWorld();
    const n      = kronaOnlyNation(600);
    const r      = makeRequest(n);
    const mgr    = new LotteryManager(world);
    openDrawing(world);

    // After 9.2 this must succeed without throwing.
    // Before 9.2 it throws "Insufficient funds" (affordability only checks n.money = 0).
    // This test is EXPECTED TO FAIL (throw) until task 9.2 rewires lotteryPurchase.
    const result = mgr.lotteryPurchase(r, 1, null);
    assert.ok(result && result.ok, 'lotteryPurchase must return { ok: true } for a accord-solvent nation');

    // After rewire: accord balance decreased by ceil(100000/200) = 500 accord.
    assert.ok(
      n.currencyBalances.accord < 600,
      'accord balance must decrease after a successful ticket purchase',
    );
  },
);

test(
  'test-2 [FAIL before 9.2]: worldBankBuy — accord-only nation (money=0, accord sufficient) should succeed but FAILS (uses legacy affordability)',
  () => {
    // wbBuyPrice = 500 epoch; accord rate = 200; need ceil(500/200)=3 accord points.
    // We give 10 accord (= 2000 epoch) to be clearly sufficient.
    const world = makeWorld({ wbBuyPrice: 500 });
    const n     = kronaOnlyNation(10); // 10 × 200 = 2000 epoch
    const r     = makeRequest(n);
    const mgr   = new TradeManager(world);

    // After 9.2 this must succeed without throwing.
    // Before 9.2: throws "Insufficient funds".
    mgr.worldBankAction(r, 'worldBankBuy', { resource: 'food', amount: 1 });

    // After rewire: accord balance must have decreased.
    assert.ok(
      n.currencyBalances.accord < 10,
      'accord balance must decrease after a successful worldBankBuy',
    );
  },
);

test(
  'test-3 [FAIL before 9.2]: worldBankSell — proceeds land in n.money (not currencyBalances[primary])',
  () => {
    // worldBankSell does n.money += revenue directly instead of creditMulti.
    // A accord-primary nation should receive proceeds in currencyBalances.accord.
    const world = makeWorld({ wbSellPrice: 400 });
    // Nation with accord as primary currency and 1 food to sell.
    const n = kronaOnlyNation(0, { currency: 'accord', resources: { food: 10 } });
    n.id = 'seller-nation';
    const r   = makeRequest(n);
    const mgr = new TradeManager(world);

    // worldBankSell does NOT check affordability — it credits proceeds.
    // It should NOT throw, but proceeds go to wrong place (n.money).
    let threw = false;
    try {
      mgr.worldBankAction(r, 'worldBankSell', { resource: 'food', amount: 1 });
    } catch (err) {
      threw = true;
    }

    assert.strictEqual(threw, false, 'worldBankSell should not throw');

    // After rewire (task 9.2) proceeds go to currencyBalances[primary] (accord), not n.money.
    assert.strictEqual(
      n.money,
      0,
      'worldBankSell must NOT credit n.money for a accord-primary nation',
    );
    assert.ok(
      (n.currencyBalances.accord || 0) > 0,
      'worldBankSell must credit currencyBalances.accord for a accord-primary nation',
    );
  },
);

test(
  'test-4 [FAIL before 9.2]: currencyBuy — accord-only nation (money=0, accord sufficient) should succeed but FAILS (uses legacy affordability)',
  () => {
    // currencyBuy: buy 1 point of imperium at rate 100 → cost = ceil(1 * 100) = 100 epoch.
    // accord rate = 200, 1 accord = 200 epoch, so 1 accord is enough.
    const world = makeWorld();
    const n     = kronaOnlyNation(5); // 5 × 200 = 1000 epoch, clearly sufficient
    const r     = makeRequest(n);
    const mgr   = new TradeManager(world);

    // After 9.2 this must succeed without throwing.
    // Before 9.2: throws "Insufficient funds".
    mgr.currencyBuy(r, { currencyKey: 'imperium', points: 1 });

    // After rewire: accord balance must have decreased.
    assert.ok(
      n.currencyBalances.accord < 5,
      'accord balance must decrease after a successful currencyBuy',
    );
  },
);

test(
  'test-5 [FAIL before 9.2]: lotteryClaim — proceeds land in n.money, not currencyBalances[primary]',
  () => {
    // lotteryClaim does n.money += prize; for a accord-primary nation this is wrong.
    const world     = makeWorld();
    const prize     = 50_000;
    const n         = kronaOnlyNation(0, { currency: 'accord' });
    n.id            = 'claim-nation';
    const r         = makeRequest(n);
    const ticketId  = injectUnclaimedPrize(world, n, prize);
    const mgr       = new LotteryManager(world);

    let threw = false;
    try {
      mgr.lotteryClaim(r, ticketId);
    } catch (err) {
      threw = true;
    }

    assert.strictEqual(threw, false, 'lotteryClaim should not throw');

    // After rewire (task 9.2) proceeds go to currencyBalances[primary] (accord) via creditMulti.
    assert.strictEqual(n.money, 0,
      'lotteryClaim must NOT credit n.money for a accord-primary nation');
    assert.ok(
      (n.currencyBalances.accord || 0) > 0,
      'lotteryClaim must credit currencyBalances.accord for a accord-primary nation',
    );
  },
);

// ─── Test 6: Property — un-rewired actions fail on empty nation ───────────────

test(
  'test-6 [PASS]: property ≥50 iterations — truly empty nation is rejected by all un-rewired actions',
  () => {
    const rand      = mulberry32(0xE0001 | 0);
    let iterations  = 0;

    for (let i = 0; i < 60; i++) {
      // Vary the accord rate to make it a real property test.
      const kronaRate  = randInt(rand, 100, 400);
      const world      = makeWorld({ rateOverrides: { accord: kronaRate } });
      openDrawing(world);

      const emptyN     = emptyNation({ id: `empty-${i}` });
      const rEmpty     = makeRequest(emptyN);

      // ── lotteryPurchase on empty nation ──────────────────────────────────
      let threw = false;
      try {
        new LotteryManager(world).lotteryPurchase(rEmpty, 1, null);
      } catch (err) {
        threw = true;
      }
      assert.strictEqual(threw, true, `iter ${i}: empty nation must be rejected by lotteryPurchase`);

      // ── currencyBuy on empty nation ───────────────────────────────────────
      threw = false;
      try {
        new TradeManager(world).currencyBuy(rEmpty, { currencyKey: 'imperium', points: 1 });
      } catch (err) {
        threw = true;
      }
      assert.strictEqual(threw, true, `iter ${i}: empty nation must be rejected by currencyBuy`);

      // ── worldBankBuy on empty nation ──────────────────────────────────────
      threw = false;
      try {
        new TradeManager(world).worldBankAction(rEmpty, 'worldBankBuy', { resource: 'food', amount: 1 });
      } catch (err) {
        threw = true;
      }
      assert.strictEqual(threw, true, `iter ${i}: empty nation must be rejected by worldBankBuy`);

      iterations++;
    }

    assert.ok(iterations >= 50,
      `property test must run at least 50 iterations (ran ${iterations})`);
  },
);

// ─── Test 7: worldBankRepay (ALREADY rewired in task 5.3) → PASS ─────────────

test(
  'test-7 [PASS — already rewired 5.3]: worldBankRepay — accord-only nation repays a loan',
  () => {
    // accord rate = 200; 5 accord = 1000 epoch; repay 500 epoch.
    const world  = makeWorld();
    const n      = kronaOnlyNation(5); // 5 × 200 = 1000 epoch
    n.loans      = [{ id: 'loan-abc', principal: 500, owed: 500, rate: 0.2, takenAt: 0, status: 'active' }];
    const r      = makeRequest(n);
    const mgr    = new TradeManager(world);

    const totalBefore = totalBalance(world, n); // 1000
    assert.ok(totalBefore >= 500, 'nation must be solvent before repayment');

    let threw = false;
    try {
      mgr.worldBankAction(r, 'worldBankRepay', { loanId: 'loan-abc', amount: 500 });
    } catch (err) {
      threw = true;
      assert.fail(`worldBankRepay should NOT throw for a accord-solvent nation: ${err.message}`);
    }

    assert.strictEqual(threw, false, 'worldBankRepay must succeed for accord-only nation');
    assert.strictEqual(n.loans[0].owed, 0, 'loan owed must reach 0 after full repayment');
    assert.strictEqual(n.loans[0].status, 'repaid', 'loan status must become "repaid"');

    // Balance must have decreased by approximately 500 epoch.
    // payMulti ceil-converts: ceil(500/200) = 3 accord = 600 epoch spent.
    // Acceptable range: [500, 500 + rate) where rate = 200 for accord.
    const totalAfter = totalBalance(world, n);
    assert.ok(
      totalBefore - totalAfter >= 500 && totalBefore - totalAfter < 700,
      `balance must decrease by ~500 (ceil rounding up to one accord point); got decrease of ${totalBefore - totalAfter}`,
    );
  },
);

// ─── Test 7b: worldBankRepay — empty nation is still rejected ────────────────

test(
  'test-7b [PASS]: worldBankRepay — empty nation is rejected (no funds to cover repayment)',
  () => {
    const world = makeWorld();
    const n     = emptyNation();
    n.loans     = [{ id: 'loan-xyz', principal: 500, owed: 500, rate: 0.2, takenAt: 0, status: 'active' }];
    const r     = makeRequest(n);
    const mgr   = new TradeManager(world);

    let threw = false;
    try {
      mgr.worldBankAction(r, 'worldBankRepay', { loanId: 'loan-xyz', amount: 500 });
    } catch (err) {
      threw = true;
      assert.match(err.message, /insufficient funds/i,
        `expected "Insufficient funds" but got: ${err.message}`);
    }

    assert.strictEqual(threw, true, 'empty nation must be rejected by worldBankRepay');
    assert.strictEqual(n.loans[0].owed, 500, 'owed must be unchanged after failed repayment');
    assert.strictEqual(n.loans[0].status, 'active', 'loan status must remain "active"');
  },
);

// ─── Test 8: worldBankLoan credit (ALREADY rewired in task 5.3) → PASS ───────

test(
  'test-8 [PASS — already rewired 5.3]: worldBankLoan — nation with money=0 takes $250k loan; proceeds go to currencyBalances[primary]',
  () => {
    // loanLimitFor floor = 250,000 for new nation with taxRevenue = 0.
    // creditMulti converts 250,000 epoch → accord: floor(250000 / 200) = 1250 accord.
    const world = makeWorld();
    const n     = kronaOnlyNation(0, { currency: 'accord', taxRevenue: 0 });
    n.id        = 'new-nation';
    const r     = makeRequest(n);
    const mgr   = new TradeManager(world);

    assert.strictEqual(world.loanLimitFor(n), 250_000,
      'new nation with 0 taxRevenue must have 250,000 loan limit');

    let threw = false;
    try {
      mgr.worldBankAction(r, 'worldBankLoan', { amount: 250_000 });
    } catch (err) {
      threw = true;
      assert.fail(`worldBankLoan should NOT throw: ${err.message}`);
    }

    assert.strictEqual(threw, false, 'worldBankLoan must succeed for new nation');

    // Loan recorded correctly.
    assert.strictEqual(n.loans.length, 1, 'nation must have exactly one loan');
    const loan = n.loans[0];
    assert.strictEqual(loan.principal, 250_000, 'loan principal must be 250,000');
    assert.strictEqual(loan.owed, 300_000, 'loan owed must be 250,000 × 1.2 = 300,000');
    assert.strictEqual(loan.status, 'active', 'loan status must be "active"');

    // creditMulti puts proceeds into currencyBalances[primary] = 'accord'.
    // 250,000 epoch / 200 rate = 1250 accord (floored).
    const expectedKrona = Math.floor(250_000 / 200);
    assert.strictEqual(
      n.currencyBalances.accord,
      expectedKrona,
      `proceeds must land in currencyBalances.accord as ${expectedKrona} (got ${n.currencyBalances.accord})`,
    );
    // n.money must remain 0 (creditMulti targets the primary currency balance).
    assert.strictEqual(n.money, 0, 'n.money must stay 0 after creditMulti to accord');
  },
);

// ─── Test 8b: worldBankLoan — credit goes to epoch-primary nation ─────────────

test(
  'test-8b [PASS]: worldBankLoan — epoch-primary nation receives proceeds in currencyBalances.epoch',
  () => {
    const world = makeWorld();
    const n     = kronaOnlyNation(0, { currency: 'epoch', taxRevenue: 0 });
    n.id        = 'epoch-new-nation';
    const r     = makeRequest(n);
    const mgr   = new TradeManager(world);

    mgr.worldBankAction(r, 'worldBankLoan', { amount: 250_000 });

    // For epoch-primary, creditMulti should put the amount in currencyBalances.epoch
    // (or n.money if no currencyBalances key exists, depending on implementation).
    // The critical check: the proceeds exist and total balance = 250,000.
    const totalAfter = totalBalance(world, n);
    assert.strictEqual(totalAfter, 250_000,
      'epoch-primary nation total balance must equal loan amount after creditMulti');
  },
);
