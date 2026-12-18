'use strict';

/**
 * Task 8.1 — TDD tests for loot claiming (server/world-map-loot.js).
 *
 * Written FIRST (tests-first per tasks.md); fail until Task 8.2 implements
 * LootSystem.claim.
 *
 * Covers:
 *   Property 9: Loot claim atomicity and routing (Req 5.4, 5.8, 6.8, 6.9,
 *     7.2, 7.3, 7.4, 7.5) — own-territory claim removes loot and grants
 *     (1 key/chest to matching inventory; full quantity for resources),
 *     both-or-neither; double claim impossible; foreign/expired/missing
 *     loot rejected with map and inventory unchanged.
 *   Property 10: 168-turn expiry (Req 5.5, 6.6) — claim-side boundary uses
 *     the same rule as expireLoot: expired iff spawnTurn + 168 < currentTurn
 *     (the boundary locked by the Task 6.1 tests).
 *
 * Claim API defined here for Task 8.2:
 *   claim(state, r, lootId)
 *     → { ok: true, loot } | { ok: false, reason }
 *   reasons: 'not your territory' | 'loot is no longer available'
 *
 * Style: node:test + node:assert/strict, deterministic PRNG (mulberry32).
 * Run standalone: node tests/world-map-loot-claim.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 9: Loot claim atomicity and routing
 * Property 10: 168-turn expiry
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

const { LootSystem, LOOT_EXPIRY_TURNS } = require('../server/world/world-map-loot.js');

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

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeNation(id, territoryKeys) {
  return {
    id,
    territories: territoryKeys,
    improvements: {},
    equipment: {
      keys:   { key1: 0, key2: 0, key3: 0, key4: 0 },
      chests: { chest1: 0, chest2: 0, chest3: 0, chest4: 0 },
    },
    resources: {
      steel:   { raw: 100, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
      bronze:  { raw: 50,  stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
      lead:    { raw: 0,   stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
      aluminum:{ raw: 0,   stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
      copper:  { raw: 0,   stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
      uranium: { raw: 0,   stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
      gasoline:{ raw: 0,   stage1: 0, stage2: 0, stage3: 0, manufactured: 0 },
    },
  };
}

function makeState({ day = 10 } = {}) {
  const territories = {
    '0,0': { ownerId: 'n1', zone: 'Conservation', claimedTurn: 0 },
    '1,0': { ownerId: 'n1', zone: 'Conservation', claimedTurn: 0 },
    '5,5': { ownerId: 'n2', zone: 'Industrial',   claimedTurn: 0 },
  };
  return {
    day,
    territories,
    mapLoot: {},
    nations: {
      n1: makeNation('n1', ['0,0', '1,0']),
      n2: makeNation('n2', ['5,5']),
    },
  };
}

function makeR(state, nationId) {
  return { nation: state.nations[nationId], player: { getSkillValue: () => 0 } };
}

function putLoot(state, entry) {
  const lootId = entry.lootId;
  state.mapLoot[`${entry.territoryKey}#${lootId}`] = entry;
  return lootId;
}

function keyLoot(overrides = {}) {
  return {
    lootId: 'loot_key1_n1_10_1',
    ownerId: 'n1',
    territoryKey: '0,0',
    type: 'key1',
    category: 'key',
    resource: null,
    quantity: 1,
    amount: 1,
    x: 0, y: 0,
    spawnTurn: 10,
    ...overrides,
  };
}

function snapshotOf(state) {
  return JSON.stringify({
    mapLoot: state.mapLoot,
    equipment: Object.fromEntries(Object.entries(state.nations).map(([id, n]) => [id, n.equipment])),
    resources: Object.fromEntries(Object.entries(state.nations).map(([id, n]) => [id, n.resources])),
  });
}

// ─── Property 9: atomic claim + routing ───────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 9: Loot claim atomicity and routing** — claiming a key on own territory removes it and grants exactly 1 to equipment.keys (Validates: Requirements 5.4, 7.3, 7.4)', () => {
  const ls = new LootSystem();
  const state = makeState({ day: 12 });
  const lootId = putLoot(state, keyLoot());

  const result = ls.claim(state, makeR(state, 'n1'), lootId);

  assert.strictEqual(result.ok, true, `claim must succeed; got ${JSON.stringify(result)}`);
  assert.strictEqual(Object.keys(state.mapLoot).length, 0, 'loot must be removed from the map');
  assert.strictEqual(state.nations.n1.equipment.keys.key1, 1,
    'exactly 1 key1 must be granted');
});

test('**Feature: dynamic-map-world-rework, Property 9: Loot claim atomicity and routing** — claiming a chest grants exactly 1 to equipment.chests; claiming a resource grants its full quantity to resources[res].raw (Validates: Requirements 5.4, 6.8, 7.4)', () => {
  const ls = new LootSystem();
  const state = makeState({ day: 12 });

  const chestId = putLoot(state, keyLoot({
    lootId: 'loot_chest3_n1_10_2', territoryKey: '1,0', type: 'chest3', category: 'chest', x: 1,
  }));
  const steelId = putLoot(state, keyLoot({
    lootId: 'loot_steel_n1_10_3', type: 'steel', category: 'resource', resource: 'steel', quantity: 77, amount: 77,
  }));

  const r1 = ls.claim(state, makeR(state, 'n1'), chestId);
  assert.strictEqual(r1.ok, true, 'chest claim must succeed');
  assert.strictEqual(state.nations.n1.equipment.chests.chest3, 1, 'exactly 1 chest3 granted');

  const r2 = ls.claim(state, makeR(state, 'n1'), steelId);
  assert.strictEqual(r2.ok, true, 'resource claim must succeed');
  assert.strictEqual(state.nations.n1.resources.steel.raw, 177,
    'full spawned quantity (77) must be added to steel.raw (100 → 177)');
  assert.strictEqual(Object.keys(state.mapLoot).length, 0, 'both loots removed');
});

test('**Feature: dynamic-map-world-rework, Property 9: Loot claim atomicity and routing** — over randomized loot mixes, a successful claim always removes the loot and grants exactly the routed amount, never both-or-neither violated (Validates: Requirements 7.3, 7.4)', () => {
  const outerRand = mulberry32(0x0900);
  const ls = new LootSystem();
  const keyTypes = ['key1', 'key2', 'key3', 'key4'];
  const chestTypes = ['chest1', 'chest2', 'chest3', 'chest4'];
  const resources = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];

  for (let iter = 0; iter < 100; iter++) {
    const state = makeState({ day: 50 });
    const kind = randInt(outerRand, 0, 2);
    let lootId;
    let check;

    if (kind === 0) {
      const type = keyTypes[randInt(outerRand, 0, 3)];
      lootId = putLoot(state, keyLoot({ lootId: `lk_${iter}`, type, category: 'key', spawnTurn: 50 }));
      check = (n) => assert.strictEqual(n.equipment.keys[type], 1, `iter=${iter}: ${type} count must be 1`);
    } else if (kind === 1) {
      const type = chestTypes[randInt(outerRand, 0, 3)];
      lootId = putLoot(state, keyLoot({ lootId: `lc_${iter}`, type, category: 'chest', spawnTurn: 50 }));
      check = (n) => assert.strictEqual(n.equipment.chests[type], 1, `iter=${iter}: ${type} count must be 1`);
    } else {
      const res = resources[randInt(outerRand, 0, 6)];
      const qty = randInt(outerRand, 1, 500);
      lootId = putLoot(state, keyLoot({
        lootId: `lr_${iter}`, type: res, category: 'resource', resource: res,
        quantity: qty, amount: qty, spawnTurn: 50,
      }));
      const base = state.nations.n1.resources[res].raw;
      check = (n) => assert.strictEqual(n.resources[res].raw, base + qty,
        `iter=${iter}: ${res}.raw must increase by exactly ${qty}`);
    }

    const result = ls.claim(state, makeR(state, 'n1'), lootId);
    assert.strictEqual(result.ok, true, `iter=${iter}: claim must succeed`);
    assert.strictEqual(Object.keys(state.mapLoot).length, 0, `iter=${iter}: loot removed`);
    check(state.nations.n1);
  }
});

// ─── Property 9: double claim / foreign / missing rejection ───────────────────

test('**Feature: dynamic-map-world-rework, Property 9: Loot claim atomicity and routing** — a second claim of the same loot is rejected "loot is no longer available" with no double grant (Validates: Requirements 5.4, 7.3, 7.5)', () => {
  const ls = new LootSystem();
  const state = makeState({ day: 12 });
  const lootId = putLoot(state, keyLoot());
  const r = makeR(state, 'n1');

  assert.strictEqual(ls.claim(state, r, lootId).ok, true, 'first claim succeeds');
  const afterFirst = snapshotOf(state);

  const second = ls.claim(state, r, lootId);
  assert.strictEqual(second.ok, false, 'second claim must be rejected');
  assert.strictEqual(second.reason, 'loot is no longer available',
    'double-claim reason must identify availability');
  assert.strictEqual(snapshotOf(state), afterFirst,
    'rejected double claim must leave map and inventory unchanged');
});

test('**Feature: dynamic-map-world-rework, Property 9: Loot claim atomicity and routing** — claiming loot on a foreign territory is rejected "not your territory" with map and inventory unchanged (Validates: Requirements 5.8, 7.2, 7.5)', () => {
  const ls = new LootSystem();
  const state = makeState({ day: 12 });
  const lootId = putLoot(state, keyLoot({
    lootId: 'loot_key2_n2_10_1', ownerId: 'n2', territoryKey: '5,5', type: 'key2', x: 5, y: 5,
  }));
  const before = snapshotOf(state);

  const result = ls.claim(state, makeR(state, 'n1'), lootId);

  assert.strictEqual(result.ok, false, 'foreign loot claim must be rejected');
  assert.strictEqual(result.reason, 'not your territory',
    'foreign claim reason must identify ownership');
  assert.strictEqual(snapshotOf(state), before, 'state must be unchanged after rejection');
  assert.ok(state.mapLoot[Object.keys(state.mapLoot)[0]], 'foreign loot stays on the map');
});

test('**Feature: dynamic-map-world-rework, Property 9: Loot claim atomicity and routing** — claiming missing loot is rejected "loot is no longer available" with no state change (Validates: Requirements 6.9, 7.5)', () => {
  const ls = new LootSystem();
  const state = makeState({ day: 12 });
  putLoot(state, keyLoot());
  const before = snapshotOf(state);

  const result = ls.claim(state, makeR(state, 'n1'), 'loot_does_not_exist');

  assert.strictEqual(result.ok, false, 'missing loot claim must be rejected');
  assert.strictEqual(result.reason, 'loot is no longer available');
  assert.strictEqual(snapshotOf(state), before, 'state must be unchanged after rejection');
});

// ─── Property 10: expiry boundary on claim ────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 10: 168-turn expiry** — loot is claimable through spawnTurn+168 and rejected (no grant) once spawnTurn+168 < currentTurn, matching expireLoot (Validates: Requirements 5.5, 6.6, 7.5)', () => {
  const ls = new LootSystem();

  // Boundary-live: spawn 10, current 178 (= 10+168) → still claimable.
  const live = makeState({ day: 10 + LOOT_EXPIRY_TURNS });
  const liveId = putLoot(live, keyLoot({ spawnTurn: 10 }));
  const liveResult = ls.claim(live, makeR(live, 'n1'), liveId);
  assert.strictEqual(liveResult.ok, true,
    'loot at exactly spawnTurn+168 must still be claimable (expireLoot boundary)');

  // Expired: spawn 10, current 179 → expired; claim rejects, nothing mutates.
  const dead = makeState({ day: 10 + LOOT_EXPIRY_TURNS + 1 });
  const deadId = putLoot(dead, keyLoot({ spawnTurn: 10 }));
  const before = snapshotOf(dead);
  const deadResult = ls.claim(dead, makeR(dead, 'n1'), deadId);
  assert.strictEqual(deadResult.ok, false, 'expired loot claim must be rejected');
  assert.strictEqual(deadResult.reason, 'loot is no longer available');
  assert.strictEqual(snapshotOf(dead), before,
    'expired claim must not grant and must not remove (sweep is expireLoot\'s job)');

  // And expireLoot agrees: it removes the same entry at the same boundary.
  ls.expireLoot(dead, dead.day);
  assert.strictEqual(Object.keys(dead.mapLoot).length, 0,
    'expireLoot removes the expired entry with no grant');
});
