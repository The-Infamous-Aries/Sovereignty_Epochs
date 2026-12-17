const { AIManager } = require('./server/ai-manager.js');
const { HivemindManager } = require('./server/hivemind-manager.js');

let pass = 0, fail = 0;
function assert(cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.error('FAIL:', msg); }
}

const mgr = new AIManager();

// _clampTrait
assert(mgr._clampTrait(0) === 1, '_clampTrait(0) = 1');
assert(mgr._clampTrait(101) === 100, '_clampTrait(101) = 100');
assert(mgr._clampTrait(50) === 50, '_clampTrait(50) = 50');

// _t edge cases
const fw = { state: { accounts: {} } };
assert(mgr._t(fw, 'x', 'Belligerence') === 1.0, '_t missing account = 1.0');
assert(mgr._t(fw, 'x', 'UnknownTrait') === 1.0, '_t unknown trait = 1.0');
assert(mgr._t(fw, 'x', 'Belligerence', 0) === 1.0, '_t base=0 = 1.0');
fw.state.accounts['ai1'] = { isAI: true, aiTraits: { Belligerence: 100 } };
const tVal = mgr._t(fw, 'ai1', 'Belligerence', 50);
assert(tVal >= 1.9 && tVal <= 3.0, '_t(100,50) in [1.9,3.0]: got ' + tVal);

// _standingMod
assert(mgr._standingMod(100, true) === 2.0, '_standingMod(100,true)=2.0');
assert(mgr._standingMod(-100, true) === 0.5, '_standingMod(-100,true)=0.5');
assert(mgr._standingMod(0, true) === 1.0, '_standingMod(0,true)=1.0');
assert(mgr._standingMod(100, false) === 0.5, '_standingMod(100,false)=0.5');
assert(mgr._standingMod(-100, false) === 2.0, '_standingMod(-100,false)=2.0');

// _recordRelEvent caps at 50
const tw = { state: { accounts: { 'ai1': { isAI: true, aiRelationships: {} }, 'other': { isAI: true } } }, clock: function() { return Date.now(); } };
for (let i = 0; i < 60; i++) mgr._recordRelEvent(tw, 'ai1', 'other', 'test', 1);
const pk = ['ai1','other'].sort().join(':');
const entry = tw.state.accounts['ai1'].aiRelationships[pk];
assert(entry.events.length === 50, 'events capped at 50: got ' + entry.events.length);
assert(entry.standing === 60, 'standing = 60 (AI-to-AI, no amplification): got ' + entry.standing);

// human amplification (1.5x)
const twH = { state: { accounts: { 'ai2': { isAI: true, aiRelationships: {} } } }, clock: function() { return Date.now(); } };
mgr._recordRelEvent(twH, 'ai2', 'human1', 'test', 10);
const pkH = ['ai2','human1'].sort().join(':');
const entH = twH.state.accounts['ai2'].aiRelationships[pkH];
assert(entH.standing === 15, 'human delta 10 amplified to 15: got ' + entH.standing);

// _getStanding returns 0 for missing entry
assert(mgr._getStanding(fw, 'ai1', 'nobody') === 0, '_getStanding no entry = 0');

// notifyEvent mutates traits
const nw = {
  state: { accounts: { 'ai3': { isAI: true, aiTraits: { Belligerence:99, Paranoia:1, Diplomacy:50, Loyalty:50, Ambition:50, Greed:50, Pride:50, Cunning:50, Populism:50, Prestige:50 }, aiRelationships: {} } } },
  rules: new Map([['ai3', true]]),
  clock: function() { return Date.now(); }
};
mgr.notifyEvent(nw, 'attackReceived', { targetId: 'ai3', attackerId: 'x' });
assert(nw.state.accounts['ai3'].aiTraits.Belligerence === 100, 'Belligerence clamped to 100: ' + nw.state.accounts['ai3'].aiTraits.Belligerence);
assert(nw.state.accounts['ai3'].aiTraits.Paranoia === 2, 'Paranoia +1 to 2: ' + nw.state.accounts['ai3'].aiTraits.Paranoia);

// notifyEvent unknown type silently ignored
let threw = false;
try { mgr.notifyEvent(nw, 'unknownEvent', {}); } catch(e) { threw = true; }
assert(!threw, 'unknown event does not throw');

// _dominantTrait
const domW = { state: { accounts: { 'ai4': { isAI: true, aiTraits: { Belligerence:10, Cunning:20, Diplomacy:95, Loyalty:30, Ambition:40, Greed:50, Pride:60, Paranoia:70, Populism:80, Prestige:90 } } } } };
assert(mgr._dominantTrait(domW, 'ai4') === 'Diplomacy', 'dominantTrait = Diplomacy: got ' + mgr._dominantTrait(domW,'ai4'));

// AI_TEMPLATES has 11 entries each with aiTraits
// (verified via grep above, smoke-check via seed)
mgr.seed({ state: { accounts: {}, nations: {}, alliances: {} }, rules: new Map(), register: function() { return 'test'; } });
assert(typeof mgr.aiIds !== 'undefined', 'aiManager.aiIds exists after seed');

// HivemindManager
const hm = new HivemindManager();
assert(typeof hm.seed === 'function', 'hm.seed');
assert(typeof hm.tick === 'function', 'hm.tick');
assert(typeof hm.onAllianceCreated === 'function', 'hm.onAllianceCreated');
hm.seed({ state: { alliances: {} } });
assert(hm.managedIds.size === 0, 'seed empty alliances = 0 managed');
const fakeAlliance = { id: 'a1', name: 'Test', government: 'hiveMind', members: {}, applications: [], memberLimit: 6 };
hm.seed({ state: { alliances: { a1: fakeAlliance } } });
assert(hm.managedIds.size === 1, 'seed finds hiveMind alliance: size=' + hm.managedIds.size);
assert(fakeAlliance._hiveMindState !== undefined, 'hiveMind state initialized on alliance');

console.log('\nResults: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail > 0 ? 1 : 0);
