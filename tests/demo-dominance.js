'use strict';

/**
 * Demo for Task 3.3 (world-bank-fix spec): the dominance failsafe.
 *
 * Scenario: 10 nations, 8 on krona (80% usage share, seeded rand). Runs 12
 * updateRates turns, then a reset scenario. Asserts:
 *
 *  Phase 1 (turns 1-12, 80% krona):
 *    - 4 decays fire, on turns 3, 6, 9 and 12 (every 3rd dominant turn).
 *    - The live rate matches the EXACT expected floor-chain
 *      (standard factors + 0.85 decay on decay turns) every turn.
 *    - Compounding: final rate == initial x (standard-factor product) x
 *      0.85^4 within floor slack (~52% below the un-decayed trajectory;
 *      1 - 0.85^4 = 47.8% of the trajectory removed by the 4 decays).
 *    - Rate never below the 25 floor.
 *    - Other currencies (aurel, velt, ...) are NOT dominance-decayed:
 *      they follow their standard-factor chains exactly and their
 *      dominance counters stay 0.
 *
 *  Phase 2 (turns 13-18): 2 krona nations switch to velt (krona share
 *  6/10 = 60% < 75%):
 *    - krona's dominance counter resets to 0 immediately.
 *    - No 0.85 decay fires: krona's rate follows the standard-factor
 *      chain exactly (usage 6 -> 1.05/turn x random).
 *
 *  Phase 3 (turns 19-21): the 2 nations switch back to krona (80% again):
 *    - Turns 19-20: counter 1 then 2, NO decay (standard chain only).
 *    - Turn 21 (3rd fresh dominant turn): decay fires again.
 *
 * Counterfactual note: with 8 of 10 nations on krona the usage factor is
 * 1 + (8-5)*0.05 = 1.15 per turn, so the standard factors are
 * inflationary. The 0.85^4 compound bound is therefore asserted against
 * the standard-only trajectory ("initial-standard-factors"), the same
 * convention as tests/world-dominance.test.js. The absolute 100 x 0.85^4
 * reading is unsatisfiable at 80% usage (minimum standard product per
 * turn is 1.15 x 0.95 > 1).
 *
 * Run: node tests/demo-dominance.js  (exit 0 = PASS, 1 = FAIL)
 */

const { CurrencyManager, CURRENCIES } = require('../server/world-currency.js');

const ALL_KEYS = Object.keys(CURRENCIES); // aurel, velt, krona, drachma, sovereign, talon
const POS = Object.fromEntries(ALL_KEYS.map((k, i) => [k, i]));
const EPS = 2; // floor-rounding slack

// ─── Deterministic PRNG (mulberry32, repo convention) ───────────────────────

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
// 10 nations: 8 krona (80%), 1 aurel, 1 velt. money 0, no balances: the
// circulation factor is exactly 1.0 and spending is 0, so the only
// non-random standard factor is usage.

function makeStubWorld() {
  const nations = [];
  for (let i = 0; i < 8; i++) nations.push({ id: 'k' + i, currency: 'krona', money: 0 });
  nations.push({ id: 'a0', currency: 'aurel', money: 0 });
  nations.push({ id: 'v0', currency: 'velt', money: 0 });
  return {
    state: {
      worldBank: {}, // _bank() seeds all rates to base 100
      nations: Object.fromEntries(nations.map((n) => [n.id, n])),
      day: 0,
    },
  };
}

// ─── Seeded rand, recorded so the expected chain can replay it ───────────────
// updateRates calls rand() once per currency per turn, in ALL_KEYS order,
// so currency c's turn-t factor uses randVals[(t-1)*6 + POS[c]].

const SEED = 42;
const randVals = [];
const seededGen = mulberry32(SEED);
const rand = () => {
  const v = seededGen();
  randVals.push(v);
  return v;
};

// ─── Expected chain ─────────────────────────────────────────────────────────
// Replicates updateRates' standard factors exactly (usage x circulation(1)
// x spending(1) x random, floored, clamped [25,400]) plus a 0.85 decay on
// the given turns. usageByTurn(t) is a function of the turn index.
// Returns rates for turns fromTurn..toTurn, seeded with startRate (the
// rate as of turn fromTurn-1).

function expectedChain(key, fromTurn, toTurn, startRate, usageByTurn, decayTurns) {
  const decay = new Set(decayTurns);
  let r = startRate;
  const out = [];
  for (let t = fromTurn; t <= toTurn; t++) {
    const usageCount = usageByTurn(t, key);
    const u = Math.max(0.5, Math.min(1.5, 1 + (usageCount - 5) * 0.05));
    const rf = 0.95 + randVals[(t - 1) * ALL_KEYS.length + POS[key]] * 0.1;
    r = Math.floor(r * u * 1 * 1 * rf);
    r = Math.max(25, Math.min(400, r));
    if (decay.has(t)) r = Math.max(25, Math.floor(r * 0.85));
    out.push(r);
  }
  return out;
}

// Unfloored, unclamped standard-only product for krona over turns 1..12.
function kronaStdProduct(turns, usageByTurn) {
  let p = 100;
  for (let t = 1; t <= turns; t++) {
    const u = 1 + (usageByTurn(t, 'krona') - 5) * 0.05;
    const rf = 0.95 + randVals[(t - 1) * ALL_KEYS.length + POS.krona] * 0.1;
    p *= u * rf;
  }
  return p;
}

// ─── Live run ────────────────────────────────────────────────────────────────

const world = makeStubWorld();
const mgr = new CurrencyManager(world, { rand });

const TOTAL_TURNS = 21; // 12 dominant + 6 diversified + 3 re-dominant
const usageSnap = [];    // usageSnap[t] = { key: count } at turn t
const counterSnap = [];  // counterSnap[t] = krona dominance counter after turn t
const live = {};         // live[key][t] = rate after turn t
for (const k of ALL_KEYS) live[k] = [];

const dominantTurns = (w, key) => {
  const d = (w.state.worldBank.dominance || {})[key];
  return (d && d.dominantTurns) || 0;
};

console.log('=== Task 3.3 demo: dominance failsafe (80% krona, 12 turns, reset) ===\n');
console.log(`stub world: 10 nations (8 krona = 80%, 1 aurel, 1 velt), seeded rand (mulberry32, seed ${SEED})\n`);

for (let t = 1; t <= TOTAL_TURNS; t++) {
  // Phase switches: 2 krona nations -> velt at turn 13, back at turn 19.
  if (t === 13) {
    world.state.nations.k0.currency = 'velt';
    world.state.nations.k1.currency = 'velt';
    console.log('>>> 2 krona nations switched to velt: krona share 6/10 = 60% (< 75%)\n');
  }
  if (t === 19) {
    world.state.nations.k0.currency = 'krona';
    world.state.nations.k1.currency = 'krona';
    console.log('>>> 2 nations switched back to krona: krona share 8/10 = 80% (>= 75%)\n');
  }

  // Snapshot usage counts for the expected-chain replay.
  const snap = {};
  for (const n of Object.values(world.state.nations)) snap[n.currency] = (snap[n.currency] || 0) + 1;
  usageSnap[t] = snap;

  world.state.day = t;
  mgr.updateRates(world);

  for (const k of ALL_KEYS) live[k][t] = world.state.worldBank.currencyRates[k];
  counterSnap[t] = dominantTurns(world, 'krona');
  const isDecayTurn = [3, 6, 9, 12, 21].includes(t);
  console.log(
    `turn ${String(t).padStart(2)}: krona rate = ${String(live.krona[t]).padStart(3)}  ` +
    `dominance counter = ${counterSnap[t]}` +
    (isDecayTurn ? '   <-- 0.85 decay' : ''),
  );
}

const usageByTurn = (t, key) => usageSnap[t][key] || 0;

// ─── Assertions ──────────────────────────────────────────────────────────────

let failed = 0;
function check(name, ok, detail) {
  console.log(`${name.padEnd(72)} ${ok ? 'PASS' : 'FAIL'}${detail ? '  (' + detail + ')' : ''}`);
  if (!ok) failed++;
}

// 1. Exact per-turn match: standard factors + 0.85 decay on turns 3,6,9,12,21.
const kronaDecayTurns = [3, 6, 9, 12, 21];
const expectedKrona = expectedChain('krona', 1, TOTAL_TURNS, 100, usageByTurn, kronaDecayTurns);
const mismatches = [];
for (let t = 1; t <= TOTAL_TURNS; t++) {
  if (live.krona[t] !== expectedKrona[t - 1]) mismatches.push(`t${t}: live=${live.krona[t]} expected=${expectedKrona[t - 1]}`);
}
check(
  '1. krona rate == standard chain + 0.85 decay on turns 3,6,9,12,21 (exactly)',
  mismatches.length === 0,
  mismatches.slice(0, 4).join('; ') || `all ${TOTAL_TURNS} turns match`,
);

// 2. Decay timing: a fresh 0.85 step is one where the live rate falls below
//    the chain that includes all PRIOR decays but not one at t (on non-decay
//    turns the live rate equals that chain exactly; on a decay turn it is
//    floor(that chain x 0.85)).
const decayTurnsDetected = [];
for (let t = 1; t <= 12; t++) {
  const pastDecays = [3, 6, 9, 12].filter((d) => d < t);
  const pastChain = expectedChain('krona', 1, t, 100, usageByTurn, pastDecays)[t - 1];
  if (live.krona[t] < pastChain) decayTurnsDetected.push(t);
}
check(
  '2. phase-1 decays fire on turns 3, 6, 9, 12 (4 decays, counter reaches 12)',
  decayTurnsDetected.join(',') === '3,6,9,12' && counterSnap[12] === 12,
  `detected on turns [${decayTurnsDetected.join(',')}], counter@12=${counterSnap[12]}`,
);

// 3. Compounding bound: final == initial x standard-product x 0.85^4
//    (within floor slack). Rules out 3 decays (0.85^3) and 5 (0.85^5).
const std12 = kronaStdProduct(12, usageByTurn);
const live12 = live.krona[12];
const bound4 = std12 * Math.pow(0.85, 4);
const bound3 = std12 * Math.pow(0.85, 3);
const bound5 = std12 * Math.pow(0.85, 5);
const floorSlack = 16; // 12 turn-floors + 4 decay-floors, each < 1
check(
  '3. turn-12 rate == initial x std-factors x 0.85^4 (compound bound)',
  live12 <= bound4 + EPS && live12 >= bound4 - floorSlack && live12 < bound3 && live12 > bound5 - floorSlack,
  `live=${live12}, bound4=${bound4.toFixed(1)}, bound3(3 decays)=${bound3.toFixed(1)}, bound5(5 decays)=${bound5.toFixed(1)}`,
);
console.log(
  `   decay cut the standard trajectory by ${(100 * (1 - live12 / std12)).toFixed(1)}% ` +
  `(0.85^4 = ${(Math.pow(0.85, 4) * 100).toFixed(1)}% of the un-decayed trajectory survives)\n`,
);

// 4. Never below the 25 floor.
const minRate = Math.min(...live.krona.slice(1));
check('4. krona rate never below the 25 floor', minRate >= 25, `min=${minRate}`);

// 5. Other currencies are not dominance-decayed: exact standard chains,
//    counters stay 0 (shares: aurel 10%, velt 10% -> 30% -> 10%).
let otherOk = true;
const otherDetail = [];
for (const key of ['aurel', 'velt']) {
  const chain = expectedChain(key, 1, TOTAL_TURNS, 100, usageByTurn, []);
  for (let t = 1; t <= TOTAL_TURNS; t++) {
    if (live[key][t] !== chain[t - 1]) {
      otherOk = false;
      otherDetail.push(`${key} t${t}: live=${live[key][t]} expected=${chain[t - 1]}`);
    }
  }
}
for (const key of ALL_KEYS) {
  if (key === 'krona') continue;
  if (dominantTurns(world, key) !== 0) {
    otherOk = false;
    otherDetail.push(`${key} counter != 0`);
  }
}
check('5. other currencies follow standard chains only (no 0.85 decay)', otherOk, otherDetail.slice(0, 3).join('; ') || 'aurel + velt exact, all counters 0');

// 6. Reset: counter is 0 throughout turns 13-18, no decay.
const phase1Decays = [3, 6, 9, 12];
const phase2Chain = expectedChain('krona', 13, 18, live.krona[12], usageByTurn, phase1Decays);
let phase2Ok = usageSnap[13].krona === 6;
let phase2Detail = `krona share at t13 = ${usageSnap[13].krona}/10 = 60%`;
for (let t = 13; t <= 18; t++) {
  if (live.krona[t] !== phase2Chain[t - 13]) {
    phase2Ok = false;
    phase2Detail += `; t${t}: live=${live.krona[t]} expected(no-decay)=${phase2Chain[t - 13]}`;
  }
  if (counterSnap[t] !== 0) {
    phase2Ok = false;
    phase2Detail += `; counter@${t}=${counterSnap[t]} (expected 0)`;
  }
}
check(
  '6. after diversifying (60%): counter resets to 0, no decay in turns 13-18',
  phase2Ok,
  phase2Detail + `; rate ${live.krona[13]} -> ${live.krona[18]} via standard factors only (usage 1.05/turn + random)`,
);

// 7. Rate still moves via standard factors while share < 75% (not frozen).
const moved13 = live.krona[13] !== live.krona[12];
check(
  '7. krona rate still changes via standard factors during diversification',
  moved13,
  `t12=${live.krona[12]} -> t13=${live.krona[13]} (no 0.85 step; chain-verified above)`,
);

// 8. Re-dominance: turns 19-20 no decay, turn 21 (3rd fresh turn) decays.
const phase3NoDecay = expectedChain('krona', 19, 21, live.krona[18], usageByTurn, []);
const t19ok = live.krona[19] === phase3NoDecay[0] && live.krona[20] === phase3NoDecay[1]
  && counterSnap[19] === 1 && counterSnap[20] === 2;
const t21ok = live.krona[21] === Math.max(25, Math.floor(phase3NoDecay[2] * 0.85))
  && counterSnap[21] === 3;
check(
  '8. re-established 80%: no decay turns 19-20, decay fires on turn 21 (3rd)',
  t19ok && t21ok,
  `t19=${live.krona[19]} t20=${live.krona[20]} (no decay), t21=${live.krona[21]} = floor(${phase3NoDecay[2]} x 0.85), counter 1,2,3`,
);

console.log();
if (failed) {
  console.error(`DEMO FAILED (${failed} assertion(s) failed)`);
  process.exitCode = 1;
} else {
  console.log('DEMO PASSED');
}
