'use strict';

/**
 * Task 5.1 — TDD tests for MoveSystem (server/world-move.js).
 *
 * server/world-move.js does NOT exist yet — these tests are written first and
 * will fail until task 5.2 implements MoveSystem. The require() line is left
 * commented out per the task instructions.
 *
 * Covers:
 *   Property 10  : Relocation transaction (Reqs 8.1–8.8)
 *   Property 10b : Free relocation consumed exactly once (Reqs 8.1, 8.2)
 *   Unit tests   : free relocation path, token relocation path, insufficient tokens,
 *                  target occupied, loot cleanup on abandoned tiles, loot on target
 *                  tile unaffected, refund identity, zone queue consumed
 *
 * State shape for tests:
 *   nation on r.nation:
 *     { id, mapBlocks, territories: ['x,y', ...], zoneQueue: [...], zonePending: {},
 *       freeRelocation: 0 | 1, freeRelocationGranted: true,
 *       tokens: 0 }   ← move-token count
 *   world.state.mapLoot[lootId]: { ownerId, territoryKey, type, ... }
 *   world.state.territories['x,y']: { ownerId, zone, claimedTurn }
 *
 * Style: node:test + node:assert/strict, deterministic PRNG (mulberry32), standalone.
 * Run standalone: node tests/world-move.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 10 : Relocation transaction
 * Property 10b: Free relocation consumed exactly once
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

// MoveSystem is implemented in server/world-move.js (task 5.2).
const { MoveSystem } = require('../server/world/world-move.js');

// ─── Deterministic PRNG (mulberry32 — repo convention) ────────────────────────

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

// ─── World / nation helpers ───────────────────────────────────────────────────

/**
 * Build a minimal in-memory world suitable for MoveSystem calls.
 *
 * @param {object} opts
 * @param {string}   opts.nationId
 * @param {number}   opts.mapBlocks       - total land blocks owned
 * @param {string[]} opts.existingKeys    - "x,y" keys already owned by this nation
 * @param {number}   opts.freeRelocation  - 0 or 1
 * @param {number}   opts.tokens          - move token count
 * @param {string[]} opts.zoneQueue       - exactly 5 zone-type strings
 */
function makeWorld({
  nationId          = 'n1',
  mapBlocks         = 10,
  existingKeys      = ['0,0'],
  freeRelocation    = 0,
  tokens            = 0,
  zoneQueue         = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'],
} = {}) {
  // Seed the territories sparse map with the nation's current tiles.
  const territories = {};
  for (const key of existingKeys) {
    territories[key] = { ownerId: nationId, zone: 'Conservation', claimedTurn: 0 };
  }

  const nation = {
    id:                    nationId,
    mapBlocks,
    territories:           existingKeys.slice(),   // string[] "x,y"
    zoneQueue:             zoneQueue.slice(),
    zonePending:           {},
    freeRelocation,
    freeRelocationGranted: true,                   // already claimed initial territory
    tokens,                                        // move-token balance
  };

  // Minimal generated extent: cover all existing keys plus the default target area.
  const xs = existingKeys.map((k) => Number(k.split(',')[0]));
  const ys = existingKeys.map((k) => Number(k.split(',')[1]));
  const minX = Math.min(0, ...xs);
  const minY = Math.min(0, ...ys);
  const maxX = Math.max(100, ...xs);   // wide enough for test targets
  const maxY = Math.max(100, ...ys);
  const generatedCount = (maxX - minX + 1) * (maxY - minY + 1);

  const world = {
    state: {
      day:          0,
      territories,
      mapExtent:    { minX, minY, maxX, maxY, generatedCount, nextSide: 0 },
      mapLoot:      {},
      mapMigration: null,
      nations:      { [nationId]: nation },
    },
    _r(id) {
      const n = this.state.nations[id];
      return { nation: n, player: { getSkillValue: () => 0 } };
    },
  };

  return world;
}

/** Seed Map_Loot entries onto a set of territory keys for the given nation. */
function seedLoot(world, nationId, keys) {
  const ids = [];
  for (let i = 0; i < keys.length; i++) {
    const lootId = `loot_${nationId}_${i}`;
    const key    = keys[i];
    const [x, y] = key.split(',').map(Number);
    world.state.mapLoot[lootId] = {
      lootId,
      type:          'key1',
      category:      'key',
      resource:      null,
      quantity:      1,
      ownerId:       nationId,
      territoryKey:  key,
      x, y,
      spawnTurn:     0,
    };
    ids.push(lootId);
  }
  return ids;
}

/** Count owned tiles across the full state for a given nation. */
function countOwned(state, nationId) {
  return Object.values(state.territories).filter((t) => t.ownerId === nationId).length;
}

/** Count loot entries belonging to a given nation. */
function countLoot(state, nationId) {
  return Object.values(state.mapLoot).filter((l) => l.ownerId === nationId).length;
}

// ─── Property 10: Relocation transaction ─────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 10: Relocation transaction** — completed relocation leaves exactly 1 owned territory, prior territories claimable, unplaced blocks = mapBlocks − 1, new zone from queue head, mover\'s loot removed (Validates: Requirements 8.1–8.8)', () => {
  const outerRand = mulberry32(0xA100);
  const ms = new MoveSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed      = randInt(outerRand, 1, 0xFFFFFF);
    const rand      = mulberry32(seed);
    const nationId  = `rel_${iter}`;

    // Build a nation with 1–5 existing territories and a known zone queue.
    const territoryCount = randInt(rand, 1, 5);
    const existingKeys   = [];
    for (let i = 0; i < territoryCount; i++) {
      existingKeys.push(`${i},0`);
    }
    const mapBlocks = territoryCount + randInt(rand, 1, 5);  // always ≥ territories

    // Queue head is deterministic so we can verify post-relocation zone.
    const zoneTypes = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];
    const queueHead = zoneTypes[iter % zoneTypes.length];
    const zoneQueue = [queueHead, 'Conservation', 'Conservation', 'Conservation', 'Conservation'];

    const world = makeWorld({
      nationId,
      mapBlocks,
      existingKeys,
      freeRelocation: 1,   // use free move for this property
      tokens: 0,
      zoneQueue,
    });
    const r = world._r(nationId);

    // Seed some loot on the existing tiles.
    const lootIds = seedLoot(world, nationId, existingKeys);
    assert.strictEqual(Object.keys(world.state.mapLoot).length, lootIds.length,
      `iter=${iter}: loot seeding must work before relocation`);

    // Pick a target that is generated and unclaimed.
    const targetX = randInt(rand, 50, 90);
    const targetY = randInt(rand, 50, 90);
    const targetKey = `${targetX},${targetY}`;

    const result = ms.relocate(world, r, targetX, targetY);

    assert.strictEqual(result.ok, true,
      `iter=${iter}: relocate must succeed; reason=${result.reason}`);

    // Exactly 1 territory owned after relocation.
    assert.strictEqual(r.nation.territories.length, 1,
      `iter=${iter}: nation must own exactly 1 territory after relocation`);

    // The owned territory is the target.
    assert.strictEqual(r.nation.territories[0], targetKey,
      `iter=${iter}: nation.territories[0] must equal targetKey`);

    // State also reflects single ownership.
    assert.strictEqual(countOwned(world.state, nationId), 1,
      `iter=${iter}: state.territories must have exactly 1 entry for this nation`);
    assert.ok(world.state.territories[targetKey] !== undefined,
      `iter=${iter}: targetKey must exist in state.territories`);
    assert.strictEqual(world.state.territories[targetKey].ownerId, nationId,
      `iter=${iter}: targetKey must be owned by relocating nation`);

    // All prior territories are released (absent from state.territories).
    for (const oldKey of existingKeys) {
      assert.strictEqual(world.state.territories[oldKey], undefined,
        `iter=${iter}: old territory ${oldKey} must be absent after relocation`);
    }

    // Refund identity: unplaced = mapBlocks − 1 (owns exactly 1 territory).
    const unplaced = r.nation.mapBlocks - r.nation.territories.length;
    assert.strictEqual(unplaced, r.nation.mapBlocks - 1,
      `iter=${iter}: unplaced blocks must equal mapBlocks − 1 (got unplaced=${unplaced})`);

    // Mover's Map_Loot on abandoned tiles must be removed.
    assert.strictEqual(countLoot(world.state, nationId), 0,
      `iter=${iter}: all nation loot on abandoned tiles must be removed`);

    // New territory's zone must come from the queue head.
    assert.strictEqual(world.state.territories[targetKey].zone, queueHead,
      `iter=${iter}: new territory zone must equal queue head (${queueHead})`);

    // Queue must have shifted: its length is still 5 and old head is gone.
    assert.strictEqual(r.nation.zoneQueue.length, 5,
      `iter=${iter}: zoneQueue must remain exactly 5 slots after relocation`);
    // The tail must be Conservation (the auto-refill slot).
    assert.strictEqual(r.nation.zoneQueue[4], 'Conservation',
      `iter=${iter}: zoneQueue tail must be Conservation after queue consume`);
  }
});

// ─── Property 10b: Free relocation consumed exactly once ─────────────────────

test('**Feature: dynamic-map-world-rework, Property 10b: Free relocation consumed exactly once** — free relocation becomes 0 after use; subsequent relocation requires a token (Validates: Requirements 8.1, 8.2, 8.3, 8.4)', () => {
  const outerRand = mulberry32(0xA10B);
  const ms = new MoveSystem();

  for (let iter = 0; iter < 50; iter++) {
    const seed     = randInt(outerRand, 1, 0xFFFFFF);
    const rand     = mulberry32(seed);
    const nationId = `frel_${iter}`;

    const mapBlocks    = randInt(rand, 3, 10);
    const existingKeys = ['0,0', '1,0'];  // start with 2 tiles

    const world = makeWorld({
      nationId,
      mapBlocks,
      existingKeys,
      freeRelocation: 1,  // has the free move
      tokens: 1,          // also has 1 token for the second relocation
      zoneQueue: ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    });
    const r = world._r(nationId);

    assert.strictEqual(r.nation.freeRelocation, 1,
      `iter=${iter}: freeRelocation must be 1 before first relocation`);

    // ── First relocation: consumes the free move, no token deduction ───────
    const target1X = randInt(rand, 50, 70);
    const target1Y = randInt(rand, 50, 70);
    const result1  = ms.relocate(world, r, target1X, target1Y);

    assert.strictEqual(result1.ok, true,
      `iter=${iter}: first relocation must succeed; reason=${result1.reason}`);
    assert.strictEqual(r.nation.freeRelocation, 0,
      `iter=${iter}: freeRelocation must be 0 after using the free move`);

    // Token count must NOT have changed.
    assert.strictEqual(r.nation.tokens, 1,
      `iter=${iter}: token count must be unchanged after using free relocation`);

    // ── Second relocation: must consume exactly 1 token ───────────────────
    // Need a different target (not the current tile).
    const target2X = randInt(rand, 71, 90);
    const target2Y = randInt(rand, 71, 90);
    const tokensBefore = r.nation.tokens;
    const result2  = ms.relocate(world, r, target2X, target2Y);

    assert.strictEqual(result2.ok, true,
      `iter=${iter}: second relocation must succeed with token; reason=${result2.reason}`);
    assert.strictEqual(r.nation.tokens, tokensBefore - 1,
      `iter=${iter}: exactly 1 token must be consumed on second relocation`);
    assert.strictEqual(r.nation.freeRelocation, 0,
      `iter=${iter}: freeRelocation must remain 0 after second relocation`);

    // ── Third relocation attempt: no free move, no tokens → rejected ──────
    const target3X = randInt(rand, 10, 30);
    const target3Y = randInt(rand, 10, 30);
    const snapTerritories = JSON.stringify(world.state.territories);
    const snapTokens      = r.nation.tokens;
    const result3  = ms.relocate(world, r, target3X, target3Y);

    assert.strictEqual(result3.ok, false,
      `iter=${iter}: third relocation with 0 tokens and no free move must be rejected`);
    assert.ok(result3.reason && result3.reason.length > 0,
      `iter=${iter}: rejection must carry a reason string`);
    assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
      `iter=${iter}: territories must be unchanged after rejected relocation`);
    assert.strictEqual(r.nation.tokens, snapTokens,
      `iter=${iter}: tokens must be unchanged after rejected relocation`);
  }
});

// ─── Unit: free relocation path ──────────────────────────────────────────────

test('unit: nation with freeRelocation=1 can relocate without a token; freeRelocation becomes 0', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'free1',
    mapBlocks:      5,
    existingKeys:   ['0,0', '1,0'],
    freeRelocation: 1,
    tokens:         0,
    zoneQueue:      ['Industrial', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });
  const r = world._r('free1');

  assert.strictEqual(r.nation.freeRelocation, 1, 'freeRelocation must be 1 before move');
  assert.strictEqual(r.nation.tokens, 0, 'tokens must be 0 before move');

  const result = ms.relocate(world, r, 50, 50);

  assert.strictEqual(result.ok, true, `relocate must succeed; reason=${result.reason}`);
  assert.strictEqual(r.nation.freeRelocation, 0, 'freeRelocation must be 0 after using it');
  assert.strictEqual(r.nation.tokens, 0, 'token count must be unchanged (free move used)');
  assert.strictEqual(r.nation.territories.length, 1, 'must own exactly 1 territory after relocation');
  assert.strictEqual(r.nation.territories[0], '50,50', 'owned tile must be the target');
  assert.strictEqual(world.state.territories['50,50'].ownerId, 'free1', 'target tile owner must be the nation');
  assert.strictEqual(world.state.territories['0,0'], undefined, 'old tile must be absent');
  assert.strictEqual(world.state.territories['1,0'], undefined, 'old tile must be absent');
});

// ─── Unit: token relocation path ─────────────────────────────────────────────

test('unit: nation with freeRelocation=0 and 1 token relocates; token decrements by 1; no cooldown side-effect', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'tok1',
    mapBlocks:      5,
    existingKeys:   ['0,0'],
    freeRelocation: 0,
    tokens:         1,
    zoneQueue:      ['Residential', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });
  const r = world._r('tok1');

  const result = ms.relocate(world, r, 60, 60);

  assert.strictEqual(result.ok, true, `token relocation must succeed; reason=${result.reason}`);
  assert.strictEqual(r.nation.tokens, 0, 'token must be decremented by exactly 1');
  assert.strictEqual(r.nation.freeRelocation, 0, 'freeRelocation must remain 0');
  assert.strictEqual(r.nation.territories.length, 1, 'must own exactly 1 territory');
  assert.strictEqual(r.nation.territories[0], '60,60', 'owned tile must be the target');
});

// ─── Unit: insufficient tokens ───────────────────────────────────────────────

test('unit: nation with freeRelocation=0 and 0 tokens: relocation rejected; state unchanged', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'notok',
    mapBlocks:      5,
    existingKeys:   ['0,0', '1,0'],
    freeRelocation: 0,
    tokens:         0,
    zoneQueue:      ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });
  const r = world._r('notok');

  const snapTerritories  = JSON.stringify(world.state.territories);
  const snapNationTerr   = r.nation.territories.slice();
  const snapTokens       = r.nation.tokens;
  const snapFree         = r.nation.freeRelocation;

  const result = ms.relocate(world, r, 50, 50);

  assert.strictEqual(result.ok, false, 'relocation must be rejected with 0 tokens');
  assert.ok(typeof result.reason === 'string' && result.reason.length > 0,
    'rejection must carry a reason string');

  // State entirely unchanged.
  assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
    'state.territories must be byte-identical after rejection');
  assert.deepStrictEqual(r.nation.territories, snapNationTerr,
    'nation.territories must be unchanged after rejection');
  assert.strictEqual(r.nation.tokens, snapTokens,
    'tokens must be unchanged after rejection');
  assert.strictEqual(r.nation.freeRelocation, snapFree,
    'freeRelocation must be unchanged after rejection');
  // Target tile must not have been created.
  assert.strictEqual(world.state.territories['50,50'], undefined,
    'target tile must not appear in state after rejection');
});

// ─── Unit: target occupied ───────────────────────────────────────────────────

test('unit: relocation target already owned by another nation is rejected; relocating nation unchanged', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'mover',
    mapBlocks:      5,
    existingKeys:   ['0,0'],
    freeRelocation: 1,
    tokens:         0,
    zoneQueue:      ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });

  // Add a second nation that owns the target tile.
  const targetKey = '50,50';
  world.state.territories[targetKey] = { ownerId: 'blocker', zone: 'Military', claimedTurn: 0 };
  world.state.nations['blocker'] = {
    id: 'blocker', mapBlocks: 5, territories: [targetKey],
    zoneQueue: ['Conservation','Conservation','Conservation','Conservation','Conservation'],
    zonePending: {}, freeRelocation: 0, freeRelocationGranted: true, tokens: 0,
  };

  const r = world._r('mover');
  const snapMoverTerr   = r.nation.territories.slice();
  const snapMoverFree   = r.nation.freeRelocation;
  const snapTerritories = JSON.stringify(world.state.territories);

  const result = ms.relocate(world, r, 50, 50);

  assert.strictEqual(result.ok, false, 'relocation onto occupied target must be rejected');
  assert.ok(typeof result.reason === 'string' && result.reason.length > 0,
    'rejection must carry a reason string');
  assert.deepStrictEqual(r.nation.territories, snapMoverTerr,
    'mover territories must be unchanged');
  assert.strictEqual(r.nation.freeRelocation, snapMoverFree,
    'freeRelocation must be unchanged after rejection');
  assert.strictEqual(JSON.stringify(world.state.territories), snapTerritories,
    'state.territories must be byte-identical after rejection');
});

// ─── Unit: loot cleanup on abandoned tiles ────────────────────────────────────

test('unit: loot on old territories is removed after successful relocation', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'lootmv',
    mapBlocks:      5,
    existingKeys:   ['0,0', '1,0', '2,0'],
    freeRelocation: 1,
    tokens:         0,
    zoneQueue:      ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });
  const r = world._r('lootmv');

  // Seed 3 loot entries on the existing tiles.
  const lootIds = seedLoot(world, 'lootmv', ['0,0', '1,0', '2,0']);
  assert.strictEqual(Object.keys(world.state.mapLoot).length, 3,
    '3 loot entries must exist before relocation');

  const result = ms.relocate(world, r, 50, 50);

  assert.strictEqual(result.ok, true, `relocate must succeed; reason=${result.reason}`);

  // All nation loot on abandoned tiles must be gone.
  assert.strictEqual(countLoot(world.state, 'lootmv'), 0,
    'all nation loot must be removed after relocation');
  for (const lootId of lootIds) {
    assert.strictEqual(world.state.mapLoot[lootId], undefined,
      `loot entry ${lootId} must be absent after relocation`);
  }
});

// ─── Unit: loot on target tile (other nation) is unaffected ──────────────────

test('unit: Map_Loot on the target tile belonging to another nation is not removed by relocation', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'nomove',
    mapBlocks:      5,
    existingKeys:   ['0,0'],
    freeRelocation: 1,
    tokens:         0,
    zoneQueue:      ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });
  const r = world._r('nomove');

  // Place loot on the target tile belonging to a different nation.
  const targetX = 50, targetY = 50;
  const targetKey = `${targetX},${targetY}`;
  const foreignLootId = 'foreign_loot_1';
  world.state.mapLoot[foreignLootId] = {
    lootId:       foreignLootId,
    type:         'chest1',
    category:     'chest',
    resource:     null,
    quantity:     1,
    ownerId:      'otherNation',
    territoryKey: targetKey,
    x: targetX,
    y: targetY,
    spawnTurn:    0,
  };

  const result = ms.relocate(world, r, targetX, targetY);

  assert.strictEqual(result.ok, true, `relocate must succeed; reason=${result.reason}`);

  // The foreign loot on the target tile must NOT have been removed.
  assert.ok(world.state.mapLoot[foreignLootId] !== undefined,
    'foreign loot on the target tile must not be removed by relocating nation');
  assert.strictEqual(world.state.mapLoot[foreignLootId].ownerId, 'otherNation',
    'foreign loot ownerId must be unchanged');
});

// ─── Unit: refund identity ────────────────────────────────────────────────────

test('unit: nation with 5 territories and 7 mapBlocks; after relocation territories.length===1 and mapBlocks-territories.length===6', () => {
  const ms    = new MoveSystem();
  const world = makeWorld({
    nationId:       'refund',
    mapBlocks:      7,
    existingKeys:   ['0,0', '1,0', '2,0', '3,0', '4,0'],
    freeRelocation: 1,
    tokens:         0,
    zoneQueue:      ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
  });
  const r = world._r('refund');

  assert.strictEqual(r.nation.territories.length, 5, 'must start with 5 territories');
  assert.strictEqual(r.nation.mapBlocks, 7, 'must start with 7 mapBlocks');

  const result = ms.relocate(world, r, 50, 50);

  assert.strictEqual(result.ok, true, `relocate must succeed; reason=${result.reason}`);
  assert.strictEqual(r.nation.territories.length, 1,
    'nation must own exactly 1 territory after relocation');
  assert.strictEqual(r.nation.mapBlocks - r.nation.territories.length, 6,
    'mapBlocks (7) − territories.length (1) must equal 6 unplaced blocks');
});

// ─── Unit: zone queue consumed on relocation ──────────────────────────────────

test('unit: relocation assigns the zone at the head of zoneQueue to the new territory', () => {
  const ms = new MoveSystem();

  const queueHeads = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

  for (let i = 0; i < queueHeads.length; i++) {
    const queueHead = queueHeads[i];
    const world = makeWorld({
      nationId:       `zq_${i}`,
      mapBlocks:      5,
      existingKeys:   ['0,0'],
      freeRelocation: 1,
      tokens:         0,
      zoneQueue:      [queueHead, 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    });
    const r = world._r(`zq_${i}`);

    const result = ms.relocate(world, r, 50 + i, 50);

    assert.strictEqual(result.ok, true, `relocate must succeed for queueHead=${queueHead}`);

    const targetKey = `${50 + i},50`;
    assert.strictEqual(world.state.territories[targetKey].zone, queueHead,
      `new territory zone must equal queue head '${queueHead}'`);

    // Queue must have shifted: length still 5, old head consumed, Conservation appended.
    assert.strictEqual(r.nation.zoneQueue.length, 5,
      `zoneQueue must remain 5 slots after relocation (queueHead=${queueHead})`);
    assert.strictEqual(r.nation.zoneQueue[4], 'Conservation',
      `zoneQueue[4] must be Conservation after consume (queueHead=${queueHead})`);

    // The consumed head must no longer be at position 0 (unless second slot was also that type).
    // We can confirm the queue shifted by checking slot[0] is now what was slot[1] = Conservation.
    assert.strictEqual(r.nation.zoneQueue[0], 'Conservation',
      `zoneQueue[0] must be the old slot[1] = Conservation after shift`);
  }
});
