'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { CurrencyManager } = require('../server/world/world-currency.js');

function mulberry32(seed) {
  let a = seed;
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function randInt(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }
function makeBank() { return { investPressure: {}, currencyRates: {}, currencyHistory: {}, spending: {}, dominance: {} }; }
function mkMgr() { return new CurrencyManager(null); }
function addP(m, bank, key, turn, delta) {
  assert.equal(typeof m.addInvestPressure, 'function', 'addInvestPressure must be a CurrencyManager method (Task 2.2)');
  return m.addInvestPressure(bank, key, turn, delta);
}
function expP(m, bank, key, turn) {
  assert.equal(typeof m.expireInvestBuckets, 'function', 'expireInvestBuckets must be a CurrencyManager method (Task 2.2)');
  return m.expireInvestBuckets(bank, key, turn);
}

test('unit 1: addInvestPressure on empty state creates bucket and sets sumNet', () => {
  const m = mkMgr(), b = makeBank();
  addP(m, b, 'epoch', 5, 1000);
  assert.ok(b.investPressure.epoch, 'investPressure.epoch must be initialized');
  assert.strictEqual(b.investPressure.epoch.sumNet, 1000);
  assert.strictEqual(b.investPressure.epoch.buckets.length, 1);
  assert.strictEqual(b.investPressure.epoch.buckets[0].turn, 5);
  assert.strictEqual(b.investPressure.epoch.buckets[0].net, 1000);
});

test('unit 2: two calls for same turn merge into one bucket', () => {
  const m = mkMgr(), b = makeBank();
  addP(m, b, 'accord', 10, 500);
  addP(m, b, 'accord', 10, 300);
  assert.strictEqual(b.investPressure.accord.buckets.length, 1);
  assert.strictEqual(b.investPressure.accord.buckets[0].net, 800);
  assert.strictEqual(b.investPressure.accord.sumNet, 800);
});

test('unit 3: different turns produce separate buckets with correct sumNet', () => {
  const m = mkMgr(), b = makeBank();
  addP(m, b, 'imperium', 1, 200);
  addP(m, b, 'imperium', 2, -600);
  assert.strictEqual(b.investPressure.imperium.buckets.length, 2);
  assert.strictEqual(b.investPressure.imperium.sumNet, -400);
});

test('unit 4: expireInvestBuckets removes old entries, keeps new, updates sumNet', () => {
  const m = mkMgr(), b = makeBank();
  addP(m, b, 'epoch', 1, 1000);
  addP(m, b, 'epoch', 50, 500);
  expP(m, b, 'epoch', 73);
  assert.strictEqual(b.investPressure.epoch.buckets.length, 1, 'turn-1 bucket (distance 72) must be expired');
  assert.strictEqual(b.investPressure.epoch.buckets[0].turn, 50);
  assert.strictEqual(b.investPressure.epoch.sumNet, 500);
});

test('unit 5: boundary — distance 71 survives, distance 72 expires', () => {
  const m = mkMgr(), b = makeBank();
  addP(m, b, 'tally', 1, 100);
  expP(m, b, 'tally', 72);
  assert.strictEqual(b.investPressure.tally.buckets.length, 1, 'distance 71 must survive');
  expP(m, b, 'tally', 73);
  assert.strictEqual(b.investPressure.tally.buckets.length, 0, 'distance 72 must expire');
  assert.strictEqual(b.investPressure.tally.sumNet, 0);
});

test('unit 6: buy 1000 then sell 500 same turn gives net=-500 single bucket', () => {
  const m = mkMgr(), b = makeBank();
  addP(m, b, 'aegis', 20, +1000);
  addP(m, b, 'aegis', 20, -500 * 3);
  assert.strictEqual(b.investPressure.aegis.buckets.length, 1);
  assert.strictEqual(b.investPressure.aegis.buckets[0].net, -500, 'net = 1000 + (-1500) = -500');
  assert.strictEqual(b.investPressure.aegis.sumNet, -500);
});

test('property 1: sumNet always equals sum of surviving buckets (100 iter)', () => {
  const rand = mulberry32(0xABCD);
  for (let iter = 0; iter < 100; iter++) {
    const m = mkMgr(), b = makeBank();
    const N = randInt(rand, 1, 20);
    for (let i = 0; i < N; i++) addP(m, b, 'demesne', randInt(rand, 1, 100), randInt(rand, -5000, 5000));
    const ct = randInt(rand, 1, 150);
    expP(m, b, 'demesne', ct);
    const ip = b.investPressure.demesne || { buckets: [], sumNet: 0 };
    const expectedSum = ip.buckets.reduce((s, bk) => s + bk.net, 0);
    assert.strictEqual(ip.sumNet, expectedSum, 'iter ' + iter + ': sumNet must equal sum of surviving buckets');
    assert.ok(ip.buckets.every((bk) => ct - bk.turn < 72), 'iter ' + iter + ': no expired buckets remain');
  }
});

test('property 2: add pressure, expire 72 turns later gives empty state', () => {
  const rand = mulberry32(0x1234);
  for (let iter = 0; iter < 100; iter++) {
    const m = mkMgr(), b = makeBank();
    const st = randInt(rand, 1, 100);
    addP(m, b, 'epoch', st, randInt(rand, -10000, 10000));
    expP(m, b, 'epoch', st + 72);
    const ip = b.investPressure.epoch || { buckets: [], sumNet: 0 };
    assert.strictEqual(ip.buckets.length, 0, 'iter ' + iter + ': bucket must be gone after 72 turns');
    assert.strictEqual(ip.sumNet, 0, 'iter ' + iter + ': sumNet must be 0 after full expiry');
  }
});
