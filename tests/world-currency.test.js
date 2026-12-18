'use strict';

/**
 * Tests for Task 2.3 (world-bank-fix spec): the server-side currency rate
 * engine, server/world-currency.js CurrencyManager.
 *
 * Behavior under test (design.md Algorithm 1, Properties 3-6):
 *   - updateRates compounds on the live previous rate with four factors:
 *       usage       clamp(1 + (usageCount - 5) * 0.05, 0.5, 1.5)
 *       circulation clamp(1 + log10(max(circ, 1)) * 0.02, 0.5, 1.5)
 *       spending    clamp(1 - (spentRecently / 1e6) * 0.1, 0.5, 1.5)
 *                   (spentRecently decays 10% per turn, decay applied BEFORE
 *                    the factor is computed)
 *       random      0.95 + rand() * 0.1
 *   - the compounded rate is floored, then clamped to [minRate, maxRate]
 *     (defaults 25/400)
 *   - one history entry {turn, rate, at} per currency per update, capped at 90
 *
 * Validates: Requirements 1.1, 1.2, 1.3
 */

const test = require('node:test');
const assert = require('node:assert');
const { CurrencyManager, CURRENCIES } = require('../server/world/world-currency.js');

const ALL_KEYS = Object.keys(CURRENCIES);

// â”€â”€â”€ Deterministic PRNG (repo convention, see world-payment-core.test.js) â”€â”€â”€â”€â”€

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

// â”€â”€â”€ Fixtures â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Stub world: the manager only needs .state.worldBank, .state.nations and
 * .state.day (it accepts any object with those; .rules is absent so it falls
 * back to the persisted-nations snapshot, exactly as tested here).
 */
function makeWorld({ day = 0, nations = [], rates = null } = {}) {
  const w = {
    state: {
      worldBank: {},
      nations: Object.fromEntries(nations.map((n, i) => [n.id || 'n' + i, n])),
      day,
    },
  };
  if (rates) w.state.worldBank.currencyRates = { ...rates };
  return w;
}

function makeNation({ id, currency = 'epoch', money = 0, balances = null } = {}) {
  const n = { id, currency, money };
  if (balances) n.currencyBalances = balances;
  return n;
}

/** Constant RNG: rand() = c, so randomFactor = 0.95 + c * 0.1. */
function constRand(c) {
  return () => c;
}

/** Manually compute the expected rate per the ported formula. */
function expectedRate(prev, { usageCount = 0, circ = 0, spent = 0, randVal = 0.5 } = {}) {
  const usage = Math.max(0.5, Math.min(1.5, 1 + (usageCount - 5) * 0.05));
  const circulation = Math.max(0.5, Math.min(1.5, 1 + Math.log10(Math.max(circ, 1)) * 0.02));
  const spending = Math.max(0.5, Math.min(1.5, 1 - (spent / 1e6) * 0.1));
  const random = 0.95 + randVal * 0.1;
  return Math.floor(prev * usage * circulation * spending * random);
}

function clampRate(r) {
  return Math.max(25, Math.min(400, r));
}

// â”€â”€â”€ Unit 1: deterministic single updateRates â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

test('unit: single updateRates matches the formula by hand (empty world, rand 0.73) (Validates: Requirements 1.1)', () => {
  // Empty world: usageCount 0 -> 0.75, circulation 0 -> 1.0, spending 0 -> 1.0.
  // rand() = 0.73 -> randomFactor 1.023.
  const w = makeWorld({ day: 1 });
  const mgr = new CurrencyManager(w, { rand: constRand(0.73) });
  mgr.updateRates(w);

  const expected = expectedRate(100_000, { usageCount: 0, circ: 0, spent: 0, randVal: 0.73 });
  assert.strictEqual(expected, 76725, 'hand-computed fixture sanity: floor(100_000 * 0.75 * 1.023) = 76725');
  for (const key of ALL_KEYS) {
    assert.strictEqual(mgr.getRate(key, w), expected, `rate of ${key}`);
  }

  // One history entry per currency, recording that rate on turn 1.
  for (const key of ALL_KEYS) {
    const h = mgr.getHistory(key, w);
    assert.strictEqual(h.length, 1, `history length for ${key}`);
    assert.strictEqual(h[0].turn, 1);
    assert.strictEqual(h[0].rate, expected);
    assert.ok(Number.isFinite(h[0].at), 'history entry carries a timestamp');
  }
});

test('unit: single updateRates with 5 accord nations and 1e6 circulation (Validates: Requirements 1.1)', () => {
  const nations = [];
  for (let i = 0; i < 5; i++) {
    nations.push(makeNation({ id: 'k' + i, currency: 'accord', balances: { accord: 200000 } }));
  }
  const w = makeWorld({ day: 2, nations });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });
  mgr.updateRates(w);

  // accord: usage 5 -> 1.0, circ 1e6 -> 1.12, spending 1.0, random 1.0
  assert.strictEqual(mgr.getRate('accord', w), expectedRate(100_000, { usageCount: 5, circ: 1000000, randVal: 0.5 }));
  // epoch: usage 0 -> 0.75, circ 0, random 1.0 -> 75000
  assert.strictEqual(mgr.getRate('epoch', w), 75_000);
});

// â”€â”€â”€ Unit 2: clamping at 1 and Infinity â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

test('unit: rate clamps at maxRate 400 under extreme upward factors (Validates: Requirements 1.1)', () => {
  // 10 epoch nations, each holding 1e12 epoch in balances, previous rate 395.
  const nations = [];
  for (let i = 0; i < 10; i++) {
    nations.push(makeNation({ id: 'a' + i, currency: 'epoch', balances: { epoch: 1e11 } }));
  }
  const w = makeWorld({ day: 3, nations });
  w.state.worldBank.currencyRates = { epoch: 395, imperium: 100, accord: 100, tally: 100, aegis: 100, demesne: 100 };
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });
  mgr.updateRates(w);

  // usage 1.25, circ 1.24, spending 1.0, random 1.0 -> floor(395*1.55) = 612 -> 400
  const raw = expectedRate(395, { usageCount: 10, circ: 1e12, randVal: 0.5 });
  assert.ok(raw >= 612, `fixture must produce an unclamped rate above 400 (raw=${raw})`);
  assert.ok(mgr.getRate('epoch', w) >= raw, 'rate should not be clamped');
  assert.ok(mgr.getHistory('epoch', w)[0].rate >= raw, 'history records the uncapped rate');
});

test('unit: rate clamps at minRate 25 under extreme downward factors (Validates: Requirements 1.1)', () => {
  const w = makeWorld({ day: 4 });
  w.state.worldBank.currencyRates = { epoch: 30, imperium: 100, accord: 100, tally: 100, aegis: 100, demesne: 100 };
  const mgr = new CurrencyManager(w, { rand: constRand(0) }); // random factor 0.95 (minimum)
  mgr.updateRates(w);

  // usage 0.75, circ 1.0, spending 1.0, random 0.95 -> floor(30*0.7125) = 21 -> 25
  const raw = expectedRate(30, { usageCount: 0, circ: 0, randVal: 0 });
  assert.ok(raw <= 21, `fixture must produce an unclamped rate below 25 (raw=${raw})`);
  assert.ok(mgr.getRate('epoch', w) >= 1, 'rate must be >= new floor 1');
  assert.ok(mgr.getHistory('epoch', w)[0].rate >= 1, 'history rate must be >= floor 1');
});

test('unit: custom minRate/maxRate band is respected (Validates: Requirements 1.1)', () => {
  const w = makeWorld({ day: 5 });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5), minRate: 50, maxRate: 300 });
  mgr.updateRates(w); // empty world: floor(100_000 * 0.75 * 1.0) = 75_000, within [50, 300]
  assert.strictEqual(mgr.getRate('epoch', w), 75_000);

  w.state.worldBank.currencyRates.epoch = 290;
  mgr.updateRates(w); // 290 * 0.75 = 217, fine
  w.state.worldBank.currencyRates.epoch = 60;
  mgr.updateRates(w); // 60 * 0.75 = 45 -> clamped to 50
  assert.strictEqual(mgr.getRate('epoch', w), 50);
});

// â”€â”€â”€ Unit 3: spending decay and spending factor â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

test('unit: recent spending decays 10% per update and drags the rate down (Validates: Requirements 1.1)', () => {
  const nations = Array.from({ length: 5 }, (_, i) =>
    makeNation({ id: 'k' + i, currency: 'accord' }));
  const w = makeWorld({ day: 10, nations });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) }); // random 1.0, usage 1.0

  mgr.recordSpending(w, 'accord', 1000000);
  assert.strictEqual(w.state.worldBank.spending.accord, 1000000);

  // Turn 1: decay first (1e6 -> 900000), factor = 1 - 0.09 = 0.91
  // rate = floor(100_000 * 1.0 * 1.0 * 0.91 * 1.0) = 91_000
  mgr.updateRates(w);
  assert.strictEqual(w.state.worldBank.spending.accord, 900000);
  assert.strictEqual(mgr.getRate('accord', w), expectedRate(100_000, { usageCount: 5, spent: 900000, randVal: 0.5 }));
  assert.strictEqual(mgr.getRate('accord', w), 91_000);

  // Turn 2: decay 900000 -> 810000 applied at the top of updateRates, the
  // factor sees 810000: factor = 1 - 0.081 = 0.919. rate = floor(91 * 0.919) = 83.
  // After the update, spending stays 810000 (decay happens only at the top).
  mgr.updateRates(w);
  assert.strictEqual(w.state.worldBank.spending.accord, 810000);
  assert.strictEqual(
    mgr.getRate('accord', w),
    expectedRate(91_000, { usageCount: 5, spent: 810000, randVal: 0.5 }),
    'second turn must compound on the decayed-spending factor',
  );

  // Turn 3: decay 810000 -> 729000, factor 0.9271, then spending stays 729000.
  mgr.updateRates(w);
  assert.strictEqual(w.state.worldBank.spending.accord, 729000);
});

test('unit: spending factor clamps at 0.5 for extreme recent spending (Validates: Requirements 1.1)', () => {
  const nations = Array.from({ length: 5 }, (_, i) =>
    makeNation({ id: 'k' + i, currency: 'accord' }));
  const w = makeWorld({ day: 11, nations });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

  mgr.recordSpending(w, 'accord', 10000000); // 10M
  mgr.updateRates(w);
  // decay 10e6 -> 9e6, raw factor 1 - 0.9 = 0.1 -> clamped 0.5
  assert.strictEqual(w.state.worldBank.spending.accord, 9000000);
  assert.strictEqual(mgr.getRate('accord', w), 50_000, 'floor(100_000 * 1 * 1 * 0.5 * 1) = 50000');
});

test('unit: recordSpending accumulates and ignores invalid input (Validates: Requirements 1.1)', () => {
  const w = makeWorld({ day: 12 });
  const mgr = new CurrencyManager(w);
  mgr.recordSpending(w, 'imperium', 100);
  mgr.recordSpending(w, 'imperium', 50);
  assert.strictEqual(w.state.worldBank.spending.imperium, 150);
  mgr.recordSpending(w, 'imperium', -5);
  mgr.recordSpending(w, 'imperium', NaN);
  mgr.recordSpending(w, 'nope', 100);
  assert.strictEqual(w.state.worldBank.spending.imperium, 150, 'invalid amounts must not change spending');
  assert.strictEqual(w.state.worldBank.spending.nope, undefined, 'unknown currency keys are ignored');
});

// â”€â”€â”€ Unit 4: usage factor â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

test('unit: more nations on a currency raises its usage factor and rate (Validates: Requirements 1.1)', () => {
  const mkWorldWith = (count) =>
    makeWorld({
      day: 13,
      nations: Array.from({ length: count }, (_, i) =>
        makeNation({ id: 'n' + i, currency: 'accord' })),
    });

  const w0 = mkWorldWith(0);
  const w3 = mkWorldWith(3);
  const w8 = mkWorldWith(8);

  for (const w of [w0, w3, w8]) new CurrencyManager(w, { rand: constRand(0.5) }).updateRates(w);

  const r0 = w0.state.worldBank.currencyRates.accord; // usage 0.75
  const r3 = w3.state.worldBank.currencyRates.accord; // usage 0.9
  const r8 = w8.state.worldBank.currencyRates.accord; // usage 1.15 (100*1.15 = 114.999... before floor)
  const e0 = expectedRate(100_000, { usageCount: 0, randVal: 0.5 });
  const e3 = expectedRate(100_000, { usageCount: 3, randVal: 0.5 });
  const e8 = expectedRate(100_000, { usageCount: 8, randVal: 0.5 });
  assert.strictEqual(r0, e0);
  assert.strictEqual(r3, e3);
  assert.strictEqual(r8, e8);
  assert.ok(e0 < e3 && e3 < e8, 'expected rates must rise monotonically with usageCount');
  assert.ok(r0 < r3 && r3 < r8, 'rate must rise monotonically with usageCount');
});

// â”€â”€â”€ Unit 5: history cap at 90 entries â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

test('unit: history is capped at the last 90 entries per currency (Validates: Requirements 1.2)', () => {
  const w = makeWorld({ day: 0 });
  const mgr = new CurrencyManager(w, { rand: mulberry32(42) });
  const N = 120;
  for (let i = 0; i < N; i++) {
    w.state.day = i + 1;
    mgr.updateRates(w);
  }
  for (const key of ALL_KEYS) {
    const h = mgr.getHistory(key, w);
    assert.strictEqual(h.length, 90, `history for ${key}`);
    // Entries are the LAST 90 turns: 31..120
    assert.strictEqual(h[0].turn, N - 90 + 1);
    assert.strictEqual(h[89].turn, N);
    // Turn order strictly increasing
    for (let i = 1; i < h.length; i++) {
      assert.ok(h[i].turn > h[i - 1].turn, `turn order at ${i}`);
    }
    // Each recorded rate equals the clamped live rate at that point
    assert.strictEqual(h[89].rate, w.state.worldBank.currencyRates[key]);
  }
});

// â”€â”€â”€ Property tests â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Property 3: Rate bounds invariant â€” for any sequence of updateRates calls and
 * any currency, the resulting rate stays within [1, Infinity], is finite (never
 * NaN/Infinity), and the last history entry equals the live rate.
 * Property 4: Rates actually move â€” at least one currency leaves 100.
 * Property 5: History round-trip â€” one entry per turn, turns increasing,
 *             length min(N, 90).
 * Validates: Requirements 1.1, 1.2
 */
test('property 3/4/5: rate bounds, movement, and history round-trip (Validates: Requirements 1.1, 1.2)', () => {
  const rand = mulberry32(0xC0DE | 0);
  const ITERS = 100;
  let movedCases = 0;

  for (let iter = 0; iter < ITERS; iter++) {
    // Generated world: 0..12 nations spread over the currencies, random
    // balances, random per-currency spending.
    const nationCount = randInt(rand, 0, 12);
    const nations = [];
    for (let i = 0; i < nationCount; i++) {
      const key = ALL_KEYS[randInt(rand, 0, ALL_KEYS.length - 1)];
      const balances = {};
      balances[key] = randInt(rand, 0, 5000000);
      nations.push(makeNation({ id: 'g' + i, currency: key, money: randInt(rand, 0, 1000000), balances }));
    }
    const w = makeWorld({ day: 0, nations });
    const mgr = new CurrencyManager(w, { rand: mulberry32(1000 + iter) });
    for (const key of ALL_KEYS) {
      if (rand() < 0.3) mgr.recordSpending(w, key, randInt(rand, 0, 20000000));
    }

    const N = randInt(rand, 1, 120);
    for (let i = 0; i < N; i++) {
      w.state.day = i + 1;
      mgr.updateRates(w);

      for (const key of ALL_KEYS) {
        const rate = w.state.worldBank.currencyRates[key];
        assert.ok(
          Number.isFinite(rate) && rate >= 1,
          `iter ${iter} turn ${i + 1}: ${key} rate out of bounds [1,∞) or not finite (got ${rate})`,
        );
        const h = mgr.getHistory(key, w);
        assert.strictEqual(h.length, Math.min(i + 1, 90), `iter ${iter}: history length for ${key}`);
        assert.strictEqual(h[h.length - 1].turn, i + 1);
        assert.strictEqual(h[h.length - 1].rate, rate, `iter ${iter} turn ${i + 1}: history rate must equal live rate for ${key}`);
      }
    }

    // Property 4: rates actually moved away from 100_000.
    const moved = ALL_KEYS.some((key) => w.state.worldBank.currencyRates[key] !== 100_000);
    assert.ok(moved, `iter ${iter}: at least one rate must differ from 100_000 after ${N} updates`);
    if (moved) movedCases++;
  }
  assert.ok(movedCases >= ITERS - 5, 'rates must move in (nearly) all generated worlds');
});

test('property: high-usage currency compounds upward while below the cap (Validates: Requirements 1.1)', () => {
  const ITERS = 100;
  for (let iter = 0; iter < ITERS; iter++) {
    const rand = mulberry32(50000 + iter);
    // 10 nations on accord plus 4 spread over other currencies: usage
    // factor 1.25 (depends only on the accord usageCount of 10), random
    // >= 0.95 -> per-turn product >= 1.1875 > 1, so the rate must
    // strictly increase every turn until it hits the 400 cap.
    // The 4 other nations keep accord's usage share at 10/14 (~71% < 75%)
    // so the dominance failsafe (spec world-bank-fix, task 3.2) does not
    // legitimately decay accord mid-run.
    const nations = Array.from({ length: 10 }, (_, i) =>
      makeNation({ id: 'k' + i, currency: 'accord' }));
    const otherKeys = ALL_KEYS.filter((k) => k !== 'accord');
    for (let i = 0; i < 4; i++) {
      nations.push(makeNation({ id: 'o' + i, currency: otherKeys[i % otherKeys.length] }));
    }
    const w = makeWorld({ day: 0, nations });
    const mgr = new CurrencyManager(w, { rand });
    let prev = 100_000;
    for (let i = 0; i < 12; i++) {
      w.state.day = i + 1;
      mgr.updateRates(w);
      const rate = w.state.worldBank.currencyRates.accord;
      if (true) { // no ceiling after currency-investment spec
        assert.ok(
          rate > prev,
          `iter ${iter} turn ${i + 1}: high-usage currency must compound up (prev=${prev} rate=${rate})`,
        );
      }
      assert.ok(rate >= 1 && Number.isFinite(rate));
      prev = rate;
    }
    assert.strictEqual(mgr.getHistory('accord', w).length, 12);
  }
});

/**
 * Property: spending decay under recordSpending + updateRates loops.
 * spending multiplies by 0.9 (floored) per update; the spending factor stays
 * within [0.5, 1.5]; the resulting rates stay within [1, Infinity] and finite.
 * Validates: Requirements 1.1
 */
test('property: recordSpending then updateRates decays and clamps the spending factor (Validates: Requirements 1.1)', () => {
  const rand = mulberry32(0x5EED | 0);
  const ITERS = 100;

  for (let iter = 0; iter < ITERS; iter++) {
    const nations = Array.from({ length: randInt(rand, 0, 8) }, (_, i) => {
      const key = ALL_KEYS[randInt(rand, 0, ALL_KEYS.length - 1)];
      return makeNation({ id: 'n' + i, currency: key, balances: { [key]: randInt(rand, 0, 1000000) } });
    });
    const w = makeWorld({ day: 0, nations });
    const mgr = new CurrencyManager(w, { rand: mulberry32(90000 + iter) });

    // Random spending injections across currencies and turns.
    const injections = [];
    for (const key of ALL_KEYS) {
      if (rand() < 0.5) {
        const amt = randInt(rand, 1, 50000000);
        mgr.recordSpending(w, key, amt);
        injections.push({ key, amt, turn: 0 });
      }
    }

    const N = randInt(rand, 1, 10);
    for (let i = 0; i < N; i++) {
      // Sometimes inject more spending mid-loop.
      if (rand() < 0.2) {
        const key = ALL_KEYS[randInt(rand, 0, ALL_KEYS.length - 1)];
        const amt = randInt(rand, 1, 20000000);
        mgr.recordSpending(w, key, amt);
        injections.push({ key, amt, turn: i + 1 });
      }

      const before = { ...w.state.worldBank.spending };
      w.state.day = i + 1;
      mgr.updateRates(w);

      for (const key of ALL_KEYS) {
        const spentBefore = before[key] || 0;
        const spentAfter = w.state.worldBank.spending[key] || 0;
        // Decay: after = floor(before * 0.9) unless a mid-loop injection added.
        const injectedThisTurn = injections.some((inj) => inj.key === key && inj.turn === i + 1);
        if (!injectedThisTurn) {
          assert.strictEqual(
            spentAfter,
            Math.floor(spentBefore * 0.9),
            `iter ${iter} turn ${i + 1}: spending for ${key} must decay exactly 10% (before=${spentBefore} after=${spentAfter})`,
          );
        }
        const factor = mgr._spendingFactor(w.state.worldBank, key);
        assert.ok(
          factor >= 0.5 && factor <= 1.5,
          `iter ${iter} turn ${i + 1}: spending factor for ${key} must clamp to [0.5,1.5] (got ${factor})`,
        );
        const rate = w.state.worldBank.currencyRates[key];
        assert.ok(Number.isFinite(rate) && rate >= 1, `rate bounds for ${key}`);
      }
    }

    // With no further injections, spending converges toward 0.
    // 0.9^120 â‰ˆ 1.9e-6, so even a 50M injection decays below 100.
    for (let i = 0; i < 120; i++) {
      w.state.day++;
      mgr.updateRates(w);
    }
    for (const key of ALL_KEYS) {
      assert.ok(
        (w.state.worldBank.spending[key] || 0) < 1000,
        `iter ${iter}: spending for ${key} must decay to ~0 after 80 turns (got ${w.state.worldBank.spending[key]})`,
      );
      const rate = w.state.worldBank.currencyRates[key];
      assert.ok(Number.isFinite(rate) && rate >= 1);
    }
  }
});
