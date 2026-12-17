'use strict';

/**
 * Demo for Task 9.3 (world-bank-fix spec): multi-currency money actions.
 *
 * Scenario A — Krona-only lottery purchase:
 *   Nation: money=0, currencyBalances={krona:600}, krona rate=200.
 *   Value = 600×200 = 120,000 ≥ TICKET_COST (100,000).
 *   Assert: purchase succeeds, krona balance decreases by ceil(100,000/200)=500,
 *           lottery.pool increases by 100,000.
 *
 * Scenario B — Krona-only loan:
 *   Nation: money=0, currencyBalances={krona:0}, taxRevenue=0, loans=[].
 *   Take a $250,000 loan.
 *   Assert: loan succeeds, loan added to nation.loans,
 *           proceeds land in currencyBalances.krona (not n.money),
 *           krona balance = floor(250,000/200) = 1,250.
 *
 * Scenario C — Empty nation rejection:
 *   Nation: money=0, no currencyBalances.
 *   Attempt lottery purchase → rejected.
 *   Attempt loan of $500,000 with taxRevenue=0 → rejected (exceeds $250k limit).
 *   Attempt loan of $250,000 → succeeds (uses the floor).
 *
 * Run: node tests/demo-multicurrency.js  (exit 0 = PASS, 1 = FAIL)
 */

const { World }          = require('../server/world.js');
const { TradeManager }   = require('../server/world-trade.js');
const { LotteryManager } = require('../server/world-lottery.js');

// ─── Constants (must stay in sync with world-multicurrency-actions.test.js) ──

const TICKET_COST       = 100_000;
const MAX_TICKETS       = 25;
const TICKET_PICK_COUNT = 6;

const PET_ICONS = [
  '🐶','🐱','🐭','🐹','🐰','🐻','🐼','🐨','🐯','🦁',
  '🐮','🐷','🐸','🐵','🐔','🐧','🐦','🦆','🦅','🦉',
  '🦇','🐺','🐗','🐴','🦄','🐝','🐛','🦋','🐌','🐞',
];
const PET_ICONS_UNIQUE = [...new Set(PET_ICONS)];

// ─── Harness factory (follows world-multicurrency-actions.test.js pattern) ───

function defaultRates() {
  return { aurel: 100, velt: 100, krona: 200, drachma: 100, sovereign: 100, talon: 100 };
}

function makeWorld({ rateOverrides = {} } = {}) {
  const world = {
    state: {
      worldBank: {
        currencyRates: Object.assign(defaultRates(), rateOverrides),
        inventory: {
          food: 999_999, water: 999_999, key1: 999_999, chest1: 999_999,
        },
      },
      lottery: {
        pool: 10_000_000,
        tickets: {},
        nextTicketId: 1,
        drawings: [],
        currentDrawing: null,
        lastDrawing: null,
        seeded10M: true,
        unclaimed: {},
      },
      globalResources: {},
      day: 0,
    },

    PET_ICONS_UNIQUE,
    TICKET_COST,
    MAX_TICKETS_PER_NATION: MAX_TICKETS,
    TICKET_PICK_COUNT,
    CLAIM_WINDOW_MS: 14 * 24 * 60 * 60 * 1000,

    check(condition, message) {
      if (!condition) throw new Error(message);
    },
    refresh() {},

    catalog() {
      return { resources: ['food', 'water'] };
    },

    resourceSystem: {
      getWorldBankPrice(_key, _stage, _globals, _nation, _wb) {
        return { buyPrice: 500, sellPrice: 400, preTaxPrice: 454, taxRate: 0.1 };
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

  // Real multi-currency helpers from World.prototype.
  world.getCurrencyRate     = World.prototype.getCurrencyRate.bind(world);
  world.balanceFor          = World.prototype.balanceFor.bind(world);
  world.affordabilityMulti  = World.prototype.affordabilityMulti.bind(world);
  world.payMulti            = World.prototype.payMulti.bind(world);
  world.creditMulti         = World.prototype.creditMulti.bind(world);
  world.loanLimitFor        = World.prototype.loanLimitFor.bind(world);
  world._getLotteryState    = function () { return this.state.lottery; };

  return world;
}

/** Open an active drawing so lotteryPurchase passes its guard. */
function openDrawing(world) {
  world.state.lottery.currentDrawing = {
    weekStart: Date.now(),
    drawTime: Date.now() + 3_600_000,
    status: 'open',
    ticketsSold: 0,
  };
}

// ─── Assertion helpers ────────────────────────────────────────────────────────

let failed = 0;
function assert(label, ok, detail) {
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`  ${tag}  ${label}${detail !== undefined ? '  → ' + detail : ''}`);
  if (!ok) failed++;
}

function snap(n) {
  const bal = Object.entries(n.currencyBalances || {})
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
  const loans = (n.loans || []).map((l) =>
    `{owed=${l.owed} status=${l.status}}`
  ).join(', ') || 'none';
  return `money=${n.money}  balances{${bal || 'none'}}  loans=[${loans}]`;
}

// ═════════════════════════════════════════════════════════════════════════════
// SCENARIO A — Krona-only lottery purchase
// ═════════════════════════════════════════════════════════════════════════════

console.log('═══════════════════════════════════════════════════════════════════');
console.log(' SCENARIO A — Krona-only nation buys a lottery ticket');
console.log('═══════════════════════════════════════════════════════════════════\n');

const worldA  = makeWorld();              // krona rate = 200
openDrawing(worldA);

const lotteryMgrA = new LotteryManager(worldA);

const nationA = {
  id: 'krona-nation-a',
  name: 'Kronaland',
  money: 0,
  currency: 'aurel',
  currencyBalances: { krona: 600 },     // 600×200 = 120,000 aurel ≥ TICKET_COST
  currencyInvestments: {},
  loans: [],
  taxRevenue: 10_000,
  resources: {},
};

const kronaRateA   = worldA.state.worldBank.currencyRates.krona; // 200
const valueBefore  = worldA.balanceFor(nationA);                 // 600×200 = 120,000
const poolBefore   = worldA.state.lottery.pool;

console.log(`krona rate: ${kronaRateA}`);
console.log(`TICKET_COST: ${TICKET_COST.toLocaleString()}`);
console.log(`aurel-equivalent value before: ${valueBefore.toLocaleString()}`);
console.log(`lottery.pool before: ${poolBefore.toLocaleString()}`);
console.log(`before: ${snap(nationA)}\n`);

const rA = { nation: nationA };
let resultA;
let errorA = null;
try {
  resultA = lotteryMgrA.lotteryPurchase(rA, 1, null);
} catch (e) {
  errorA = e;
}

const kronaAfterA  = nationA.currencyBalances.krona;
const poolAfterA   = worldA.state.lottery.pool;
const kronaSpent   = 600 - kronaAfterA;
// ceil(100,000 / 200) = 500
const expectedKronaSpent = Math.ceil(TICKET_COST / kronaRateA); // 500

console.log(`after:  ${snap(nationA)}`);
console.log(`lottery.pool after: ${poolAfterA.toLocaleString()}\n`);

assert('purchase returns {ok:true} (no throw)',
  errorA === null && resultA && resultA.ok === true,
  errorA ? `threw: ${errorA.message}` : `ok=${resultA && resultA.ok}`);

assert(`krona balance decreased (expected spend: ceil(${TICKET_COST}/${kronaRateA})=${expectedKronaSpent} krona)`,
  kronaAfterA < 600,
  `krona was 600, now ${kronaAfterA}, spent ${kronaSpent}`);

assert(`krona spent = ${expectedKronaSpent} (ceil(${TICKET_COST}/${kronaRateA}))`,
  kronaSpent === expectedKronaSpent,
  `spent ${kronaSpent}, expected ${expectedKronaSpent}`);

assert(`lottery.pool increased by ${TICKET_COST.toLocaleString()} (now ${(poolBefore + TICKET_COST).toLocaleString()})`,
  poolAfterA === poolBefore + TICKET_COST,
  `pool was ${poolBefore.toLocaleString()}, now ${poolAfterA.toLocaleString()}, delta=${poolAfterA - poolBefore}`);

// ═════════════════════════════════════════════════════════════════════════════
// SCENARIO B — Krona-only loan
// ═════════════════════════════════════════════════════════════════════════════

console.log('\n═══════════════════════════════════════════════════════════════════');
console.log(' SCENARIO B — Krona-only nation takes a $250,000 loan');
console.log('═══════════════════════════════════════════════════════════════════\n');

const worldB    = makeWorld();            // krona rate = 200
const tradeMgrB = new TradeManager(worldB);

const nationB = {
  id: 'krona-nation-b',
  name: 'Borrowland',
  money: 0,
  currency: 'krona',                      // primary currency is krona
  currencyBalances: { krona: 0 },
  currencyInvestments: {},
  loans: [],
  taxRevenue: 0,                           // new nation → limit = $250k floor
  resources: {},
};

const kronaRateB    = worldB.state.worldBank.currencyRates.krona; // 200
const loanAmount    = 250_000;
const expectedKronaCredit = Math.floor(loanAmount / kronaRateB);  // floor(250000/200) = 1250

console.log(`krona rate: ${kronaRateB}`);
console.log(`taxRevenue: ${nationB.taxRevenue}`);
console.log(`loanLimitFor: ${worldB.loanLimitFor(nationB).toLocaleString()}`);
console.log(`requested loan: ${loanAmount.toLocaleString()}`);
console.log(`expected krona credit: floor(${loanAmount}/${kronaRateB}) = ${expectedKronaCredit}`);
console.log(`before: ${snap(nationB)}\n`);

const rB = { nation: nationB };
let errorB = null;
try {
  tradeMgrB.worldBankAction(rB, 'worldBankLoan', { amount: loanAmount });
} catch (e) {
  errorB = e;
}

const kronaAfterB = (nationB.currencyBalances || {}).krona || 0;
console.log(`after:  ${snap(nationB)}\n`);

assert('loan does not throw',
  errorB === null,
  errorB ? `threw: ${errorB.message}` : 'ok');

assert('loan added to nation.loans',
  Array.isArray(nationB.loans) && nationB.loans.length === 1,
  `loans.length = ${nationB.loans.length}`);

const loanB = nationB.loans[0];
if (loanB) {
  assert('loan.principal = 250,000',
    loanB.principal === 250_000,
    `principal = ${loanB.principal}`);
  assert('loan.owed = 300,000 (250,000 × 1.2)',
    loanB.owed === 300_000,
    `owed = ${loanB.owed}`);
  assert('loan.status = "active"',
    loanB.status === 'active',
    `status = "${loanB.status}"`);
}

assert('n.money stays 0 (proceeds go to currencyBalances.krona, not n.money)',
  nationB.money === 0,
  `n.money = ${nationB.money}`);

assert(`proceeds land in currencyBalances.krona = ${expectedKronaCredit}`,
  kronaAfterB === expectedKronaCredit,
  `currencyBalances.krona = ${kronaAfterB}, expected ${expectedKronaCredit}`);

// ═════════════════════════════════════════════════════════════════════════════
// SCENARIO C — Empty nation rejection
// ═════════════════════════════════════════════════════════════════════════════

console.log('\n═══════════════════════════════════════════════════════════════════');
console.log(' SCENARIO C — Empty nation rejection');
console.log('═══════════════════════════════════════════════════════════════════\n');

const worldC    = makeWorld();
openDrawing(worldC);
const lotteryMgrC = new LotteryManager(worldC);
const tradeMgrC   = new TradeManager(worldC);

const emptyNation = {
  id: 'empty-nation-c',
  name: 'Emptonia',
  money: 0,
  currency: 'aurel',
  currencyBalances: {},                   // no balances at all
  currencyInvestments: {},
  loans: [],
  taxRevenue: 0,
  resources: {},
};

console.log(`before: ${snap(emptyNation)}`);
console.log(`loanLimitFor (taxRevenue=0, no loans): ${worldC.loanLimitFor(emptyNation).toLocaleString()}\n`);

const rC = { nation: emptyNation };

// C1: lottery purchase → must throw or return error
let lotteryErrorC = null;
try {
  const res = lotteryMgrC.lotteryPurchase(rC, 1, null);
  // If it returns instead of throwing, check for ok:false
  if (res && res.ok === false) lotteryErrorC = new Error(res.reason || 'returned ok:false');
} catch (e) {
  lotteryErrorC = e;
}
console.log(`lottery purchase result: ${lotteryErrorC ? `threw "${lotteryErrorC.message}"` : 'succeeded (unexpected!)'}`);
assert('empty nation lottery purchase rejected (throws or returns error)',
  lotteryErrorC !== null,
  lotteryErrorC ? lotteryErrorC.message : 'DID NOT THROW');

// C2: loan of $500,000 with taxRevenue=0 → limit is 250,000, so this must be rejected
const bigLoanAmount   = 500_000;
const loansBeforeC2   = emptyNation.loans.length;
let loanBigErrorC     = null;
try {
  tradeMgrC.worldBankAction(rC, 'worldBankLoan', { amount: bigLoanAmount });
} catch (e) {
  loanBigErrorC = e;
}
console.log(`\n$500k loan result: ${loanBigErrorC ? `threw "${loanBigErrorC.message}"` : 'succeeded (unexpected!)'}`);
assert('$500,000 loan exceeds $250,000 limit → rejected',
  loanBigErrorC !== null,
  loanBigErrorC ? loanBigErrorC.message : 'DID NOT THROW');
assert('no loan added after rejected $500k attempt',
  emptyNation.loans.length === loansBeforeC2,
  `loans.length = ${emptyNation.loans.length}`);

// C3: loan of $250,000 → must succeed (uses the $250k floor)
const smallLoanAmount = 250_000;
let loanSmallErrorC   = null;
try {
  tradeMgrC.worldBankAction(rC, 'worldBankLoan', { amount: smallLoanAmount });
} catch (e) {
  loanSmallErrorC = e;
}
console.log(`\n$250k loan result: ${loanSmallErrorC ? `threw "${loanSmallErrorC.message}"` : 'succeeded'}`);
assert('$250,000 loan succeeds (matches the $250k floor)',
  loanSmallErrorC === null,
  loanSmallErrorC ? loanSmallErrorC.message : 'ok');

const loansAfterC3 = emptyNation.loans.filter((l) => l.status === 'active');
assert('loan added to empty nation after $250k loan',
  loansAfterC3.length === 1,
  `active loans = ${loansAfterC3.length}`);

// creditMulti on aurel-primary nations adds the raw amount to currencyBalances.aurel
// directly — no rate division, because aurel is the base currency (rate = 100 means
// 1 aurel unit = 100 aurel face value, so the conversion is amount / rate = 250000/100
// only for FOREIGN currencies; for 'aurel' itself the implementation does a direct add).
//
// Design (server/world.js creditMulti):
//   if (primary === 'aurel') { n.currencyBalances.aurel += amount; return; }
//   else                     { n.currencyBalances[primary] += floor(amount / rate); }
//
// So the expected credit in currencyBalances.aurel is simply the loan amount (250,000).
const expectedAurelCredit = smallLoanAmount; // 250,000

console.log(`\nempty nation after $250k loan: ${snap(emptyNation)}`);
const aurelCreditC = (emptyNation.currencyBalances || {}).aurel || 0;
assert(`proceeds land in currencyBalances.aurel = ${expectedAurelCredit.toLocaleString()} (direct credit; aurel is base currency)`,
  aurelCreditC === expectedAurelCredit,
  `currencyBalances.aurel = ${aurelCreditC}, expected ${expectedAurelCredit}`);

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n───────────────────────────────────────────────────────────────────');
if (failed) {
  console.error(`DEMO FAILED — ${failed} assertion(s) failed`);
  process.exitCode = 1;
} else {
  console.log('DEMO PASSED');
}
