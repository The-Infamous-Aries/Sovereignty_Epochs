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
let cmdSeq = 0;

before(() => {
  tmpFile = path.join(os.tmpdir(), 'settings-test-' + Date.now() + '.json');
  tmpDbDir = path.join(os.tmpdir(), 'settings-test-db-' + Date.now());
  world = new World({ file: tmpFile, dbDir: tmpDbDir });
  nationId = world.register('SettingsTester', 'salt:hash', {
    name: 'SettingsLand',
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

function player() {
  return world.rules.get(nationId).player;
}

function send(group, key, value) {
  cmdSeq += 1;
  return world.command(nationId, 'settings', { group, key, value }, 'settings-test-' + cmdSeq);
}

test('canonical ui settings are accepted and persisted', () => {
  send('ui', 'nameFont', 'garamond');
  send('ui', 'nameColor', '#a1b2c3');
  send('ui', 'nameColorAccent', '#112233');
  send('ui', 'diceType', 'purple');
  send('ui', 'diceStyle', 'dots');
  send('ui', 'cardSet', 'off-white');
  send('ui', 'reduceMotion', true);
  send('ui', 'musicEnabled', false);
  send('ui', 'musicVolume', 42);
  send('ui', 'textSize', 'large');

  const ui = player().settings.ui;
  assert.equal(ui.nameFont, 'garamond');
  assert.equal(ui.nameColor, '#a1b2c3');
  assert.equal(ui.nameColorAccent, '#112233');
  assert.equal(ui.diceType, 'purple');
  assert.equal(ui.diceStyle, 'dots');
  assert.equal(ui.cardSet, 'off-white');
  assert.equal(ui.reduceMotion, true);
  assert.equal(ui.musicEnabled, false);
  assert.equal(ui.musicVolume, 42);
  assert.equal(ui.textSize, 'large');
});

test('invalid ui settings are rejected', () => {
  const bad = [
    ['musicVolume', 0.35], ['musicVolume', 101], ['musicVolume', -1],
    ['nameFont', 'comic-sans-x'], ['diceType', 'gold'], ['diceStyle', 'numbers'],
    ['cardSet', 'Classic'], ['nameColor', 'red'], ['nameColorAccent', '#12345'],
    ['textSize', 'huge'], ['musicEnabled', 'yes'], ['reduceMotion', 1],
    ['flagImage', 'http://example.com/x.png'], ['nationalFood', 'pizza'],
  ];
  for (const [key, value] of bad) {
    assert.throws(() => send('ui', key, value), undefined, `${key}=${value} should throw`);
  }
  assert.throws(() => send('bogus', 'theme', 'standard'));
  // Rejected writes must not clobber stored canonical values.
  assert.equal(player().settings.ui.diceType, 'purple');
  assert.equal(player().settings.ui.musicVolume, 42);
});

test('float musicVolume migrates to int 0-100; integer 1 stays 1%', () => {
  player().settings.ui.musicVolume = 0.35;
  send('ui', 'musicEnabled', true);
  assert.equal(player().settings.ui.musicVolume, 35);

  player().settings.ui.musicVolume = 1;
  send('ui', 'musicEnabled', true);
  assert.equal(player().settings.ui.musicVolume, 1);
});

test('legacy vocab migrates on write (cardSet, diceStyle, diceType)', () => {
  player().settings.ui.cardSet = 'Off-White';
  player().settings.ui.diceStyle = 'numbers';
  player().settings.ui.diceType = 'gold';
  player().settings.ui.diceColor = 'silver';
  send('ui', 'textSize', 'normal');

  const ui = player().settings.ui;
  assert.equal(ui.cardSet, 'off-white');
  assert.equal(ui.diceStyle, 'digits');
  assert.equal(ui.diceType, 'yellow');
  assert.equal('diceColor' in ui, false);
});

test('legacy account missing notifications/privacy gets defaults and can toggle', () => {
  delete player().settings.notifications;
  delete player().settings.privacy;
  send('notifications', 'battles', false);

  assert.equal(player().settings.notifications.battles, false);
  assert.equal(player().settings.notifications.trade, true);
  assert.equal(player().settings.privacy.showOnline, true);

  send('privacy', 'showOnLeaderboards', false);
  assert.equal(player().settings.privacy.showOnLeaderboards, false);
});

test('categoryOrder persists with shape validation', () => {
  send('inventory', 'categoryOrder', { weapons: ['sword-1', 'axe-2'], armor: [] });
  assert.deepEqual(player().settings.inventoryLayout.categoryOrder, {
    weapons: ['sword-1', 'axe-2'], armor: [],
  });

  assert.throws(() => send('inventory', 'categoryOrder', ['not-an-object']));
  assert.throws(() => send('inventory', 'categoryOrder', { weapons: 'sword-1' }));
  assert.throws(() => send('inventory', 'reverseTierOrder', 'yes'));
  send('inventory', 'reverseTierOrder', true);
  assert.equal(player().settings.inventoryLayout.reverseTierOrder, true);
});

test('setCosmetics ignores the retired flag key', () => {
  const accountId = world.rules.get(nationId).nation.playerId || nationId;
  const account = world.state.accounts[accountId];
  assert.ok(account, 'test account exists');
  account.elite = EliteSystemInstance.grantDays(account.elite, 30, Date.now());

  world.marketMgr.setCosmetics(accountId, { flag: 'data:image/png;base64,AAAA', nameFont: 'serif' });
  assert.equal(account.elite.cosmeticPrefs.flag, undefined);
  assert.equal(account.elite.cosmeticPrefs.nameFont, 'serif');
});
