'use strict';

/**
 * Task 3.1 — TDD tests for ZoneSystem (server/world-zones.js).
 *
 * server/world-zones.js does NOT exist yet — these tests are written first and
 * will fail until task 3.2 implements ZoneSystem.
 *
 * Covers:
 *   Property 3  : Queue-shift identity (Reqs 3.3, 4.3)
 *   Property 4  : Queue persistence round-trip (Reqs 3.4, 4.2, 4.4)
 *   Property 5  : Zone share and threshold mapping (Reqs 3.5–3.8, 3.16, 4.6, 4.7)
 *   Property 6  : Zone validation and staging (Reqs 3.14, 3.15, 4.1)
 *   Unit tests  : initQueue, consumeQueue, setZone, setPendingZone, applyPendingZones,
 *                 computeShares, getModifiers, 0-territory edge cases, editQueueSlot
 *
 * Style: node:test + node:assert, deterministic PRNG (mulberry32), standalone runnable.
 * Run standalone: node tests/world-zones.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 3: Queue-shift identity
 * Property 4: Queue persistence round-trip
 * Property 5: Zone share and threshold mapping
 * Property 6: Zone validation and staging
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

// ZoneSystem is implemented in server/world-zones.js.
const { ZoneSystem } = require('../server/world/world-zones.js');

// ─── Constants ────────────────────────────────────────────────────────────────

const ZONE_TYPES = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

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

function randChoice(rand, arr) {
  return arr[randInt(rand, 0, arr.length - 1)];
}

// ─── State helpers ────────────────────────────────────────────────────────────

/**
 * Build a minimal in-memory world state suitable for ZoneSystem calls.
 * territories is a sparse map "x,y" → { ownerId, zone, claimedTurn }.
 */
function makeState({ nationId = 'n1', zones = [] } = {}) {
  // zones: array of zone type strings parallel to territory keys 0..N-1
  const territories = {};
  const ownedKeys = [];
  for (let i = 0; i < zones.length; i++) {
    const key = `${i},0`;
    territories[key] = { ownerId: nationId, zone: zones[i], claimedTurn: 0 };
    ownedKeys.push(key);
  }

  const nation = {
    id:         nationId,
    mapBlocks:  200,
    territories: ownedKeys,
    zoneQueue:  ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    zonePending: {},
    freeRelocation: 0,
  };

  return {
    territories,
    nations: { [nationId]: nation },
  };
}

/** Build a state where nation owns `count` territories with the given zone distribution. */
function makeStateWithDistribution(nationId, distribution) {
  // distribution: { Industrial: n, Residential: n, ... }
  const zones = [];
  for (const [type, count] of Object.entries(distribution)) {
    for (let i = 0; i < count; i++) zones.push(type);
  }
  return makeState({ nationId, zones });
}

/** Compute share of a zone type the same way the spec demands: trunc2(count/total*100) */
function trunc2(value) {
  return Math.trunc(value * 100) / 100;
}

// ─── Property 3: Queue-shift identity ────────────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 3: Queue-shift identity** — claim consumes head, appends Conservation, length stays exactly 5; 5 claims give back original types in order (Validates: Requirements 3.3, 4.3)', () => {
  const outerRand = mulberry32(0xF300);
  const zs = new ZoneSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);

    // Build an arbitrary 5-slot queue with any zone types.
    const originalQueue = Array.from({ length: 5 }, () => randChoice(rand, ZONE_TYPES));

    // ── single consume ──────────────────────────────────────────────────────
    {
      const queue = [...originalQueue];
      const { zoneType, newQueue } = zs.consumeQueue(queue);

      // Head was consumed correctly.
      assert.strictEqual(zoneType, originalQueue[0],
        `iter=${iter}: consumeQueue must return the head slot as zoneType`);

      // New queue has exactly 5 slots.
      assert.strictEqual(newQueue.length, 5,
        `iter=${iter}: queue length must remain 5 after consume`);

      // Slots 1–4 of the original are now slots 0–3.
      for (let i = 1; i < 5; i++) {
        assert.strictEqual(newQueue[i - 1], originalQueue[i],
          `iter=${iter}: slot ${i - 1} of newQueue must equal slot ${i} of original (shift)`);
      }

      // Tail is Conservation.
      assert.strictEqual(newQueue[4], 'Conservation',
        `iter=${iter}: tail slot of newQueue must be Conservation`);

      // Original queue is NOT mutated.
      assert.deepStrictEqual(queue, originalQueue,
        `iter=${iter}: consumeQueue must not mutate the input queue`);
    }

    // ── 5 successive consumes recover all original types in order ──────────
    {
      let q = [...originalQueue];
      const recoveredTypes = [];

      for (let c = 0; c < 5; c++) {
        const { zoneType, newQueue } = zs.consumeQueue(q);
        recoveredTypes.push(zoneType);
        assert.strictEqual(newQueue.length, 5,
          `iter=${iter} consume#${c}: queue must stay at length 5`);
        assert.strictEqual(newQueue[4], 'Conservation',
          `iter=${iter} consume#${c}: refilled tail must be Conservation`);
        q = newQueue;
      }

      assert.deepStrictEqual(recoveredTypes, originalQueue,
        `iter=${iter}: 5 successive consumes must yield original types in order`);
    }

    // ── consuming from a pure-Conservation queue preserves Conservation everywhere ──
    {
      const conservationQueue = Array.from({ length: 5 }, () => 'Conservation');
      const { zoneType, newQueue } = zs.consumeQueue(conservationQueue);
      assert.strictEqual(zoneType, 'Conservation',
        `iter=${iter}: consuming Conservation queue must yield Conservation`);
      assert.deepStrictEqual(newQueue, conservationQueue,
        `iter=${iter}: Conservation queue must be identical after consume`);
    }
  }
});

// ─── Property 4: Queue persistence round-trip ────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 4: Queue persistence round-trip** — serialize → deserialize yields identical 5-slot order; short queues backfill with Conservation (Validates: Requirements 3.4, 4.2, 4.4)', () => {
  const outerRand = mulberry32(0xF400);
  const zs = new ZoneSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);

    // ── full 5-slot queue round-trip ────────────────────────────────────────
    {
      const originalQueue = Array.from({ length: 5 }, () => randChoice(rand, ZONE_TYPES));
      const nation = {
        id: `rt_${iter}`,
        zoneQueue: [...originalQueue],
        zonePending: {},
        territories: [],
      };

      const serialized   = zs.serializeQueue(nation.zoneQueue);
      const deserialized = zs.deserializeQueue(serialized);

      assert.deepStrictEqual(deserialized, originalQueue,
        `iter=${iter}: deserialized queue must equal original slot-for-slot`);
      assert.strictEqual(deserialized.length, 5,
        `iter=${iter}: deserialized queue must have exactly 5 slots`);
    }

    // ── short queue (< 5 slots) must be backfilled with Conservation ───────
    {
      const shortLength = randInt(rand, 0, 4);
      const shortQueue  = Array.from({ length: shortLength }, () => randChoice(rand, ZONE_TYPES));

      const normalized = zs.normalizeQueue(shortQueue);

      assert.strictEqual(normalized.length, 5,
        `iter=${iter}: normalizeQueue must produce exactly 5 slots from length-${shortLength} input`);

      // Original slots preserved at front.
      for (let i = 0; i < shortLength; i++) {
        assert.strictEqual(normalized[i], shortQueue[i],
          `iter=${iter}: slot ${i} must be preserved after normalization`);
      }

      // Backfilled slots must all be Conservation.
      for (let i = shortLength; i < 5; i++) {
        assert.strictEqual(normalized[i], 'Conservation',
          `iter=${iter}: backfilled slot ${i} must be Conservation`);
      }
    }

    // ── over-long queue (> 5 slots) is truncated to 5 ─────────────────────
    {
      const overLength = randInt(rand, 6, 12);
      const overQueue  = Array.from({ length: overLength }, () => randChoice(rand, ZONE_TYPES));

      const normalized = zs.normalizeQueue(overQueue);

      assert.strictEqual(normalized.length, 5,
        `iter=${iter}: normalizeQueue must truncate length-${overLength} queue to 5`);
      for (let i = 0; i < 5; i++) {
        assert.strictEqual(normalized[i], overQueue[i],
          `iter=${iter}: first 5 slots must be preserved after truncation`);
      }
    }

    // ── after session-restart simulation, queue drawn in same order ────────
    {
      const originalQueue = Array.from({ length: 5 }, () => randChoice(rand, ZONE_TYPES));
      const serialized    = zs.serializeQueue(originalQueue);

      // Simulate restart.
      const restored = zs.deserializeQueue(serialized);

      // Draw all 5 — must match original order.
      let q = restored;
      for (let c = 0; c < 5; c++) {
        const { zoneType, newQueue } = zs.consumeQueue(q);
        assert.strictEqual(zoneType, originalQueue[c],
          `iter=${iter} restart-consume#${c}: post-restore draw must match original order`);
        q = newQueue;
      }
    }
  }
});

// ─── Property 5: Zone share and threshold mapping ────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 5: Zone share and threshold mapping** — share > 33 → boost; share < 10 → penalty; [10,33] → neutral; exactly 33 → neutral; exactly 10 → neutral; 5 shares sum to 100% (Validates: Requirements 3.5–3.8, 3.16, 4.6, 4.7)', () => {
  const outerRand = mulberry32(0xF500);
  const zs = new ZoneSystem();

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);
    const nationId = `sh_${iter}`;

    // ── build random distribution ───────────────────────────────────────────
    const totalTerritories = randInt(rand, 1, 100);

    // Assign each territory a random zone type.
    const zonesArr = Array.from({ length: totalTerritories }, () => randChoice(rand, ZONE_TYPES));
    const state    = makeState({ nationId, zones: zonesArr });
    const nation   = state.nations[nationId];

    const shares    = zs.computeShares(state, nationId);
    const modifiers = zs.getModifiers(state, nationId);

    // All 5 zone types must be present in both results.
    for (const type of ZONE_TYPES) {
      assert.ok(type in shares,
        `iter=${iter}: computeShares must include key '${type}'`);
      assert.ok(type in modifiers,
        `iter=${iter}: getModifiers must include key '${type}'`);
    }

    // 5 shares must sum to ~100% (allow ±2 dp rounding per spec).
    const sum = Object.values(shares).reduce((acc, v) => acc + v, 0);
    assert.ok(
      Math.abs(sum - 100) < 0.1,
      `iter=${iter}: zone shares must sum to ~100%; got ${sum}`,
    );

    // Per-type threshold mapping.
    for (const type of ZONE_TYPES) {
      const count     = zonesArr.filter((z) => z === type).length;
      const expected  = trunc2((count / totalTerritories) * 100);
      const shareVal  = shares[type];

      // Share value must match the trunc2 formula.
      assert.ok(
        Math.abs(shareVal - expected) < 0.01,
        `iter=${iter} type=${type}: share must be trunc2(count/total*100)=${expected}; got ${shareVal}`,
      );

      // Modifier threshold: > 30 → boost, < 10 → penalty, [10, 30] → neutral.
      if (shareVal > 30) {
        assert.strictEqual(modifiers[type], 'boost',
          `iter=${iter} type=${type}: share=${shareVal} > 30 must map to 'boost'`);
      } else if (shareVal < 10) {
        assert.strictEqual(modifiers[type], 'penalty',
          `iter=${iter} type=${type}: share=${shareVal} < 10 must map to 'penalty'`);
      } else {
        assert.strictEqual(modifiers[type], 'neutral',
          `iter=${iter} type=${type}: share=${shareVal} in [10,30] must map to 'neutral'`);
      }
    }
  }

  // ── boundary: exactly 30% → neutral (not boost) ───────────────────────────
  {
    // 30 of one type, 70 split across others gives exactly 30%.
    // Use 100 territories: 30 Industrial, 70 Conservation.
    const nationId = 'boundary30';
    const zones    = [
      ...Array(30).fill('Industrial'),
      ...Array(70).fill('Conservation'),
    ];
    const state = makeState({ nationId, zones });
    const shares    = zs.computeShares(state, nationId);
    const modifiers = zs.getModifiers(state, nationId);

    assert.ok(Math.abs(shares['Industrial'] - 30) < 0.01,
      `boundary: Industrial share should be ~30%; got ${shares['Industrial']}`);
    assert.strictEqual(modifiers['Industrial'], 'neutral',
      `boundary: exactly 30% must be 'neutral' (not 'boost')`);
  }

  // ── boundary: exactly 10% → neutral (not penalty) ─────────────────────────
  {
    // 10 of one type out of 100 gives exactly 10%.
    const nationId = 'boundary10';
    const zones    = [
      ...Array(10).fill('Military'),
      ...Array(90).fill('Conservation'),
    ];
    const state = makeState({ nationId, zones });
    const shares    = zs.computeShares(state, nationId);
    const modifiers = zs.getModifiers(state, nationId);

    assert.ok(Math.abs(shares['Military'] - 10) < 0.01,
      `boundary: Military share should be ~10%; got ${shares['Military']}`);
    assert.strictEqual(modifiers['Military'], 'neutral',
      `boundary: exactly 10% must be 'neutral' (not 'penalty')`);
  }
});

// ─── Property 5b: Max 3 zones can boost simultaneously ───────────────────────
test('**Feature: dynamic-map-world-rework, Property 5b: Max 3 zones boost at once** — share > 30% can hold for at most 3 zones (4 × 31% = 124% > 100%); never all 5 (Validates: Requirement 3.6)', () => {
  const zs = new ZoneSystem();
  const nationId = 'max3';

  // Try many distributions; boost count must never exceed 3.
  const distributions = [
    { Industrial: 34, Residential: 33, Commercial: 33, Military: 0, Conservation: 0 },   // 100 total, 3 boost
    { Industrial: 40, Residential: 40, Commercial: 10, Military: 5, Conservation: 5 },   // 100 total, 2 boost
    { Industrial: 31, Residential: 31, Commercial: 31, Military: 4, Conservation: 3 },   // 100 total, 3 boost
    { Industrial: 25, Residential: 25, Commercial: 25, Military: 12, Conservation: 13 },  // 100 total, 0 boost (all neutral)
    { Industrial: 34, Residential: 34, Commercial: 32, Military: 0, Conservation: 0 },   // 100 total, 2 boost (32 < 30? no, 32 > 30 → 3 boost)
    { Industrial: 20, Residential: 20, Commercial: 20, Military: 20, Conservation: 20 }, // 100 total, 0 boost (all neutral)
    { Industrial: 60, Residential: 20, Commercial: 10, Military: 5, Conservation: 5 },   // 100 total, 1 boost
    { Industrial: 34, Residential: 34, Commercial: 34, Military: -2, Conservation: 0 },  // invalid skip
  ];

  for (const dist of distributions) {
    // Skip entries with negative counts.
    const values = Object.values(dist);
    if (values.some((v) => v < 0)) continue;

    const zones = [];
    for (const [type, count] of Object.entries(dist)) {
      for (let i = 0; i < count; i++) zones.push(type);
    }
    const total = zones.length;
    if (total === 0) continue;

    const state = makeState({ nationId, zones });
    const modifiers = zs.getModifiers(state, nationId);

    let boostCount = 0;
    for (const type of ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation']) {
      if (modifiers[type] === 'boost') boostCount++;
    }
    assert.ok(boostCount <= 3,
      `at most 3 zones can boost simultaneously; got ${boostCount} boosts for distribution ${JSON.stringify(dist)}`);
  }
});

// ─── Property 6: Zone validation and staging ─────────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 6: Zone validation and staging** — invalid type rejected, unchanged; valid change staged in zonePending, queue not consumed, deferred to next turn (Validates: Requirements 3.14, 3.15, 4.1)', () => {
  const outerRand = mulberry32(0xF600);
  const zs = new ZoneSystem();

  const INVALID_TYPES = [
    'invalid', 'military', 'INDUSTRIAL', '', null, undefined, 42, 'Residential ', 'None',
  ];

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);
    const nationId = `vld_${iter}`;

    // Build a state with at least one territory.
    const territories = randInt(rand, 1, 20);
    const initialZone = randChoice(rand, ZONE_TYPES);
    const state       = makeState({ nationId, zones: Array(territories).fill(initialZone) });
    const nation      = state.nations[nationId];

    const testKey = `0,0`;   // always present (first territory)
    const originalZone = state.territories[testKey].zone;
    const originalQueueSnap = JSON.stringify(nation.zoneQueue);

    // ── case A: invalid zone type must be rejected ─────────────────────────
    for (const badType of INVALID_TYPES) {
      let threw = false;
      let result;
      try {
        result = zs.setZone(state, nationId, testKey, badType);
      } catch (e) {
        threw = true;
        result = { ok: false, reason: e.message };
      }

      // Must return { ok: false } or throw — either is acceptable as long as state is unchanged.
      const wasRejected = threw || (result && result.ok === false);
      assert.ok(wasRejected,
        `iter=${iter} badType='${badType}': setZone must reject invalid zone type`);

      // Territory zone must be unchanged.
      assert.strictEqual(state.territories[testKey].zone, originalZone,
        `iter=${iter} badType='${badType}': territory zone must be unchanged after rejection`);

      // Queue must be unchanged.
      assert.strictEqual(JSON.stringify(nation.zoneQueue), originalQueueSnap,
        `iter=${iter} badType='${badType}': queue must be unchanged after rejection`);

      // zonePending must not contain this key.
      assert.ok(!(testKey in nation.zonePending),
        `iter=${iter} badType='${badType}': zonePending must not be set after rejection`);
    }

    // ── case B: valid zone change must stage in zonePending, NOT territory ──
    {
      const validType = randChoice(rand, ZONE_TYPES);
      // Start with a fresh clean pending state.
      nation.zonePending = {};

      const result = zs.setPendingZone(state, nationId, testKey, validType);

      // Must succeed.
      assert.ok(result === undefined || (result && result.ok !== false),
        `iter=${iter}: setPendingZone must not reject a valid zone type (got ${JSON.stringify(result)})`);

      // Must be staged in zonePending.
      assert.strictEqual(nation.zonePending[testKey], validType,
        `iter=${iter}: zonePending[key] must be set to '${validType}'`);

      // Territory zone must still be the ORIGINAL (not yet changed).
      assert.strictEqual(state.territories[testKey].zone, originalZone,
        `iter=${iter}: territory zone must NOT change immediately after setPendingZone`);

      // Queue must NOT be consumed.
      assert.strictEqual(JSON.stringify(nation.zoneQueue), originalQueueSnap,
        `iter=${iter}: zone queue must NOT be consumed after setPendingZone`);

      // ── case C: applyPendingZones must flush pending → territory ──────────
      zs.applyPendingZones(state, nationId);

      // Territory must now reflect the new zone.
      assert.strictEqual(state.territories[testKey].zone, validType,
        `iter=${iter}: territory zone must equal '${validType}' after applyPendingZones`);

      // Pending map must be cleared.
      assert.strictEqual(Object.keys(nation.zonePending).length, 0,
        `iter=${iter}: zonePending must be empty after applyPendingZones`);
    }

    // ── case D: setZone itself must stage (not apply immediately) ──────────
    {
      const anotherValidType = randChoice(rand, ZONE_TYPES);
      nation.zonePending = {};

      const queueSnap  = JSON.stringify(nation.zoneQueue);
      const beforeZone = state.territories[testKey].zone;

      const result = zs.setZone(state, nationId, testKey, anotherValidType);

      // The zone must be in pending.
      assert.strictEqual(nation.zonePending[testKey], anotherValidType,
        `iter=${iter}: setZone must stage change in zonePending`);

      // The zone in territory must still be unchanged.
      assert.strictEqual(state.territories[testKey].zone, beforeZone,
        `iter=${iter}: setZone must NOT change territory zone immediately`);

      // Queue must not be consumed.
      assert.strictEqual(JSON.stringify(nation.zoneQueue), queueSnap,
        `iter=${iter}: setZone must not consume the zone queue`);
    }
  }
});

// ─── Unit: initQueue returns exactly 5 Conservation slots ────────────────────

test('unit: initQueue() returns exactly 5 Conservation slots', () => {
  const zs = new ZoneSystem();
  const queue = zs.initQueue();

  assert.ok(Array.isArray(queue), 'initQueue must return an array');
  assert.strictEqual(queue.length, 5, 'initQueue must return exactly 5 slots');
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(queue[i], 'Conservation',
      `initQueue slot ${i} must be Conservation`);
  }
});

// ─── Unit: consumeQueue returns head and new 5-slot queue ────────────────────

test('unit: consumeQueue(queue) returns { zoneType: head, newQueue: [...remaining, Conservation] }', () => {
  const zs    = new ZoneSystem();
  const queue = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

  const { zoneType, newQueue } = zs.consumeQueue(queue);

  assert.strictEqual(zoneType, 'Industrial',
    'consumeQueue must return first slot as zoneType');
  assert.strictEqual(newQueue.length, 5,
    'newQueue must have exactly 5 slots');
  assert.deepStrictEqual(
    newQueue,
    ['Residential', 'Commercial', 'Military', 'Conservation', 'Conservation'],
    'newQueue must shift remaining slots and append Conservation',
  );

  // Input must not be mutated.
  assert.deepStrictEqual(queue, ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'],
    'consumeQueue must not mutate the input queue');
});

// ─── Unit: setZone accepts all 5 valid types ─────────────────────────────────

test('unit: setZone accepts any of the 5 valid zone types without throwing', () => {
  const zs = new ZoneSystem();

  for (const validType of ZONE_TYPES) {
    const nationId = `vt_${validType}`;
    const state    = makeState({ nationId, zones: ['Conservation'] });

    assert.doesNotThrow(
      () => zs.setZone(state, nationId, '0,0', validType),
      `setZone must accept valid zone type '${validType}'`,
    );
  }
});

// ─── Unit: setZone rejects unknown types ─────────────────────────────────────

test('unit: setZone rejects unknown zone types with an error and leaves state unchanged', () => {
  const zs       = new ZoneSystem();
  const nationId = 'rej';
  const state    = makeState({ nationId, zones: ['Conservation'] });

  const badTypes = ['Farmland', 'military', 'MILITARY', '', 'Unknown', null];

  for (const bad of badTypes) {
    const snapZone    = state.territories['0,0'].zone;
    const snapPending = JSON.stringify(state.nations[nationId].zonePending);

    let rejected = false;
    try {
      const result = zs.setZone(state, nationId, '0,0', bad);
      // If it doesn't throw, it must return { ok: false }
      if (result && result.ok === false) rejected = true;
    } catch {
      rejected = true;
    }

    assert.ok(rejected,
      `setZone must reject invalid type '${bad}'`);
    assert.strictEqual(state.territories['0,0'].zone, snapZone,
      `zone must be unchanged after rejecting '${bad}'`);
    assert.strictEqual(JSON.stringify(state.nations[nationId].zonePending), snapPending,
      `zonePending must be unchanged after rejecting '${bad}'`);
  }
});

// ─── Unit: setPendingZone stores in zonePending without changing territory ────

test('unit: setPendingZone(state, nationId, key, zoneType) stores in zonePending without changing territory.zone', () => {
  const zs       = new ZoneSystem();
  const nationId = 'pend';
  const state    = makeState({ nationId, zones: ['Conservation', 'Conservation'] });

  const key          = '0,0';
  const originalZone = state.territories[key].zone;

  zs.setPendingZone(state, nationId, key, 'Military');

  // Pending must be set.
  assert.strictEqual(state.nations[nationId].zonePending[key], 'Military',
    'zonePending[key] must be set to the new zone type');

  // Territory zone must NOT be changed yet.
  assert.strictEqual(state.territories[key].zone, originalZone,
    'territory zone must not change after setPendingZone');
});

// ─── Unit: applyPendingZones moves all pending zones and clears map ───────────

test('unit: applyPendingZones(state, nationId) moves all pending zones into territories and clears pending', () => {
  const zs       = new ZoneSystem();
  const nationId = 'apply';
  const state    = makeState({ nationId, zones: ['Conservation', 'Conservation', 'Conservation'] });
  const nation   = state.nations[nationId];

  // Stage two pending changes.
  nation.zonePending = {
    '0,0': 'Industrial',
    '1,0': 'Residential',
  };

  zs.applyPendingZones(state, nationId);

  // Territory zones must reflect the pending changes.
  assert.strictEqual(state.territories['0,0'].zone, 'Industrial',
    'territory 0,0 must be Industrial after applyPendingZones');
  assert.strictEqual(state.territories['1,0'].zone, 'Residential',
    'territory 1,0 must be Residential after applyPendingZones');

  // Untouched territory must remain Conservation.
  assert.strictEqual(state.territories['2,0'].zone, 'Conservation',
    'territory 2,0 must stay Conservation (no pending change)');

  // Pending map must be empty.
  assert.strictEqual(Object.keys(nation.zonePending).length, 0,
    'zonePending must be empty after applyPendingZones');
});

// ─── Unit: computeShares returns correct values summing to ~100 ───────────────

test('unit: computeShares(state, nationId) returns object with all 5 zone type keys summing to ~100', () => {
  const zs       = new ZoneSystem();
  const nationId = 'shares';

  // 4 Industrial, 3 Residential, 2 Commercial, 1 Military, 2 Conservation = 12 total
  const state = makeState({
    nationId,
    zones: [
      'Industrial', 'Industrial', 'Industrial', 'Industrial',
      'Residential', 'Residential', 'Residential',
      'Commercial', 'Commercial',
      'Military',
      'Conservation', 'Conservation',
    ],
  });

  const shares = zs.computeShares(state, nationId);

  // All 5 keys must be present.
  for (const type of ZONE_TYPES) {
    assert.ok(type in shares, `computeShares must include key '${type}'`);
  }

  // Check specific expected values (trunc2 formula).
  const total = 12;
  const expected = {
    Industrial:   trunc2(4 / total * 100),   // 33.33
    Residential:  trunc2(3 / total * 100),   // 25
    Commercial:   trunc2(2 / total * 100),   // 16.66
    Military:     trunc2(1 / total * 100),   // 8.33
    Conservation: trunc2(2 / total * 100),   // 16.66
  };

  for (const [type, exp] of Object.entries(expected)) {
    assert.ok(
      Math.abs(shares[type] - exp) < 0.01,
      `computeShares['${type}'] must be ~${exp}; got ${shares[type]}`,
    );
  }

  // Sum must be ~100.
  const sum = Object.values(shares).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 100) < 0.1, `shares must sum to ~100; got ${sum}`);
});

// ─── Unit: getModifiers returns all 5 zone types with correct modifier states ─

test('unit: getModifiers(state, nationId) returns {Industrial,Residential,Commercial,Military,Conservation} each in {boost,neutral,penalty}', () => {
  const zs       = new ZoneSystem();
  const nationId = 'mods';

  // 50 territories: 40 Industrial (80% → boost), 1 Military (2% → penalty), 9 Conservation (18% → neutral)
  // Residential, Commercial have 0% → penalty
  const zones = [
    ...Array(40).fill('Industrial'),
    ...Array(1).fill('Military'),
    ...Array(9).fill('Conservation'),
  ];
  const state = makeState({ nationId, zones });
  const mods  = zs.getModifiers(state, nationId);

  const VALID_MODIFIER_VALUES = new Set(['boost', 'neutral', 'penalty']);

  for (const type of ZONE_TYPES) {
    assert.ok(type in mods,
      `getModifiers must include key '${type}'`);
    assert.ok(VALID_MODIFIER_VALUES.has(mods[type]),
      `getModifiers['${type}'] must be one of boost/neutral/penalty; got '${mods[type]}'`);
  }

  // Check expected modifiers.
  assert.strictEqual(mods['Industrial'],   'boost',   'Industrial at 80% must be boost');
  assert.strictEqual(mods['Military'],     'penalty', 'Military at 2% must be penalty');
  assert.strictEqual(mods['Residential'],  'penalty', 'Residential at 0% must be penalty');
  assert.strictEqual(mods['Commercial'],   'penalty', 'Commercial at 0% must be penalty');
  assert.strictEqual(mods['Conservation'], 'neutral', 'Conservation at 18% must be neutral');
});

// ─── Unit: 0-territory nation → computeShares all zeros, getModifiers all neutral ───

test('unit: 0-territory nation — computeShares returns all zeros without error; getModifiers returns all neutral', () => {
  const zs       = new ZoneSystem();
  const nationId = 'zero';
  const state    = makeState({ nationId, zones: [] });  // no territories

  // computeShares must not throw.
  let shares;
  assert.doesNotThrow(() => {
    shares = zs.computeShares(state, nationId);
  }, 'computeShares must not throw for 0-territory nation');

  for (const type of ZONE_TYPES) {
    assert.ok(type in shares, `computeShares must include key '${type}' for 0-territory nation`);
    assert.strictEqual(shares[type], 0,
      `computeShares['${type}'] must be 0 for 0-territory nation; got ${shares[type]}`);
  }

  // getModifiers must not throw.
  let mods;
  assert.doesNotThrow(() => {
    mods = zs.getModifiers(state, nationId);
  }, 'getModifiers must not throw for 0-territory nation');

  for (const type of ZONE_TYPES) {
    assert.ok(type in mods, `getModifiers must include key '${type}' for 0-territory nation`);
    assert.strictEqual(mods[type], 'neutral',
      `getModifiers['${type}'] must be 'neutral' for 0-territory nation; got '${mods[type]}'`);
  }

  // Queue must still be viewable and editable.
  const nation = state.nations[nationId];
  assert.ok(Array.isArray(nation.zoneQueue),
    'zoneQueue must remain an array for 0-territory nation');
  assert.doesNotThrow(() => {
    zs.consumeQueue(nation.zoneQueue);
  }, 'consumeQueue must not throw for 0-territory nation queue');
});

// ─── Unit: consuming a mixed queue 5 times returns all types in order ─────────

test('unit: consuming 5 times from a mixed queue returns the original 5 types in order with Conservation-refilled tail each time', () => {
  const zs = new ZoneSystem();

  const original = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];
  let   queue    = [...original];

  for (let i = 0; i < 5; i++) {
    const { zoneType, newQueue } = zs.consumeQueue(queue);

    assert.strictEqual(zoneType, original[i],
      `consume#${i}: zoneType must be '${original[i]}'`);
    assert.strictEqual(newQueue.length, 5,
      `consume#${i}: newQueue length must be 5`);
    assert.strictEqual(newQueue[4], 'Conservation',
      `consume#${i}: refilled tail must be Conservation`);

    queue = newQueue;
  }

  // After 5 consumes the queue is all Conservation.
  assert.deepStrictEqual(queue, Array(5).fill('Conservation'),
    'after 5 consumes the queue must be all Conservation');
});

// ─── Unit: changing a zone stores it pending, NOT in territory immediately ────

test('unit: calling setZone stores the change in zonePending and does NOT change territory.zone immediately', () => {
  const zs       = new ZoneSystem();
  const nationId = 'immediate';
  const state    = makeState({ nationId, zones: ['Conservation'] });

  zs.setZone(state, nationId, '0,0', 'Residential');

  assert.strictEqual(state.territories['0,0'].zone, 'Conservation',
    'territory zone must still be Conservation immediately after setZone (deferred)');
  assert.strictEqual(state.nations[nationId].zonePending['0,0'], 'Residential',
    'zonePending must hold the new zone type after setZone');
});

// ─── Unit: after applyPendingZones territory reflects the change ──────────────

test('unit: after applyPendingZones, territory.zone reflects the change and pending is cleared', () => {
  const zs       = new ZoneSystem();
  const nationId = 'applied';
  const state    = makeState({ nationId, zones: ['Conservation'] });

  zs.setZone(state, nationId, '0,0', 'Military');

  // Before apply: still Conservation.
  assert.strictEqual(state.territories['0,0'].zone, 'Conservation',
    'zone must be Conservation before apply');

  zs.applyPendingZones(state, nationId);

  // After apply: Military.
  assert.strictEqual(state.territories['0,0'].zone, 'Military',
    'zone must be Military after applyPendingZones');
  assert.strictEqual(Object.keys(state.nations[nationId].zonePending).length, 0,
    'zonePending must be empty after applyPendingZones');
});

// ─── Unit: editQueueSlot changes only the target slot ─────────────────────────

test('unit: editQueueSlot(queue, index, zoneType) returns new queue with only slot[index] changed', () => {
  const zs = new ZoneSystem();

  const original = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

  for (let idx = 0; idx < 5; idx++) {
    const newType  = ZONE_TYPES[(idx + 2) % ZONE_TYPES.length];
    const newQueue = zs.editQueueSlot(original, idx, newType);

    assert.strictEqual(newQueue.length, 5,
      `editQueueSlot at index ${idx} must return a 5-slot queue`);
    assert.strictEqual(newQueue[idx], newType,
      `editQueueSlot must set slot ${idx} to '${newType}'`);

    // All other slots must be unchanged.
    for (let j = 0; j < 5; j++) {
      if (j !== idx) {
        assert.strictEqual(newQueue[j], original[j],
          `editQueueSlot must not change slot ${j} when editing slot ${idx}`);
      }
    }

    // Input must not be mutated.
    assert.deepStrictEqual(original, ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'],
      'editQueueSlot must not mutate the input queue');
  }
});

// ─── Unit: editQueueSlot rejects invalid zone types ──────────────────────────

test('unit: editQueueSlot rejects invalid zone types without mutating the queue', () => {
  const zs       = new ZoneSystem();
  const original = ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'];

  const badTypes = ['Farmland', '', null, 42, 'military'];

  for (const bad of badTypes) {
    let rejected = false;
    try {
      const result = zs.editQueueSlot(original, 0, bad);
      if (result && result.ok === false) rejected = true;
    } catch {
      rejected = true;
    }

    assert.ok(rejected,
      `editQueueSlot must reject invalid type '${bad}'`);
    assert.deepStrictEqual(original, Array(5).fill('Conservation'),
      `input queue must not be mutated after rejecting '${bad}'`);
  }
});

// ─── Unit: any 5^5 slot combinations accepted (repeats allowed) ───────────────

test('unit: all 5^5 = 3125 unique slot combinations are accepted by editQueueSlot (all repeats allowed)', () => {
  const zs = new ZoneSystem();
  const rand = mulberry32(0xABC1);

  // Sample 200 random combinations; each must succeed without throwing.
  for (let trial = 0; trial < 200; trial++) {
    const slots = Array.from({ length: 5 }, () => randChoice(rand, ZONE_TYPES));
    let result;
    assert.doesNotThrow(() => {
      // Build the queue by editing each slot.
      let q = zs.initQueue();
      for (let i = 0; i < 5; i++) {
        q = zs.editQueueSlot(q, i, slots[i]);
      }
      result = q;
    }, `arbitrary slot combination [${slots.join(',')}] must be accepted`);

    // The resulting queue must reflect the requested slots.
    if (result) {
      assert.deepStrictEqual(result, slots,
        `queue must equal the requested slots [${slots.join(',')}]`);
    }
  }
});

// ─── Unit: getZone returns zone string for a territory ────────────────────────

test('unit: getZone(state, key) returns the zone string for a claimed territory', () => {
  const zs       = new ZoneSystem();
  const nationId = 'gz';
  const state    = makeState({
    nationId,
    zones: ['Industrial', 'Residential', 'Military'],
  });

  assert.strictEqual(zs.getZone(state, '0,0'), 'Industrial',
    'getZone must return Industrial for tile 0,0');
  assert.strictEqual(zs.getZone(state, '1,0'), 'Residential',
    'getZone must return Residential for tile 1,0');
  assert.strictEqual(zs.getZone(state, '2,0'), 'Military',
    'getZone must return Military for tile 2,0');
});

// ─── Unit: getZone returns undefined/null for unclaimed tiles without throwing ─

test('unit: getZone(state, key) returns undefined or null for unclaimed/absent tiles without throwing', () => {
  const zs       = new ZoneSystem();
  const nationId = 'gz2';
  const state    = makeState({ nationId, zones: [] });

  let result;
  assert.doesNotThrow(() => {
    result = zs.getZone(state, '999,999');
  }, 'getZone must not throw for absent tile');

  assert.ok(result === undefined || result === null,
    `getZone must return undefined or null for absent tile; got ${result}`);
});

// ─── Unit: normalizeQueue backfills to exactly 5 Conservation slots ───────────

test('unit: normalizeQueue backfills a short queue to 5 Conservation-padded slots', () => {
  const zs = new ZoneSystem();

  const cases = [
    { input: [],                                                   preservedLen: 0 },
    { input: ['Industrial'],                                       preservedLen: 1 },
    { input: ['Industrial', 'Military'],                           preservedLen: 2 },
    { input: ['Industrial', 'Military', 'Residential'],            preservedLen: 3 },
    { input: ['Industrial', 'Military', 'Residential', 'Commercial'], preservedLen: 4 },
    { input: ['Industrial', 'Military', 'Residential', 'Commercial', 'Conservation'], preservedLen: 5 },
  ];

  for (const { input, preservedLen } of cases) {
    const result = zs.normalizeQueue(input);
    assert.strictEqual(result.length, 5,
      `normalizeQueue([${input.join(',')}]) must return 5-slot queue`);
    for (let i = 0; i < preservedLen; i++) {
      assert.strictEqual(result[i], input[i],
        `slot ${i} must be preserved as '${input[i]}'`);
    }
    for (let i = preservedLen; i < 5; i++) {
      assert.strictEqual(result[i], 'Conservation',
        `backfilled slot ${i} must be Conservation`);
    }
  }
});

// ─── Unit: serializeQueue / deserializeQueue identity ────────────────────────

test('unit: serializeQueue + deserializeQueue produces an identical queue', () => {
  const zs = new ZoneSystem();

  const queues = [
    ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'],
    ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'],
    ['Industrial', 'Industrial', 'Industrial', 'Industrial', 'Industrial'],
    ['Military', 'Military', 'Conservation', 'Residential', 'Commercial'],
  ];

  for (const queue of queues) {
    const serialized   = zs.serializeQueue(queue);
    const deserialized = zs.deserializeQueue(serialized);

    assert.deepStrictEqual(deserialized, queue,
      `queue [${queue.join(',')}] must round-trip through serialize/deserialize`);
    assert.strictEqual(deserialized.length, 5,
      'deserialized queue must have exactly 5 slots');
  }
});

// ─── Unit: computeShares for single-type monopoly ────────────────────────────

test('unit: computeShares for 100% single-zone-type nation returns 100 for that type and 0 for others', () => {
  const zs = new ZoneSystem();

  for (const dominantType of ZONE_TYPES) {
    const nationId = `mono_${dominantType}`;
    const state    = makeState({ nationId, zones: Array(10).fill(dominantType) });

    const shares = zs.computeShares(state, nationId);

    assert.ok(Math.abs(shares[dominantType] - 100) < 0.01,
      `${dominantType} monopoly: share must be ~100%; got ${shares[dominantType]}`);

    for (const otherType of ZONE_TYPES) {
      if (otherType !== dominantType) {
        assert.strictEqual(shares[otherType], 0,
          `${dominantType} monopoly: ${otherType} share must be 0; got ${shares[otherType]}`);
      }
    }

    // getModifiers: dominant type must be boost (100 > 33), others must be penalty (0 < 10).
    const mods = zs.getModifiers(state, nationId);
    assert.strictEqual(mods[dominantType], 'boost',
      `${dominantType} monopoly: dominant type modifier must be 'boost'`);
    for (const otherType of ZONE_TYPES) {
      if (otherType !== dominantType) {
        assert.strictEqual(mods[otherType], 'penalty',
          `${dominantType} monopoly: ${otherType} modifier must be 'penalty' (0% < 10%)`);
      }
    }
  }
});
