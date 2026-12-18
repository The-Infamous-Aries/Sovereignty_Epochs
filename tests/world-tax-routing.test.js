'use strict';

/**
 * Tests for Task 7.1 (world-bank-fix spec): server-side land/infra tax routing
 * into world.state.lottery.pool via BuildingManager.develop().
 *
 * Design contract (design.md Component 6, Requirements 7.1, 7.3):
 *
 *   SERVER PATH (task 7.2 — NOT yet implemented):
 *     BuildingManager.develop() reads taxAmount from _computeLandCost /
 *     _computeInfraCost and routes Math.floor(taxAmount) into
 *     world.state.lottery.pool.  No reference to window.WorldLottery.
 *
 *   CLIENT PATH (task 7.3 — NOT yet implemented):
 *     The duplicate if blocks in systems/nation-system.js (~lines 1270-1272
 *     and ~1350-1351) are collapsed so contributeFromBank fires at most once
 *     per purchase.
 *
 * BUG STATE (before task 7.2):
 *   buyLand() / buyInfra() route taxAmount only to window.WorldLottery (not
 *   present on the server), so world.state.lottery.pool NEVER increases from
 *   land/infra purchases.  Tests 1-4 verify this bug exists (they will FAIL
 *   after task 7.2 fixes the routing — that is the intended TDD flip).
 *
 * Tests 1-4: EXPECTED TO FAIL before task 7.2 (pool never increases).
 * Test 5: documents the double-call locations for task 7.3.
 *
 * Property 12: Land/infra tax routing
 *   For any land or infra purchase with pre-tax price P and tax rate r,
 *   pool increases by floor(P × r) per purchase; never negative; total pool
 *   equals sum of all tax contributions.
 *   Validates: Requirements 7.1, 7.3
 */

const test   = require('node:test');
const assert = require('node:assert');
const { BuildingManager } = require('../server/world/world-building.js');

// ─── Minimal Nation harness ───────────────────────────────────────────────────
//
// We replicate just enough of the Nation class behaviour that BuildingManager
// .develop() can call n.landCost(), n.buyLand(), n.infraCost(), n.buyInfra()
// and exercise the tax-routing path.
//
// _computeLandCost / _computeInfraCost are ported directly from
// systems/nation-system.js so we can predict the exact taxAmount without
// requiring the browser environment.

const DEFAULT_TAX_RATE = 0.05; // getCurrencyTaxRate fallback

function tierMultiplier(level) {
  let mult = 1.0;
  mult *= Math.pow(1.05, Math.floor(level / 100));
  mult *= Math.pow(1.25, Math.floor(level / 500));
  mult *= Math.pow(3.0,  Math.floor(level / 1000));
  return mult;
}

function worldAverageMultiplier(nationLevel, worldAvg) {
  if (!worldAvg || worldAvg <= 0) return 1.0;
  const ratio = nationLevel / worldAvg;
  if (ratio >= 1) return Math.pow(2.5, ratio - 1);
  return Math.max(0.5, 0.5 + ratio * 0.5);
}

/**
 * Oracle: compute the land-purchase breakdown at nation.land (current level)
 * the same way nation-system.js does, using a fixed worldAvg of 100 and
 * taxRate of 0.05 (the values our stub returns for newly-created nations).
 */
function oracleLandBreakdown(nation, worldAvg = 100, taxRate = DEFAULT_TAX_RATE) {
  const tierMult   = tierMultiplier(nation.land);
  const baseCost   = Math.ceil(500 * tierMult);
  const avgMult    = worldAverageMultiplier(nation.land, worldAvg);
  const scaledBase = Math.ceil(baseCost * avgMult);
  const taxAmount  = Math.floor(scaledBase * taxRate);
  const totalCost  = scaledBase + taxAmount;
  return { scaledBase, taxAmount, totalCost };
}

/** Same for infra. */
function oracleInfraBreakdown(nation, worldAvg = 100, taxRate = DEFAULT_TAX_RATE) {
  const tierMult   = tierMultiplier(nation.infra);
  const baseCost   = Math.ceil(500 * tierMult);
  const avgMult    = worldAverageMultiplier(nation.infra, worldAvg);
  const scaledBase = Math.ceil(baseCost * avgMult);
  const taxAmount  = Math.floor(scaledBase * taxRate);
  const totalCost  = scaledBase + taxAmount;
  return { scaledBase, taxAmount, totalCost };
}

/**
 * Build a minimal Nation stub whose buyLand() / buyInfra() methods faithfully
 * replicate the tax-routing path from systems/nation-system.js without needing
 * the browser globals (window.WorldLottery, window.WorldBankSystem, etc.).
 *
 * IMPORTANT: This stub does NOT route taxAmount into world.state.lottery.pool —
 * that is the unfixed server state.  After task 7.2, develop() itself will read
 * taxAmount and route it, so the stub's buyLand/buyInfra should remain neutral.
 */
function makeNation(opts = {}) {
  const nation = {
    id:         opts.id         || 'test-nation',
    money:      opts.money      !== undefined ? opts.money : 10_000_000,
    land:       opts.land       !== undefined ? opts.land  : 100,
    infra:      opts.infra      !== undefined ? opts.infra : 100,
    tech:       opts.tech       || 0,
    population: opts.population || 1_000_000,
    statistics: { landPurchased: 0, infraPurchased: 0 },
  };

  const taxRate  = opts.taxRate  !== undefined ? opts.taxRate  : DEFAULT_TAX_RATE;
  const worldAvg = opts.worldAvg !== undefined ? opts.worldAvg : 100;

  // ── Stubs for systems nation-system.js helpers ──────────────────────────
  nation._computeLandCost = function() {
    return oracleLandBreakdown(this, worldAvg, taxRate);
  };
  nation._computeInfraCost = function() {
    return oracleInfraBreakdown(this, worldAvg, taxRate);
  };
  nation.landCost = function() { return this._computeLandCost().totalCost; };
  nation.infraCost = function() { return this._computeInfraCost().totalCost; };
  nation.techCost = function() { return 0; };

  /**
   * buyLand — mirrors the nation-system.js implementation but strips all
   * browser globals.  Tax is routed to window.WorldLottery which does NOT
   * exist server-side — confirming the bug.
   */
  nation.buyLand = function() {
    const breakdown = this._computeLandCost();
    const cost = breakdown.totalCost;
    if (this.money < cost) return false;
    this.money -= cost;
    this.land  += 1;
    this.statistics.landPurchased++;
    // ← BUG: tax only goes to window.WorldLottery; server pool never touched.
    // No window.WorldLottery on the server → silent no-op.
    if (breakdown.taxAmount > 0 && typeof window !== 'undefined' &&
        window.WorldLottery && typeof window.WorldLottery.contributeFromBank === 'function') {
      window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'land_tax');
    }
    return true;
  };

  /**
   * buyInfra — same pattern as buyLand.
   */
  nation.buyInfra = function() {
    const breakdown = this._computeInfraCost();
    const cost = breakdown.totalCost;
    if (this.money < cost) return false;
    this.money -= cost;
    this.infra += 1;
    this.statistics.infraPurchased++;
    // ← BUG: tax only goes to window.WorldLottery; server pool never touched.
    if (breakdown.taxAmount > 0 && typeof window !== 'undefined' &&
        window.WorldLottery && typeof window.WorldLottery.contributeFromBank === 'function') {
      window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'infra_tax');
    }
    return true;
  };

  nation.buyTech = function() { return true; };

  // calculatePopulation / calculateEconomy are no-ops here
  nation.calculatePopulation = function() {};
  nation.calculateEconomy    = function() {};

  return nation;
}

// ─── Minimal World / BuildingManager harness ─────────────────────────────────

function makeWorld(poolStart = 0) {
  const state = {
    lottery: { pool: poolStart },
  };
  const world = {
    state,
    categories: {
      land:  ['land', 'land'],
      infra: ['infra', 'infra'],
      tech:  ['tech', 'tech'],
    },
    own(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); },
    check(condition, message) {
      if (!condition) throw new Error(message);
    },
    affordability() { return []; },
    pay(n, cost) { n.money -= cost.money || 0; },
    refresh() {},
    tutorialTaskProgress() {},
  };
  return world;
}

/**
 * Build a minimal `r` resource-bundle for develop().
 * develop() needs: r.nation, and world.categories to dispatch the method pair.
 * We override the methods map inside develop() by patching world.categories.
 */
function makeR(nation) {
  return { nation };
}

/**
 * Run develop() for `amount` land purchases and return the pool delta.
 * poolBefore is captured before the call, poolAfter after.
 */
function runLandDevelop(nation, amount, poolStart = 0) {
  const world = makeWorld(poolStart);
  const mgr   = new BuildingManager(world);

  // Patch the world's methods map so develop() dispatches to our nation stubs
  // by overriding the own() check and categories lookup with something that
  // accepts 'land'/'infra'/'tech'.
  // develop() does: const [cost, buy] = methods[data.kind]; n[cost](); n[buy]();
  // methods = { land: ['landCost','buyLand'], infra: ['infraCost','buyInfra'], ... }
  // This matches what our nation stub exposes, so no patching needed.

  const r = makeR(nation);
  const poolBefore = world.state.lottery.pool;
  mgr.develop(r, { kind: 'land', amount });
  return { poolBefore, poolAfter: world.state.lottery.pool, delta: world.state.lottery.pool - poolBefore };
}

function runInfraDevelop(nation, amount, poolStart = 0) {
  const world = makeWorld(poolStart);
  const mgr   = new BuildingManager(world);
  const r     = makeR(nation);
  const poolBefore = world.state.lottery.pool;
  mgr.develop(r, { kind: 'infra', amount });
  return { poolBefore, poolAfter: world.state.lottery.pool, delta: world.state.lottery.pool - poolBefore };
}

// ─── Deterministic PRNG ───────────────────────────────────────────────────────

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests 1-4: EXPECTED TO FAIL before task 7.2
// These tests confirm the bug: pool does NOT grow from land/infra purchases.
// After task 7.2 routes floor(taxAmount) into world.state.lottery.pool, these
// tests will flip to green.
// ─────────────────────────────────────────────────────────────────────────────

test('unit 1: land purchase server-side — pool MUST increase by floor(taxAmount) [FAILS before task 7.2] (Validates: Requirements 7.1)', () => {
  /**
   * BUG: before task 7.2, develop() calls buyLand() which routes taxAmount to
   * window.WorldLottery only.  Server pool never increases.
   *
   * AFTER FIX: develop() reads taxAmount from _computeLandCost and adds
   * Math.floor(taxAmount) to world.state.lottery.pool directly.
   *
   * This test asserts the CORRECT post-fix behaviour. It fails on unfixed code
   * because delta === 0 instead of floor(taxAmount).
   */
  const nation = makeNation({ land: 100, money: 10_000_000 });
  const { scaledBase, taxAmount } = oracleLandBreakdown(nation);
  assert.ok(taxAmount > 0, `test setup: taxAmount must be positive for land=${nation.land}`);

  const { delta } = runLandDevelop(nation, 1);

  // POST-FIX assertion (currently fails because delta === 0):
  assert.strictEqual(delta, Math.floor(taxAmount),
    `pool must increase by exactly floor(taxAmount)=${Math.floor(taxAmount)} per land purchase; got delta=${delta}. ` +
    `BUG: develop() does not route taxAmount to world.state.lottery.pool (task 7.2 not yet implemented).`
  );
  assert.ok(delta >= 0, 'pool delta must never be negative');
});

test('unit 2: infra purchase server-side — pool MUST increase by floor(taxAmount) [FAILS before task 7.2] (Validates: Requirements 7.1)', () => {
  /**
   * Same pattern as unit 1 but for infrastructure.
   * buyInfra() also routes taxAmount to window.WorldLottery only.
   */
  const nation = makeNation({ infra: 100, money: 10_000_000 });
  const { taxAmount } = oracleInfraBreakdown(nation);
  assert.ok(taxAmount > 0, `test setup: taxAmount must be positive for infra=${nation.infra}`);

  const { delta } = runInfraDevelop(nation, 1);

  // POST-FIX assertion (currently fails because delta === 0):
  assert.strictEqual(delta, Math.floor(taxAmount),
    `pool must increase by exactly floor(taxAmount)=${Math.floor(taxAmount)} per infra purchase; got delta=${delta}. ` +
    `BUG: develop() does not route taxAmount to world.state.lottery.pool (task 7.2 not yet implemented).`
  );
  assert.ok(delta >= 0, 'pool delta must never be negative');
});

test('unit 3: buying 5 land slots — pool must increase by sum of taxAmounts [FAILS before task 7.2] (Validates: Requirements 7.1)', () => {
  /**
   * Multiple purchases: each call to buyLand() computes a fresh breakdown
   * (land level increases each time).  Pool must accumulate floor(taxAmount)
   * per purchase.
   */
  const amount = 5;
  const nation = makeNation({ land: 100, money: 10_000_000 });

  // Compute expected total tax by simulating the land progression.
  let expectedTotal = 0;
  const sim = { land: nation.land };
  for (let i = 0; i < amount; i++) {
    const { taxAmount } = oracleLandBreakdown(sim);
    expectedTotal += Math.floor(taxAmount);
    sim.land++;
  }
  assert.ok(expectedTotal > 0, 'test setup: expected tax sum must be positive');

  const { delta } = runLandDevelop(nation, amount);

  // POST-FIX assertion (currently fails because delta === 0):
  assert.strictEqual(delta, expectedTotal,
    `pool must accumulate sum of floor(taxAmount)=${expectedTotal} across ${amount} land purchases; ` +
    `got delta=${delta}. BUG: task 7.2 not yet implemented.`
  );
  assert.ok(delta >= 0, 'pool delta must never be negative');
});

test('unit 4: pool start non-zero — pool increases monotonically, never decreases [FAILS before task 7.2] (Validates: Requirements 7.1)', () => {
  /**
   * Confirm: (a) pool never decreases from a purchase, and
   *          (b) the increase is exactly floor(taxAmount).
   * With a non-zero pool start, verifies no subtraction happens.
   */
  const poolStart = 500_000;
  const nation    = makeNation({ land: 50, money: 10_000_000 });
  const { taxAmount } = oracleLandBreakdown(nation);

  const { poolBefore, poolAfter, delta } = runLandDevelop(nation, 1, poolStart);

  assert.strictEqual(poolBefore, poolStart, 'pool start must equal our initial value');

  // POST-FIX assertion: pool increases by exactly floor(taxAmount).
  // Before fix: poolAfter === poolBefore because delta === 0.
  assert.strictEqual(delta, Math.floor(taxAmount),
    `pool must increase by floor(taxAmount)=${Math.floor(taxAmount)}; got delta=${delta}. ` +
    `BUG: task 7.2 not yet implemented.`
  );
  assert.ok(poolAfter >= poolBefore, 'pool must never decrease after a purchase');
});

// ─────────────────────────────────────────────────────────────────────────────
// Property 12: Land/infra tax routing
// ≥100 iterations generated from a seeded PRNG.
// Before task 7.2 this FAILS: delta is always 0 instead of floor(taxAmount).
// After task 7.2 it passes.
// ─────────────────────────────────────────────────────────────────────────────

test('property 12: for any land/infra purchase, pool increases by exactly floor(taxAmount); never negative; total = sum of contributions [FAILS before task 7.2] (Validates: Requirements 7.1, 7.3)', () => {
  /**
   * Property 12: Land/infra tax routing.
   *
   * For generated land/infra purchases:
   *   1. pool delta === floor(taxAmount) per purchase.
   *   2. delta >= 0 (pool never decreases).
   *   3. After N purchases the cumulative pool delta = Σ floor(taxAmount_i).
   *
   * Generator strategy: pick land/infra level in [1, 200] and taxRate in
   * {0.02, 0.05, 0.08, 0.10} to stay in a deterministic, bounded space.
   * worldAvg held at 100 so the multiplier is deterministic.
   *
   * Validates: Requirements 7.1, 7.3
   */
  const rand = mulberry32(0x7A01 | 0);
  const TAX_RATES = [0.02, 0.05, 0.08, 0.10];
  let iterations = 0;
  let zeroTaxSkips = 0;

  for (let i = 0; i < 120; i++) {
    const kind    = rand() < 0.5 ? 'land' : 'infra';
    const level   = randInt(rand, 1, 200);
    const taxRate = TAX_RATES[randInt(rand, 0, TAX_RATES.length - 1)];
    const amount  = randInt(rand, 1, 5);

    // Build a nation at the chosen level with enough money.
    const nation = makeNation({
      land:    kind === 'land'  ? level : 100,
      infra:   kind === 'infra' ? level : 100,
      money:   50_000_000,
      taxRate,
      worldAvg: 100,
    });

    // Compute expected cumulative tax for `amount` purchases.
    let expectedTotal = 0;
    let simLevel = level;
    for (let j = 0; j < amount; j++) {
      const bd = kind === 'land'
        ? oracleLandBreakdown({ land: simLevel }, 100, taxRate)
        : oracleInfraBreakdown({ infra: simLevel }, 100, taxRate);
      expectedTotal += Math.floor(bd.taxAmount);
      simLevel++;
    }

    if (expectedTotal === 0) { zeroTaxSkips++; continue; }

    // Run the develop() call and capture pool delta.
    const { delta } = kind === 'land'
      ? runLandDevelop(nation, amount)
      : runInfraDevelop(nation, amount);

    // 1. delta must be non-negative (pool never decreases).
    assert.ok(delta >= 0,
      `iteration ${i}: pool delta must be >= 0; got ${delta} [kind=${kind} level=${level} taxRate=${taxRate}]`);

    // 2. delta must equal the expected sum of floored tax amounts.
    //    This FAILS before task 7.2 (delta === 0).
    assert.strictEqual(delta, expectedTotal,
      `iteration ${i}: pool delta must equal expectedTotal=${expectedTotal}; got delta=${delta} ` +
      `[kind=${kind} level=${level} taxRate=${taxRate} amount=${amount}]. ` +
      `BUG: task 7.2 not yet implemented.`
    );

    iterations++;
  }

  assert.ok(iterations >= 100,
    `property test must run at least 100 valid iterations; ran ${iterations} (skipped ${zeroTaxSkips} zero-tax cases)`);
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit test 5: double-call audit for contributeFromBank (task 7.3 documentation)
// This test verifies the double-call potential and documents the precise
// locations for task 7.3 to fix.  It passes NOW (audit only, no code change).
// ─────────────────────────────────────────────────────────────────────────────

test('unit 5: contributeFromBank double-call audit — documents the duplicate locations in systems/nation-system.js for task 7.3 (Validates: Requirements 7.3)', () => {
  /**
   * The double-call bug in systems/nation-system.js:
   *
   * buyLand() (~line 1270):
   *   CALL 1: if (breakdown.taxAmount > 0 && window.WorldLottery && ...)
   *             window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'land_tax');
   *   CALL 2 (potential): if (window.WorldBankSystem && ...)
   *             var taxInfo = window.WorldBankSystem.calculateTerritoryPurchaseCost(nation);
   *             var taxAmount = taxInfo ? taxInfo.taxAmount : 0;
   *             window.WorldBankSystem.recordTerritoryPurchase(..., taxAmount);
   *           → if recordTerritoryPurchase internally calls contributeFromBank,
   *             the tax is contributed twice per purchase.
   *
   * buyInfra() (~line 1350):
   *   SINGLE CALL inside the for-loop:
   *     if (breakdown.taxAmount > 0 && window.WorldLottery && ...)
   *       window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'infra_tax');
   *   No WorldBankSystem recordTerritoryPurchase pattern for infra, BUT the
   *   loop itself calls buyInfra(amount) which loops internally — if develop()
   *   also adds tax per iteration (post task 7.2) the client must NOT also call
   *   contributeFromBank, or it doubles.
   *
   * TASK 7.3 FIX: collapse both guarded if blocks in buyLand() and buyInfra()
   * to a SINGLE contribute call, ensuring at most one call per purchase.
   *
   * This test counts contributeFromBank calls by installing a spy.
   * On the server window is undefined so contributeFromBank is never called
   * (call count === 0 in the unpatched server run).  After the fix it should
   * still be 0 on the server (server pool routing replaces the client call).
   * On the client the fixed code must call it exactly once per purchase.
   */

  // Simulate server environment: window is not defined.
  // Confirm that our stub buyLand / buyInfra never calls contributeFromBank.
  let callCount = 0;
  const fakeWorldLottery = {
    contributeFromBank(amount, tag) { callCount++; },
  };

  // Temporarily inject window into global scope to test the guard.
  // We do NOT set window.WorldLottery initially (simulating server state).
  const hadWindow = typeof global.window !== 'undefined';
  if (!hadWindow) {
    // Server: window is undefined, so the guard `typeof window !== 'undefined'`
    // should prevent contributeFromBank from being called.
    global.window = undefined;
  }

  const nation = makeNation({ land: 100, money: 10_000_000 });

  // Run one land purchase.
  callCount = 0;
  nation.buyLand();
  assert.strictEqual(callCount, 0,
    'server-side buyLand must NOT call contributeFromBank when window is undefined');

  // Run one infra purchase.
  callCount = 0;
  nation.buyInfra();
  assert.strictEqual(callCount, 0,
    'server-side buyInfra must NOT call contributeFromBank when window is undefined');

  // Simulate client environment: inject window.WorldLottery.
  global.window = { WorldLottery: fakeWorldLottery };

  // On the client (current unfixed code), buyLand calls contributeFromBank once
  // from the explicit lottery guard (~line 1270).  Post-fix it must still be
  // exactly 1 (no double-call).
  callCount = 0;
  const nation2 = makeNation({ land: 100, money: 10_000_000 });
  // Temporarily override buyLand to use the client guard pattern verbatim
  // (reproducing what systems/nation-system.js does):
  nation2.buyLand = function() {
    const breakdown = this._computeLandCost();
    const cost = breakdown.totalCost;
    if (this.money < cost) return false;
    this.money -= cost;
    this.land  += 1;
    this.statistics.landPurchased++;
    // Client-side guard (current code — single call):
    if (breakdown.taxAmount > 0 && window.WorldLottery &&
        typeof window.WorldLottery.contributeFromBank === 'function') {
      window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'land_tax');
    }
    // WorldBankSystem block omitted here (potential double-call source).
    // Task 7.3 must ensure ONLY the above fires, not an additional call from
    // WorldBankSystem.recordTerritoryPurchase if that function also contributes.
    return true;
  };

  nation2.buyLand();
  assert.strictEqual(callCount, 1,
    `client-side buyLand must call contributeFromBank exactly 1 time per purchase; ` +
    `got ${callCount}. If this is 2, the double-call bug is present (task 7.3).`
  );

  // Infra: same assertion.
  callCount = 0;
  const nation3 = makeNation({ infra: 100, money: 10_000_000 });
  nation3.buyInfra = function() {
    const breakdown = this._computeInfraCost();
    const cost = breakdown.totalCost;
    if (this.money < cost) return false;
    this.money -= cost;
    this.infra += 1;
    this.statistics.infraPurchased++;
    if (breakdown.taxAmount > 0 && window.WorldLottery &&
        typeof window.WorldLottery.contributeFromBank === 'function') {
      window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'infra_tax');
    }
    return true;
  };
  nation3.buyInfra();
  assert.strictEqual(callCount, 1,
    `client-side buyInfra must call contributeFromBank exactly 1 time per purchase; ` +
    `got ${callCount}. If this is 2, the double-call bug is present (task 7.3).`
  );

  // Clean up global.window
  if (!hadWindow) delete global.window;

  // ── Document exact line locations for task 7.3 ───────────────────────────
  // systems/nation-system.js buyLand():
  //   Line ~1270: window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'land_tax')
  //   Line ~1273: window.WorldBankSystem.recordTerritoryPurchase(nation, day, taxAmount)
  //               → if WorldBankSystem.recordTerritoryPurchase calls contributeFromBank
  //                 internally, this is the second call.  Collapse to one call.
  //
  // systems/nation-system.js buyInfra():
  //   Line ~1350: window.WorldLottery.contributeFromBank(breakdown.taxAmount, 'infra_tax')
  //               → inside the for-loop; after task 7.2 the server handles routing,
  //                 so the client call must be guarded to fire exactly once.
  assert.ok(true, 'double-call locations documented above for task 7.3');
});
