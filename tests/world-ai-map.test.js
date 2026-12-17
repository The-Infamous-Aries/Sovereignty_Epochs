'use strict';

/**
 * Task 9.1 — TDD tests for AI map behaviour (server/ai-manager.js).
 *
 * Written FIRST (tests-first per tasks.md); fail until Task 9.2 implements
 * AIManager.mapTick and fillQueueFromPersonality.
 *
 * Covers:
 *   Property 12: AI same-rules and per-turn limits (Req 9.1, 9.3, 9.5, 9.7,
 *     9.8) — AI claims at most 1 adjacent unclaimed territory per turn,
 *     0 when none adjacent; buys land only when its own balance covers the
 *     price (never externally funded); claims own loot through the identical
 *     claim code path; zone types drawn from its queue front.
 *   Unit examples: buy-then-claim ordering; no-adjacent 0-claim turn;
 *     personality-weighted queue fill over the 5 types.
 *
 * APIs defined here for Task 9.2:
 *   mapTick(world, id) → { boughtLand, claimed: 'x,y'|null, lootClaimed }
 *   fillQueueFromPersonality(nation, personality?, rng?) → string[5]
 *     (assigns nation.zoneQueue; weights: Industrial=expansion,
 *      Residential=cooperation, Commercial=economy,
 *      Military=(aggressiveness+military)/2, Conservation=diplomacy;
 *      all-zero personality falls back to uniform weights)
 *
 * The world stub faithfully reproduces the pieces mapTick relies on:
 * world.state (sparse territories/mapExtent/mapLoot), world.rules,
 * world.nation(id), world.actionQuote (develop land quote), and
 * world.command (develop land purchase: −price, +100 miles = +1 block).
 * Terrain claims go through the real MapSystem.claim and loot claims
 * through the real LootSystem.claim (same-rules invariant).
 *
 * Style: node:test + node:assert/strict, deterministic PRNG (mulberry32).
 * Run standalone: node tests/world-ai-map.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 12: AI same-rules and per-turn limits
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

const { AIManager } = require('../server/ai-manager.js');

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

const ZONE_TYPES = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];
const LAND_PRICE = 5000;

// ─── World stub ──────────────────────────────────────────────────────────────

function makeAiNation(overrides = {}) {
  return {
    id: 'ai1',
    land: 100,
    money: 100000,
    territories: ['0,0'],
    mapBlocks: 5,
    zoneQueue: ['Military', 'Industrial', 'Commercial', 'Residential', 'Conservation'],
    zonePending: {},
    freeRelocation: 1,
    freeRelocationGranted: true,
    improvements: {},
    equipment: { keys: { key1: 0, key2: 0, key3: 0, key4: 0 }, chests: { chest1: 0, chest2: 0, chest3: 0, chest4: 0 } },
    resources: { steel: { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 } },
    ...overrides,
  };
}

function makeWorld({ nation = makeAiNation(), extraTerritories = {}, loot = {}, day = 3 } = {}) {
  const state = {
    day,
    territories: {
      [nation.territories[0] || '0,0']: { ownerId: nation.id, zone: 'Conservation', claimedTurn: 0 },
      ...extraTerritories,
    },
    mapExtent: { minX: -60, minY: -60, maxX: 60, maxY: 60, generatedCount: 14641, nextSide: 0 },
    mapLoot: loot,
    nations: { [nation.id]: nation },
    accounts: {
      [nation.id]: {
        aiPersonality: { aggressiveness: 0.8, diplomacy: 0.3, expansion: 0.7, military: 0.9, cooperation: 0.2, economy: 0.4 },
        aiTraits: { Ambition: 80 },
      },
    },
  };
  const r = { nation, player: { getSkillValue: () => 0 } };

  const world = {
    state,
    rules: new Map([[nation.id, r]]),
    commands: [],
    quotes: [],
    nation(id) { return this.rules.get(id); },
    actionQuote(id, action, data) {
      this.quotes.push({ id, action, data });
      if (action === 'develop' && data.kind === 'land') {
        const canAct = nation.money >= LAND_PRICE;
        return { canAct, cost: { money: LAND_PRICE }, reasons: canAct ? [] : ['Insufficient money'] };
      }
      return { canAct: false, reasons: ['This action has no preview'] };
    },
    command(id, action, data, requestId) {
      this.commands.push({ id, action, data, requestId });
      if (action === 'develop' && data.kind === 'land') {
        if (nation.money < LAND_PRICE) throw new Error('Insufficient money');
        nation.money -= LAND_PRICE;
        nation.land += 100;
        nation.mapBlocks = Math.floor(nation.land / 100);
      }
    },
  };
  return world;
}

function adjacentKeys(key) {
  const [x, y] = key.split(',').map(Number);
  return [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`];
}

// ─── Property 12: at most 1 adjacent claim per turn ───────────────────────────

test('**Feature: dynamic-map-world-rework, Property 12: AI same-rules and per-turn limits** — mapTick claims at most 1 adjacent unclaimed territory, zone from queue front, queue shifted (Validates: Requirements 9.3, 9.7, 9.8)', () => {
  const ai = new AIManager();
  const nation = makeAiNation({ mapBlocks: 5 });
  const world = makeWorld({ nation });

  const before = nation.territories.length;
  const result = ai.mapTick(world, 'ai1');

  assert.strictEqual(nation.territories.length, before + 1,
    'exactly one territory claimed this turn');
  assert.ok(result.claimed, 'mapTick must report the claimed tile');
  assert.ok(adjacentKeys('0,0').includes(result.claimed),
    `claimed tile ${result.claimed} must be adjacent to owned territory`);
  assert.strictEqual(world.state.territories[result.claimed].ownerId, 'ai1');
  assert.strictEqual(world.state.territories[result.claimed].zone, 'Military',
    'claimed zone must be the queue head (Military)');
  assert.deepStrictEqual(nation.zoneQueue,
    ['Industrial', 'Commercial', 'Residential', 'Conservation', 'Conservation'],
    'claim consumes queue head and appends Conservation (length stays 5)');
  assert.strictEqual(result.boughtLand, false, 'no land purchase needed with unplaced blocks available');
});

test('**Feature: dynamic-map-world-rework, Property 12: AI same-rules and per-turn limits** — with no adjacent unclaimed tile, mapTick claims 0 and mutates nothing (Validates: Requirement 9.3)', () => {
  const ai = new AIManager();
  const nation = makeAiNation({ mapBlocks: 5 });
  // Surround 0,0 with foreign-owned tiles: no claimable neighbour.
  const world = makeWorld({
    nation,
    extraTerritories: {
      '1,0':  { ownerId: 'other', zone: 'Industrial', claimedTurn: 0 },
      '-1,0': { ownerId: 'other', zone: 'Industrial', claimedTurn: 0 },
      '0,1':  { ownerId: 'other', zone: 'Industrial', claimedTurn: 0 },
      '0,-1': { ownerId: 'other', zone: 'Industrial', claimedTurn: 0 },
    },
  });
  const queueBefore = [...nation.zoneQueue];

  const result = ai.mapTick(world, 'ai1');

  assert.strictEqual(result.claimed, null, 'no adjacent claimable tile → claimed must be null');
  assert.deepStrictEqual(nation.territories, ['0,0'], 'territories unchanged');
  assert.deepStrictEqual(nation.zoneQueue, queueBefore, 'queue unconsumed on a 0-claim turn');
});

// ─── Property 12: buy-then-claim ordering + affordability ─────────────────────

test('unit (Property 12): buy-then-claim ordering — with 0 unplaced blocks and sufficient money, mapTick buys 100 miles (1 block) BEFORE claiming (Validates: Requirements 9.1, 9.2)', () => {
  const ai = new AIManager();
  const nation = makeAiNation({ land: 100, mapBlocks: 1, money: 100000 });
  const world = makeWorld({ nation });

  const result = ai.mapTick(world, 'ai1');

  assert.strictEqual(result.boughtLand, true, 'mapTick must report the land purchase');
  assert.strictEqual(world.commands.length, 1, 'exactly one develop command issued');
  assert.strictEqual(world.commands[0].action, 'develop');
  assert.deepStrictEqual(
    { kind: world.commands[0].data.kind, amount: world.commands[0].data.amount },
    { kind: 'land', amount: 100 },
    'land purchase is 100 miles (1 block)',
  );
  assert.strictEqual(nation.money, 100000 - LAND_PRICE, 'purchase deducts exactly the quote price');
  assert.strictEqual(nation.land, 200, 'land increases by 100 miles');
  assert.strictEqual(nation.territories.length, 2,
    'claim happens after the buy, in the same tick');
  assert.ok(result.claimed, 'a tile must be claimed after buying the block');
});

test('unit (Property 12): insufficient balance → no buy, no claim, money untouched (never externally funded) (Validates: Requirement 9.1)', () => {
  const ai = new AIManager();
  const nation = makeAiNation({ land: 100, mapBlocks: 1, money: LAND_PRICE - 1 });
  const world = makeWorld({ nation });

  const result = ai.mapTick(world, 'ai1');

  assert.strictEqual(result.boughtLand, false, 'must not buy when balance < price');
  assert.strictEqual(result.claimed, null, 'must not claim without an unplaced block');
  assert.strictEqual(nation.money, LAND_PRICE - 1, 'money unchanged — no external funding');
  assert.deepStrictEqual(nation.territories, ['0,0'], 'territories unchanged');
  assert.strictEqual(world.commands.length, 0, 'no purchase command issued');
});

// ─── Property 12: loot through identical claim path ───────────────────────────

test('unit (Property 12): mapTick claims all own-territory loot via the shared claim path (Validates: Requirements 9.5, 7.6)', () => {
  const ai = new AIManager();
  const nation = makeAiNation({ mapBlocks: 5, improvements: { steelMill: 1 } });
  const world = makeWorld({
    nation,
    loot: {
      '0,0#loot_key1_ai1_3_1': {
        lootId: 'loot_key1_ai1_3_1', ownerId: 'ai1', territoryKey: '0,0',
        type: 'key1', category: 'key', resource: null, quantity: 1, amount: 1,
        x: 0, y: 0, spawnTurn: 3,
      },
      '0,0#loot_steel_ai1_3_2': {
        lootId: 'loot_steel_ai1_3_2', ownerId: 'ai1', territoryKey: '0,0',
        type: 'steel', category: 'resource', resource: 'steel', quantity: 42, amount: 42,
        x: 0, y: 0, spawnTurn: 3,
      },
      '9,9#loot_key2_other_3_1': {
        lootId: 'loot_key2_other_3_1', ownerId: 'other', territoryKey: '9,9',
        type: 'key2', category: 'key', resource: null, quantity: 1, amount: 1,
        x: 9, y: 9, spawnTurn: 3,
      },
    },
  });

  const result = ai.mapTick(world, 'ai1');

  assert.strictEqual(result.lootClaimed, 2, 'both own-territory loots claimed');
  assert.strictEqual(nation.equipment.keys.key1, 1, 'key granted via shared claim path');
  assert.strictEqual(nation.resources.steel.raw, 42, 'resource quantity granted via shared claim path');
  assert.deepStrictEqual(Object.keys(world.state.mapLoot), ['9,9#loot_key2_other_3_1'],
    'foreign loot untouched');
});

// ─── Property 12: randomized invariant sweep ──────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 12: AI same-rules and per-turn limits** — over 100 randomized worlds, mapTick never claims more than 1 tile, only adjacent unclaimed generated tiles, zone always the pre-tick queue head (Validates: Requirements 9.3, 9.7, 9.8)', () => {
  const outerRand = mulberry32(0x1200);
  const ai = new AIManager();

  for (let iter = 0; iter < 100; iter++) {
    const queueHead = ZONE_TYPES[randInt(outerRand, 0, 4)];
    const nation = makeAiNation({
      mapBlocks: 10,
      zoneQueue: [queueHead, 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    });
    // Randomly surround the home tile: some neighbours foreign-owned.
    const extraTerritories = {};
    for (const key of adjacentKeys('0,0')) {
      if (outerRand() < 0.5) {
        extraTerritories[key] = { ownerId: 'other', zone: 'Industrial', claimedTurn: 0 };
      }
    }
    const world = makeWorld({ nation, extraTerritories });
    const foreignBefore = new Set(
      Object.entries(world.state.territories)
        .filter(([, t]) => t.ownerId === 'other')
        .map(([k]) => k),
    );

    const result = ai.mapTick(world, 'ai1');

    assert.ok(nation.territories.length <= 2,
      `iter=${iter}: at most 1 claim per turn; got ${nation.territories.length} territories`);
    if (result.claimed === null) {
      assert.strictEqual(nation.territories.length, 1, `iter=${iter}: null claim → no new territory`);
      assert.strictEqual(nation.zoneQueue[0], queueHead, `iter=${iter}: queue untouched on 0-claim`);
    } else {
      assert.ok(adjacentKeys('0,0').includes(result.claimed),
        `iter=${iter}: claimed ${result.claimed} must be adjacent`);
      assert.ok(!foreignBefore.has(result.claimed),
        `iter=${iter}: claimed tile must have been unclaimed`);
      assert.strictEqual(world.state.territories[result.claimed].zone, queueHead,
        `iter=${iter}: zone must come from queue front`);
      assert.strictEqual(nation.zoneQueue.length, 5, `iter=${iter}: queue length stays 5`);
    }
  }
});

// ─── Personality-weighted queue fill ──────────────────────────────────────────

test('unit (Property 12): fillQueueFromPersonality — extreme personalities fill all 5 slots with their dominant zone (Validates: Requirement 9.8)', () => {
  const ai = new AIManager();

  const commercial = makeAiNation();
  ai.fillQueueFromPersonality(commercial,
    { aggressiveness: 0, diplomacy: 0, expansion: 0, military: 0, cooperation: 0, economy: 1 },
    mulberry32(7));
  assert.deepStrictEqual(commercial.zoneQueue,
    ['Commercial', 'Commercial', 'Commercial', 'Commercial', 'Commercial'],
    'economy-only personality must fill Commercial');

  const military = makeAiNation();
  ai.fillQueueFromPersonality(military,
    { aggressiveness: 1, diplomacy: 0, expansion: 0, military: 1, cooperation: 0, economy: 0 },
    mulberry32(7));
  assert.deepStrictEqual(military.zoneQueue,
    ['Military', 'Military', 'Military', 'Military', 'Military'],
    'aggressiveness+military personality must fill Military');
});

test('unit (Property 12): fillQueueFromPersonality — economy-weighted personality yields a Commercial majority over many fills, slots always valid, deterministic per seed (Validates: Requirement 9.8)', () => {
  const ai = new AIManager();
  const personality = { aggressiveness: 0.1, diplomacy: 0.1, expansion: 0.1, military: 0.1, cooperation: 0.1, economy: 1.0 };

  const counts = {};
  for (const t of ZONE_TYPES) counts[t] = 0;
  for (let i = 0; i < 200; i++) {
    const n = makeAiNation();
    const queue = ai.fillQueueFromPersonality(n, personality, mulberry32(1000 + i));
    assert.strictEqual(queue.length, 5, 'queue must have exactly 5 slots');
    assert.deepStrictEqual(n.zoneQueue, queue, 'fill assigns nation.zoneQueue');
    for (const slot of queue) {
      assert.ok(ZONE_TYPES.includes(slot), `slot must be a valid zone type; got ${slot}`);
      counts[slot] += 1;
    }
  }
  const commercialShare = counts.Commercial / 1000;
  assert.ok(commercialShare > 0.5,
    `economy-weighted fills must be majority Commercial; got ${commercialShare.toFixed(2)}`);

  // Determinism: same seed → identical queue.
  const a = ai.fillQueueFromPersonality(makeAiNation(), personality, mulberry32(42));
  const b = ai.fillQueueFromPersonality(makeAiNation(), personality, mulberry32(42));
  assert.deepStrictEqual(a, b, 'same seeded rng must produce the same queue');
});

test('unit (Property 12): fillQueueFromPersonality — all-zero personality still yields a valid 5-slot queue (uniform fallback, no crash) (Validates: Requirement 9.8)', () => {
  const ai = new AIManager();
  const n = makeAiNation();
  const queue = ai.fillQueueFromPersonality(n,
    { aggressiveness: 0, diplomacy: 0, expansion: 0, military: 0, cooperation: 0, economy: 0 },
    mulberry32(3));
  assert.strictEqual(queue.length, 5);
  for (const slot of queue) assert.ok(ZONE_TYPES.includes(slot), `valid zone; got ${slot}`);
});
