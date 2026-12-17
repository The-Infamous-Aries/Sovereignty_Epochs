'use strict';

/**
 * Demo for Task 2.5 (world-bank-fix spec): server-side currency rate drift.
 *
 * Runs 3 simulated game-days (each game-day = 1 real hour of server ticks; the
 * demo calls updateRates directly, once per simulated day, exactly as
 * World.advance() does at server/world.js ~line 951-957). Asserts:
 *   1. After turn 1, at least one currency's rate differs from 100.
 *   2. Over 3 turns, every currency's rate has drifted from 100.
 *   3. After 3 turns, history has exactly 3 entries per currency.
 *
 * Path note: this demo drives CurrencyManager directly with a stub world
 * (state.worldBank + state.nations). Invoking the real World.advance() is not
 * feasible with a stub — advance() requires the full manager stack (war,
 * sports, login, relic, database persistence) constructed in the World
 * constructor. The wiring itself (advance() → day++ → currencyMgr.updateRates)
 * is verified in server/world.js lines ~951-957; this demo exercises the same
 * updateRates call the advance path makes, with the same per-day cadence.
 *
 * Run: node tests/demo-currency-drift.js
 */

const { CurrencyManager, CURRENCIES } = require('../server/world-currency.js');

const ALL_KEYS = Object.keys(CURRENCIES);

// ─── Deterministic PRNG (mulberry32, same convention as world-currency.test.js) ──

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Stub world ──────────────────────────────────────────────────────────────
// 8 nations spread across currencies with real balances, so the usage and
// circulation factors differ per currency and rates drift deterministically.

function makeStubWorld() {
  const nations = [
    { id: 'n1', currency: 'aurel', money: 2500000, currencyBalances: { aurel: 2500000 } },
    { id: 'n2', currency: 'aurel', money: 1200000, currencyBalances: { aurel: 1200000 } },
    { id: 'n3', currency: 'aurel', money: 800000,  currencyBalances: { aurel: 800000 } },
    { id: 'n4', currency: 'aurel', money: 400000,  currencyBalances: { aurel: 400000 } },
    { id: 'n5', currency: 'aurel', money: 600000,  currencyBalances: { aurel: 600000 } },
    { id: 'n6', currency: 'krona', money: 0,       currencyBalances: { krona: 900000 } },
    { id: 'n7', currency: 'krona', money: 0,       currencyBalances: { krona: 300000 } },
    { id: 'n8', currency: 'velt',  money: 0,       currencyBalances: { velt: 150000 } },
    { id: 'n9', currency: 'drachma', money: 0,      currencyBalances: { drachma: 50000 } },
  ];
  return {
    state: {
      worldBank: {}, // _bank() seeds currencyRates to baseRate 100 for all
      nations: Object.fromEntries(nations.map((n) => [n.id, n])),
      day: 0,
    },
  };
}

// ─── Demo ────────────────────────────────────────────────────────────────────

const world = makeStubWorld();
const SEED = 42; // deterministic drift (see assertion 2)
const mgr = new CurrencyManager(world, { rand: mulberry32(SEED) });

const TURNS = 3;
const seenRates = Object.fromEntries(ALL_KEYS.map((k) => [k, []]));

console.log('=== Task 2.5 demo: 3 game-day turns of CurrencyManager.updateRates ===\n');
console.log(`stub world: 9 nations (5 aurel, 2 krona, 1 velt, 1 drachma), seed ${SEED}\n`);
console.log('initial rates:', JSON.stringify(Object.fromEntries(
  ALL_KEYS.map((k) => [k, mgr.getRate(k, world)])), null, 0), '\n');

for (let turn = 1; turn <= TURNS; turn++) {
  world.state.day = turn; // advance() increments state.day before updateRates
  mgr.updateRates(world);

  console.log(`--- turn ${turn} (game-day ${world.state.day}) ---`);
  for (const key of ALL_KEYS) {
    const rate = mgr.getRate(key, world);
    seenRates[key].push(rate);
    const hist = mgr.getHistory(key, world);
    console.log(
      `  ${key.padEnd(9)} rate=${String(rate).padStart(3)}  history=${hist.length}  ` +
      `last entry: ${JSON.stringify(hist[hist.length - 1])}`,
    );
  }
  console.log();
}

// ─── Assertions ──────────────────────────────────────────────────────────────

let failed = 0;

// 1. At least one currency drifts from 100 after turn 1.
const driftedT1 = ALL_KEYS.filter((k) => seenRates[k][0] !== 100);
console.log('assertion 1: rates drift from 100 after turn 1 ->',
  driftedT1.length > 0 ? 'PASS' : 'FAIL', `(${driftedT1.join(', ') || 'none'})`);
if (driftedT1.length === 0) failed++;

// 2. Every currency's rate has changed over the 3 turns (drifted from 100,
//    i.e. final rate differs from the base 100, and the rate moved at least
//    once between turns).
const notDrifted = ALL_KEYS.filter((k) => seenRates[k][TURNS - 1] === 100);
const neverMoved = ALL_KEYS.filter(
  (k) => seenRates[k].every((r) => r === seenRates[k][0]),
);
console.log('assertion 2: all rates drift over 3 turns ->',
  notDrifted.length === 0 && neverMoved.length === 0 ? 'PASS' : 'FAIL',
  `(not drifted from 100: [${notDrifted.join(', ') || 'none'}], never moved: [${neverMoved.join(', ') || 'none'}])`);
if (notDrifted.length > 0 || neverMoved.length > 0) failed++;

// 3. History has exactly 3 entries per currency, in increasing turn order.
const badHistory = [];
for (const key of ALL_KEYS) {
  const h = mgr.getHistory(key, world);
  if (h.length !== TURNS) badHistory.push(`${key}:len=${h.length}`);
  else if (h.some((e, i) => e.turn !== i + 1)) badHistory.push(`${key}:turn-sequence`);
}
console.log('assertion 3: history has exactly 3 entries per currency ->',
  badHistory.length === 0 ? 'PASS' : 'FAIL', `(${badHistory.join(', ') || 'all 6 currencies: 3/3'})`);
if (badHistory.length > 0) failed++;

// Bonus invariant: all rates stay within [25, 400] across every turn.
const outOfBounds = [];
for (const key of ALL_KEYS) {
  for (const rate of seenRates[key]) {
    if (rate < 25 || rate > 400) outOfBounds.push(`${key}:${rate}`);
  }
}
console.log('invariant  : all rates within [25, 400] ->',
  outOfBounds.length === 0 ? 'PASS' : 'FAIL', `(${outOfBounds.join(', ') || 'all in band'})`);
if (outOfBounds.length > 0) failed++;

console.log();
if (failed) {
  console.error(`DEMO FAILED (${failed} assertion(s) failed)`);
  process.exitCode = 1;
} else {
  console.log('DEMO PASSED');
}
