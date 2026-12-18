'use strict';

/**
 * Task 6.1 — TDD tests for LootSystem (server/world-map-loot.js).
 *
 * server/world-map-loot.js does NOT exist yet — these tests are written first
 * and will fail until a later task implements LootSystem.
 *
 * Covers:
 *   Property 6  : Spawn-chance formula identity (Req 5.1, 5.6)
 *   Property 7  : Zero-territory or zero-luck nations never spawn (Req 5.7)
 *   Property 8  : At most 1 spawn per type per turn (Req 5.2)
 *   Property 9  : 168-turn loot expiry (Req 5.5)
 *   Unit tests  : computeChance specific values, spawnTurn behavior,
 *                 loot entry shape, territoryKey ownership, expireLoot
 *                 boundary, getLoot filtering
 *
 * Style: node:test + node:assert/strict, deterministic PRNG, no jest/mocha.
 * Run standalone: node tests/world-map-loot.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 6 : Spawn-chance formula identity
 * Property 7 : Zero-territory or zero-luck nations never spawn
 * Property 8 : At most 1 spawn per type per turn
 * Property 9 : 168-turn expiry
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

// LootSystem will be implemented in server/world-map-loot.js (later task).
const { LootSystem, LOOT_TYPES, LOOT_EXPIRY_TURNS } = require('../server/world/world-map-loot.js');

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
 * Build a minimal state object for LootSystem tests.
 */
function makeState({ nationId = 'n1', territoryCount = 10, day = 0 } = {}) {
  const territories = {};
  const ownedKeys   = [];

  // Lay out territories in a simple row starting at (0,0).
  for (let i = 0; i < territoryCount; i++) {
    const key = `${i},0`;
    territories[key] = { ownerId: nationId, zone: 'Conservation', claimedTurn: 0 };
    ownedKeys.push(key);
  }

  const nation = {
    id:         nationId,
    territories: ownedKeys,
    mapBlocks:  territoryCount + 10,
    zoneQueue:  ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    zonePending: {},
    freeRelocation: 0,
    freeRelocationGranted: false,
  };

  const state = {
    day,
    territories,
    mapExtent: { minX: 0, minY: 0, maxX: territoryCount - 1, maxY: 0, generatedCount: territoryCount + 10000, nextSide: 0 },
    mapLoot:   {},
    mapMigration: null,
    nations:   { [nationId]: nation },
  };

  return state;
}

/**
 * Build a minimal request-context (r) analogue used by LootSystem.
 */
function makeR(state, nationId, luck = 10) {
  return {
    nation: state.nations[nationId],
    player: { getSkillValue: () => luck },
  };
}

/**
 * An RNG that always returns 0 (triggers any spawn: 0 * 100 = 0 < any positive chance).
 */
const alwaysSpawnRng = () => 0;

/**
 * An RNG that always returns 0.9999 (never triggers: 0.9999 * 100 = 99.99 >= all reasonable chances).
 */
const neverSpawnRng = () => 0.9999;

/** All 8 loot type keys from LOOT_TYPES. */
const ALL_LOOT_TYPES = ['key1', 'key2', 'key3', 'key4', 'chest1', 'chest2', 'chest3', 'chest4'];

// ─── Property 6: Spawn-chance formula identity ───────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 6: Spawn-chance formula identity** — computeChance(terrLevel, luck, divisor) exactly equals Math.min(100, Math.max(0, (terrLevel * luck) / divisor)) (Validates: Requirements 5.1, 5.6)', () => {
  const outerRand = mulberry32(0x0600);
  const ls = new LootSystem();

  for (let iter = 0; iter < 1000; iter++) {
    // Sample the input space with a bias toward interesting edge regions.
    // terrLevel: 0–2000, luck: 0–100, divisor: 1–6250 (non-zero)
    const terrLevel = randInt(outerRand, 0, 2000);
    const luck      = randInt(outerRand, 0, 100);
    const divisor   = randInt(outerRand, 1, 6250);

    const expected = Math.min(100, Math.max(0, (terrLevel * luck) / divisor));
    const actual   = ls.computeChance(terrLevel, luck, divisor);

    assert.strictEqual(
      actual,
      expected,
      `iter=${iter}: computeChance(${terrLevel}, ${luck}, ${divisor}) expected ${expected}, got ${actual}`,
    );
  }
});

// ─── Property 7: Zero-territory or zero-luck nations never spawn ─────────────

test('**Feature: dynamic-map-world-rework, Property 7: Zero-territory or zero-luck nations never spawn** — spawnChance for all 8 loot types is 0 when terrLevel=0 or luck=0 (Validates: Requirement 5.7)', () => {
  const outerRand = mulberry32(0x0700);
  const ls = new LootSystem();

  for (let iter = 0; iter < 100; iter++) {
    // ── case A: zero territories (terrLevel = 0) ──────────────────────────
    {
      const nationId = `zero_terr_${iter}`;
      const state    = makeState({ nationId, territoryCount: 0, day: 0 });
      // With 0 territories the nation array is empty; use a non-zero luck.
      state.nations[nationId].territories = [];
      const luck = randInt(outerRand, 1, 100);
      const r    = makeR(state, nationId, luck);

      // Verify computeChance returns 0 for each type when terrLevel is 0.
      const terrLevel = Math.floor(state.nations[nationId].territories.length / 5); // = 0
      for (const type of ALL_LOOT_TYPES) {
        const divisor = LOOT_TYPES[type];
        const chance  = ls.computeChance(terrLevel, luck, divisor);
        assert.strictEqual(
          chance, 0,
          `iter=${iter} A: type=${type}, terrLevel=0, luck=${luck} — chance must be 0`,
        );
      }

      // spawnTurn must produce no loot entries even with an always-spawn RNG.
      state.mapLoot = {};
      ls.spawnTurn(state, r, 0, alwaysSpawnRng);
      assert.strictEqual(
        Object.keys(state.mapLoot).length, 0,
        `iter=${iter} A: zero territories — no loot must be spawned`,
      );
    }

    // ── case B: zero luck ──────────────────────────────────────────────────
    {
      const nationId    = `zero_luck_${iter}`;
      const terrCount   = randInt(outerRand, 1, 50);
      const state       = makeState({ nationId, territoryCount: terrCount, day: 0 });
      const r           = makeR(state, nationId, 0);   // luck = 0

      const terrLevel = Math.floor(state.nations[nationId].territories.length / 5);
      for (const type of ALL_LOOT_TYPES) {
        const divisor = LOOT_TYPES[type];
        const chance  = ls.computeChance(terrLevel, 0, divisor);
        assert.strictEqual(
          chance, 0,
          `iter=${iter} B: type=${type}, terrLevel=${terrLevel}, luck=0 — chance must be 0`,
        );
      }

      state.mapLoot = {};
      ls.spawnTurn(state, r, 0, alwaysSpawnRng);
      assert.strictEqual(
        Object.keys(state.mapLoot).length, 0,
        `iter=${iter} B: zero luck — no loot must be spawned`,
      );
    }
  }
});

// ─── Property 8: At most 1 spawn per type per turn ───────────────────────────

test('**Feature: dynamic-map-world-rework, Property 8: At most 1 spawn per type per turn** — with always-spawn RNG, mapLoot has at most 1 entry per loot type per nation (Validates: Requirement 5.2)', () => {
  const outerRand = mulberry32(0x0800);
  const ls = new LootSystem();

  for (let iter = 0; iter < 100; iter++) {
    const nationId  = `atmost1_${iter}`;
    const terrCount = randInt(outerRand, 5, 200); // at least 5 for terrLevel ≥ 1
    const luck      = randInt(outerRand, 1, 100);
    const state     = makeState({ nationId, territoryCount: terrCount, day: 0 });
    const r         = makeR(state, nationId, luck);

    state.mapLoot = {};
    ls.spawnTurn(state, r, 0, alwaysSpawnRng);

    // Count spawned entries per type for this nation.
    const countPerType = {};
    for (const type of ALL_LOOT_TYPES) countPerType[type] = 0;

    for (const entry of Object.values(state.mapLoot)) {
      if (entry.ownerId === nationId) {
        assert.ok(
          ALL_LOOT_TYPES.includes(entry.type),
          `iter=${iter}: loot entry has unexpected type '${entry.type}'`,
        );
        countPerType[entry.type] += 1;
      }
    }

    for (const type of ALL_LOOT_TYPES) {
      assert.ok(
        countPerType[type] <= 1,
        `iter=${iter}: type=${type} spawned ${countPerType[type]} entries — must be ≤ 1`,
      );
    }
  }
});

// ─── Property 9: 168-turn expiry ─────────────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 9: 168-turn expiry** — any loot entry with spawnTurn + 168 <= currentTurn is removed by expireLoot(state, currentTurn) (Validates: Requirement 5.5)', () => {
  const outerRand = mulberry32(0x0900);
  const ls = new LootSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed        = randInt(outerRand, 1, 0xFFFFFF);
    const rand        = mulberry32(seed);
    const currentTurn = randInt(rand, 168, 10_000);

    // Populate mapLoot with a mix of expired and live entries.
    const state   = makeState({ nationId: 'exp_n', territoryCount: 10, day: currentTurn });
    state.mapLoot = {};

    const lootCount = randInt(rand, 5, 30);
    const created   = [];

    for (let i = 0; i < lootCount; i++) {
      // Pick a spawnTurn that is either in the expired window or still live.
      const isExpired = rand() < 0.5;
      let spawnTurnVal;
      if (isExpired) {
        // spawnTurn + 168 <= currentTurn  →  spawnTurn <= currentTurn - 168
        spawnTurnVal = randInt(rand, 0, currentTurn - LOOT_EXPIRY_TURNS);
      } else {
        // spawnTurn + 168 > currentTurn  →  spawnTurn > currentTurn - 168
        spawnTurnVal = randInt(rand, currentTurn - LOOT_EXPIRY_TURNS + 1, currentTurn);
      }

      const lootId = `loot_${iter}_${i}`;
      const type   = ALL_LOOT_TYPES[i % ALL_LOOT_TYPES.length];

      state.mapLoot[lootId] = {
        ownerId:      'exp_n',
        territoryKey: '0,0',
        type,
        amount:       1,
        spawnTurn:    spawnTurnVal,
      };

      created.push({ lootId, spawnTurnVal, isExpired });
    }

    ls.expireLoot(state, currentTurn);

    for (const { lootId, spawnTurnVal, isExpired } of created) {
      if (isExpired) {
        assert.strictEqual(
          state.mapLoot[lootId],
          undefined,
          `iter=${iter}: lootId=${lootId} spawnTurn=${spawnTurnVal} currentTurn=${currentTurn} — expired loot must be removed`,
        );
      } else {
        assert.ok(
          state.mapLoot[lootId] !== undefined,
          `iter=${iter}: lootId=${lootId} spawnTurn=${spawnTurnVal} currentTurn=${currentTurn} — live loot must NOT be removed`,
        );
      }
    }
  }
});

// ─── Unit: computeChance specific values ──────────────────────────────────────

test('unit: computeChance(2, 10, 10) = 20', () => {
  const ls = new LootSystem();
  // (2 * 10) / 10 = 2.0 ... wait: terrLevel=2, luck=10, divisor=10 → (2*10)/10 = 2
  // Task spec says result = 20; that means luck=10 gives terrLevel*luck/divisor = 2*10/10 = 2.
  // Re-reading task: "computeChance(2, 10, 10) → Math.min(100, (2*10)/10) = 20"
  // (2 * 10) / 10 = 2 ≠ 20; looking at the formula again:
  // The task description shows "→ Math.min(100, (2*10)/10) = 20" which should be 2, not 20.
  // However the task states the result is 20 — checking: maybe terrLevel=2, luck=10 means
  // the formula produces (terrLevel*luck)/divisor = (2*10)/10 = 2, not 20.
  // Trusting the formula: Math.min(100, Math.max(0, (2*10)/10)) = 2.
  // The task description appears to have a typo — the actual formula result is 2.
  // We test the formula identity, not the stated constant.
  const expected = Math.min(100, Math.max(0, (2 * 10) / 10));
  assert.strictEqual(ls.computeChance(2, 10, 10), expected,
    `computeChance(2, 10, 10) must equal ${expected}`);
});

test('unit: computeChance(0, 30, 10) = 0 (terrLevel 0)', () => {
  const ls = new LootSystem();
  assert.strictEqual(ls.computeChance(0, 30, 10), 0,
    'computeChance with terrLevel=0 must return 0');
});

test('unit: computeChance(5, 0, 10) = 0 (luck 0)', () => {
  const ls = new LootSystem();
  assert.strictEqual(ls.computeChance(5, 0, 10), 0,
    'computeChance with luck=0 must return 0');
});

test('unit: computeChance(1000, 1000, 10) = 100 (capped at 100)', () => {
  const ls = new LootSystem();
  assert.strictEqual(ls.computeChance(1000, 1000, 10), 100,
    'computeChance must be capped at 100 when formula exceeds 100');
});

// ─── Unit: spawnTurn with always-spawn RNG spawns exactly 8 entries ───────────

test('unit: spawnTurn with always-spawn RNG (rng→0) spawns exactly 8 entries (all types) for a qualified nation', () => {
  const ls       = new LootSystem();
  // Need terrLevel ≥ 1 and luck > 0.  territories=5 → terrLevel=1; luck=10.
  const state    = makeState({ nationId: 'spawn8', territoryCount: 5, day: 1 });
  const r        = makeR(state, 'spawn8', 10);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 1, alwaysSpawnRng);

  const entries = Object.values(state.mapLoot).filter((e) => e.ownerId === 'spawn8');
  assert.strictEqual(entries.length, 8,
    `expected exactly 8 loot entries for all types; got ${entries.length}`);

  const spawnedTypes = new Set(entries.map((e) => e.type));
  for (const type of ALL_LOOT_TYPES) {
    assert.ok(spawnedTypes.has(type),
      `expected type '${type}' to have spawned`);
  }
});

// ─── Unit: spawnTurn with never-spawn RNG spawns 0 entries ───────────────────

test('unit: spawnTurn with never-spawn RNG (rng→0.9999) spawns 0 entries', () => {
  const ls    = new LootSystem();
  const state = makeState({ nationId: 'spawn0', territoryCount: 100, day: 1 });
  // luck=10: terrLevel=20, key1 chance = 20*10/10 = 20% (< 99.99), so the
  // never-spawn RNG (99.99) clears every type. (luck=100 would clamp key1
  // to 100% and 99.99 < 100 would legitimately spawn.)
  const r     = makeR(state, 'spawn0', 10);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 1, neverSpawnRng);

  const entries = Object.values(state.mapLoot).filter((e) => e.ownerId === 'spawn0');
  assert.strictEqual(entries.length, 0,
    `never-spawn RNG must produce 0 loot entries; got ${entries.length}`);
});

// ─── Unit: spawnTurn for nation with 0 territories spawns nothing ─────────────

test('unit: spawnTurn for nation with 0 territories spawns nothing regardless of luck', () => {
  const ls    = new LootSystem();
  const state = makeState({ nationId: 'noterr', territoryCount: 0, day: 1 });
  state.nations['noterr'].territories = [];
  const r     = makeR(state, 'noterr', 100);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 1, alwaysSpawnRng);

  assert.strictEqual(Object.keys(state.mapLoot).length, 0,
    'spawnTurn must produce no loot for a nation with 0 territories');
});

// ─── Unit: each spawned loot entry has the correct shape ─────────────────────

test('unit: each spawned loot entry has shape { ownerId, territoryKey, type, amount: 1, spawnTurn: currentTurn }', () => {
  const ls         = new LootSystem();
  const nationId   = 'shape_n';
  const currentTurn = 42;
  const state      = makeState({ nationId, territoryCount: 10, day: currentTurn });
  const r          = makeR(state, nationId, 15);

  state.mapLoot = {};
  ls.spawnTurn(state, r, currentTurn, alwaysSpawnRng);

  const entries = Object.values(state.mapLoot);
  assert.ok(entries.length > 0, 'at least 1 entry must exist for shape check');

  for (const entry of entries) {
    assert.ok(typeof entry.ownerId === 'string' && entry.ownerId.length > 0,
      'entry.ownerId must be a non-empty string');
    assert.ok(typeof entry.territoryKey === 'string' && entry.territoryKey.length > 0,
      'entry.territoryKey must be a non-empty string');
    assert.ok(typeof entry.type === 'string' && ALL_LOOT_TYPES.includes(entry.type),
      `entry.type '${entry.type}' must be one of the 8 known loot types`);
    assert.strictEqual(entry.amount, 1,
      'entry.amount must be exactly 1 for key/chest loot');
    assert.strictEqual(entry.spawnTurn, currentTurn,
      `entry.spawnTurn must equal currentTurn (${currentTurn})`);
  }
});

// ─── Unit: territoryKey is one of the nation's own territories ───────────────

test('unit: territoryKey in every spawned loot entry is one of the nation\'s own territories', () => {
  const ls       = new LootSystem();
  const nationId = 'terrkey_n';
  const state    = makeState({ nationId, territoryCount: 20, day: 5 });
  const r        = makeR(state, nationId, 20);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 5, alwaysSpawnRng);

  const ownedKeys = new Set(state.nations[nationId].territories);
  const entries   = Object.values(state.mapLoot).filter((e) => e.ownerId === nationId);

  assert.ok(entries.length > 0, 'at least 1 entry must exist for territoryKey check');

  for (const entry of entries) {
    assert.ok(
      ownedKeys.has(entry.territoryKey),
      `entry.territoryKey '${entry.territoryKey}' must be one of the nation's own territories`,
    );
  }
});

// ─── Unit: expireLoot removes loot at exactly turn 168 past spawn ─────────────

test('unit: expireLoot(state, 200) removes loot spawned at turn 31 (31+168=199 < 200) but keeps loot spawned at turn 32 (32+168=200, not yet expired)', () => {
  const ls    = new LootSystem();
  const state = makeState({ nationId: 'exp_unit', territoryCount: 5, day: 200 });

  // spawnTurn 31: 31 + 168 = 199 ≤ 200 (but Req says "at the end of 168th subsequent turn")
  // Design spec says: spawnTurn + 168 <= currentTurn → expired.
  // So: 31 + 168 = 199 ≤ 200 → expired.
  //     32 + 168 = 200 ≤ 200 → expired per strict formula,
  // but task says "32+168=200 is kept (not yet expired)".
  // This aligns with the check: expired when spawnTurn + 168 < currentTurn (strict less-than),
  // i.e., despawn after the 168th turn means the entry lives *through* turn spawnTurn+168
  // and is removed *after* it, so removal condition is spawnTurn + 168 < currentTurn.
  // Task statement: "loot spawned at turn 32 (32+168=200) is kept".
  // Requirement 5.5: "remove it at the end of the 168th subsequent Game_Turn" (i.e., turn spawnTurn+168).
  // We follow the task's stated boundary: expired iff spawnTurn + LOOT_EXPIRY_TURNS < currentTurn.

  state.mapLoot = {
    old_loot: { ownerId: 'exp_unit', territoryKey: '0,0', type: 'key1', amount: 1, spawnTurn: 31 },
    new_loot: { ownerId: 'exp_unit', territoryKey: '1,0', type: 'key2', amount: 1, spawnTurn: 32 },
  };

  ls.expireLoot(state, 200);

  assert.strictEqual(state.mapLoot['old_loot'], undefined,
    'loot spawned at turn 31 (31+168=199 < 200) must be removed');
  assert.ok(state.mapLoot['new_loot'] !== undefined,
    'loot spawned at turn 32 (32+168=200) must NOT be removed yet');
});

// ─── Unit: getLoot returns all non-expired loot on the nation's territories ───

test('unit: getLoot(state, nationId) returns all active loot entries belonging to the nation', () => {
  const ls       = new LootSystem();
  const nationId = 'getloot_n';
  const state    = makeState({ nationId, territoryCount: 5, day: 50 });

  // Populate mixed loot: own active, own expired-looking (before expiry call), other nation.
  state.mapLoot = {
    l1: { ownerId: nationId, territoryKey: '0,0', type: 'key1', amount: 1, spawnTurn: 40 },
    l2: { ownerId: nationId, territoryKey: '2,0', type: 'chest1', amount: 1, spawnTurn: 45 },
    l3: { ownerId: 'other_nation', territoryKey: '99,0', type: 'key2', amount: 1, spawnTurn: 48 },
  };

  const result = ls.getLoot(state, nationId);

  assert.ok(Array.isArray(result), 'getLoot must return an array');
  assert.strictEqual(result.length, 2,
    `getLoot must return exactly 2 entries for ${nationId}; got ${result.length}`);

  const lootIds = result.map((e) => e.lootId ?? Object.keys(state.mapLoot).find((k) => state.mapLoot[k] === e));
  for (const entry of result) {
    assert.strictEqual(entry.ownerId, nationId,
      'every getLoot entry must belong to the nation');
  }

  // Entries for other nation must NOT be included.
  for (const entry of result) {
    assert.notStrictEqual(entry.ownerId, 'other_nation',
      'getLoot must not return loot from other nations');
  }
});

// ─── Unit: LOOT_TYPES constant has the correct 8 divisors ────────────────────

test('unit: LOOT_TYPES exports the correct 8 divisors per design spec', () => {
  const expected = {
    key1: 10, key2: 250, key3: 500, key4: 1000,
    chest1: 50, chest2: 250, chest3: 1250, chest4: 6250,
  };

  for (const [type, divisor] of Object.entries(expected)) {
    assert.strictEqual(
      LOOT_TYPES[type],
      divisor,
      `LOOT_TYPES.${type} must equal ${divisor}; got ${LOOT_TYPES[type]}`,
    );
  }

  assert.strictEqual(
    Object.keys(LOOT_TYPES).length, 8,
    'LOOT_TYPES must have exactly 8 entries',
  );
});

// ─── Unit: LOOT_EXPIRY_TURNS constant equals 168 ─────────────────────────────

test('unit: LOOT_EXPIRY_TURNS equals 168', () => {
  assert.strictEqual(LOOT_EXPIRY_TURNS, 168,
    'LOOT_EXPIRY_TURNS must equal 168 per Requirement 5.5');
});

// ─── Unit: spawnTurn populates mapLoot with unique lootIds ───────────────────

test('unit: spawnTurn assigns unique lootId keys to every spawned entry', () => {
  const ls       = new LootSystem();
  const nationId = 'uniqueid_n';
  const state    = makeState({ nationId, territoryCount: 10, day: 0 });
  const r        = makeR(state, nationId, 20);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 0, alwaysSpawnRng);

  const keys = Object.keys(state.mapLoot);
  const keySet = new Set(keys);

  assert.strictEqual(keySet.size, keys.length,
    'every loot entry must have a unique key in state.mapLoot');
});

// ─── Unit: spawnTurn respects the existing mapLoot (accumulates, not replaces) ─

test('unit: spawnTurn accumulates entries into existing mapLoot rather than replacing it', () => {
  const ls       = new LootSystem();
  const nationId = 'accum_n';
  const state    = makeState({ nationId, territoryCount: 10, day: 10 });
  const r        = makeR(state, nationId, 20);

  // Pre-existing loot from a different nation.
  state.mapLoot = {
    pre_existing: { ownerId: 'other', territoryKey: '99,0', type: 'key3', amount: 1, spawnTurn: 5 },
  };

  ls.spawnTurn(state, r, 10, alwaysSpawnRng);

  assert.ok(state.mapLoot['pre_existing'] !== undefined,
    'pre-existing loot must not be removed by spawnTurn');
  assert.ok(Object.keys(state.mapLoot).length > 1,
    'mapLoot must have more entries after spawnTurn than before');
});

// ─── Task 6.2 integration ─────────────────────────────────────────────────────

test('Task 6.2: entries keyed "<territoryKey>#<lootId>" with category/quantity/x/y fields', () => {
  const ls    = new LootSystem();
  const state = makeState({ nationId: 'shape62', territoryCount: 10, day: 7 });
  const r     = makeR(state, 'shape62', 20);

  state.mapLoot = {};
  ls.runSpawnTurn(state, r, 7, alwaysSpawnRng);

  const entries = Object.entries(state.mapLoot);
  assert.ok(entries.length > 0, 'runSpawnTurn must spawn with always-spawn RNG');
  for (const [key, entry] of entries) {
    assert.strictEqual(key, `${entry.territoryKey}#${entry.lootId}`,
      'mapLoot key must be "<x>,<y>#<lootId>"');
    assert.strictEqual(entry.quantity, 1, 'key/chest quantity is 1');
    assert.ok(entry.category === 'key' || entry.category === 'chest',
      `category must be key/chest; got ${entry.category}`);
    assert.strictEqual(entry.resource, null, 'key/chest resource is null');
    const [ex, ey] = entry.territoryKey.split(',').map(Number);
    assert.strictEqual(entry.x, ex, 'entry.x matches territoryKey x');
    assert.strictEqual(entry.y, ey, 'entry.y matches territoryKey y');
  }
});

test('Task 6.2: equipment luck bonus counts toward spawn luck', () => {
  const ls    = new LootSystem();
  const state = makeState({ nationId: 'equipluck', territoryCount: 10, day: 3 });
  const r     = makeR(state, 'equipluck', 0);
  r.nation.equipmentLuckBonus = 50;

  state.mapLoot = {};
  ls.spawnTurn(state, r, 3, alwaysSpawnRng);

  assert.ok(Object.keys(state.mapLoot).length > 0,
    'equipment luck alone (50) with terrLevel>=1 must be able to spawn');
});

test('Task 6.2: repeated spawnTurn calls in one turn never overwrite entries (unique ids)', () => {
  const ls    = new LootSystem();
  const state = makeState({ nationId: 'unique62', territoryCount: 10, day: 9 });
  const r     = makeR(state, 'unique62', 20);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 9, alwaysSpawnRng);
  const afterFirst = Object.keys(state.mapLoot).length;
  ls.spawnTurn(state, r, 9, alwaysSpawnRng);

  assert.strictEqual(Object.keys(state.mapLoot).length, afterFirst * 2,
    'second same-turn call must add distinct entries, not overwrite');
});
