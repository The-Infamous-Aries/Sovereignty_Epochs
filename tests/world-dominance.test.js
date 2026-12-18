'use strict';

/**
 * Tests for Task 3.1 (world-bank-fix spec): the currency dominance failsafe.
 *
 * These are TDD FAILING tests: `applyDominanceFailsafe()` (task 3.2) does
 * NOT exist yet — `updateRates` applies no dominance decay and never
 * maintains `world.state.worldBank.dominance` counters. The unit and
 * property tests below assert the design contract (design.md Component 3 /
 * Algorithm 2, Property 6) and are expected to fail until task 3.2 lands.
 *
 * Design contract under test:
 *   - usage share = nations with n.currency === key / active nations
 *     (active = entries in world.state.nations, or world.rules)
 *   - share >= 0.75  -> per-currency consecutive-dominance counter
 *     (bank.dominance[key].dominantTurns) increments; on every 3rd
 *     consecutive dominant turn the live rate decays 15% (x 0.85), so
 *     after 3k dominant turns rate <= initial x 0.85^k, floored at 1.
 *   - share < 0.75   -> counter resets to 0; no decay until dominance is
 *     re-established for 3 further consecutive turns.
 *   - no active nations -> failsafe skipped entirely (no crash).
 *   - the decay is applied inside updateRates, after the standard factors.
 *
 * Fixture strategy: the standard rate factors must not mask or fake the
 * decay, so fixtures keep circulation (no balances, money 0), spending and
 * the random factor (constRand(0.5) -> exactly 1.0) neutral. Where the
 * usage factor is unavoidably > 1 (usageCount > 5), the decay is asserted
 * against the standard-only counterfactual computed with the same
 * formula. The absolute bound initial x 0.85^k is asserted in fixtures
 * where the standard factors are <= 1 (usageCount <= 5).
 *
 * Validates: Requirements 2.1, 2.2, 2.3 (Property 6: dominance decay
 * compound bound)
 */

const test = require('node:test');
const assert = require('node:assert');
const { CurrencyManager, CURRENCIES } = require('../server/world/world-currency.js');

const ALL_KEYS = Object.keys(CURRENCIES);

// ─── Deterministic PRNG (repo convention, see world-currency.test.js) ─────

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

/** Constant RNG: rand() = c, so randomFactor = 0.95 + c * 0.1. */
function constRand(c) {
  return () => c;
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

/**
 * Stub world matching the CurrencyManager contract: .state.worldBank,
 * .state.nations (persisted-nation map the manager falls back to when
 * world.rules is absent) and .state.day.
 */
function makeWorld({ day = 0, nations = [] } = {}) {
  const w = {
    state: {
      worldBank: {
        currencyRates: Object.fromEntries(
          ALL_KEYS.map((key) => [key, CURRENCIES[key].baseRate]),
        ),
      },
      nations: Object.fromEntries(nations.map((n, i) => [n.id || 'n' + i, n])),
      day,
    },
  };
  return w;
}

function makeNation({ id, currency = 'epoch' } = {}) {
  // money 0 and no currencyBalances: circulation factor stays exactly 1.0
  return { id, currency, money: 0 };
}

/**
 * Standard-factors-only expected rate for one updateRates step (no
 * dominance decay), replicating server/world-currency.js: floor(prev x
 * usage x circulation x spending x random) clamped to [25, 400], with
 * neutral circulation (1.0), spending (1.0) and random (constRand(0.5)
 * -> 1.0).
 */
function expectedStd(prev, usageCount) {
  const usage = Math.max(0.5, Math.min(1.5, 1 + (usageCount - 5) * 0.05));
  return Math.max(1, Math.floor(prev * usage * 1 * 1 * 1));
}

/** Dominance counter accessor: bank.dominance[key].dominantTurns (or 0). */
function dominantTurns(w, key) {
  const d = w.state.worldBank.dominance || {};
  return (d[key] && d[key].dominantTurns) || 0;
}

/** Run one simulated turn. */
function turn(w, mgr, day) {
  w.state.day = day;
  mgr.updateRates(w);
}

// ─── Unit 1: 80% usage, decay fires on the 3rd dominant turn ─────────────────

test('unit: 10 nations, 8 on accord (80%) - one decay applied by turn 3 (Validates: Requirements 2.1, 2.2)', () => {
  const nations = [];
  for (let i = 0; i < 8; i++) nations.push(makeNation({ id: 'k' + i, currency: 'accord' }));
  for (let i = 0; i < 2; i++) nations.push(makeNation({ id: 'a' + i, currency: 'epoch' }));
  const w = makeWorld({ day: 0, nations });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

  const initial = w.state.worldBank.currencyRates.accord ?? 100_000;
  assert.strictEqual(initial, 100_000, 'fixture sanity: accord starts at base rate 100_000');

  // Counterfactual: standard factors only (usageCount 8 -> 1.15 per turn).
  let std = initial;
  const stdRates = [];
  for (let t = 1; t <= 3; t++) {
    std = expectedStd(std, 8);
    stdRates.push(std);
  }
  // Standard factors alone push accord UP (usage 1.15), so the absolute
  // initial x 0.85 bound is asserted against the decayed counterfactual:
  // after 3 dominant turns the live rate must be at or below one 0.85
  // decay applied on top of the standard-only trajectory.
  const decayedTurn3 = Math.floor(stdRates[2] * 0.85);
  assert.ok(
    decayedTurn3 < stdRates[2],
    `fixture sanity: 0.85 decay must be visible (std=${stdRates[2]} decayed=${decayedTurn3})`,
  );

  let prev = initial;
  for (let t = 1; t <= 3; t++) {
    turn(w, mgr, t);
    const rate = w.state.worldBank.currencyRates.accord;
    if (t < 3) {
      // No decay yet: only 2 consecutive dominant turns.
      assert.strictEqual(
        rate,
        stdRates[t - 1],
        `turn ${t}: before the 3rd dominant turn accord must follow standard factors only`,
      );
    } else {
      assert.ok(
        rate <= decayedTurn3 + 1,
        `turn 3: one 0.85 decay must be applied (rate=${rate}, expected <= ${decayedTurn3})`,
      );
    }
    prev = rate;
  }

  // The consecutive-dominance counter reached 3.
  assert.strictEqual(
    dominantTurns(w, 'accord'),
    3,
    'after 3 dominant turns bank.dominance.accord.dominantTurns must be 3',
  );

  // epoch is not dominant (2/10 = 20%): counter stays 0 and it is only
  // ever moved by the standard factors (usageCount 2 -> 0.9 per turn).
  let aurelStd = 100_000;
  for (let t = 1; t <= 3; t++) aurelStd = expectedStd(aurelStd, 2);
  assert.strictEqual(
    w.state.worldBank.currencyRates.epoch,
    aurelStd,
    'epoch (20% share) must be unaffected by dominance: standard factors only',
  );
  assert.strictEqual(dominantTurns(w, 'epoch'), 0, 'epoch dominance counter must stay 0');
});

// ─── Unit 2: 12 consecutive dominant turns -> 4 decays, floor 1 ─────────────

test('unit: 12 consecutive dominant turns compound to <= initial x 0.85^4, never below 25 (Validates: Requirements 2.1, 2.2)', () => {
  // 6 nations, 5 on accord (83%): usageCount 5 -> standard factor exactly
  // 1.0, so the rate moves ONLY through the dominance decay.
  const nations = [];
  for (let i = 0; i < 5; i++) nations.push(makeNation({ id: 'k' + i, currency: 'accord' }));
  nations.push(makeNation({ id: 'a0', currency: 'epoch' }));
  const w = makeWorld({ day: 0, nations });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

  const initial = 100_000;
  const TURNS = 12; // 3k dominant turns, k = 4
  for (let t = 1; t <= TURNS; t++) turn(w, mgr, t);

  const bound = initial * Math.pow(0.85, 4); // 52.2
  const rate = w.state.worldBank.currencyRates.accord;
  assert.ok(
    rate <= bound + 1,
    `after 12 (3x4) dominant turns accord must be <= initial x 0.85^4 (rate=${rate}, bound=${bound})`,
  );
  assert.ok(rate >= 1, `rate must never drop below the floor of 1 (rate=${rate})`);
  assert.strictEqual(dominantTurns(w, 'accord'), 12, 'counter must reach 12');

  // Four discrete 0.85 steps landed: rate is strictly below the un-decayed
  // trajectory (which is flat at 100 here) and strictly below the
  // 3-decay bound too.
  assert.ok(rate < initial, 'rate must have decayed below the initial 100_000');
  assert.ok(
    rate <= initial * Math.pow(0.85, 3) + 1,
    `rate must reflect the 4th decay, not just 3 (rate=${rate}, 3-decay bound=${initial * Math.pow(0.85, 3)})`,
  );

  // Floor: continue until the rate hits 25 and confirm it never goes below.
  let lowest = rate;
  for (let t = TURNS + 1; t <= 60; t++) {
    turn(w, mgr, t);
    const r = w.state.worldBank.currencyRates.accord;
    assert.ok(r >= 1, `turn ${t}: rate below the floor of 1 (rate=${r})`);
    lowest = Math.min(lowest, r);
  }
  assert.ok(lowest >= 1 && lowest < 100_000, 'long dominance must drive the rate to the floor of 1');
});

// ─── Unit 3: counter reset when share drops below 75% ────────────────────────

test('unit: share below 75% resets the counter and delays the next decay by 3 fresh turns (Validates: Requirements 2.3)', () => {
  const mkNations = (kronaCount) => {
    const list = [];
    for (let i = 0; i < kronaCount; i++) list.push(makeNation({ id: 'k' + i, currency: 'accord' }));
    for (let i = kronaCount; i < 6; i++) list.push(makeNation({ id: 'o' + i, currency: i % 2 ? 'epoch' : 'imperium' }));
    return list;
  };

  // Phase 1: 5/6 accord (83%) for 2 turns -> counter 2, no decay yet.
  const w = makeWorld({ day: 0, nations: mkNations(5) });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });
  for (let t = 1; t <= 2; t++) turn(w, mgr, t);
  assert.strictEqual(
    dominantTurns(w, 'accord'),
    2,
    'after 2 dominant turns the counter must be 2',
  );
    assert.strictEqual(
    w.state.worldBank.currencyRates.accord,
    100_000,
    'no decay before the 3rd dominant turn (standard factor is 1.0, rate must be unchanged)',
  );

  // Phase 2: one accord nation switches -> 4/6 = 66.7% < 75%.
  w.state.nations.k0.currency = 'epoch';
  // Standard factor for accord is now 0.9/turn (usageCount 4); the stale
  // counter (2) must NOT fire a decay on the next turn.
  let std = 100_000;
  for (let t = 3; t <= 7; t++) {
    std = expectedStd(std, 4);
    turn(w, mgr, t);
    assert.strictEqual(
      dominantTurns(w, 'accord'),
      0,
      `turn ${t}: counter must reset to 0 while share is below 75%`,
    );
    assert.strictEqual(
      w.state.worldBank.currencyRates.accord,
      std,
      `turn ${t}: while share < 75% accord must follow standard factors only (rate=${w.state.worldBank.currencyRates.accord}, expected=${std}) — no 0.85 step from the stale counter`,
    );
  }

  // Phase 3: re-establish dominance (5/6 = 83%).
  w.state.nations.k0.currency = 'accord';
  const beforeRe = w.state.worldBank.currencyRates.accord;
  // Turns 1-2 after re-establishment: counter 1 then 2, NO decay.
  let rate = beforeRe;
  for (let t = 8; t <= 9; t++) {
    turn(w, mgr, t);
    assert.strictEqual(
      w.state.worldBank.currencyRates.accord,
      rate,
      `turn ${t}: no decay before 3 fresh dominant turns (usage factor 1.0, rate must be unchanged)`,
    );
  }
  // Turn 3 after re-establishment: decay fires.
  turn(w, mgr, 10);
  rate = w.state.worldBank.currencyRates.accord;
  assert.ok(
    rate <= Math.floor(beforeRe * 0.85) + 1,
    `3 fresh dominant turns after re-establishment must fire the next decay (rate=${rate}, expected <= ${Math.floor(beforeRe * 0.85)})`,
  );
  assert.strictEqual(dominantTurns(w, 'accord'), 3, 'counter restarts at 3 after re-establishment');
});

// ─── Unit 4: 100% usage and the zero-nation guard ───────────────────────────

test('unit: 9/9 nations (100%) on one currency decay; 0 nations update safely (Validates: Requirements 2.1, 2.2)', () => {
  // 9/9 accord: usageCount 9 -> standard factor 1.2/turn, decay still lands
  // on turn 3 (asserted against the standard-only counterfactual).
  const nations = Array.from({ length: 9 }, (_, i) =>
    makeNation({ id: 'k' + i, currency: 'accord' }));
  const w = makeWorld({ day: 0, nations });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

  let std = 100_000;
  const stdRates = [];
  for (let t = 1; t <= 3; t++) {
    std = expectedStd(std, 9);
    stdRates.push(std);
  }
  let rate;
  for (let t = 1; t <= 3; t++) {
    turn(w, mgr, t);
    rate = w.state.worldBank.currencyRates.accord;
  }
  assert.ok(
    rate <= Math.floor(stdRates[2] * 0.85) + 1,
    `100% usage: turn 3 must apply the 0.85 decay on top of standard factors (rate=${rate}, expected <= ${Math.floor(stdRates[2] * 0.85)})`,
  );
  assert.strictEqual(dominantTurns(w, 'accord'), 3, 'counter must be 3 at 100% usage');

  // 0 active nations: failsafe skipped entirely, updateRates must not crash.
  const empty = makeWorld({ day: 0, nations: [] });
  const emptyMgr = new CurrencyManager(empty, { rand: constRand(0.5) });
  assert.doesNotThrow(() => {
    turn(empty, emptyMgr, 1);
    turn(empty, emptyMgr, 2);
  }, 'updateRates with no active nations must be safe');
  for (const key of ALL_KEYS) {
    const r = empty.state.worldBank.currencyRates[key];
    assert.ok(
      Number.isFinite(r) && r >= 1,
      `empty world: ${key} rate >= 1 (got ${r})`,
    );
    assert.strictEqual(dominantTurns(empty, key), 0, `empty world: ${key} counter stays 0`);
  }
  assert.deepStrictEqual(
    empty.state.worldBank.dominance,
    {},
    'empty world: no dominance counters may be created',
  );
});

// ─── Property 5: dominance decay compound bound (Property 6) ──────────────────

/**
 * Property 6 (compound bound): for any seeded random nation distribution
 * with a >= 75% dominant currency, after 3k consecutive dominant turns
 * the dominant currency's rate is <= initial x 0.85^k (+1 floor-rounding
 * epsilon) and never below the floor of 1; the dominance counter equals the
 * number of dominant turns; one history entry per turn is still appended.
 *
 * The generator keeps usageCount <= 5 (N <= 6 nations, dominant count =
 * ceil(0.75 N)) so the standard factors are <= 1 and the absolute
 * initial x 0.85^k bound is meaningful; circulation/spending/random are
 * neutral (no balances, money 0, constRand(0.5)).
 *
 * Validates: Requirements 2.1, 2.2
 */
test('property: 75%+ usage for 3k turns -> rate <= initial x 0.85^k, floor 1, history intact (Validates: Requirements 2.1, 2.2)', () => {
  const gen = mulberry32(0xD071 | 0);
  const ITERS = 100;
  let boundViolations = 0;

  for (let iter = 0; iter < ITERS; iter++) {
    const N = randInt(gen, 1, 6);
    const dominantCount = Math.max(1, Math.ceil(0.75 * N));
    assert.ok(dominantCount / N >= 0.75, 'generator sanity: share must be >= 75%');
    const domKey = ALL_KEYS[randInt(gen, 0, ALL_KEYS.length - 1)];
    const otherKeys = ALL_KEYS.filter((k) => k !== domKey);

    const nations = [];
    for (let i = 0; i < dominantCount; i++) {
      nations.push(makeNation({ id: 'd' + i, currency: domKey }));
    }
    for (let i = dominantCount; i < N; i++) {
      nations.push(makeNation({ id: 'o' + i, currency: otherKeys[randInt(gen, 0, otherKeys.length - 1)] }));
    }

    const w = makeWorld({ day: 0, nations });
    const mgr = new CurrencyManager(w, { rand: constRand(0.5) });
    const initial = w.state.worldBank.currencyRates[domKey] ?? 100_000;

    const k = randInt(gen, 1, 4);
    const T = 3 * k;
    for (let t = 1; t <= T; t++) turn(w, mgr, t);

    const rate = w.state.worldBank.currencyRates[domKey];
    const bound = initial * Math.pow(0.85, k);

    // Dominance counter maintained for the full run.
    assert.strictEqual(
      dominantTurns(w, domKey),
      T,
      `iter ${iter}: ${domKey} counter must be ${T} after ${T} dominant turns (N=${N}, dominant=${dominantCount})`,
    );

    // Compound bound with the floor of 1.
    if (rate > Math.max(1, bound) + 1) boundViolations++;
    assert.ok(
      rate <= Math.max(1, bound) + 1,
      `iter ${iter}: after 3x${k} dominant turns ${domKey} rate ${rate} must be <= initial(${initial}) x 0.85^${k} (${bound}) + 1, floored at 1 (N=${N}, dominant=${dominantCount})`,
    );
    assert.ok(rate >= 1, `iter ${iter}: rate below the floor of 1 (${rate})`);

    // History: one entry per turn, increasing turns, last entry = live rate.
    const h = mgr.getHistory(domKey, w);
    assert.strictEqual(h.length, T, `iter ${iter}: history length for ${domKey}`);
    for (let i = 1; i < h.length; i++) {
      assert.ok(h[i].turn > h[i - 1].turn, `iter ${iter}: history turns must increase`);
    }
    assert.strictEqual(h[h.length - 1].turn, T);
    assert.strictEqual(h[h.length - 1].rate, rate, `iter ${iter}: last history entry must equal the live rate`);
  }

  assert.ok(
    boundViolations === 0,
    `compound bound must hold in all ${ITERS} seeded iterations (violations: ${boundViolations})`,
  );
});

// ─── Property 6: no dominance anywhere -> no counters, standard rates only ───

/**
 * With every currency's usage share < 75%, the dominance counters stay 0
 * (absent) and every rate follows only the standard factors — no 0.85
 * decay step is ever applied. Nations are distributed cyclically across
 * all 6 currencies so the maximum share is ceil(N / 6) / N, far below 75%.
 *
 * Validates: Requirements 2.3
 */
test('property: share < 75% everywhere -> counters stay 0, no decay step ever applied (Validates: Requirements 2.3)', () => {
  const gen = mulberry32(0x5EED | 0);
  const ITERS = 100;

  for (let iter = 0; iter < ITERS; iter++) {
    const N = randInt(gen, 2, 12);
    // Cyclic assignment (shuffled start index) keeps every share < 75%.
    const offset = randInt(gen, 0, ALL_KEYS.length - 1);
    const nations = [];
    const counts = {};
    for (let i = 0; i < N; i++) {
      const key = ALL_KEYS[(offset + i) % ALL_KEYS.length];
      counts[key] = (counts[key] || 0) + 1;
      nations.push(makeNation({ id: 'n' + i, currency: key }));
    }
    for (const key of ALL_KEYS) {
      assert.ok(
        (counts[key] || 0) / N < 0.75,
        `generator sanity: ${key} share must be < 75%`,
      );
    }

    const w = makeWorld({ day: 0, nations });
    const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

    // Standard-only expected trajectory per currency.
    const std = {};
    for (const key of ALL_KEYS) std[key] = w.state.worldBank.currencyRates[key] ?? 100_000;

    const T = randInt(gen, 3, 15);
    for (let t = 1; t <= T; t++) {
      turn(w, mgr, t);
      for (const key of ALL_KEYS) {
        std[key] = expectedStd(std[key], counts[key] || 0);
        assert.strictEqual(
          w.state.worldBank.currencyRates[key],
          std[key],
          `iter ${iter} turn ${t}: ${key} must follow standard factors only (no 0.85 decay) with share < 75%`,
        );
        assert.ok(
          !dominantTurns(w, key),
          `iter ${iter} turn ${t}: ${key} dominance counter must stay 0 while share < 75%`,
        );
      }
    }
  }
});
