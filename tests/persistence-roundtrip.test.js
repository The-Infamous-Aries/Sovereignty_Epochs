'use strict';
/**
 * Regression tests for persistence-roundtrip bugs found by probing every
 * bridged domain live -> DB -> restart -> live:
 *  - casino singleton dropped nationCasinos (per-nation casino reset)
 *  - grantLog/multiAccountFlags never bridged (reset on restart)
 *  - trade-aid slot.id corrupted to composite key on hydrate
 *  - wrestling edits after restart dropped (stale state.wrestling preferred
 *    over live snapshot) AND nested mutations invisible to the flush diff
 *    (hydrate shallow-copy aliasing DB records)
 *  - sports engine wiped on transact rollback (snapshot nesting asymmetry
 *    in SportsWrestlingManager.restore) and teamCreate always throwing
 *    (bare `world` reference in Sports.action)
 *  - chat/article reactions by non-authors rolling back (statistics accessed
 *    on rules object instead of rules.nation)
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const { World } = require('../server/world/world.js');
const { getDatabaseManager } = require('../core/database-manager.js');

const DAY = 24 * 3600000;
let tmpRoot, metaFile, dbDir, world, A, B;

const readDomain = (n) => JSON.parse(fs.readFileSync(path.join(dbDir, `${n}.json`), 'utf8')).data;
function nationData(name) {
  return {
    name, government: 'liberalDemocracy', religion: 'monotheism', factionKey: 'blue',
    primaryResource: 'food', currency: 'epoch', nationalPet: 'none',
    nationalFood: null, nationalWater: null,
  };
}
function restart(clearCasino = false) {
  getDatabaseManager(dbDir).reloadAllFromDisk();
  if (clearCasino) { try { world.casinoSystem.nationCasinos.clear(); } catch {} }
  return new World({ file: metaFile, dbDir });
}

before(() => {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-roundtrip-'));
  metaFile = path.join(tmpRoot, 'world.json');
  dbDir = path.join(tmpRoot, 'db');
  world = new World({ file: metaFile, dbDir });
  A = world.register('RoundOne', 'salt:hashA', nationData('RoundLandOne'));
  B = world.register('RoundTwo', 'salt:hashB', nationData('RoundLandTwo'));
  world.transact(() => {
    const a = world.rules.get(A), b = world.rules.get(B);
    a.nation.money = 900_000_000; b.nation.money = 900_000_000;
    a.nation.wonders.basketballStadium = 1;
    a.nation.wonders.wrestlingArena = 1;
  });
});

after(() => {
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
});

test('casino per-nation state survives restart (fresh-process sim)', () => {
  world.transact(() => {
    const c = world.rules.get(A).casino;
    c.games.wheel.spins = 7;
    c.freeUnits.soldiers = 12345;
    c.kenoTickets = [{ id: 'keno-rt-1', numbers: [1, 2, 3] }];
  });
  assert.ok(readDomain('casino').casino_state.nationCasinos, 'singleton carries nationCasinos');
  const w2 = restart(true);
  const c = w2.rules.get(A).casino;
  assert.equal(c.games.wheel.spins, 7);
  assert.equal(c.freeUnits.soldiers, 12345);
  assert.equal(c.kenoTickets[0].id, 'keno-rt-1');
  world = w2;
});

test('grantLog and multiAccountFlags survive restart', () => {
  world.transact(() => {
    world.state.grantLog.push({ id: 'grant-rt-1', timestamp: Date.now(), adminId: 'admin-1', targetId: A, grantType: 'elite', amount: 5 });
    world.state.multiAccountFlags.push({ id: 'flag-rt-1', accountIds: [A, B], reason: 'test' });
  });
  const w2 = restart();
  assert.ok(w2.state.grantLog.some(g => g.id === 'grant-rt-1'), 'grantLog entry');
  assert.ok(w2.state.multiAccountFlags.some(f => f.id === 'flag-rt-1'), 'multiAccountFlags entry');
  world = w2;
});

test('chat + article reactions by non-author persist (no rollback)', () => {
  let messageId, articleId;
  world.transact(() => { world.chatMgr.sendMessage(world.rules.get(A), { channel: 'world', body: 'roundtrip message' }); });
  messageId = world.state.messages.find(m => m.body === 'roundtrip message').id;
  world.transact(() => {
    world.chatMgr.addChatReaction(world.rules.get(B), { messageId, reaction: { emoji: '👍' } });
  });
  assert.equal(readDomain('messages')[messageId].reactions[B].emoji, '👍', 'chat reaction in DB');
  world.transact(() => {
    articleId = world.chatMgr.createArticle(world.rules.get(A), { title: 'Roundtrip News', body: 'roundtrip article body text', category: 'news' });
  });
  world.transact(() => {
    world.chatMgr.addComment(world.rules.get(B), { id: articleId, body: 'roundtrip comment' });
    world.chatMgr.addReaction(world.rules.get(B), { id: articleId, reaction: { sentiment: { rating: 1, type: 'like' } } });
  });
  const rec = readDomain('forum')[articleId];
  assert.equal(rec.comments.length, 1, 'comment persisted');
  assert.equal(rec.reactions[B].sentiment.type, 'like', 'article reaction persisted');
});

test('sports teamCreate works and survives rollback + restart', () => {
  world.transact(() => {
    world.sportsWrestlingMgr.teamAction(world.rules.get(A), 'teamCreate', { sport: 'basketball', name: 'Roundtrip Team' });
  });
  const teamId = world.sports.engine.getTeam(A, 'basketball').id;
  assert.ok(readDomain('sports-basketball')[teamId], 'team in DB');
  // A failing transact must roll back without wiping the sports engine.
  assert.throws(() => world.transact(() => { throw new Error('boom'); }));
  assert.ok(world.sports.engine.getTeam(A, 'basketball'), 'team still live after rollback');
  world.transact(() => { world.rules.get(B).nation.money += 1; });
  assert.ok(readDomain('sports-basketball')[teamId], 'team still in DB after post-rollback flush');
  const w2 = restart();
  assert.ok(w2.sports.engine.getTeam(A, 'basketball'), 'team restored after restart');
  world = w2;
});

test('wrestling: post-restart edits reach DB and survive another restart', () => {
  world.transact(() => {
    world.sportsWrestlingMgr.wrestlingAction(world.rules.get(A), 'wrestlingCreatePromotion', { name: 'Roundtrip Wrestling', airingDay: 'monday' });
  });
  world.transact(() => {
    const w = world.wrestling;
    const promo = w.promotions.get(A);
    for (let i = 0; i < 2; i++) {
      const wr = w.wrestlerSystem.generateWrestler({ isDrafted: true });
      w.wrestlers.set(wr.id, wr);
      promo.roster[wr.id] = true;
    }
  });
  assert.equal(readDomain('wrestling')[A].kind, 'promotion');
  const w2 = restart();
  world = w2;
  const promo = w2.wrestling.promotions.get(A);
  assert.ok(promo, 'promotion restored');
  assert.ok(Object.keys(promo.roster).length >= 2, 'roster restored');
  assert.ok(w2.rules.get(A).nation.wrestlingPromotion === promo, 'dual-store synced');
  // Nested-object edit after restart: must reach disk (aliasing regression).
  w2.transact(() => {
    w2.sportsWrestlingMgr.wrestlingAction(w2.rules.get(A), 'wrestlingSetTicketPrice', { showType: 'weekly', price: 33 });
  });
  assert.equal(readDomain('wrestling')[A].ticketPrice.weekly, 33, 'ticket price written to DB file');
  const w3 = restart();
  assert.equal(w3.wrestling.promotions.get(A).ticketPrice.weekly, 33, 'ticket price survives second restart');
  world = w3;
});

test('playerId, rankings and mapMigration survive restart', () => {
  assert.equal(world.rules.get(A).player.playerId, A, 'live playerId before restart');
  world.transact(() => {
    world.state.rankings ||= { version: 1, nations: {} };
    world.state.rankings.nations[A] = {
      ...(world.state.rankings.nations[A] || {}),
      since: 1234567,
      total: { ...(world.state.rankings.nations[A]?.total || {}), treasury: 42424242 },
    };
    world.state.rankings.nations[A] ||= { since: 1234567 };
    world.state.mapMigration = { version: 1, migratedAt: 999, report: [{ probe: true }] };
  });
  const w2 = restart();
  assert.equal(w2.rules.get(A).player.playerId, A, 'player.playerId not nulled by restart');
  assert.equal(w2.rules.get(A).nation.playerId, A, 'nation.playerId preserved');
  assert.equal(w2.state.rankings.nations[A].since, 1234567, 'rankings entry preserved (not rebuilt)');
  assert.equal(w2.state.rankings.nations[A].total.treasury >= 42424242, true, 'rankings peak preserved');
  assert.deepEqual(w2.state.mapMigration, { version: 1, migratedAt: 999, report: [{ probe: true }] }, 'mapMigration marker preserved');
  world = w2;
});

test('bridge framing fields do not leak into live objects after restart', () => {
  const oid = randomUUID();
  world.transact(() => {
    world.state.offers[oid] = {
      id: oid, owner: A, side: 'sell', resource: 'food', amount: 3, price: 50,
      status: 'open', createdAt: Date.now(), customOfferField: 'keep-me',
    };
    world.state.tutorialState[A] = { seen: { intro: true }, claimed: {}, taskProgress: { sendMessage: 2 } };
  });
  const w2 = restart();
  const offer = w2.state.offers[oid];
  assert.ok(offer, 'offer restored');
  assert.equal(offer.kind, undefined, 'no framing kind on live offer');
  assert.equal(offer.customOfferField, 'keep-me', 'custom offer field preserved');
  const tut = w2.state.tutorialState[A];
  assert.ok(tut && tut.seen.intro === true, 'tutorial state restored');
  assert.equal(tut.kind, undefined, 'no framing kind on live tutorial state');
  assert.equal(tut.nationId, undefined, 'no framing nationId on live tutorial state');
  const promo = w2.wrestling.promotions.get(A);
  assert.ok(promo, 'wrestling promotion restored');
  assert.equal(promo.kind, undefined, 'no framing kind on live promotion');
  assert.equal(w2.rules.get(A).nation.wrestlingPromotion.kind, undefined, 'dual-store promotion copy kind-free');
  const tileKey = Object.keys(w2.state.territories)[0];
  assert.ok(tileKey, 'tiles present');
  assert.equal(w2.state.territories[tileKey].id, undefined, 'no framing id on live tile');
  assert.equal(w2.state.territories[tileKey].kind, undefined, 'no framing kind on live tile');
  world = w2;
});

test('trade-aid slot id uncorrupted by restart; decline works after restart', () => {
  world.transact(() => {
    world.tradeMgr.proposeAidAction(world.rules.get(A), { toNationId: B, sending: { money: 777 } });
  });
  const slotId = Object.keys(world.tradeAidSystem.slots[A]).find(k => world.tradeAidSystem.slots[A][k].status === 'pending');
  assert.ok(slotId, 'slot allocated');
  const w2 = restart();
  world = w2;
  const slot = (w2.tradeAidSystem.slots[A] || {})[slotId];
  assert.ok(slot, 'slot restored by key');
  assert.equal(slot.id, slotId, 'slot.id is the live slot id, not the composite DB key');
  assert.equal(slot.kind, undefined, 'no framing kind left on live slot');
  w2.transact(() => {
    w2.tradeMgr.respondToAidAction(w2.rules.get(B), { slotId, accept: false });
  });
  const rec = readDomain('trades')[`${A}:${slotId}`];
  assert.ok(rec && rec.status !== 'pending', 'decline persisted');
});
