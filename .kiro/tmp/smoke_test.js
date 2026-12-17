// Smoke test: load nation-modals.js and nation-tab.js in Node with stubs,
// call every modal + the tab renderer with mock state.
global.window = global;
global.document = { getElementById: () => null };

const fs = require("fs");
const path = require("path");
const root = "c:/Users/codyr/DiscordBots/Empire.2";

function load(p) {
  const code = fs.readFileSync(path.join(root, p), "utf8");
  (0, eval)(code.replace('"use strict";', ""));
}

// ── Mock state ──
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
      bonuses: { militaryStrength: 1.15 },
      penalties: { happiness: 0.80 },
      hints: ["Order above all"]
    }
  },
  religions: {
    monotheism: {
      id: "monotheism", name: "Monotheism", icon: "Z", image: "",
      description: "One god.",
      bonuses: { happiness: 0.12 }, penalties: { techCost: 0.08 },
      hints: ["One god watches"]
    },
    taoism: { id: "taoism", name: "Taoism", icon: "T", image: "", description: "The way.", bonuses: {}, penalties: {}, hints: ["Flow"] }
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

// ── Load and call ──
let failures = 0;
function check(label, fn) {
  try {
    const out = fn();
    if (typeof out === "string" && out.length > 0) {
      console.log("PASS:", label, "(" + out.length + " chars)");
    } else {
      console.log("PASS:", label);
    }
  } catch (e) {
    failures++;
    console.log("FAIL:", label, "-", e.message);
  }
}

load("ui/components/modals/nation-modals.js");

check("govReligionModalContent(government) with demand", () => window.NationModals.govReligionModalContent(state, "government"));
check("govReligionModalContent(religion) no demand", () => window.NationModals.govReligionModalContent(state, "religion"));
check("govReligionModalContent with NO catalog (old crash)", () => window.NationModals.govReligionModalContent({ nation, catalog: undefined }, "government"));
check("petModalContent", () => window.NationModals.petModalContent(state));
check("foodTypeModalContent", () => window.NationModals.foodTypeModalContent(state));
check("waterTypeModalContent", () => window.NationModals.waterTypeModalContent(state));
check("flagDesignerModalContent", () => window.NationModals.flagDesignerModalContent(state));

// Verify content correctness
const govHtml = window.NationModals.govReligionModalContent(state, "government");
console.log("  demand banner shows favored:", govHtml.includes("militaryJunta") && govHtml.includes("Favored"));
console.log("  penalty rendered as -10%:", govHtml.includes("-10% Military Strength"));
console.log("  upkeep rendered as +10%:", govHtml.includes("+10% Military Upkeep"));
console.log("  bonus rendered +10% GDP:", govHtml.includes("+10% GDP"));
console.log("  multiplier bonus +15%:", govHtml.includes("+15% Military Strength"));

const noCat = window.NationModals.govReligionModalContent({ nation, catalog: undefined }, "government");
console.log("  loading fallback shown:", noCat.includes("still loading"));

const petHtml = window.NationModals.petModalContent(state);
console.log("  pet cat selected:", petHtml.includes('value="cat"'));

// ── Tab render ──
load("ui/components/tabs/nation-tab.js");
check("renderNationTab", () => window.renderNationTab(state));

const tabHtml = window.renderNationTab(state);
console.log("  has pet row:", tabHtml.includes("nation-pet-score-row"));
console.log("  has dual grid:", tabHtml.includes("govrel-dual-grid"));
console.log("  no Change Flag button:", !tabHtml.includes("openFlagModal"));
console.log("  has gov change button:", tabHtml.includes("Change Government"));
console.log("  has food change btn:", tabHtml.includes("openFoodTypeModal"));
console.log("  has water change btn:", tabHtml.includes("openWaterTypeModal"));
console.log("  gov demand countdown 5 days:", tabHtml.includes("5 days to respond"));
console.log("  pet label Cat:", tabHtml.includes("Cat"));
console.log("  score shown:", tabHtml.includes("50 Score"));

console.log(failures === 0 ? "ALL SMOKE TESTS PASSED" : failures + " FAILURES");
process.exit(failures === 0 ? 0 : 1);
