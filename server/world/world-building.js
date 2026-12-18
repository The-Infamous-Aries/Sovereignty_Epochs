"use strict";
const { demolitionReasons } = require("./world-diplomacy");
const { sideOf } = require("./world-war");

const HOUR = 3_600_000;
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}

class BuildingManager {
  constructor(world) {
    this.world = world;
  }

  buildingQuote(r, category, key) {
    const world = this.world;
    world.check(world.own(world.categories, category), "Unknown building category");
    const [system, property] = world.categories[category];
    world.check(
      world.own(r[system][property], key),
      "Unknown building",
    );
    const n = r.nation,
      def = r[system][property][key],
      owned = n[category] ? n[category][key] || 0 : 0;
    // Slot capacity rules:
    //   improvements → 1 slot per 50 infra (infra-based, no cooldown)
    //   projects     → 1 slot per 1000 land (land-based, no cooldown)
    //   wonders      → unlimited slots     (cooldown-only gate, no capacity cap)
    const capacity =
      category === "improvements"
        ? Math.floor(n.infra / 50)
        : category === "projects"
          ? Math.floor(n.land / 1000)
          : Infinity;  // wonders: no slot cap, only cooldown enforces pacing
    const used = Object.entries(n[category])
      .filter(([id]) => category !== "projects" || id !== "broadcasting")
      .reduce((s, [, v]) => s + v, 0);
    // Cooldown rules:
    //   improvements → no cooldown
    //   projects     → no cooldown
    //   wonders      → 28-turn cooldown after each build
    const cooldown =
      category === "wonders"
        ? Math.max(
            0,
            (n.buildTimers?.wonders ?? n.foundedDay) + 28 - world.state.day,
          )
        : 0;
    const _buildCostMod = (world.currencyCostModifier ? world.currencyCostModifier(n) : 1.0);
    const cost = Object.fromEntries(
      Object.entries(def.cost).map(([k, v]) => [
        k,
        // Apply currency modifier to money cost only (not resource costs)
        k === 'money'
          ? Math.ceil(v * (n.motionModifiers?.buildCost || 1) * _buildCostMod)
          : Math.ceil(v * (n.motionModifiers?.buildCost || 1)),
      ]),
    );
    const reasons = world.affordability(n, cost);
    if (owned >= def.maxCount) reasons.push("Maximum owned");
    if (capacity !== Infinity && used >= capacity && key !== "broadcasting")
      reasons.push("No available slots");
    if (cooldown) reasons.push(`Construction cooldown: ${cooldown} turns`);
    if ((n.effectiveTech ?? n.tech) < (def.techRequired || 0))
      reasons.push(`Technology ${def.techRequired} required`);
    if (def.requires && !(n.projects[def.requires] || n.wonders[def.requires]))
      reasons.push(`Requires ${def.requires}`);
    if (def.bonusRequirement && !n.bonusEffects[def.bonusRequirement])
      reasons.push(`Requires ${def.bonusRequirement} resource bonus`);
    const dependents = ["projects", "wonders"].flatMap((c) =>
      Object.entries(r[c][world.categories[c][1]])
        .filter(([id, d]) => n[c][id] > 0 && d.requires === key)
        .map(([, d]) => d.name),
    );
    const destroyReasons = owned
      ? def.permanent
        ? ["Permanent building"]
        : dependents.length && owned === 1
          ? [`Required by ${dependents.join(", ")}`]
          : []
      : ["None owned"];
    if (
      owned &&
      category === "wonders" &&
      key.endsWith("Stadium") &&
      world.sports.engine.getTeam(n.id, key.replace("Stadium", ""))
    )
      destroyReasons.push("This stadium is the home of your sports team");
    if (owned)
      destroyReasons.push(
        ...diplomacy.demolitionReasons(world, n, category, key, owned - 1),
      );
    if (
      owned &&
      category === "wonders" &&
      key === "great_library" &&
      n.activeResearch.length > 1
    )
      destroyReasons.push("Finish or cancel the second research project first");
    if (
      owned &&
      [
        "militaryAcademy",
        "spyOperations",
        "missileSilo",
        "nuclearWarheadFacility",
        "enhancedSilos",
        "enhancedSpyOps",
        "enhancedNuclearWarheads",
      ].includes(key)
    ) {
      const hypothetical = {
        ...n,
        [category]: { ...n[category], [key]: owned - 1 },
        projectEffects: { ...n.projectEffects },
      };
      if (key === "militaryAcademy" && owned === 1)
        for (const stat of [
          "maxSoldierPercent",
          "maxTankPercent",
          "maxAircraftPercent",
          "maxShipPercent",
        ])
          delete hypothetical.projectEffects[stat];
      const before = this.limits(r),
        after = this.limits({ ...r, nation: hypothetical });
      for (const type of Object.keys(after))
        if (after[type] < before[type] && n.militaryUnits[type] > after[type])
          destroyReasons.push(
            `Sell ${type} to ${after[type]} or fewer before removing this capacity`,
          );
    }
    if (owned && key === "commandCenter")
      for (const side of ["attacker", "defender"]) {
        const count = Object.values(world.state.wars).filter(
          (w) => w.status !== "ended" && sideOf(w, n.id) === side,
        ).length;
        if (count > 2 + owned - 1)
          destroyReasons.push(
            "Finish dependent wars before removing this command center",
          );
      }
    return {
      key,
      category,
      owned,
      capacity,
      used,
      available: Math.max(0, capacity - used),
      cooldown,
      cost,
      reasons,
      canBuild: reasons.length === 0,
      canDestroy: destroyReasons.length === 0,
      destroyReasons,
    };
  }

  limits(r) {
    const n = r.nation;
    n.wonders = n.wonders || {};
    const limits = r.projects.getMilitaryUnitLimits(n);
    limits.spies = Math.min(
      limits.spies,
      (n.projects.spyOperations || 0) * (n.wonders.enhancedSpyOps ? 15 : 10),
    );
    limits.missiles = Math.min(
      limits.missiles,
      (n.projects.missileSilo || 0) * (n.wonders.enhancedSilos ? 10 : 5),
    );
    limits.nukes = Math.min(
      limits.nukes,
      n.wonders.enhancedNuclearWarheads
        ? 5
        : n.wonders.nuclearWarheadFacility
          ? 3
          : 0,
    );
    if (n.motionModifiers?.militaryLimit)
      for (const key of Object.keys(limits))
        limits[key] = Math.floor(limits[key] * n.motionModifiers.militaryLimit);

    // Discipline skill: +2.5% per level to unit max caps (max 25% at level 10)
    const disciplineVal = r.player.getSkillValue("discipline");
    if (disciplineVal > 0) {
      for (const key of Object.keys(limits))
        limits[key] = Math.floor(limits[key] * (1 + disciplineVal));
    }

    return limits;
  }

  unitQuote(r, type, amount = 1) {
    quantity(amount);
    this.world.check(own(this.world.unitUpkeep, type), "Unknown unit");
    const n = r.nation,
      c = n.calculateMilitaryCost(type, amount);
    const discount = Math.min(0.2, r.player.getSkillValue("attack") / 3750);
    // Discipline also reduces purchase costs (stacks with Attack discount, capped at 0.2 total)
    const disciplineDiscount = Math.min(0.2, r.player.getSkillValue("discipline"));
    const totalDiscount = Math.min(0.2, discount + disciplineDiscount);
    const cost = {
      money: Math.max(
        amount,
        Math.floor(
          c.money * (1 - totalDiscount) * (n.bonusEffects.armsPile ? 0.8 : 1)
          * (this.world.currencyCostModifier ? this.world.currencyCostModifier(n) : 1.0),
        ),
      ),
      ...c.resources,
    };
    const capacity = this.limits(r)[type],
      reasons = this.world.affordability(n, cost);
    if (n.militaryUnits[type] + amount > capacity)
      reasons.push(`Capacity ${capacity.toLocaleString()}`);
    if ((n.effectiveTech ?? n.tech) < c.techRequired)
      reasons.push(`Technology ${c.techRequired} required`);
    if (
      c.prerequisite &&
      !(n.projects[c.prerequisite] || n.wonders[c.prerequisite])
    )
      reasons.push(`Requires ${c.prerequisite}`);
    if (type === "nukes" && n.motionModifiers?.nuclearBan)
      reasons.push("World nuclear ban");
    const basis = n.recruitmentBasis?.[type] || 0;
    const refund = Math.floor(
      ((basis * Math.min(amount, n.militaryUnits[type])) /
        Math.max(1, n.militaryUnits[type])) *
        0.5,
    );
    return {
      moneyMultiplier: (1 - discount) * (n.bonusEffects.armsPile ? 0.8 : 1),
      type,
      owned: n.militaryUnits[type],
      capacity,
      cost,
      reasons,
      canBuy: !reasons.length,
      canSell: n.militaryUnits[type] >= amount,
      refund,
      ...c,
      populationImpact: 0,
      cost,
    };
  }

  researchQuote(r, key) {
    this.world.check(own(r.research, key), "Unknown research");
    const n = r.nation,
      def = r.research[key],
      reasons = [];
    if (n.completedResearch.includes(key)) reasons.push("Completed");
    if (n.activeResearch.some((a) => a.key === key))
      reasons.push("In progress");
    if (n.activeResearch.length >= (n.wonders.great_library ? 2 : 1))
      reasons.push("No research slots");
    if ((n.effectiveTech ?? n.tech) < (def.requirements?.tech_level || 0))
      reasons.push(`Technology ${def.requirements.tech_level} required`);
    for (const required of def.requirements?.prerequisites || [])
      if (!n.completedResearch.includes(required))
        reasons.push(`Requires ${r.research[required]?.name || required}`);
    const labCount = Math.min(n.improvements?.researchLab || 0, 4);
    if (labCount === 0) reasons.push("Build a Research Laboratory to fund research");
    const government = r.governments[n.government],
      religion = r.religions[n.religion];
    const speed =
      (1 +
        (government.bonuses.technology || 0) +
        (religion.bonuses.technology || 0)) *
      (government.penalties?.technology || 1) *
      (1 +
        (n.wonders.great_library ? 0.25 : 0) +
        (n.projects.advancedUniversity ? 0.1 : 0) +
        (n.bonusEffects.books ? 0.25 : 0)) *
      (n.motionModifiers?.researchSpeed || 1) *
      (1 + n.researchModifiers.researchSpeed / 100);
    let rate = 0.025;
    if (n.projects.advancedResearch === 5) rate = 0.035;
    if (n.wonders.grandResearchAcademy) rate += 0.015;
    const pointsPerTurn = Math.floor((n.taxRevenue || 0) * rate * labCount) * speed;
    const estimatedTurns =
      pointsPerTurn > 0
        ? Math.ceil(def.cost / Math.max(1, pointsPerTurn))
        : null;
    return {
      key,
      reasons,
      canStart: !reasons.length,
      estimatedTurns,
    };
  }

  develop(r, data, preview = false) {
    const world = this.world;
    const n = r.nation;
    const methods = {
      land: ["landCost", "buyLand"],
      infra: ["infraCost", "buyInfra"],
      tech: ["techCost", "buyTech"],
    };
    // Maps kind → the breakdown method that returns { taxAmount, totalCost, … }
    const computeMethods = {
      land:  "_computeLandCost",
      infra: "_computeInfraCost",
    };
    world.check(own(methods, data.kind), "Unknown development");
    const [cost, buy] = methods[data.kind];
    const computeMethod = computeMethods[data.kind] || null;
    let total = 0;
    for (let i = 0; i < quantity(data.amount, 1000); i++) {
      const rawPrice = n[cost]();
      const costModifier = world.currencyCostModifier ? world.currencyCostModifier(n) : 1.0;
      const price = Math.ceil(rawPrice * costModifier);
      if (preview) n.money = Math.max(n.money, price);
      const before = n.money;
      world.check(n.money >= price, "Insufficient money");
      // Capture the tax breakdown before the buy increments the level.
      let taxAmount = 0;
      if (computeMethod && typeof n[computeMethod] === "function") {
        const breakdown = n[computeMethod]();
        taxAmount = breakdown.taxAmount || 0;
      }
      world.check(n[buy](), "Purchase failed");
      if (buy === "buyInfra") world.tutorialTaskProgress(r, 'buyInfra', 1);
      if (buy === "buyTech") world.tutorialTaskProgress(r, 'buyTech', 1);
      total += before - n.money;
      // Route the land/infra purchase tax directly into the server lottery pool.
      if (taxAmount > 0) {
        world.state.lottery.pool = (world.state.lottery.pool || 0) + Math.floor(taxAmount);
      }
      world.refresh(r);
    }
    return total;
  }

  developSell(r, data, preview = false) {
    const world = this.world;
    const n = r.nation;
    const methods = {
      land: 'sellLand',
      infra: 'sellInfra',
      tech: 'sellTech',
    };
    world.check(own(methods, data.kind), 'Unknown development kind');
    const qty = quantity(data.amount, 1000);
    const territoriesOwned = data.kind === 'land'
      ? Object.values(world.state.territories || {}).filter(id => id === r.nation.id).length
      : 0;
    const result = n[methods[data.kind]](qty, territoriesOwned);
    world.check(result.ok, result.reason || 'Sell failed');
    return result.refund;
  }

  setManufacturing(r, data) {
    const world = this.world;
    if (!r.resources?.manufacturingRecipes) {
      throw new Error("No manufacturing recipes defined");
    }
    world.check(
      world.own(r.resources.manufacturingRecipes, data.product) &&
        typeof data.enabled === "boolean",
      "Invalid production setting",
    );
    r.nation.manufacturing[data.product] = data.enabled;
  }

  manufacture(r, data) {
    const world = this.world;
    if (!r.resources?.manufacturingRecipes) {
      throw new Error("No manufacturing recipes defined");
    }
    world.check(
      world.own(r.resources.manufacturingRecipes, data.product),
      "Unknown recipe",
    );
    world.check(r.nation.improvements.assemblyPlant > 0, "Assembly Plant required");
    const recipe = r.resources.manufacturingRecipes[data.product],
      amount = quantity(data.amount, 10000),
      cost = Object.fromEntries(
        Object.entries(recipe.inputs).map(([k, v]) => [k, v * amount]),
      );
    world.check(!world.affordability(r.nation, cost).length, "Insufficient ingredients");
    world.pay(r.nation, cost);
    r.nation.resources[data.product] += recipe.output * amount;
  }
}

module.exports = { BuildingManager };
