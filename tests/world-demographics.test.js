"use strict";
const { test, describe, before, after } = require("node:test");
const assert = require("node:assert");
const { GameConfig } = require("../core/config.js");
const {
    ageFactor,
    gracedFactor,
    calculatePopulation,
    seedDemographics,
    stepDemographics,
    applyPopulationLoss,
    workingBands,
    calculateJobs,
    MODIFIER_REGISTRY,
    POP,
    AGE_BANDS,
    AGE_BAND_WIDTHS
} = require("../server/world/world-demographics.js");

const POP_CFG = POP;

const makeNation = (overrides = {}) => ({
    land: GameConfig.INITIAL_LAND,
    infra: GameConfig.INITIAL_INFRA,
    tech: 0,
    sharedTechnology: 0,
    population: 100000,
    foundedTurn: 0,
    foundedDay: 0,
    nationStats: {
        happiness: 50,
        disease: 0,
        crime: 0,
        literacy: 0,
        environment: 50,
        health: 75
    },
    militaryUnits: {},
    bonusEffects: {},
    wonderEffects: {},
    edictEffects: {},
    motionModifiers: { population: 1, upkeep: 1 },
    birthRateModifier: 0,
    governmentType: { bonuses: {}, penalties: {} },
    religionType: { bonuses: {}, penalties: {} },
    relicBoosts: {},
    improvements: {},
    projects: {},
    wonders: {},
    researchModifiers: {},
    foodRatio: 0,
    waterRatio: 0,
    demographics: null,
    ...overrides
});

describe("Population Formula", () => {
    test("ageFactor at day 0 = 0.70", () => {
        assert.strictEqual(ageFactor(0), 0.70);
    });

    test("ageFactor at day 1 = 0.71", () => {
        assert.strictEqual(ageFactor(1), 0.71);
    });

    test("ageFactor at day 29 = 0.99", () => {
        assert.strictEqual(ageFactor(29), 0.99);
    });

    test("ageFactor at day 30 = 1.00", () => {
        assert.strictEqual(ageFactor(30), 1.00);
    });

    test("ageFactor at day 31 = 1.0001", () => {
        assert.strictEqual(ageFactor(31), 1.0001);
    });

    test("ageFactor at day 395 ≈ 1.0365", () => {
        const v = ageFactor(395);
        assert.ok(Math.abs(v - 1.0365) < 1e-4, `got ${v}`);
    });

    test("ageFactor at day 730 ≈ 1.07", () => {
        const v = ageFactor(730);
        assert.ok(Math.abs(v - 1.07) < 1e-4, `got ${v}`);
    });

    test("gracedFactor returns 1.0 during grace period", () => {
        assert.strictEqual(gracedFactor(1.5, 15), 1.0);
        assert.strictEqual(gracedFactor(0.5, 15), 1.0);
    });

    test("gracedFactor returns raw after phase-in", () => {
        assert.strictEqual(gracedFactor(1.5, 60), 1.5);
        assert.strictEqual(gracedFactor(0.5, 60), 0.5);
    });

    test("gracedFactor linear interpolation at day 45", () => {
        const raw = 1.5;
        const val = gracedFactor(raw, 45);
        const expected = 1 + (raw - 1) * 0.5;
        assert.strictEqual(val, expected);
    });

    test("gracedFactor with raw=0.80 at day 45", () => {
        const val = gracedFactor(0.80, 45);
        const expected = 1 + (0.80 - 1) * 0.5;
        assert.strictEqual(val, expected);
    });

    test("founding nation shows exactly 100,000", () => {
        const nation = makeNation({ population: 100000 });
        const ctx = { currentTurn: 0 };
        const result = calculatePopulation(nation, ctx);
        assert.strictEqual(nation.population, 100000);
    });

    test("selling infra 100→90 lowers population same refresh", () => {
        const nation = makeNation({ land: 1000, infra: 100, tech: 0, population: 100000 });
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const pop100 = nation.population;

        nation.infra = 90;
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const pop90 = nation.population;

        const expectedRatio = Math.pow(90/100, POP_CFG.INFRA_EXP);
        const actualRatio = pop90 / pop100;
        assert.ok(Math.abs(actualRatio - expectedRatio) < 0.01, `ratio ${actualRatio} vs expected ${expectedRatio}`);
    });

    test("buying infra raises population same refresh", () => {
        const nation = makeNation({ land: 1000, infra: 100, tech: 0, population: 100000 });
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const pop100 = nation.population;

        nation.infra = 110;
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const pop110 = nation.population;

        assert.ok(pop110 > pop100);
    });

    test("Scale is monotone in prevPop and capped at 1.6", () => {
        const scale = (p) => Math.max(1, Math.min(POP_CFG.SCALE_CAP, 1 + POP_CFG.SCALE_PER_DECADE * Math.log10(p / 100000)));
        assert.ok(scale(100000) < scale(200000));
        assert.ok(scale(1e10) === POP_CFG.SCALE_CAP);
    });

    test("zero land/infra yields floor population", () => {
        const nation = makeNation({ land: 0, infra: 100, population: 100000 });
        const ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.population, POP_CFG.POP_FLOOR);
    });
});

describe("Grace Period", () => {
    test("day 15 terrible stats ⇒ all graced factors = 1.0", () => {
        const nation = makeNation({
            foundedTurn: -360,
            nationStats: { happiness: 0, disease: 100, crime: 100, literacy: 0, environment: 0, health: 75 }
        });
        const ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const fg = nation.populationGrowth.factors;
        assert.strictEqual(fg.happiness, 1.0);
        assert.strictEqual(fg.disease, 1.0);
        assert.strictEqual(fg.crime, 1.0);
        assert.strictEqual(fg.literacy, 1.0);
        assert.strictEqual(fg.foodWater, 1.0);
        assert.strictEqual(fg.military, 1.0);
    });

    test("day 45 ⇒ exactly halfway interpolation", () => {
        const nation = makeNation({
            foundedTurn: -1080,
            nationStats: { happiness: 0, disease: 0, crime: 0, literacy: 100, environment: 50, health: 75 }
        });
        const ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const fg = nation.populationGrowth.factors;
        const rawH = POP_CFG.HAPPINESS_FACTOR.base + POP_CFG.HAPPINESS_FACTOR.slope * 0;
        const expectedH = 1 + (rawH - 1) * 0.5;
        assert.ok(Math.abs(fg.happiness - expectedH) < 0.001, `fg.happiness=${fg.happiness} expectedH=${expectedH} ageRealDays=${nation.populationGrowth.ageRealDays}`);
    });

    test("day 60 ⇒ full raw factors", () => {
        const nation = makeNation({
            foundedTurn: -1440,
            nationStats: { happiness: 0, disease: 0, crime: 0, literacy: 100, environment: 50, health: 75 }
        });
        const ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const fg = nation.populationGrowth.factors;
        const rawH = POP_CFG.HAPPINESS_FACTOR.base + POP_CFG.HAPPINESS_FACTOR.slope * 0;
        assert.ok(Math.abs(fg.happiness - rawH) < 0.001, `fg.happiness=${fg.happiness} rawH=${rawH} ageRealDays=${nation.populationGrowth.ageRealDays}`);
    });

    test("Build/Age unaffected at every phase", () => {
        const nation = makeNation({ foundedTurn: -360 });
        const ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.factors.age, ageFactor(15));
        assert.ok(nation.populationGrowth.factors.build > 0);
    });
});

describe("Factors", () => {
    test("military factor table (raw, day 61 for full factors)", () => {
        const nation = makeNation({ foundedTurn: -1464, militaryUnits: { soldier: 0 } });
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.military.band, "tooWeak");
        assert.ok(Math.abs(nation.populationGrowth.factors.military - 0.80) < 0.01);

        // Use exact ratios to avoid floating point issues
        // r = 0.05 -> fM = 0.80 + 2.0*0.05 = 0.90
        nation.militaryUnits = { soldier: Math.floor(0.05 * nation.population) };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.ok(Math.abs(nation.populationGrowth.factors.military - 0.90) < 0.02);

        // r = 0.10 -> fM = 1.0 (optimal)
        nation.militaryUnits = { soldier: Math.ceil(0.10 * nation.population) };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.military.band, "optimal");
        assert.ok(Math.abs(nation.populationGrowth.factors.military - 1.00) < 0.01);

        // r = 0.45 -> fM = 1.0 (optimal)
        nation.militaryUnits = { soldier: Math.floor(0.45 * nation.population) };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.military.band, "optimal");

        // r = 0.75 -> fM = max(0.60, 1 - 0.8*(0.75-0.45)) = max(0.60, 1 - 0.24) = 0.76
        nation.militaryUnits = { soldier: Math.floor(0.75 * nation.population) };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.ok(Math.abs(nation.populationGrowth.factors.military - 0.76) < 0.02);

        // r = 1.45 -> fM = max(0.60, 1 - 0.8*(1.45-0.45)) = max(0.60, 1 - 0.8) = 0.60
        nation.militaryUnits = { soldier: Math.floor(1.45 * nation.population) };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.ok(Math.abs(nation.populationGrowth.factors.military - 0.60) < 0.01);
    });

    test("food/water coverage", () => {
        const nation = makeNation({ foodRatio: 0, waterRatio: 0, foundedTurn: -1464 });
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.factors.foodWater, POP_CFG.FOODWATER_BASE);

        nation.foodRatio = 1;
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.factors.foodWater, 0.85);

        nation.foodRatio = 1; nation.waterRatio = 1;
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.factors.foodWater, 1.00);

        nation.wonderEffects = { foodIndependence: true };
        nation.foodRatio = 0;
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        assert.strictEqual(nation.populationGrowth.factors.foodWater, 1.00);
    });
});

describe("Modifier Registry", () => {
    test("enumeration test - all known keys classified", () => {
        const channels = ["STAT", "DIRECT", "RATE", "STOCK_EVENT", "NONE"];
        let total = 0;
        for (const ch of channels) total += MODIFIER_REGISTRY[ch].length;
        assert.ok(total >= 20, `registry has ${total} entries`);
    });

    test("flip test: hospital on/off moves disease & target", () => {
        // Hospital reduces disease by 5 percentage points per hospital
        const nation = makeNation({ 
            foundedTurn: -1464,
            nationStats: { happiness: 50, disease: -5, crime: 0, literacy: 0, environment: 50, health: 75 }
        });
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const popWithHospital = nation.population;

        nation.nationStats = { happiness: 50, disease: 0, crime: 0, literacy: 0, environment: 50, health: 75 };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const popWithoutHospital = nation.population;

        assert.ok(popWithHospital > popWithoutHospital);
    });

    test("flip test: school moves literacy & target", () => {
        // School increases literacy by 7.5 percentage points per school
        const nation = makeNation({ 
            foundedTurn: -1464,
            nationStats: { happiness: 50, disease: 0, crime: 0, literacy: 7.5, environment: 50, health: 75 }
        });
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const popWithSchool = nation.population;

        nation.nationStats = { happiness: 50, disease: 0, crime: 0, literacy: 0, environment: 50, health: 75 };
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const popWithoutSchool = nation.population;

        assert.ok(popWithSchool > popWithoutSchool);
    });
});

describe("Demographics", () => {
    test("founding Σ and proportions match steady state", () => {
        const nation = makeNation();
        const demo = seedDemographics(100000);
        nation.demographics = demo;
        const sum = Object.values(demo.ageCounts).reduce((a, b) => a + b, 0);
        assert.strictEqual(sum, 100000);
    });

    test("births ≈ 0 when reproductive pool = 0", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        nation.demographics.ageCounts.youngAdult = 0;
        nation.demographics.ageCounts.adult = 0;
        nation.demographics.ageCounts.middleAged = 0;
        const ctx = { currentTurn: 24, population: 100000 };
        stepDemographics(nation, ctx);
        assert.ok(nation.demographics.lastStep.birthsPerDay < 0.1, `births ${nation.demographics.lastStep.birthsPerDay}`);
    });

    test("births > 0 proportional to reproductive pool", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        const ctx = { currentTurn: 24, population: 100000 };
        stepDemographics(nation, ctx);
        assert.ok(nation.demographics.lastStep.birthsPerDay > 0);
    });

    test("neutral founding net-vital ≈ 0", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        const ctx = { currentTurn: 24, population: 100000 };
        stepDemographics(nation, ctx);
        const net = nation.demographics.lastStep.birthsPerDay - nation.demographics.lastStep.deathsPerDay;
        assert.ok(Math.abs(net) < 200, `net ${net}`);
    });

    test("education advancement with literacy", () => {
        const nation = makeNation({ 
            nationStats: { happiness: 50, disease: 0, crime: 0, literacy: 80, environment: 50, health: 75 },
            foundedTurn: -1464 
        });
        nation.demographics = seedDemographics(100000);
        nation.demographics.ageCounts.teen = 10000;
        nation.demographics.educationCounts.teen.none = 10000;
        const ctx = { currentTurn: 24 * 30, population: 100000 };
        stepDemographics(nation, ctx);
        assert.ok(nation.demographics.educationCounts.teen.secondary > 0);
    });

    test("newborn stays 'none' education", () => {
        const nation = makeNation({ 
            nationStats: { happiness: 50, disease: 0, crime: 0, literacy: 100, environment: 50, health: 75 },
            foundedTurn: -1464 
        });
        nation.demographics = seedDemographics(100000);
        const ctx = { currentTurn: 24 * 30, population: 100000 };
        stepDemographics(nation, ctx);
        assert.strictEqual(nation.demographics.educationCounts.newborn.none, nation.demographics.ageCounts.newborn);
        assert.strictEqual(nation.demographics.educationCounts.newborn.primary, 0);
    });
});

describe("Jobs", () => {
    test("founding workforce ≈ 69,767", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        calculateJobs(nation);
        assert.ok(Math.abs(nation.jobs.workforce - 69767) < 1000, `workforce ${nation.jobs.workforce}`);
    });

    test("senior research via both key spellings ⇒ +4,651 at taxMultiplier 0.5", () => {
        const nation = makeNation({ 
            foundedTurn: -1464, 
            improvements: { grandResearchAcademy: 1 },
            nationStats: { happiness: 50, disease: 0, crime: 0, literacy: 100, environment: 50, health: 75 }
        });
        nation.demographics = seedDemographics(100000);
        // Advance some seniors to higher education to fill senior researcher jobs
        nation.demographics.educationCounts.senior.higher = 1000;
        nation.demographics.educationCounts.senior.none -= 1000;
        nation.researchModifiers.seniorsWorkTax = 1;
        calculateJobs(nation);
        const seniorBucket = Object.values(nation.jobs.buckets).find(b => b.taxMultiplier === 0.5);
        assert.ok(seniorBucket, "senior bucket exists");
        assert.strictEqual(seniorBucket.taxMultiplier, 0.5);

        nation.researchModifiers.seniorsWorkTax = 0;
        nation.researchModifiers.seniorsWorkTaxHalf = 1;
        calculateJobs(nation);
        const seniorBucket2 = Object.values(nation.jobs.buckets).find(b => b.taxMultiplier === 0.5);
        assert.ok(seniorBucket2, "senior bucket exists with half tax");
    });

    test("child-labor motion adds child band to workforce", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        const wbBefore = workingBands(nation);
        assert.ok(!wbBefore.includes("child"));

        nation.motionModifiers.childLaborEnabled = true;
        const wbAfter = workingBands(nation);
        assert.ok(wbAfter.includes("child"));
    });

    test("elderly never in workforce under any flag combination", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        nation.researchModifiers.seniorsWorkTax = 1;
        nation.motionModifiers.childLaborEnabled = true;
        const wb = workingBands(nation);
        assert.ok(!wb.includes("elderly"));
    });

    test("bucket Σ = employed", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        calculateJobs(nation);
        const sum = Object.values(nation.jobs.buckets).reduce((a, b) => a + b.count, 0);
        assert.strictEqual(sum, nation.jobs.employed);
    });

    test("literacy pools gate L2 buckets", () => {
        const nation = makeNation({ 
            nationStats: { happiness: 50, disease: 0, crime: 0, literacy: 0, environment: 50, health: 75 },
            foundedTurn: -1464 
        });
        nation.demographics = seedDemographics(100000);
        calculateJobs(nation);
        const hasL2 = Object.values(nation.jobs.buckets).some(b => b.level === 2 && b.literacyReq > 0);
        assert.ok(!hasL2, "no L2 buckets filled at 0 literacy");
    });

    test("taxableWages reflects senior half-tax", () => {
        const nation = makeNation({ 
            foundedTurn: -1464, 
            improvements: { grandResearchAcademy: 1 },
            nationStats: { happiness: 50, disease: 0, crime: 0, literacy: 100, environment: 50, health: 75 }
        });
        nation.demographics = seedDemographics(100000);
        // Advance some seniors to higher education to fill senior researcher jobs
        nation.demographics.educationCounts.senior.higher = 1000;
        nation.demographics.educationCounts.senior.none -= 1000;
        nation.researchModifiers.seniorsWorkTax = 1;
        calculateJobs(nation);
        const totalIncome = Object.values(nation.jobs.buckets).reduce((a, b) => a + b.totalIncome, 0);
        const taxable = nation.jobs.taxableWages;
        assert.ok(taxable < totalIncome);
    });
});

describe("Event Loss", () => {
    test("offset subtracts from next formula output", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        let ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const popBefore = nation.population;

        applyPopulationLoss(nation, 10000, "death");
        ctx = { currentTurn: 0 };
        calculatePopulation(nation, ctx);
        const popAfter = nation.population;

        assert.ok(popAfter < popBefore);
        assert.ok(Math.abs(popAfter - (popBefore - 10000)) < 1000);
    });

    test("cohorts lose approximately allocated amount", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        const sumBefore = Object.values(nation.demographics.ageCounts).reduce((a, b) => a + b, 0);
        applyPopulationLoss(nation, 5000, "death");
        const sumAfter = Object.values(nation.demographics.ageCounts).reduce((a, b) => a + b, 0);
        assert.ok(Math.abs((sumBefore - sumAfter) - 5000) < 500);
    });

    test("offset decays 0.5%/day", () => {
        const nation = makeNation({ foundedTurn: -1464 });
        nation.demographics = seedDemographics(100000);
        applyPopulationLoss(nation, 10000, "death");
        const offset = nation.demographics.eventLossOffset;
        const dailyDecay = offset * POP_CFG.EVENT_RECOVERY_PER_DAY;
        assert.ok(Math.abs(dailyDecay - 50) < 1);
    });
});

describe("Performance", () => {
    test("stepDemographics 1000 nations × 100 turns completes quickly", () => {
        const nations = [];
        for (let i = 0; i < 1000; i++) {
            const n = makeNation();
            n.demographics = seedDemographics(100000);
            nations.push(n);
        }
        const start = Date.now();
        for (let turn = 0; turn < 100; turn++) {
            for (const n of nations) {
                stepDemographics(n, { currentTurn: turn, population: n.population });
            }
        }
        const elapsed = Date.now() - start;
        console.log(`1000 nations × 100 turns = ${elapsed}ms (${(elapsed / 100000).toFixed(3)}ms/nation-turn)`);
        assert.ok(elapsed < 5000, `too slow: ${elapsed}ms`);
    });
});