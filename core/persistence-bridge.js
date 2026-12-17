/**
 * Persistence bridge: mirrors the in-memory world working set
 * (world.snapshot() shape) to per-domain JSON databases and back.
 *
 * Policies:
 *  - MIRROR: upsert changed records, delete records removed from the
 *    working set.
 *  - LOG (trades offers/aid): upsert-only; terminal records are written
 *    explicitly via queueTerminalWrite() and kept forever. Hydrate loads
 *    only non-terminal offers/aid into the working set.
 *  - Kind-scoped ownership in mixed files: market receipts (kind=receipt)
 *    and analytics bug/debug/moderation records are mirror-deleted; other
 *    kinds in those files are never touched by the bridge.
 *
 * Every stored record carries `_rev` (the committing transact revision).
 * Diff comparison ignores `_rev`.
 */

const { deepEqual } = require('./databases/base-database');
const { logger } = require('./persistence-logger');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SPORTS = ['basketball', 'hockey', 'soccer', 'football'];
const TERMINAL_TRADE_STATUSES = new Set(['completed', 'returned', 'cancelled', 'expired', 'rejected']);

function isUUID(value) {
    return typeof value === 'string' && UUID_RE.test(value);
}

function assertUUID(domain, id, field, value) {
    if (value !== undefined && value !== null && !isUUID(value)) {
        throw new Error(`[persistence] UUID assertion failed domain=${domain} id=${id} field=${field} value=${value}`);
    }
}

function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function stripRev(record) {
    if (!record || typeof record !== 'object') return record;
    // Deep clone: hydrate feeds these objects into live engines/state.
    // A shallow copy aliases nested objects with the DB record, so a live
    // nested mutation (e.g. promotion.ticketPrice.weekly) ALSO mutates the
    // stored record — the flush diff then sees "no change" and the edit
    // never reaches disk (reverts on restart).
    const copy = clone(record);
    delete copy._rev;
    return copy;
}

function toAwardList(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value[Symbol.iterator] === 'function') return [...value];
    if (typeof value === 'object') return Object.values(value);
    return [value];
}

function buildAwards(playerSnap, nationSnap) {
    const awards = [];
    const seen = new Set();
    const push = (scope, entry) => {
        const awardId = typeof entry === 'string' ? entry : entry && entry.id;
        if (!awardId) return;
        const key = `${scope}:${awardId}`;
        if (seen.has(key)) return;
        seen.add(key);
        awards.push({
            scope,
            awardId,
            category: (entry && typeof entry === 'object' && entry.category) || 'achievement',
            unlockedAt: (entry && typeof entry === 'object' && (entry.unlockedAt || entry.at)) || null
        });
    };
    for (const a of toAwardList(playerSnap && playerSnap.achievements)) push('player', a);
    for (const t of toAwardList(playerSnap && playerSnap.titles)) push('player', t);
    for (const a of toAwardList(nationSnap && nationSnap.achievements)) push('nation', a);
    return awards;
}

// ─── Extract: world.snapshot() shape → { domain: Map<id, record> } ───────

function extract(world, dbManager) {
    const S = world.snapshot();
    const now = world.clock ? world.clock() : Date.now();
    const out = {};
    const put = (domain, id, record) => {
        if (!out[domain]) out[domain] = new Map();
        out[domain].set(String(id), record);
    };

    // accounts (upsert-only mirror; OAuth accounts may exist DB-only)
    for (const [id, acct] of Object.entries(S.accounts || {})) {
        assertUUID('accounts', id, 'id', id);
        put('accounts', id, { ...clone(acct), id });
    }

    // players + nations from rules snapshot
    for (const [id, snap] of Object.entries(S.nations || {})) {
        assertUUID('players', id, 'id', id);
        assertUUID('nations', id, 'playerId', id);
        const playerRec = {
            ...clone(snap.player || {}),
            id,
            playerId: id,
            nationId: id,
            awards: buildAwards(snap.player, snap.nation)
        };
        put('players', id, playerRec);
        const nationRec = {
            ...clone(snap.nation || {}),
            id,
            playerId: id,
            casino: snap.casino !== undefined ? clone(snap.casino) : null,
            randomState: snap.randomState
        };
        put('nations', id, nationRec);
    }

    // citizens (per-nation client arrays)
    for (const [nationId, arr] of Object.entries(S.citizens || {})) {
        assertUUID('citizens', nationId, 'nationId', nationId);
        (arr || []).forEach((citizen, i) => {
            const cid = citizen.id || `${nationId}#${i}`;
            const name = citizen.name
                || [citizen.firstName, citizen.lastName].filter(Boolean).join(' ')
                || 'Unnamed Citizen';
            put('citizens', cid, { ...clone(citizen), id: cid, nationId, name });
        });
    }

    // sessions (key = sha256(token); prune expired, carry createdAt)
    const sessionsDb = dbManager && dbManager.get('sessions');
    for (const [key, sess] of Object.entries(S.sessions || {})) {
        if (!sess || !(sess.expires > now)) continue;
        assertUUID('sessions', key, 'accountId', sess.id);
        const prior = sessionsDb ? sessionsDb.data.get(key) : null;
        put('sessions', key, {
            id: key,
            tokenHash: key,
            accountId: sess.id,
            expires: sess.expires,
            createdAt: (prior && prior.createdAt) || sess.createdAt || now
        });
    }

    // treaties / wars / alliances (verbatim)
    for (const [id, t] of Object.entries(S.treaties || {})) {
        assertUUID('treaties', id, 'from', t.from);
        assertUUID('treaties', id, 'to', t.to);
        put('treaties', id, { ...clone(t), id });
    }
    for (const [id, w] of Object.entries(S.wars || {})) {
        assertUUID('wars', id, 'attacker', w.attacker);
        assertUUID('wars', id, 'defender', w.defender);
        const rec = { ...clone(w), id };
        // participantStats is a live Map (war ensure()); JSON clone would
        // destroy it to {}. Persist as a plain object; restore re-Maps it.
        if (w.participantStats instanceof Map) {
            rec.participantStats = Object.fromEntries(w.participantStats);
        }
        put('wars', id, rec);
    }
    for (const [id, a] of Object.entries(S.alliances || {})) {
        put('alliances', id, { ...clone(a), id });
    }

    // messages (array working set)
    for (const m of S.messages || []) {
        if (!m || !m.id) continue;
        const rec = { ...clone(m), id: m.id };
        if (rec.createdAt === undefined && rec.at !== undefined) rec.createdAt = rec.at;
        put('messages', m.id, rec);
    }

    // forum articles
    for (const [id, a] of Object.entries(S.articles || {})) {
        put('forum', id, { ...clone(a), id, kind: 'article', type: 'article', authorId: a.author });
    }

    // motions
    for (const [id, m] of Object.entries(S.motions || {})) {
        put('motions', id, { ...clone(m), id });
    }

    // votes: election singleton + ballots
    if (S.election) {
        put('votes', 'election', {
            id: 'election',
            kind: 'election',
            opensAt: S.election.opensAt,
            endsAt: S.election.endsAt,
            status: S.election.status,
            representatives: clone(S.election.representatives || {})
        });
    }
    for (const [voterId, targets] of Object.entries(S.electionVotes || {})) {
        assertUUID('votes', voterId, 'nationId', voterId);
        put('votes', voterId, { id: voterId, kind: 'ballot', nationId: voterId, targets: [...(targets || [])] });
    }

    // trades: offers + aid (LOG) and trade-aid slots (MIRROR)
    for (const [id, o] of Object.entries(S.offers || {})) {
        assertUUID('trades', id, 'owner', o.owner);
        put('trades', id, { ...clone(o), id, kind: 'offer' });
    }
    for (const [id, a] of Object.entries(S.aid || {})) {
        assertUUID('trades', id, 'from', a.from);
        assertUUID('trades', id, 'to', a.to);
        put('trades', id, { ...clone(a), id, kind: 'aid' });
    }
    for (const [nationId, slots] of Object.entries(S.tradeAidSlots || {})) {
        assertUUID('trades', nationId, 'nationId', nationId);
        for (const [slotId, slot] of Object.entries(slots || {})) {
            const recId = `${nationId}:${slotId}`;
            put('trades', recId, { ...clone(slot), id: recId, kind: 'slot', nationId, slotId });
        }
    }

    // market receipts (kind-scoped mirror). Live receipts values are
    // timestamps (numbers) keyed `${nationId}:${requestId}`; preserve
    // non-object values losslessly under `value`.
    for (const [id, r] of Object.entries(S.receipts || {})) {
        let rec;
        if (r && typeof r === 'object') {
            rec = { ...clone(r), id, kind: 'receipt', type: 'receipt' };
        } else {
            rec = { id, kind: 'receipt', type: 'receipt', value: r };
        }
        if (rec.accountId === undefined) {
            const prefix = String(id).split(':')[0];
            if (prefix && prefix !== String(id)) rec.accountId = prefix;
            else if (rec.nationId !== undefined) rec.accountId = rec.nationId;
        }
        if (rec.ts === undefined) {
            const tsSource = typeof rec.value === 'number' ? rec.value : (rec.atMs || rec.at || rec.createdAt || now);
            rec.ts = new Date(tsSource).toISOString();
        }
        put('market', id, rec);
    }

    // worldbank singleton (+ lottery; globalResources lives in global)
    const bank = clone(S.worldBank || {});
    delete bank.globalResources;
    put('worldbank', 'world_bank', { ...bank, id: 'world_bank', lottery: clone(S.lottery || {}) });

    // casino singleton. nationCasinos MUST ride along: per-nation casino
    // state lives only in casinoSystem.getState(); the per-nation copy on
    // nations records (rules snapshot `casino`) is never read back into
    // casinoSystem on restore, so deleting it here lost it on restart.
    const casino = clone(S.casino || {});
    put('casino', 'casino_state', { ...casino, id: 'casino_state', kind: 'casino' });

    // sports: split encoded engine state per sport + meta singleton
    extractSports(S, put);

    // wrestling
    extractWrestling(S, put);

    // map: tiles + extent + loot
    for (const [key, tile] of Object.entries(S.territories || {})) {
        // Legacy tiles may be bare ownerId strings; spreading a string
        // would char-index it. Normalise to the live object shape.
        if (typeof tile === 'string') {
            put('map', key, { ownerId: tile, id: key, kind: 'tile' });
        } else {
            put('map', key, { ...clone(tile), id: key, kind: 'tile' });
        }
    }
    if (S.mapExtent) {
        put('map', 'extent', { ...clone(S.mapExtent), id: 'extent', kind: 'extent' });
    }
    const lootEntries = Array.isArray(S.mapLoot)
        ? S.mapLoot.map((l, i) => [l && l.id ? l.id : `loot_${i}`, l])
        : Object.entries(S.mapLoot || {});
    for (const [lid, loot] of lootEntries) {
        if (!loot) continue;
        put('map', lid, { ...clone(loot), id: lid, kind: 'loot' });
    }

    // goals + tutorial
    for (const [id, gs] of Object.entries(S.goalSystemsState || {})) {
        assertUUID('goals', id, 'id', id);
        put('goals', id, { ...clone(gs), id, kind: 'goals' });
    }
    for (const [nationId, st] of Object.entries(S.tutorialState || {})) {
        put('goals', `tutorial_${nationId}`, { ...clone(st), id: `tutorial_${nationId}`, kind: 'tutorial', nationId });
    }

    // relics: singleton schedule + one record per active relic
    const relics = clone(S.relics || {});
    const activeRelics = relics.activeRelics || [];
    delete relics.activeRelics;
    put('relics', 'relics_state', { ...relics, id: 'relics_state', kind: 'state' });
    for (const entry of activeRelics) {
        if (!entry) continue;
        // Live active relic entries carry no id ({relicId, holderNationId,
        // acquiredAtDay, expiresAt, ...}); synthesise a stable record id
        // instead of silently dropping the relic.
        const recId = entry.id || `${entry.holderNationId || 'unknown'}#${entry.relicId}#${entry.acquiredAtDay}#${entry.expiresAt}`;
        put('relics', recId, { ...clone(entry), id: recId, kind: 'relic' });
    }

    // global singleton (grantLog/multiAccountFlags ride along: admin-system
    // appends to them in the working set, and they must survive restart;
    // rankings + mapMigration likewise: rankings history was rebuilt from
    // scratch on every boot and the map migration marker was dropped)
    put('global', 'global_state', {
        ...clone(S.globalWorld || {}),
        id: 'global_state',
        kind: 'global',
        globalResources: clone(S.globalResources || {}),
        grantLog: clone(S.grantLog || []),
        multiAccountFlags: clone(S.multiAccountFlags || []),
        rankings: clone(S.rankings || { version: 1, nations: {} }),
        mapMigration: clone(S.mapMigration !== undefined ? S.mapMigration : null)
    });

    // analytics mirror kinds
    const putAnalytics = (items, kind) => {
        (items || []).forEach((item, i) => {
            const recId = (item && item.id) || `${kind}_${i}`;
            put('analytics', recId, { ...clone(item), id: recId, kind, type: kind });
        });
    };
    putAnalytics(S.bugReports, 'bug_report');
    putAnalytics(S.debugErrors, 'debug_error');
    putAnalytics(S.moderationHistory, 'moderation');

    return out;
}

function extractSports(S, put) {
    const sportsBlob = (S.sports && S.sports.sports) || S.sportsData || null;
    const data = sportsBlob && sportsBlob.data ? sportsBlob.data : null;
    const randomState = sportsBlob ? sportsBlob.randomState : undefined;
    if (!data) return;

    const sportOf = (entity) => (entity && SPORTS.includes(entity.sport) ? entity.sport : null);
    const domainFor = (sport) => (sport ? `sports-${sport}` : 'sports-meta');

    // teams: { nationId: { sport: teamSerial } }; players stored as id list
    const playerSport = new Map();
    for (const [pid, p] of data.players || []) {
        playerSport.set(pid, p && p.sport);
    }
    for (const [nationId, bySport] of Object.entries(data.teams || {})) {
        for (const [sport, team] of Object.entries(bySport || {})) {
            const teamRec = { ...clone(team), kind: 'team' };
            // team.players entries [key, playerObj] -> id list (players are
            // single-sourced as player records; hydrate rebuilds entries)
            teamRec.players = (team.players || []).map((e) => (Array.isArray(e) ? e[0] : e));
            put(domainFor(sportOf(team) || sport), team.id, teamRec);
        }
    }
    // players (global map, filtered by sport)
    for (const [pid, p] of data.players || []) {
        put(domainFor(sportOf(p)), pid, { ...clone(p), id: pid, kind: 'player' });
    }
    // leagues / tournaments / matches / bets
    const matchSport = new Map();
    for (const [mid, m] of data.matches || []) matchSport.set(mid, m && m.sport);
    for (const [id, e] of data.leagues || []) {
        put(domainFor(sportOf(e)), id, { ...clone(e), id, kind: 'league' });
    }
    for (const [id, e] of data.tournaments || []) {
        put(domainFor(sportOf(e)), id, { ...clone(e), id, kind: 'tournament' });
    }
    for (const [id, e] of data.matches || []) {
        put(domainFor(sportOf(e)), id, { ...clone(e), id, kind: 'match' });
    }
    for (const [id, e] of data.bets || []) {
        put(domainFor(matchSport.get(e && e.matchId) || sportOf(e)), id, { ...clone(e), id, kind: 'bet' });
    }
    // meta singleton
    put('sports-meta', 'sports_engine', {
        id: 'sports_engine',
        kind: 'meta',
        randomState,
        seasonCycle: clone(data.seasonCycle),
        nationSportStats: clone(data.nationSportStats || []),
        draftBoards: clone(data.draftBoards || []),
        aiTeams: clone(data.aiTeams !== undefined ? data.aiTeams : null)
    });
}

function extractWrestling(S, put) {
    // Prefer the live manager snapshot (S.sports.wrestling): snapshot()
    // also spreads state.wrestling, which is the stale boot-time hydrate
    // copy — preferring it silently dropped every post-restart wrestling
    // edit (live diverged from DB and restart reverted them).
    const w = (S.sports && S.sports.wrestling) || S.wrestling || null;
    if (!w) return;
    for (const [nationId, promo] of Object.entries(w.promotions || {})) {
        const rec = { ...clone(promo), id: nationId, kind: 'promotion' };
        // Records are keyed by nationId, but the live promotion carries its
        // own generated id (exposed via view()); preserve it losslessly.
        if (promo && promo.id && promo.id !== nationId) rec.promoId = promo.id;
        put('wrestling', nationId, rec);
    }
    for (const [wid, wrestler] of Object.entries(w.wrestlers || {})) {
        put('wrestling', wid, { ...clone(wrestler), id: wid, kind: 'wrestler' });
    }
    put('wrestling', 'wrestling_meta', {
        id: 'wrestling_meta',
        kind: 'meta',
        massPpvCycleDay: w.massPpvCycleDay !== undefined ? w.massPpvCycleDay : null,
        massPpvRegistrations: clone(w.massPpvRegistrations || [])
    });
}

// ─── Hydrate: DB records → restore() input shape ──────────────────────────

function recordsOf(dbManager, domain) {
    const db = dbManager && dbManager.get(domain);
    return db ? Array.from(db.data.values()) : [];
}

function hydrate(dbManager, meta) {
    const state = {
        version: 1,
        startedAt: meta.startedAt,
        day: meta.day,
        revision: meta.revision,
        lastProcessed: meta.lastProcessed,
        worldName: meta.worldName || 'Epochus',
        migrations: clone(meta.migrations || {}),
        accounts: {},
        nations: {},
        sessions: {},
        alliances: {},
        offers: {},
        aid: {},
        treaties: {},
        motions: {},
        articles: {},
        messages: [],
        wars: {},
        worldBank: {},
        lottery: { pool: 0, tickets: {}, nextTicketId: 1, drawings: [], currentDrawing: null, lastDrawing: null, seeded10M: false },
        election: undefined,
        electionVotes: {},
        receipts: {},
        bugReports: [],
        debugErrors: [],
        moderationHistory: [],
        citizens: {},
        grantLog: [],
        multiAccountFlags: [],
        territories: {},
        mapLoot: {},
        tradeAidSlots: {},
        tutorialState: {},
        relics: { activeRelics: [], lastSpawnAt: 0, lastSpawnedRelicId: null, nextSpawn1At: 0, nextSpawn2At: 0, cycleStartedAt: 0, spawn1Fired: false, spawn2Fired: false },
        globalWorld: {},
        globalResources: {},
        rankings: undefined,
        mapMigration: undefined,
        goalSystemsState: {},
        casino: undefined,
        sports: undefined,
        wrestling: undefined
    };

    for (const rec of recordsOf(dbManager, 'accounts')) {
        state.accounts[rec.id] = stripRev(rec);
    }

    const playersById = new Map(recordsOf(dbManager, 'players').map((r) => [r.id, r]));
    for (const rec of recordsOf(dbManager, 'nations')) {
        const nation = stripRev(rec);
        const { casino, randomState } = nation;
        delete nation.casino;
        delete nation.randomState;
        const playerRec = playersById.get(rec.id);
        let player = {};
        if (playerRec) {
            player = stripRev(playerRec);
            delete player.id;
            // Live Player.playerId is initialized to the nation/account id;
            // deleting it here nulled playerId on the live entity after
            // every restart. Restore it from the record key instead.
            player.playerId = rec.id;
            delete player.nationId;
            delete player.awards;
        }
        state.nations[rec.id] = { randomState, nation, player, casino };
    }

    for (const rec of recordsOf(dbManager, 'citizens')) {
        const citizen = stripRev(rec);
        const nationId = citizen.nationId;
        if (!nationId) continue;
        // nationId is bridge framing (the array key carries ownership);
        // live citizen objects have no nationId field.
        delete citizen.nationId;
        (state.citizens[nationId] ||= []).push(citizen);
    }

    for (const rec of recordsOf(dbManager, 'sessions')) {
        state.sessions[rec.id] = { id: rec.accountId, expires: rec.expires };
    }

    for (const rec of recordsOf(dbManager, 'treaties')) state.treaties[rec.id] = stripRev(rec);
    for (const rec of recordsOf(dbManager, 'wars')) state.wars[rec.id] = stripRev(rec);
    for (const rec of recordsOf(dbManager, 'alliances')) state.alliances[rec.id] = stripRev(rec);

    state.messages = recordsOf(dbManager, 'messages')
        .map(stripRev)
        .sort((a, b) => ((a.at ?? a.createdAt ?? 0) - (b.at ?? b.createdAt ?? 0)));

    for (const rec of recordsOf(dbManager, 'forum')) {
        const article = stripRev(rec);
        delete article.kind;
        delete article.type;
        delete article.authorId;
        state.articles[rec.id] = article;
    }

    for (const rec of recordsOf(dbManager, 'motions')) state.motions[rec.id] = stripRev(rec);

    for (const rec of recordsOf(dbManager, 'votes')) {
        const clean = stripRev(rec);
        if (clean.kind === 'election' || rec.id === 'election') {
            state.election = {
                opensAt: clean.opensAt,
                endsAt: clean.endsAt,
                status: clean.status,
                representatives: clean.representatives || {}
            };
        } else if (clean.kind === 'ballot') {
            state.electionVotes[clean.nationId || rec.id] = clean.targets || [];
        }
    }

    for (const rec of recordsOf(dbManager, 'trades')) {
        const clean = stripRev(rec);
        if (clean.kind === 'slot') {
            // Record framing overwrote the live slot's id with the composite
            // `${nationId}:${slotId}` key; restore the live id and strip
            // framing fields so the working-set slot matches the live shape.
            const slotId = clean.slotId;
            const ownerId = clean.nationId || clean.fromNationId;
            delete clean.kind;
            delete clean.nationId;
            delete clean.slotId;
            if (slotId !== undefined) clean.id = slotId;
            (state.tradeAidSlots[ownerId] ||= {})[slotId] = clean;
        } else if (clean.kind === 'offer') {
            // kind is bridge framing; live offers carry no kind field.
            delete clean.kind;
            if (!TERMINAL_TRADE_STATUSES.has(clean.status)) state.offers[rec.id] = clean;
        } else if (clean.kind === 'aid') {
            delete clean.kind;
            if (!TERMINAL_TRADE_STATUSES.has(clean.status)) state.aid[rec.id] = clean;
        }
    }

    for (const rec of recordsOf(dbManager, 'market')) {
        if (rec.kind !== 'receipt') continue;
        const receipt = stripRev(rec);
        delete receipt.kind;
        delete receipt.type;
        if ('value' in receipt) {
            // Live receipt values are bare timestamps (see extract).
            state.receipts[rec.id] = receipt.value;
        } else {
            state.receipts[rec.id] = receipt;
        }
    }

    for (const rec of recordsOf(dbManager, 'worldbank')) {
        const clean = stripRev(rec);
        const { lottery, ...bank } = clean;
        delete bank.id;
        state.worldBank = bank;
        if (lottery) state.lottery = lottery;
    }

    for (const rec of recordsOf(dbManager, 'casino')) {
        const clean = stripRev(rec);
        delete clean.id;
        delete clean.kind;
        state.casino = clean;
    }

    state.sports = hydrateSports(dbManager);
    state.wrestling = hydrateWrestling(dbManager);

    for (const rec of recordsOf(dbManager, 'map')) {
        const clean = stripRev(rec);
        if (clean.kind === 'extent' || rec.id === 'extent') {
            delete clean.id;
            delete clean.kind;
            state.mapExtent = clean;
        } else if (clean.kind === 'loot') {
            // Live loot entries key by lootId/composite map key and carry
            // no id field; id/kind here are bridge record framing.
            delete clean.kind;
            delete clean.id;
            state.mapLoot[rec.id] = clean;
        } else {
            // Live tiles are {ownerId, zone, claimedTurn, ...} keyed by
            // "x,y" in the working set — no id/kind fields of their own.
            delete clean.kind;
            delete clean.id;
            state.territories[rec.id] = clean;
        }
    }

    for (const rec of recordsOf(dbManager, 'goals')) {
        const clean = stripRev(rec);
        if (clean.kind === 'tutorial') {
            // Live tutorial state is {seen, claimed, taskProgress}: kind
            // and nationId are bridge framing and must not leak back.
            delete clean.id;
            delete clean.kind;
            const tutorialNationId = clean.nationId;
            delete clean.nationId;
            state.tutorialState[tutorialNationId] = clean;
        } else {
            // XPGoalsSystem.serialize() output has no id; the record id
            // (nationId key) is framing. kind likewise.
            delete clean.kind;
            delete clean.id;
            state.goalSystemsState[rec.id] = clean;
        }
    }

    for (const rec of recordsOf(dbManager, 'relics')) {
        const clean = stripRev(rec);
        if (clean.kind === 'relic') {
            // Live entries have no id/kind; both are bridge record framing.
            delete clean.kind;
            delete clean.id;
            state.relics.activeRelics.push(clean);
        } else {
            const { activeRelics, ...schedule } = clean;
            delete schedule.id;
            delete schedule.kind;
            state.relics = { ...schedule, activeRelics: state.relics.activeRelics };
        }
    }

    for (const rec of recordsOf(dbManager, 'global')) {
        const clean = stripRev(rec);
        state.globalResources = clean.globalResources || {};
        state.grantLog = clean.grantLog || [];
        state.multiAccountFlags = clean.multiAccountFlags || [];
        if (clean.rankings !== undefined) state.rankings = clean.rankings;
        if (clean.mapMigration !== undefined) state.mapMigration = clean.mapMigration;
        delete clean.globalResources;
        delete clean.grantLog;
        delete clean.multiAccountFlags;
        delete clean.rankings;
        delete clean.mapMigration;
        delete clean.id;
        delete clean.kind;
        state.globalWorld = clean;
    }

    for (const rec of recordsOf(dbManager, 'analytics')) {
        const clean = stripRev(rec);
        delete clean.kind;
        delete clean.type;
        if (rec.kind === 'bug_report' || rec.type === 'bug_report') state.bugReports.push(clean);
        else if (rec.kind === 'debug_error' || rec.type === 'debug_error') state.debugErrors.push(clean);
        else if (rec.kind === 'moderation' || rec.type === 'moderation') state.moderationHistory.push(clean);
    }

    return state;
}

function hydrateSports(dbManager) {
    const metaRec = dbManager && dbManager.get('sports-meta')
        ? dbManager.get('sports-meta').data.get('sports_engine')
        : null;
    if (!metaRec && !SPORTS.some((s) => recordsOf(dbManager, `sports-${s}`).length)) {
        return undefined;
    }
    const teams = {};
    const playersById = new Map();
    const leagues = [];
    const tournaments = [];
    const matches = [];
    const bets = [];
    const domains = [...SPORTS.map((s) => `sports-${s}`), 'sports-meta'];
    const collected = [];
    for (const domain of domains) {
        for (const rec of recordsOf(dbManager, domain)) {
            if (rec.kind === 'meta') continue;
            collected.push(rec);
        }
    }
    for (const rec of collected) {
        if (rec.kind === 'player') playersById.set(rec.id, rec);
    }
    for (const rec of collected) {
        const clean = stripRev(rec);
        if (clean.kind === 'team') {
            const team = { ...clean };
            delete team.kind;
            const ids = Array.isArray(team.players) ? team.players : [];
            team.players = ids
                .map((pid) => [pid, playersById.has(pid) ? stripRev(playersById.get(pid)) : null])
                .filter(([, p]) => p !== null)
                .map(([pid, p]) => {
                    const { kind, ...rest } = p;
                    return [pid, rest];
                });
            (teams[clean.nationId] ||= {})[clean.sport] = team;
        } else if (clean.kind === 'player') {
            const { kind, ...rest } = clean;
            playersById.set(clean.id, rest);
        } else if (clean.kind === 'league') {
            delete clean.kind;
            leagues.push([clean.id, clean]);
        } else if (clean.kind === 'tournament') {
            delete clean.kind;
            tournaments.push([clean.id, clean]);
        } else if (clean.kind === 'match') {
            delete clean.kind;
            matches.push([clean.id, clean]);
        } else if (clean.kind === 'bet') {
            delete clean.kind;
            bets.push([clean.id, clean]);
        }
    }
    const players = [...playersById.entries()].map(([pid, p]) => {
        const { kind, _rev, ...rest } = p;
        return [pid, rest];
    });
    const meta = metaRec ? stripRev(metaRec) : {};
    return {
        randomState: meta.randomState,
        data: {
            teams,
            players,
            leagues,
            tournaments,
            matches,
            bets,
            seasonCycle: meta.seasonCycle,
            nationSportStats: meta.nationSportStats || [],
            draftBoards: meta.draftBoards || [],
            aiTeams: meta.aiTeams !== undefined ? meta.aiTeams : null
        }
    };
}

function hydrateWrestling(dbManager) {
    const recs = recordsOf(dbManager, 'wrestling');
    if (!recs.length) return undefined;
    const promotions = {};
    const wrestlers = {};
    let meta = {};
    for (const rec of recs) {
        const clean = stripRev(rec);
        if (clean.kind === 'promotion') {
            // kind is bridge framing; live promotions carry no kind field
            // (it otherwise leaks into nation.wrestlingPromotion copies).
            delete clean.kind;
            if (clean.promoId) { clean.id = clean.promoId; delete clean.promoId; }
            promotions[rec.id] = clean;
        }
        else if (clean.kind === 'wrestler') { delete clean.kind; wrestlers[rec.id] = clean; }
        else if (clean.kind === 'meta') meta = clean;
    }
    return {
        promotions,
        wrestlers,
        massPpvCycleDay: meta.massPpvCycleDay !== undefined ? meta.massPpvCycleDay : null,
        massPpvRegistrations: meta.massPpvRegistrations || []
    };
}

// ─── Flush ────────────────────────────────────────────────────────────────

const NEVER_DELETE_DOMAINS = new Set(['accounts']);
const LOG_KINDS_BY_DOMAIN = {
    trades: new Set(['offer', 'aid'])
};

function ownedForDelete(domain, stored) {
    if (domain === 'market') return stored.kind === 'receipt';
    if (domain === 'analytics') return ['bug_report', 'debug_error', 'moderation'].includes(stored.kind || stored.type);
    if (domain === 'trades') return stored.kind === 'slot';
    return true;
}

function logKindsFor(domain) {
    return LOG_KINDS_BY_DOMAIN[domain] || new Set();
}

/**
 * Flush extracted working-set records to DBs. Validates every candidate
 * record (schema + UUID assertions already run in extract) BEFORE any
 * file is written; a failure throws with nothing written.
 *
 * When `dirtyFilter` is provided (dirtyDomains Set + dirtyRecords Map),
 * only dirty domains and dirty records within them are considered for
 * upsert/delete. Domains/records outside the dirty set are skipped
 * entirely, avoiding O(full state) writes on every transact.
 *
 * `flushFull(world, dbManager, revision)` flushes every domain/record
 * regardless of dirty state, used for periodic crash-recovery snapshots
 * and graceful shutdown.
 */
function flush(world, dbManager, revision, dirtyFilter) {
    const extracted = extract(world, dbManager);

    const dirtyDomains = dirtyFilter && dirtyFilter.dirtyDomains;
    const dirtyRecords = dirtyFilter && dirtyFilter.dirtyRecords;

    // Domains whose working set is empty are absent from `extracted`;
    // seed them as empty so mirror-delete still removes stale records
    // (e.g. last treaty cancelled). Kind-scoped ownership below protects
    // LOG/DB-only records (accounts, trade offers/aid, market non-receipts).
    // Exception: sports/wrestling extract early-return when the snapshot
    // section is missing entirely. Absence there means "snapshot did not
    // carry the section", not "everything was deleted" — mirror-deleting
    // would wipe the domains on any malformed/partial snapshot. The
    // sports-meta singleton is the presence signal for the whole family
    // (extractSports always writes it when a sports blob is present);
    // wrestling_meta likewise signals a present wrestling section.
    const presentDomains = new Set(Object.keys(extracted));
    for (const name of dbManager.getNames()) {
        if (!extracted[name]) extracted[name] = new Map();
    }

    // Phase 1: compute ops + validate all candidates.
    const plans = [];
    for (const [domain, records] of Object.entries(extracted)) {
        // Dirty filtering: skip domains not marked dirty (full snapshot
        // passes all domains as dirty via flushFull).
        if (dirtyDomains && !dirtyDomains.has(domain)) continue;

        const db = dbManager.get(domain);
        if (!db) throw new Error(`[persistence] unknown domain ${domain}`);
        const logKinds = logKindsFor(domain);
        const domainDirtyRecords = dirtyRecords ? dirtyRecords.get(domain) : null;
        const upserts = new Map();
        for (const [id, rec] of records) {
            // Dirty filtering: skip records not marked dirty within a dirty
            // domain. For singleton/global domains (no per-record id
            // tracking), the record id is the domain itself so it passes.
            if (domainDirtyRecords && !domainDirtyRecords.has(id)) continue;
            const candidate = { ...rec, _rev: revision };
            const stored = db.data.get(id);
            if (!stored || !deepEqual(stripRev(stored), stripRev(candidate))) {
                db.validateRecord(candidate.id !== undefined ? candidate : { ...candidate, id });
                upserts.set(id, candidate);
            }
        }
        const deletes = [];
        const missingSection =
            (domain === 'wrestling' && !presentDomains.has('wrestling')) ||
            ((domain === 'sports-meta' || domain.startsWith('sports-')) && !presentDomains.has('sports-meta'));
        if (!NEVER_DELETE_DOMAINS.has(domain) && !missingSection) {
            for (const [id, stored] of db.data) {
                if (records.has(id)) continue;
                if (logKinds.has(stored.kind)) continue;
                if (!ownedForDelete(domain, stored)) continue;
                deletes.push(id);
            }
        }
        plans.push({ domain, db, upserts, deletes });
    }

    // Phase 2: terminal LOG writes queued by managers during the transact.
    const terminalWrites = world._terminalWrites || [];
    const terminalByDomain = new Map();
    for (const { domain, record } of terminalWrites) {
        if (!terminalByDomain.has(domain)) terminalByDomain.set(domain, new Map());
        terminalByDomain.get(domain).set(String(record.id), { ...record, _rev: revision });
    }
    for (const [domain, upserts] of terminalByDomain) {
        // Terminal LOG writes always persist (they are append-only logs).
        const db = dbManager.get(domain);
        if (!db) throw new Error(`[persistence] unknown terminal domain ${domain}`);
        for (const rec of upserts.values()) db.validateRecord(rec);
        let plan = plans.find((p) => p.domain === domain);
        if (!plan) {
            plan = { domain, db, upserts: new Map(), deletes: [] };
            plans.push(plan);
        }
        for (const [id, rec] of upserts) plan.upserts.set(id, rec);
    }

    // Phase 3: write (one saveData per touched file via bulkApply).
    for (const plan of plans) {
        if (plan.upserts.size === 0 && plan.deletes.length === 0) continue;
        plan.db.bulkApply({ upserts: plan.upserts, deletes: plan.deletes });
        logger.flush(revision, plan.domain, plan.upserts.size, plan.deletes.length);
    }
    if (terminalWrites.length) world._terminalWrites = [];
}

/**
 * Full snapshot flush: writes every domain and record regardless of dirty
 * state. Used for periodic crash-recovery snapshots and graceful shutdown.
 */
function flushFull(world, dbManager, revision) {
    // Build a dirty filter that includes every domain known to the dbManager
    // and every record currently in the working set, so nothing is skipped.
    const allDomains = new Set(dbManager.getNames());
    const allRecords = new Map();
    for (const name of allDomains) allRecords.set(name, null); // null = all records
    return flush(world, dbManager, revision, {
        dirtyDomains: allDomains,
        dirtyRecords: allRecords,
    });
}

// ─── Verify (boot invariants) ─────────────────────────────────────────────

function verify(dbManager) {
    const nationIds = new Set(recordsOf(dbManager, 'nations').map((r) => r.id));
    const playerIds = new Set(recordsOf(dbManager, 'players').map((r) => r.id));
    const missingPlayers = [...nationIds].filter((id) => !playerIds.has(id));
    const missingNations = [...playerIds].filter((id) => !nationIds.has(id));
    if (missingPlayers.length || missingNations.length) {
        throw new Error(
            `[persistence] nations/players id mismatch: ` +
            `nations without players=[${missingPlayers.join(',')}] ` +
            `players without nations=[${missingNations.join(',')}]`
        );
    }
    const accountIds = new Set(recordsOf(dbManager, 'accounts').map((r) => r.id));
    const warnings = [];
    const orphanScan = (domain, fkField) => {
        for (const rec of recordsOf(dbManager, domain)) {
            const fk = rec[fkField];
            if (fk && nationIds.size && !nationIds.has(fk)) {
                warnings.push(`domain=${domain} id=${rec.id} ${fkField}=${fk} not a known nation`);
            }
        }
    };
    orphanScan('citizens', 'nationId');
    orphanScan('treaties', 'from');
    orphanScan('treaties', 'to');
    orphanScan('wars', 'attacker');
    orphanScan('wars', 'defender');
    orphanScan('goals', 'nationId');
    for (const rec of recordsOf(dbManager, 'sessions')) {
        if (rec.accountId && accountIds.size && !accountIds.has(rec.accountId)) {
            warnings.push(`domain=sessions id=${rec.id} accountId=${rec.accountId} not a known account`);
        }
    }
    for (const w of warnings) logger.error(`orphan FK warning ${w}`);
    logger.verify('OK');
    return { warnings };
}

function dbIsNonEmpty(dbManager) {
    if (!dbManager) return false;
    const core = [
        'accounts', 'players', 'nations', 'global', 'worldbank', 'casino',
        'relics', 'goals', 'map', 'votes', 'trades', 'sports-meta', 'wrestling',
        'sessions', 'treaties', 'wars', 'alliances', 'messages', 'forum',
        'motions', 'citizens', 'sports-basketball', 'sports-hockey',
        'sports-soccer', 'sports-football'
    ];
    return core.some((name) => {
        const db = dbManager.get(name);
        return db && db.data.size > 0;
    });
}

function loadReport(dbManager) {
    const report = {};
    for (const name of dbManager.getNames()) {
        const db = dbManager.get(name);
        const count = db ? db.data.size : 0;
        report[name] = count;
        logger.load(name, count);
    }
    return report;
}

module.exports = {
    extract,
    hydrate,
    flush,
    flushFull,
    verify,
    dbIsNonEmpty,
    loadReport,
    isUUID,
    TERMINAL_TRADE_STATUSES
};
