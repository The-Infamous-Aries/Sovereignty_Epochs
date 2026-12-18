'use strict';

/**
 * Task 1.1 — TDD tests for MapSystem (server/world-map.js).
 *
 * server/world-map.js does NOT exist yet — these tests are written first and
 * will fail until task 1.2 implements MapSystem. The require() line is left
 * commented out per the task instructions.
 *
 * Covers:
 *   Property 1  : Empty_Claimable_Floor invariant (Reqs 1.1, 1.2, 1.3)
 *   Property 2  : Sparse storage proportionality (Req 1.5)
 *   Property 14 : Invalid-action state preservation — claim subset (Reqs 1.4, 12.4)
 *   Unit tests  : world creation ≥ 10 000 claimable, ring growth, adjacency,
 *                 coordinate extremes, getStats arithmetic, abandon, double-claim
 *   Migration   : migrateLegacySave territory preservation, floor after migration
 *
 * Style: node:test + node:assert, deterministic PRNG, no jest/mocha.
 * Run standalone: node tests/world-map.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 1 : Empty_Claimable_Floor invariant
 * Property 2 : Sparse storage proportionality
 * Property 14: Invalid-action state preservation (claim subset)
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

// MapSystem will be implemented in server/world-map.js (task 1.2).
const { MapSystem } = require('../server/world/world-map.js');

// ─── Deterministic PRNG (mulberry32 — repo convention) ───────────────────────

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a minimal in-memory world suitable for MapSystem calls.
 * No file I/O; no manager graph.  mapBlocks controls how many territories
 * the nation is permitted to claim.
 */
function makeWorld({ nationId = 'n1', mapBlocks = 200 } = {}) {
  const nation = {
    id:            nationId,
    mapBlocks,
    territories:   [],       // string[] of "x,y" — kept for block accounting
    zoneQueue:     ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    zonePending:   {},
    freeRelocation: 0,
    freeRelocationGranted: false,
  };

  const world = {
    state: {
      day:          0,
      territories:  {},       // sparse map  "x,y" → { ownerId, zone, claimedTurn }
      mapExtent: {
        minX: 0, minY: 0, maxX: -1, maxY: -1,  // empty sentinel
        generatedCount: 0,
        nextSide: 0,  // 0=N, 1=E, 2=S, 3=W
      },
      mapLoot:       {},
      mapMigration:  null,
      nations:       { [nationId]: nation },
    },
    // A thin request-context (r) analogue used by MapSystem.
    _r(id) {
      const n = this.state.nations[id];
      return { nation: n, player: { getSkillValue: () => 0 } };
    },
  };

  return world;
}

/** Count owned territories across the whole state. */
function countClaimed(state) {
  return Object.keys(state.territories).length;
}

/** Verify the floor invariant on the given state. */
function assertFloor(state, context) {
  const claimed   = countClaimed(state);
  const claimable = state.mapExtent.generatedCount - claimed;
  const floor     = Math.max(10_000, 5 * claimed);
  assert.ok(
    claimable >= floor,
    `${context}: floor violated — claimable=${claimable} claimed=${claimed} floor=${floor}`,
  );
}

/** Four cardinal neighbors of a tile. */
function neighbors(x, y) {
  return [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]];
}

/** Pick a random own territory and return one of its neighbor coordinates. */
function pickAdjacentUnclaimed(state, nationId, rand) {
  const owned = Object.entries(state.territories)
    .filter(([, v]) => v.ownerId === nationId)
    .map(([k]) => { const [x, y] = k.split(',').map(Number); return [x, y]; });

  if (owned.length === 0) return null;

  for (let attempt = 0; attempt < 50; attempt++) {
    const [ox, oy] = owned[randInt(rand, 0, owned.length - 1)];
    for (const [nx, ny] of neighbors(ox, oy)) {
      const key = `${nx},${ny}`;
      if (!state.territories[key]) return [nx, ny];
    }
  }
  return null;   // could not find one in the generated area (rare at scale)
}

// ─── Property 1: Empty_Claimable_Floor invariant ─────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 1: Empty_Claimable_Floor invariant** — claimable ≥ max(10000, 5×claimed) after every claim and after abandon (Validates: Requirements 1.1, 1.2, 1.3)', () => {
  const outerRand = mulberry32(0xF100);
  const ms = new MapSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);
    const claimCount = randInt(rand, 1, 50);
    const nationId   = `n_iter${iter}`;
    const world      = makeWorld({ nationId, mapBlocks: claimCount + 10 });
    const r          = world._r(nationId);

    // World creation must immediately satisfy the floor before any claim.
    ms.initWorld(world.state);
    assertFloor(world.state, `iter=${iter} after initWorld`);

    for (let c = 0; c < claimCount; c++) {
      let x, y;

      if (c === 0) {
        // First claim: any generated tile.
        x = 0; y = 0;
      } else {
        const adj = pickAdjacentUnclaimed(world.state, nationId, rand);
        if (!adj) break;   // exhausted adjacent unclaimed area; stop early
        [x, y] = adj;
      }

      const result = ms.claim(world, r, x, y);

      if (result.ok) {
        assertFloor(world.state, `iter=${iter} claim #${c + 1} at (${x},${y})`);
      } else {
        // A rejected claim must leave the floor intact (Property 14 also covers this).
        assertFloor(world.state, `iter=${iter} rejected claim #${c + 1} state must still satisfy floor`);
      }
    }

    // Abandon a random tile and re-check floor.
    const ownedKeys = Object.keys(world.state.territories).filter(
      (k) => world.state.territories[k].ownerId === nationId,
    );
    if (ownedKeys.length > 0) {
      const abandonKey = ownedKeys[randInt(rand, 0, ownedKeys.length - 1)];
      const [ax, ay] = abandonKey.split(',').map(Number);
      const abandonResult = ms.abandon(world, r, ax, ay);
      if (abandonResult.ok) {
        assertFloor(world.state, `iter=${iter} after abandon`);
      }
    }
  }
});

// ─── Property 2: Sparse storage proportionality ───────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 2: Sparse storage proportionality** — absent coordinates cost no storage; entries proportional to territory count (Validates: Requirement 1.5)', () => {
  const outerRand = mulberry32(0xF200);
  const ms = new MapSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);
    const nationId = `sp_${iter}`;
    const world    = makeWorld({ nationId, mapBlocks: 60 });
    const r        = world._r(nationId);

    ms.initWorld(world.state);

    // Claim a small cluster.
    ms.claim(world, r, 0, 0);
    const claimCount = randInt(rand, 1, 20);
    for (let c = 0; c < claimCount; c++) {
      const adj = pickAdjacentUnclaimed(world.state, nationId, rand);
      if (!adj) break;
      ms.claim(world, r, adj[0], adj[1]);
    }

    const claimed = countClaimed(world.state);

    // The owned-entry count must equal the number of successful claims.
    assert.strictEqual(
      Object.keys(world.state.territories).length,
      claimed,
      `iter=${iter}: territories entry count (${Object.keys(world.state.territories).length}) must equal claimed count (${claimed})`,
    );

    // Querying a coordinate that was never generated must not allocate an entry.
    const farX = 999_999, farY = 999_999;
    const before = Object.keys(world.state.territories).length;
    const result = ms.isGenerated(world.state, farX, farY);
    const after  = Object.keys(world.state.territories).length;

    assert.strictEqual(result, false, `iter=${iter}: far coord must not be generated`);
    assert.strictEqual(before, after, `iter=${iter}: isGenerated must not allocate storage`);

    // ±1 000 000 coordinate magnitudes must be representable without explosion.
    const extremes = [[1_000_000, 0], [0, 1_000_000], [-1_000_000, 0], [0, -1_000_000]];
    for (const [ex, ey] of extremes) {
      assert.doesNotThrow(
        () => ms.isGenerated(world.state, ex, ey),
        `iter=${iter}: isGenerated must not throw for extreme coord (${ex},${ey})`,
      );
    }
  }
});

// ─── Property 14 (claim subset): Invalid-action state preservation ────────────

test('**Feature: dynamic-map-world-rework, Property 14 (claim subset): invalid claim leaves state unchanged** — non-adjacent, already-claimed, and insufficient-blocks rejections are all state-safe (Validates: Requirements 1.4, 12.4)', () => {
  const outerRand = mulberry32(0xF14A);
  const ms = new MapSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);
    const nationId = `inv_${iter}`;

    // ── case A: non-adjacent claim ──────────────────────────────────────────
    {
      const world = makeWorld({ nationId, mapBlocks: 50 });
      const r     = world._r(nationId);
      ms.initWorld(world.state);

      // Claim origin.
      ms.claim(world, r, 0, 0);

      // Pick a tile that is definitely NOT adjacent to (0,0): distance ≥ 2.
      const farX = randInt(rand, 2, 100);
      const farY = randInt(rand, 2, 100);

      const snapTerritories = JSON.stringify(world.state.territories);
      const snapExtent      = JSON.stringify(world.state.mapExtent);

      const result = ms.claim(world, r, farX, farY);

      assert.strictEqual(result.ok, false,
        `iter=${iter} A: non-adjacent claim at (${farX},${farY}) must be rejected`);
      assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
        `iter=${iter} A: territories must be unchanged after non-adjacent rejection`);
      assert.strictEqual(JSON.stringify(world.state.mapExtent), snapExtent,
        `iter=${iter} A: mapExtent must be unchanged after non-adjacent rejection`);
      assert.ok(result.reason && result.reason.length > 0,
        `iter=${iter} A: rejection must include a reason string`);
    }

    // ── case B: already-claimed tile ───────────────────────────────────────
    {
      const world = makeWorld({ nationId, mapBlocks: 50 });
      const r     = world._r(nationId);
      ms.initWorld(world.state);

      ms.claim(world, r, 0, 0);   // first claim succeeds

      const snapTerritories = JSON.stringify(world.state.territories);
      const snapExtent      = JSON.stringify(world.state.mapExtent);
      const ownedCountBefore = world._r(nationId).nation.territories.length;

      const result = ms.claim(world, r, 0, 0);   // double-claim

      assert.strictEqual(result.ok, false,
        `iter=${iter} B: double-claim must be rejected`);
      assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
        `iter=${iter} B: territories must be unchanged after double-claim rejection`);
      assert.strictEqual(JSON.stringify(world.state.mapExtent), snapExtent,
        `iter=${iter} B: mapExtent must be unchanged after double-claim rejection`);
      assert.strictEqual(world._r(nationId).nation.territories.length, ownedCountBefore,
        `iter=${iter} B: nation territories array must not grow after double-claim rejection`);
    }

    // ── case C: insufficient land blocks ──────────────────────────────────
    {
      const world = makeWorld({ nationId, mapBlocks: 1 });  // only 1 block
      const r     = world._r(nationId);
      ms.initWorld(world.state);

      ms.claim(world, r, 0, 0);   // uses the only block

      const adj = pickAdjacentUnclaimed(world.state, nationId, rand);
      if (adj) {
        const [ax, ay] = adj;
        const snapTerritories = JSON.stringify(world.state.territories);
        const snapExtent      = JSON.stringify(world.state.mapExtent);

        const result = ms.claim(world, r, ax, ay);

        assert.strictEqual(result.ok, false,
          `iter=${iter} C: claim with no remaining blocks must be rejected`);
        assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
          `iter=${iter} C: territories must be unchanged after block-limit rejection`);
        assert.strictEqual(JSON.stringify(world.state.mapExtent), snapExtent,
          `iter=${iter} C: mapExtent must be unchanged after block-limit rejection`);
        assert.ok(result.reason && result.reason.length > 0,
          `iter=${iter} C: rejection must include a reason string`);
      }
    }
  }
});

// ─── Unit: world creation generates ≥ 10 000 claimable before any action ─────

test('unit: initWorld generates at least 10 000 claimable tiles before any claim', () => {
  const ms    = new MapSystem();
  const world = makeWorld();

  ms.initWorld(world.state);

  const claimed   = countClaimed(world.state);
  const claimable = world.state.mapExtent.generatedCount - claimed;

  assert.strictEqual(claimed, 0, 'no territories should be owned before any claim');
  assert.ok(claimable >= 10_000,
    `initWorld must generate ≥ 10 000 claimable tiles; got ${claimable}`);
  assertFloor(world.state, 'after initWorld');
});

// ─── Unit: first claim succeeds without adjacency requirement ─────────────────

test('unit: first claim (no existing territory) succeeds without adjacency requirement', () => {
  const ms       = new MapSystem();
  const world    = makeWorld({ nationId: 'firstclm', mapBlocks: 10 });
  const r        = world._r('firstclm');

  ms.initWorld(world.state);

  // The very first claim on an empty nation may land anywhere generated.
  const result = ms.claim(world, r, 0, 0);

  assert.strictEqual(result.ok, true, `first claim must succeed; got: ${result.reason}`);
  assert.ok(world.state.territories['0,0'] !== undefined, 'tile (0,0) must now be owned');
  assert.strictEqual(world.state.territories['0,0'].ownerId, 'firstclm');
  assertFloor(world.state, 'after first claim');
});

// ─── Unit: free-relocation granted on first claim ────────────────────────────

test('unit: free-relocation flag is granted exactly once on initial claim', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'freeloc', mapBlocks: 10 });
  const r     = world._r('freeloc');

  ms.initWorld(world.state);

  assert.strictEqual(r.nation.freeRelocation, 0, 'freeRelocation must be 0 before any claim');

  ms.claim(world, r, 0, 0);

  assert.strictEqual(r.nation.freeRelocation, 1, 'freeRelocation must be 1 after first claim');

  // A second claim must NOT increment the counter again.
  const adj = pickAdjacentUnclaimed(world.state, 'freeloc', mulberry32(42));
  if (adj) {
    ms.claim(world, r, adj[0], adj[1]);
    assert.strictEqual(r.nation.freeRelocation, 1,
      'freeRelocation must stay at 1 after second claim (granted only once)');
  }
});

// ─── Unit: claim with no mapBlocks is rejected ───────────────────────────────

test('unit: claiming with 0 unplaced land blocks is rejected with identifying reason', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'noblocks', mapBlocks: 0 });
  const r     = world._r('noblocks');

  ms.initWorld(world.state);

  const result = ms.claim(world, r, 0, 0);

  assert.strictEqual(result.ok, false, 'claim with 0 blocks must be rejected');
  assert.ok(typeof result.reason === 'string' && result.reason.length > 0,
    'rejection must carry a reason string');
  assert.strictEqual(countClaimed(world.state), 0, 'no territory must be claimed');
});

// ─── Unit: double-claim is rejected and state is unchanged ───────────────────

test('unit: double-claiming the same tile is rejected and leaves state unchanged', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'dbl', mapBlocks: 10 });
  const r     = world._r('dbl');

  ms.initWorld(world.state);
  ms.claim(world, r, 0, 0);

  const snapTerritories = JSON.stringify(world.state.territories);
  const snapExtent      = JSON.stringify(world.state.mapExtent);
  const blocksUsed      = r.nation.territories.length;

  const result = ms.claim(world, r, 0, 0);

  assert.strictEqual(result.ok, false, 'double-claim must fail');
  assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
    'territories must be byte-identical after double-claim rejection');
  assert.strictEqual(JSON.stringify(world.state.mapExtent), snapExtent,
    'mapExtent must be byte-identical after double-claim rejection');
  assert.strictEqual(r.nation.territories.length, blocksUsed,
    'nation territories array length must not change after double-claim rejection');
});

// ─── Unit: adjacency enforcement ─────────────────────────────────────────────

test('unit: non-adjacent claim is rejected; adjacent claim succeeds', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'adj', mapBlocks: 20 });
  const r     = world._r('adj');

  ms.initWorld(world.state);

  ms.claim(world, r, 0, 0);   // anchor tile

  // A tile two steps away (not sharing an edge) must be rejected.
  const farResult = ms.claim(world, r, 2, 2);
  assert.strictEqual(farResult.ok, false, 'non-adjacent claim must be rejected');

  // An edge-sharing neighbor must succeed.
  const adjResult = ms.claim(world, r, 1, 0);
  assert.strictEqual(adjResult.ok, true, 'adjacent claim must succeed');
  assert.ok(world.state.territories['1,0'], 'adjacent tile must be owned after claim');
});

// ─── Unit: abandon releases tile and claimable count increases ────────────────

test('unit: abandoning a claimed territory makes it claimable and increases claimable count', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'abd', mapBlocks: 10 });
  const r     = world._r('abd');

  ms.initWorld(world.state);
  ms.claim(world, r, 0, 0);

  const claimableBefore = world.state.mapExtent.generatedCount - countClaimed(world.state);
  const ownedBefore     = r.nation.territories.length;

  const result = ms.abandon(world, r, 0, 0);

  assert.strictEqual(result.ok, true, 'abandon must succeed on own tile');
  assert.strictEqual(world.state.territories['0,0'], undefined,
    'abandoned tile must not be in territories');
  assert.strictEqual(r.nation.territories.length, ownedBefore - 1,
    'nation territories array must shrink by 1 after abandon');

  const claimableAfter = world.state.mapExtent.generatedCount - countClaimed(world.state);
  assert.ok(claimableAfter > claimableBefore,
    `claimable count must increase after abandon (before=${claimableBefore} after=${claimableAfter})`);
  assertFloor(world.state, 'after abandon');
});

// ─── Unit: getStats returns correct arithmetic ────────────────────────────────

test('unit: getStats() returns { claimed, claimable, total } with correct arithmetic', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'stats', mapBlocks: 10 });
  const r     = world._r('stats');

  ms.initWorld(world.state);

  // Before any claim.
  let stats = ms.getStats(world.state);
  assert.strictEqual(stats.claimed,   0,                               'claimed must be 0 at init');
  assert.ok(stats.claimable          >= 10_000,                        'claimable must be ≥ 10 000 at init');
  assert.strictEqual(stats.total,     stats.claimed + stats.claimable, 'total = claimed + claimable at init');

  // After one claim.
  ms.claim(world, r, 0, 0);
  stats = ms.getStats(world.state);
  assert.strictEqual(stats.claimed, 1, 'claimed must be 1 after one claim');
  assert.strictEqual(stats.total, stats.claimed + stats.claimable, 'total = claimed + claimable after claim');

  // Consistency: generatedCount == total.
  assert.strictEqual(stats.total, world.state.mapExtent.generatedCount,
    'total must equal mapExtent.generatedCount');
});

// ─── Unit: extreme coordinate magnitudes ─────────────────────────────────────

test('unit: coordinate magnitudes of ±1 000 000 are supported without error', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'extreme', mapBlocks: 20 });
  const r     = world._r('extreme');

  ms.initWorld(world.state);

  // Claim at origin first, then verify extreme coords don't throw on isGenerated.
  ms.claim(world, r, 0, 0);

  const extremes = [
    [1_000_000, 0], [0, 1_000_000], [-1_000_000, 0], [0, -1_000_000],
    [1_000_000, 1_000_000], [-1_000_000, -1_000_000],
  ];

  for (const [x, y] of extremes) {
    assert.doesNotThrow(
      () => ms.isGenerated(world.state, x, y),
      `isGenerated must not throw for extreme coord (${x},${y})`,
    );
  }

  // Attempting to claim an extreme coordinate (not adjacent to origin) must
  // fail cleanly — not crash — and state must be preserved.
  const snapTerritories = JSON.stringify(world.state.territories);
  const result = ms.claim(world, r, 1_000_000, 1_000_000);
  assert.strictEqual(result.ok, false,
    'non-adjacent extreme-coord claim must be rejected');
  assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
    'territories must be unchanged after rejected extreme-coord claim');
});

// ─── Unit: claimableCount derived correctly ───────────────────────────────────

test('unit: claimableCount() equals generatedCount minus owned count', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'cc', mapBlocks: 10 });
  const r     = world._r('cc');

  ms.initWorld(world.state);

  for (let i = 0; i < 5; i++) {
    const before = ms.claimableCount(world.state);
    if (i === 0) {
      ms.claim(world, r, 0, 0);
    } else {
      const adj = pickAdjacentUnclaimed(world.state, 'cc', mulberry32(i * 7));
      if (adj) ms.claim(world, r, adj[0], adj[1]);
    }
    const after   = ms.claimableCount(world.state);
    const claimed = countClaimed(world.state);

    assert.strictEqual(
      after,
      world.state.mapExtent.generatedCount - claimed,
      `step ${i}: claimableCount must equal generatedCount - claimed`,
    );
  }
});

// ─── Unit: serializeState / restoreState round trip ──────────────────────────

test('unit: serializeState → restoreState produces an identical state shape', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'serial', mapBlocks: 10 });
  const r     = world._r('serial');

  ms.initWorld(world.state);
  ms.claim(world, r, 0, 0);
  ms.claim(world, r, 1, 0);

  const saved    = ms.serializeState(world.state);
  const restored = ms.restoreState(saved);

  assert.deepStrictEqual(
    restored.territories,
    world.state.territories,
    'territories must round-trip through serialize/restore',
  );
  assert.deepStrictEqual(
    restored.mapExtent,
    world.state.mapExtent,
    'mapExtent must round-trip through serialize/restore',
  );
  assertFloor(restored, 'restored state');
});

// ─── Unit: ring growth emits contiguous tiles adjacent to existing tiles ──────

test('unit: ring growth produces tiles contiguous with the existing generated extent', () => {
  const ms    = new MapSystem();
  const world = makeWorld({ nationId: 'ring', mapBlocks: 500 });
  const r     = world._r('ring');

  // Force several expansion cycles by claiming a large sequence.
  ms.initWorld(world.state);
  ms.claim(world, r, 0, 0);

  const rand = mulberry32(0x777);
  for (let i = 0; i < 100; i++) {
    const adj = pickAdjacentUnclaimed(world.state, 'ring', rand);
    if (!adj) break;
    ms.claim(world, r, adj[0], adj[1]);
  }

  // Every owned tile at the boundary should have at least one neighbor that is
  // either owned or inside the generated bounds (i.e., no isolated tile exists).
  const { minX, minY, maxX, maxY } = world.state.mapExtent;

  for (const key of Object.keys(world.state.territories)) {
    const [tx, ty] = key.split(',').map(Number);
    const hasNeighborInBounds = neighbors(tx, ty).some(
      ([nx, ny]) => nx >= minX && nx <= maxX && ny >= minY && ny <= maxY,
    );
    assert.ok(
      hasNeighborInBounds,
      `tile (${tx},${ty}) must have at least one neighbor within generated bounds`,
    );
  }

  assertFloor(world.state, 'after 100-claim ring growth');
});

// ─── Migration unit test: migrateLegacySave preserves territory ownership ─────

test('unit (migration): migrateLegacySave preserves every territory ownership from a mock 51×51 legacy save', () => {
  const ms = new MapSystem();

  // A minimal legacy save object: territories keyed "x,y" → nationId string.
  const legacySave = {
    territories: {
      '0,0':  'nation1',
      '1,0':  'nation2',
      '25,25': 'nation1',
      '50,50': 'nation3',
    },
    nations: {
      nation1: { id: 'nation1', mapBlocks: 10, territories: ['0,0', '25,25'],  zoneQueue: null, zonePending: {}, freeRelocationGranted: false },
      nation2: { id: 'nation2', mapBlocks: 5,  territories: ['1,0'],           zoneQueue: null, zonePending: {}, freeRelocationGranted: false },
      nation3: { id: 'nation3', mapBlocks: 5,  territories: ['50,50'],         zoneQueue: null, zonePending: {}, freeRelocationGranted: false },
    },
  };

  const newWorld = { state: { territories: {}, mapExtent: { minX: 0, minY: 0, maxX: -1, maxY: -1, generatedCount: 0, nextSide: 0 }, mapLoot: {}, mapMigration: null, nations: JSON.parse(JSON.stringify(legacySave.nations)) } };
  const report   = ms.migrateLegacySave(newWorld, newWorld.state, legacySave);

  // Every legacy territory must exist in the new sparse map.
  for (const [key, ownerId] of Object.entries(legacySave.territories)) {
    assert.ok(newWorld.state.territories[key] !== undefined,
      `migrated territory ${key} must exist in new sparse map`);
    assert.strictEqual(newWorld.state.territories[key].ownerId, ownerId,
      `migrated territory ${key} must retain owner ${ownerId}`);
  }

  // Territory counts per nation must be preserved.
  for (const [nationId, nation] of Object.entries(legacySave.nations)) {
    const migratedCount = Object.values(newWorld.state.territories)
      .filter((v) => v.ownerId === nationId).length;
    assert.strictEqual(migratedCount, nation.territories.length,
      `nation ${nationId}: post-migration owned count must equal legacy count`);
  }

  // Migration report must be produced.
  assert.ok(Array.isArray(report) || (report && typeof report === 'object'),
    'migrateLegacySave must return a migration report');

  // The state must be stamped with migration metadata.
  assert.ok(newWorld.state.mapMigration !== null, 'mapMigration metadata must be set after migration');
  assert.ok(newWorld.state.mapMigration.version, 'mapMigration must include a version');
});

// ─── Migration unit test: claimable floor holds after migration ───────────────

test('unit (migration): claimable floor invariant holds after migrateLegacySave', () => {
  const ms = new MapSystem();

  // Build a denser legacy save to exercise floor expansion.
  const territories = {};
  const nations = { nation1: { id: 'nation1', mapBlocks: 100, territories: [], zoneQueue: null, zonePending: {}, freeRelocationGranted: false } };

  for (let x = 0; x < 10; x++) {
    for (let y = 0; y < 10; y++) {
      const key = `${x},${y}`;
      territories[key] = 'nation1';
      nations.nation1.territories.push(key);
    }
  }

  const legacySave = { territories, nations };
  const newWorld   = { state: { territories: {}, mapExtent: { minX: 0, minY: 0, maxX: -1, maxY: -1, generatedCount: 0, nextSide: 0 }, mapLoot: {}, mapMigration: null, nations: JSON.parse(JSON.stringify(nations)) } };

  ms.migrateLegacySave(newWorld, newWorld.state, legacySave);

  assertFloor(newWorld.state, 'after migrateLegacySave with 100 territories');
});

// ─── Migration unit test: second migration is a no-op ─────────────────────────

test('unit (migration): second call to migrateLegacySave is a no-op (idempotence)', () => {
  const ms = new MapSystem();

  const legacySave = {
    territories: { '0,0': 'nation1', '1,0': 'nation1' },
    nations: { nation1: { id: 'nation1', mapBlocks: 5, territories: ['0,0', '1,0'], zoneQueue: null, zonePending: {}, freeRelocationGranted: false } },
  };

  const newWorld = { state: { territories: {}, mapExtent: { minX: 0, minY: 0, maxX: -1, maxY: -1, generatedCount: 0, nextSide: 0 }, mapLoot: {}, mapMigration: null, nations: JSON.parse(JSON.stringify(legacySave.nations)) } };

  ms.migrateLegacySave(newWorld, newWorld.state, legacySave);
  const snapAfterFirst = JSON.stringify(newWorld.state.territories);
  const extentAfterFirst = JSON.stringify(newWorld.state.mapExtent);

  // Run migration a second time.
  ms.migrateLegacySave(newWorld, newWorld.state, legacySave);
  const snapAfterSecond  = JSON.stringify(newWorld.state.territories);
  const extentAfterSecond = JSON.stringify(newWorld.state.mapExtent);

  assert.strictEqual(snapAfterSecond, snapAfterFirst,
    'territories must be identical after a second migration run (idempotence)');
  assert.strictEqual(extentAfterSecond, extentAfterFirst,
    'mapExtent must be identical after a second migration run (idempotence)');
});

// ─── Migration unit test: migrated nation gets Conservation queue + 0 free relocations ──

test('unit (migration): every migrated nation gets a 5-slot Conservation queue and freeRelocation=0', () => {
  const ms = new MapSystem();

  const legacySave = {
    territories: { '0,0': 'n1', '5,5': 'n2' },
    nations: {
      n1: { id: 'n1', mapBlocks: 5, territories: ['0,0'], zoneQueue: null, zonePending: {}, freeRelocationGranted: false },
      n2: { id: 'n2', mapBlocks: 5, territories: ['5,5'], zoneQueue: null, zonePending: {}, freeRelocationGranted: false },
    },
  };

  const newWorld = { state: { territories: {}, mapExtent: { minX: 0, minY: 0, maxX: -1, maxY: -1, generatedCount: 0, nextSide: 0 }, mapLoot: {}, mapMigration: null, nations: JSON.parse(JSON.stringify(legacySave.nations)) } };

  ms.migrateLegacySave(newWorld, newWorld.state, legacySave);

  for (const nation of Object.values(newWorld.state.nations)) {
    // Zone must be Conservation on every migrated territory.
    const ownedKeys = Object.entries(newWorld.state.territories)
      .filter(([, v]) => v.ownerId === nation.id)
      .map(([k]) => k);

    for (const key of ownedKeys) {
      assert.strictEqual(newWorld.state.territories[key].zone, 'Conservation',
        `migrated territory ${key} of nation ${nation.id} must have Conservation zone`);
    }

    // zoneQueue must be exactly 5 Conservation slots.
    assert.ok(Array.isArray(nation.zoneQueue), `nation ${nation.id} must have a zoneQueue array after migration`);
    assert.strictEqual(nation.zoneQueue.length, 5,
      `nation ${nation.id} zoneQueue must have exactly 5 slots after migration`);
    for (const slot of nation.zoneQueue) {
      assert.strictEqual(slot, 'Conservation',
        `nation ${nation.id} zoneQueue slot must be Conservation after migration`);
    }

    // freeRelocation must be 0 for migrated nations.
    assert.strictEqual(nation.freeRelocation, 0,
      `nation ${nation.id} must have freeRelocation=0 after migration (Req 11.3)`);
  }
});

// ─── Task 9.2 prerequisite fix: claim draws zone from queue front ─────────────

test('unit (Task 9.2 fix): claim assigns the zone-queue head and shifts the queue (Req 3.3, 9.8)', () => {
  const { MapSystem } = require('../server/world/world-map.js');
  const ms = new MapSystem();
  const world = makeWorld();
  ms.initWorld(world.state);

  const nation = world.state.nations.n1;
  nation.zoneQueue = ['Military', 'Industrial', 'Commercial', 'Residential', 'Conservation'];

  const r = world._r('n1');
  const first = ms.claim(world, r, 0, 0);
  assert.strictEqual(first.ok, true, `first claim must succeed; got ${JSON.stringify(first)}`);
  assert.strictEqual(world.state.territories['0,0'].zone, 'Military',
    'claimed territory zone must be the queue head');
  assert.deepStrictEqual(nation.zoneQueue,
    ['Industrial', 'Commercial', 'Residential', 'Conservation', 'Conservation'],
    'queue head consumed, Conservation appended, length stays 5');

  const second = ms.claim(world, r, 1, 0);
  assert.strictEqual(second.ok, true, `adjacent claim must succeed; got ${JSON.stringify(second)}`);
  assert.strictEqual(world.state.territories['1,0'].zone, 'Industrial',
    'second claim draws the new queue head');
});

test('unit (Task 9.2 fix): claim by a nation with no zoneQueue initializes 5×Conservation and zones Conservation (Req 3.2, 4.2)', () => {
  const { MapSystem } = require('../server/world/world-map.js');
  const ms = new MapSystem();
  const world = makeWorld();
  ms.initWorld(world.state);

  const nation = world.state.nations.n1;
  nation.zoneQueue = null;

  const result = ms.claim(world, world._r('n1'), 0, 0);
  assert.strictEqual(result.ok, true, `claim must succeed; got ${JSON.stringify(result)}`);
  assert.strictEqual(world.state.territories['0,0'].zone, 'Conservation');
  assert.deepStrictEqual(nation.zoneQueue,
    ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    'missing queue normalized to exactly 5 Conservation slots');
});
