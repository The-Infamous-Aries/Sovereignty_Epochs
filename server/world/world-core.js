"use strict";
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRules, clone } = require("../rules");
const { syncRelations, sharedTechnology } = require("./world-diplomacy");
const research = require("../research");
const rankings = require("../rankings");
const { CURRENCIES } = require("./world-currency");
const { saveAccount } = require("../../core/data-persistence");
const { calculatePopulation, stepDemographics, calculateJobs, seedDemographics, JOB_DEFINITIONS } = require("./world-demographics");

class WorldCore {
  constructor(world) {
    this.world = world;
  }

  nation(id) {
    const r = this.world.rules.get(id);
    this.world.check(r, "Nation not found");
    return r;
  }

  register(username, passwordHash, nationData, existingId = null) {
    const world = this.world;
    username = world.text(username, "Username", 32, 3);
    world.check(
      /^[a-zA-Z0-9_-]+$/.test(username),
      "Username may contain letters, numbers, _ and -",
    );
    if (!existingId) {
      world.check(
        !Object.values(world.state.accounts).some(
          (a) => a.username.toLowerCase() === username.toLowerCase(),
        ),
        "Username is already registered",
      );
    }
    const name = world.text(nationData.name, "Nation name", 60, 3);
    world.check(
      ![...world.rules.values()].some(
        (r) => r.nation.name.toLowerCase() === name.toLowerCase(),
      ),
      "Nation name is already registered",
    );
    world.check(world.own(world.base.colors, nationData.factionKey), "Choose a faction");
    world.check(
      world.own(world.base.governments, nationData.government),
      "Choose a government",
    );
    world.check(world.own(world.base.religions, nationData.religion), "Choose a religion");
    const pet = nationData.nationalPet || "none";
    const food = nationData.nationalFood || null;
    const water = nationData.nationalWater || null;
    const currency = nationData.currency;
    world.check(
      currency && world.own(CURRENCIES, currency),
      "Choose a currency",
    );
    return world.transact(() => {
      const id = existingId || randomUUID();
      const r = createRules(world.state.day);
      r.resourceSystem = world.resourceSystem;
      r.player.initialize({ username, playerId: id });
      r.nation.initialize({
        id,
        playerId: id,
        name,
        leader: username,
        government: nationData.government,
        religion: nationData.religion,
        factionKey: nationData.factionKey,
      });
      r.nation.founded = world.clock();
      r.nation.foundedDay = world.state.day;
      r.nation.primaryResource = nationData.primaryResource;
      r.nation.currency = currency;
      r.nation.nationalPet = pet;
      r.nation.nationalFood = food;
      r.nation.nationalWater = water;
      r.nation.factionJoinedAt = world.clock();
      r.nation.recruitmentBasis = {};
      r.nation.activeResearch = [];
      r.nation.completedResearch = [];
      r.nation.researchEffects = {};
      r.nation.researchPoints = 0;
      r.nation.relationships = {};
      r.nation.manufacturing = {};
      r.player.factionKey = nationData.factionKey;
      r.player.factionJoinDate = world.clock();
      r.nation.loans = [];
      // Initialize demographics with founding population
      r.nation.demographics = seedDemographics(100000);
      world.casinoSystem.ensureCasino(r.nation);
      r.casino = world.casinoSystem.getCasino(r.nation);
      if (existingId) {
        world.state.accounts[id] = world.state.accounts[id] || {};
        world.state.accounts[id].id = id;
        world.state.accounts[id].username = username;
        world.state.accounts[id].nationId = id;
      } else {
        world.state.accounts[id] = { id, username, passwordHash };
      }
      world.rules.set(id, r);
      world.refresh(r);
      return id;
    });
  }

  catalog() {
    const world = this.world;
    const r = world.base;
    return clone({
      buildings: {
        improvements: r.improvements.improvementTypes,
        projects: r.projects.projectTypes,
        wonders: r.wonders.wonderTypes,
      },
      governments: r.governments,
      religions: r.religions,
      colors: r.colors,
      resources: world.resourceSystem.buildCatalogResources(),
      recipes: r.resources?.manufacturingRecipes
        ? Object.fromEntries(
            Object.entries(r.resources.manufacturingRecipes).map(([key, def]) => [
              key,
              {
                ...def,
                description:
                  {
                    paper:
                      "Manufactured resource available for trade and required resource combinations.",
                    cookedFood:
                      "Manufactured food available for trade and required resource combinations.",
                  }[key] || def.description,
              },
            ]),
          )
        : {},
      bonuses: r.resources?.bonusRequirements
        ? Object.fromEntries(
            Object.entries(r.resources.bonusRequirements).map(([key, def]) => [
              key,
              {
                ...def,
                description:
                  {
                    construction: "Reduces infrastructure purchase costs by 15%.",
                    books: "Increases research speed by 25%.",
                    automobiles:
                      "Increases population growth by 10% and trade efficiency by 20%, reducing applicable tariffs.",
                  }[key] || def.description,
              },
            ]),
          )
        : {},
      research: Object.fromEntries(
        Object.entries(r.research).map(([id, def]) => [
          id,
          { ...def, appliedEffects: research.describe(def) },
        ]),
      ),
      researchStats: research.definitions,
      rankings: { metrics: rankings.metrics, periods: rankings.periods },
      sports: world.sports.catalog(),
      skills: r.skillDefs,
      allianceTemplates: r.allianceTemplates,
      treatyTypes: r.treaties,
      currencies: Object.fromEntries(
        Object.entries(world.CURRENCIES).map(([key, cfg]) => {
          const liveRate = world.getCurrencyRate(key);
          let usageCount = 0;
          for (const r of world.rules.values()) {
            if (r && r.nation && r.nation.currency === key) usageCount++;
          }
          const dominance = (world.state.worldBank && world.state.worldBank.dominance && world.state.worldBank.dominance[key]) || {};
          return [key, {
            ...cfg,
            rate: liveRate,
            usageCount,
            dominantTurns: dominance.dominantTurns || 0,
            totalNations: world.rules.size,
          }];
        }),
      ),
      foodOptions: {
        pizza: 'Pizza', steak: 'Steak', cake: 'Cake', cookie: 'Cookie', burger: 'Burger',
        donut: 'Donut', hotdog: 'Hotdog', ramen: 'Ramen', salad: 'Salad', sushi: 'Sushi', taco: 'Taco',
        pasta: 'Pasta', icecream: 'Ice Cream', candy: 'Candy', chocolate: 'Chocolate', popcorn: 'Popcorn',
        pretzel: 'Pretzel', nachos: 'Nachos', chips: 'Chips', marshmallow: 'Marshmallow', fudge: 'Fudge'
      },
      waterOptions: {
        water: 'Water', beer: 'Beer', coffee: 'Coffee', juice: 'Juice', milk: 'Milk',
        milkshake: 'Milkshake', smoothie: 'Smoothie', soda: 'Soda', wine: 'Wine', liquor: 'Liquor',
        'energy-drink': 'Energy Drink', tea: 'Tea', lemonade: 'Lemonade', coffee: 'Coffee', milk: 'Milk'
      },
      pets: world.PET_ICONS_UNIQUE,
      motionTypes: (() => {
        const src = r.motionTypes || {};
        const out = {};
        for (const [key, def] of Object.entries(src)) {
          out[key] = def;
        }
        return out;
      })(),
      unitUpkeep: world.unitUpkeep,
      jobDefinitions: JOB_DEFINITIONS,
      situationDefinitions: (() => {
        const root = path.resolve(__dirname, "..", "assets", "data", "events");
        const loadSituations = (filename) => {
          try {
            const code = fs.readFileSync(path.join(root, filename), "utf8");
            const sandbox = { console: { log() {}, warn() {}, error: console.error } };
            sandbox.window = sandbox;
            const context = vm.createContext(sandbox);
            new vm.Script(code, { filename }).runInContext(context);
            const result = {};
            for (const key of Object.keys(sandbox)) {
              if (key.endsWith("Situations") && sandbox[key] && typeof sandbox[key] === "object") {
                result[key.replace("Situations", "").toLowerCase()] = Object.fromEntries(
                  Object.entries(sandbox[key]).map(([cat, events]) => [
                    cat,
                    events.map((ev) => ({
                      id: ev.id,
                      title: ev.title,
                      description: ev.description,
                      choices: ev.choices,
                    })),
                  ]),
                );
              }
            }
            return result;
          } catch (e) {
            console.warn(`Could not load situation definitions from ${filename}:`, e.message);
            return {};
          }
        };
        return {
          ...loadSituations("nation-situations.js"),
          ...loadSituations("military-situations.js"),
        };
      })(),
    });
  }

  refresh(r, at = this.world.processingAt ?? this.world.clock()) {
    const n = r.nation;
    research.rebuild(r);
    syncRelations(n);
    n.sharedTechnology = sharedTechnology(this.world, n);
    n.effectiveTech = n.tech + n.sharedTechnology;
    n.improvementEffects = {};
    n.projectEffects = {};
    n.wonderEffects = {};

    // Apply edict effects so edictEffects is current before any stat calculations read it
    if (this.world.edictSystem && typeof this.world.edictSystem.applyEdictEffects === 'function') {
      if (!n.edicts) this.world.edictSystem.initializeNationEdicts(n);
      this.world.edictSystem.applyEdictEffects(n);
    }
    for (const key of Object.keys(r.projects.projectTypes))
      if (n.projects[key] > 0) r.projects.applyProjectEffects(n, key);
    for (const key of Object.keys(r.wonders.wonderTypes))
      if (n.wonders[key] > 0) r.wonders.applyWonderEffects(n, key);
    for (const key of Object.keys(r.improvements.improvementTypes))
      if (n.improvements[key] > 0)
        r.improvements.applyImprovementEffects(n, key);
    this.world.state.globalResources = this.world.resourceSystem.computeGlobalResources(
      Array.from(this.world.rules.values()).map((rr) => rr.nation),
    );
    if (n.allianceId) {
      const alliance = this.world.state.alliances[n.allianceId];
      n.allianceNations = alliance ? Object.keys(alliance.members || {}) : [];
    } else {
      n.allianceNations = [];
    }
    for (const key of Object.keys(r.wonders.wonderTypes))
      if (n.wonders[key] > 0)
        this.world.resourceSystem.applyWonderEffects(n, key, true);
    this.world.forumMgr.applyMotionModifiers(r);
    // Equipment bonuses — recomputed each refresh from current equipped items.
    // Uses '=' (not '+=') so this is idempotent across repeated refresh() calls.
    if (this.world.equipmentSystem) {
      const equipBonus = this.world.equipmentSystem.getNationBonuses(n);
      n.equipmentProductionBonus = equipBonus.production || 0;
      n.equipmentTaxationBonus = equipBonus.taxation || 0;
      const equipResourceBonus = this.world.equipmentSystem.getResourceBonus(n);
      n.equipmentResourceBonus = {};
      for (const [resourceKey, percentBonus] of Object.entries(equipResourceBonus))
        n.equipmentResourceBonus[resourceKey] = percentBonus / 100;
    }
    n.nationStats.happiness = 50;
    n.nationStats.environment = 50;
    const re = n.researchModifiers;
    const p = n.projectEffects,
      w = n.wonderEffects,
      i = n.improvementEffects;
    n.calculateLiteracy();
    n.calculatePollution();
    n.nationStats.pollution = Math.max(
      -500,
      Math.min(500, n.nationStats.pollution - (i.treePollutionReduction || 0)),
    );
    if (n.motionModifiers.pollutionLimit !== undefined)
      n.nationStats.pollution = Math.min(
        n.nationStats.pollution,
        n.motionModifiers.pollutionLimit,
      );
    n.calculateEnvironment();
    n.nationStats.environment = Math.max(
      0,
      Math.min(
        100,
        n.nationStats.environment +
          (i.environmentBonus || 0) * 100 +
          (i.treeEnvironmentBonus || 0) +
          (i.recyclingEnvironmentBonus || 0),
      ),
    );
    n.calculateDisease();
    n.nationStats.disease *= Math.max(0, 1 - re.diseaseResistance / 100);
    n.nationStats.health = Math.min(100, 75 + re.health);
    n.nationStats.disease *= 75 / n.nationStats.health;

    const gov = r.governments[n.government],
      rel = r.religions[n.religion];

    // Apply government/religion disease modifier (positive bonus value = reduction)
    n.nationStats.disease = Math.max(-100, Math.min(100,
      n.nationStats.disease * (1 - (gov.bonuses.disease || 0)) * (1 - (rel.bonuses.disease || 0))
    ));

    // Apply government/religion pollution modifier (positive bonus value = reduction)
    n.nationStats.pollution = Math.max(-500, Math.min(500, Math.floor(
      n.nationStats.pollution * (1 - (gov.bonuses.pollution || 0)) * (1 + (gov.penalties?.pollution || 0)) *
      (1 - (rel.bonuses.pollution || 0)) * (1 + (rel.penalties?.pollution || 0))
    )));
    for (let pass = 0; pass < 12; pass++) {
      n.calculateCrime();
      n.nationStats.crime = Math.max(
        -100,
        n.nationStats.crime - (p.enhancedPoliceCrimeReduction || 0) * 100,
      );
      if (n.nationStats.crime > 0)
        n.nationStats.crime *= 1 - re.crimeReduction / 100;
      // Apply government/religion crime modifier (positive bonus value = reduction)
      n.nationStats.crime = Math.max(-100, Math.min(100,
        n.nationStats.crime * (1 - (gov.bonuses.crime || 0)) * (1 + (gov.penalties?.crime || 0)) *
        (1 - (rel.bonuses.crime || 0)) * (1 + (rel.penalties?.crime || 0))
      ));
      n.calculateHappiness();
      let h =
        n.nationStats.happiness +
        re.happiness +
        (n.bonusEffects.basicNeeds ? 2 : 0) -
        (n.diplomaticPenalties || [])
          .filter((e) => e.endsAt > at)
          .reduce((sum, e) => sum + e.happiness, 0) +
        (p.universityHappinessBonus || 0) +
        (p.ambulanceHappinessBonus || 0) +
        (p.swatHappinessBonus || 0) +
        (p.enhancedPoliceHappinessBonus || 0) +
        (i.happinessFromParks || 0) +
        (i.treeHappinessBonus || 0) -
        (i.happinessDecrease || 0) +
        (w.universalHealthcareHappinessBonus || 0) -
        (i.recyclingHappinessPenalty || 0) -
        (w.supremeMilitaryHappinessPenalty || 0);
      if (!(n.resources.food > 0 || w.foodIndependence)) h -= 0;
      if (!(n.resources.water > 0 || w.waterIndependence)) h -= 0;
      h -= (n.temporaryEffects || [])
        .filter((e) => e.type === "happinessReduction")
        .reduce((v, e) => v + e.amount, 0);
      h += (n.temporaryEffects || [])
        .filter((e) => e.type === "happinessBonus")
        .reduce((v, e) => v + e.amount, 0);
      h *=
        (1 + (gov.bonuses.happiness || 0) + (rel.bonuses.happiness || 0)) *
        (gov.penalties?.happiness || 1) *
        (rel.penalties?.happiness || 1);
      n.nationStats.happiness = Math.min(
        100,
        Math.max(0, h + n.motionModifiers.happiness),
      );
    }
    n.happiness = n.nationStats.happiness;
    n.calculateDerivedEffects();
    n.nationStats.populationEfficiency = Math.max(
      0.5,
      Math.min(
        1.5,
        1 -
          (n.nationStats.disease / 100) * 0.5 -
          (n.nationStats.crime / 100) * 0.3 +
          Math.max(0, (n.happiness - 70) * 0.01),
      ),
    );
    const growth = Math.max(
      0,
      1 +
        (gov.bonuses.populationGrowth || 0) +
        (rel.bonuses.populationGrowth || 0)
    );
    // Use new formula-based population calculation (P1)
    const ctx = { currentTurn: this.world.state.day };
    calculatePopulation(n, ctx);
    n.calculateEconomy();
    n.taxableIncome = Math.floor(
      n.taxableIncome *
        (1 + (i.taxableIncomeBonus || 0) + (p.sportsBettingTaxBonus || 0)) *
        (1 + re.income / 100),
    );
    n.gdp = n.taxableIncome;
    n.taxRevenue = Math.floor(
      ((n.taxableIncome * n.taxRate) / 100) * n.nationStats.taxEfficiency,
    );
    n.stability = Math.min(
      100,
      100 *
        (1 + (gov.bonuses.stability || 0) + (rel.bonuses.stability || 0)) *
        (gov.penalties?.stability || 1),
    );
    n.reputation = Math.min(
      100,
      Math.max(
        0,
        50 *
          (1 + (gov.bonuses.reputation || 0)) *
          (gov.penalties?.reputation || 1),
      ),
    );
    // Apply government/religion modifiers to GDP/tax
    let gdpMultiplier = 1;
    gdpMultiplier *= 1 + (gov.bonuses.gdp || 0);
    gdpMultiplier *= gov.penalties?.gdp || 1;
    gdpMultiplier *= 1 + (rel.bonuses.gdp || 0);
    gdpMultiplier *= rel.penalties?.gdp || 1;

    n.taxRevenue = Math.floor(
      n.taxRevenue *
        (1 + re.taxEfficiency / 100) *
        (1 + re.taxIncome / 100) *
        gdpMultiplier *
        n.motionModifiers.tax,
    );
    if (n.allianceId) {
      const alliance = this.world.state.alliances?.[n.allianceId];
      if (alliance && alliance.color) {
        const nationColor = this.world.base.colors?.[n.factionKey]?.hex;
        if (nationColor && nationColor.toLowerCase() === String(alliance.color).toLowerCase()) {
          n.taxRevenue = Math.floor(n.taxRevenue * 1.05);
        }
      }
    }

    // Calculate research cost modifier from government/religion
    let researchCostMod = 1;
    researchCostMod *= 1 + (gov.bonuses.researchCost || 0);
    researchCostMod *= gov.penalties?.researchCost || 1;
    researchCostMod *= 1 + (rel.bonuses.researchCost || 0);
    researchCostMod *= rel.penalties?.researchCost || 1;
    n.researchCostModifier = researchCostMod;

    // Calculate land upkeep modifier from government/religion
    let landUpkeepMod = 1;
    landUpkeepMod *= 1 + (gov.bonuses.landUpkeep || 0);
    landUpkeepMod *= gov.penalties?.landUpkeep || 1;
    landUpkeepMod *= 1 + (rel.bonuses.landUpkeep || 0);
    landUpkeepMod *= rel.penalties?.landUpkeep || 1;
    n.landUpkeepModifier = landUpkeepMod;

    // Calculate land cost modifier from government/religion
    let landCostMod = 1;
    landCostMod *= 1 + (gov.bonuses.landCost || 0);
    landCostMod *= gov.penalties?.landCost || 1;
    landCostMod *= 1 + (rel.bonuses.landCost || 0);
    landCostMod *= rel.penalties?.landCost || 1;
    n.landCostModifier = landCostMod;

    // Calculate infrastructure upkeep modifier from government/religion
    let infraUpkeepMod = 1;
    infraUpkeepMod *= 1 + (gov.bonuses.infraUpkeep || 0);
    infraUpkeepMod *= gov.penalties?.infraUpkeep || 1;
    infraUpkeepMod *= 1 + (rel.bonuses.infraUpkeep || 0);
    infraUpkeepMod *= rel.penalties?.infraUpkeep || 1;
    n.infraUpkeepModifier = infraUpkeepMod;

    // Calculate infrastructure cost modifier from government/religion
    let infraCostMod = 1;
    infraCostMod *= 1 + (gov.bonuses.infraCost || 0);
    infraCostMod *= gov.penalties?.infraCost || 1;
    infraCostMod *= 1 + (rel.bonuses.infraCost || 0);
    infraCostMod *= rel.penalties?.infraCost || 1;
    n.infraCostModifier = infraCostMod;

    // Calculate technology cost modifier from government/religion
    let techCostMod = 1;
    techCostMod *= 1 + (gov.bonuses.techCost || 0);
    techCostMod *= gov.penalties?.techCost || 1;
    techCostMod *= 1 + (rel.bonuses.techCost || 0);
    techCostMod *= rel.penalties?.techCost || 1;
    n.techCostModifier = techCostMod;

    // Calculate improvement cost modifier from government/religion
    let improvementCostMod = 1;
    improvementCostMod *= 1 + (gov.bonuses.improvementCost || 0);
    improvementCostMod *= gov.penalties?.improvementCost || 1;
    improvementCostMod *= 1 + (rel.bonuses.improvementCost || 0);
    improvementCostMod *= rel.penalties?.improvementCost || 1;
    n.improvementCostModifier = improvementCostMod;

    // Calculate military upkeep modifier from government/religion
    let militaryUpkeepMod = 1;
    militaryUpkeepMod *= 1 + (gov.bonuses.militaryUpkeep || 0);
    militaryUpkeepMod *= gov.penalties?.militaryUpkeep || 1;
    militaryUpkeepMod *= 1 + (rel.bonuses.militaryUpkeep || 0);
    militaryUpkeepMod *= rel.penalties?.militaryUpkeep || 1;
    n.militaryUpkeepModifier = militaryUpkeepMod;
    n.researchIncome = re.flatIncome;
    n.buildingUpkeep = {
      improvements: ((n.improvements ? Object.values(n.improvements).reduce((a, b) => a + b, 0) : 0) * 25000) * (n.landUpkeepModifier || 1),
      projects: (n.projects ? Object.values(n.projects).reduce((a, b) => a + b, 0) : 0) * 125000,
      wonders: (n.wonders ? Object.values(n.wonders).reduce((a, b) => a + b, 0) : 0) * 625000,
    };
    n.updateMilitaryStrength();
    n.combatMultiplier =
      (1 + (gov.bonuses.militaryStrength || 0)) *
      (gov.penalties?.militaryStrength || 1) *
      (rel.penalties?.militaryStrength || 1) *
      (n.bonusEffects.armsPile ? 1.3 : 1) *
      (1 + re.attack / 100);
    n.militaryStrength = Math.floor(n.militaryStrength * n.combatMultiplier);

    // Apply ground/air/sea efficiency from government (Junta has all 3, Absolute Monarchy has ground)
    n.militaryGroundEfficiency = 1 + (gov.bonuses.militaryGroundEfficiency || 0);
    n.militaryAirEfficiency   = 1 + (gov.bonuses.militaryAirEfficiency   || 0);
    n.militarySeaEfficiency   = 1 + (gov.bonuses.militarySeaEfficiency   || 0);
    n.nationStats.militaryMorale = Math.min(
      2,
      Math.max(
        0.5,
        (1 +
          (n.happiness - 50) * 0.01 +
          n.nationStats.literacy * 0.005 -
          n.nationStats.crime * 0.002 -
          n.nationStats.disease * 0.003) *
          (1 + (rel.bonuses.militaryMorale || 0)) *
          (1 + re.morale / 100) *
          (gov.penalties?.militaryMorale || 1),
      ),
    );
    n.conventionalAttack = Math.floor(
      r.combat.calculateBaseDamage(n, r.player) *
        n.combatMultiplier *
        n.motionModifiers.military *
        (n.militaryMaintenanceDeficit ? 0.5 : 1),
    );
    n.motionModifiers.upkeep *= 1 - re.upkeepReduction / 100;
    
    // Calculate maintenance costs and apply government/religion modifiers
    var maintenanceCosts = n.calculateDailyMaintenanceCosts();
    maintenanceCosts.money *= (n.militaryUpkeepModifier || 1);
    
    n.militaryBudget = maintenanceCosts.money * n.motionModifiers.upkeep;
    n.buildingUpkeep = {
      improvements: ((n.improvements ? Object.values(n.improvements).reduce((a, b) => a + b, 0) : 0) * 25000) * (n.landUpkeepModifier || 1),
      projects: (n.projects ? Object.values(n.projects).reduce((a, b) => a + b, 0) : 0) * 125000,
      wonders: (n.wonders ? Object.values(n.wonders).reduce((a, b) => a + b, 0) : 0) * 625000,
    };
    n.budget.expenses = n.militaryBudget + (n.buildingUpkeep.improvements || 0) + (n.buildingUpkeep.projects || 0) + (n.buildingUpkeep.wonders || 0);
    n.budget.balance = n.budget.income - n.budget.expenses;
  }

  affordability(n, cost) {
    return Object.entries(cost)
      .filter(
        ([key, value]) => {
          if (key === "money") return n.money + 1e-9 < value;
          const { resource, stage } = this.world.resourceSystem.parseCompoundKey(key);
          const has = stage
            ? n.resources?.[resource]?.[stage] || 0
            : n.resources?.[resource] || 0;
          return has + 1e-9 < value;
        },
      )
      .map(([key, value]) => `Need ${value.toLocaleString()} ${key}`);
  }

  pay(n, cost, factor = 1) {
    for (const [key, amount] of Object.entries(cost)) {
      if (key === "money") { n.money -= amount * factor; continue; }
      const { resource, stage } = this.world.resourceSystem.parseCompoundKey(key);
      if (stage) {
        n.resources[resource][stage] = (n.resources[resource]?.[stage] || 0) - amount * factor;
      } else {
        n.resources[resource] = (n.resources[resource] || 0) - amount * factor;
      }
    }
  }

  removeUnits(n, type, amount) {
    if (!amount) return;
    this.world.check(amount <= n.militaryUnits[type], "Not enough units");
    n.recruitmentBasis ||= {};
    n.recruitmentBasis[type] =
      (n.recruitmentBasis[type] || 0) * (1 - amount / n.militaryUnits[type]);
    n.militaryUnits[type] -= amount;
  }
}

module.exports = { WorldCore };
