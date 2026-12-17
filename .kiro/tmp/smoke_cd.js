global.window = global;
global.document = { getElementById: () => null };
const fs = require("fs");
const path = require("path");
const root = "c:/Users/codyr/DiscordBots/Empire.2";
function load(p) {
  const code = fs.readFileSync(path.join(root, p), "utf8");
  (0, eval)(code.replace(/"use strict";/, ""));
}
const catalog = {
  governments: {
    liberalDemocracy: { id: "liberalDemocracy", name: "Liberal Democracy", icon: "X", image: "", description: "d", bonuses: { gdp: 0.10 }, penalties: {}, hints: ["h"] },
    militaryJunta: { id: "militaryJunta", name: "Military Junta", icon: "Y", image: "", description: "d", bonuses: {}, penalties: {}, hints: ["h"] }
  },
  religions: { monotheism: { id: "monotheism", name: "Monotheism", icon: "Z", image: "", description: "d", bonuses: {}, penalties: {}, hints: ["h"] } },
  treatyTypes: {}, colors: { red: { name: "Red", hex: "#f00", image: "" } }
};
const nation = {
  id: "n1", name: "T", leader: "R", factionKey: "red",
  government: "liberalDemocracy", religion: "monotheism",
  nationalFood: "pizza", nationalWater: "water", nationalPet: "cat",
  population: 1000, money: 1, land: 1, infra: 1, tech: 1,
  flag: null, achievements: [], activityLog: [],
  improvements: {}, projects: {}, wonders: {},
  improvementEffects: {}, projectEffects: {}, wonderEffects: {}, edictEffects: {},
  nationStats: { strength: 50, happiness: 60, crime: 0, disease: 0, pollution: 0, environment: 50, literacy: 0 },
  demandTimer: { isDemandingGovernment: false, isDemandingReligion: false, governmentResponseDaysRemaining: 0, religionResponseDaysRemaining: 0, governmentDaysRemaining: 20, religionDaysRemaining: 20, currentGovernmentHint: null, currentReligionHint: null, demandedGovernment: null, demandedReligion: null },
  governmentChangedDay: 95,
  relationships: {}, diplomaticRelations: {}, militaryUnits: {}, resources: {}, edicts: {}, edictUnlocked: {}
};
const state = { nation, catalog, nations: [], treaties: [], development: {}, territories: {}, day: 100 };

load("ui/components/modals/nation-modals.js");
load("ui/components/tabs/nation-tab.js");

let fails = 0;
function check(l, c) { if (c) console.log("PASS:", l); else { fails++; console.log("FAIL:", l); } }

const g2 = window.NationModals.govReligionModalContent(state, "government");
check("cooldown 9 shown in modal", g2.includes("9 days remaining") || g2.includes("9 day"));
check("change button disabled", /disabled/.test(g2));
check("junta not favored", !g2.includes("Favored"));

const t2 = window.renderNationTab(state);
check("tab cooldown badge 9d", t2.includes("Cooldown: 9d"));
check("gov change suppressed during cooldown", !t2.includes(">Change Government</button>"));

// fresh nation: no changed day -> changeable
nation.governmentChangedDay = undefined;
state.day = 100;
const t3 = window.renderNationTab(state);
check("no cooldown when never changed", !t3.includes("Cooldown:"));
check("change enabled when fresh", t3.includes("Change Government"));

console.log(fails ? fails + " FAILURES" : "COOLDOWN TESTS PASSED");
process.exit(fails ? 1 : 0);
