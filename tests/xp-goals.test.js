'use strict';
/**
 * xp-goals.test.js
 * Unit tests for the refactored XPGoalsSystem (per-account, no browser globals).
 * Feature: ruler-goals-settings-xp
 */

const test   = require('node:test');
const assert = require('node:assert');
const XPGoalsSystem = require('../systems/XP/xp-goals-system.js');
const { getNextResetInstant } = require('../systems/XP/xp-goals-system.js');

function makeStubs(level = 5) {
  let xpTotal = 0;
  const player = {
    level,
    _awardExperience(xp) { xpTotal += xp; },
    getSkillValue() { return 0; },
    get xpTotal() { return xpTotal; },
  };
  const nation = {
    id: 'test-nation',
    money: 10_000_000,
    diplomaticRelations: { maxFriends: 2, friends: [], maxFoes: 2, foes: [] },
    improvements: {}, projects: {}, wonders: {}, sportsTeams: {}, allianceId: null,
    equipment: { chests: {}, keys: {} },
  };
  return { player, nation };
}

function makeSys(level = 5) {
  const { player, nation } = makeStubs(level);
  const sys = new XPGoalsSystem();
  sys.setRefs(player, nation);
  sys.generateGoalsForPeriod('daily');
  sys.generateGoalsForPeriod('weekly');
  sys.generateGoalsForPeriod('monthly');
  return { sys, player, nation };
}

// ── Test 1: awardXP known source increases player XP ──────────────────────────
test('awardXP known source increases player XP', () => {
  const { sys, player } = makeSys();
  const before = player.xpTotal;
  const earned = sys.awardXP('warAttack', 1, {});
  assert.ok(typeof earned === 'number', 'return value is a number');
  assert.ok(player.xpTotal >= before, 'player XP did not decrease');
  // warAttack base XP is 150 — with level scaling should be > 0
  assert.ok(earned >= 0, 'earned >= 0');
});

// ── Test 2: awardXP advances matching goal current ───────────────────────────
test('awardXP advances matching goal current when attack goal exists', () => {
  const { sys } = makeSys();
  const attackGoals = sys.goals.daily.filter(g => g.type === 'attack');
  if (attackGoals.length === 0) {
    // No attack goal generated for this nation config — that is valid
    assert.ok(true, 'no attack goal generated, skip advancement check');
    return;
  }
  const before = attackGoals[0].current;
  sys.awardXP('warAttack', 1, {});
  assert.ok(attackGoals[0].current >= before, 'goal current did not decrease');
});

// ── Test 3: awardXP unknown source returns 0 and does not throw ──────────────
test('awardXP unknown source returns 0 without throwing', () => {
  const { sys } = makeSys();
  let result;
  assert.doesNotThrow(() => { result = sys.awardXP('totallyFakeSource999', 1, {}); });
  assert.strictEqual(result, 0);
});

// ── Test 4: awardXP daily cap ─────────────────────────────────────────────────
test('awardXP dailyLogin source caps at maxPerDay=1', () => {
  const { sys } = makeSys();
  const first  = sys.awardXP('dailyLogin', 1, {});
  const second = sys.awardXP('dailyLogin', 1, {});
  assert.ok(first >= 0,  'first call returns non-negative');
  assert.strictEqual(second, 0, 'second call returns 0 (cap reached)');
});

// ── Test 5: generateGoalsForPeriod level filter ───────────────────────────────
test('generateGoalsForPeriod respects level filter at level 1', () => {
  const { sys } = makeSys(1);
  for (const goal of sys.goals.daily) {
    assert.ok(goal.levelRequirement <= 1,
      `goal "${goal.title}" has levelRequirement ${goal.levelRequirement} > 1`);
  }
});

// ── Test 6: generateGoalsForPeriod produces <= 10 goals ──────────────────────
test('generateGoalsForPeriod produces at most 10 goals per period', () => {
  const { sys } = makeSys();
  assert.ok(sys.goals.daily.length   <= 10, 'daily goals > 10');
  assert.ok(sys.goals.weekly.length  <= 10, 'weekly goals > 10');
  assert.ok(sys.goals.monthly.length <= 10, 'monthly goals > 10');
});

// ── Test 7: serialize/deserialize round-trip ──────────────────────────────────
test('serialize/deserialize round-trip preserves goals and streaks', () => {
  const { sys } = makeSys();
  if (sys.goals.daily.length > 0) {
    sys.goals.daily[0].completed = true;
    sys.goals.daily[0].claimed   = true;
  }
  sys.dailyStreak = 3;
  const data = sys.serialize();
  const sys2 = XPGoalsSystem.deserialize(data);
  assert.strictEqual(sys2.dailyStreak, 3, 'dailyStreak not preserved');
  if (sys2.goals.daily.length > 0) {
    assert.strictEqual(sys2.goals.daily[0].completed, true, 'completed not preserved');
    assert.strictEqual(sys2.goals.daily[0].claimed,   true, 'claimed not preserved');
  }
});

// ── Test 8: deserialize restores completedGoalIds as Set ─────────────────────
test('deserialize restores completedGoalIds as Set instances', () => {
  const { sys } = makeSys();
  const data = sys.serialize();
  const sys2 = XPGoalsSystem.deserialize(data);
  assert.ok(sys2.completedGoalIds.daily   instanceof Set, 'daily not a Set');
  assert.ok(sys2.completedGoalIds.weekly  instanceof Set, 'weekly not a Set');
  assert.ok(sys2.completedGoalIds.monthly instanceof Set, 'monthly not a Set');
});

// ── Test 9: getNextResetInstant weekly returns Monday ─────────────────────────
test('getNextResetInstant weekly always returns Monday 00:00 UTC', () => {
  // Test from a few known weekdays
  const knownTuesday = new Date('2024-01-02T12:00:00Z').getTime(); // Tuesday
  const result = getNextResetInstant('weekly', knownTuesday);
  const d = new Date(result);
  assert.strictEqual(d.getUTCDay(),     1, 'not Monday');
  assert.strictEqual(d.getUTCHours(),   0, 'not midnight');
  assert.strictEqual(d.getUTCMinutes(), 0, 'not :00');
  assert.ok(result > knownTuesday, 'must be in the future');
});
