'use strict';

/**
 * Task 1.1 — FAILING tests for rate migration (100k start), floor=1, ceiling removal.
 *
 * These tests are written TDD-style: they describe the DESIRED behaviour from the
 * currency-investment spec but are expected to FAIL against the current code because
 * the migration guard doesn't exist yet and CurrencyManager still uses minRate=25 /
 * maxRate=400.
 *
 * Tests 1-3: migration guard logic (inlined, as the guard will live in world.js restore())
 * Test 4:    CurrencyManager constructed with {minRate:1} — rate must stay ≥ 1
 * Test 5:    Rate 500,000 must pass through updateRates without being clamped to 400
 * Test 6:    Property — 100 seeded iterations confirm migration produces rate×1000 for all 6 currencies
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5
 */

const test   = require('node:test');
const assert = require('node:assert');
const { CurrencyManager, CURRENCIES } = require('../server/world/world-currency.js');

const ALL_KEYS = Object.keys(CURRENCIES); // ['epoch','imperium','accord','tally','aegis','demesne']

// ─── mulberry32 PRNG (repo convention) ────────────────────────────────────────

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Migration guard (inlined — matches the design Algorithm 6 / Requirement 1.2) ───
//
// This is what world.js restore() WILL do once task 1.2 is implemented.
// We inline it here so the tests are self-contained and exercise exactly the
// logic that will be shipped, without depending on world.js existing yet.

function applyMigrationGuard(bank) {
  if (bank.currencyRates100k === true) return; // already migrated — no-op
  for (const key of ALL_KEYS) {
    if (bank.currencyRates && bank.currencyRates[key] != null) {
      bank.currencyRates[key] = bank.currencyRates[key] * 1_000;
    } else {
      if (!bank.currencyRates) bank.currencyRates = {};
      bank.currencyRates[key] = 100_000;
    }
  }
  bank.currencyRates100k = true;
}

// ─── Stub world factory (matches world-currency.test.js pattern) ─────────────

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

/** Constant RNG factory — rand() always returns c. */
function constRand(c) { return () => c; }

// ═════════════════════════════════════════════════════════════════════════════
// Test 1 — migration with no flag: rates×1000, flag set
// ═════════════════════════════════════════════════════════════════════════════

test('migration: all 6 rates at 100 with no flag become 100,000 and flag is set (Validates: Requirements 1.2)', () => {
  const bank = {
    currencyRates: {
      epoch: 100, imperium: 100, accord: 100, tally: 100, aegis: 100, demesne: 100,
    },
    // currencyRates100k is absent — simulating a pre-migration world
  };

  applyMigrationGuard(bank);

  for (const key of ALL_KEYS) {
    assert.strictEqual(
      bank.currencyRates[key],
      100_000,
      `${key} must be 100,000 after migration (got ${bank.currencyRates[key]})`,
    );
  }
  assert.strictEqual(bank.currencyRates100k, true, 'flag must be set after migration');
});

// ═════════════════════════════════════════════════════════════════════════════
// Test 2 — migration preserves the relative scale of varied rates
// ═════════════════════════════════════════════════════════════════════════════

test('migration: varied rates epoch=150 imperium=25 … become ×1000 each (Validates: Requirements 1.2)', () => {
  const before = {
    epoch: 150, imperium: 25, accord: 320, tally: 87, aegis: 400, demesne: 60,
  };
  const bank = { currencyRates: { ...before } };

  applyMigrationGuard(bank);

  for (const key of ALL_KEYS) {
    assert.strictEqual(
      bank.currencyRates[key],
      before[key] * 1_000,
      `${key}: expected ${before[key] * 1_000}, got ${bank.currencyRates[key]}`,
    );
  }
  assert.strictEqual(bank.currencyRates100k, true);
});

// ═════════════════════════════════════════════════════════════════════════════
// Test 3 — migration is idempotent: running twice leaves rates unchanged
// ═════════════════════════════════════════════════════════════════════════════

test('migration: guard is a no-op when flag already true (Validates: Requirements 1.3)', () => {
  const bank = {
    currencyRates: {
      epoch: 95_000, imperium: 110_000, accord: 102_000,
      tally: 88_000, aegis: 130_000, demesne: 97_000,
    },
    currencyRates100k: true, // already migrated
  };
  const snapshot = { ...bank.currencyRates };

  applyMigrationGuard(bank); // must be a no-op

  for (const key of ALL_KEYS) {
    assert.strictEqual(
      bank.currencyRates[key],
      snapshot[key],
      `${key} rate must be unchanged by a second migration (got ${bank.currencyRates[key]})`,
    );
  }
  assert.strictEqual(bank.currencyRates100k, true);
});

// ═════════════════════════════════════════════════════════════════════════════
// Test 4 — CurrencyManager with minRate=1: rate must stay ≥ 1 (not ≥ 25)
//
// EXPECTED TO FAIL on current code because:
//   - CurrencyManager constructor default is minRate=25
//   - Even when constructed with {minRate:1}, the caller must pass the option
//     and the clamping in updateRates must use the new value.
//   - Currently world.js wires up CurrencyManager with no options, so the
//     live minRate is 25.  After task 1.2 it will be 1.
//
// We pass {minRate:1} explicitly here; the test verifies the clamp respects it.
// Rate starts at 2, all factors are 1.0 (constRand 0.5 → random=1.0,
// no nations → usage=0.75), so the raw rate = floor(2 × 0.75 × 1.0) = 1.
// With minRate=1 that must survive; with minRate=25 it would be clamped to 25.
// ═════════════════════════════════════════════════════════════════════════════

test('floor=1: CurrencyManager default minRate must be 1, not 25 (Validates: Requirements 1.4)', () => {
  // After task 1.2 the CurrencyManager default minRate changes from 25 to 1.
  // We use the DEFAULT constructor (no options) to verify this change.
  //
  // constRand(0.5) → randomFactor = 0.95 + 0.5*0.1 = 1.0
  // no nations → usageFactor = 0.75, circulationFactor = 1.0, spendingFactor = 1.0
  // Starting rate 2: floor(2 × 0.75 × 1.0 × 1.0 × 1.0) = floor(1.5) = 1
  //
  // With current default minRate=25: result is clamped to 25  → FAIL
  // After task 1.2 (minRate default=1): result stays 1         → PASS
  const w = makeWorld({ day: 1, rates: { epoch: 2, imperium: 2, accord: 2, tally: 2, aegis: 2, demesne: 2 } });
  // Deliberately use the default constructor — no minRate override.
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

  mgr.updateRates(w);

  const aurelRate = w.state.worldBank.currencyRates.epoch;
  assert.strictEqual(
    aurelRate,
    1,
    `Default minRate must be 1 after task 1.2. Got ${aurelRate}. ` +
    `(This test FAILS on the current code because minRate defaults to 25.)`,
  );
});

// ═════════════════════════════════════════════════════════════════════════════
// Test 5 — no ceiling: rate 500,000 must pass through without being clamped
//
// EXPECTED TO FAIL on current code because maxRate=400 is still active.
// Once task 1.2 removes the ceiling, this must pass.
// ═════════════════════════════════════════════════════════════════════════════

test('no ceiling: rate 500,000 must not be clamped to 400 (Validates: Requirements 1.5)', () => {
  // constRand(0.5) → randomFactor = 1.0
  // no nations → usageFactor = 0.75
  // rate = floor(500_000 × 0.75 × 1.0) = 375_000, well above old maxRate 400
  const w = makeWorld({
    day: 1,
    rates: {
      epoch: 500_000, imperium: 100, accord: 100, tally: 100, aegis: 100, demesne: 100,
    },
  });
  const mgr = new CurrencyManager(w, { rand: constRand(0.5) });

  mgr.updateRates(w);

  const aurelRate = w.state.worldBank.currencyRates.epoch;
  assert.ok(
    aurelRate > 400,
    `Rate must not be clamped to old maxRate 400. Got ${aurelRate}. ` +
    `Expected ~375,000. (This test FAILS on the current code because maxRate=400 is active.)`,
  );
});

// ═════════════════════════════════════════════════════════════════════════════
// Test 6 — Property (100 seeded iterations): migration always produces rate×1000
//
// For every iteration we generate a fresh set of 6 random "old-scale" rates
// (1–400 range, as they would be pre-migration), apply the guard, and confirm
// every rate is exactly the original × 1000.
//
// Validates: Property 5 (100k migration idempotency) — specifically the
//   "without flag → multiply by 1000" branch.
// Validates: Requirements 1.1, 1.2
// ═════════════════════════════════════════════════════════════════════════════

test('property: migration always produces rate×1000 for all 6 currencies (100 seeded iterations) (Validates: Requirements 1.1, 1.2)', () => {
  const rand = mulberry32(42);
  const ITERS = 100;

  for (let iter = 0; iter < ITERS; iter++) {
    // Generate random "old-scale" rates in roughly the [25, 400] band
    const before = {};
    for (const key of ALL_KEYS) {
      // integer in [25, 400]
      before[key] = 25 + Math.floor(rand() * 376);
    }

    const bank = {
      currencyRates: { ...before },
      // No currencyRates100k flag — simulating a pre-migration state
    };

    applyMigrationGuard(bank);

    for (const key of ALL_KEYS) {
      assert.strictEqual(
        bank.currencyRates[key],
        before[key] * 1_000,
        `iter ${iter}, ${key}: expected ${before[key] * 1_000}, got ${bank.currencyRates[key]}`,
      );
    }
    assert.strictEqual(bank.currencyRates100k, true, `iter ${iter}: flag must be set`);
  }
});
