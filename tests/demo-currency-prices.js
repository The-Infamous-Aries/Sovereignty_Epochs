'use strict';

/**
 * Demo for Task 8.3 (world-bank-fix spec): currency-reactive World Bank prices.
 *
 * Scenario A — Buy price difference (aurel rate 100 vs krona rate 200):
 *   Two identical nations (same money, same currencyBalances), one on aurel (rate 100),
 *   one on krona (rate 200). Both buy 1 unit of food.
 *   Assert: krona cost = floor(aurelCost * 0.5).
 *
 * Scenario B — Clamp verification:
 *   rate 200 → factor 0.5    → price = floor(baseCost * 0.5)
 *   rate  50 → factor 2.0    → price = floor(baseCost * 2.0)
 *   rate 400 → factor 0.5    → price = floor(baseCost * 0.5)  (same as rate 200, clamped)
 *   rate  25 → factor 2.0    → price = floor(baseCost * 2.0)  (same as rate 50, clamped)
 *
 * Run: node tests/demo-currency-prices.js
 * Exit 0 on full pass; exit 1 on any failure.
 */

const { World }        = require('../server/world.js');
const { TradeManager } = require('../server/world-trade.js');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
function expectedFactor(rate) { return clamp(100 / rate, 0.5, 2.0); }

// ─── World harness (mirrors world-currency-prices.test.js) ───────────────────

const BASE_BUY   = 110;   // base buy price from stub resourceSystem
const BASE_SELL  = 90;
const PRE_TAX    = 100;   // base pre-tax price
const TAX_RATE   = 0.10;

function makeWorld(currencyRates = {}) {
  const rates = Object.assign(
    { aurel: 100, velt: 100, krona: 100, drachma: 100, sovereign: 100, talon: 100 },
    currencyRates,
  );

  const w = {
    state: {
      worldBank: {
        currencyRates: rates,
        inventory: { food: 999_999, water: 999_999, key1: 999_999, chest1: 999_999 },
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
        return { buyPrice: BASE_BUY, sellPrice: BASE_SELL, preTaxPrice: PRE_TAX, taxRate: TAX_RATE };
      },
      addResource(n, key, amount) {
        n.resources = n.resources || {};
        n.resources[key] = (n.resources[key] || 0) + amount;
      },
      deductResource(n, key, amount) {
        n.resources = n.resources || {};
        n.resources[key] = Math.max(0, (n.resources[key] || 0) - amount);
      },
      getResourceAmount(n, key) { return (n.resources || {})[key] || 0; },
      recordFoodWaterPurchase() {},
    },
  };

  // Bind real helpers from World.prototype.
  w.getCurrencyRate    = World.prototype.getCurrencyRate.bind(w);
  w.balanceFor         = World.prototype.balanceFor.bind(w);
  w.affordabilityMulti = World.prototype.affordabilityMulti.bind(w);
  w.payMulti           = World.prototype.payMulti.bind(w);
  w.creditMulti        = World.prototype.creditMulti.bind(w);

  // Legacy aurel-only helpers (worldBankBuy uses these for the funds check).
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

function makeNation(currency) {
  return {
    id: `demo-${currency}`,
    currency,
    money:            999_999_999,
    currencyBalances: {},
    resources:        {},
  };
}

function buyOne(world, currency) {
  const n = makeNation(currency);
  const mgr = new TradeManager(world);
  const moneyBefore = n.money;
  mgr.worldBankAction({ nation: n }, 'worldBankBuy', { resource: 'food', amount: 1 });
  return moneyBefore - n.money;
}

// ─── Failure tracking ─────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function pass(label) {
  console.log(`  ✓  ${label}`);
  passed++;
}

function fail(label, detail) {
  console.error(`  ✗  ${label}`);
  console.error(`       ${detail}`);
  failed++;
}

// ─── Scenario A — Buy price difference ───────────────────────────────────────

console.log('\n=== Scenario A: Buy price difference (aurel rate 100 vs krona rate 200) ===\n');

const worldA = makeWorld({ aurel: 100, krona: 200 });
const aurelCost = buyOne(worldA, 'aurel');  // factor = clamp(100/100, 0.5, 2.0) = 1.0
const kronaCost = buyOne(worldA, 'krona'); // factor = clamp(100/200, 0.5, 2.0) = 0.5

const expectedKronaCost = Math.floor(aurelCost * 0.5);
console.log(`  aurel (rate 100, factor 1.0) → cost = ${aurelCost}`);
console.log(`  krona (rate 200, factor 0.5) → cost = ${kronaCost}`);
console.log(`  expected krona cost = floor(${aurelCost} × 0.5) = ${expectedKronaCost}\n`);

if (kronaCost === expectedKronaCost) {
  pass(`krona cost (${kronaCost}) = floor(aurelCost × 0.5) = ${expectedKronaCost}`);
} else {
  fail(
    `krona cost mismatch`,
    `expected floor(${aurelCost} × 0.5) = ${expectedKronaCost}, got ${kronaCost}`,
  );
}

// ─── Scenario B — Clamp verification ─────────────────────────────────────────

console.log('\n=== Scenario B: Clamp verification ===\n');

const CLAMP_CASES = [
  { rate: 200, currency: 'krona',    expectedFact: 0.5, label: 'rate 200 → factor 0.5 (lower clamp, reached)' },
  { rate:  50, currency: 'talon',    expectedFact: 2.0, label: 'rate  50 → factor 2.0 (upper clamp, reached)' },
  { rate: 400, currency: 'drachma',  expectedFact: 0.5, label: 'rate 400 → factor 0.5 (clamped, beyond lower)' },
  { rate:  25, currency: 'velt',     expectedFact: 2.0, label: 'rate  25 → factor 2.0 (clamped, beyond upper)' },
];

// Base cost at factor 1.0 (rate 100 aurel world): floor(BASE_BUY * 1.0 * 1) = 110
const baseWorld = makeWorld({ aurel: 100 });
const baseCost  = buyOne(baseWorld, 'aurel'); // 110

console.log(`  Base cost (aurel, rate 100, factor 1.0) = ${baseCost}\n`);

// Table header
console.log(`  ${'Rate'.padStart(5)}  ${'Currency'.padEnd(10)}  ${'Factor'.padEnd(7)}  ${'ExpectedPrice'.padEnd(14)}  ${'ActualPrice'.padEnd(12)}  Result`);
console.log(`  ${'─'.repeat(5)}  ${'─'.repeat(10)}  ${'─'.repeat(7)}  ${'─'.repeat(14)}  ${'─'.repeat(12)}  ──────`);

for (const { rate, currency, expectedFact, label } of CLAMP_CASES) {
  const world = makeWorld({ [currency]: rate });
  const actual = buyOne(world, currency);

  const computedFactor = expectedFactor(rate);
  const expectedPrice  = Math.floor(baseCost * expectedFact);

  const factorOk = computedFactor === expectedFact;
  const priceOk  = actual === expectedPrice;
  const result   = factorOk && priceOk ? 'PASS' : 'FAIL';

  console.log(
    `  ${String(rate).padStart(5)}  ${currency.padEnd(10)}  ${String(computedFactor).padEnd(7)}  ${String(expectedPrice).padEnd(14)}  ${String(actual).padEnd(12)}  ${result}`,
  );

  if (!factorOk) {
    fail(`${label} — factor`, `expected ${expectedFact}, got ${computedFactor}`);
  } else if (!priceOk) {
    fail(`${label} — price`, `expected floor(${baseCost} × ${expectedFact}) = ${expectedPrice}, got ${actual}`);
  } else {
    pass(label);
  }
}

// Extra: verify rate 400 and rate 200 produce identical prices (both clamped to 0.5)
console.log('');
{
  const w200 = makeWorld({ krona: 200 });
  const w400 = makeWorld({ drachma: 400 });
  const cost200 = buyOne(w200, 'krona');
  const cost400 = buyOne(w400, 'drachma');

  if (cost200 === cost400) {
    pass(`rate 200 and rate 400 produce same price (${cost200}) — both clamped to factor 0.5`);
  } else {
    fail('rate 200 vs rate 400 parity', `rate 200 → ${cost200}, rate 400 → ${cost400} (should be equal)`);
  }
}

// Extra: verify rate 25 and rate 50 produce identical prices (both clamped to 2.0)
{
  const w50  = makeWorld({ talon: 50 });
  const w25  = makeWorld({ velt: 25 });
  const cost50 = buyOne(w50, 'talon');
  const cost25 = buyOne(w25, 'velt');

  if (cost50 === cost25) {
    pass(`rate 50 and rate 25 produce same price (${cost50}) — both clamped to factor 2.0`);
  } else {
    fail('rate 50 vs rate 25 parity', `rate 50 → ${cost50}, rate 25 → ${cost25} (should be equal)`);
  }
}

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(60)}`);
console.log(`PASSED: ${passed}  FAILED: ${failed}`);

if (failed > 0) {
  console.error('\nDEMO FAILED');
  process.exitCode = 1;
} else {
  console.log('\nDEMO PASSED');
}
