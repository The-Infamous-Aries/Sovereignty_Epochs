global.window = global;
global.document = { getElementById: () => null };

const fs = require("fs");
const path = require("path");
const root = "c:/Users/codyr/DiscordBots/Empire.2";

function load(p) {
  const code = fs.readFileSync(path.join(root, p), "utf8");
  (0, eval)(code.replace('"use strict";', ""));
}

const catalog = {
  governments: {
    liberalDemocracy: {
      id: "liberalDemocracy", name: "Liberal Democracy", fullName: "Liberal Democratic Republic",
      icon: "X", image: "", description: "Elected representatives.",
      bonuses: { gdp: 0.10, happiness: 0.12, researchCost: 0.10 },
      penalties: { militaryStrength: 0.90, militaryUpkeep: 0.10 },
      hints: ["Free markets thrive"]
    },
    militaryJunta: {
      id: "militaryJunta", name: "Military Junta", fullName: "Junta",
      icon: "Y", image: "", description: "Generals rule.",
      bonuses: { militaryStrength: 0.08, militaryUpkeep: 0.10 },
      penalties: { happiness: 0.80 },
      hints: ["Order above all"]
    }
  },
  religions: {
    monotheism: {
      id: "monotheism", name: "Monotheism", icon: "Z", image: "",
      description: "One god.",
      bonuses: { happiness: 0.12, landUpkeep: 0.10, populationGrowth: 0.08 },
      penalties: { techCost: 0.08, researchCost: 0.08 },
      hints: ["One god watches"]
    },
    taoism: { id: "taoism", name: "Taoism", icon: "T", image: "", description: "The way.",
      bonuses: { happiness: 0.14, infraUpkeep: 0.10, techCost: 0.08 },
      penalties: { militaryStrength: 0.88, gdp: 0.92 }, hints: ["Flow"] }
  },
  foodOptions: { pizza: "Pizza", taco: "Taco" },
  waterOptions: { water: "Water", soda: "Soda" },
  treatyTypes: { trade: { name: "Trade", description: "d" } },
  colors: { red: { name: "Red", hex: "#f00", image: "" } }
};

const nation = {
  id: "n1", name: "Testland", leader: "Rex", factionKey: "red",
  government: "liberalDemocracy", religion: "monotheism",
  nationalFood: "pizza", nationalWater: "water", nationalPet: "cat",
  population: 1000, money: 50000, land: 10, infra: 10, tech: 5,
  flag: null, achievements: [], activityLog: [],
  improvements: {}, projects: {}, wonders: {},
  improvementEffects: {}, projectEffects: {}, wonderEffects: {}, edictEffects: {},
  nationStats: { strength: 50, happiness: 60, crime: 10, disease: 5, pollution: 5, environment: 50, literacy: 40 },
  demandTimer: {
    isDemandingGovernment: true, isDemandingReligion: false,
    currentGovernmentHint: "The generals grow restless",
    demandedGovernment: "militaryJunta",
    governmentResponseDaysRemaining: 5, governmentDaysRemaining: 0,
    religionDaysRemaining: 12, religionResponseDaysRemaining: 0,
    currentReligionHint: null, demandedReligion: null
  },
  relationships: {}, diplomaticRelations: {}, militaryUnits: {},
  resources: {}, edicts: {}, edictUnlocked: {}
};
const state = { nation, catalog, nations: [], treaties: [], development: {}, territories: {} };

let failures = 0;
function check(label, cond) {
  if (cond) { console.log("PASS:", label); }
  else { failures++; console.log("FAIL:", label); }
}

load("ui/components/modals/nation-modals.js");

const g = window.NationModals.govReligionModalContent(state, "government");
check("modal renders", g.length > 500);
check("favored option highlighted", g.includes("suggested") && g.includes("Favored"));
check("bonus +10% GDP", g.includes("+10% GDP"));
check("bonus -10% Research Cost", g.includes("-10% Research Cost"));
check("penalty -10% Military Strength", g.includes("-10% Military Strength"));
check("penalty +10% Military Upkeep", g.includes("+10% Military Upkeep"));
check("junta +8% Military Strength", g.includes("+8% Military Strength"));
check("junta -10% Military Upkeep (bonus)", g.includes("-10% Military Upkeep"));
check("junta happiness penalty -20%", g.includes("-20% Happiness"));
check("5 days to respond", g.includes("5 day") && g.includes("to respond"));
check("demanded name in banner", g.includes("Military Junta"));

const r = window.NationModals.govReligionModalContent(state, "religion");
check("religion modal renders", r.length > 500);
check("religion bonus +12% Happiness", r.includes("+12% Happiness"));
check("religion bonus -10% Land Upkeep", r.includes("-10% Land Upkeep"));
check("religion penalty +8% Tech Cost", r.includes("+8% Tech Cost"));
check("taoism -12% Military Strength", r.includes("-12% Military Strength"));
check("taoism -8% GDP", r.includes("-8% GDP"));
check("taoism +14% Happiness", r.includes("+14% Happiness"));
check("taoism -10% Infra Upkeep", r.includes("-10% Infrastructure Upkeep") || r.includes("-10% Infra Upkeep"));

const nc = window.NationModals.govReligionModalContent({ nation, catalog: undefined }, "government");
check("no-catalog fallback", nc.includes("still loading"));

check("pet modal", window.NationModals.petModalContent(state).includes('value="cat"'));
check("food modal", window.NationModals.foodTypeModalContent(state).includes('value="pizza"'));
check("water modal", window.NationModals.waterTypeModalContent(state).includes('value="water"'));

load("ui/components/tabs/nation-tab.js");
const tabHtml = window.renderNationTab(state);
check("tab renders", tabHtml.length > 2000);
check("pet row", tabHtml.includes("nation-pet-score-row"));
check("dual grid", tabHtml.includes("govrel-dual-grid"));
check("no Change Flag", !tabHtml.includes("openFlagModal"));
check("Change Government btn", tabHtml.includes("Change Government"));
check("Change Religion btn", tabHtml.includes("Change Religion"));
check("food change btn", tabHtml.includes("openFoodTypeModal"));
check("water change btn", tabHtml.includes("openWaterTypeModal"));
check("demand 5 days", tabHtml.includes("5 days to respond"));
check("pet Cat label", tabHtml.includes("Cat"));
check("score 50", tabHtml.includes("50 Score"));
check("tab bonus +10% GDP", tabHtml.includes("+10% GDP"));
check("tab penalty -10% MS", tabHtml.includes("-10% Military Strength"));
check("tab penalty +10% MU", tabHtml.includes("+10% Military Upkeep"));
check("fullName subtitle", tabHtml.includes("Liberal Democratic Republic"));
check("description shown", tabHtml.includes("Elected representatives"));
check("demand hint text", tabHtml.includes("The generals grow restless"));
check("gov hint fallback (religion)", tabHtml.includes("One god watches"));

console.log(failures === 0 ? "ALL TESTS PASSED" : failures + " FAILURES");
process.exit(failures ? 1 : 0);


// ── Cooldown scenario ──
const state2 = JSON.parse(JSON.stringify({ nation, catalog, day: 100 }));
state2.nation.governmentChangedDay = 95; // 5 days ago -> 9 remaining of 14
state2.nation.demandTimer.isDemandingGovernment = false;
state2.nation.demandTimer.governmentResponseDaysRemaining = 0;
const g2 = window.NationModals.govReligionModalContent(state2, "government");
console.log("  cooldown 9 shown in modal:", g2.includes("9 days remaining") || g2.includes("9 day"));
console.log("  change button disabled:", g2.includes("disabled"));
const t2 = window.renderNationTab(state2);
console.log("  tab cooldown badge:", t2.includes("Cooldown: 9d"));
console.log("  tab change disabled for gov:", !t2.includes("Change Government</button>") || t2.includes("Cooldown: 9d"));
