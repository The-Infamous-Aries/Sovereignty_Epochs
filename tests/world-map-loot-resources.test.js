'use strict';

/**
 * Task 7.1 — TDD tests for raw resource map spawns (server/world-map-loot.js).
 *
 * These tests are written FIRST (tests-first per tasks.md) and fail until
 * Task 7.2 extends LootSystem.spawnTurn with raw resource rolls.
 *
 * Covers:
 *   Property 8: Raw resource spawn formula (Req 6.1–6.5, 6.7)
 *     - Mine_Stack = 10 if mineCount = 1 else 10·mineCount + 10 (mc=5 → 60)
 *     - chance = clamp((Mine_Stack + luck·terrLevel)/100, 0, 100)
 *     - quantity = luck + Mine_Stack·terrLevel·randInt(1,5)
 *     - mineCount = 0 ⇒ never rolled / never spawns
 *     - at most one loot set per resource per turn
 *
 * Mine improvements live in n.improvements under the production keys used by
 * systems/Resource/resource-system.js (_productionImprovementKey):
 *   steel→steelMill, bronze→bronzeSmelter, lead→leadRefinery,
 *   aluminum→aluminumSmelter, copper→copperRefinery,
 *   uranium→uraniumEnrichmentPlant, gasoline→gasolineRefinery
 *
 * Style: node:test + node:assert/strict, deterministic PRNG (mulberry32).
 * Run standalone: node tests/world-map-loot-resources.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 8: Raw resource spawn formula
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

const { LootSystem } = require('../server/world/world-map-loot.js');

// ─── Deterministic PRNG (mulberry32 — repo convention) ───────────────────────

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const RAW_RESOURCES = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];

const MINE_KEYS = {
  steel: 'steelMill',
  bronze: 'bronzeSmelter',
  lead: 'leadRefinery',
  aluminum: 'aluminumSmelter',
  copper: 'copperRefinery',
  uranium: 'uraniumEnrichmentPlant',
  gasoline: 'gasolineRefinery',
};

function mineStackExpected(mc) {
  if (mc === 0) return 0;
  if (mc === 1) return 10;
  return 10 * mc + 10;
}

function makeState({ nationId = 'n1', territoryCount = 10, day = 0, mines = {} } = {}) {
  const territories = {};
  const ownedKeys = [];
  for (let i = 0; i < territoryCount; i++) {
    const key = `${i},0`;
    territories[key] = { ownerId: nationId, zone: 'Conservation', claimedTurn: 0 };
    ownedKeys.push(key);
  }

  const improvements = {};
  for (const [res, mc] of Object.entries(mines)) {
    improvements[MINE_KEYS[res]] = mc;
  }

  const nation = {
    id: nationId,
    territories: ownedKeys,
    improvements,
    mapBlocks: territoryCount + 10,
    zoneQueue: ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    zonePending: {},
    freeRelocation: 0,
    freeRelocationGranted: false,
  };

  return {
    day,
    territories,
    mapExtent: { minX: 0, minY: 0, maxX: Math.max(0, territoryCount - 1), maxY: 0, generatedCount: territoryCount + 10000, nextSide: 0 },
    mapLoot: {},
    mapMigration: null,
    nations: { [nationId]: nation },
  };
}

function makeR(state, nationId, luck = 10) {
  return {
    nation: state.nations[nationId],
    player: { getSkillValue: () => luck },
  };
}

const alwaysSpawnRng = () => 0;

function resourceEntries(state, nationId) {
  return Object.values(state.mapLoot).filter(
    (e) => e.ownerId === nationId && e.category === 'resource',
  );
}

// ─── Property 8a: Mine_Stack identity ─────────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 8: Raw resource spawn formula** — mineStack(mc) is 10 for mc=1, 10·mc+10 for mc≥2 (mc=5 → 60), 0 for mc=0 (Validates: Requirements 6.2, 6.7)', () => {
  const ls = new LootSystem();
  for (let mc = 0; mc <= 25; mc++) {
    assert.strictEqual(ls.mineStack(mc), mineStackExpected(mc),
      `mineStack(${mc}) must equal ${mineStackExpected(mc)}`);
  }
  assert.strictEqual(ls.mineStack(1), 10, 'single mine stacks to 10');
  assert.strictEqual(ls.mineStack(5), 60, 'five mines stack to 60');
});

// ─── Property 8b: resource chance identity ────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 8: Raw resource spawn formula** — resourceChance(mc, luck, terrLevel) = clamp((Mine_Stack + luck·terrLevel)/100, 0, 100), and 0 when mc=0 (Validates: Requirements 6.1, 6.3, 6.7)', () => {
  const outerRand = mulberry32(0x0800);
  const ls = new LootSystem();

  for (let iter = 0; iter < 1000; iter++) {
    const mc = randInt(outerRand, 0, 20);
    const luck = randInt(outerRand, 0, 100);
    const terrLevel = randInt(outerRand, 0, 200);

    const expected = mc === 0
      ? 0
      : Math.min(100, Math.max(0, (mineStackExpected(mc) + luck * terrLevel) / 100));
    const actual = ls.resourceChance(mc, luck, terrLevel);

    assert.strictEqual(actual, expected,
      `iter=${iter}: resourceChance(${mc}, ${luck}, ${terrLevel}) expected ${expected}, got ${actual}`);
  }

  // Cap behaviour: huge stack + luck saturates at 100.
  assert.strictEqual(ls.resourceChance(20, 100, 200), 100,
    'resourceChance must be capped at 100');
});

// ─── Property 8c: spawn quantity formula ──────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 8: Raw resource spawn formula** — computeResourceQuantity(luck, mineStack, terrLevel, roll) = luck + Mine_Stack·terrLevel·roll for roll ∈ [1,5] (Validates: Requirement 6.4)', () => {
  const outerRand = mulberry32(0x0801);
  const ls = new LootSystem();

  for (let iter = 0; iter < 1000; iter++) {
    const luck = randInt(outerRand, 0, 100);
    const mc = randInt(outerRand, 1, 20);
    const stack = mineStackExpected(mc);
    const terrLevel = randInt(outerRand, 0, 50);
    const roll = randInt(outerRand, 1, 5);

    const expected = luck + stack * terrLevel * roll;
    const actual = ls.computeResourceQuantity(luck, stack, terrLevel, roll);

    assert.strictEqual(actual, expected,
      `iter=${iter}: quantity(luck=${luck}, stack=${stack}, terrLevel=${terrLevel}, roll=${roll}) expected ${expected}, got ${actual}`);
  }
});

// ─── Property 8d: integration — one entry per mined resource, mc=0 skipped ───

test('**Feature: dynamic-map-world-rework, Property 8: Raw resource spawn formula** — with always-spawn RNG, each resource with mineCount ≥ 1 spawns exactly 1 loot set on an own territory, and resources with mineCount = 0 spawn none (Validates: Requirements 6.1, 6.5, 6.7)', () => {
  const ls = new LootSystem();
  const mines = { steel: 1, bronze: 2, lead: 0, aluminum: 5, copper: 3, uranium: 0, gasoline: 4 };
  const state = makeState({ nationId: 'res_n', territoryCount: 10, day: 4, mines });
  const r = makeR(state, 'res_n', 10);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 4, alwaysSpawnRng);

  const entries = resourceEntries(state, 'res_n');
  const countPerRes = {};
  for (const res of RAW_RESOURCES) countPerRes[res] = 0;

  const owned = new Set(state.nations.res_n.territories);
  for (const entry of entries) {
    assert.ok(RAW_RESOURCES.includes(entry.resource),
      `resource entry must name a raw resource; got ${entry.resource}`);
    countPerRes[entry.resource] += 1;
    assert.ok(owned.has(entry.territoryKey),
      'resource loot must sit on one of the nation\'s own territories');
    assert.strictEqual(entry.spawnTurn, 4, 'resource loot spawnTurn must equal current turn');
  }

  for (const res of RAW_RESOURCES) {
    const expected = mines[res] >= 1 ? 1 : 0;
    assert.strictEqual(countPerRes[res], expected,
      `resource=${res} mineCount=${mines[res]} must spawn ${expected} entries, got ${countPerRes[res]}`);
  }
});

// ─── Property 8e: integration — quantities follow the formula (rng→0 ⇒ roll 1) ─

test('**Feature: dynamic-map-world-rework, Property 8: Raw resource spawn formula** — spawned quantity = luck + Mine_Stack·terrLevel·randInt(1,5); with rng→0 the roll is 1 (Validates: Requirement 6.4)', () => {
  const ls = new LootSystem();
  // 10 territories → terrLevel 2. luck 10.
  const mines = { steel: 1, aluminum: 5 };
  const state = makeState({ nationId: 'qty_n', territoryCount: 10, day: 8, mines });
  const r = makeR(state, 'qty_n', 10);

  state.mapLoot = {};
  ls.spawnTurn(state, r, 8, alwaysSpawnRng);

  const byRes = Object.fromEntries(resourceEntries(state, 'qty_n').map((e) => [e.resource, e]));
  assert.ok(byRes.steel, 'steel entry must spawn (mc=1)');
  assert.ok(byRes.aluminum, 'aluminum entry must spawn (mc=5)');

  // steel: stack 10 → 10 + 10·2·1 = 30. aluminum: stack 60 → 10 + 60·2·1 = 130.
  assert.strictEqual(byRes.steel.quantity, 30,
    `steel quantity must be 30; got ${byRes.steel.quantity}`);
  assert.strictEqual(byRes.aluminum.quantity, 130,
    `aluminum quantity must be 130; got ${byRes.aluminum.quantity}`);
});

// ─── Property 8f: terrLevel 0 still rolls resources (but never keys/chests) ───

test('**Feature: dynamic-map-world-rework, Property 8: Raw resource spawn formula** — terrLevel 0 (1–4 territories) with luck > 0: resource chance uses Mine_Stack alone, quantity = luck; keys/chests never spawn (Validates: Requirements 5.7, 6.1, 6.3, 6.4)', () => {
  const ls = new LootSystem();
  const state = makeState({ nationId: 'small_n', territoryCount: 3, day: 2, mines: { steel: 1 } });
  const r = makeR(state, 'small_n', 7);

  assert.strictEqual(ls.resourceChance(1, 7, 0), 0.1,
    'resourceChance with terrLevel 0 is Mine_Stack/100 = 0.1%');

  state.mapLoot = {};
  ls.spawnTurn(state, r, 2, alwaysSpawnRng);

  const all = Object.values(state.mapLoot).filter((e) => e.ownerId === 'small_n');
  const resEntries = resourceEntries(state, 'small_n');
  assert.strictEqual(resEntries.length, 1, 'exactly one steel resource entry must spawn');
  assert.strictEqual(resEntries[0].quantity, 7,
    'quantity at terrLevel 0 is luck alone (7)');
  assert.strictEqual(all.length, 1,
    'no key/chest loot may spawn at terrLevel 0 (Req 5.7)');
});
