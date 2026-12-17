// ai-smoke-test.js — comprehensive smoke tests for AI behavioral parity implementation
'use strict';

const { AIManager } = require('../server/ai-manager.js');
const { HivemindManager } = require('../server/hivemind-manager.js');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log('  ✓', label);
    passed++;
  } else {
    console.error('  ✗ FAIL:', label);
    failed++;
  }
}

// ── _clampTrait ────────────────────────────────────────────────────────────────
console.log('\n[_clampTrait]');
const mgr = new AIManager();
assert(mgr._clampTrait(0)   === 1,   '_clampTrait(0) should be 1');
assert(mgr._clampTrait(101) === 100, '_clampTrait(101) should be 100');
assert(mgr._clampTrait(50)  === 50,  '_clampTrait(50) should be 50');
assert(mgr._clampTrait(1)   === 1,   '_clampTrait(1) should be 1');
assert(mgr._clampTrait(100) === 100, '_clampTrait(100) should be 100');

// ── _t helper ─────────────────────────────────────────────────────────────────
console.log('\n[_t helper]');
const fakeWorld = { state: { accounts: {} } };
assert(mgr._t(fakeWorld, 'nonexistent', 'Belligerence') === 1.0,
  '_t with missing account should return 1.0');
assert(mgr._t(fakeWorld, 'x', 'UnknownTrait') === 1.0,
  '_t with unknown trait should return 1.0');
assert(mgr._t(fakeWorld, 'x', 'Belligerence', 0) === 1.0,
  '_t with base=0 should return 1.0');

// Account with aiTraits
const fakeWorld2 = {
  state: {
    accounts: {
      'ai1': { isAI: true, aiTraits: { Belligerence: 100, Cunning: 50, Diplomacy: 25 } }
    }
  }
};
const tVal = mgr._t(fakeWorld2, 'ai1', 'Belligerence', 50);
assert(Math.abs(tVal - 2.0) < 0.001, '_t(100, base=50) should be clamped to 2.0');
const tVal2 = mgr._t(fakeWorld2, 'ai1', 'Cunning', 50);
assert(Math.abs(tVal2 - 1.0) < 0.001, '_t(50, base=50) should be 1.0');
const tVal3 = mgr._t(fakeWorld2, 'ai1', 'Diplomacy', 50);
assert(Math.abs(tVal3 - 0.5) < 0.001, '_t(25, base=50) should be 0.5');

// ── _standingMod ──────────────────────────────────────────────────────────────
console.log('\n[_standingMod]');
assert(mgr._standingMod(100, true)  === 2.0, '_standingMod(100, true) should be 2.0');
assert(mgr._standingMod(-100, true) === 0.5, '_standingMod(-100, true) should be 0.5');
assert(mgr._standingMod(100, false) === 0.5, '_standingMod(100, false) should be 0.5');
assert(mgr._standingMod(-100, false)=== 2.0, '_standingMod(-100, false) should be 2.0');
// Neutral standing
assert(mgr._standingMod(0, true)    === 1.0, '_standingMod(0, true) should be 1.0');
assert(mgr._standingMod(0, false)   === 1.0, '_standingMod(0, false) should be 1.0');
// Mid-range clamp boundaries
const posAt50 = mgr._standingMod(50, true);
assert(Math.abs(posAt50 - 1.5) < 0.001, '_standingMod(50, true) should be 1.5');

// ── _recordRelEvent & event cap ───────────────────────────────────────────────
console.log('\n[_recordRelEvent / event cap]');
const testWorld = {
  state: {
    accounts: {
      'ai1': { isAI: true, aiRelationships: {} }
    }
  },
  clock: () => Date.now()
};

// 'other' has no account entry, so isHuman=true and delta 1 becomes Math.round(1*1.5)=2 each time.
// After 60 events: 60 * 2 = 120, clamped to 100. Events trimmed to last 50.
for (let i = 0; i < 60; i++) {
  mgr._recordRelEvent(testWorld, 'ai1', 'other', 'test', 1);
}
const pairKey = ['ai1', 'other'].sort().join(':');
const entry = testWorld.state.accounts['ai1'].aiRelationships[pairKey];
assert(entry !== undefined, 'Entry should exist after _recordRelEvent');
assert(entry.events.length === 50, `Event cap: expected 50, got ${entry.events.length}`);
// Standing is clamped to 100 (60 * 1.5 amplified = 120 -> clamped to 100)
assert(entry.standing === 100, `Standing: expected 100 (clamped), got ${entry.standing}`);

// Clamping at upper bound
const testWorld2 = {
  state: { accounts: { 'ai2': { isAI: true, aiRelationships: {} } } },
  clock: () => Date.now()
};
for (let i = 0; i < 200; i++) {
  mgr._recordRelEvent(testWorld2, 'ai2', 'other2', 'positive', 10);
}
const entry2 = testWorld2.state.accounts['ai2'].aiRelationships[['ai2','other2'].sort().join(':')];
assert(entry2.standing === 100, `Standing upper clamp: expected 100, got ${entry2.standing}`);

// Clamping at lower bound
const testWorld3 = {
  state: { accounts: { 'ai3': { isAI: true, aiRelationships: {} } } },
  clock: () => Date.now()
};
for (let i = 0; i < 200; i++) {
  mgr._recordRelEvent(testWorld3, 'ai3', 'other3', 'negative', -10);
}
const entry3 = testWorld3.state.accounts['ai3'].aiRelationships[['ai3','other3'].sort().join(':')];
assert(entry3.standing === -100, `Standing lower clamp: expected -100, got ${entry3.standing}`);

// Human-player delta amplification
const testWorld4 = {
  state: {
    accounts: {
      'ai4':     { isAI: true, aiRelationships: {} },
      'human1':  { isHuman: true, aiRelationships: {} }
    }
  },
  clock: () => Date.now()
};
// Single +10 delta to a human — expect Math.round(10 * 1.5) = 15 standing
mgr._recordRelEvent(testWorld4, 'ai4', 'human1', 'positive', 10);
const entryH = testWorld4.state.accounts['ai4'].aiRelationships[['ai4','human1'].sort().join(':')];
assert(entryH.standing === 15, `Human amplification: expected 15, got ${entryH.standing}`);

// ── _getStanding ──────────────────────────────────────────────────────────────
console.log('\n[_getStanding]');
const gsWorld = {
  state: { accounts: { 'ai5': { isAI: true, aiRelationships: {} } } },
  clock: () => Date.now()
};
// No entry yet
const s0 = mgr._getStanding(gsWorld, 'ai5', 'nobody');
assert(s0 === 0, `_getStanding with no entry should be 0, got ${s0}`);
// 'buddy' has no account entry, so isHuman=true and delta 20 becomes Math.round(20*1.5)=30
mgr._recordRelEvent(gsWorld, 'ai5', 'buddy', 'positive', 20);
const s1 = mgr._getStanding(gsWorld, 'ai5', 'buddy');
assert(s1 === 30, `_getStanding after +20 on non-account target (human amplified to 30), got ${s1}`);

// ── HivemindManager interface ─────────────────────────────────────────────────
console.log('\n[HivemindManager]');
const hm = new HivemindManager();
assert(typeof hm.seed              === 'function', 'HivemindManager.seed exists');
assert(typeof hm.tick              === 'function', 'HivemindManager.tick exists');
assert(typeof hm.onAllianceCreated === 'function', 'HivemindManager.onAllianceCreated exists');

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
if (failed === 0) {
  console.log(`All ${passed} smoke tests passed ✓`);
} else {
  console.error(`${failed} test(s) FAILED out of ${passed + failed}`);
  process.exitCode = 1;
}
