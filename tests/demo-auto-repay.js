'use strict';

/**
 * Demo for Task 5.4 (world-bank-fix spec): auto per-turn loan repayment.
 *
 * Scenario: a nation with a $250k loan (owed $300k at 20% rate) runs 20 turns.
 *   - taxRevenue = 50,000  → budget = floor(50,000 × 0.15) = 7,500 / turn
 *   - Interest per turn   = floor(7,500 × 0.2) = 1,500 / turn
 *   - Total turns to close = 300,000 / 7,500 = 40 turns (still active at turn 20)
 *   - Expected owed after 20 turns = 300,000 − 20 × 7,500 = 150,000
 *   - Expected pool after 20 turns = 20 × 1,500 = 30,000
 *   - Expected money after 20 turns = 2,000,000 − 20 × 7,500 = 1,850,000
 *
 * Run: node tests/demo-auto-repay.js
 */

const { World } = require('../server/world.js');

// ─── Minimal harness ─────────────────────────────────────────────────────────

function makeWorld() {
  const w = {
    state: {
      worldBank: {
        currencyRates: {
          aurel: 100,
          velt: 100,
          krona: 100,
          drachma: 100,
          sovereign: 100,
          talon: 100,
        },
      },
      lottery: { pool: 0 },
      day: 0,
    },
  };
  w.getCurrencyRate = World.prototype.getCurrencyRate.bind(w);
  w.balanceFor = World.prototype.balanceFor.bind(w);
  w.affordabilityMulti = World.prototype.affordabilityMulti.bind(w);
  w.payMulti = World.prototype.payMulti.bind(w);
  w.creditMulti = World.prototype.creditMulti.bind(w);
  w.processAutoRepayments = World.prototype.processAutoRepayments.bind(w);
  return w;
}

// ─── Set up nation ────────────────────────────────────────────────────────────

const world = makeWorld();

const nation = {
  id: 'demo-loan-nation',
  taxRevenue: 50_000,
  money: 2_000_000,
  currency: 'aurel',
  currencyBalances: {},
  loans: [
    { id: 'L1', principal: 250_000, owed: 300_000, rate: 0.2, status: 'active' },
  ],
};

const TURNS = 20;
const BUDGET_PER_TURN = Math.floor(50_000 * 0.15);           // 7,500
const INTEREST_PER_TURN = Math.floor(BUDGET_PER_TURN * 0.2); // 1,500

// ─── Run 20 turns ─────────────────────────────────────────────────────────────

const records = [];

for (let t = 1; t <= TURNS; t++) {
  const owedBefore = nation.loans[0].owed;
  world.processAutoRepayments(nation);
  records.push({
    turn: t,
    owed: nation.loans[0].owed,
    money: nation.money,
    pool: world.state.lottery.pool,
  });
}

// ─── Print table ─────────────────────────────────────────────────────────────

console.log('');
console.log('=== Auto-Repayment Demo — 20 turns, $300k loan at 20% rate ===');
console.log('');
console.log('Turn | Loan Owed   | Nation Money  | Pool Balance');
console.log('-----|-------------|---------------|-------------');
for (const r of records) {
  const owed  = String(r.owed).padStart(11);
  const money = String(r.money).padStart(13);
  const pool  = String(r.pool).padStart(13);
  console.log(`  ${String(r.turn).padStart(2)} | ${owed} | ${money} | ${pool}`);
}
console.log('');

// ─── Assertions ──────────────────────────────────────────────────────────────

let pass = true;

function assert(condition, label) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    pass = false;
  } else {
    console.log(`PASS: ${label}`);
  }
}

// 1. Loan owed decreases every turn until 0
let owedMonotone = true;
let prevOwed = 300_000;
for (const r of records) {
  if (r.owed > prevOwed) { owedMonotone = false; break; }
  prevOwed = r.owed;
}
assert(owedMonotone, 'Loan owed decreases (or stays 0) every turn');

// 2. Pool grows by exactly floor(7500 × 0.2) = 1,500 per active-loan turn
//    All 20 turns the loan is still active, so pool growth should be 1,500/turn.
let poolGrowthOk = true;
let prevPool = 0;
for (const r of records) {
  const delta = r.pool - prevPool;
  if (delta !== INTEREST_PER_TURN) { poolGrowthOk = false; break; }
  prevPool = r.pool;
}
assert(poolGrowthOk,
  `Pool grows by exactly ${INTEREST_PER_TURN} each turn while loan is active`);

// 3. Loan is still active at turn 20 (needs 40 turns to close)
const loan = nation.loans[0];
assert(loan.status === 'active',
  `Loan is still "active" at turn 20 (not yet repaid — needs 40 turns total)`);

// 4. Pool === 20 × 1,500 = 30,000 after 20 turns
const expectedPool = TURNS * INTEREST_PER_TURN; // 30,000
assert(world.state.lottery.pool === expectedPool,
  `Pool === ${expectedPool} after ${TURNS} turns (got ${world.state.lottery.pool})`);

// 5. Nation money decreased by exactly 20 × 7,500 = 150,000
const expectedMoney = 2_000_000 - TURNS * BUDGET_PER_TURN; // 1,850,000
assert(nation.money === expectedMoney,
  `nation.money === ${expectedMoney} after ${TURNS} turns (got ${nation.money})`);

// 6. Loan owed after 20 turns === 300,000 − 20 × 7,500 = 150,000
const expectedOwed = 300_000 - TURNS * BUDGET_PER_TURN; // 150,000
assert(loan.owed === expectedOwed,
  `Loan owed === ${expectedOwed} after ${TURNS} turns (got ${loan.owed})`);

console.log('');
console.log(pass ? 'DEMO PASSED' : 'DEMO FAILED');
process.exitCode = pass ? 0 : 1;
