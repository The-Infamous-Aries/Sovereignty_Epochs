'use strict';

/**
 * Demo for Task 1.3 (world-bank-fix spec): multi-currency payment core.
 *
 * Scenario A: a krona-only nation (money 0, krona balance worth >= cost)
 *             successfully pays via payMulti.
 * Scenario B: an empty nation (money 0, no balances) fails without mutation.
 *
 * Rate semantics (see tests/world-payment-core.test.js header):
 * one foreign point = its live rate in aurel.
 *
 * Run: node tests/demo-payment-core.js
 */

const { World } = require('../server/world.js');

function makeWorld(rateOverrides = {}) {
  const w = {
    state: {
      worldBank: {
        currencyRates: Object.assign(
          { aurel: 100, velt: 100, krona: 100, drachma: 100, sovereign: 100, talon: 100 },
          rateOverrides,
        ),
      },
      lottery: { pool: 0 },
      day: 0,
    },
  };
  w.getCurrencyRate = World.prototype.getCurrencyRate.bind(w);
  return w;
}

function snap(n) {
  const bal = Object.entries(n.currencyBalances || {})
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
  return `money=${n.money} balances{${bal || 'none'}}`;
}

function valueOf(w, n) {
  return World.prototype.balanceFor.call(w, n);
}

// ─── Scenario A: krona-only nation pays successfully ─────────────────────────

console.log('=== Scenario A: krona-only nation (money 0) pays via payMulti ===\n');

const wA = makeWorld({ krona: 200 }); // 1 krona point = 200 aurel
const nationA = {
  id: 'demo-krona-only',
  money: 0,
  currency: 'aurel',
  currencyBalances: { krona: 5 }, // worth 5 * 200 = 1000 aurel
};

const costA = 800; // 800 <= 1000, affordable
console.log(`krona rate: 200 | cost: ${costA}`);
console.log(`before: ${snap(nationA)} | spendable value: ${valueOf(wA, nationA)}`);

const affordA = World.prototype.affordabilityMulti.call(wA, nationA, { money: costA });
console.log(`affordabilityMulti: ${JSON.stringify(affordA)} (empty array = affordable)`);

const okA = World.prototype.payMulti.call(wA, nationA, { money: costA });
console.log(`payMulti: ${okA}`);
console.log(`after:  ${snap(nationA)} | spendable value: ${valueOf(wA, nationA)}`);

if (okA !== true) {
  console.error('FAIL: payMulti should have succeeded for the krona-only nation');
  process.exitCode = 1;
} else {
  console.log('RESULT: SUCCESS — payment made entirely from the krona balance\n');
}

// ─── Scenario B: empty nation fails without mutation ─────────────────────────

console.log('=== Scenario B: empty nation fails without mutation ===\n');

const wB = makeWorld({ krona: 200 });
const nationB = { id: 'demo-empty', money: 0, currency: 'aurel' }; // no balances at all

const costB = 100;
console.log(`cost: ${costB}`);
console.log(`before: ${snap(nationB)} | spendable value: ${valueOf(wB, nationB)}`);
const beforeB = JSON.stringify(nationB);

const affordB = World.prototype.affordabilityMulti.call(wB, nationB, { money: costB });
console.log(`affordabilityMulti: ${JSON.stringify(affordB)}`);

const okB = World.prototype.payMulti.call(wB, nationB, { money: costB });
console.log(`payMulti: ${okB}`);
console.log(`after:  ${snap(nationB)} | spendable value: ${valueOf(wB, nationB)}`);
const afterB = JSON.stringify(nationB);

if (okB !== false) {
  console.error('FAIL: payMulti should have failed for the empty nation');
  process.exitCode = 1;
} else if (beforeB !== afterB) {
  console.error('FAIL: empty nation was mutated by a failed payment');
  process.exitCode = 1;
} else {
  console.log('RESULT: SUCCESS — payment rejected, state unchanged (no mutation)\n');
}

console.log(process.exitCode ? 'DEMO FAILED' : 'DEMO PASSED');
