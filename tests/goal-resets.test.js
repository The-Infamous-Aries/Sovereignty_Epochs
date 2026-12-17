'use strict';
/**
 * goal-resets.test.js
 * Tests for shared UTC reset engine: boundaries, streak carryover, forfeit.
 * Feature: ruler-goals-settings-xp
 */

const test   = require('node:test');
const assert = require('node:assert');
const XPGoalsSystem = require('../systems/XP/xp-goals-system.js');
const { getNextResetInstant } = require('../systems/XP/xp-goals-system.js');

function makeSystem() {
  let xp = 0;
  const player = {
    level: 5,
    _awardExperience(x) { xp += x; },
    getSkillValue() { return 0; },
    get xp() { return xp; },
  };
  const nation = {
    id: 'n1', money: 1e7,
    diplomaticRelations: { maxFriends: 2, friends: [], maxFoes: 2, foes: [] },
    improvements: {}, projects: {}, wonders: {}, sportsTeams: {}, allianceId: null,
    equipment: { chests: {}, keys: {} },
  };
  const sys = new XPGoalsSystem();
  sys.setRefs(player, nation);
  sys.generateGoalsForPeriod('daily');
  sys.generateGoalsForPeriod('weekly');
  sys.generateGoalsForPeriod('monthly');
  return { sys, player, nation };
}

// ── Test 1: daily reset instant is future 00:00 UTC ──────────────────────────
test('getNextResetInstant daily: future 00:00:00 UTC', () => {
  const now = Date.now();
  const result = getNextResetInstant('daily', now);
  const d = new Date(result);
  assert.ok(result > now, 'must be in the future');
  assert.strictEqual(d.getUTCHours(),   0);
  assert.strictEqual(d.getUTCMinutes(), 0);
  assert.strictEqual(d.getUTCSeconds(), 0);
});

// ── Test 2: weekly reset always lands on Monday ───────────────────────────────
test('getNextResetInstant weekly: always Monday 00:00 UTC', () => {
  // Test three different starting weekdays
  const days = [
    new Date('2024-01-01T10:00:00Z').getTime(), // Monday → next Monday
    new Date('2024-01-02T10:00:00Z').getTime(), // Tuesday
    new Date('2024-01-06T10:00:00Z').getTime(), // Saturday
  ];
  for (const ts of days) {
    const result = getNextResetInstant('weekly', ts);
    const d = new Date(result);
    assert.strictEqual(d.getUTCDay(), 1, `expected Monday for input ${new Date(ts).toUTCString()}, got ${d.getUTCDay()}`);
    assert.strictEqual(d.getUTCHours(), 0);
    assert.ok(result > ts, 'must be in the future');
  }
});

// ── Test 3: monthly reset lands on 1st of next month ─────────────────────────
test('getNextResetInstant monthly: 1st of next month 00:00 UTC', () => {
  const now = Date.now();
  const result = getNextResetInstant('monthly', now);
  const d = new Date(result);
  assert.strictEqual(d.getUTCDate(), 1, 'not 1st of month');
  assert.strictEqual(d.getUTCHours(), 0);
  assert.ok(result > now, 'must be in the future');
});

// ── Test 4: checkPeriodResets regenerates daily at boundary ──────────────────
test('checkPeriodResets regenerates daily goals when boundary passed', () => {
  const { sys } = makeSystem();
  const oldIds = sys.goals.daily.map(g => g.id).join(',');
  // Set lastReset to epoch — the next boundary is already in the past
  sys.lastReset.daily = 0;
  sys.checkPeriodResets(Date.now());
  const newIds = sys.goals.daily.map(g => g.id).join(',');
  // IDs should differ (new goals generated)
  assert.notStrictEqual(oldIds, newIds, 'daily goals were not regenerated');
});

// ── Test 5: streak resets to 0 when < 7 goals completed ──────────────────────
test('checkPeriodResets resets daily streak when < 7 completed', () => {
  const { sys } = makeSystem();
  sys.completedGoalIds.daily = new Set(); // 0 completed
  sys.dailyStreak = 3;
  sys.lastReset.daily = 0;
  sys.checkPeriodResets(Date.now());
  assert.strictEqual(sys.dailyStreak, 0, 'streak should have been reset to 0');
});

// ── Test 6: streak preserved when >= 7 goals completed ───────────────────────
test('checkPeriodResets preserves daily streak when >= 7 completed', () => {
  const { sys } = makeSystem();
  // Add 7 dummy IDs to completedGoalIds
  for (let i = 0; i < 7; i++) sys.completedGoalIds.daily.add('goal-' + i);
  sys.dailyStreak = 2;
  sys.lastReset.daily = 0;
  sys.checkPeriodResets(Date.now());
  assert.strictEqual(sys.dailyStreak, 2, 'streak should not have been reset');
});

// ── Test 7: unclaimed XP not auto-awarded at reset ───────────────────────────
test('checkPeriodResets does not award XP for unclaimed completed goals', () => {
  const { sys, player } = makeSystem();
  if (sys.goals.daily.length > 0) {
    sys.goals.daily[0].completed = true;
    sys.goals.daily[0].claimed   = false;
  }
  const xpBefore = player.xp;
  sys.lastReset.daily = 0;
  sys.checkPeriodResets(Date.now());
  assert.strictEqual(player.xp, xpBefore, 'XP should not change at reset (rewards forfeited)');
});

// ── Test 8: refreshCounts reset to 0 at boundary ─────────────────────────────
test('checkPeriodResets resets refreshCounts at boundary', () => {
  const { sys, nation } = makeSystem();
  nation.money = 10_000_000;
  sys.refreshGoals('daily', nation); // increments count to 1
  assert.strictEqual(sys.refreshCounts.daily.count, 1, 'pre-condition: count should be 1');
  sys.lastReset.daily = 0;
  sys.checkPeriodResets(Date.now());
  assert.strictEqual(sys.refreshCounts.daily.count, 0, 'refreshCount should be reset to 0');
});
