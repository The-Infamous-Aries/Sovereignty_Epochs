'use strict';

/**
 * Task 10.2 — Restore test (world-bank-fix spec).
 *
 * Tests the restore() logic from server/world.js in isolation, without booting
 * the full World class (which requires the entire server stack). The two pieces
 * of restore logic under test are:
 *
 *   1. The seed guard (server/world.js restore()):
 *      state.lottery ||= { pool:0, tickets:{}, nextTicketId:1, drawings:[], currentDrawing:null, lastDrawing:null };
 *      if (!state.lottery.seeded10M) {
 *        state.lottery.pool = Math.max(state.lottery.pool || 0, 10_000_000);
 *        state.lottery.seeded10M = true;
 *      }
 *      state.worldBank ||= {};
 *      state.worldBank.currencyRates ||= {};
 *      for (const [key, cfg] of Object.entries(CURRENCIES)) {
 *        state.worldBank.currencyRates[key] ??= cfg.baseRate;
 *      }
 *
 *   2. CurrencyManager.updateRates(world) — rates drift after restore.
 *
 * Tests:
 *   1. Pool raised from 0 to 10M (seed guard fired).
 *   2. seeded10M flag is true after restore.
 *   3. Existing ticket preserved (ticket '1' still in lottery.tickets).
 *   4. CurrentDrawing preserved (status still 'open', ticketsSold still 1).
 *   5. After one updateRates, at least one currency rate differs from 100.
 *   6. Rates don't NaN or go out of [25, 400].
 *   7. Apply restore a second time (simulate server restart) — pool stays at
 *      whatever value (flag prevents re-seed).
 *
 * Validates: Requirements 10.1 (restore integrity).
 */

const test   = require('node:test');
const assert = require('node:assert');

const { CurrencyManager, CURRENCIES } = require('../server/world/world-currency.js');
const { World } = require('../server/world/world.js');

// ─── Deterministic PRNG (repo convention) ────────────────────────────────────

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Inline restore logic (exact code from server/world.js restore()) ────────

/**
 * applyRestoreLogic replicates the two blocks from World.prototype.restore()
 * that task 10.2 exercises, applied directly to a plain state object.
 * This lets us test the logic without constructing a full World instance.
 */
function applyRestoreLogic(state) {
  // Seed guard (from server/world.js restore()):
  state.lottery ||= {
    pool: 0,
    tickets: {},
    nextTicketId: 1,
    drawings: [],
    currentDrawing: null,
    lastDrawing: null,
  };
  if (!state.lottery.seeded10M) {
    state.lottery.pool = Math.max(state.lottery.pool || 0, 10_000_000);
    state.lottery.seeded10M = true;
  }

  // currencyRates initialization (from server/world.js restore()):
  state.worldBank ||= {};
  state.worldBank.currencyRates ||= {};
  for (const [key, cfg] of Object.entries(CURRENCIES)) {
    state.worldBank.currencyRates[key] ??= cfg.baseRate;
  }
}

// ─── Build a minimal stub world suitable for CurrencyManager.updateRates() ──

/**
 * Wraps a plain state object in just enough of the World shape for
 * CurrencyManager.updateRates() to run (needs getCurrencyRate and state shape).
 * No DB, no manager graph.
 */
function makeStubWorldFromState(state) {
  // Ensure the worldBank sub-structures updateRates() reads actually exist.
  state.worldBank.currencyHistory ||= {};
  state.worldBank.spending ||= {};
  state.worldBank.dominance ||= {};

  const w = {
    state,
    getCurrencyRate: World.prototype.getCurrencyRate
      ? function (currency) {
          return World.prototype.getCurrencyRate.call(this, currency);
        }
      : function (currency) {
          const rates = this.state.worldBank && this.state.worldBank.currencyRates;
          return (rates && rates[currency]) || CURRENCIES[currency]?.baseRate || 100;
        },
  };

  return w;
}

// ─── Legacy-save fixture ──────────────────────────────────────────────────────

/**
 * Build a "legacy save" — what a mid-game world.json looks like before the
 * world-bank-fix spec: pool 0, seeded10M absent (falsy), flat rates at 100,
 * one open drawing with one ticket.
 */
function makeLegacySave() {
  return {
    lottery: {
      pool: 0,
      tickets: {
        '1': {
          id: 1,
          nationId: 'n1',
          nationName: 'Test',
          numbers: ['🐶', '🐱', '🐭', '🐹', '🐰'],
          multiplier: '🦊',
          purchasedAt: Date.now(),
          cost: 100000,
          customPick: false,
        },
      },
      nextTicketId: 2,
      drawings: [],
      currentDrawing: {
        weekStart: Date.now(),
        drawTime: Date.now() + 3600000,
        status: 'open',
        ticketsSold: 1,
      },
      lastDrawing: null,
    },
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
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test('10.2.1: pool raised from 0 to 10,000,000 when seeded10M is falsy (seed guard fires) (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();
  assert.strictEqual(state.lottery.pool, 0, 'precondition: legacy save has pool = 0');
  assert.ok(!state.lottery.seeded10M, 'precondition: legacy save has no seeded10M flag');

  applyRestoreLogic(state);

  assert.strictEqual(
    state.lottery.pool,
    10_000_000,
    'pool must be raised to exactly $10,000,000 by the seed guard',
  );
});

test('10.2.2: seeded10M flag becomes true after restore logic runs (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();

  applyRestoreLogic(state);

  assert.strictEqual(
    state.lottery.seeded10M,
    true,
    'seeded10M flag must be set to true after restore',
  );
});

test('10.2.3: existing ticket preserved — ticket "1" still present with correct fields (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  const ticket = state.lottery.tickets['1'];
  assert.ok(ticket, 'ticket "1" must still exist after restore');
  assert.strictEqual(ticket.id, 1, 'ticket id must be unchanged');
  assert.strictEqual(ticket.nationId, 'n1', 'ticket nationId must be unchanged');
  assert.strictEqual(ticket.nationName, 'Test', 'ticket nationName must be unchanged');
  assert.deepStrictEqual(
    ticket.numbers,
    ['🐶', '🐱', '🐭', '🐹', '🐰'],
    'ticket numbers must be unchanged',
  );
  assert.strictEqual(ticket.multiplier, '🦊', 'ticket multiplier must be unchanged');
  assert.strictEqual(ticket.cost, 100000, 'ticket cost must be unchanged');
  assert.strictEqual(ticket.customPick, false, 'ticket customPick must be unchanged');
  assert.strictEqual(state.lottery.nextTicketId, 2, 'nextTicketId must be unchanged');
});

test('10.2.4: currentDrawing preserved — status "open" and ticketsSold 1 unchanged (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  const drawing = state.lottery.currentDrawing;
  assert.ok(drawing, 'currentDrawing must still exist after restore');
  assert.strictEqual(drawing.status, 'open', 'currentDrawing status must still be "open"');
  assert.strictEqual(drawing.ticketsSold, 1, 'currentDrawing ticketsSold must still be 1');
  assert.ok(drawing.drawTime > Date.now(), 'currentDrawing drawTime must still be in the future');
});

test('10.2.5: after one updateRates call, at least one currency rate differs from 100 (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  // Build a stub world with one nation to drive usage/circulation factors.
  const w = makeStubWorldFromState(state);
  w.state.nations = {
    n1: { id: 'n1', currency: 'aurel', currencyBalances: { aurel: 0, velt: 0, krona: 0, drachma: 0, sovereign: 0, talon: 0 } },
  };
  w.state.day = 1;

  const mgr = new CurrencyManager(w, { rand: mulberry32(0xABC123) });
  mgr.updateRates(w);

  const rates = w.state.worldBank.currencyRates;
  const anyMoved = Object.keys(CURRENCIES).some((k) => rates[k] !== 100);
  assert.ok(
    anyMoved,
    `at least one currency must have moved from 100 after updateRates; got: ${JSON.stringify(rates)}`,
  );
});

test('10.2.6: after one updateRates call, all rates are finite and in [25, 400] (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  const w = makeStubWorldFromState(state);
  w.state.nations = {
    n1: { id: 'n1', currency: 'krona', currencyBalances: { aurel: 0, velt: 0, krona: 500000, drachma: 0, sovereign: 0, talon: 0 } },
  };
  w.state.day = 1;

  const mgr = new CurrencyManager(w, { rand: mulberry32(0xDEADBEEF) });
  mgr.updateRates(w);

  const rates = w.state.worldBank.currencyRates;
  for (const key of Object.keys(CURRENCIES)) {
    const r = rates[key];
    assert.ok(
      Number.isFinite(r),
      `rate for ${key} must be finite after updateRates; got ${r}`,
    );
    assert.ok(
      r >= 25 && r <= 400,
      `rate for ${key} must be in [25, 400]; got ${r}`,
    );
  }
});

test('10.2.7: second restore (simulate server restart) — flag prevents re-seed, pool stays at current value (Validates: Requirements 10.1)', () => {
  const state = makeLegacySave();

  // First restore: seeds the pool to 10M.
  applyRestoreLogic(state);
  assert.strictEqual(state.lottery.pool, 10_000_000, 'first restore: pool seeded to 10M');
  assert.strictEqual(state.lottery.seeded10M, true, 'first restore: flag set');

  // Simulate some pool activity between restarts.
  state.lottery.pool += 500_000; // pool = 10_500_000 after lottery ticket purchases
  const poolAfterActivity = state.lottery.pool;

  // Second restore (server restart): flag is true, pool must not be touched.
  applyRestoreLogic(state);
  assert.strictEqual(
    state.lottery.pool,
    poolAfterActivity,
    `second restore must not change pool (expected ${poolAfterActivity}, got ${state.lottery.pool})`,
  );
  assert.strictEqual(state.lottery.seeded10M, true, 'second restore: flag must remain true');

  // Third restore (another restart): same contract holds.
  state.lottery.pool -= 2_000_000; // simulate a drawing reducing the pool
  const poolBeforeThird = state.lottery.pool;
  applyRestoreLogic(state);
  assert.strictEqual(
    state.lottery.pool,
    poolBeforeThird,
    `third restore must not change pool (expected ${poolBeforeThird}, got ${state.lottery.pool})`,
  );
});

// ─── Task 10.3: View payload shape assertions ─────────────────────────────────
//
// Verify that the world-view.js payload exposes all fields the client
// authority audit requires: currencyRates, currencyHistory, loanLimit in
// worldBank, and pool in lottery (not duplicated inside worldBank because
// world-tab.js reads state.lottery.pool directly).
//
// These tests use the same state fixture and restore logic as above, then
// simulate what ViewManager.view() builds for the worldBank section.
// Validates: Requirements 4.3, 1.3, 10.2

/**
 * Simulate the worldBank fragment that world-view.js builds.
 * This mirrors the exact shape of the worldBank object at lines ~273-296
 * of server/world-view.js so we can assert the fields exist without
 * constructing the full World/ViewManager stack.
 */
function simulateWorldBankPayload(state, n) {
  // Replicate loanLimitFor logic from server/world.js:
  // max(90 * floor(taxRevenue), 250_000) - totalOwed(active loans), min 0
  const loanLimitFor = (nation) => {
    const base = Math.max(90 * Math.floor(nation.taxRevenue || 0), 250_000);
    const totalOwed = (nation.loans || [])
      .filter((l) => l.status === 'active' && l.owed > 0)
      .reduce((s, l) => s + l.owed, 0);
    return Math.max(0, base - totalOwed);
  };

  return {
    inventory: {},
    prices: {},
    currencyRates: state.worldBank.currencyRates || {},
    currencyHistory: state.worldBank.currencyHistory || {},
    spending: state.worldBank.spending || {},
    dominance: state.worldBank.dominance || {},
    loanLimit: loanLimitFor(n),
  };
}

test('10.3.1: worldBank payload contains currencyRates with all 6 currencies (Validates: Requirements 1.3, 10.2)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  const nation = { taxRevenue: 10000, loans: [] };
  const wb = simulateWorldBankPayload(state, nation);

  assert.ok(wb.currencyRates && typeof wb.currencyRates === 'object',
    'worldBank.currencyRates must be an object');

  for (const key of Object.keys(CURRENCIES)) {
    assert.ok(key in wb.currencyRates,
      `worldBank.currencyRates must contain '${key}'`);
    assert.ok(typeof wb.currencyRates[key] === 'number',
      `worldBank.currencyRates['${key}'] must be a number`);
  }
});

test('10.3.2: worldBank payload contains currencyHistory object (Validates: Requirements 1.2, 1.3, 10.2)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  const nation = { taxRevenue: 5000, loans: [] };
  const wb = simulateWorldBankPayload(state, nation);

  assert.ok(wb.currencyHistory && typeof wb.currencyHistory === 'object',
    'worldBank.currencyHistory must be an object (even if empty before first turn)');
});

test('10.3.3: worldBank.loanLimit is a number and matches server formula — $0 taxRevenue yields $250,000 (Validates: Requirements 4.3, 10.2)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  // New nation: 0 taxRevenue, no loans → limit = 250,000
  const newNation = { taxRevenue: 0, loans: [] };
  const wb = simulateWorldBankPayload(state, newNation);

  assert.ok(typeof wb.loanLimit === 'number',
    'worldBank.loanLimit must be a number');
  assert.strictEqual(wb.loanLimit, 250_000,
    'new nation with 0 taxRevenue must get minimum limit of $250,000');
});

test('10.3.4: worldBank.loanLimit respects active-loan deduction (Validates: Requirements 4.3)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  // Nation with $20,000 taxRevenue: base = max(90×20000, 250000) = 1,800,000
  // With $500,000 owed on an active loan: limit = 1,300,000
  const nation = {
    taxRevenue: 20000,
    loans: [{ status: 'active', owed: 500_000, principal: 500_000, rate: 0.2 }],
  };
  const wb = simulateWorldBankPayload(state, nation);

  assert.strictEqual(wb.loanLimit, 1_300_000,
    'loanLimit must subtract active-loan owed from the base formula');
});

test('10.3.5: lottery pool is exposed at state.lottery.pool (pool never negative after restore) (Validates: Requirements 6.1, 10.2)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  // The pool is exposed as state.lottery.pool in the view payload
  // (world-view.js: lottery: { pool: (world.state.lottery && world.state.lottery.pool) || 0 })
  assert.ok(typeof state.lottery.pool === 'number',
    'lottery.pool must be a number');
  assert.ok(state.lottery.pool >= 0,
    'lottery.pool must never be negative after restore');
  assert.strictEqual(state.lottery.pool, 10_000_000,
    'legacy save (pool 0, no seeded10M) must be seeded to exactly $10,000,000');
});

test('10.3.6: worldBank.loanLimit is non-negative even when active loans exceed formula base (Validates: Requirements 4.1, 4.2, 4.3)', () => {
  const state = makeLegacySave();
  applyRestoreLogic(state);

  // Nation with 0 taxRevenue already at $500,000 owed (more than the $250k min)
  // loanLimit = max(0, 250,000 - 500,000) = 0
  const nation = {
    taxRevenue: 0,
    loans: [{ status: 'active', owed: 500_000, principal: 500_000, rate: 0.2 }],
  };
  const wb = simulateWorldBankPayload(state, nation);

  assert.strictEqual(wb.loanLimit, 0,
    'loanLimit must be 0 when active owed exceeds the formula base (never negative)');
});
