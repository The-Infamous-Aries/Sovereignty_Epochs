'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const { World } = require('../server/world/world.js');
const { getDatabaseManager } = require('../core/database-manager.js');
const bridge = require('../core/persistence-bridge.js');
const { AccountDatabase } = require('../core/databases/account-database.js');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let tmpRoot;
let metaFile;
let dbDir;
let world;
let nationId;
let otherId;

function readDomain(name) {
  return JSON.parse(fs.readFileSync(path.join(dbDir, `${name}.json`), 'utf8')).data;
}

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

before(() => {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-bridge-test-'));
  metaFile = path.join(tmpRoot, 'world.json');
  dbDir = path.join(tmpRoot, 'db');
  world = new World({ file: metaFile, dbDir });
  nationId = world.register('BridgeOne', 'salt:hash-secret', nationData('BridgeLandOne'));
  otherId = world.register('BridgeTwo', 'salt:hash-secret2', nationData('BridgeLandTwo'));
});

after(() => {
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
});

test('register mints one UUID across accounts/players/nations/goals', () => {
  assert.match(nationId, UUID_RE);
  assert.match(otherId, UUID_RE);
  assert.ok(readDomain('accounts')[nationId], 'account record');
  assert.ok(readDomain('players')[nationId], 'player record');
  assert.ok(readDomain('nations')[nationId], 'nation record');
  assert.ok(readDomain('goals')[nationId], 'goals record');
  assert.equal(readDomain('players')[nationId].playerId, nationId);
  assert.equal(readDomain('players')[nationId].nationId, nationId);
  assert.equal(readDomain('nations')[nationId].playerId, nationId);
  assert.equal(readDomain('nations')[nationId].name, 'BridgeLandOne');
});

test('settings change survives disk reload + restart (live -> DB -> live)', () => {
  world.command(nationId, 'settings', { group: 'ui', key: 'musicVolume', value: 42 }, 'bridge-settings-1');
  assert.equal(readDomain('players')[nationId].settings.ui.musicVolume, 42);

  // Simulate a process restart: drop in-memory DB state, re-read files.
  getDatabaseManager(dbDir).reloadAllFromDisk();
  const w2 = new World({ file: metaFile, dbDir });
  const r2 = w2.rules.get(nationId);
  assert.ok(r2, 'nation restored');
  assert.equal(r2.nation.name, 'BridgeLandOne');
  assert.equal(r2.player.settings.ui.musicVolume, 42);
});

test('treaty create -> record; cancel -> record deleted', () => {
  const r = world.rules.get(nationId);
  const tid = randomUUID();
  world.transact(() => {
    r.nation.improvements.foreignAffairsOffice = 1;
    world.state.treaties[tid] = {
      id: tid, from: nationId, to: otherId, type: 'nonAggression',
      status: 'pending', createdAt: Date.now(), expiresAt: Date.now() + 86400000,
    };
  });
  assert.ok(readDomain('treaties')[tid], 'treaty record written');

  world.transact(() => {
    world.diplomacyMgr.diplomacyAction(r, 'treatyCancel', { id: tid });
  });
  assert.equal(readDomain('treaties')[tid], undefined, 'treaty record deleted');
});

test('alliance with string government template key -> record; disband -> deleted', () => {
  // Live alliance shape from allianceCreate (world-diplomacy.js): government
  // is a template-key string, members is a {nationId: roleId} map. The
  // AllianceDatabase schema must accept both (regression: object-typed
  // government made every alliance creation fail flush validation).
  const govKey = Object.keys(world.base.allianceTemplates || {}).find((k) => k !== 'custom') || 'democratic';
  const roleId = world.base.allianceTemplates?.[govKey]?.roles?.[0]?.id || 'leader';
  const allianceId = randomUUID();
  world.transact(() => {
    world.state.alliances[allianceId] = {
      id: allianceId, name: 'Bridge Alliance', acronym: 'BA', color: '#ffffff',
      description: 'bridge audit', government: govKey, founder: nationId,
      members: { [nationId]: roleId, [otherId]: 'member' }, applications: [],
      treasury: 0, open: true, createdAt: Date.now(), colorChangedAt: Date.now(),
      governmentChangedAt: 0, skills: {}, skillPoints: 0,
      statistics: { warsWon: 0, warsLost: 0, treatiesSigned: 0, territoryGained: 0, totalDamageDealt: 0, membersRecruited: 2, projectsCompleted: 0 },
      treaties: [], log: [],
    };
  });
  const rec = readDomain('alliances')[allianceId];
  assert.ok(rec, 'alliance record written');
  assert.equal(rec.government, govKey, 'government template key preserved verbatim');
  assert.equal(rec.members[nationId], roleId, 'members map preserved');

  world.transact(() => {
    delete world.state.alliances[allianceId];
  });
  assert.equal(readDomain('alliances')[allianceId], undefined, 'alliance record deleted on disband');
});

test('chat send -> messages record; article delete -> forum record gone', () => {
  const r = world.rules.get(nationId);
  world.transact(() => {
    world.chatMgr.sendMessage(r, { channel: 'world', body: 'bridge hello' });
  });
  const msgs = Object.values(readDomain('messages'));
  assert.ok(msgs.some((m) => m.body === 'bridge hello' && m.author === nationId), 'message record');

  let articleId;
  world.transact(() => {
    articleId = world.chatMgr.createArticle(r, {
      title: 'Bridge News', body: 'bridge article body text', category: 'news',
    });
  });
  assert.ok(readDomain('forum')[articleId], 'article record written');

  world.transact(() => {
    world.chatMgr.deleteArticle(r, { id: articleId });
  });
  assert.equal(readDomain('forum')[articleId], undefined, 'article record deleted (no resurrection)');
});

test('citizens saved with nationId', () => {
  const r = world.rules.get(nationId);
  world.transact(() => {
    world.nationMgr.saveCitizens(r, {
      citizens: [{ id: 'cit-bridge-1', name: 'Ada Bridge', firstName: 'Ada', lastName: 'Bridge', age: 33 }],
    });
  });
  const rec = Object.values(readDomain('citizens')).find((c) => c.id === 'cit-bridge-1');
  assert.ok(rec, 'citizen record');
  assert.equal(rec.nationId, nationId);
});

test('trade accept -> completed terminal record kept in trades.json, gone from working set', () => {
  const maker = world.rules.get(otherId);
  const acceptor = world.rules.get(nationId);
  for (const r of [maker, acceptor]) {
    r.nation.motionModifiers ||= { embargo: [], tariff: 0 };
    r.nation.motionModifiers.embargo ||= [];
  }
  const oid = randomUUID();
  world.transact(() => {
    world.state.offers[oid] = {
      id: oid, owner: otherId, side: 'sell', resource: 'food',
      amount: 10, price: 100, status: 'open', createdAt: Date.now(),
    };
  });
  world.transact(() => {
    world.tradeMgr.trade(acceptor, 'acceptOffer', { id: oid });
  });
  const rec = readDomain('trades')[oid];
  assert.ok(rec, 'terminal trade record retained');
  assert.equal(rec.status, 'completed');
  assert.equal(rec.kind, 'offer');
  assert.equal(world.state.offers[oid], undefined, 'removed from working set');

  // Restart: terminal record must NOT re-enter the working set.
  getDatabaseManager(dbDir).reloadAllFromDisk();
  const w3 = new World({ file: metaFile, dbDir });
  assert.equal(w3.state.offers[oid], undefined, 'terminal offer not hydrated');
});

test('flush validation failure rolls back and writes nothing', () => {
  const beforeTreaties = fs.readFileSync(path.join(dbDir, 'treaties.json'), 'utf8');
  const badId = randomUUID();
  assert.throws(() => {
    world.transact(() => {
      world.state.treaties[badId] = {
        id: badId, from: nationId, to: 'not-a-uuid', type: 'peace',
        status: 'pending', createdAt: Date.now(), expiresAt: Date.now() + 1000,
      };
    });
  }, /UUID assertion failed/);
  assert.equal(world.state.treaties[badId], undefined, 'rolled back in memory');
  assert.equal(fs.readFileSync(path.join(dbDir, 'treaties.json'), 'utf8'), beforeTreaties, 'file untouched');
});

test('flush logs never contain secrets', () => {
  const lines = [];
  const origLog = console.log;
  console.log = (...args) => { lines.push(args.join(' ')); };
  try {
    world.command(nationId, 'settings', { group: 'ui', key: 'musicVolume', value: 43 }, 'bridge-settings-2');
  } finally {
    console.log = origLog;
  }
  const joined = lines.join('\n');
  assert.ok(!joined.includes('salt:hash-secret'), 'passwordHash never logged');
  assert.ok(!joined.includes('passwordHash'), 'secret field names never logged');
});

test('meta is slim and revision tracks commits', () => {
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  assert.deepEqual(Object.keys(meta).sort(), [
    'day', 'lastProcessed', 'migrations', 'revision', 'startedAt', 'version', 'worldName',
  ]);
  assert.ok(meta.revision >= 10, `revision advanced (${meta.revision})`);
});

test('presence contract: meta without DBs throws; DBs without meta throws', () => {
  const dirA = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-presence-a-'));
  const metaA = path.join(dirA, 'world.json');
  fs.writeFileSync(metaA, JSON.stringify({
    version: 1, startedAt: Date.now(), day: 0, revision: 1, lastProcessed: Date.now(),
    worldName: 'Epochus', migrations: {},
  }));
  assert.throws(() => new World({ file: metaA, dbDir: path.join(dirA, 'db') }), /split-brain guard/);

  const dirB = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-presence-b-'));
  const metaB = path.join(dirB, 'world.json');
  const mgrB = getDatabaseManager(path.join(dirB, 'db'));
  const pseudoId = randomUUID();
  mgrB.get('nations').bulkApply({
    upserts: new Map([[pseudoId, { id: pseudoId, playerId: pseudoId, name: 'PseudoLand', leader: 'Pseudo' }]]),
  });
  assert.throws(() => new World({ file: metaB, dbDir: path.join(dirB, 'db') }), /split-brain guard/);
  fs.rmSync(dirA, { recursive: true, force: true });
  fs.rmSync(dirB, { recursive: true, force: true });
});

test('sports + wrestling extract/hydrate round-trip at bridge level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-sports-'));
  const mgr = getDatabaseManager(path.join(dir, 'db'));
  const pid = 'player-1';
  const fakeWorld = {
    clock: () => 1700000000000,
    _terminalWrites: [],
    snapshot: () => ({
      accounts: {}, nations: {}, citizens: {}, sessions: {}, treaties: {}, wars: {},
      alliances: {}, messages: [], articles: {}, motions: {}, election: undefined,
      electionVotes: {}, offers: {}, aid: {}, tradeAidSlots: {}, receipts: {},
      worldBank: {}, lottery: {}, casino: {}, territories: {}, mapLoot: {},
      goalSystemsState: {}, tutorialState: {}, relics: { activeRelics: [] },
      globalWorld: {}, globalResources: {}, bugReports: [], debugErrors: [],
      moderationHistory: [],
      sports: {
        sports: {
          randomState: 7,
          data: {
            teams: {
              [nationId]: {
                basketball: {
                  id: 'team-1', nationId, sport: 'basketball', name: 'Bridges',
                  players: [[pid, { id: pid, sport: 'basketball', name: 'Pro' }]],
                  roster: [], subs: [], injuries: [],
                },
              },
            },
            players: [[pid, { id: pid, sport: 'basketball', name: 'Pro' }]],
            leagues: [], tournaments: [], matches: [], bets: [],
            seasonCycle: { season: 1 }, nationSportStats: [], draftBoards: [], aiTeams: null,
          },
        },
        wrestling: {
          promotions: { [nationId]: { name: 'Bridge Wrestling', id: 'promo-generated-1' } },
          wrestlers: { w1: { id: 'w1', name: 'Wrestler One' } },
          massPpvCycleDay: 3, massPpvRegistrations: [],
        },
      },
    }),
  };
  bridge.flush(fakeWorld, mgr, 1);
  const basketball = JSON.parse(fs.readFileSync(path.join(dir, 'db', 'sports-basketball.json'), 'utf8')).data;
  assert.equal(basketball['team-1'].kind, 'team');
  assert.deepEqual(basketball['team-1'].players, [pid], 'team stores player ids, not copies');
  assert.equal(basketball[pid].kind, 'player');
  const wrestling = JSON.parse(fs.readFileSync(path.join(dir, 'db', 'wrestling.json'), 'utf8')).data;
  assert.equal(wrestling[nationId].kind, 'promotion');
  assert.equal(wrestling[nationId].id, nationId, 'promotion record keyed by nationId');
  assert.equal(wrestling[nationId].promoId, 'promo-generated-1', 'live promotion id preserved losslessly');
  assert.equal(wrestling.w1.kind, 'wrestler');

  const hydrated = bridge.hydrate(mgr, {
    startedAt: 1, day: 0, revision: 1, lastProcessed: 1, worldName: 'Epochus', migrations: {},
  });
  const team = hydrated.sports.data.teams[nationId].basketball;
  assert.equal(team.name, 'Bridges');
  assert.equal(team.players[0][1].name, 'Pro', 'team player entries rebuilt from player records');
  assert.equal(hydrated.wrestling.promotions[nationId].name, 'Bridge Wrestling');
  assert.equal(hydrated.wrestling.promotions[nationId].id, 'promo-generated-1', 'promotion id restored on hydrate');
  assert.equal(hydrated.wrestling.promotions[nationId].promoId, undefined, 'promoId consumed on hydrate');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('AccountDatabase.createUser mints UUID ids', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-acct-'));
  const db = new AccountDatabase({ dir });
  const id = await db.createUser({
    username: 'oauthbridge', passwordHash: 'x:y', authProvider: 'local',
  });
  assert.match(id, UUID_RE);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('flush with missing sports/wrestling snapshot sections does not wipe those domains', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-guard-'));
  const mgr = getDatabaseManager(path.join(dir, 'db'));
  const baseSnap = () => ({
    accounts: {}, nations: {}, citizens: {}, sessions: {}, treaties: {}, wars: {},
    alliances: {}, messages: [], articles: {}, motions: {}, election: undefined,
    electionVotes: {}, offers: {}, aid: {}, tradeAidSlots: {}, receipts: {},
    worldBank: {}, lottery: {}, casino: {}, territories: {}, mapLoot: {},
    goalSystemsState: {}, tutorialState: {}, relics: { activeRelics: [] },
    globalWorld: {}, globalResources: {}, bugReports: [], debugErrors: [],
    moderationHistory: [], sports: undefined,
  });
  const withSports = () => ({
    ...baseSnap(),
    sports: {
      sports: {
        randomState: 7,
        data: {
          teams: { [nationId]: { basketball: { id: 'team-guard', nationId, sport: 'basketball', name: 'Guardians', players: [] } } },
          players: [], leagues: [], tournaments: [], matches: [], bets: [],
          seasonCycle: {}, nationSportStats: [], draftBoards: [], aiTeams: null,
        },
      },
      wrestling: {
        promotions: { [nationId]: { name: 'Guard Wrestling' } },
        wrestlers: {}, massPpvCycleDay: null, massPpvRegistrations: [],
      },
    },
  });
  const mkWorld = (snap) => ({ clock: () => 1700000000000, _terminalWrites: [], snapshot: () => snap });
  bridge.flush(mkWorld(withSports()), mgr, 1);
  assert.ok(mgr.get('sports-basketball').data.get('team-guard'), 'team record written');
  assert.ok(mgr.get('wrestling').data.get(nationId), 'promotion record written');

  // Snapshot missing the sports/wrestling sections entirely: mirror-delete
  // must NOT interpret absence as "everything deleted".
  bridge.flush(mkWorld(baseSnap()), mgr, 2);
  assert.ok(mgr.get('sports-basketball').data.get('team-guard'), 'team survives section-less flush');
  assert.ok(mgr.get('wrestling').data.get(nationId), 'promotion survives section-less flush');

  // Sections present but empty: mirror-delete still applies.
  const emptySports = withSports();
  emptySports.sports.sports.data.teams = {};
  emptySports.sports.wrestling.promotions = {};
  bridge.flush(mkWorld(emptySports), mgr, 3);
  assert.equal(mgr.get('sports-basketball').data.get('team-guard'), undefined, 'team mirror-deleted when section present-but-empty');
  assert.equal(mgr.get('wrestling').data.get(nationId), undefined, 'promotion mirror-deleted when section present-but-empty');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('deleted nation record -> boot throws naming the id', () => {
  const nationsPath = path.join(dbDir, 'nations.json');
  const parsed = JSON.parse(fs.readFileSync(nationsPath, 'utf8'));
  delete parsed.data[nationId];
  fs.writeFileSync(nationsPath, JSON.stringify(parsed, null, 2));
  getDatabaseManager(dbDir).reloadAllFromDisk();
  assert.throws(() => new World({ file: metaFile, dbDir }), new RegExp(nationId));
});
