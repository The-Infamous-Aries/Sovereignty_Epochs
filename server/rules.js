"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Module = require("node:module");
const { randomBytes } = require("node:crypto");
const root = path.resolve(__dirname, "..");
// EquipmentLootSystem is required here so it can be injected into each per-nation
// VM sandbox as window.EquipmentSystem. Player.applyToNation() reads equipment
// bonuses (production, taxation, resource, clothing/armor set stats) from it.
// The read methods are pure functions of the passed nation object, so sharing a
// single instance across all sandboxes is safe.
const { EquipmentLootSystem } = require(path.join(root, "systems/Equipment/equipment-loot-system.js"));
const sharedEquipmentSystem = new EquipmentLootSystem();
sharedEquipmentSystem.initialize();

function sandboxRequire(id) {
    const resolved = path.resolve(root, id);
    return require(resolved);
}
const files = [
  "core/colors.js",
  "core/event-system.js",
  "entities/Player.js",
  "entities/Nation.js",
  "entities/MilitaryUnit.js",
  "systems/Nation/edict-system.js",
  "systems/Nation/government-system.js",
  "systems/Nation/religion-system.js",
  "systems/Nation/nation-stats-calculator.js",
  "systems/nation-system.js",
  "systems/Building/improvements-system.js",
  "systems/Building/projects-system.js",
  "systems/Building/wonders-system.js",
  "systems/World/world-bank-system.js",
  "systems/War/war-system.js",
  "systems/War/alliance-system.js",
  "systems/War/diplomacy-system.js",
  "systems/World/world-forum-system.js",
  ...["economy", "healthcare", "war"].map(
    (name) => `assets/data/research/${name}-research.js`,
  ),
];
const scripts = files.map(
  (file) =>
    new vm.Script(fs.readFileSync(path.join(root, file), "utf8"), {
      filename: file,
    }),
);
const clone = (value) => JSON.parse(JSON.stringify(value));

const LEGACY_CURRENCY_KEYS = {
  aurel: "epoch",
  velt: "imperium",
  krona: "accord",
  drachma: "tally",
  sovereign: "aegis",
  talon: "demesne",
};

function migrateLegacyFlag(flag) {
  if (!flag || typeof flag !== "object" || Array.isArray(flag)) return flag;
  if (flag.data && Array.isArray(flag.data.layers)) return flag;
  if (
    "background" in flag ||
    flag.pattern1 ||
    flag.pattern2 ||
    flag.symbol ||
    Array.isArray(flag.layers)
  ) {
    return flag;
  }
  if (flag.type && flag.type !== "designed") return flag;
  const colors = Array.isArray(flag.colors)
    ? flag.colors.filter((color) => typeof color === "string" && color)
    : [];
  const stripeCount =
    Number.isInteger(flag.stripeCount) && flag.stripeCount > 0
      ? flag.stripeCount
      : colors.length;
  const orientation =
    flag.stripeOrientation === "horizontal" ? "horizontal" : "vertical";
  const data = {
    layers: ["background"],
    background: colors[0] || "#3b82f6",
  };
  if (stripeCount >= 2 && colors[1]) {
    data.pattern1 = `${orientation}-stripes-${Math.min(stripeCount, 3)}`;
    data.pattern1Color = colors[1];
    data.layers.push("pattern1");
  }
  return { type: "designed", data };
}

function migrateLegacyCurrencyKey(key) {
  return LEGACY_CURRENCY_KEYS[key] || key;
}

function migrateLegacyNationFields(fields) {
  if (!fields || typeof fields !== "object") return fields;
  if (fields.flag !== undefined) fields.flag = migrateLegacyFlag(fields.flag);
  if (typeof fields.currency === "string") {
    fields.currency = migrateLegacyCurrencyKey(fields.currency);
  }
  if (
    fields.currencyBalances &&
    typeof fields.currencyBalances === "object" &&
    !Array.isArray(fields.currencyBalances)
  ) {
    const migrated = {};
    for (const [key, value] of Object.entries(fields.currencyBalances)) {
      const mapped = migrateLegacyCurrencyKey(key);
      if (Object.prototype.hasOwnProperty.call(migrated, mapped)) {
        const existing = Number(migrated[mapped]);
        const next = Number(value);
        migrated[mapped] =
          Number.isFinite(existing) && Number.isFinite(next)
            ? existing + next
            : value;
      } else {
        migrated[mapped] = value;
      }
    }
    fields.currencyBalances = migrated;
  }
  if (!Array.isArray(fields.completedResearch)) fields.completedResearch = [];
  return fields;
}

// Execute the repository's rule classes without a browser or autonomous timers.
// The World owns scheduling and persistence; each nation has isolated rule state.
function createRules(day = 0, saved) {
  let randomState = saved?.randomState ?? randomBytes(4).readUInt32LE();
  const simulationMath = Object.create(Math);
  simulationMath.random = () => {
    randomState = (randomState + 0x6d2b79f5) >>> 0;
    let t = randomState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const sandbox = {
    console: { log() {}, warn() {}, error: console.error },
    localStorage: { getItem: () => null, setItem() {} },
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    performance,
    require: sandboxRequire,
    GameEngine: { systems: {} },
    GameTime: {
      getTime: () => ({ totalDays: sandbox.day }),
      nationAgeDays: (founded) => Math.max(0, sandbox.day - founded),
    },
    day,
    Date,
    Math: simulationMath,
  };
  // Pre-load WarTermsSystem for VM scripts that depend on it
  const WarTermsSystem = require("../systems/War/war-terms-system.js");
  sandbox.window = sandbox;
  sandbox.window.WarTermsSystem = WarTermsSystem;
  sandbox.window.EquipmentSystem = sharedEquipmentSystem;
  // Inject core/config.js exports into the VM sandbox so rule classes can
  // reference GameConfig, GameEvents, etc. as globals without each file
  // redeclaring them (which caused "Identifier 'X' has already been declared"
  // conflicts in the shared VM context).
  Object.assign(sandbox, require(path.join(root, "core/config.js")));
  const context = vm.createContext(sandbox);
  for (const script of scripts) script.runInContext(context);

  // Inject NationSystem calculate methods onto NationClass.prototype so that
  // world-core.refresh() can call n.calculateCrime(), n.calculateHappiness(), etc.
  // NationSystem is a system class whose methods operate on `this.nation` — we
  // rebind them to operate on `this` (the nation instance) directly.
  vm.runInContext(`
    (function injectNationSystemMethods() {
      var ns = new NationSystem();
      var methodsToInject = [
        'calculatePopulation', 'calculateLiteracy', 'calculatePollution',
        'calculateDisease', 'calculateCrime', 'calculateHappiness',
        'calculateEnvironment', 'calculateDerivedEffects', 'calculateEconomy',
        'calculateDailyMaintenanceCosts', 'updateMilitaryStrength',
        '_nationAgeDays', 'tierMultiplier', 'worldAverageMultiplier',
        'getWorldAverage', 'getCurrencyTaxRate',
        'landCost', 'infraCost', 'techCost',
        '_costAtLevel', 'sellLand', 'sellInfra', 'sellTech'
      ];
      methodsToInject.forEach(function(methodName) {
        if (typeof ns[methodName] === 'function') {
          NationClass.prototype[methodName] = function() {
            ns.nation = this;
            return ns[methodName].apply(ns, arguments);
          };
        }
      });
    })();
  `, context);

  // Apply edict effects on the nation so edictEffects is populated before refresh()
  vm.runInContext(`
    (function applyInitialEdictEffects() {
      if (window.EdictSystem && typeof window.EdictSystem.initializeNationEdicts === 'function') {
        window.EdictSystem.initializeNationEdicts(Nation);
        window.EdictSystem.applyEdictEffects(Nation);
      }
    })();
  `, context);

  vm.runInContext(
    `DiplomacySystem.prototype.initialize = function () { this.isInitialized = true; };`,
    context,
  );
  const rules = vm.runInContext(
    `({ nation: Nation, player: Player, improvements: new ImprovementsSystem(), projects: new ProjectsSystem(), wonders: new WondersSystem(), governments: window.GovernmentSystem.governments, religions: window.ReligionSystem.religions, research: {...EconomyResearch, ...HealthcareResearch, ...WarResearch}, skillDefs: SKILL_DEFS, colors: GAME_COLORS, allianceSkills: window.AllianceSystem.allianceSkills, allianceTemplates: window.AllianceSystem.governmentTemplates, treaties: new DiplomacySystem().treatyTypes, motionTypes: WorldForum.motionTypes, combat: new WarSystem() })`,
    context,
  );
  // The live World recalculates once after all sources are rebuilt.
  rules.projects.updateNationWithProjectEffects = () => {};
  rules.wonders.updateNationWithWonderEffects = () => {};
  sandbox.Player = rules.player;
  sandbox.GameEngine.systems = rules;
  rules.nation.wonders ||= {};
  
  // Initialize new cost modifier fields from government/religion bonuses
  rules.nation.researchCostModifier = 1;
  rules.nation.landUpkeepModifier = 1;
  rules.nation.landCostModifier = 1;
  rules.nation.infraUpkeepModifier = 1;
  rules.nation.infraCostModifier = 1;
  rules.nation.techCostModifier = 1;
  rules.nation.improvementCostModifier = 1;
  rules.nation.militaryUpkeepModifier = 1;
  
  // One treasury and one unit inventory, including automatic project production.
  Object.defineProperty(rules.nation.resources, "money", {
    configurable: true,
    enumerable: true,
    get: () => rules.nation.money,
    set: (value) => {
      rules.nation.money = value;
    },
  });
  Object.defineProperty(rules.nation, "military", {
    configurable: true,
    enumerable: false,
    get: () => rules.nation.militaryUnits,
    set: (value) => {
      rules.nation.militaryUnits = value;
    },
  });
  if (saved) {
    const { resources, relations, technologies, military, ...fields } =
      saved.nation;
    Object.assign(rules.nation, migrateLegacyNationFields(fields));
    Object.assign(rules.nation.resources, resources);
    rules.nation.relations = new Map(relations || []);
    rules.nation.technologies = new Set(technologies || []);
    // Nation.achievements is a Set on the live entity; legacy JSON saves
    // may carry it as {} (Set destroyed by JSON clone) — normalise to Set.
    rules.nation.achievements = new Set(Array.isArray(fields.achievements) ? fields.achievements : []);
    Object.assign(rules.player, saved.player);
    rules.player.achievements = new Set(saved.player.achievements || []);
    rules.player.titles = new Set(saved.player.titles || []);
    rules.player.activeEffects = new Map(saved.player.activeEffects || []);
  }
  rules.setDay = (value) => {
    sandbox.day = value;
  };
  rules.snapshot = () => ({
    randomState,
    nation: clone({
      ...rules.nation,
      relations: [...rules.nation.relations],
      technologies: [...rules.nation.technologies],
      achievements: [...(rules.nation.achievements || [])],
    }),
    player: clone({
      ...rules.player,
      achievements: [...rules.player.achievements],
      titles: [...rules.player.titles],
      activeEffects: [...rules.player.activeEffects],
    }),
    casino: clone(rules.casino),
  });
  return rules;
}
module.exports = { createRules, clone };
