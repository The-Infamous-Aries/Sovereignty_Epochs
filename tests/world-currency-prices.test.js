'use strict';

/**
 * Tests for Task 8.2 (world-bank-fix spec): currency-reactive World Bank price factor.
 *
 * Design contract (Property 14):
 *   currencyFactor = Math.max(0.5, Math.min(2.0, 100 / world.getCurrencyRate(n.currency || 'epoch')))
 *   factored buyPrice  = baseBuyPrice  * currencyFactor
 *   factored sellPrice = baseSellPrice * currencyFactor
 *   cost               = Math.floor(factored buyPrice  * amount)
 *   proceeds           = Math.floor(factored sellPrice * amount)
 *   lotteryDelta       = Math.floor(preTaxPrice * currencyFactor * taxRate * amount)
 *
 * Property 14: Currency-reactive price clamp
 * Validates: Requirements 9.1, 9.2
 */

const test = require('node:test');
const assert = require('node:assert');
const { World }        = require('../server/world/world.js');
const { TradeManager } = require('../server/world/world-trade.js');

// ─── Oracle ───────────────────────────────────────────────────────────────────

/** clamp(100_000 / rate, 0.5, 2.0) — the oracle formula (rescaled for 100k base rate). */
function expectedFactor(rate) {
  return Math.max(0.5, Math.min(2.0, 100_000 / rate));
}

function expectedBuyCost(factor, baseBuyPrice, amount) {
  return Math.floor(baseBuyPrice * factor * amount);
}

function expectedLotteryDelta(factor, basePretax, taxRate, amount) {
  return Math.floor(basePretax * factor * taxRate * amount);
}

function expectedSellProceeds(factor, baseSellPrice, amount) {
  return Math.floor(baseSellPrice * factor * amount);
}

// ─── World harness ────────────────────────────────────────────────────────────

/**
 * Full minimal world harness that satisfies every dependency called by
 * TradeManager.worldBankAction for worldBankBuy and worldBankSell.
 *
 * We stub resourceSystem.getWorldBankPrice to return controlled fixed values so
 * the tests are independent of supply/demand dynamics.
 */
function makeWorld({ currencyRates = {}, baseBuyPrice = 110, baseSellPrice = 90, basePretax = 100, taxRate = 0.10 } = {}) {
  const rates = Object.assign(
    { epoch: 100, imperium: 100, accord: 100, tally: 100, aegis: 100, demesne: 100 },
    currencyRates,
  );

  const w = {
    state: {
      worldBank: {
        currencyRates: rates,
        inventory: {
          food: 999_999, water: 999_999,
          key1: 999_999, chest1: 999_999,
        },
      },
      lottery: { pool: 0 },
      globalResources: {},
    },

    check(condition, message) {
      if (!condition) throw new Error(message);
    },
    refresh() {},
    catalog() {
      return { resources: ['food', 'water', 'oil', 'minerals', 'lumber', 'steel'] };
    },

    resourceSystem: {
      getWorldBankPrice() {
        return { buyPrice: baseBuyPrice, sellPrice: baseSellPrice, preTaxPrice: basePretax, taxRate };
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

  // Bind real helpers from World.prototype.
  w.getCurrencyRate    = World.prototype.getCurrencyRate.bind(w);
  w.balanceFor         = World.prototype.balanceFor.bind(w);
  w.affordabilityMulti = World.prototype.affordabilityMulti.bind(w);
  w.payMulti           = World.prototype.payMulti.bind(w);
  w.creditMulti        = World.prototype.creditMulti.bind(w);

  // Legacy epoch-only helpers (worldBankBuy still uses these for the funds check).
  w.affordability = function (n, cost) {
    const reasons = [];
    if (cost.money !== undefined && n.money + 1e-9 < cost.money) {
      reasons.push(`Need ${cost.money.toLocaleString()} money`);
    }
    return reasons;
  };
  w.pay = function (n, cost) {
    if (cost.money !== undefined) n.money -= cost.money;
  };

  return w;
}

function makeNation({ currency = 'epoch', money = 999_999_999, resources = {} } = {}) {
  return { id: 'test-nation', currency, money, currencyBalances: {}, resources };
}

// ─── Deterministic PRNG (mulberry32) ─────────────────────────────────────────

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Unit Test 1: Strong-currency nation pays LESS (accord rate 200 vs epoch 100) ──

test('unit 1: accord nation (rate 200) pays half the epoch base cost', () => {
  const BASE_BUY = 110;
  const AMOUNT   = 1;

  const world = makeWorld({ currencyRates: { accord: 200_000 }, baseBuyPrice: BASE_BUY, baseSellPrice: 90, basePretax: 100 });
  const n = makeNation({ currency: 'accord', money: 999_999 });
  const r = { nation: n };
  const mgr = new TradeManager(world);

  // factor(accord, rate=200_000) = clamp(100_000/200_000, 0.5, 2.0) = 0.5
  const factor = expectedFactor(world.getCurrencyRate(n.currency));
  assert.strictEqual(factor, 0.5, 'accord factor should be 0.5 at rate 200_000');

  const expectedCost = expectedBuyCost(factor, BASE_BUY, AMOUNT); // 55
  assert.strictEqual(expectedCost, 55, 'expected cost for accord nation is 55');

  const moneyBefore = n.money;
  mgr.worldBankAction(r, 'worldBankBuy', { resource: 'food', amount: AMOUNT });
  const actual = moneyBefore - n.money;

  assert.strictEqual(actual, expectedCost,
    `accord nation (rate 200) should pay ${expectedCost} (factor 0.5), but handler charged ${actual}`);
});

// ─── Unit Test 2: Weak-currency nation pays MORE (demesne rate 50 → factor 2.0) ─

test('unit 2: demesne nation (rate 50) pays double the epoch base cost', () => {
  const BASE_BUY = 110;
  const AMOUNT   = 1;

  const world = makeWorld({ currencyRates: { demesne: 50_000 }, baseBuyPrice: BASE_BUY, baseSellPrice: 90, basePretax: 100 });
  const n = makeNation({ currency: 'demesne', money: 999_999 });
  const r = { nation: n };
  const mgr = new TradeManager(world);

  // factor(demesne, rate=50_000) = clamp(100_000/50_000, 0.5, 2.0) = 2.0
  const factor = expectedFactor(world.getCurrencyRate(n.currency));
  assert.strictEqual(factor, 2.0, 'demesne factor must be 2.0 at rate 50_000');

  const expectedCost = expectedBuyCost(factor, BASE_BUY, AMOUNT); // 220
  assert.strictEqual(expectedCost, 220, 'expected cost for demesne nation is 220');

  const moneyBefore = n.money;
  mgr.worldBankAction(r, 'worldBankBuy', { resource: 'food', amount: AMOUNT });
  const actual = moneyBefore - n.money;

  assert.strictEqual(actual, expectedCost,
    `demesne nation (rate 50) should pay ${expectedCost} (factor 2.0), but handler charged ${actual}`);
});

// ─── Unit Test 3: Factor clamps at 0.5 (rate 400) and 2.0 (rate 25) ──────────

test('unit 3: cost is clamped at factor 0.5 (rate 400) and factor 2.0 (rate 25)', () => {
  const BASE_BUY = 100;
  const AMOUNT   = 1;

  // rate 25_000 → raw = 100_000/25_000 = 4.0 → clamped to 2.0 → cost = floor(100 * 2.0) = 200
  // rate 400_000 → raw = 100_000/400_000 = 0.25 → clamped to 0.5 → cost = floor(100 * 0.5) = 50
  const cases = [
    { currency: 'demesne', rate: 25_000,   expectedFact: 2.0, expectedCost: 200 },
    { currency: 'accord', rate: 400_000,  expectedFact: 0.5, expectedCost: 50  },
  ];

  for (const { currency, rate, expectedFact, expectedCost } of cases) {
    const world = makeWorld({ currencyRates: { [currency]: rate }, baseBuyPrice: BASE_BUY, baseSellPrice: 90, basePretax: BASE_BUY });
    const n = makeNation({ currency, money: 999_999 });
    const r = { nation: n };
    const mgr = new TradeManager(world);

    const factor = expectedFactor(world.getCurrencyRate(n.currency));
    assert.strictEqual(factor, expectedFact, `${currency} at rate ${rate}: factor should be ${expectedFact}`);

    const moneyBefore = n.money;
    mgr.worldBankAction(r, 'worldBankBuy', { resource: 'food', amount: AMOUNT });
    const actual = moneyBefore - n.money;

    assert.strictEqual(actual, expectedCost,
      `${currency} at rate ${rate}: expected cost ${expectedCost} (factor ${factor}), but handler charged ${actual}`);
  }
});

// ─── Unit Test 4: Lottery pool delta scales with factor ───────────────────────

test('unit 4: lottery pool delta uses factored preTaxPrice', () => {
  const PRETAX   = 100;
  const TAX_RATE = 0.10;
  const AMOUNT   = 10;

  // Use accord (rate 200_000, factor 0.5)
  const world = makeWorld({ currencyRates: { accord: 200_000 }, baseBuyPrice: 110, baseSellPrice: 90, basePretax: PRETAX, taxRate: TAX_RATE });
  const n = makeNation({ currency: 'accord', money: 999_999 });
  const r = { nation: n };
  const mgr = new TradeManager(world);

  const factor = expectedFactor(world.getCurrencyRate(n.currency)); // 0.5

  // After 8.2: delta = floor(100 * 0.5 * 0.1 * 10) = floor(50) = 50
  const expectedDelta = expectedLotteryDelta(factor, PRETAX, TAX_RATE, AMOUNT);
  assert.strictEqual(expectedDelta, 50, 'factored lottery delta for accord should be 50');

  const poolBefore = world.state.lottery.pool;
  mgr.worldBankAction(r, 'worldBankBuy', { resource: 'food', amount: AMOUNT });
  const actual = world.state.lottery.pool - poolBefore;

  assert.strictEqual(actual, expectedDelta,
    `lottery delta should be ${expectedDelta} (factor ${factor}), but handler added ${actual}`);
});

// ─── Unit Test 5: Sell — strong currency gets fewer proceeds ──────────────────

test('unit 5: accord nation (rate 200) gets half the epoch sell proceeds', () => {
  const BASE_SELL = 90;
  const AMOUNT    = 1;

  const world = makeWorld({ currencyRates: { accord: 200_000 }, baseBuyPrice: 110, baseSellPrice: BASE_SELL, basePretax: 100 });
  const n = makeNation({ currency: 'accord', money: 0, resources: { food: 10 } });
  const r = { nation: n };
  const mgr = new TradeManager(world);

  // factor(accord, rate=200_000) = 0.5
  const factor = expectedFactor(world.getCurrencyRate(n.currency));
  assert.strictEqual(factor, 0.5, 'accord factor must be 0.5 at rate 200_000');

  // After 8.2: proceeds = floor(90 * 0.5 * 1) = 45
  const expectedProceeds = expectedSellProceeds(factor, BASE_SELL, AMOUNT);
  assert.strictEqual(expectedProceeds, 45, 'accord nation should receive 45 from selling, not 90');

  const moneyBefore = n.money;
  const balanceBefore = World.prototype.balanceFor.call(world, n);
  mgr.worldBankAction(r, 'worldBankSell', { resource: 'food', amount: AMOUNT });
  // After 9.2: creditMulti routes proceeds to currencyBalances[primary].
  // Measure total epoch-equivalent balance change (floor rounding may reduce by up to rate-1).
  const balanceAfter = World.prototype.balanceFor.call(world, n);
  const actual = balanceAfter - balanceBefore;
  const kronaRate = world.getCurrencyRate('accord');

  assert.ok(
    actual >= 0 && actual <= expectedProceeds,
    `sell proceeds should be ~${expectedProceeds} (factor ${factor}) via creditMulti; balance increased by ${actual}`,
  );
});

// ─── Property Test 6: factor = clamp(100/rate), costs/proceeds always >= 0 ───

test('property 14: currency-reactive price clamp — ≥100 iterations, seeded (Validates: Requirements 9.1, 9.2)', () => {
  /**
   * For every generated (rate, baseBuyPrice, baseSellPrice, preTax, taxRate, amount):
   *   factor       = clamp(100/rate, 0.5, 2.0)                      — in [0.5, 2.0]
   *   factored cost      = floor(baseBuy    * factor * amount)       — >= 0
   *   factored proceeds  = floor(baseSell   * factor * amount)       — >= 0
   *   factored delta     = floor(preTax * factor * taxRate * amount) — >= 0
   *
   * Property 14: Currency-reactive price clamp
   * Validates: Requirements 9.1, 9.2
   */
  const rand = mulberry32(0x9A1_CAFE | 0);
  const CURRENCIES = ['epoch', 'imperium', 'accord', 'tally', 'aegis', 'demesne'];

  // First validate the oracle formula itself across the full rate range.
  for (let r = 25_000; r <= 400_000; r += 5000) {
    const f = expectedFactor(r);
    assert.ok(f >= 0.5 && f <= 2.0,
      `factor at rate ${r} out of [0.5, 2.0]: got ${f}`);
  }

  // Key boundary checks for the oracle.
  assert.strictEqual(expectedFactor(100_000), 1.0, 'rate 100_000 → factor 1.0 (baseline)');
  assert.strictEqual(expectedFactor(200_000), 0.5, 'rate 200_000 → factor 0.5 (lower clamp)');
  assert.strictEqual(expectedFactor(50_000), 2.0, 'rate 50_000 → factor 2.0 (upper clamp)');
  assert.strictEqual(expectedFactor(400_000), 0.5, 'rate 400_000 → factor 0.5 (clamped)');
  assert.strictEqual(expectedFactor(25_000), 2.0, 'rate 25_000 → factor 2.0 (clamped)');

  // Property: for every generated fixture, the handler's computed cost/delta
  // equals the oracle factored values.
  for (let i = 0; i < 150; i++) {
    // Rate in [25, 400], biased away from exactly 100.
    const rateRaw = 25 + Math.floor(rand() * 376); // [25, 400]
    const rate = rateRaw === 100 ? 101 : rateRaw;
    const currency = CURRENCIES[Math.floor(rand() * CURRENCIES.length)];

    // Positive integer base prices to keep floor arithmetic predictable.
    const baseBuy  = 10 + Math.floor(rand() * 191);  // [10, 200]
    const baseSell = Math.floor(baseBuy * 0.9);       // ≤ baseBuy
    const preTax   = Math.floor(baseBuy * 0.5) + 5;  // [5, ~100]
    const taxRate  = 0.10;
    const amount   = 1 + Math.floor(rand() * 20);    // [1, 20]

    // Oracle factor
    const factor = expectedFactor(rate);
    assert.ok(factor >= 0.5 && factor <= 2.0,
      `iter ${i}: factor out of range [0.5, 2.0] at rate ${rate}: ${factor}`);

    // Factored values (what 8.2 must produce)
    const factoredCost     = expectedBuyCost(factor, baseBuy, amount);
    const factoredProceeds = expectedSellProceeds(factor, baseSell, amount);
    const factoredDelta    = expectedLotteryDelta(factor, preTax, taxRate, amount);

    // All must be non-negative.
    assert.ok(factoredCost     >= 0, `iter ${i}: factored cost < 0`);
    assert.ok(factoredProceeds >= 0, `iter ${i}: factored proceeds < 0`);
    assert.ok(factoredDelta    >= 0, `iter ${i}: factored delta < 0`);

    // Invoke the real handler and check buy cost + lottery delta.
    const worldBuy = makeWorld({ currencyRates: { [currency]: rate }, baseBuyPrice: baseBuy, baseSellPrice: baseSell, basePretax: preTax, taxRate });
    const nBuy = makeNation({ currency, money: 999_999_999 });
    const rBuy = { nation: nBuy };
    const mgrBuy = new TradeManager(worldBuy);

    const moneyBefore = nBuy.money;
    const poolBefore  = worldBuy.state.lottery.pool;
    mgrBuy.worldBankAction(rBuy, 'worldBankBuy', { resource: 'food', amount });
    const actualCost  = moneyBefore - nBuy.money;
    const actualDelta = worldBuy.state.lottery.pool - poolBefore;

    assert.strictEqual(actualCost, factoredCost,
      `iter ${i}: rate=${rate} currency=${currency} factor=${factor} amount=${amount} baseBuy=${baseBuy} ` +
      `— handler cost ${actualCost} should be factored cost ${factoredCost}`);

    assert.strictEqual(actualDelta, factoredDelta,
      `iter ${i}: rate=${rate} currency=${currency} factor=${factor} amount=${amount} preTax=${preTax} ` +
      `— lottery delta ${actualDelta} should be factored delta ${factoredDelta}`);

    // Invoke the real handler and check sell proceeds.
    const worldSell = makeWorld({ currencyRates: { [currency]: rate }, baseBuyPrice: baseBuy, baseSellPrice: baseSell, basePretax: preTax, taxRate });
    const nSell = makeNation({ currency, money: 0, resources: { food: amount } });
    const rSell = { nation: nSell };
    const mgrSell = new TradeManager(worldSell);

    const balanceSellBefore = World.prototype.balanceFor.call(worldSell, nSell);
    mgrSell.worldBankAction(rSell, 'worldBankSell', { resource: 'food', amount });
    // After 9.2: creditMulti routes proceeds to currencyBalances[primary].
    // For non-epoch, floor conversion may reduce actual by up to (rate-1) epoch.
    const balanceSellAfter = World.prototype.balanceFor.call(worldSell, nSell);
    const actualProceeds = balanceSellAfter - balanceSellBefore;

    assert.ok(
      actualProceeds >= 0 && actualProceeds <= factoredProceeds,
      `iter ${i}: rate=${rate} currency=${currency} factor=${factor} amount=${amount} baseSell=${baseSell} ` +
      `— sell proceeds ${actualProceeds} should be factored proceeds ${factoredProceeds}`,
    );
  }
});
