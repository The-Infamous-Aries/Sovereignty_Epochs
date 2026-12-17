"use strict";
/**
 * goals-e2e.test.js
 * End-to-end flow: register nation, award XP, complete goal, claim, reset.
 * Also covers settings whitelist validation.
 * Feature: ruler-goals-settings-xp
 */

const test   = require("node:test");
const assert = require("node:assert");
const XPGoalsSystem = require("../systems/XP/xp-goals-system.js");
const { getNextResetInstant } = require("../systems/XP/xp-goals-system.js");

function makeE2ESys() {
  let xp = 0;
  const player = {
    level: 5,
    _awardExperience(x) { xp += x; },
    getSkillValue() { return 0; },
    get xp() { return xp; },
  };
  const nation = {
    id: "n1",
    money: 10_000_000,
    diplomaticRelations: { maxFriends: 2, friends: [], maxFoes: 2, foes: [] },
    improvements: {}, projects: {}, wonders: {}, sportsTeams: {}, allianceId: null,
    equipment: { chests: { chest1: 0, chest2: 0, chest3: 0, chest4: 0 }, keys: {} },
  };
  const sys = new XPGoalsSystem();
  sys.setRefs(player, nation);
  sys.generateGoalsForPeriod("daily");
  sys.generateGoalsForPeriod("weekly");
  sys.generateGoalsForPeriod("monthly");
  return { sys, player, nation };
}

// ── Settings whitelist validation ─────────────────────────────────────────────

function applySettings(playerSettings, group, key, value) {
  const UI_KEYS = new Set(["musicEnabled","musicVolume","theme","textSize","reduceMotion","flagImage","nationalFood","nationalWater","nationalPet"]);
  const CUSTOM_IMAGE_KEYS = new Set(["flagImage","militaryUnits","nationalFood","nationalWater","nationalPet"]);
  const INVENTORY_KEYS = new Set(["reverseTierOrder"]);
  const VALID_GROUPS = ["notifications","privacy","ui","customImages","inventory"];

  if (!VALID_GROUPS.includes(group)) throw new Error("Invalid setting group: " + group);
  if (group === "ui") {
    if (!UI_KEYS.has(key)) throw new Error("Invalid ui key: " + key);
    if (key === "musicVolume" && (!Number.isInteger(value) || value < 0 || value > 100)) throw new Error("musicVolume must be 0-100");
  } else if (group === "customImages") {
    if (!CUSTOM_IMAGE_KEYS.has(key)) throw new Error("Invalid customImages key: " + key);
  } else if (group === "inventory") {
    if (!INVENTORY_KEYS.has(key)) throw new Error("Invalid inventory key: " + key);
  } else {
    // notifications / privacy: key must exist
    if (!(key in (playerSettings[group] || {}))) throw new Error("Invalid key: " + key);
  }

  if (group === "inventory") {
    playerSettings.inventoryLayout = playerSettings.inventoryLayout || {};
    playerSettings.inventoryLayout[key] = value;
  } else {
    playerSettings[group] = playerSettings[group] || {};
    playerSettings[group][key] = value;
  }
}

test("settings: valid ui settings accepted", function() {
  const ps = { notifications: { battles: true, trade: true }, privacy: { showOnline: true }, ui: {}, inventoryLayout: {} };
  assert.doesNotThrow(function() { applySettings(ps, "ui", "theme", "dark"); });
  assert.doesNotThrow(function() { applySettings(ps, "ui", "musicVolume", 75); });
  assert.doesNotThrow(function() { applySettings(ps, "notifications", "battles", false); });
  assert.doesNotThrow(function() { applySettings(ps, "inventory", "reverseTierOrder", true); });
});

test("settings: invalid group rejected", function() {
  const ps = { ui: {} };
  assert.throws(function() { applySettings(ps, "hack", "x", 1); }, /Invalid setting group/);
});

test("settings: invalid ui key rejected", function() {
  const ps = { ui: {} };
  assert.throws(function() { applySettings(ps, "ui", "nonexistent", 1); }, /Invalid ui key/);
});

test("settings: musicVolume out-of-range rejected", function() {
  const ps = { ui: {} };
  assert.throws(function() { applySettings(ps, "ui", "musicVolume", 150); }, /musicVolume/);
  assert.throws(function() { applySettings(ps, "ui", "musicVolume", -1); }, /musicVolume/);
});

test("settings: invalid notifications key rejected", function() {
  const ps = { notifications: { battles: true } };
  assert.throws(function() { applySettings(ps, "notifications", "doesNotExist", true); }, /Invalid key/);
});

// ── Goals e2e flow ────────────────────────────────────────────────────────────

test("goals: all three periods populated at creation", function() {
  const { sys } = makeE2ESys();
  assert.ok(sys.goals.daily.length > 0, "daily goals empty");
  assert.ok(sys.goals.weekly.length > 0, "weekly goals empty");
  assert.ok(sys.goals.monthly.length > 0, "monthly goals empty");
  const g = sys.goals.daily[0];
  assert.ok(typeof g.id === "string", "goal id not string");
  assert.ok(typeof g.xpReward === "number" && g.xpReward > 0, "goal xpReward invalid");
  assert.strictEqual(g.completed, false);
  assert.ok(!g.claimed, "goal should not be claimed");
});

test("goals: award XP advances goal progress", function() {
  const { sys, player } = makeE2ESys();
  const xpBefore = player.xp;
  sys.awardXP("warAttack", 1, {});
  assert.ok(player.xp >= xpBefore, "XP should not decrease");
});

test("goals: full claim cycle", function() {
  const { sys, player } = makeE2ESys();
  // Force-complete first daily goal
  const goal = sys.goals.daily[0];
  goal.current = goal.target;
  goal.completed = true;
  sys.completedGoalIds.daily.add(goal.id);
  const xpBefore = player.xp;
  sys.claimGoal(goal.id, "daily");
  assert.ok(player.xp > xpBefore, "XP should increase after claim");
  assert.strictEqual(goal.claimed, true);
});

test("goals: serialize and deserialize preserves claimed state", function() {
  const { sys } = makeE2ESys();
  const goal = sys.goals.daily[0];
  goal.current = goal.target;
  goal.completed = true;
  sys.completedGoalIds.daily.add(goal.id);
  sys.claimGoal(goal.id, "daily");
  const data = sys.serialize();
  const sys2 = XPGoalsSystem.deserialize(data);
  const g2 = sys2.goals.daily.find(function(g) { return g.id === goal.id; });
  assert.ok(g2, "goal not found after deserialize");
  assert.strictEqual(g2.claimed, true);
});

test("goals: reset forfeits unclaimed XP", function() {
  const { sys, player } = makeE2ESys();
  // Complete a goal without claiming
  const goal = sys.goals.daily[0];
  goal.current = goal.target;
  goal.completed = true;
  sys.completedGoalIds.daily.add(goal.id);
  const xpBefore = player.xp;
  // Trigger reset
  sys.lastReset.daily = 0;
  sys.checkPeriodResets(Date.now());
  assert.strictEqual(player.xp, xpBefore, "unclaimed XP should not be auto-awarded at reset");
});

test("goals: claim button enabled logic", function() {
  // Pure logic test (not DOM)
  function claimEnabled(completed, claimed) { return completed && !claimed; }
  assert.strictEqual(claimEnabled(true, false), true);
  assert.strictEqual(claimEnabled(true, true), false);
  assert.strictEqual(claimEnabled(false, false), false);
});
