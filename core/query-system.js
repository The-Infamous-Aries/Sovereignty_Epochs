/**
 * Query System - Read-only query API for external clients (Discord bots, etc.)
 *
 * Parses GraphQL-like query syntax, executes against domain databases,
 * applies permission filtering at every nesting level, and logs all queries
 * to the audit system.
 *
 * Query syntax:
 *   { domain { field1 field2 nested { subField } } where: { field: { $gt: 10 } } limit: 25 offset: 0 }
 */

const path = require('path');

const { DatabaseManager_Instance } = require('./database-manager');
const DataPersistence = require('./data-persistence');

const db = DatabaseManager_Instance;

// ─── Permission Levels ──────────────────────────────────────────────────

const PERMISSIONS = {
    PUBLIC: 'public',
    GAME_DATA: 'game_data',
    MILITARY_DATA: 'military_data',
    ECON: 'econ',
    PLAYER_DATA: 'player_data',
    PRIVATE_MESSAGES: 'private_messages',
    ANALYTICS: 'analytics',
    ADMIN: 'admin',
};

// ─── Field Permission Schema ──────────────────────────────────────────
// Maps domain -> field -> required permission
// Nested fields use dot notation: "militaryUnits.soldiers"

const FIELD_PERMISSIONS = {
    nations: {
        id: 'public',
        name: 'public',
        ruler: 'public',
        improvements: 'public',
        projects: 'public',
        wonders: 'public',
        infra: 'public',
        land: 'public',
        tech: 'public',
        territories: 'public',
        teams: 'public',
        treaties: 'public',
        friends: 'public',
        foes: 'public',
        score: 'public',
        lastActive: 'public',
        currency: 'public',
        militaryUnits: 'public',
        'militaryUnits.soldiers': 'public',
        'militaryUnits.tanks': 'public',
        'militaryUnits.aircraft': 'public',
        'militaryUnits.ships': 'public',
        'militaryUnits.spies': 'public',
        'militaryUnits.missiles': 'public',
        'militaryUnits.nukes': 'public',
        resources: 'game_data',
        population: 'game_data',
        happiness: 'game_data',
        crime: 'game_data',
        disease: 'game_data',
        pollution: 'game_data',
        literacyRate: 'game_data',
        currentHoldings: 'game_data',
        bestFriend: 'game_data',
        nemesis: 'game_data',
        playerId: 'player_data',
        lastLogin: 'player_data',
        relics: 'game_data',
        relicBoosts: 'game_data',
        military: 'public',
        statistics: 'game_data',
        governmentType: 'public',
        wonderEffects: 'public',
        resourceWonderEffects: 'game_data',
        activeResourceBonuses: 'game_data',
        flag: 'public',
        capitalCity: 'public',
        motto: 'public',
        founded: 'public',
        foundedDay: 'public',
        sharedTechnology: 'public',
        mapBlocks: 'public',
        stability: 'public',
        reputation: 'public',
        taxRate: 'public',
        taxableIncome: 'public',
        taxRevenue: 'public',
        totalTaxEarned: 'public',
        budget: 'public',
        debt: 'public',
        gdp: 'public',
        edictUnlocked: 'public',
        edicts: 'public',
        edictChangeDates: 'public',
        edictFreePassUsed: 'public',
        edictEffects: 'public',
        edictSynergies: 'public',
        discoveredSynergies: 'public',
        synergyDays: 'public',
        improvementEffects: 'public',
        diplomaticRelations: 'public',
        buildingUpkeep: 'public',
        projectEffects: 'public',
        baseAttack: 'public',
        baseDefense: 'public',
        militaryStrength: 'public',
        militaryBudget: 'public',
        militaryMaintenanceDeficit: 'public',
        wars: 'public',
        alliances: 'public',
        totalArea: 'public',
        researchPoints: 'public',
        technologies: 'public',
        currentResearch: 'public',
        researchProgress: 'public',
        cities: 'public',
        relations: 'public',
        allianceId: 'public',
        allianceRole: 'public',
        policies: 'public',
        demandTimer: 'public',
        eventHistory: 'public',
        achievements: 'public',
        sportsTeams: 'public',
        nationalFood: 'public',
        nationalWater: 'public',
        nationalPet: 'public',
        factionKey: 'public',
        factionColor: 'public',
        nationStats: 'game_data',
        isActive: 'public',
        isCongress: 'public',
        version: 'public',
    },
    alliances: {
        id: 'public',
        name: 'public',
        acronym: 'public',
        description: 'public',
        memberCount: 'public',
        governmentType: 'public',
        diplomaticStance: 'public',
        nations: 'public',
        treasury: 'none', // never exposed
        skills: 'game_data',
        statistics: 'game_data',
        color: 'public',
        protects: 'game_data',
        isExtensionOf: 'game_data',
        'nations.id': 'public',
        'nations.name': 'public',
        'nations.ruler': 'public',
        'nations.improvements': 'public',
        'nations.projects': 'public',
        'nations.wonders': 'public',
        'nations.infra': 'public',
        'nations.land': 'public',
        'nations.tech': 'public',
        'nations.territories': 'public',
        'nations.teams': 'public',
        'nations.treaties': 'public',
        'nations.friends': 'public',
        'nations.foes': 'public',
        'nations.score': 'public',
        'nations.lastActive': 'public',
        'nations.currency': 'public',
        'nations.militaryUnits': 'public',
        'nations.militaryUnits.soldiers': 'public',
        'nations.militaryUnits.tanks': 'public',
        'nations.militaryUnits.aircraft': 'public',
        'nations.militaryUnits.ships': 'public',
        'nations.militaryUnits.spies': 'public',
        'nations.militaryUnits.missiles': 'public',
        'nations.militaryUnits.nukes': 'public',
        'nations.population': 'game_data',
        'nations.happiness': 'game_data',
        'nations.crime': 'game_data',
        'nations.disease': 'game_data',
        'nations.pollution': 'game_data',
        'nations.literacyRate': 'game_data',
        'nations.currentHoldings': 'game_data',
        'nations.bestFriend': 'game_data',
        'nations.nemesis': 'game_data',
        'nations.equipment': 'player_data',
        'nations.relics': 'game_data',
        'nations.relicBoosts': 'game_data',
    },
    treaties: {
        id: 'public',
        type: 'public',
        partyA: 'public',
        partyB: 'public',
        status: 'public',
        createdAt: 'public',
        acceptedAt: 'public',
        endsAt: 'public',
        terms: 'public',
        createdBy: 'public',
        'parties.partyA': 'public',
        'parties.partyA.nationId': 'public',
        'parties.partyA.nationName': 'public',
        'parties.partyA.ruler': 'public',
        'parties.partyA.allianceId': 'public',
        'parties.partyB': 'public',
        'parties.partyB.nationId': 'public',
        'parties.partyB.nationName': 'public',
        'parties.partyB.ruler': 'public',
        'parties.partyB.allianceId': 'public',
    },
    wars: {
        id: 'public',
        type: 'public',
        status: 'public',
        reason: 'public',
        declared: 'public',
        turns: 'public',
        sideA: 'public',
        'sideA.nations': 'public',
        'sideA.nations[].id': 'public',
        'sideA.nations[].name': 'public',
        'sideA.damages': 'public',
        'sideA.losses': 'public',
        'sideA.unitsLost': 'public',
        'sideA.unitsKilled': 'public',
        sideB: 'public',
        'sideB.nations': 'public',
        'sideB.nations[].id': 'public',
        'sideB.nations[].name': 'public',
        'sideB.damages': 'public',
        'sideB.losses': 'public',
        'sideB.unitsLost': 'public',
        'sideB.unitsKilled': 'public',
        peaceTerms: 'public',
        endedAt: 'public',
    },
    sports: {
        id: 'public',
        teamName: 'public',
        sport: 'public',
        nationId: 'public',
        leagueId: 'public',
        stadium: 'public',
        'stadium.seating': 'public',
        'stadium.gym': 'public',
        'stadium.medicalCenter': 'public',
        'stadium.youthAcademy': 'public',
        'stadium.fanExperience': 'public',
        'stadium.concessions': 'public',
        'stadium.technologyCenter': 'public',
        // Team-level game & tournament stats
        'stats.wins': 'public',
        'stats.losses': 'public',
        'stats.draws': 'public',
        'stats.championships': 'public',
        'stats.tournamentsEntered': 'public',
        'stats.tournamentsWon': 'public',
        'stats.worldTournamentsEntered': 'public',
        'stats.worldTournamentsWon': 'public',
        // Sports players (roster) sub-fields
        'players.id': 'public',
        'players.name': 'public',
        'players.age': 'public',
        'players.position': 'public',
        'players.sport': 'public',
        'players.level': 'public',
        'players.xp': 'public',
        'players.potential': 'public',
        'players.gamesPlayed': 'public',
        'players.gamesStarted': 'public',
        'players.careerStats': 'public',
        'players.attributes': 'public',
        'players.salary': 'public',
        'players.morale': 'public',
        'players.isInjured': 'public',
        'players.injuryDaysLeft': 'public',
        'players.injuryType': 'public',
        'players.isRetired': 'public',
        'players.isDrafted': 'public',
        'players.joinedDate': 'public',
        players: 'public',
        roster: 'public',
        subs: 'public',
        revenue: 'public',
        expenses: 'public',
        fans: 'public',
        fanLoyalty: 'public',
        stats: 'public',
        injuries: 'public',
        nation: 'public',
        'nation.id': 'public',
        'nation.name': 'public',
    },
    users: {
        id: 'player_data',
        username: 'player_data',
        level: 'player_data',
        experience: 'player_data',
        legendaryLevel: 'player_data',
        totalLegendaryLevels: 'player_data',
        skills: 'player_data',
        'skills.*': 'player_data',
        legendarySkills: 'player_data',
        factionKey: 'player_data',
        factionColor: 'player_data',
        factionRank: 'player_data',
        unallocatedSkillPoints: 'player_data',
        unallocatedLegendarySkillPoints: 'player_data',
        achievements: 'player_data',
        titles: 'player_data',
        currentTitle: 'player_data',
        settings: 'player_data',
        activeEffects: 'player_data',
        email: 'none',
        passwordHash: 'none',
    },
    world: {
        id: 'public',
        gameDay: 'public',
        globalHappiness: 'public',
        globalCrime: 'public',
        globalDisease: 'public',
        globalPollution: 'public',
        globalLiteracyRate: 'public',
        globalDiseaseSpawns: 'public',
        globalDiseaseTypes: 'public',
        totalNations: 'public',
        nationsAtWar: 'public',
        nationsAtPeace: 'public',
        nextSpawn1At: 'public',
        nextSpawn2At: 'public',
        cycleStartedAt: 'public',
        spawn1Fired: 'public',
        spawn2Fired: 'public',
        lastSpawnedRelicId: 'public',
        lastSpawnAt: 'public',
    },
    worldbank: {
        id: 'public',
        currencyType: 'public',
        currencyValues: 'public',
        usersOnCurrency: 'public',
        interestRates: 'public',
        loanRates: 'public',
        lotteryBalance: 'public',
        lotteryWinners: 'public',
        'lotteryWinners.tier1': 'public',
        'lotteryWinners.tier2': 'public',
        'lotteryWinners.tier3': 'public',
        lastLotteryDraw: 'public',
    },
    aid: {
        id: 'public',
        fromNationId: 'public',
        toNationId: 'public',
        amount: 'public',
        type: 'public',
        createdAt: 'public',
        status: 'public',
    },
    relics: {
        // Relic definitions (static, all public)
        id: 'public',
        name: 'public',
        category: 'public',
        icon: 'public',
        boost: 'public',
        description: 'public',
        // Active relics
        holderNationId: 'public',
        acquiredAtDay: 'public',
        expiresAt: 'public',
        weeksTotal: 'public',
        weeksRemaining: 'public',
        // Spawn schedule
        nextSpawn1At: 'public',
        nextSpawn2At: 'public',
        cycleStartedAt: 'public',
        spawn1Fired: 'public',
        spawn2Fired: 'public',
        lastSpawnedRelicId: 'public',
        lastSpawnAt: 'public',
    },
    wrestling: {
        // Promotions (kind: 'promotion')
        id: 'public',
        kind: 'public',
        name: 'public',
        fans: 'public',
        maxFansEver: 'public',
        isActive: 'public',
        airingDay: 'public',
        foundedDay: 'public',
        ticketPrice: 'public',
        arena: 'public',
        championships: 'public',
        statistics: 'public',
        lastShowDay: 'public',
        lastMonthlyPpvDay: 'public',
        airingDayChangedDay: 'public',
        // Wrestlers (kind: 'wrestler')
        wrestlerId: 'public',
        gender: 'public',
        wrestlerType: 'public',
        strength: 'public',
        agility: 'public',
        endurance: 'public',
        charisma: 'public',
        level: 'public',
        xp: 'public',
        potential: 'public',
        morale: 'public',
        happiness: 'public',
        matchesWrestled: 'public',
        wins: 'public',
        losses: 'public',
        fansGainedTotal: 'public',
        personalFans: 'public',
        contractWeeksRemaining: 'public',
        salary: 'public',
        alignment: 'public',
        gimmick: 'public',
        crowdReaction: 'public',
        isInjured: 'public',
        injuryWeeksLeft: 'public',
        injuryType: 'public',
        isRetired: 'public',
        isDrafted: 'public',
        tagTeamId: 'public',
        signatureMove: 'public',
        finisherMove: 'public',
        moveSet: 'public',
        // Meta
        massPpvCycleDay: 'public',
    },
    motions: {
        id: 'public',
        kind: 'public',
        status: 'public',
        type: 'public',
        title: 'public',
        body: 'public',
        author: 'public',
        faction: 'public',
        scope: 'public',
        parameters: 'public',
        votes: 'public',
        createdAt: 'public',
        endsAt: 'public',
        threshold: 'public',
        effectEndsAt: 'public',
    },
};

// Domains that are completely excluded from the query API
const BLOCKED_DOMAINS = new Set(['accounts', 'sessions']);

// ─── Privacy Category Mapping ──────────────────────────────────────────
// Maps query fields to privacy categories for reciprocal privacy enforcement.
// If a user toggles off a category for themselves, they can't query it for others.
// If a target toggles off a category, others can't query it for that target.

const FIELD_PRIVACY_CATEGORY = {
    // ── Nations domain: privacy applies to non-basic fields ──
    'nations.id': 'basic',
    'nations.name': 'basic',
    'nations.ruler': 'basic',
    'nations.score': 'basic',
    'nations.lastActive': 'basic',
    'nations.population': 'population',
    'nations.happiness': 'happiness',
    'nations.crime': 'crime',
    'nations.disease': 'disease',
    'nations.pollution': 'pollution',
    'nations.literacyRate': 'literacyRate',
    'nations.resources': 'resources',
    'nations.land': 'land',
    'nations.infra': 'infra',
    'nations.tech': 'tech',
    'nations.militaryUnits': 'militaryUnits',
    'nations.militaryUnits.soldiers': 'militaryUnits',
    'nations.militaryUnits.tanks': 'militaryUnits',
    'nations.militaryUnits.aircraft': 'militaryUnits',
    'nations.militaryUnits.ships': 'militaryUnits',
    'nations.militaryUnits.spies': 'militaryUnits',
    'nations.militaryUnits.missiles': 'militaryUnits',
    'nations.militaryUnits.nukes': 'militaryUnits',
    'nations.gdp': 'economy',
    'nations.money': 'economy',
    'nations.taxRate': 'economy',
    'nations.taxRevenue': 'economy',
    'nations.budget': 'economy',
    'nations.debt': 'economy',
    'nations.relics': 'relics',
    'nations.relicBoosts': 'relics',
    'nations.allianceId': 'alliance',
    'nations.allianceRole': 'alliance',
    'nations.alliances': 'alliance',
    'nations.wars': 'alliance',
    'nations.treaties': 'alliance',
    'nations.friends': 'alliance',
    'nations.foes': 'alliance',
    'nations.playerId': 'playerData',
    'nations.lastLogin': 'playerData',
    'nations.equipment': 'playerData',

    // ── Sports domain: privacy applies to team stats/players ──
    'sports.id': 'sports_basic',
    'sports.teamName': 'sports_basic',
    'sports.sport': 'sports_basic',
    'sports.nationId': 'sports_basic',
    'sports.leagueId': 'sports_basic',
    'sports.fans': 'sports_stats',
    'sports.fanLoyalty': 'sports_stats',
    'sports.revenue': 'sports_economy',
    'sports.expenses': 'sports_economy',
    'sports.stats.wins': 'sports_stats',
    'sports.stats.losses': 'sports_stats',
    'sports.stats.draws': 'sports_stats',
    'sports.stats.championships': 'sports_tournaments',
    'sports.stats.tournamentsEntered': 'sports_tournaments',
    'sports.stats.tournamentsWon': 'sports_tournaments',
    'sports.stats.worldTournamentsEntered': 'sports_tournaments',
    'sports.stats.worldTournamentsWon': 'sports_tournaments',
    'sports.players': 'sports_players',
    'sports.players.id': 'sports_players',
    'sports.players.name': 'sports_players',
    'sports.players.age': 'sports_players',
    'sports.players.position': 'sports_players',
    'sports.players.level': 'sports_players',
    'sports.players.xp': 'sports_players',
    'sports.players.potential': 'sports_players',
    'sports.players.gamesPlayed': 'sports_players',
    'sports.players.gamesStarted': 'sports_players',
    'sports.players.careerStats': 'sports_players',
    'sports.players.attributes': 'sports_players',
    'sports.players.salary': 'sports_players',
    'sports.players.morale': 'sports_players',
    'sports.players.isInjured': 'sports_players',
    'sports.players.isRetired': 'sports_players',
    'sports.players.isDrafted': 'sports_players',
    'sports.injuries': 'sports_players',

    // ── Wrestling domain: privacy applies to promotions/wrestlers ──
    'wrestling.id': 'wrestling_basic',
    'wrestling.kind': 'wrestling_basic',
    'wrestling.name': 'wrestling_basic',
    'wrestling.fans': 'wrestling_stats',
    'wrestling.maxFansEver': 'wrestling_stats',
    'wrestling.isActive': 'wrestling_basic',
    'wrestling.statistics': 'wrestling_stats',
    'wrestling.championships': 'wrestling_stats',
    'wrestling.wrestlerId': 'wrestling_wrestler',
    'wrestling.gender': 'wrestling_wrestler',
    'wrestling.wrestlerType': 'wrestling_wrestler',
    'wrestling.strength': 'wrestling_wrestler',
    'wrestling.agility': 'wrestling_wrestler',
    'wrestling.endurance': 'wrestling_wrestler',
    'wrestling.charisma': 'wrestling_wrestler',
    'wrestling.level': 'wrestling_wrestler',
    'wrestling.xp': 'wrestling_wrestler',
    'wrestling.potential': 'wrestling_wrestler',
    'wrestling.morale': 'wrestling_wrestler',
    'wrestling.happiness': 'wrestling_wrestler',
    'wrestling.matchesWrestled': 'wrestling_wrestler',
    'wrestling.wins': 'wrestling_wrestler',
    'wrestling.losses': 'wrestling_wrestler',
    'wrestling.fansGainedTotal': 'wrestling_wrestler',
    'wrestling.personalFans': 'wrestling_wrestler',
    'wrestling.contractWeeksRemaining': 'wrestling_wrestler',
    'wrestling.salary': 'wrestling_wrestler',
    'wrestling.alignment': 'wrestling_wrestler',
    'wrestling.gimmick': 'wrestling_wrestler',
    'wrestling.isInjured': 'wrestling_wrestler',
    'wrestling.injuryWeeksLeft': 'wrestling_wrestler',
    'wrestling.injuryType': 'wrestling_wrestler',
    'wrestling.isRetired': 'wrestling_wrestler',
    'wrestling.isDrafted': 'wrestling_wrestler',
};

// Basic fields are always visible and cannot be toggled (domain-agnostic)
const BASIC_FIELDS = new Set(['id', 'name', 'teamName', 'ruler', 'score', 'lastActive']);

// Cache for target account query privacy lookups (per request)
const targetPrivacyCache = new Map();

function clearTargetPrivacyCache() {
    targetPrivacyCache.clear();
}

/**
 * Get the query privacy settings for a target nation's account.
 * Cached per request to avoid repeated DB lookups.
 */
async function getTargetQueryPrivacy(targetNationId) {
    if (targetPrivacyCache.has(targetNationId)) {
        return targetPrivacyCache.get(targetNationId);
    }
    try {
        const { getDatabaseManager } = require('./database-manager');
        const accountDb = getDatabaseManager().get('accounts');
        if (!accountDb) {
            targetPrivacyCache.set(targetNationId, {});
            return {};
        }
        const account = accountDb.findById(targetNationId, ['admin']);
        const privacy = account && account.queryPrivacy ? account.queryPrivacy : {};
        targetPrivacyCache.set(targetNationId, privacy);
        return privacy;
    } catch (error) {
        targetPrivacyCache.set(targetNationId, {});
        return {};
    }
}

/**
 * Check if a field is allowed for a target nation based on the target's privacy settings.
 * Uses getPrivacyCategory to map (domain, fieldName) → privacy category key.
 * Categories can be booleans (whole category on/off) or objects (per-field toggles).
 * Returns false if the target has disabled this category and the field is not basic.
 */
function isTargetFieldAllowed(domain, fieldName, targetPrivacy) {
    // Basic fields are always visible
    if (BASIC_FIELDS.has(fieldName)) return true;
    if (!targetPrivacy || typeof targetPrivacy !== 'object') return true;

    const category = getPrivacyCategory(domain, fieldName);
    if (!category) return true; // No privacy category = globally accessible

    const categoryValue = targetPrivacy[category];
    if (categoryValue === undefined) return true;

    // Category is a boolean (e.g., population: true)
    if (typeof categoryValue === 'boolean') return categoryValue !== false;

    // Category is an object with per-field toggles (e.g., militaryUnits: { soldiers: true })
    if (typeof categoryValue === 'object' && !Array.isArray(categoryValue)) {
        const parts = fieldName.split('.');
        const subField = parts[parts.length - 1];
        if (categoryValue[subField] === undefined) return true;
        return categoryValue[subField] !== false;
    }

    return true;
}

/**
 * Check if the requester is allowed to query a field category based on their own privacy settings.
 * Reciprocal: if the requester toggled off a category for themselves, they can't query it for others.
 */
function isRequesterFieldAllowed(domain, fieldName, requesterQueryPrivacy) {
    // Basic fields are always visible
    if (BASIC_FIELDS.has(fieldName)) return true;
    if (!requesterQueryPrivacy || typeof requesterQueryPrivacy !== 'object') return true;

    const category = getPrivacyCategory(domain, fieldName);
    if (!category) return true; // No privacy category = globally accessible

    const categoryValue = requesterQueryPrivacy[category];
    if (categoryValue === undefined) return true;

    if (typeof categoryValue === 'boolean') return categoryValue !== false;

    if (typeof categoryValue === 'object' && !Array.isArray(categoryValue)) {
        const parts = fieldName.split('.');
        const subField = parts[parts.length - 1];
        if (categoryValue[subField] === undefined) return true;
        return categoryValue[subField] !== false;
    }

    return true;
}

/**
 * Map a field name to its privacy category key.
 * For nested fields like militaryUnits.soldiers, checks the full dot key.
 * Returns null if the field has no privacy category (globally accessible).
 */
function getPrivacyCategory(domain, fieldName) {
    const dotKey = `${domain}.${fieldName}`;
    return FIELD_PRIVACY_CATEGORY[dotKey] || null;
}

// ─── Query Parser ──────────────────────────────────────────────────────

/**
 * Parse a GraphQL-like query string into an AST.
 * Supports nesting: { domain { field1 nested { subField } } where: {} limit: N offset: N }
 */
class QueryParser {
    constructor(queryString) {
        this.query = queryString;
        this.pos = 0;
        this.len = queryString.length;
    }

    skipWhitespace() {
        while (this.pos < this.len && /\s/.test(this.query[this.pos])) {
            this.pos++;
        }
    }

    peek() {
        return this.pos < this.len ? this.query[this.pos] : null;
    }

    readWord() {
        const start = this.pos;
        while (
            this.pos < this.len &&
            /[\w$_.]/.test(this.query[this.pos])
        ) {
            this.pos++;
        }
        return this.query.slice(start, this.pos);
    }

    readString() {
        this.skipWhitespace();
        if (this.peek() !== '"') return null;
        this.pos++; // skip opening quote
        const start = this.pos;
        while (this.pos < this.len && this.query[this.pos] !== '"') {
            this.pos++;
        }
        const str = this.query.slice(start, this.pos);
        if (this.pos < this.len) this.pos++; // skip closing quote
        return str;
    }

    readValue() {
        this.skipWhitespace();
        const ch = this.peek();
        if (ch === '"') return this.readString();
        if (ch === '[') {
            this.pos++; // skip [
            const arr = [];
            while (this.pos < this.len && this.peek() !== ']') {
                if (this.peek() === ',') this.pos++;
                arr.push(this.readValue());
            }
            if (this.pos < this.len) this.pos++; // skip ]
            return arr;
        }
        if (ch === '{') return this.readObject();
        // Number or word
        const numMatch = this.query.slice(this.pos).match(/^-?\d+\.?\d*/);
        if (numMatch) {
            const val = parseFloat(numMatch[0]);
            this.pos += numMatch[0].length;
            return val;
        }
        return this.readWord();
    }

    readObject() {
        const obj = {};
        this.pos++; // skip {
        this.skipWhitespace();
        while (this.pos < this.len && this.peek() !== '}') {
            const key = this.readWord();
            this.skipWhitespace();
            if (this.peek() === ':') this.pos++;
            this.skipWhitespace();
            obj[key] = this.readValue();
            this.skipWhitespace();
            if (this.peek() === ',') this.pos++;
        }
        if (this.pos < this.len) this.pos++; // skip }
        return obj;
    }

    readSelectionSet() {
        const fields = [];
        this.pos++; // skip {
        this.skipWhitespace();
        while (this.pos < this.len && this.peek() !== '}') {
            const fieldName = this.readWord();
            this.skipWhitespace();
            let subFields = null;
            if (this.peek() === '{') {
                subFields = this.readSelectionSet();
            }
            fields.push({ name: fieldName, subFields });
            this.skipWhitespace();
        }
        if (this.pos < this.len) this.pos++; // skip }
        return fields;
    }

    parse() {
        this.skipWhitespace();
        if (this.peek() !== '{') throw new Error('Query must start with {');
        const selectionSet = this.readSelectionSet();

        // Parse top-level: each entry is a domain with its fields
        const domains = [];
        for (const sel of selectionSet) {
            domains.push({
                domain: sel.name,
                fields: sel.subFields || [],
                filters: {},
                limit: 50,
                offset: 0,
            });
        }

        // Check for where/limit/offset at top level (applied to first domain)
        // In our syntax, where/limit/offset appear after the domain selection
        // We need a more flexible parser. Let's re-parse with a simpler approach.
        return { domains };
    }

    /**
     * Parse a full query including where/limit/offset clauses per domain.
     * Format: { domain { fields } where: { ... } limit: N offset: N, domain2 { fields } where: { ... } limit: N }
     */
    static parseFull(queryString) {
        const result = { domains: [] };

        // Extract the top-level selection set
        const outerMatch = queryString.match(/^\s*\{([\s\S]*?)\}\s*$/);
        if (!outerMatch) throw new Error('Query must be wrapped in {}');
        const outerContent = outerMatch[1];

        // Tokenize domain blocks with proper brace matching
        // Format: domainName { fields } [where: { ... }] [limit: N] [offset: N]
        let pos = 0;
        const len = outerContent.length;

        function skipWhitespace() {
            while (pos < len && /\s/.test(outerContent[pos])) pos++;
        }

        function readWord() {
            const start = pos;
            while (pos < len && /[\w$_.]/.test(outerContent[pos])) pos++;
            return outerContent.slice(start, pos);
        }

        function readSelectionSet() {
            // Assumes current char is '{'
            pos++; // skip {
            const depthStart = pos;
            let depth = 1;
            while (pos < len && depth > 0) {
                if (outerContent[pos] === '{') depth++;
                else if (outerContent[pos] === '}') depth--;
                pos++;
            }
            // Return content between the outer braces (depth returns to 0)
            return outerContent.slice(depthStart, pos - 1).trim();
        }

        function parseWhereClause(content, startIdx) {
            // content starts after "where:"
            let depth = 1;
            let whereEnd = 0;
            while (whereEnd < content.length && depth > 0) {
                if (content[whereEnd] === '{') depth++;
                else if (content[whereEnd] === '}') depth--;
                whereEnd++;
            }
            const whereContent = content.slice(1, whereEnd - 1).trim();
            const filters = QueryParser.parseFilters(whereContent);
            return { filters, end: startIdx + 6 + whereEnd };
        }

        function parseLimitOffset(content, startIdx) {
            let limit = 50;
            let offset = 0;
            let end = startIdx;

            const limitMatch = content.slice(startIdx).match(/^limit:\s*(\d+)/);
            if (limitMatch) {
                limit = parseInt(limitMatch[1], 10);
                end += limitMatch[0].length;
            }

            const offsetMatch = content.slice(end).match(/^offset:\s*(\d+)/);
            if (offsetMatch) {
                offset = parseInt(offsetMatch[1], 10);
                end += offsetMatch[0].length;
            }

            return { limit, offset, end };
        }

        // Parse domain blocks: domainName { fields } [where: { ... }] [limit: N] [offset: N]
        while (pos < len) {
            skipWhitespace();
            if (pos >= len) break;

            const domainName = readWord();
            if (!domainName) break;

            skipWhitespace();
            if (outerContent[pos] !== '{') {
                // Not a domain block, could be where/limit/offset — break out
                break;
            }

            const innerContent = readSelectionSet();
            const fields = QueryParser.parseFields(innerContent);

            // After the domain's field selection, check for where/limit/offset for THIS domain
            const domainStartPos = pos;
            let domainFilters = {};
            let domainLimit = 50;
            let domainOffset = 0;

            // Parse where clause for this domain
            const afterFields = outerContent.slice(domainStartPos).trim();
            const whereIdx = afterFields.indexOf('where:');
            if (whereIdx !== -1 && whereIdx < 50) { // Only look for where: near the domain
                const whereResult = parseWhereClause(afterFields.slice(whereIdx + 6).trim(), domainStartPos + whereIdx + 6);
                domainFilters = whereResult.filters;
                pos = whereResult.end;
            }

            // Parse limit/offset for this domain
            skipWhitespace();
            const limitOffsetResult = parseLimitOffset(outerContent, pos);
            domainLimit = limitOffsetResult.limit;
            domainOffset = limitOffsetResult.offset;
            pos = limitOffsetResult.end;

            result.domains.push({
                domain: domainName,
                fields,
                filters: domainFilters,
                limit: domainLimit,
                offset: domainOffset,
            });

            // Skip comma if present
            skipWhitespace();
            if (outerContent[pos] === ',') pos++;
        }

        return result;
    }

    static parseFields(content) {
        const fields = [];
        // Split by top-level braces to handle nesting
        let depth = 0;
        let current = '';
        let fieldName = null;

        for (let i = 0; i < content.length; i++) {
            const ch = content[i];
            if (ch === '{') {
                if (depth === 0) {
                    fieldName = current.trim();
                    current = '';
                }
                depth++;
                current += ch;
            } else if (ch === '}') {
                depth--;
                current += ch;
                if (depth === 0) {
                    fields.push({
                        name: fieldName,
                        subFields: QueryParser.parseFields(current.slice(1, -1).trim()),
                    });
                    current = '';
                    fieldName = null;
                }
            } else if (depth === 0) {
                if (ch === ',') {
                    if (current.trim()) fields.push({ name: current.trim(), subFields: [] });
                    current = '';
                } else {
                    current += ch;
                }
            } else {
                current += ch;
            }
        }
        if (current.trim() && depth === 0) {
            fields.push({ name: current.trim(), subFields: [] });
        }
        return fields;
    }

    static parseFilters(content) {
        const filters = {};
        // Parse key: value or key: { operator: value } pairs
        const pairs = content.split(/,\s*/);
        for (const pair of pairs) {
            const colonIdx = pair.indexOf(':');
            if (colonIdx === -1) continue;
            const key = pair.slice(0, colonIdx).trim();
            const valStr = pair.slice(colonIdx + 1).trim();
            if (valStr.startsWith('{') && valStr.endsWith('}')) {
                const inner = valStr.slice(1, -1).trim();
                const opMatch = inner.match(/^(\w+):\s*(.+)$/);
                if (opMatch) {
                    filters[key] = { [opMatch[1]]: QueryParser.parseValue(opMatch[2].trim()) };
                }
            } else {
                filters[key] = QueryParser.parseValue(valStr);
            }
        }
        return filters;
    }

    static parseValue(str) {
        const num = parseFloat(str);
        if (!isNaN(num) && str === String(num)) return num;
        if (str === 'true') return true;
        if (str === 'false') return false;
        if (str.startsWith('"') && str.endsWith('"')) return str.slice(1, -1);
        return str;
    }
}

// ─── Permission Checker ───────────────────────────────────────────────

/**
 * Check if a given permission is allowed for the querying nation.
 * Handles alliance relationships: protection and extension.
 */
class PermissionChecker {
    constructor(apiKey, nationId, nationData, allianceData) {
        this.apiKey = apiKey;
        this.nationId = nationId;
        this.nationData = nationData || {};
        this.allianceData = allianceData || {}; // { allianceId, role, protects, isExtensionOf }
    }

    hasPermission(requiredPermission) {
        if (!requiredPermission) return true;
        if (requiredPermission === 'none') return false;
        if (requiredPermission === 'public') return true;

        const apiPerms = this.apiKey.permissions || [];

        if (apiPerms.includes(PERMISSIONS.ADMIN)) return true;

        // For game_data and below, check alliance membership
        if (
            requiredPermission === PERMISSIONS.GAME_DATA ||
            requiredPermission === PERMISSIONS.MILITARY_DATA ||
            requiredPermission === PERMISSIONS.ECON
        ) {
            if (this.allianceData.allianceId && this.allianceData.allianceId !== 'none') {
                return true;
            }
            // Check if nation's alliance is protected by querying nation's alliance
            // Handled at cross-user privacy level
            return false;
        }

        if (requiredPermission === PERMISSIONS.PLAYER_DATA) {
            // Player data: owner only, or alliance government
            if (apiPerms.includes(PERMISSIONS.PLAYER_DATA)) return true;
            return false;
        }

        return false;
    }

    /**
     * Check if the querying nation can view alliance-restricted fields for a target nation.
     * Handles protection and extension relationships.
     */
    canViewAllianceFields(targetNationId, targetAllianceId, targetNationAllianceRole) {
        if (this.nationId === targetNationId) return true; // own data

        const myAllianceId = this.allianceData.allianceId;
        const myRole = this.allianceData.role;

        // Same alliance
        if (myAllianceId && myAllianceId === targetAllianceId) return true;

        // Protection: my alliance protects target's alliance
        if (
            this.allianceData.protects &&
            this.allianceData.protects.includes(targetAllianceId)
        ) {
            return true;
        }

        // Extension: my alliance is the parent of target's alliance
        if (
            this.allianceData.isExtensionOf &&
            this.allianceData.isExtensionOf.includes(targetAllianceId)
        ) {
            return true;
        }

        return false;
    }

    canViewBestFriendNemesis(targetNationId, targetAllianceId) {
        if (this.nationId === targetNationId) return true;

        const myRole = this.allianceData.role;
        const myAllianceId = this.allianceData.allianceId;

        // Same alliance government
        if (
            myAllianceId === targetAllianceId &&
            (myRole === 'leader' || myRole === 'officer' || myRole === 'admin')
        ) {
            return true;
        }

        // Extension parent government
        if (
            this.allianceData.isExtensionOf &&
            this.allianceData.isExtensionOf.includes(targetAllianceId) &&
            (myRole === 'leader' || myRole === 'officer' || myRole === 'admin')
        ) {
            return true;
        }

        return false;
    }
}

// ─── Field Filtering ──────────────────────────────────────────────────

/**
 * Filter fields from a record based on permission and nested field selection.
 * Handles dot-notation permission keys (e.g., "militaryUnits.soldiers").
 * Also enforces target privacy (target's toggles) and reciprocal privacy
 * (requester's own toggles apply to queries about others).
 */
function filterFields(record, selectedFields, permissionChecker, domain, context = {}) {
    if (!record) return null;

    const targetQueryPrivacy = context.targetQueryPrivacy || {};
    const requesterQueryPrivacy = context.requesterQueryPrivacy || {};
    const targetNationId = record.id;

    const result = {};
    const targetAllianceId = record.allianceId;

    for (const field of selectedFields) {
        const fieldName = field.name;
        const subFields = field.subFields || [];

        // Check permission for this field
        const dotKey = `${domain}.${fieldName}`;
        const requiredPerm = FIELD_PERMISSIONS[domain]?.[dotKey] ||
            FIELD_PERMISSIONS[domain]?.[fieldName] ||
            'public';

        if (requiredPerm === 'none') continue;

        // Check alliance-restricted fields for nations
        if (
            domain === 'nations' &&
            (fieldName === 'population' || fieldName === 'happiness' ||
                fieldName === 'crime' || fieldName === 'disease' ||
                fieldName === 'pollution' || fieldName === 'literacyRate' ||
                fieldName === 'currentHoldings')
        ) {
            if (!permissionChecker.canViewAllianceFields(
                targetNationId,
                targetAllianceId,
                record.allianceRole
            )) {
                continue;
            }
        }

        if (
            domain === 'nations' &&
            (fieldName === 'bestFriend' || fieldName === 'nemesis' || fieldName === 'resources' || fieldName === 'equipment')
        ) {
            if (!permissionChecker.canViewBestFriendNemesis(
                targetNationId,
                targetAllianceId
            )) {
                continue;
            }
        }

        if (!permissionChecker.hasPermission(requiredPerm)) continue;

        // ── Privacy checks ──
        // Target privacy: if the target disabled this category, block it
        if (!isTargetFieldAllowed(domain, fieldName, targetQueryPrivacy[targetNationId])) {
            continue;
        }
        // Reciprocal privacy: if the requester disabled this category for themselves,
        // they cannot query it for others either
        if (!isRequesterFieldAllowed(domain, fieldName, requesterQueryPrivacy)) {
            continue;
        }

        // Handle nested fields
        if (subFields.length > 0) {
            const nestedResult = {};
            const nestedDomain = getNestedDomain(domain, fieldName);

            for (const subField of subFields) {
                const nestedDotKey = `${domain}.${fieldName}.${subField.name}`;
                const nestedPerm = FIELD_PERMISSIONS[domain]?.[nestedDotKey] ||
                    FIELD_PERMISSIONS[domain]?.[`${fieldName}.${subField.name}`] ||
                    'public';

                if (nestedPerm === 'none') continue;

                if (!permissionChecker.hasPermission(nestedPerm)) continue;

                // Privacy checks for nested sub-fields
                const subFieldName = `${fieldName}.${subField.name}`;
                if (!isTargetFieldAllowed(domain, subFieldName, targetQueryPrivacy[targetNationId])) {
                    continue;
                }
                if (!isRequesterFieldAllowed(domain, subFieldName, requesterQueryPrivacy)) {
                    continue;
                }

                if (record[fieldName] && record[fieldName][subField.name] !== undefined) {
                    nestedResult[subField.name] = record[fieldName][subField.name];
                }
            }

            if (Object.keys(nestedResult).length > 0) {
                result[fieldName] = nestedResult;
            }
        } else {
            if (record[fieldName] !== undefined) {
                result[fieldName] = record[fieldName];
            }
        }
    }

    return result;
}

/**
 * Determine the nested domain for permission checking.
 */
function getNestedDomain(parentDomain, fieldName) {
    const nestedMap = {
        nations: {
            militaryUnits: 'nations',
            relics: 'relics',
        },
        alliances: {
            nations: 'nations',
        },
        wars: {
            sideA: 'wars',
            sideB: 'wars',
        },
        sports: {
            nation: 'nations',
        },
        treaties: {
            parties: 'treaties',
        },
        worldbank: {
            lotteryWinners: 'worldbank',
        },
    };
    return nestedMap[parentDomain]?.[fieldName] || parentDomain;
}

// ─── Audit Logger ─────────────────────────────────────────────────────

class AuditLogger {
    constructor() {
        this.auditDb = null;
    }

    async log(apiKeyPrefix, nationId, domain, queryType, targetId, success, failureReason) {
        try {
            // Shared singleton analytics DB via the manager registry — never
            // construct a per-log AnalyticsDatabase (instances would
            // overwrite each other's file).
            const { getDatabaseManager } = require('./database-manager');
            if (!this.auditDb) {
                this.auditDb = getDatabaseManager().get('analytics');
            }
            const { randomUUID } = require('node:crypto');
            await this.auditDb.insert(randomUUID(), {
                type: 'query_audit',
                timestamp: Date.now(),
                apiKeyPrefix,
                nationId,
                domain,
                queryType,
                targetId,
                success,
                failureReason: failureReason || null,
            });
        } catch (error) {
            console.error('Audit log failed:', error);
        }
    }
}

const auditLogger = new AuditLogger();

// ─── Query Executor ───────────────────────────────────────────────────

class QueryExecutor {
    constructor() {
        this.cache = new Map();
        this.cacheTtl = 30000; // 30 seconds
    }

    /**
     * Execute a parsed query against the databases.
     * @param {Object} parsed - Result of QueryParser.parseFull()
     * @param {Object} context - { apiKey, nationId, nationData, allianceData }
     */
    async execute(parsed, context) {
        const results = {};

        for (const domainQuery of parsed.domains) {
            const domain = domainQuery.domain;
            if (BLOCKED_DOMAINS.has(domain)) {
                results[domain] = [];
                continue;
            }

            const database = db.get(domain);
            if (!database) {
                results[domain] = [];
                continue;
            }

            // Determine permissions from context
            const permissions = context.apiKey.permissions || [PERMISSIONS.PUBLIC];
            const permissionChecker = new PermissionChecker(
                context.apiKey,
                context.nationId,
                context.nationData,
                context.allianceData
            );

            // Query the database
            const dbFields = domainQuery.fields.map((f) => f.name);
            const dbFilters = domainQuery.filters;
            const dbPermissions = permissions;

            let records;
            try {
                records = await database.query(dbFields, dbFilters, dbPermissions);
            } catch (error) {
                console.error(`Query error for domain ${domain}:`, error);
                records = [];
            }

            // Pre-load target privacy settings for all records (parallel)
            const targetPrivacyMap = {};
            if (domain === 'nations' && records.length > 0) {
                const targetIds = [...new Set(records.map(r => r.id).filter(Boolean))];
                await Promise.all(targetIds.map(async (tid) => {
                    targetPrivacyMap[tid] = await getTargetQueryPrivacy(tid);
                }));
            }

            // Clear the per-request cache after processing this domain
            clearTargetPrivacyCache();

            // Apply field filtering and permission checks
            const filtered = records.map((record) =>
                filterFields(record, domainQuery.fields, permissionChecker, domain, {
                    targetQueryPrivacy: targetPrivacyMap,
                    requesterQueryPrivacy: context.requesterQueryPrivacy || {},
                })
            ).filter(Boolean);

            // Apply limit/offset
            const limit = domainQuery.limit || 50;
            const offset = domainQuery.offset || 0;
            const paginated = filtered.slice(offset, offset + limit);

            results[domain] = paginated;

            // Log audit
            await auditLogger.log(
                context.apiKey.prefix || 'unknown',
                context.nationId || 'unknown',
                domain,
                'read',
                domainQuery.filters.id || null,
                true,
                null
            );
        }

        return results;
    }

    /**
     * Execute a query and catch errors, returning failure audit info.
     */
    async executeSafe(parsed, context) {
        try {
            const results = await this.execute(parsed, context);
            return { success: true, data: results };
        } catch (error) {
            await auditLogger.log(
                context.apiKey.prefix || 'unknown',
                context.nationId || 'unknown',
                'unknown',
                'read',
                null,
                false,
                error.message
            );
            return { success: false, error: error.message };
        }
    }
}

const queryExecutor = new QueryExecutor();

// ─── Public API ───────────────────────────────────────────────────────

/**
 * Parse and execute a query string.
 * @param {string} queryString - GraphQL-like query
 * @param {Object} context - { apiKey, nationId, nationData, allianceData }
 * @returns {Object} { success, data, metadata }
 */
async function executeQuery(queryString, context) {
    // Defense in depth: check if the API key is blocked
    if (context && context.nationId) {
        try {
            const { getDatabaseManager } = require('./database-manager');
            const accountDb = getDatabaseManager().get('accounts');
            if (accountDb) {
                const account = accountDb.findById(context.nationId, ['admin']);
                if (account && account.apiKeyBlocked) {
                    return {
                        success: false,
                        error: 'API key is blocked',
                    };
                }
            }
        } catch (error) {
            // If we can't check, allow the query to proceed (routes also check)
        }
    }

    const parsed = QueryParser.parseFull(queryString);
    const result = await queryExecutor.executeSafe(parsed, context);

    if (!result.success) {
        return {
            success: false,
            error: result.error,
        };
    }

    return {
        success: true,
        data: result.data,
        metadata: {
            timestamp: Date.now(),
            domains: Object.keys(result.data),
        },
    };
}

/**
 * Get the full schema with permissions for the schema endpoint.
 */
function getSchema() {
    const schema = {};
    const { getDatabaseManager } = require('./database-manager');
    const dbManager = getDatabaseManager();
    
    for (const [domain, fields] of Object.entries(FIELD_PERMISSIONS)) {
        const db = dbManager.get(domain);
        const dbSchema = db?.schema || {};
        
        schema[domain] = {
            fields: Object.entries(fields).reduce((acc, [field, perm]) => {
                // Determine field type from database schema or infer from field name
                let type = 'string';
                const schemaField = dbSchema[field];
                if (schemaField) {
                    type = schemaField.type;
                } else if (field.endsWith('Id') || field.endsWith('id') || field === 'id') {
                    type = 'string'; // IDs are strings (UUIDs)
                } else if (field.includes('At') || field.includes('Date') || field === 'createdAt' || field === 'updatedAt' || field === 'expiresAt' || field === 'lastLogin' || field === 'joinDate' || field === 'founded' || field === 'lastActive') {
                    type = 'number'; // timestamps
                } else if (field.startsWith('is') || field.startsWith('has') || field.startsWith('can') || field === 'active' || field === 'isActive' || field === 'spawn1Fired' || field === 'spawn2Fired' || field === 'emailVerified') {
                    type = 'boolean';
                } else if (field.includes('Count') || field.includes('Count') || field === 'memberCount' || field === 'totalNations' || field === 'nationsAtWar' || field === 'nationsAtPeace' || field === 'level' || field === 'score' || field === 'weeksTotal' || field === 'weeksRemaining' || field === 'turns' || field === 'day' || field === 'gameDay' || field === 'version') {
                    type = 'number';
                } else if (field.includes('Rate') || field.includes('Mult') || field.includes('Rate') || field.includes('Percent') || field === 'taxRate' || field === 'happiness' || field === 'crime' || field === 'disease' || field === 'pollution' || field === 'literacyRate') {
                    type = 'number';
                } else if (field === 'money' || field === 'gdp' || field === 'debt' || field === 'budget' || field === 'amount' || field === 'balance' || field === 'revenue' || field === 'expenses' || field === 'pool' || field === 'interestRates' || field === 'loanRates') {
                    type = 'number';
                } else if (field === 'resources' || field === 'militaryUnits' || field === 'improvements' || field === 'projects' || field === 'wonders' || field === 'technologies' || field === 'skills' || field === 'legendarySkills' || field === 'achievements' || field === 'titles' || field === 'settings' || field === 'statistics' || field === 'edicts' || field === 'edictEffects' || field === 'relicBoosts' || field === 'nationStats' || field === 'relics' || field === 'activeResourceBonuses' || field === 'wonderEffects' || field === 'resourceWonderEffects' || field === 'governmentType' || field === 'policies' || field === 'relations' || field === 'diplomaticRelations' || field === 'buildingUpkeep' || field === 'projectEffects' || field === 'military' || field === 'territories' || field === 'cities' || field === 'wars' || field === 'alliances' || field === 'treaties' || field === 'friends' || field === 'foes' || field === 'equipment' || field === 'flag' || field === 'stadium' || field === 'parties' || field === 'nations' || field === 'players' || field === 'roster' || field === 'subs' || field === 'lotteryWinners' || field === 'cosmeticPrefs' || field === 'elite' || field === 'subscription') {
                    type = 'object';
                } else if (field === 'technologies' || field === 'wars' || field === 'alliances' || field === 'treaties' || field === 'friends' || field === 'foes' || field === 'cities' || field === 'territories' || field === 'players' || field === 'roster' || field === 'subs' || field === 'activeResourceBonuses' || field === 'edictSynergies' || field === 'discoveredSynergies') {
                    type = 'array';
                }
                
                acc[field] = {
                    type,
                    permission: perm,
                    restricted: perm === 'none',
                };
                return acc;
            }, {}),
        };
    }
    return { domains: schema };
}

/**
 * Get the audit log (admin only).
 */
async function getAuditLog(limit = 50, offset = 0, filters = {}) {
    try {
        const { getDatabaseManager } = require('./database-manager');
        const auditDb = getDatabaseManager().get('analytics');
        const records = await auditDb.query(
            [],
            { type: 'query_audit', ...filters },
            ['admin']
        );
        return records.slice(offset, offset + limit);
    } catch (error) {
        return [];
    }
}

module.exports = {
    QueryParser,
    PermissionChecker,
    QueryExecutor,
    AuditLogger,
    executeQuery,
    getSchema,
    getAuditLog,
    PERMISSIONS,
    FIELD_PERMISSIONS,
    BLOCKED_DOMAINS,
};
