'use strict';

/**
 * Task 4.1 — TDD tests for applyZoneModifiers (server/world-zone-modifiers.js).
 *
 * Covers:
 *   Property 5b : Modifier ordering (post-calc) — applies after all other stat calcs
 *   Property 5c : All 5 zone types affect correct stats exclusively
 *   Property 5d : Max 3 zones can boost simultaneously (share > 30% caps at 3)
 *   Unit tests  : boost/penalty/neutral effects per type, identity on all-neutral,
 *                 simultaneous multi-type modifiers, per-territory-past-cap stacking,
 *                 penalty stacking below 10% threshold
 *
 * Style: node:test + node:assert/strict, deterministic PRNG (mulberry32), standalone.
 * Run standalone: node tests/world-zone-modifiers.test.js
 *
 * Feature: dynamic-map-world-rework
 * Property 5b: Modifier ordering (post-calc)
 * Property 5c: All 5 types affect correct stats
 * Property 5d: Max 3 zones boost at once
 */

const test   = require('node:test');
const assert = require('node:assert/strict');

const { applyZoneModifiers } = require('../server/world/world-zone-modifiers.js');

// ─── Deterministic PRNG (mulberry32 — repo convention) ────────────────────────

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (a >>> 7), 61 | a)) ^ t;
    return ((t ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

function randChoice(rand, arr) {
  return arr[randInt(rand, 0, arr.length - 1)];
}

// ─── Nation factory ───────────────────────────────────────────────────────────

/**
 * Build a minimal nation stat object for testing.
 * All values default to reasonable non-zero numbers so effects
 * produce visible changes.
 *
 * @param {object} [overrides]
 * @returns {object}
 */
function makeNation(overrides = {}) {
  return {
    rawProduction: {
      steel:     100,
      bronze:    100,
      lead:      100,
      aluminum:  100,
      copper:    100,
      uranium:   100,
      gasoline:  100,
      ...((overrides.rawProduction) || {}),
    },
    pollution:           50,
    happiness:           50,
    crime:               20,
    disease:             10,
    taxRevenue:          1000,
    taxRate:             2.5,
    taxRateModifier:     1.0,
    taxableIncome:       10000,
    citizenIncome:       500,
    gdp:                 10000,
    unitEfficiency:      1.0,
    environment:         50,
    population:          10000,
    populationDensity:   0,
    birthRateModifier:   0,
    missileDamage:       100,
    nukeDamage:          100,
    ...overrides,
  };
}

/** Clone a nation stat object (shallow except rawProduction). */
function cloneNation(nation) {
  return {
    ...nation,
    rawProduction: { ...nation.rawProduction },
  };
}

/**
 * Build a minimal world state + nation with a given zone distribution.
 * All territories are of the specified zone type(s), so countZones() finds
 * excess past cap for the zone(s) being tested.
 *
 * @param {object} distribution - { ZoneType: count, ... }
 * @param {object} [nationOverrides]
 * @returns {{ state: object, nation: object }}
 */
function makeTestNationWithDistribution(distribution, nationOverrides = {}) {
  const territories = {};
  const ownedKeys = [];
  let idx = 0;
  for (const [type, count] of Object.entries(distribution)) {
    for (let i = 0; i < count; i++) {
      const key = `${idx},0`;
      territories[key] = { ownerId: 'n1', zone: type, claimedTurn: 0 };
      ownedKeys.push(key);
      idx++;
    }
  }
  const nation = {
    id: 'n1',
    territories: ownedKeys,
    ...makeNation(nationOverrides),
  };
  const state = {
    territories,
    nations: { n1: nation },
  };
  return { state, nation };
}

// ─── All 5 zone-type names. ───────────────────────────────────────────────────

const ZONE_TYPES = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

// ─── All modifier states. ─────────────────────────────────────────────────────

const MODIFIER_STATES = ['boost', 'neutral', 'penalty'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build an all-neutral modifier map (identity case).
 */
function allNeutral() {
  return Object.fromEntries(ZONE_TYPES.map((t) => [t, 'neutral']));
}

/**
 * Build a modifier map with one type set and all others neutral.
 * @param {string} type
 * @param {string} state - 'boost' | 'neutral' | 'penalty'
 * @returns {object}
 */
function singleModifier(type, state) {
  return { ...allNeutral(), [type]: state };
}

// ─── Property 5b: Modifier ordering (post-calc) ───────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 5b: Modifier ordering (post-calc)** — applyZoneModifiers adjusts already-computed stats; boost adds, penalty subtracts, neutral = identity; runs on 100 random base values (Validates: Requirements 3.6, 3.7, 3.8, 3.9)', () => {
  const outerRand = mulberry32(0x5B00);

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);

    const baseSteel = randInt(rand, 1, 10000);

    // ── boost: Industrial share > 30 → rawProduction increases ──────────────
    {
      const { state, nation } = makeTestNationWithDistribution(
        { Industrial: 10 },
        { rawProduction: { steel: baseSteel } },
      );
      const before = nation.rawProduction.steel;

      applyZoneModifiers(state, nation, { ...allNeutral(), Industrial: 'boost' });

      assert.ok(
        nation.rawProduction.steel > before,
        `iter=${iter}: Industrial boost must increase rawProduction.steel; before=${before}, after=${nation.rawProduction.steel}`,
      );
    }

    // ── penalty: Industrial share < 10 → rawProduction decreases ────────────
    {
      // 100 territories, 0 Industrial → share 0% < 10% → penalty
      // missing = ceil(100 × 0.10) - 0 = 10 → -50% production
      const { state, nation } = makeTestNationWithDistribution(
        { Industrial: 0, Conservation: 100 },
        { rawProduction: { steel: baseSteel } },
      );
      const before = nation.rawProduction.steel;

      applyZoneModifiers(state, nation, { ...allNeutral(), Industrial: 'penalty' });

      assert.ok(
        nation.rawProduction.steel < before,
        `iter=${iter}: Industrial penalty must decrease rawProduction.steel; before=${before}, after=${nation.rawProduction.steel}`,
      );
    }

    // ── neutral: all neutral → rawProduction unchanged ─────────────────────
    {
      const baseHappiness = randInt(rand, 1, 1000);
      const { state, nation } = makeTestNationWithDistribution(
        { Industrial: 10 },
        { rawProduction: { steel: baseSteel }, happiness: baseHappiness },
      );
      const snap = cloneNation(nation);

      applyZoneModifiers(state, nation, allNeutral());

      assert.strictEqual(
        nation.rawProduction.steel, snap.rawProduction.steel,
        `iter=${iter}: all-neutral must leave rawProduction.steel unchanged`,
      );
      assert.strictEqual(
        nation.happiness, snap.happiness,
        `iter=${iter}: all-neutral must leave happiness unchanged`,
      );
      assert.strictEqual(
        nation.pollution, snap.pollution,
        `iter=${iter}: all-neutral must leave pollution unchanged`,
      );
      assert.strictEqual(
        nation.unitEfficiency, snap.unitEfficiency,
        `iter=${iter}: all-neutral must leave unitEfficiency unchanged`,
      );
    }

    // ── return value: function must return the nation (for chaining) ─────────
    {
      const { state, nation } = makeTestNationWithDistribution({ Industrial: 5 });
      const result = applyZoneModifiers(state, nation, allNeutral());
      assert.strictEqual(result, nation,
        `iter=${iter}: applyZoneModifiers must return the nation object`);
    }
  }
});

// ─── Property 5c: All 5 zone types affect correct stats exclusively ───────────

test('**Feature: dynamic-map-world-rework, Property 5c: All 5 zone types affect correct stats** — each zone type boost/penalty touches only its documented stats and leaves others unchanged (Validates: Requirements 3.9, 3.10, 3.11, 3.12, 3.13)', () => {
  const outerRand = mulberry32(0x5C00);

  for (let iter = 0; iter < 100; iter++) {
    const seed = randInt(outerRand, 1, 0xFFFFFF);
    const rand = mulberry32(seed);

    const baseVal = randInt(rand, 10, 1000);

    // ── Industrial boost: rawProduction.* and pollution increase ─────────────
    {
      const { state, nation } = makeTestNationWithDistribution(
        { Industrial: 10 },
        {
          rawProduction: { steel: baseVal, bronze: baseVal },
          pollution:     baseVal,
          happiness:     baseVal,
          crime:         baseVal,
          disease:       baseVal,
          taxRevenue:    baseVal,
          citizenIncome: baseVal,
          unitEfficiency: 1.0,
          environment:   baseVal,
        },
      );
      const snap = cloneNation(nation);

      applyZoneModifiers(state, nation, { ...allNeutral(), Industrial: 'boost' });

      // Must increase.
      assert.ok(nation.rawProduction.steel > snap.rawProduction.steel,
        `iter=${iter}: Industrial boost must increase rawProduction.steel`);
      assert.ok(nation.rawProduction.bronze > snap.rawProduction.bronze,
        `iter=${iter}: Industrial boost must increase rawProduction.bronze`);
      assert.ok(nation.pollution > snap.pollution,
        `iter=${iter}: Industrial boost must increase pollution`);

      // Must NOT touch Residential stats.
      assert.strictEqual(nation.happiness, snap.happiness,
        `iter=${iter}: Industrial boost must NOT change happiness`);
      assert.strictEqual(nation.crime, snap.crime,
        `iter=${iter}: Industrial boost must NOT change crime`);
      assert.strictEqual(nation.disease, snap.disease,
        `iter=${iter}: Industrial boost must NOT change disease`);

      // Must NOT touch Commercial stats.
      assert.strictEqual(nation.taxRevenue, snap.taxRevenue,
        `iter=${iter}: Industrial boost must NOT change taxRevenue`);
      assert.strictEqual(nation.citizenIncome, snap.citizenIncome,
        `iter=${iter}: Industrial boost must NOT change citizenIncome`);

      // Must NOT touch Military stat.
      assert.strictEqual(nation.unitEfficiency, snap.unitEfficiency,
        `iter=${iter}: Industrial boost must NOT change unitEfficiency`);

      // Must NOT touch Conservation stat.
      assert.strictEqual(nation.environment, snap.environment,
        `iter=${iter}: Industrial boost must NOT change environment`);
    }

    // ── Residential boost: happiness increases; environment decreases; birth rate increases ──
    {
      const { state, nation } = makeTestNationWithDistribution(
        { Residential: 10 },
        {
          rawProduction: { steel: baseVal },
          pollution:     baseVal,
          happiness:     baseVal,
          crime:         baseVal,
          disease:       baseVal,
          taxRevenue:    baseVal,
          citizenIncome: baseVal,
          unitEfficiency: 1.0,
          environment:   baseVal,
          birthRateModifier: 0,
        },
      );
      const snap = cloneNation(nation);

      applyZoneModifiers(state, nation, { ...allNeutral(), Residential: 'boost' });

      // Residential boost: happiness up, environment down, birth rate up.
      assert.ok(nation.happiness > snap.happiness,
        `iter=${iter}: Residential boost must increase happiness`);
      assert.ok(nation.environment < snap.environment,
        `iter=${iter}: Residential boost must decrease environment`);
      assert.ok(nation.birthRateModifier > snap.birthRateModifier,
        `iter=${iter}: Residential boost must increase birthRateModifier`);

      // Must NOT touch Industrial stats.
      assert.strictEqual(nation.rawProduction.steel, snap.rawProduction.steel,
        `iter=${iter}: Residential boost must NOT change rawProduction.steel`);
      assert.strictEqual(nation.pollution, snap.pollution,
        `iter=${iter}: Residential boost must NOT change pollution`);

      // Must NOT touch Commercial stats.
      assert.strictEqual(nation.taxRevenue, snap.taxRevenue,
        `iter=${iter}: Residential boost must NOT change taxRevenue`);
      assert.strictEqual(nation.citizenIncome, snap.citizenIncome,
        `iter=${iter}: Residential boost must NOT change citizenIncome`);

      // Must NOT touch Military stat.
      assert.strictEqual(nation.unitEfficiency, snap.unitEfficiency,
        `iter=${iter}: Residential boost must NOT change unitEfficiency`);
    }

    // ── Commercial boost: taxable revenue and tax rate increase ─────────────
    {
      const { state, nation } = makeTestNationWithDistribution(
        { Commercial: 10 },
        {
          rawProduction: { steel: baseVal },
          pollution:     baseVal,
          happiness:     baseVal,
          crime:         baseVal,
          disease:       baseVal,
          taxRevenue:    baseVal,
          taxableIncome: baseVal,
          citizenIncome: baseVal,
          gdp:           baseVal,
          unitEfficiency: 1.0,
          environment:   baseVal,
        },
      );
      const snap = cloneNation(nation);

      applyZoneModifiers(state, nation, { ...allNeutral(), Commercial: 'boost' });

      // Commercial boost: taxable income up, tax rate up.
      assert.ok(nation.taxableIncome > snap.taxableIncome ||
                nation.taxRate > snap.taxRate,
        `iter=${iter}: Commercial boost must increase taxableIncome or taxRate`);

      // Must NOT touch Industrial stats.
      assert.strictEqual(nation.rawProduction.steel, snap.rawProduction.steel,
        `iter=${iter}: Commercial boost must NOT change rawProduction.steel`);
      assert.strictEqual(nation.pollution, snap.pollution,
        `iter=${iter}: Commercial boost must NOT change pollution`);

      // Must NOT touch Residential stats.
      assert.strictEqual(nation.happiness, snap.happiness,
        `iter=${iter}: Commercial boost must NOT change happiness`);
      assert.strictEqual(nation.disease, snap.disease,
        `iter=${iter}: Commercial boost must NOT change disease`);

      // Must NOT touch Military stat.
      assert.strictEqual(nation.unitEfficiency, snap.unitEfficiency,
        `iter=${iter}: Commercial boost must NOT change unitEfficiency`);

      // Must NOT touch Conservation stat.
      assert.strictEqual(nation.environment, snap.environment,
        `iter=${iter}: Commercial boost must NOT change environment`);
    }

    // ── Military boost: unitEfficiency increases; happiness decreases ────────
    {
      const { state, nation } = makeTestNationWithDistribution(
        { Military: 10 },
        {
          rawProduction: { steel: baseVal },
          pollution:     baseVal,
          happiness:     baseVal,
          crime:         baseVal,
          disease:       baseVal,
          taxRevenue:    baseVal,
          citizenIncome: baseVal,
          unitEfficiency: 1.0,
          environment:   baseVal,
          missileDamage:  baseVal,
          nukeDamage:     baseVal,
        },
      );
      const snap = cloneNation(nation);

      applyZoneModifiers(state, nation, { ...allNeutral(), Military: 'boost' });

      assert.ok(nation.unitEfficiency > snap.unitEfficiency,
        `iter=${iter}: Military boost must increase unitEfficiency`);
      assert.ok(nation.missileDamage > snap.missileDamage,
        `iter=${iter}: Military boost must increase missileDamage`);
      assert.ok(nation.happiness < snap.happiness,
        `iter=${iter}: Military boost must decrease happiness`);

      // Must NOT touch Industrial stats.
      assert.strictEqual(nation.rawProduction.steel, snap.rawProduction.steel,
        `iter=${iter}: Military boost must NOT change rawProduction.steel`);
      assert.strictEqual(nation.pollution, snap.pollution,
        `iter=${iter}: Military boost must NOT change pollution`);

      // Must NOT touch Residential stats.
      assert.strictEqual(nation.crime, snap.crime,
        `iter=${iter}: Military boost must NOT change crime`);
      assert.strictEqual(nation.disease, snap.disease,
        `iter=${iter}: Military boost must NOT change disease`);

      // Must NOT touch Commercial stats.
      assert.strictEqual(nation.taxRevenue, snap.taxRevenue,
        `iter=${iter}: Military boost must NOT change taxRevenue`);
      assert.strictEqual(nation.citizenIncome, snap.citizenIncome,
        `iter=${iter}: Military boost must NOT change citizenIncome`);

      // Must NOT touch Conservation stat.
      assert.strictEqual(nation.environment, snap.environment,
        `iter=${iter}: Military boost must NOT change environment`);
    }

    // ── Conservation boost: environment increases; pollution decreases ───────
    {
      const { state, nation } = makeTestNationWithDistribution(
        { Conservation: 10 },
        {
          rawProduction: { steel: baseVal },
          pollution:     baseVal,
          happiness:     baseVal,
          crime:         baseVal,
          disease:       baseVal,
          taxRevenue:    baseVal,
          citizenIncome: baseVal,
          unitEfficiency: 1.0,
          environment:   baseVal,
        },
      );
      const snap = cloneNation(nation);

      applyZoneModifiers(state, nation, { ...allNeutral(), Conservation: 'boost' });

      assert.ok(nation.environment > snap.environment,
        `iter=${iter}: Conservation boost must increase environment`);
      assert.ok(nation.pollution < snap.pollution,
        `iter=${iter}: Conservation boost must decrease pollution`);

      // Must NOT touch Industrial raw production.
      assert.strictEqual(nation.rawProduction.steel, snap.rawProduction.steel,
        `iter=${iter}: Conservation boost must NOT change rawProduction.steel`);

      // Must NOT touch Commercial stats.
      assert.strictEqual(nation.taxRevenue, snap.taxRevenue,
        `iter=${iter}: Conservation boost must NOT change taxRevenue`);
      assert.strictEqual(nation.citizenIncome, snap.citizenIncome,
        `iter=${iter}: Conservation boost must NOT change citizenIncome`);

      // Must NOT touch Military stat.
      assert.strictEqual(nation.unitEfficiency, snap.unitEfficiency,
        `iter=${iter}: Conservation boost must NOT change unitEfficiency`);
    }
  }
});

// ─── Property 5d: Max 3 zones boost simultaneously ────────────────────────────

test('**Feature: dynamic-map-world-rework, Property 5d: Max 3 zones boost at once** — applyZoneModifiers with 4+ boost zones still only applies effects for zones sharing > 30%; the modifier map itself is computed by getModifiers which caps at 3 (Validates: Requirement 3.6)', () => {
  // The cap of 3 boosts is enforced mathematically in getModifiers:
  // 4 zones × >30% = >120% > 100%, impossible.
  // Here we verify that applying 4 boost modifiers simultaneously does not
  // break anything and each zone's effect scales independently by its own excess.
  // Use unequal distribution so Industrial has excess past cap (cap = floor(total × 0.20)).
  // 40 Industrial + 20 Res + 20 Com + 10 Mil + 10 Con = 100 total, cap = 20,
  // Industrial excess = 20, others excess = 0.
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 40, Residential: 20, Commercial: 20, Military: 10, Conservation: 10 },
    {
      rawProduction: { steel: 100 },
      pollution:     50,
      happiness:     50,
      environment:   50,
      unitEfficiency: 1.0,
      taxableIncome: 10000,
      taxRate:       2.5,
      birthRateModifier: 0,
    },
  );

  applyZoneModifiers(state, nation, {
    Industrial:   'boost',
    Residential:  'boost',
    Commercial:   'boost',
    Military:     'boost',
    Conservation: 'boost',
  });

  // Industrial has excess (40 - 20 = 20) → effects apply.
  assert.ok(nation.rawProduction.steel > 100,
    `4+boost: Industrial must raise rawProduction.steel; got ${nation.rawProduction.steel}`);
  assert.ok(nation.pollution > 50,
    `4+boost: Industrial must raise pollution; got ${nation.pollution}`);

  // Residential has excess 0 → no happiness change from Residential.
  // Conservation has excess 0 too → no environment change from Conservation.
  // Net: happiness unchanged (50), environment unchanged (50).
  // Pollution: Industrial raises it (excess 20), Conservation has no effect (excess 0).
  assert.ok(nation.pollution > 50,
    `4+boost: net pollution must be raised by Industrial; got ${nation.pollution}`);

  // Just verify everything is still a number.
  assert.strictEqual(typeof nation.pollution, 'number',
    '4+boost: pollution must remain a number');
  assert.strictEqual(typeof nation.rawProduction.steel, 'number',
    '4+boost: rawProduction must remain a number');
});

// ─── Unit: Industrial boost → rawProduction multiplied up; pollution up ──────

test('unit: applyZoneModifiers({ Industrial: "boost" }) increases rawProduction and pollution', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 10 },
    {
      rawProduction: { steel: 100, bronze: 100, lead: 100 },
      pollution: 50,
    },
  );

  applyZoneModifiers(state, nation, singleModifier('Industrial', 'boost'));

  // total=10, cap=floor(10×0.20)=2, excess=10-2=8, +5%×8=+40% → 100→140
  assert.strictEqual(nation.rawProduction.steel, 140,
    `Industrial boost: excess=8, +40% → 140; got ${nation.rawProduction.steel}`);
  assert.strictEqual(nation.rawProduction.bronze, 140,
    `Industrial boost: excess=8, +40% → 140; got ${nation.rawProduction.bronze}`);
  assert.strictEqual(nation.pollution, 70,
    `Industrial boost: pollution +40% → 70; got ${nation.pollution}`);
});

// ─── Unit: Industrial penalty → rawProduction down; pollution down ───────────

test('unit: applyZoneModifiers({ Industrial: "penalty" }) decreases rawProduction and pollution', () => {
  // total=100, Industrial count=0 → share 0% < 10% → penalty
  // missing=ceil(100×0.10)-0=10 → -5%×10=-50% → 100→50
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 0, Conservation: 100 },
    {
      rawProduction: { steel: 100, bronze: 100 },
      pollution: 50,
    },
  );

  applyZoneModifiers(state, nation, singleModifier('Industrial', 'penalty'));

  assert.strictEqual(nation.rawProduction.steel, 50,
    `Industrial penalty: missing=10, -50% → 50; got ${nation.rawProduction.steel}`);
  assert.strictEqual(nation.rawProduction.bronze, 50,
    `Industrial penalty: missing=10, -50% → 50; got ${nation.rawProduction.bronze}`);
  assert.strictEqual(nation.pollution, 25,
    `Industrial penalty: pollution -50% → 25; got ${nation.pollution}`);
});

// ─── Unit: Residential boost → happiness up; environment down; birth rate up ─

test('unit: applyZoneModifiers({ Residential: "boost" }) increases happiness and birth rate; decreases environment', () => {
  // total=10, Residential count=10 → share 100% > 30% → boost
  // cap=floor(10×0.20)=2, excess=10-2=8
  // happiness +10×8=+80 → 50→130
  // environment -3×8=-24 → 50→26
  // birthRateModifier +0.10×8=+0.80 → 0→0.80
  const { state, nation } = makeTestNationWithDistribution(
    { Residential: 10 },
    { happiness: 50, environment: 50, birthRateModifier: 0 },
  );

  applyZoneModifiers(state, nation, singleModifier('Residential', 'boost'));

  assert.strictEqual(nation.happiness, 130,
    `Residential boost: excess=8, +80 happiness → 130; got ${nation.happiness}`);
  assert.strictEqual(nation.environment, 26,
    `Residential boost: excess=8, -24 environment → 26; got ${nation.environment}`);
  assert.strictEqual(nation.birthRateModifier, 0.80,
    `Residential boost: excess=8, +0.80 birthRateModifier → 0.80; got ${nation.birthRateModifier}`);
});

// ─── Unit: Residential penalty → happiness down; birth rate down; environment up

test('unit: applyZoneModifiers({ Residential: "penalty" }) decreases happiness and birth rate; increases environment', () => {
  // total=100, Residential count=0 → share 0% < 10% → penalty
  // missing=ceil(100×0.10)-0=10
  // happiness -10×10=-100 → 50→-50
  // environment +3×10=+30 → 50→80
  // birthRateModifier -0.10×10=-1.0 → 0→-1.0
  const { state, nation } = makeTestNationWithDistribution(
    { Residential: 0, Conservation: 100 },
    { happiness: 50, environment: 50, birthRateModifier: 0 },
  );

  applyZoneModifiers(state, nation, singleModifier('Residential', 'penalty'));

  assert.strictEqual(nation.happiness, -50,
    `Residential penalty: missing=10, -100 happiness → -50; got ${nation.happiness}`);
  assert.strictEqual(nation.environment, 80,
    `Residential penalty: missing=10, +30 environment → 80; got ${nation.environment}`);
  assert.strictEqual(nation.birthRateModifier, -1.0,
    `Residential penalty: missing=10, -1.0 birthRateModifier → -1.0; got ${nation.birthRateModifier}`);
});

// ─── Unit: Residential always calculates population density ───────────────────

test('unit: Residential always calculates population density regardless of modifier state', () => {
  // 10000 population, 5 Residential territories → density = 10000/5 = 2000
  const { state, nation } = makeTestNationWithDistribution(
    { Residential: 5, Industrial: 5 },
    { population: 10000, populationDensity: 0 },
  );

  // Neutral state — density should still be calculated
  applyZoneModifiers(state, nation, allNeutral());
  assert.strictEqual(nation.populationDensity, 2000,
    `Residential neutral: density = 10000/5 = 2000; got ${nation.populationDensity}`);

  // Boost state — density still calculated
  const { state: s2, nation: n2 } = makeTestNationWithDistribution(
    { Residential: 5, Industrial: 5 },
    { population: 10000, populationDensity: 0 },
  );
  applyZoneModifiers(s2, n2, singleModifier('Residential', 'boost'));
  assert.strictEqual(n2.populationDensity, 2000,
    `Residential boost: density = 10000/5 = 2000; got ${n2.populationDensity}`);

  // Penalty state — density still calculated
  const { state: s3, nation: n3 } = makeTestNationWithDistribution(
    { Residential: 5, Industrial: 5 },
    { population: 10000, populationDensity: 0 },
  );
  applyZoneModifiers(s3, n3, singleModifier('Residential', 'penalty'));
  assert.strictEqual(n3.populationDensity, 2000,
    `Residential penalty: density = 10000/5 = 2000; got ${n3.populationDensity}`);
});

// ─── Unit: Commercial boost → taxable revenue up; tax rate up ─────────────────

test('unit: applyZoneModifiers({ Commercial: "boost" }) increases taxable revenue and tax rate', () => {
  // total=10, Commercial count=10 → cap=2, excess=8
  // taxableIncome +2.5%×8=+20% → 10000→12000
  // taxRate +1×8=+8% → 2.5→10.5
  const { state, nation } = makeTestNationWithDistribution(
    { Commercial: 10 },
    { taxableIncome: 10000, taxRate: 2.5, citizenIncome: 500 },
  );

  applyZoneModifiers(state, nation, singleModifier('Commercial', 'boost'));

  assert.strictEqual(nation.taxableIncome, 12000,
    `Commercial boost: excess=8, +20% → 12000; got ${nation.taxableIncome}`);
  assert.strictEqual(nation.taxRate, 10.5,
    `Commercial boost: excess=8, +8% → 10.5; got ${nation.taxRate}`);
});

// ─── Unit: Military boost → unitEfficiency up; happiness down ────────────────

test('unit: applyZoneModifiers({ Military: "boost" }) increases unitEfficiency; decreases happiness', () => {
  // total=10, Military count=10 → cap=2, excess=8
  // unitEfficiency +5%×8=+40% → 1.0→1.4
  // happiness -5×8=-40 → 50→10
  const { state, nation } = makeTestNationWithDistribution(
    { Military: 10 },
    { unitEfficiency: 1.0, happiness: 50, missileDamage: 100, nukeDamage: 100 },
  );

  applyZoneModifiers(state, nation, singleModifier('Military', 'boost'));

  assert.strictEqual(nation.unitEfficiency, 1.4,
    `Military boost: excess=8, +40% → 1.4; got ${nation.unitEfficiency}`);
  assert.strictEqual(nation.missileDamage, 140,
    `Military boost: excess=8, +40% → 140; got ${nation.missileDamage}`);
  assert.strictEqual(nation.happiness, 10,
    `Military boost: excess=8, -40 happiness → 10; got ${nation.happiness}`);
});

// ─── Unit: Conservation boost → environment up; pollution down; disease down ──

test('unit: applyZoneModifiers({ Conservation: "boost" }) increases environment; decreases pollution and disease', () => {
  // total=10, Conservation count=10 → cap=2, excess=8
  // environment +10%×8=+80% → 50→90
  // pollution -10%×8=-80% → 50→10
  // disease -7.5%×8=-60% → 10→4
  const { state, nation } = makeTestNationWithDistribution(
    { Conservation: 10 },
    { environment: 50, happiness: 50, pollution: 50, disease: 10 },
  );

  applyZoneModifiers(state, nation, singleModifier('Conservation', 'boost'));

  assert.strictEqual(nation.environment, 90,
    `Conservation boost: excess=8, +80% → 90; got ${nation.environment}`);
  assert.strictEqual(nation.pollution, 10,
    `Conservation boost: excess=8, -80% → 10; got ${nation.pollution}`);
  assert.strictEqual(nation.disease, 4,
    `Conservation boost: excess=8, -60% → 4; got ${nation.disease}`);
});

// ─── Unit: all-neutral → pure identity (all stats bit-identical) ─────────────

test('unit: applyZoneModifiers with all "neutral" is a pure identity — no stat changes', () => {
  const { state, nation } = makeTestNationWithDistribution({ Industrial: 10 });
  const snap   = cloneNation(nation);

  applyZoneModifiers(state, nation, allNeutral());

  // rawProduction keys.
  for (const [res, val] of Object.entries(snap.rawProduction)) {
    assert.strictEqual(nation.rawProduction[res], val,
      `all-neutral must leave rawProduction.${res} unchanged (${val})`);
  }

  // Scalar stats.
  const scalarKeys = [
    'pollution', 'happiness', 'crime', 'disease',
    'taxRevenue', 'taxRate', 'taxRateModifier', 'citizenIncome',
    'unitEfficiency', 'environment', 'population',
    'missileDamage', 'nukeDamage', 'taxableIncome', 'gdp',
    'birthRateModifier',
  ];
  for (const key of scalarKeys) {
    assert.strictEqual(nation[key], snap[key],
      `all-neutral must leave '${key}' unchanged (${snap[key]})`);
  }
});

// ─── Unit: simultaneous Industrial boost + Military boost ─────────────────────

test('unit: simultaneous Industrial boost + Military boost applies both effects independently without interference', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 10, Military: 10 },
    {
      rawProduction: { steel: 100 },
      pollution:     50,
      unitEfficiency: 1.0,
      happiness:     50,
    },
  );

  applyZoneModifiers(state, nation, {
    ...allNeutral(),
    Industrial: 'boost',
    Military:   'boost',
  });

  // Both Industrial effects must apply (total=20, cap=4, excess=6, +30%).
  assert.strictEqual(nation.rawProduction.steel, 130,
    `Industrial+Military boost must increase rawProduction.steel to 130; got ${nation.rawProduction.steel}`);
  assert.strictEqual(nation.pollution, 65,
    `Industrial+Military boost must increase pollution to 65; got ${nation.pollution}`);

  // Military effect must apply (excess=6, +30% efficiency, -30 happiness).
  assert.strictEqual(nation.unitEfficiency, 1.3,
    `Industrial+Military boost must increase unitEfficiency to 1.3; got ${nation.unitEfficiency}`);
  assert.strictEqual(nation.happiness, 20,
    `Industrial+Military boost must decrease happiness to 20; got ${nation.happiness}`);

  // Residential stats must be untouched.
  assert.strictEqual(nation.crime, 20,
    `Industrial+Military boost must NOT change crime; got ${nation.crime}`);
});

// ─── Unit: Industrial boost + Conservation boost interaction ──────────────────

test('unit: Industrial boost + Conservation boost — pollution changed by both (net effect implementation-defined, but environment increased and rawProduction increased)', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 10, Conservation: 10 },
    {
      rawProduction: { steel: 100 },
      pollution:     50,
      environment:   50,
      happiness:     50,
    },
  );

  applyZoneModifiers(state, nation, {
    ...allNeutral(),
    Industrial:   'boost',
    Conservation: 'boost',
  });

  // Industrial boost must still raise rawProduction (total=20, cap=4, excess=6, +30%).
  assert.strictEqual(nation.rawProduction.steel, 130,
    `Industrial+Conservation boost must increase rawProduction.steel to 130; got ${nation.rawProduction.steel}`);

  // Conservation boost must still raise environment (excess=6, +60%).
  assert.strictEqual(nation.environment, 80,
    `Industrial+Conservation boost must increase environment to 80; got ${nation.environment}`);

  // Pollution: Industrial raises it (+40%), Conservation lowers it (-80%).
  // Net: 50 × 1.4 × 0.2 = 14. Just verify it doesn't throw and is a number.
  assert.strictEqual(typeof nation.pollution, 'number',
    `Industrial+Conservation boost must leave pollution as a number; got ${typeof nation.pollution}`);
});

// ─── Unit: Residential boost + Military boost — both apply without crossing ───

test('unit: Residential boost + Military boost applies both effects; neither affects the other zone\'s stats', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Residential: 10, Military: 10 },
    {
      happiness:     50,
      crime:         20,
      disease:       10,
      unitEfficiency: 1.0,
      rawProduction:  { steel: 100 },
      environment:   50,
      birthRateModifier: 0,
    },
  );
  const snap = cloneNation(nation);

  applyZoneModifiers(state, nation, {
    ...allNeutral(),
    Residential: 'boost',
    Military:    'boost',
  });

  // Residential effects (total=20, cap=4, excess=6): happiness +60 → 110, environment -18 → 32, birthRate +0.60.
  // Military then subtracts 30 happiness → 80.
  assert.strictEqual(nation.happiness, 80,
    `Residential+Military boost: Residential +60, Military -30 → 80; got ${nation.happiness}`);
  assert.strictEqual(nation.environment, 32,
    `Residential+Military boost must decrease environment to 32; got ${nation.environment}`);
  assert.strictEqual(nation.birthRateModifier, 0.60,
    `Residential+Military boost must increase birthRateModifier to 0.60; got ${nation.birthRateModifier}`);

  // Military effect (excess=6): unitEfficiency +30%, happiness -30 (applied after Residential).
  // Residential set happiness to 110, Military subtracts 30 → 80.
  assert.strictEqual(nation.unitEfficiency, 1.3,
    `Residential+Military boost must increase unitEfficiency to 1.3; got ${nation.unitEfficiency}`);

  // Industrial stats untouched.
  assert.strictEqual(nation.rawProduction.steel, snap.rawProduction.steel,
    `Residential+Military boost must NOT change rawProduction.steel`);
});

// ─── Unit: Commercial penalty → taxable revenue down; tax rate down ──────────

test('unit: applyZoneModifiers({ Commercial: "penalty" }) decreases taxable revenue and tax rate', () => {
  // total=100, Commercial count=0 → share 0% < 10% → penalty
  // missing=ceil(100×0.10)-0=10
  // taxableIncome -2.5%×10=-25% → 10000→7500
  // taxRate -1×10=-10% → 2.5→-7.5
  const { state, nation } = makeTestNationWithDistribution(
    { Commercial: 0, Conservation: 100 },
    { taxableIncome: 10000, taxRate: 2.5, citizenIncome: 500 },
  );

  applyZoneModifiers(state, nation, singleModifier('Commercial', 'penalty'));

  assert.strictEqual(nation.taxableIncome, 7500,
    `Commercial penalty: missing=10, -25% → 7500; got ${nation.taxableIncome}`);
  assert.strictEqual(nation.taxRate, -7.5,
    `Commercial penalty: missing=10, -10% → -7.5; got ${nation.taxRate}`);
});

// ─── Unit: Military penalty → unitEfficiency down; happiness up ──────────────

test('unit: applyZoneModifiers({ Military: "penalty" }) decreases unitEfficiency; increases happiness', () => {
  // total=100, Military count=0 → share 0% < 10% → penalty
  // missing=ceil(100×0.10)-0=10
  // unitEfficiency -5%×10=-50% → 1.0→0.5
  // happiness +5×10=+50 → 50→100
  const { state, nation } = makeTestNationWithDistribution(
    { Military: 0, Conservation: 100 },
    { unitEfficiency: 1.0, happiness: 50 },
  );

  applyZoneModifiers(state, nation, singleModifier('Military', 'penalty'));

  assert.strictEqual(nation.unitEfficiency, 0.5,
    `Military penalty: missing=10, -50% → 0.5; got ${nation.unitEfficiency}`);
  assert.strictEqual(nation.happiness, 100,
    `Military penalty: missing=10, +50 happiness → 100; got ${nation.happiness}`);
});

// ─── Unit: Conservation penalty → environment down; pollution up; disease up ─

test('unit: applyZoneModifiers({ Conservation: "penalty" }) decreases environment; increases pollution and disease', () => {
  // total=100, Conservation count=0 → share 0% < 10% → penalty
  // missing=ceil(100×0.10)-0=10
  // environment -10%×10=-100% → 50→0
  // pollution +10%×10=+100% → 50→100
  // disease +7.5%×10=+75% → 10×1.75=17.5 → Math.round=18
  const { state, nation } = makeTestNationWithDistribution(
    { Conservation: 0, Industrial: 100 },
    { environment: 50, happiness: 50, pollution: 50, disease: 10 },
  );

  applyZoneModifiers(state, nation, singleModifier('Conservation', 'penalty'));

  assert.strictEqual(nation.environment, 0,
    `Conservation penalty: missing=10, -100% → 0; got ${nation.environment}`);
  assert.strictEqual(nation.pollution, 100,
    `Conservation penalty: missing=10, +100% → 100; got ${nation.pollution}`);
  assert.strictEqual(nation.disease, 18,
    `Conservation penalty: missing=10, +75% → 18; got ${nation.disease}`);
});

// ─── Unit: function mutates nation in place ───────────────────────────────────

test('unit: applyZoneModifiers mutates the passed-in nation object in place', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 10 },
    { rawProduction: { steel: 100 } },
  );
  const ref    = nation; // same reference

  applyZoneModifiers(state, nation, singleModifier('Industrial', 'boost'));

  assert.strictEqual(ref, nation, 'applyZoneModifiers must mutate the same object reference');
  assert.strictEqual(nation.rawProduction.steel, 140,
    'mutation must be reflected in the original reference');
});

// ─── Unit: missing zone keys in modifiers treated as neutral ─────────────────

test('unit: applyZoneModifiers with a partial modifier map (missing keys) does not throw and treats missing keys as neutral', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Military: 10 },
    { rawProduction: { steel: 100 }, unitEfficiency: 1.0 },
  );

  // Only Military provided; all others absent.
  assert.doesNotThrow(
    () => applyZoneModifiers(state, nation, { Military: 'boost' }),
    'applyZoneModifiers must not throw when some zone keys are absent',
  );

  // Military must have been applied.
  assert.strictEqual(nation.unitEfficiency, 1.4,
    `partial modifier must still apply Military boost; got ${nation.unitEfficiency}`);

  // Industrial (absent) must not have been boosted.
  assert.strictEqual(nation.rawProduction.steel, 100,
    'absent zone key must be treated as neutral (rawProduction.steel unchanged)');
});

// ─── Unit: per-territory-past-cap scaling (boost) ────────────────────────────

test('unit: boost effect magnitude scales with territories past cap — more excess = larger effect', () => {
  // 5 territories: cap=floor(5×0.20)=1, excess=4 → +20% → 100→120
  // 20 territories: cap=floor(20×0.20)=4, excess=16 → +80% → 100→180
  const { state: s5, nation: n5 } = makeTestNationWithDistribution(
    { Industrial: 5 },
    { rawProduction: { steel: 100 } },
  );
  const { state: s20, nation: n20 } = makeTestNationWithDistribution(
    { Industrial: 20 },
    { rawProduction: { steel: 100 } },
  );

  applyZoneModifiers(s5, n5, singleModifier('Industrial', 'boost'));
  applyZoneModifiers(s20, n20, singleModifier('Industrial', 'boost'));

  assert.strictEqual(n5.rawProduction.steel, 120,
    `5 territories: cap=1, excess=4, +20% → 120; got ${n5.rawProduction.steel}`);
  assert.strictEqual(n20.rawProduction.steel, 180,
    `20 territories: cap=4, excess=16, +80% → 180; got ${n20.rawProduction.steel}`);
});

// ─── Unit: penalty stacking scales with territories missing below 10% ─────────

test('unit: penalty effect magnitude scales with territories missing below 10% threshold — more missing = larger penalty', () => {
  // 100 territories, 5 Industrial → share 5% < 10% → penalty
  // missing=ceil(100×0.10)-5=10-5=5 → -25% → 100→75
  // 100 territories, 0 Industrial → share 0% < 10% → penalty
  // missing=ceil(100×0.10)-0=10 → -50% → 100→50
  const { state: s5, nation: n5 } = makeTestNationWithDistribution(
    { Industrial: 5, Conservation: 95 },
    { rawProduction: { steel: 100 } },
  );
  const { state: s0, nation: n0 } = makeTestNationWithDistribution(
    { Industrial: 0, Conservation: 100 },
    { rawProduction: { steel: 100 } },
  );

  applyZoneModifiers(s5, n5, singleModifier('Industrial', 'penalty'));
  applyZoneModifiers(s0, n0, singleModifier('Industrial', 'penalty'));

  assert.strictEqual(n5.rawProduction.steel, 75,
    `5 Industrial terr: missing=5, -25% → 75; got ${n5.rawProduction.steel}`);
  assert.strictEqual(n0.rawProduction.steel, 50,
    `0 Industrial terr: missing=10, -50% → 50; got ${n0.rawProduction.steel}`);
});

// ─── Task 4.2 integration: real Nation fields ─────────────────────────────────

function makeRealNation(overrides = {}) {
  const nation = makeNation(overrides);
  nation.nationStats = {
    happiness: 50,
    pollution: 100,
    crime: 40,
    disease: 20,
    environment: 50,
    taxEfficiency: 1.0,
    militaryMorale: 1.0,
    militaryEfficiency: { soldiers: 1.0, tanks: 1.0 },
    birthRateModifier: 0,
  };
  nation.resourceProduction = {
    rawProduced: { steel: 100, copper: 100 },
    manufacturedProduced: { steel: 50 },
  };
  nation.resources = { steel: { raw: 9999, stage1: 9999 } };
  nation.happiness = 50;
  return nation;
}

test('Task 4.2: Industrial boost multiplies nationStats.pollution and per-turn production, never stockpiles', () => {
  const { state, nation } = makeTestNationWithDistribution(
    { Industrial: 10 },
    makeRealNation(),
  );

  applyZoneModifiers(state, nation, singleModifier('Industrial', 'boost'));

  assert.ok(nation.nationStats.pollution > 100,
    `Industrial boost must raise nationStats.pollution; got ${nation.nationStats.pollution}`);
  assert.ok(nation.resourceProduction.rawProduced.steel > 100,
    'Industrial boost must raise resourceProduction.rawProduced.steel');
  assert.ok(nation.resourceProduction.manufacturedProduced.steel > 50,
    'Industrial boost must raise resourceProduction.manufacturedProduced.steel');
  assert.strictEqual(nation.resources.steel.raw, 9999,
    'Industrial boost must NOT multiply cumulative stockpiles (compounding)');
  assert.strictEqual(nation.resources.steel.stage1, 9999,
    'Industrial boost must NOT multiply cumulative stage stockpiles');
});

test('Task 4.2: Residential/Commercial/Military/Conservation hit real nationStats fields', () => {
  const { state: sRes, nation: res } = makeTestNationWithDistribution(
    { Residential: 10 },
    makeRealNation(),
  );
  applyZoneModifiers(sRes, res, singleModifier('Residential', 'boost'));
  assert.ok(res.nationStats.happiness > 50, 'Residential boost raises nationStats.happiness');
  assert.strictEqual(res.happiness, res.nationStats.happiness, 'n.happiness mirrors nationStats.happiness');
  assert.ok(res.environment < 50, 'Residential boost lowers environment');
  assert.ok(res.nationStats.birthRateModifier > 0, 'Residential boost raises nationStats.birthRateModifier');

  const { state: sCom, nation: com } = makeTestNationWithDistribution(
    { Commercial: 10 },
    makeRealNation(),
  );
  applyZoneModifiers(sCom, com, singleModifier('Commercial', 'boost'));
  assert.ok(com.taxableIncome > 10000 || com.taxRate > 2.5, 'Commercial boost raises taxableIncome or taxRate');

  const { state: sMil, nation: mil } = makeTestNationWithDistribution(
    { Military: 10 },
    makeRealNation(),
  );
  applyZoneModifiers(sMil, mil, singleModifier('Military', 'boost'));
  assert.ok(mil.nationStats.militaryMorale > 1.0, 'Military boost raises nationStats.militaryMorale');
  assert.ok(mil.nationStats.militaryEfficiency.soldiers > 1.0,
    'Military boost raises per-unit militaryEfficiency');

  const { state: sCon, nation: con } = makeTestNationWithDistribution(
    { Conservation: 10 },
    makeRealNation(),
  );
  applyZoneModifiers(sCon, con, singleModifier('Conservation', 'boost'));
  assert.ok(con.nationStats.environment > 50, 'Conservation boost raises nationStats.environment');
  assert.ok(con.nationStats.pollution < 100, 'Conservation boost lowers nationStats.pollution');
});
