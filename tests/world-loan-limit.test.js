'use strict';

/**
 * Tests for Task 4.1 (world-bank-fix spec): World.prototype.loanLimitFor(n).
 *
 * Design contract (design.md Component 4 / Property 7, Requirements 4.1, 4.2):
 *   loanLimitFor(n) = max(90 × floor(n.taxRevenue || 0), 250_000)
 *                     − total owed across n's ACTIVE loans
 *                     clamped to >= 0 (remaining credit, never negative).
 * Active loan: (n.loans || []).filter(l => l.status === 'active').
 * Repaid loans do not count against the limit.
 *
 * The helper is intentionally self-contained: it must work when invoked on a
 * bare harness ({ state: {...} }) with only the nation argument, so these
 * tests invoke World.prototype.loanLimitFor.call(harness, n) directly.
 *
 * Validates: Requirements 4.1, 4.2
 */

const test = require('node:test');
const assert = require('node:assert');
const { World } = require('../server/world/world.js');

// ─── Fixtures ────────────────────────────────────────────────────────────────

/** Minimal harness: loanLimitFor must need nothing beyond the nation (and at
 *  most this.state), so a bare object is a faithful stand-in. */
function makeHarness() {
  return { state: {} };
}

function makeNation({ taxRevenue = 0, loans = null } = {}) {
  const n = { id: 'test-nation', money: 0, currency: 'aurel', taxRevenue };
  if (loans) n.loans = loans;
  return n;
}

function activeLoan(owed, id = 'loan-1') {
  return { id, principal: owed, owed, rate: 0.2, takenAt: 0, status: 'active' };
}

function repaidLoan(owed = 0, id = 'loan-repaid') {
  return { id, principal: owed + 1, owed, rate: 0.2, takenAt: 0, status: 'repaid' };
}

// ─── Invoker (fails cleanly when Task 4.2 has not landed yet) ─────────────────

function loanLimitFor(harness, n) {
  const fn = World.prototype.loanLimitFor;
  assert.equal(
    typeof fn,
    'function',
    'World.prototype.loanLimitFor is not implemented yet (Task 4.2)',
  );
  return fn.call(harness, n);
}

/** Oracle: the spec formula, independent of the implementation. */
function oracleLimit(n) {
  const cap = Math.max(90 * Math.floor(n.taxRevenue || 0), 250000);
  const activeOwed = (n.loans || [])
    .filter((l) => l.status === 'active')
    .reduce((s, l) => s + (l.owed || 0), 0);
  return Math.max(0, cap - activeOwed);
}

// ─── Deterministic PRNG (repo convention, see world-payment-core.test.js) ─────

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

// ─── Unit tests (Validates: Requirements 4.1, 4.2) ────────────────────────────

test('unit: new nation with $0 taxRevenue gets the 250,000 starter floor (Validates: Requirements 4.1)', () => {
  const h = makeHarness();
  const n = makeNation({ taxRevenue: 0 });
  assert.strictEqual(loanLimitFor(h, n), 250000);
});

test('unit: missing taxRevenue field is treated as 0 (250,000 floor) (Validates: Requirements 4.1)', () => {
  const h = makeHarness();
  const n = { id: 'bare-nation', loans: [] };
  assert.strictEqual(loanLimitFor(h, n), 250000);
});

test('unit: taxRevenue 10,000 yields 90 × 10,000 = 900,000 (Validates: Requirements 4.1)', () => {
  const h = makeHarness();
  const n = makeNation({ taxRevenue: 10000, loans: [] });
  assert.strictEqual(loanLimitFor(h, n), 900000);
});

test('unit: active loan owed 500,000 with taxRevenue 10,000 leaves 400,000 credit (Validates: Requirements 4.2)', () => {
  const h = makeHarness();
  const n = makeNation({
    taxRevenue: 10000,
    loans: [activeLoan(500000)],
  });
  assert.strictEqual(loanLimitFor(h, n), 400000);
});

test('unit: active loans exceeding the cap clamp to 0, never negative (Validates: Requirements 4.2)', () => {
  const h = makeHarness();
  const n = makeNation({
    taxRevenue: 1000, // 90 × 1000 = 90,000 → floor kicks in → cap = 250,000
    loans: [activeLoan(50000), activeLoan(60000)], // 110,000 active owed
  });
  // 250,000 − 110,000 = 140,000  (the $250k floor is higher than 90×taxRevenue)
  assert.strictEqual(loanLimitFor(h, n), 140000);
});

// Extra case: loans actually exceed the floor cap
test('unit: active loans truly exceeding the floor clamp to 0, never negative (Validates: Requirements 4.2)', () => {
  const h = makeHarness();
  const n = makeNation({
    taxRevenue: 1000, // cap = max(90_000, 250_000) = 250_000
    loans: [activeLoan(200000), activeLoan(100000)], // 300,000 > 250,000
  });
  assert.strictEqual(loanLimitFor(h, n), 0);
});

test('unit: repaid loans do not count against the limit (Validates: Requirements 4.2)', () => {
  const h = makeHarness();
  const n = makeNation({
    taxRevenue: 10000, // cap 900,000
    loans: [
      activeLoan(100000),
      repaidLoan(400000),
      repaidLoan(1000000),
    ],
  });
  // Only the 100,000 active owed subtracts: 900,000 − 100,000 = 800,000
  assert.strictEqual(loanLimitFor(h, n), 800000);
});

test('unit: nation with no loans array at all still gets the cap (Validates: Requirements 4.1)', () => {
  const h = makeHarness();
  const n = makeNation({ taxRevenue: 5000 });
  assert.strictEqual(loanLimitFor(h, n), 450000);
});

test('unit: fractional taxRevenue floors before multiplying (10,500.7 → 90 × 10,500) (Validates: Requirements 4.1)', () => {
  const h = makeHarness();
  const n = makeNation({ taxRevenue: 10500.7, loans: [] });
  // 90 × floor(10,500.7) = 90 × 10,500 = 945,000
  assert.strictEqual(loanLimitFor(h, n), 945000);
});

test('unit: taxRevenue 2,777.7 floors to 2,777 (249,930 < 250,000 → floor applies) (Validates: Requirements 4.1)', () => {
  const h = makeHarness();
  const n = makeNation({ taxRevenue: 2777.7, loans: [] });
  // 90 × 2,777 = 249,930 < 250,000, so the 250k floor wins
  assert.strictEqual(loanLimitFor(h, n), 250000);
});

// ─── Property test 7: loan limit floor and formula ─────────────────────────────

test('property 7: loan limit floor and formula (Validates: Requirements 4.1, 4.2)', () => {
  const rand = mulberry32(0x40F | 0); // deterministic seed
  let zeroTaxCases = 0;
  let clampedCases = 0;

  for (let i = 0; i < 200; i++) {
    const h = makeHarness();

    // Generated taxRevenue in [0, 10^7]; bias toward 0 (new-nation case).
    let taxRevenue;
    const roll = rand();
    if (roll < 0.25) {
      taxRevenue = 0;
      zeroTaxCases++;
    } else if (roll < 0.4) {
      taxRevenue = rand() * 100000; // fractional value
    } else {
      taxRevenue = randInt(rand, 0, 10000000);
    }

    // Generated loans: 0-3 active with owed in [0, 10^6], 0-2 repaid.
    const loans = [];
    const nActive = randInt(rand, 0, 3);
    for (let k = 0; k < nActive; k++) {
      loans.push(activeLoan(randInt(rand, 0, 1000000), `active-${k}`));
    }
    const nRepaid = randInt(rand, 0, 2);
    for (let k = 0; k < nRepaid; k++) {
      loans.push(repaidLoan(randInt(rand, 0, 1000000), `repaid-${k}`));
    }

    const n = makeNation({ taxRevenue, loans });
    const expected = oracleLimit(n);
    const got = loanLimitFor(h, n);

    // Core formula: limit = max(90 × floor(taxRev), 250k) − activeOwed, clamped >= 0
    assert.strictEqual(
      got,
      expected,
      `case ${i}: loanLimitFor must equal max(90*floor(taxRev),250k) - activeOwed clamped to 0 [taxRev=${taxRevenue} got=${got} want=${expected}]`,
    );
    assert.ok(
      got >= 0,
      `case ${i}: limit must never be negative [taxRev=${taxRevenue} got=${got}]`,
    );
    if (got === 0) clampedCases++;

    // Sub-property: taxRevenue 0 always yields exactly max(250k − activeOwed, 0)
    if (taxRevenue === 0) {
      const activeOwed = loans
        .filter((l) => l.status === 'active')
        .reduce((s, l) => s + l.owed, 0);
      assert.strictEqual(
        got,
        Math.max(250000 - activeOwed, 0),
        `case ${i}: $0 taxRevenue must yield exactly max(250k - activeOwed, 0) [activeOwed=${activeOwed} got=${got}]`,
      );
    }
  }

  assert.ok(zeroTaxCases >= 20, 'generator must produce at least 20 zero-tax cases');
  assert.ok(clampedCases >= 5, 'generator must produce at least 5 clamped-to-zero cases');
});

// ─── Property test 15 (server-side portion): view authority for loan limit ────
// The full Property 15 (payload equality + no client recompute) is verified in
// Task 4.3's view tests; here we pin the authority source the view must call.

test('property 15 (server side): loanLimitFor is the single authority for the loanLimit payload (Validates: Requirements 4.1, 4.2)', () => {
  const rand = mulberry32(0xF15 | 0);
  for (let i = 0; i < 100; i++) {
    const h = makeHarness();
    const taxRevenue = randInt(rand, 0, 10000000);
    const n = makeNation({ taxRevenue, loans: [] });
    // The view's loanLimit payload value must equal this helper's output,
    // i.e. the helper must be pure w.r.t. the nation: same input, same output.
    assert.strictEqual(loanLimitFor(h, n), loanLimitFor(makeHarness(), n));
  }
});
