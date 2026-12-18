'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { World } = require('../server/world/world.js');
const { randomUUID } = require('node:crypto');
const { EliteSystemInstance } = require('../systems/Market/elite-system.js');

let world;
let nationId;
let tmpFile;
let tmpDbDir;

before(() => {
  tmpFile = path.join(os.tmpdir(), 'flag-save-test-' + Date.now() + '.json');
  tmpDbDir = path.join(os.tmpdir(), 'flag-save-test-db-' + Date.now());
  world = new World({ file: tmpFile, dbDir: tmpDbDir });
  nationId = world.register('FlagSaver', 'salt:hash', {
    name: 'FlagSaverLand',
    government: 'liberalDemocracy',
    religion: 'monotheism',
    factionKey: 'blue',
    primaryResource: 'food',
    currency: 'epoch',
    nationalPet: 'none',
    nationalFood: null,
    nationalWater: null,
  }, randomUUID());
});

after(async () => {
  try { fs.unlinkSync(tmpFile); } catch {}
  try { fs.unlinkSync(tmpFile + '.tmp'); } catch {}
  try { fs.rmSync(tmpDbDir, { recursive: true, force: true }); } catch {}
});

function flagOf() {
  return world.rules.get(nationId).nation.flag;
}

function accountOf() {
  const accountId = world.rules.get(nationId).nation.playerId || nationId;
  return world.state.accounts[accountId];
}

function grantEliteActive() {
  const account = accountOf();
  assert.ok(account, 'test account exists');
  account.elite = EliteSystemInstance.grantDays(account.elite, 30, Date.now());
}

test('designed flag save is rejected without active Elite', () => {
  assert.throws(
    () => world.command(nationId, 'setFlag', {
      type: 'designed', stripeCount: 1, stripeOrientation: 'horizontal', colors: [],
    }, 'flag-save-designed-elite-gate'),
    /Elite required to save a designed flag/,
  );
});

test('designed flag save persists all designer fields', () => {
  grantEliteActive();
  world.command(nationId, 'setFlag', {
    type: 'designed', stripeCount: 1, stripeOrientation: 'horizontal', colors: [],
    background: '#112233', pattern1: 'nordic-cross', pattern1Color: '#ff0000',
    pattern2: 'circle', pattern2Color: '#00ff00', symbol: 'dragon', symbolColor: '#0000ff',
    symbolSize: 1.1, layers: ['background', 'pattern2', 'pattern1', 'symbol'], hiddenLayers: ['pattern2'],
  }, 'flag-save-designed-1');

  const flag = flagOf();
  assert.equal(flag.type, 'designed');
  assert.equal(flag.background, '#112233');
  assert.equal(flag.pattern1, 'nordic-cross');
  assert.equal(flag.pattern2, 'circle');
  assert.equal(flag.symbol, 'dragon');
  assert.equal(flag.symbolSize, 1.1);
  assert.deepEqual([...flag.layers], ['background', 'pattern2', 'pattern1', 'symbol']);
  assert.deepEqual([...flag.hiddenLayers], ['pattern2']);
});

test('uploaded flag over the old 64KB body limit saves successfully', () => {
  const data = 'data:image/jpeg;base64,' + 'A'.repeat(120000);
  world.command(nationId, 'setFlag', { type: 'uploaded', data, name: 'flag.jpg' }, 'flag-save-uploaded-2');
  assert.equal(flagOf().type, 'uploaded');
  assert.equal(flagOf().data.length, data.length);
});

test('uploaded flag over the server cap is rejected with a clear error', () => {
  const data = 'data:image/jpeg;base64,' + 'A'.repeat(450000);
  assert.throws(
    () => world.command(nationId, 'setFlag', { type: 'uploaded', data, name: 'big.jpg' }, 'flag-save-uploaded-3'),
    /400KB/,
  );
});

test('uploaded flag must be an image data URL', () => {
  assert.throws(
    () => world.command(nationId, 'setFlag', { type: 'uploaded', data: 'not-an-image', name: 'x.txt' }, 'flag-save-uploaded-4'),
    /400KB|data URL/,
  );
});
