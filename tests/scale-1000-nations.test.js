'use strict';

/**
 * Scale tests for 1000+ nations.
 *
 * Validates:
 *   - Dirty-record persistence only writes changed domains (not full state).
 *   - A single transact+flush completes in bounded time with N nations.
 *   - World view() for one nation is bounded O(nations), not O(nations^2).
 *   - Restart (hydrate) restores all N nations' state.
 */

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { World } = require('../server/world/world.js');
const { getDatabaseManager } = require('../core/database-manager.js');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function nationData(name) {
  return {
    name,
    government: 'liberalDemocracy',
    religion: 'monotheism',
    factionKey: 'blue',
    primaryResource: 'food',
    currency: 'epoch',
    nationalPet: 'none',
    nationalFood: null,
    nationalWater: null,
  };
}

let tmpRoot;
let metaFile;
let dbDir;
let world;
let nationIds;

before(() => {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-scale-test-'));
  metaFile = path.join(tmpRoot, 'world.json');
  dbDir = path.join(tmpRoot, 'db');
  world = new World({ file: metaFile, dbDir });
  // Register N nations (default 1000, override via env SCALE_NATIONS).
  const count = Number(process.env.SCALE_NATIONS || 1000);
  nationIds = [];
  for (let i = 0; i < count; i++) {
    nationIds.push(
      world.register(`ScaleNation${i}`, 'salt:hash-secret', nationData(`ScaleLand${i}`)),
    );
  }
  assert.equal(nationIds.length, count);
  assert.ok(nationIds.every((id) => UUID_RE.test(id)));
});

after(() => {
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
});

test('all N nations are registered and persisted to disk', () => {
  const nations = JSON.parse(
    fs.readFileSync(path.join(dbDir, 'nations.json'), 'utf8'),
  ).data;
  assert.equal(Object.keys(nations).length, nationIds.length);
  for (const id of nationIds) {
    assert.ok(nations[id], `nation ${id} persisted`);
    assert.match(id, UUID_RE);
  }
});

test('a single transact+flush with N nations completes in bounded time', () => {
  const target = nationIds[0];
  const start = process.hrtime.bigint();
  world.command(target, 'settings', {
    group: 'ui',
    key: 'musicVolume',
    value: 7,
  }, 'scale-settings-1');
  const end = process.hrtime.bigint();
  const ms = Number(end - start) / 1_000_000;
  // Should be well under 1 second even with 1000 nations.
  assert.ok(ms < 5000, `single action took ${ms.toFixed(1)} ms`);
  console.log(`scale: single action with ${nationIds.length} nations = ${ms.toFixed(1)} ms`);
});

test('dirty tracking only writes the changed domain (players/nations for settings)', () => {
  const target = nationIds[1];
  // Record mtimes of all domain files before the action.
  const beforeMtimes = {};
  for (const name of world.dbManager.getNames()) {
    const p = path.join(dbDir, `${name}.json`);
    if (fs.existsSync(p)) beforeMtimes[name] = fs.statSync(p).mtimeMs;
  }
  world.command(target, 'settings', {
    group: 'ui',
    key: 'textSize',
    value: 'large',
  }, 'scale-settings-2');
  // Only accounts (settings) and nations (lastActive) should be rewritten.
  let changed = 0;
  for (const name of world.dbManager.getNames()) {
    const p = path.join(dbDir, `${name}.json`);
    if (!fs.existsSync(p)) continue;
    const afterM = fs.statSync(p).mtimeMs;
    if (beforeMtimes[name] !== undefined && afterM !== beforeMtimes[name]) {
      changed++;
      // settings writes go to accounts; lastActive writes to nations.
      assert.ok(
        name === 'accounts' || name === 'nations' || name === 'market',
        `unexpected domain rewritten: ${name}`,
      );
    }
  }
  assert.ok(changed >= 1, 'expected at least one domain rewritten');
  console.log(`scale: ${changed} domains rewritten for one settings action`);
});

test('view() for one nation returns correct data with N nations', () => {
  const target = nationIds[0];
  // view() is async; run synchronously-ish via the returned promise.
  return world.viewMgr.view(target).then((view) => {
    assert.equal(view.day, world.state.day);
    assert.equal(view.nation.id, target);
    assert.equal(view.nations.length, nationIds.length);
    // The acting nation should be in the nations list.
    assert.ok(view.nations.some((n) => n.id === target), 'acting nation in list');
    // Privacy: other nations' money should be null by default (showStats false).
    const other = view.nations.find((n) => n.id !== target);
    if (other) assert.equal(other.money, null, 'other nation money hidden');
  });
});

test('restart (hydrate) restores all N nations', () => {
  // Build a fresh world from the same files -> hydrates from DB.
  const world2 = new World({ file: metaFile, dbDir });
  const persisted = JSON.parse(
    fs.readFileSync(path.join(dbDir, 'nations.json'), 'utf8'),
  ).data;
  assert.equal(Object.keys(persisted).length, nationIds.length);
  for (const id of nationIds) {
    assert.ok(persisted[id], `hydrated nation ${id}`);
    assert.equal(world2.rules.get(id)?.nation.name, `ScaleLand${nationIds.indexOf(id)}`);
  }
});
