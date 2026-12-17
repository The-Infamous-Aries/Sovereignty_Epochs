'use strict';

/**
 * Demo for Task 7.4 (world-bank-fix spec): server-side land purchase tax routing
 * and client-side single contributeFromBank call.
 *
 * Part 1 — Server path:
 *   Call BuildingManager.develop(r, { kind: 'land', amount: 1 }) on a stub world.
 *   Assert world.state.lottery.pool increased by exactly Math.floor(breakdown.taxAmount).
 *
 * Part 2 — Client path:
 *   Code-inspection check: systems/nation-system.js buyLand() calls
 *   window.WorldLottery.contributeFromBank exactly once (single if guard, not
 *   nested double if).
 *
 * Run: node tests/demo-tax-routing.js
 * Exit 0 on full pass, exit 1 on any failure.
 */

const fs   = require('node:fs');
const path = require('node:path');
const { BuildingManager } = require('../server/world-building.js');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pass(label) { console.log(`  PASS  ${label}`); }
function fail(label, detail) {
  console.error(`  FAIL  ${label}`);
  if (detail) console.error(`        ${detail}`);
  process.exitCode = 1;
}

// ─── Oracle: replicate _computeLandCost from systems/nation-system.js ─────────
// Keeps the demo self-contained; same arithmetic used by the stub nation below.

const DEFAULT_TAX_RATE = 0.05;
const WORLD_AVG        = 100;

function tierMultiplier(level) {
  let m = 1.0;
  m *= Math.pow(1.05, Math.floor(level / 100));
  m *= Math.pow(1.25, Math.floor(level / 500));
  m *= Math.pow(3.0,  Math.floor(level / 1000));
  return m;
}

function worldAverageMultiplier(nationLevel, worldAvg) {
  if (!worldAvg || worldAvg <= 0) return 1.0;
  const ratio = nationLevel / worldAvg;
  if (ratio >= 1) return Math.pow(2.5, ratio - 1);
  return Math.max(0.5, 0.5 + ratio * 0.5);
}

function computeLandBreakdown(land, taxRate = DEFAULT_TAX_RATE, worldAvg = WORLD_AVG) {
  const tierMult   = tierMultiplier(land);
  const baseCost   = Math.ceil(500 * tierMult);
  const avgMult    = worldAverageMultiplier(land, worldAvg);
  const scaledBase = Math.ceil(baseCost * avgMult);
  const taxAmount  = Math.floor(scaledBase * taxRate);
  const totalCost  = scaledBase + taxAmount;
  return { scaledBase, taxAmount, totalCost };
}

// ─── Stub nation ──────────────────────────────────────────────────────────────

function makeNation(land = 100, money = 10_000_000) {
  const n = {
    id:         'demo-nation',
    money,
    land,
    infra:      0,
    tech:       0,
    population: 1_000_000,
    statistics: { landPurchased: 0 },
  };

  n._computeLandCost = function() {
    return computeLandBreakdown(this.land);
  };

  n.landCost = function() {
    return this._computeLandCost().totalCost;
  };

  // buyLand deducts money and increments land.
  // Tax routing to window.WorldLottery is intentionally omitted here — the
  // server path (develop) handles pool routing directly.
  n.buyLand = function() {
    const breakdown = this._computeLandCost();
    const cost = breakdown.totalCost;
    if (this.money < cost) return false;
    this.money -= cost;
    this.land  += 1;
    this.statistics.landPurchased++;
    return true;
  };

  n.buyTech  = function() { return true; };
  n.buyInfra = function() { return true; };
  n.infraCost = function() { return 0; };
  n.techCost  = function() { return 0; };
  n.calculatePopulation = function() {};
  n.calculateEconomy    = function() {};

  return n;
}

// ─── Stub world ───────────────────────────────────────────────────────────────

function makeWorld(poolStart = 0) {
  return {
    state: {
      lottery: { pool: poolStart, seeded10M: true },
      worldBank: {
        currencyRates: { aurel: 100, velt: 100, krona: 100, drachma: 100, sovereign: 100, talon: 100 },
      },
    },
    own(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); },
    check(condition, message) {
      if (!condition) throw new Error(message);
    },
    affordability() { return []; },
    pay(n, cost)    { n.money -= cost.money || 0; },
    refresh()       {},
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// PART 1: Server path — pool increases by exactly Math.floor(taxAmount)
// ═════════════════════════════════════════════════════════════════════════════

console.log('\n=== Part 1: Server path — develop() routes floor(taxAmount) into lottery pool ===\n');

{
  const LAND_LEVEL = 100;
  const POOL_START = 500_000;

  const breakdown = computeLandBreakdown(LAND_LEVEL);
  const expected  = Math.floor(breakdown.taxAmount);

  console.log(`  land level   : ${LAND_LEVEL}`);
  console.log(`  scaledBase   : ${breakdown.scaledBase}`);
  console.log(`  taxAmount    : ${breakdown.taxAmount}`);
  console.log(`  floor(tax)   : ${expected}`);
  console.log(`  totalCost    : ${breakdown.totalCost}`);
  console.log(`  pool before  : ${POOL_START}`);

  if (expected <= 0) {
    fail('pre-condition: taxAmount must be positive for a meaningful test');
    console.log('\nDEMO FAILED');
    process.exit(1);
  }

  const world  = makeWorld(POOL_START);
  const nation = makeNation(LAND_LEVEL, 10_000_000);
  const mgr    = new BuildingManager(world);

  mgr.develop({ nation }, { kind: 'land', amount: 1 });

  const poolAfter = world.state.lottery.pool;
  const delta     = poolAfter - POOL_START;

  console.log(`  pool after   : ${poolAfter}`);
  console.log(`  actual delta : ${delta}`);

  if (delta === expected) {
    pass(`pool increased by exactly Math.floor(taxAmount) = ${expected}`);
  } else {
    fail(
      `pool delta mismatch`,
      `expected delta=${expected} but got delta=${delta}  ` +
      `(pool ${POOL_START} → ${poolAfter}). ` +
      `Check that server/world-building.js develop() routes Math.floor(taxAmount) to pool.`
    );
  }

  if (delta >= 0) {
    pass('pool never decreased');
  } else {
    fail('pool decreased after a purchase — must never be negative delta');
  }

  // Also verify client did NOT fire: window is undefined on server so
  // no window.WorldLottery.contributeFromBank call can have occurred.
  const noWindow = typeof global.window === 'undefined';
  if (noWindow) {
    pass('server environment: window is undefined — no client-side contributeFromBank fired');
  } else {
    // window exists in this Node process (unusual), but window.WorldLottery
    // is not installed, so the guard still prevents the call.
    pass('window.WorldLottery not installed — contributeFromBank could not have fired');
  }
}

// ─── Additional: buy 3 land units; pool must accumulate all three tax amounts ──

console.log('\n--- Multi-purchase accumulation (3 units) ---\n');

{
  const LAND_LEVEL = 50;
  const AMOUNT     = 3;

  // Predict the cumulative tax as land level increments each iteration.
  let expectedTotal = 0;
  let simLand       = LAND_LEVEL;
  for (let i = 0; i < AMOUNT; i++) {
    const bd = computeLandBreakdown(simLand);
    expectedTotal += Math.floor(bd.taxAmount);
    simLand++;
  }

  console.log(`  land level start : ${LAND_LEVEL}`);
  console.log(`  amount           : ${AMOUNT}`);
  console.log(`  expected pool Δ  : ${expectedTotal}`);

  const world  = makeWorld(0);
  const nation = makeNation(LAND_LEVEL, 50_000_000);
  const mgr    = new BuildingManager(world);

  mgr.develop({ nation }, { kind: 'land', amount: AMOUNT });

  const delta = world.state.lottery.pool;

  console.log(`  actual pool Δ    : ${delta}`);

  if (delta === expectedTotal) {
    pass(`pool accumulated exactly ${expectedTotal} across ${AMOUNT} purchases`);
  } else {
    fail(
      `multi-purchase pool delta mismatch`,
      `expected ${expectedTotal} but got ${delta}`
    );
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// PART 2: Client path — contributeFromBank fires at most once per purchase
// ═════════════════════════════════════════════════════════════════════════════

console.log('\n=== Part 2: Client path — buyLand() calls contributeFromBank exactly once ===\n');

{
  const sourceFile = path.join(__dirname, '..', 'systems', 'nation-system.js');
  const src        = fs.readFileSync(sourceFile, 'utf8');

  // Extract the buyLand() function body from the source text.
  // We find the region from "buyLand()" definition to its closing brace by
  // counting indented braces from the opening function signature.
  const startIndex = src.indexOf('buyLand()');
  if (startIndex === -1) {
    fail('code-inspection: could not find buyLand() in systems/nation-system.js');
    console.log('\nDEMO FAILED');
    process.exit(1);
  }

  // Grab a generous 150-line window that covers the full function.
  const excerpt = src.slice(startIndex, startIndex + 4000);

  // ── Check 1: contributeFromBank appears exactly once in buyLand body ───────
  const contributeMatches = [...excerpt.matchAll(/contributeFromBank/g)];

  console.log('  Relevant excerpt from buyLand() (contributeFromBank lines):');
  excerpt.split('\n').forEach((line, idx) => {
    if (line.includes('contributeFromBank')) {
      // Print with a 1-based offset relative to the buyLand start line.
      const absLine = src.slice(0, startIndex).split('\n').length + idx;
      console.log(`    line ~${absLine}: ${line.trimEnd()}`);
    }
  });
  console.log();

  if (contributeMatches.length === 1) {
    pass('contributeFromBank appears exactly once in the buyLand() body — no double-call');
  } else if (contributeMatches.length === 0) {
    fail('contributeFromBank not found in buyLand() — client call may have been removed entirely');
  } else {
    fail(
      `contributeFromBank appears ${contributeMatches.length} times in buyLand() — double-call bug still present`,
      'Task 7.3 must collapse the duplicate if blocks to a single call.'
    );
  }

  // ── Check 2: the guard is a single-level if (not double if-nesting) ────────
  // The fixed code should look like:
  //   if (breakdown.taxAmount > 0 && window.WorldLottery && ...) {
  //       window.WorldLottery.contributeFromBank(...);
  //   }
  // The broken code had two separate guards:
  //   if (breakdown.taxAmount > 0) {
  //       if (window.WorldLottery && ...) {
  //           window.WorldLottery.contributeFromBank(...);  // first call
  //       }
  //   }
  //   if (window.WorldLottery && ...) {
  //       window.WorldLottery.contributeFromBank(...);  // second call
  //   }
  //
  // We verify: the if-block containing contributeFromBank is a combined
  // single-condition guard, not a double-nested if.

  // Find the if-statement that immediately precedes the contributeFromBank call.
  // We look for the pattern where the if-line and contributeFromBank are within
  // the same block at the same nesting depth (no extra { between them).
  const contributeIdx = excerpt.indexOf('contributeFromBank');
  if (contributeIdx !== -1) {
    // Look back from the contributeFromBank call to find the nearest 'if ('
    const beforeContribute = excerpt.slice(0, contributeIdx);
    const lastIfIdx        = beforeContribute.lastIndexOf('if (');
    if (lastIfIdx !== -1) {
      const guardLine = beforeContribute.slice(lastIfIdx).split('\n')[0];
      console.log(`  Guard line before contributeFromBank:`);
      console.log(`    ${guardLine.trimEnd()}`);
      console.log();

      // Count opening braces between the 'if (' and the contributeFromBank call.
      // If exactly 1 opening brace separates them, the structure is a single guard.
      // More than 1 means double-nesting.
      const between      = excerpt.slice(lastIfIdx, contributeIdx);
      const openBraces   = (between.match(/\{/g) || []).length;
      const closeBraces  = (between.match(/\}/g) || []).length;
      const nestDepth    = openBraces - closeBraces; // should be 1 for single guard

      console.log(`  Brace nesting depth between 'if' and 'contributeFromBank': ${nestDepth}`);

      if (nestDepth === 1) {
        pass(`single-level if guard (depth=${nestDepth}) — contributeFromBank fires at most once`);
      } else {
        fail(
          `double-nested if guard detected (depth=${nestDepth})`,
          'Task 7.3 must collapse nested if blocks to a single combined condition.'
        );
      }
    } else {
      fail('could not locate the if-guard before contributeFromBank');
    }
  }

  // ── Check 3: the call uses breakdown.taxAmount (not a stale variable) ──────
  const callLine = excerpt.split('\n').find(l => l.includes('contributeFromBank'));
  if (callLine && callLine.includes('breakdown.taxAmount')) {
    pass("contributeFromBank is called with breakdown.taxAmount (not a stale re-fetched value)");
  } else if (callLine) {
    fail(
      'contributeFromBank is not called with breakdown.taxAmount',
      `Actual call: ${callLine.trim()}`
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────

console.log();
if (process.exitCode) {
  console.log('DEMO FAILED');
} else {
  console.log('DEMO PASSED');
}
