'use strict';

/**
 * Tests for Task 1.1 (world-bank-fix spec): the multi-currency payment core.
 *
 * Helpers under test (implemented in Task 1.2 on the World class in
 * server/world.js):
 *   - World.prototype.balanceFor(n)          -> aurel-equivalent spendable value
 *   - World.prototype.affordabilityMulti(n, { money }) -> [] when affordable, [{reason}] when not
 *   - World.prototype.payMulti(n, { money }) -> Boolean, atomic
 *   - World.prototype.creditMulti(n, amount) -> credits primary currency at live rate
 *
 * Rate semantics (confirmed against server/world-trade.js currencyBuy/Sell
 * round-trip parity, the requirements glossary "aurel value per unit", and
 * design.md Algorithm 3): ONE foreign-currency point is worth its live rate in
 * aurel. A krona balance of 3 points at rate 200 is worth 600 aurel.
 * currencyBalances.aurel (when present) is money-equivalent 1:1, matching the
 * client contract in systems/Nation/economy-system.js getAllCurrencyBalances().
 *
 * Validates: Requirements 3.1, 3.2, 3.3
 */

const test = require('node:test');
const assert = require('node:assert');
const { World } = require('../server/world.js');

// ─── Fixtures ────────────────────────────────────────────────────────────────

const FOREIGN = ['velt', 'krona', 'drachma', 'sovereign', 'talon'];
const ALL_KEYS = ['aurel', ...FOREIGN];

function defaultRates() {
  return { aurel: 100, velt: 100, krona: 100, drachma: 100, sovereign: 100, talon: 100 };
}

/**
 * In-memory world harness. The *Multi helpers only depend on
 * this.state.worldBank.currencyRates (via getCurrencyRate), so a plain object
 * with the prototype's getCurrencyRate bound is a faithful stand-in for a
 * fully-constructed World instance (which requires the whole manager graph).
 */
function makeWorld(rateOverrides = {}) {
  const w = {
    state: {
      worldBank: { currencyRates: Object.assign(defaultRates(), rateOverrides) },
      lottery: { pool: 0 },
      day: 0,
    },
  };
  w.getCurrencyRate = World.prototype.getCurrencyRate.bind(w);
  return w;
}

function makeNation({ money = 0, balances = null, currency = 'aurel' } = {}) {
  const n = { id: 'test-nation', money, currency };
  if (balances) n.currencyBalances = balances;
  return n;
}

/** Oracle: total aurel-equivalent value of a nation at the given rates. */
function oracleValue(n, rates) {
  let v = n.money || 0;
  for (const [c, b] of Object.entries(n.currencyBalances || {})) {
    if (c === 'aurel') {
      v += b; // aurel balance is money-equivalent 1:1
    } else {
      const rate = rates[c] !== undefined ? rates[c] : 100;
      v += b * rate;
    }
  }
  return v;
}

/** Normalized snapshot of the mutable payment state. */
function snap(n) {
  const parts = [String(n.money)];
  for (const c of ALL_KEYS) parts.push(String((n.currencyBalances || {})[c] || 0));
  return parts.join('|');
}

// ─── Invokers (fail cleanly when Task 1.2 has not landed yet) ─────────────────

function requireHelper(name) {
  const fn = World.prototype[name];
  assert.equal(
    typeof fn,
    'function',
    `World.prototype.${name} is not implemented yet (Task 1.2)`,
  );
  return fn;
}

function balanceFor(w, n) {
  return requireHelper('balanceFor').call(w, n);
}

function affordabilityMulti(w, n, cost) {
  const res = requireHelper('affordabilityMulti').call(w, n, { money: cost });
  // Contract: [] (or true) means affordable; [{reason}] (or false) means not.
  if (Array.isArray(res)) return res.length === 0;
  return res === true;
}

function payMulti(w, n, cost) {
  return requireHelper('payMulti').call(w, n, { money: cost });
}

function creditMulti(w, n, amount) {
  return requireHelper('creditMulti').call(w, n, amount);
}

// ─── Deterministic PRNG (repo convention, see advantage-streaks.test.js) ──────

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

function shuffle(rand, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Generated nation + rate fixture: money 0..500k, 1-3 foreign balances 0..200, rates 25..400. */
function genCase(rand, caseIndex) {
  const rates = defaultRates();
  const chosen = shuffle(rand, FOREIGN).slice(0, randInt(rand, 1, 3));
  const balances = {};
  for (const c of chosen) {
    rates[c] = randInt(rand, 25, 400);
    const b = randInt(rand, 0, 200);
    if (b > 0) balances[c] = b;
  }
  const n = makeNation({
    money: randInt(rand, 0, 500000),
    balances,
    currency: 'aurel',
  });
  n.id = 'gen-' + caseIndex;
  const w = makeWorld(
    Object.fromEntries(chosen.map((c) => [c, rates[c]])),
  );
  return { n, w, rates };
}

// ─── Unit tests: balanceFor (Validates: Requirements 3.1) ──────────────────────

test('unit: balanceFor with money only equals money (Validates: Requirements 3.1)', () => {
  const w = makeWorld();
  const n = makeNation({ money: 12345 });
  assert.strictEqual(balanceFor(w, n), 12345);
});

test('unit: balanceFor converts foreign points at live rate (1 point = rate aurel) (Validates: Requirements 3.1)', () => {
  const w = makeWorld({ krona: 200, velt: 50 });
  const n = makeNation({
    money: 1000,
    balances: { krona: 3, velt: 5 },
  });
  // 1000 + 3*200 (krona) + 5*50 (velt) = 1000 + 600 + 250 = 1850
  assert.strictEqual(balanceFor(w, n), 1850);
});

test('unit: balanceFor counts currencyBalances.aurel 1:1 with money (client contract) (Validates: Requirements 3.1)', () => {
  const w = makeWorld();
  const n = makeNation({ money: 100, balances: { aurel: 50 } });
  assert.strictEqual(balanceFor(w, n), 150);
});

test('unit: balanceFor is 0 for an empty nation (Validates: Requirements 3.1)', () => {
  const w = makeWorld();
  const n = makeNation({ money: 0, balances: {} });
  assert.strictEqual(balanceFor(w, n), 0);
});

// ─── Unit tests: affordabilityMulti (Validates: Requirements 3.2) ──────────────

test('unit: affordabilityMulti accepts cost equal to total value and rejects one more (Validates: Requirements 3.2)', () => {
  const w = makeWorld({ krona: 200 });
  const n = makeNation({ money: 300, balances: { krona: 1 } }); // value 500
  assert.strictEqual(affordabilityMulti(w, n, 500), true);
  assert.strictEqual(affordabilityMulti(w, n, 501), false);
});

test('unit: affordabilityMulti accepts a krona-only nation with zero money (Validates: Requirements 3.2)', () => {
  const w = makeWorld({ krona: 200 });
  const n = makeNation({ money: 0, balances: { krona: 3 } }); // value 600
  assert.strictEqual(affordabilityMulti(w, n, 600), true);
  assert.strictEqual(affordabilityMulti(w, n, 601), false);
});

// ─── Unit tests: payMulti (Validates: Requirements 3.2) ───────────────────────

test('unit: payMulti spends n.money before foreign balances (Validates: Requirements 3.2)', () => {
  const w = makeWorld({ krona: 200 });
  const n = makeNation({ money: 300, balances: { krona: 5 } });
  assert.strictEqual(payMulti(w, n, 500), true);
  assert.strictEqual(n.money, 0);
  // remaining 200 aurel -> ceil(200/200) = 1 krona point
  assert.strictEqual(n.currencyBalances.krona, 4);
});

test('unit: payMulti spends foreign balances in descending live-rate order (Validates: Requirements 3.2)', () => {
  const w = makeWorld({ krona: 200, velt: 50 });
  const n = makeNation({ money: 0, balances: { krona: 5, velt: 5 } });
  // cost 900: krona first (rate 200): ceil(900/200) = 5 points = 1000 >= 900.
  assert.strictEqual(payMulti(w, n, 900), true);
  assert.strictEqual(n.currencyBalances.krona, 0);
  assert.strictEqual(n.currencyBalances.velt, 5, 'low-rate velt must not be touched while krona covers');
});

test('unit: payMulti returns false and mutates nothing when unaffordable (Validates: Requirements 3.2)', () => {
  const w = makeWorld({ krona: 200 });
  const n = makeNation({ money: 100, balances: { krona: 1 } }); // value 300
  const before = snap(n);
  assert.strictEqual(payMulti(w, n, 301), false);
  assert.strictEqual(snap(n), before);
});

test('unit: payMulti drains exactly to zero at the affordability boundary (Validates: Requirements 3.2)', () => {
  const w = makeWorld({ krona: 200 });
  const n = makeNation({ money: 100, balances: { krona: 1 } }); // value 300
  assert.strictEqual(payMulti(w, n, 300), true);
  assert.strictEqual(n.money, 0);
  assert.strictEqual(n.currencyBalances.krona, 0);
});

// ─── Unit tests: creditMulti (Validates: Requirements 3.3) ────────────────────

test('unit: creditMulti adds to n.money when nation has no currencyBalances (Validates: Requirements 3.3)', () => {
  const w = makeWorld();
  const n = makeNation({ money: 1000, currency: 'aurel' });
  creditMulti(w, n, 500);
  assert.strictEqual(n.money, 1500);
});

test('unit: creditMulti converts aurel to the primary currency at the live rate, floored (Validates: Requirements 3.3)', () => {
  const w = makeWorld({ krona: 200 });
  const n = makeNation({ money: 0, balances: { krona: 0 }, currency: 'krona' });
  // 1000 aurel / 200 = 5 krona points exactly
  creditMulti(w, n, 1000);
  assert.strictEqual(n.currencyBalances.krona, 5);
  // 500 aurel / 200 = 2.5 -> floored to 2
  creditMulti(w, n, 500);
  assert.strictEqual(n.currencyBalances.krona, 7);
});

test('unit: creditMulti credits aurel balance 1:1 for an aurel-primary nation with currencyBalances (Validates: Requirements 3.3)', () => {
  const w = makeWorld();
  const n = makeNation({ money: 100, balances: { aurel: 10 }, currency: 'aurel' });
  creditMulti(w, n, 50);
  assert.strictEqual(n.currencyBalances.aurel, 60);
  assert.strictEqual(n.money, 100, 'money must not be touched when aurel balance exists');
});

// ─── Property tests ───────────────────────────────────────────────────────────

test('property 1: payment core value conservation (Validates: Requirements 3.1, 3.2)', () => {
  const rand = mulberry32(0xCA11 | 0); // deterministic seed
  let paidCases = 0;

  for (let i = 0; i < 250; i++) {
    const { n, w, rates } = genCase(rand, i);
    const value = oracleValue(n, rates);
    // Bias the generator: exact-value, exact-value+1, and random costs.
    let cost;
    const roll = rand();
    if (roll < 0.15) cost = value;
    else if (roll < 0.3) cost = value + 1;
    else cost = randInt(rand, 0, value + 1000);

    const afford = cost <= value;
    assert.strictEqual(
      affordabilityMulti(w, n, cost),
      afford,
      `case ${i}: affordabilityMulti must equal (cost <= balanceFor) [cost=${cost} value=${value}]`,
    );
    assert.strictEqual(
      balanceFor(w, n),
      value,
      `case ${i}: balanceFor must equal money + sum(balance*rate) [got=${balanceFor(w, n)} want=${value}]`,
    );

    const res = payMulti(w, n, cost);
    assert.strictEqual(res, afford, `case ${i}: payMulti result must equal affordability [cost=${cost} value=${value}]`);

    if (res) {
      paidCases++;
      const post = oracleValue(n, rates);
      const decrease = value - post;
      // Whole-point conversion with ceil may overpay by less than the last
      // currency's rate (max 400); never underpay, never over-drain.
      assert.ok(
        cost <= decrease && decrease - cost < 400,
        `case ${i}: value decrease must be in [cost, cost+400) [cost=${cost} decrease=${decrease}]`,
      );
      assert.ok(decrease <= value, `case ${i}: decrease must not exceed pre-payment balance`);
      assert.ok(n.money >= 0, `case ${i}: money must stay non-negative`);
      for (const [c, b] of Object.entries(n.currencyBalances || {})) {
        assert.ok(b >= 0, `case ${i}: balance of ${c} must stay non-negative (got ${b})`);
      }
      assert.strictEqual(balanceFor(w, n), post, `case ${i}: post-payment balanceFor must match oracle`);
    }
  }

  assert.ok(paidCases > 100, 'generator must produce at least 100 payable cases');
});

test('property 2: payMulti atomicity on failure (Validates: Requirements 3.2)', () => {
  const rand = mulberry32(0xA70 | 0);

  for (let i = 0; i < 250; i++) {
    const { n, w, rates } = genCase(rand, i);
    const value = oracleValue(n, rates);
    const cost = value + 1 + randInt(rand, 0, 500); // strictly unaffordable

    const before = snap(n);
    const res = payMulti(w, n, cost);
    assert.strictEqual(res, false, `case ${i}: unaffordable cost must return false [cost=${cost} value=${value}]`);
    assert.strictEqual(snap(n), before, `case ${i}: nation state must be unchanged after failed payment`);
    assert.strictEqual(
      balanceFor(w, n),
      value,
      `case ${i}: balanceFor must be unchanged after failed payment`,
    );
  }
});
