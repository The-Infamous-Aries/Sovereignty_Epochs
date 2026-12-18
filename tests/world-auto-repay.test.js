'use strict';

/**
 * Tests for Task 5.1 (world-bank-fix spec): World.prototype.processAutoRepayments(n).
 *
 * Design contract (design.md Algorithm 4, Requirements 5.1â€“5.4):
 *   - Budget  = floor(taxRevenue Ã— 0.15), clamped to balanceFor(n).
 *   - Split budget proportionally across active loans by owed ratio.
 *   - Per loan: payment = floor(budget Ã— loan.owed / totalOwed).
 *   - Interest = floor(payment Ã— loan.rate) â†’ world.state.lottery.pool.
 *   - loan.owed -= payment; if loan.owed <= 0 â†’ loan.status = "repaid".
 *   - Total paid deducted via payMulti(n, { money: totalPaid }).
 *   - Repaid / non-active loans are ignored entirely.
 *   - Nations with no active loans â†’ no-op.
 *
 * The implementation does NOT exist yet (Task 5.2). Every test must
 * assert.fail / throw "not implemented" for the missing prototype method,
 * confirming the tests are red until Task 5.2 lands.
 *
 * Harness pattern mirrors world-payment-core.test.js:
 *   World.prototype.processAutoRepayments.call(harness, n)
 * where harness carries:
 *   - state.lottery.pool
 *   - state.worldBank.currencyRates
 *   - payMulti, balanceFor, affordabilityMulti bound from World.prototype
 *
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4
 * Properties: 8 (Loan amortization monotonicity), 9 (Interest routes to lottery pool)
 */

const test = require('node:test');
const assert = require('node:assert');
const { World } = require('../server/world/world.js');

// â”€â”€â”€ Fixtures â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function defaultRates() {
  return { aurel: 100, velt: 100, krona: 100, drachma: 100, sovereign: 100, talon: 100 };
}

/**
 * Minimal harness: processAutoRepayments only needs
 *   this.state.lottery.pool
 *   this.state.worldBank.currencyRates  (via getCurrencyRate â†’ balanceFor)
 *   this.balanceFor   (bound from World.prototype)
 *   this.payMulti     (bound from World.prototype)
 */
function makeHarness(rateOverrides = {}, poolStart = 0) {
  const h = {
    state: {
      worldBank: { currencyRates: Object.assign(defaultRates(), rateOverrides) },
      lottery: { pool: poolStart },
    },
  };
  h.getCurrencyRate = World.prototype.getCurrencyRate.bind(h);
  h.balanceFor      = World.prototype.balanceFor.bind(h);
  h.affordabilityMulti = World.prototype.affordabilityMulti.bind(h);
  h.payMulti        = World.prototype.payMulti.bind(h);
  return h;
}

function makeNation({
  taxRevenue = 0,
  money = 0,
  currencyBalances = null,
  currency = 'aurel',
  loans = [],
} = {}) {
  const n = { id: 'test-nation', taxRevenue, money, currency, loans };
  if (currencyBalances) n.currencyBalances = currencyBalances;
  return n;
}

function activeLoan(owed, rate = 0.2, id = 'loan-1') {
  return { id, principal: Math.floor(owed / 1.2), owed, rate, status: 'active' };
}

function repaidLoan(id = 'loan-repaid') {
  return { id, principal: 100000, owed: 0, rate: 0.2, status: 'repaid' };
}

// â”€â”€â”€ Invoker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function processAutoRepayments(harness, n) {
  const fn = World.prototype.processAutoRepayments;
  assert.equal(
    typeof fn,
    'function',
    'World.prototype.processAutoRepayments is not implemented yet (Task 5.2)',
  );
  return fn.call(harness, n);
}

// â”€â”€â”€ Deterministic PRNG (repo convention) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

// â”€â”€â”€ Unit Test 1: single loan, standard budget â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// taxRevenue=100,000, loan owed=300,000 rate=0.2, money=1,000,000.
// Budget=15,000, payable=15,000 (money covers it).
// payment = floor(15,000 Ã— 300,000 / 300,000) = 15,000.
// interest = floor(15,000 Ã— 0.2) = 3,000.
// Validates: Requirements 5.1, 5.3

test('unit 1: single loan â€” budget=15,000 reduces owed by 15,000, pool += 3,000, money -= 15,000 (Validates: Requirements 5.1, 5.3)', () => {
  const h = makeHarness({}, 10000);
  const n = makeNation({
    taxRevenue: 100_000,
    money: 1_000_000,
    loans: [activeLoan(300_000)],
  });
  processAutoRepayments(h, n);

  assert.strictEqual(n.loans[0].owed, 300_000 - 15_000, 'loan.owed must decrease by payment amount (15,000)');
  assert.strictEqual(h.state.lottery.pool, 10000 + 3_000, 'pool must grow by floor(15,000 Ã— 0.2) = 3,000');
  assert.strictEqual(n.money, 1_000_000 - 15_000, 'money must decrease by total payment (15,000)');
});

// â”€â”€â”€ Unit Test 2: two loans, proportional split â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// taxRevenue=200,000 â†’ budget=30,000. Loan A owed=100k, Loan B owed=200k.
// totalOwed=300k.
// payment_A = floor(30,000 Ã— 100,000 / 300,000) = floor(10,000) = 10,000.
// payment_B = floor(30,000 Ã— 200,000 / 300,000) = floor(20,000) = 20,000.
// interest_A = floor(10,000 Ã— 0.2) = 2,000.
// interest_B = floor(20,000 Ã— 0.2) = 4,000.
// pool += 6,000. totalPaid = 30,000. money -= 30,000.
// Validates: Requirements 5.1, 5.3

test('unit 2: two loans proportional split â€” 10k/20k payments, pool += 6,000 (Validates: Requirements 5.1, 5.3)', () => {
  const h = makeHarness({}, 0);
  const n = makeNation({
    taxRevenue: 200_000,
    money: 1_000_000,
    loans: [
      activeLoan(100_000, 0.2, 'loan-A'),
      activeLoan(200_000, 0.2, 'loan-B'),
    ],
  });
  processAutoRepayments(h, n);

  const loanA = n.loans.find((l) => l.id === 'loan-A');
  const loanB = n.loans.find((l) => l.id === 'loan-B');

  assert.strictEqual(loanA.owed, 100_000 - 10_000, 'Loan A owed must decrease by 10,000');
  assert.strictEqual(loanB.owed, 200_000 - 20_000, 'Loan B owed must decrease by 20,000');
  assert.strictEqual(h.state.lottery.pool, 6_000, 'pool must grow by floor(10kÃ—0.2)+floor(20kÃ—0.2) = 6,000');
  assert.strictEqual(n.money, 1_000_000 - 30_000, 'money must decrease by total payment (30,000)');
});

// â”€â”€â”€ Unit Test 3: loan closes when owed reaches 0 â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// taxRevenue=1,000,000 â†’ budget=150,000. Loan owed=5,000.
// payment clamped to owed: payment = floor(150,000 Ã— 5,000 / 5,000) = 150,000
// but loan.owed=5,000 so after subtraction â†’ owed=max(0, 5000-150000)=0 â†’ repaid.
// Validates: Requirements 5.2

test('unit 3: loan owed=5,000, budget=150,000 â€” owed reaches 0, status becomes "repaid" (Validates: Requirements 5.2)', () => {
  const h = makeHarness({}, 0);
  const n = makeNation({
    taxRevenue: 1_000_000,
    money: 1_000_000,
    loans: [activeLoan(5_000)],
  });
  processAutoRepayments(h, n);

  assert.strictEqual(n.loans[0].owed, 0, 'loan.owed must reach 0');
  assert.strictEqual(n.loans[0].status, 'repaid', 'loan status must become "repaid" when owed hits 0');
  // payment = 5,000; interest = floor(5,000 Ã— 0.2) = 1,000
  assert.strictEqual(h.state.lottery.pool, 1_000, 'pool must grow by floor(5000 Ã— 0.2) = 1,000');
  assert.strictEqual(n.money, 1_000_000 - 5_000, 'money must only decrease by the clamped payment (5,000)');
});

// â”€â”€â”€ Unit Test 4: insufficient funds clamp â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// taxRevenue=1,000,000 â†’ budget=150,000.
// But nation has money=10,000 and no currencyBalances.
// balanceFor = 10,000 â†’ payable = min(150,000, 10,000) = 10,000.
// payment = floor(10,000 Ã— owed / totalOwed) = 10,000.
// Validates: Requirements 5.1

test('unit 4: insufficient funds clamp â€” budget 150,000 but money=10,000, payment clamped to 10,000 (Validates: Requirements 5.1)', () => {
  const h = makeHarness({}, 0);
  const n = makeNation({
    taxRevenue: 1_000_000,
    money: 10_000,
    loans: [activeLoan(300_000)],
  });
  processAutoRepayments(h, n);

  // payment = floor(10,000 Ã— 300,000 / 300,000) = 10,000
  assert.strictEqual(n.loans[0].owed, 300_000 - 10_000, 'loan.owed must decrease by clamped payable (10,000)');
  assert.strictEqual(n.money, 0, 'nation money must be fully spent (10,000 â†’ 0)');
  // interest = floor(10,000 Ã— 0.2) = 2,000
  assert.strictEqual(h.state.lottery.pool, 2_000, 'pool must grow by floor(10,000 Ã— 0.2) = 2,000');
});

// â”€â”€â”€ Unit Test 5: no active loans â†’ no-op â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Validates: Requirements 5.1

test('unit 5: no active loans â†’ no-op; money and pool unchanged (Validates: Requirements 5.1)', () => {
  const h = makeHarness({}, 5000);
  const n = makeNation({
    taxRevenue: 500_000,
    money: 999_999,
    loans: [repaidLoan('loan-done')],
  });
  processAutoRepayments(h, n);

  assert.strictEqual(n.money, 999_999, 'money must not change when no active loans');
  assert.strictEqual(h.state.lottery.pool, 5000, 'pool must not change when no active loans');
});

// â”€â”€â”€ Property 8: loan amortization monotonicity â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// For any nation with active loans and positive available funds:
//   - each turn strictly decreases total active owed (or closes loans)
//   - total payment = min(floor(taxRevenue Ã— 0.15), balanceFor(n)), distributed proportionally
//   - no loan.owed goes negative
//   - loans reaching 0 have status = "repaid"
//
// Validates: Requirements 5.1, 5.2

test('property 8: loan amortization monotonicity (Validates: Requirements 5.1, 5.2)', () => {
  const rand = mulberry32(0xA30F | 0);
  let activeCases = 0;

  for (let i = 0; i < 150; i++) {
    const h = makeHarness({}, 0);

    // Generate a nation with positive taxRevenue, money, and 1â€“3 active loans.
    const taxRevenue = randInt(rand, 1, 2_000_000);
    const money = randInt(rand, 1, 5_000_000);
    const nLoans = randInt(rand, 1, 3);
    const loans = [];
    for (let k = 0; k < nLoans; k++) {
      loans.push(activeLoan(randInt(rand, 1, 500_000), 0.2, `loan-${k}`));
    }
    const n = makeNation({ taxRevenue, money, loans });

    const totalOwedBefore = loans.reduce((s, l) => s + l.owed, 0);
    const moneyBefore = n.money;
    const poolBefore = h.state.lottery.pool;

    const budget = Math.floor(taxRevenue * 0.15);
    // balanceFor = money (no currencyBalances)
    const payable = Math.min(budget, money);

    if (payable <= 0 || budget <= 0) continue; // skip edge-case of 0 budget
    activeCases++;

    // Snapshot owed values BEFORE the call (implementation mutates in-place).
    const owedSnapshot = loans.map(l => l.owed);

    // Compute expected oracle from pre-call snapshots (mirrors Algorithm 4).
    let expectedTotalPaid = 0;
    let expectedPoolIncrease = 0;
    for (let k = 0; k < loans.length; k++) {
      const rawPayment = Math.floor(payable * owedSnapshot[k] / totalOwedBefore);
      const actualPayment = Math.min(rawPayment, owedSnapshot[k]);
      expectedTotalPaid += actualPayment;
      expectedPoolIncrease += Math.floor(actualPayment * loans[k].rate);
    }

    processAutoRepayments(h, n);

    // Invariant: no loan.owed goes negative
    for (const loan of n.loans) {
      assert.ok(
        loan.owed >= 0,
        `case ${i}: loan ${loan.id} owed must be non-negative (got ${loan.owed})`,
      );
    }

    // Invariant: loans reaching 0 have status = "repaid"
    for (const loan of n.loans) {
      if (loan.owed === 0) {
        assert.strictEqual(
          loan.status,
          'repaid',
          `case ${i}: loan ${loan.id} with owed=0 must have status "repaid"`,
        );
      }
    }

    // Invariant: total active owed has decreased (or is 0)
    const totalOwedAfter = n.loans
      .filter((l) => l.status === 'active')
      .reduce((s, l) => s + l.owed, 0);
    assert.ok(
      totalOwedAfter < totalOwedBefore || totalOwedBefore === 0,
      `case ${i}: total active owed must decrease (before=${totalOwedBefore} after=${totalOwedAfter})`,
    );

    // Invariant: pool grows by exactly the sum of interest portions
    assert.strictEqual(
      h.state.lottery.pool,
      poolBefore + expectedPoolIncrease,
      `case ${i}: pool must grow by exactly sum of floor(payment Ã— rate) = ${expectedPoolIncrease}`,
    );

    // Invariant: nation balance decreases by total paid (not more than payable)
    const totalPaid = moneyBefore - n.money;
    assert.ok(
      totalPaid <= payable,
      `case ${i}: total paid (${totalPaid}) must not exceed payable (${payable})`,
    );
    assert.ok(
      n.money >= 0,
      `case ${i}: nation money must remain non-negative (got ${n.money})`,
    );
  }

  assert.ok(activeCases >= 100, `generator must produce at least 100 active cases (got ${activeCases})`);
});

// â”€â”€â”€ Property 9: interest routes to lottery pool â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// For any auto-repayment turn:
//   - world.state.lottery.pool increases by exactly floor(sum of payment Ã— rate)
//   - the pool never decreases from repayment
//
// Validates: Requirements 5.3

test('property 9: interest routes to lottery pool (Validates: Requirements 5.3)', () => {
  const rand = mulberry32(0x1E5E12E7 | 0);

  for (let i = 0; i < 150; i++) {
    const poolStart = randInt(rand, 0, 10_000_000);
    const h = makeHarness({}, poolStart);

    const taxRevenue = randInt(rand, 1, 2_000_000);
    const money = randInt(rand, 1, 5_000_000);
    const nLoans = randInt(rand, 1, 4);
    const loans = [];
    for (let k = 0; k < nLoans; k++) {
      loans.push(activeLoan(randInt(rand, 1, 500_000), 0.2, `loan-${k}`));
    }
    const n = makeNation({ taxRevenue, money, loans });

    const budget = Math.floor(taxRevenue * 0.15);
    if (budget <= 0) continue;
    const payable = Math.min(budget, money);
    if (payable <= 0) continue;

    const totalOwed = loans.reduce((s, l) => s + l.owed, 0);

    // Pre-compute expected pool increase — mirrors Algorithm 4: interest on actualPayment (capped).
    let expectedInterest = 0;
    for (const loan of loans) {
      const rawPayment = Math.floor(payable * loan.owed / totalOwed);
      const actualPayment = Math.min(rawPayment, loan.owed);
      expectedInterest += Math.floor(actualPayment * loan.rate);
    }

    processAutoRepayments(h, n);

    // Pool must increase by exactly the expected interest
    assert.strictEqual(
      h.state.lottery.pool,
      poolStart + expectedInterest,
      `case ${i}: pool must increase by exactly ${expectedInterest} (got delta ${h.state.lottery.pool - poolStart})`,
    );

    // Pool must never decrease
    assert.ok(
      h.state.lottery.pool >= poolStart,
      `case ${i}: pool must never decrease from repayment (before=${poolStart} after=${h.state.lottery.pool})`,
    );
  }
});

// â”€â”€â”€ Property: repaid loans are ignored â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// When a nation has only repaid/non-active loans, processAutoRepayments is a no-op.
// When mixed, only active loans participate in the split.
//
// Validates: Requirements 5.2

test('property: repaid/inactive loans are always ignored â€” no mutation to money or pool (Validates: Requirements 5.2)', () => {
  const rand = mulberry32(0xDEAD10A3 | 0);

  for (let i = 0; i < 100; i++) {
    // Case A: ALL loans repaid â†’ pure no-op
    const poolStart = randInt(rand, 0, 1_000_000);
    const h = makeHarness({}, poolStart);
    const nRepaid = randInt(rand, 1, 4);
    const allRepaid = Array.from({ length: nRepaid }, (_, k) => repaidLoan(`repaid-${k}`));
    const n = makeNation({
      taxRevenue: randInt(rand, 100_000, 2_000_000),
      money: randInt(rand, 100_000, 5_000_000),
      loans: allRepaid,
    });
    const moneyBefore = n.money;

    processAutoRepayments(h, n);

    assert.strictEqual(
      n.money,
      moneyBefore,
      `case ${i}: money must not change when all loans are repaid`,
    );
    assert.strictEqual(
      h.state.lottery.pool,
      poolStart,
      `case ${i}: pool must not change when all loans are repaid`,
    );
  }

  // Case B: mixed active + repaid â†’ repaid loans do NOT appear in split
  const rand2 = mulberry32(0x31ED10AC | 0);
  for (let i = 0; i < 100; i++) {
    const h2 = makeHarness({}, 0);
    // One repaid loan, one active loan
    const repaid = repaidLoan('repaid-mix');
    const active = activeLoan(randInt(rand2, 10_000, 200_000), 0.2, 'active-mix');
    const n2 = makeNation({
      taxRevenue: 200_000,
      money: 1_000_000,
      loans: [repaid, active],
    });
    // Expected: entire budget (30,000) goes to the one active loan
    const budget = Math.floor(200_000 * 0.15); // 30,000
    const expectedPayment = Math.floor(budget * active.owed / active.owed); // = budget = 30,000
    const cappedPayment = Math.min(expectedPayment, active.owed);
    const expectedOwed = active.owed - cappedPayment;

    processAutoRepayments(h2, n2);

    const activeLoanResult = n2.loans.find((l) => l.id === 'active-mix');
    assert.strictEqual(
      activeLoanResult.owed,
      expectedOwed,
      `mixed case ${i}: active loan owed incorrect (got ${activeLoanResult.owed} want ${expectedOwed})`,
    );
    // Repaid loan owed stays 0
    const repaidResult = n2.loans.find((l) => l.id === 'repaid-mix');
    assert.strictEqual(
      repaidResult.owed,
      0,
      `mixed case ${i}: repaid loan owed must stay 0`,
    );
    assert.strictEqual(
      repaidResult.status,
      'repaid',
      `mixed case ${i}: repaid loan status must stay "repaid"`,
    );
  }
});
