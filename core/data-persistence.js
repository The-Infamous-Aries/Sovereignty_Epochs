/**
 * Data Persistence Layer for Empire Wars (legacy direct-write wrappers).
 *
 * The authoritative persistence path is the bridge
 * (core/persistence-bridge.js): world.transact() flushes the working set
 * to the per-domain DBs. These saveX/loadX wrappers remain only for
 * direct LOG writers and legacy callers (data-integration); mirror-domain
 * writes through them are NOT the source of truth.
 */

const { DatabaseManager_Instance: db, getDatabaseManager } = require('./database-manager');
const bridge = require('./persistence-bridge');

async function saveNation(nation) {
    const serialized = nation.serialize ? nation.serialize() : nation;
    const id = nation.id || serialized.id;
    if (!id) throw new Error('Nation has no id');
    const record = { id, playerId: nation.playerId || serialized.playerId, ...serialized };
    return await db.saveEntity('nations', record, 'id');
}

async function savePlayer(player) {
    const serialized = player.serialize ? player.serialize() : player;
    const id = player.playerId || serialized.playerId;
    if (!id) throw new Error('Player has no playerId');
    const record = { id, playerId: id, ...serialized };
    return await db.saveEntity('players', record, 'playerId');
}

async function saveAlliance(alliance) {
    return await db.saveEntity('alliances', alliance, 'id');
}

async function saveWar(war) {
    return await db.saveEntity('wars', war, 'id');
}

async function saveTreaty(treaty) {
    return await db.saveEntity('treaties', treaty, 'id');
}

async function saveGlobal(globalState) {
    const id = globalState.id || 'global_state';
    const record = { id, ...globalState };
    return await db.saveEntity('global', record, 'id');
}

async function saveTeam(team) {
    const serialized = team.serialize ? team.serialize() : team;
    const sport = serialized.sport;
    const domain = sport ? `sports-${sport}` : 'sports-meta';
    return await db.saveEntity(domain, serialized, 'id');
}

async function saveAccount(account) {
    return await db.saveEntity('accounts', account, 'id');
}

async function saveSession(session) {
    return await db.saveEntity('sessions', session, 'id');
}

async function saveMessage(message) {
    return await db.saveEntity('messages', message, 'id');
}

async function saveForumItem(item) {
    return await db.saveEntity('forum', item, 'id');
}

async function saveArticle(article) {
    const record = { ...article, kind: 'article', type: 'article', authorId: article.author };
    return await db.saveEntity('forum', record, 'id');
}

async function saveWorldBank(bank) {
    return await db.saveEntity('worldbank', bank, 'id');
}

async function saveAid(aid) {
    // Aid lives in the trades domain now (kind: 'aid').
    return await db.saveEntity('trades', { kind: 'aid', ...aid }, 'id');
}

async function saveAnalyticsEvent(event) {
    return await db.saveEntity('analytics', event, 'id');
}

async function saveAward() {
    // Awards are folded onto player records by the bridge; no awards domain.
    return null;
}

async function saveCitizen(citizen) {
    const serialized = citizen.serialize ? citizen.serialize() : citizen;
    const id = citizen.id || serialized.id;
    if (!id) throw new Error('Citizen has no id');
    const record = { id, nationId: citizen.nationId || serialized.nationId, ...serialized };
    return await db.saveEntity('citizens', record, 'id');
}

async function saveNationCitizens(nationId, citizens) {
    if (!Array.isArray(citizens)) throw new Error('citizens must be an array');
    const results = [];
    for (const c of citizens) {
        c.nationId = nationId;
        const saved = await saveCitizen(c).catch(err =>
            console.error(`Auto-save citizen ${c.id} failed:`, err.message)
        );
        results.push(saved);
    }
    return results;
}

async function loadCitizen(id, permissions = ['admin']) {
    return await db.loadEntity('citizens', id, permissions);
}

async function loadCitizensByNation(nationId, permissions = ['admin']) {
    const citizenDb = db.get('citizens');
    if (!citizenDb) return [];
    return await citizenDb.findByIndex('nationId', nationId, permissions);
}

async function loadNation(id, permissions = ['admin']) {
    return await db.loadEntity('nations', id, permissions);
}

async function loadPlayer(id, permissions = ['admin']) {
    return await db.loadEntity('players', id, permissions);
}

async function loadAlliance(id, permissions = ['admin']) {
    return await db.loadEntity('alliances', id, permissions);
}

async function loadWar(id, permissions = ['admin']) {
    return await db.loadEntity('wars', id, permissions);
}

async function loadTreaty(id, permissions = ['admin']) {
    return await db.loadEntity('treaties', id, permissions);
}

async function loadGlobal(id = 'global_state', permissions = ['admin']) {
    return await db.loadEntity('global', id, permissions);
}

async function loadTeam(id, permissions = ['admin']) {
    for (const sport of ['basketball', 'hockey', 'soccer', 'football']) {
        const record = await db.loadEntity(`sports-${sport}`, id, permissions);
        if (record) return record;
    }
    return await db.loadEntity('sports-meta', id, permissions);
}

async function loadWorldBank(id = 'world_bank', permissions = ['admin']) {
    return await db.loadEntity('worldbank', id, permissions);
}

async function loadMessage(id, permissions = ['admin']) {
    return await db.loadEntity('messages', id, permissions);
}

async function loadForumItem(id, permissions = ['admin']) {
    return await db.loadEntity('forum', id, permissions);
}

async function loadAccount(id, permissions = ['admin']) {
    return await db.loadEntity('accounts', id, permissions);
}

async function loadSession(id, permissions = ['admin']) {
    return await db.loadEntity('sessions', id, permissions);
}

async function loadAid(id, permissions = ['admin']) {
    return await db.loadEntity('trades', id, permissions);
}

async function loadAward() {
    return null;
}

async function loadAll() {
    return await db.loadAll();
}

async function saveAll() {
    return await db.saveAll();
}

function getStatus() {
    return db.getDatabasesStatus();
}

function subscribe(domain, callback) {
    return db.subscribe(domain, callback);
}

/**
 * Deprecated: auto-save event wiring was removed. The persistence bridge
 * owns all mirror-domain writes at transact commit. Kept as a no-op so
 * legacy callers (data-integration) do not crash.
 */
function wireAutoSave() {
    return false;
}

module.exports = {
    db,
    getDatabaseManager,
    bridge,
    saveNation, savePlayer, saveAlliance, saveWar, saveTreaty,
    saveGlobal, saveTeam, saveAccount, saveSession,
    saveMessage, saveForumItem, saveArticle, saveWorldBank, saveAid, saveAnalyticsEvent, saveAward,
    saveCitizen, saveNationCitizens,
    loadNation, loadPlayer, loadAlliance, loadWar, loadTreaty,
    loadGlobal, loadTeam, loadWorldBank, loadMessage, loadForumItem, loadAccount, loadSession,
    loadAid, loadAward,
    loadCitizen, loadCitizensByNation,
    loadAll, saveAll, getStatus, subscribe, wireAutoSave
};

if (typeof window !== 'undefined') {
    window.DataPersistence = module.exports;
}
