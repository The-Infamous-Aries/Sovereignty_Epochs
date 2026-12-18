<<<<<<< HEAD
/**
 * Player Entity — Progression, Skills, and Legendary System
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * ── LEVELING ──────────────────────────────────────────────────────────────────
 *   • 70 levels per "legendary cycle"
 *   • XP to advance from level N to N+1:
 *       floor( XP_BASE_PER_LEVEL × XP_GROWTH_FACTOR^(N-1) × legendaryLevel × tierMultiplier )
 *     where tierMultiplier scales post-70: ×2 (71–80), ×4 (81–90), ×8 (91–100), doubling every 10 levels
 *   • At level 70 the player keeps all progress (no skill reset). Continue leveling
 *     past 70; every 10 levels after 70 grants 1 permanent legendary point.
 *
 * ── SKILL POINTS ──────────────────────────────────────────────────────────────
 *   • Single unified pool. Start at 0 unallocated skill points
 *   • Gain 3 skill points per level → 210 total at level 70
 *   • +3 bonus skill points at each milestone (levels 10, 20, 30, 40, 50, 60, 70) → +21 total
 *   • Total spendable pool per cycle: 231 points
 *   • Can max exactly 6 of 18 skills (6 × 35 = 210) with 21 left for partials
 *   • 7 skills maxed (245 points) is mathematically impossible per cycle
 *
 * ── SKILL COST TABLE (per-skill, 10 levels, total = 35 points) ────────────────
 *   Level:  1   2   3   4   5   6   7   8   9  10
 *   Cost:   1   2   2   3   3   4   4   5   5   6
 *   Total:                        35
 *
 * ── 18 SKILLS ─────────────────────────────────────────────────────────────────
 *   Icons: assets/images/Skills/<skill-name>.png
 *
 *   Combat (5):
 *   Attack          +75  flat per level   (max  750)  Raw damage          [attack.png]
 *   Aim             +5%   per level       (max  50%)  Hit accuracy        [aim.png]
 *   Critical        +5% chance + +30% dmg (max 50%/300%) Crit chance+damage [critical.png]
 *   Defense         +75  flat per level   (max  750)  Flat damage reduction [defense.png]
 *   Parry           +5% reflect + 7.5% block (max 50%/75%) Block+Parry merged [parry.png]
 *
 *   Internal (4):
 *   Taxation        +3.5% per level       (max  35%)  Tax rate on citizen income [taxation.png]
 *   Production      +5%   per level       (max  50%)  Raw resource production [production.png]
 *   Stewardship     +2.5% per level       (max  25%)  Build/upkeep cost reduction [stewardship.png]
 *   Discipline      +2.5% per level       (max  25%)  Unit caps / cost reduction [discipline.png]
 *
 *   Foreign (4):
 *   Diplomacy       +10% per level        (max 100%)  Treaty length multiplier [diplomacy.png]
 *   Assistance      +50% per level        (max 500%)  Trade & Aid amount caps multiplier [assistance.png]
 *   Envoys          +1 trade slot +1 aid slot (max 11/11) Slot count increase   [envoys.png]
 *   Frugality       -2%   per level       (max -20%)  World Bank tax reduction  [frugality.png]
 *
 *   Passive (5):
 *   Luck            +3   flat per level   (max   30)  Chance-to-trigger luck boost [luck.png]
 *   Coach           -2% injury + +2% fans per level   (max 20%/20%) All sports teams [coach.png]
 *   Promoter        -4.5% injury + +3.5% fans per level (max 45%/35%) Wrestling   [promoter.png]
 *   Loyalty         +2.5% damage vs Friend/Foe per level (max 25%/25%)             [loyalty.png]
 *   Profligacy      +5   flat per level       (max   50)  Casino max bet increase [profligacy.png]
 *
 * Removed: Energy, Intuition, Evade, Critical Damage, Critical Chance, Block
 */

// ─── Skill Definitions ────────────────────────────────────────────────────────
var SKILL_DEFS = {
    attack: {
        name: 'Attack',
        description: 'Raw offensive power added to every combat action.',
        icon: 'assets/images/Skills/attack.png',
        perLevel: 75,          // flat value added per level
        unit: '',              // '' = flat number, '%' = percentage
        maxLevels: 10,
        maxValue: 750,
        category: 'combat'
    },
    defense: {
        name: 'Defense',
        description: 'Damage reduction applied before each hit lands.',
        icon: 'assets/images/Skills/defense.png',
        perLevel: 75,
        unit: '',
        maxLevels: 10,
        maxValue: 750,
        category: 'combat'
    },
    aim: {
        name: 'Aim',
        description: 'Increases hit accuracy, reducing miss chance.',
        icon: 'assets/images/Skills/aim.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'combat'
    },
    critical: {
        name: 'Critical',
        description: 'Critical hit chance AND damage combined (merged from Critical Chance + Critical Damage). Applies to attacks and parry reflections.',
        icon: 'assets/images/Skills/critical.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'combat'
    },
    parry: {
        name: 'Parry',
        description: 'Chance to reflect an incoming attack back at the attacker. Block amount is % of Defense (merged from Block + Parry).',
        icon: 'assets/images/Skills/parry.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'combat'
    },
    taxation: {
        name: 'Taxation',
        description: 'Tax rate applied to citizen income each turn (per-day revenue).',
        icon: 'assets/images/Skills/taxation.png',
        perLevel: 3.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 35,
        category: 'internal'
    },
    production: {
        name: 'Production',
        description: 'Raw resource production bonus on mined resources.',
        icon: 'assets/images/Skills/production.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'internal'
    },
    stewardship: {
        name: 'Stewardship',
        description: 'Reduces improvement, project, and wonder cost and upkeep.',
        icon: 'assets/images/Skills/stewardship.png',
        perLevel: 2.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 25,
        category: 'internal'
    },
    discipline: {
        name: 'Discipline',
        description: 'Increases military unit max caps and reduces purchase cost.',
        icon: 'assets/images/Skills/discipline.png',
        perLevel: 2.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 25,
        category: 'internal'
    },
    diplomacy: {
        name: 'Diplomacy',
        description: 'Increases maximum allowed treaty length.',
        icon: 'assets/images/Skills/diplomacy.png',
        perLevel: 10,
        unit: '%',
        maxLevels: 10,
        maxValue: 100,
        category: 'foreign'
    },
    assistance: {
        name: 'Assistance',
        description: 'Increases trade and aid amount caps by 50% per level.',
        icon: 'assets/images/Skills/assistance.png',
        perLevel: 50,
        unit: '%',
        maxLevels: 10,
        maxValue: 500,
        category: 'foreign'
    },
    envoys: {
        name: 'Envoys',
        description: 'Increases trade slots and aid slots by 1 each per level (base 1 each).',
        icon: 'assets/images/Skills/envoys.png',
        perLevel: 1,
        unit: '',
        maxLevels: 10,
        maxValue: 10,
        category: 'foreign'
    },
    frugality: {
        name: 'Frugality',
        description: 'Reduces World Bank tax on trade and aid by 2% per level.',
        icon: 'assets/images/Skills/frugality.png',
        perLevel: 2,
        unit: '%',
        maxLevels: 10,
        maxValue: 20,
        category: 'foreign'
    },
    luck: {
        name: 'Luck',
        description: 'Chance to trigger a luck boost on combat actions.',
        icon: 'assets/images/Skills/luck.png',
        perLevel: 3,
        unit: '',
        maxLevels: 10,
        maxValue: 30,
        category: 'passive'
    },
    coach: {
        name: 'Coach',
        description: 'Reduces sports injury chance by 2% and increases fan gain by 2% per level for all sports teams.',
        icon: 'assets/images/Skills/coach.png',
        perLevel: 2,
        unit: '%',
        maxLevels: 10,
        maxValue: 20,
        category: 'passive'
    },
    promoter: {
        name: 'Promoter',
        description: 'Reduces wrestling injury chance by 4.5% and increases fan gain by 3.5% per level.',
        icon: 'assets/images/Skills/promoter.png',
        perLevel: 4.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 45,
        category: 'passive'
    },
    loyalty: {
        name: 'Loyalty',
        description: 'Adds +2.5% extra damage vs Friends/Best Friends and vs Foes/Nemesis per level.',
        icon: 'assets/images/Skills/loyalty.png',
        perLevel: 2.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 25,
        category: 'passive'
    },
    profligacy: {
        name: 'Profligacy',
        description: 'Increases casino max bet limit by 5 per level (payouts scale with bet).',
        icon: 'assets/images/Skills/profligacy.png',
        perLevel: 5,
        unit: '',
        maxLevels: 10,
        maxValue: 50,
        category: 'passive'
    }
};

// ─── Skill level-cost table (index 0 = level 1 cost, sums to 35 over 10 levels)
// Levels cost 1,2,2,3,3,4,4,5,5,6 respectively per level-up
// Cumulative: level 10 = 35 points total per skill; 18 skills × 35 = 630 to max all
// Max 6 skills per 70-level cycle (6 × 35 = 210, leaves 21 points for partials)
// 7 skills maxed (245 points) is mathematically impossible per cycle
var SKILL_COST_TABLE = [1,2,2,3,3,4,4,5,5,6];

// XP growth constants
var XP_GROWTH_FACTOR = 1.025;

// ── Leveling constants ──
// Levels per legendary cycle (70)
var XP_LEVELS_PER_CYCLE = 70;

// Base XP per level
var XP_BASE_PER_LEVEL = 234;

// Tier multiplier for post-70 leveling.
// Levels 1-70: ×1, 71-80: ×2, 81-90: ×4, 91-100: ×8, etc.
// Each block of 10 levels after 70 doubles the multiplier.
function getXPTierMultiplier(level) {
    if (level <= XP_LEVELS_PER_CYCLE) return 1;
    var blocksPast70 = Math.floor((level - 1) / 10) - Math.floor(XP_LEVELS_PER_CYCLE / 10);
    return Math.pow(2, blocksPast70);
}

// ─── PlayerClass ──────────────────────────────────────────────────────────────
class PlayerClass {
    constructor() {
        this.isInitialized = false;

        // ── Identity ─────────────────────────────────────────────────────────
        this.playerId       = null;
        this.username       = '';
        this.email          = '';
        this.joinDate       = null;
        this.lastActive     = null;

        // ── Faction ──────────────────────────────────────────────────────────
        this.factionKey     = null;
        this.factionColor   = null;
        this.factionJoinDate = null;
        this.factionRank    = 'Member';

        // ── Leveling ─────────────────────────────────────────────────────────
        this.level                = 1;
        this.experience           = 0;
        this.totalExperience      = 0;
        this.experienceToNext     = 0;   // computed by calcXpToNext()

        // Legendary prestige
        this.legendaryLevel       = 1;   // starts at 1 (non-legendary), increments on prestige
        this.totalLegendaryLevels = 0;   // how many times they've gone legendary (legendaryLevel - 1)
        this.canGoLegendary       = false; // true only when level >= XP_LEVELS_PER_CYCLE (70)

        // ── Skill points ─────────────────────────────────────────────────────
        // Single unified pool: 3/level + milestone bonuses → 231 total at level 70
        // Max 6 skills per cycle (6 × 35 = 210), leaves 21 points for partials
        this.unallocatedSkillPoints          = 0;
        this.unallocatedLegendarySkillPoints = 0;  // legendary points (+1 per 10 levels after 70, never reset)

        // ── Envoys (skill-based slot counts) ───────────────────────────────────
        // Base: 1 trade slot + 1 aid slot. +1 each per Envoys skill level.
        this.envoysTradeSlots   = 1;
        this.envoysAidSlots     = 1;

        // ── Skills ───────────────────────────────────────────────────────────
        // Each skill entry:
        //   level            : 0-10 normal skill level
        //   legendaryBonusPts: permanent legendary bonus points allocated (never reset)
        //   pointsSpent      : normal points spent on this skill so far
        this.skills = {};

        // ── Statistics ───────────────────────────────────────────────────────
        this.statistics = {
            playTime:             0,
            loginsCount:          0,
            nationsCreated:       0,
            battlesWon:           0,
            battlesLost:          0,
            alliancesFormed:      0,
            territoriesClaimed:   0,
            buildingsConstructed: 0,
            researchCompleted:    0,
            treatiesSigned:       0,
            spyMissions:          0
        };

        // ── Achievements / Titles ────────────────────────────────────────────
        this.achievements = new Set();
        this.titles       = new Set();
        this.currentTitle = null;

        // ── Settings ─────────────────────────────────────────────────────────
        // Canonical account settings (see ensureSettingsDefaults for the
        // lazy migration of legacy saves). Images are NOT settings: the flag
        // lives on nation.flag, culture picks on nation.nationalFood/Water/Pet,
        // and Elite ruler/unit uploads in account.elite.cosmeticPrefs.
        this.settings = {
            notifications: { battles: true, trade: true, diplomacy: true, research: true, general: true },
            ui:            { theme: 'standard',
                              textSize: 'normal', nameFont: 'system',
                              nameColor: '#e9ecec', nameColorAccent: '#a8a8a8',
                              musicEnabled: true, musicVolume: 35,
                              reduceMotion: false,
                              thematicMusic: true,
                              musicThemes: ['war', 'peace'],
                              cardSet: 'white-red',
                              diceType: 'red',
                              diceStyle: 'digits' },
            privacy:       { showOnline: true, allowMessages: true, showStatistics: true, showWarStats: true, showPoliticsStats: true, showCasinoStats: true, showSportsStats: true, showWrestlingStats: true, showSocialStats: true, showOnLeaderboards: true },
            inventoryLayout: { reverseTierOrder: false }
        };

        // ── Active temporary effects ─────────────────────────────────────────
        this.activeEffects = new Map();

        // Bootstrap
        this._initSkills();
        this.experienceToNext = this._calcXpToNext(1);
        this._bindEvents();
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // BOOTSTRAP
    // ═══════════════════════════════════════════════════════════════════════════

    /** Build the skills map from SKILL_DEFS — all zeroed out */
    _initSkills() {
        this.skills = {};
        Object.keys(SKILL_DEFS).forEach(key => {
            this.skills[key] = {
                level:             0,   // current normal level (0-20)
                pointsSpent:       0,   // normal points spent on this skill
                legendaryBonusPts: 0    // permanent legendary bonus points
            };
        });
    }

    /** Initialize / load a player */
    initialize(playerData = {}) {
        this.playerId    = playerData.playerId  || this._generateId();
        this.username    = playerData.username  || 'Player';
        this.email       = playerData.email     || '';
        this.joinDate    = playerData.joinDate  || Date.now();
        this.lastActive  = Date.now();

        if (playerData.level)                this.level                = playerData.level;
        if (playerData.experience)           this.experience           = playerData.experience;
        if (playerData.totalExperience)      this.totalExperience      = playerData.totalExperience;
        if (playerData.legendaryLevel)       this.legendaryLevel       = playerData.legendaryLevel;
        if (playerData.totalLegendaryLevels) this.totalLegendaryLevels = playerData.totalLegendaryLevels;
        if (typeof playerData.unallocatedSkillPoints === 'number')
            this.unallocatedSkillPoints = playerData.unallocatedSkillPoints;
        if (typeof playerData.unallocatedLegendarySkillPoints === 'number')
            this.unallocatedLegendarySkillPoints = playerData.unallocatedLegendarySkillPoints;
        if (playerData.skills)      this._deserializeSkills(playerData.skills);
        if (playerData.statistics)  Object.assign(this.statistics, playerData.statistics);
        if (playerData.achievements) this.achievements = new Set(playerData.achievements);
        if (playerData.titles)       this.titles       = new Set(playerData.titles);

        this.experienceToNext = this._calcXpToNext(this.level);
        this.canGoLegendary   = (this.level >= XP_LEVELS_PER_CYCLE);

        this.statistics.loginsCount++;
        this._awardExperience(50, 'Daily Login'); // small daily reward

        this.isInitialized = true;

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('player_initialized', { player: this.serialize() });
        }
        console.log(`Player '${this.username}' (Level ${this.level}, Legendary ${this.legendaryLevel}) initialized`);
    }

    static create(playerData) {
        if (window.Player && window.Player.isInitialized) {
            console.warn('Player already exists');
            return false;
        }
var p = new PlayerClass();
        p.initialize(playerData);
        window.Player = p;
        return true;
    }

    _bindEvents() {
        EventBus.on(GameEvents.DAY_PASSED,            this._onDayPassed,           this);
        EventBus.on('territory_claimed',              this._onTerritoryClaimed,    this);
        EventBus.on(GameEvents.BUILDING_CONSTRUCTED,  this._onBuildingConstructed, this);
        EventBus.on(GameEvents.RESEARCH_COMPLETED,    this._onResearchCompleted,   this);
        EventBus.on('battle_won',                     this._onBattleWon,           this);
        EventBus.on('battle_lost',                    this._onBattleLost,          this);
        EventBus.on('alliance_formed',                this._onAllianceFormed,      this);
        EventBus.on('treaty_signed',                  this._onTreatySigned,        this);
        EventBus.on('spy_mission_success',            this._onSpyMission,          this);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // XP & LEVELING
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * XP required to go from level N to N+1.
     *   floor( XP_BASE_PER_LEVEL × XP_GROWTH_FACTOR^(N-1) × legendaryLevel × tierMultiplier )
     *   Tier multiplier: ×1 (levels 1–70), ×2 (71–80), ×4 (81–90), ×8 (91–100), doubling every 10 levels after 70
     */
    _calcXpToNext(level) {
        return Math.floor(XP_BASE_PER_LEVEL * Math.pow(XP_GROWTH_FACTOR, level - 1) * this.legendaryLevel * getXPTierMultiplier(level));
    }

    /** Award experience, trigger level-ups */
    _awardExperience(amount, source = 'Unknown') {
        if (amount <= 0) return;
var oldLevel = this.level;

        // Diplomacy skill gives a small XP multiplier (each level = +0.5%)
var diplomacyBonus = 1 + (this.getSkillValue('diplomacy') * 0.05);

        // Intelligence skill adds % XP on all goals/actions
var intelligenceBonus = 1 + this.getSkillValue('intelligence');

        // Relic: Mirror of Selfishness — XP +33%
var relicXpMult = this.relicXpMult || 1;
var finalAmount = Math.floor(amount * diplomacyBonus * intelligenceBonus * relicXpMult);

        this.experience      += finalAmount;
        this.totalExperience += finalAmount;

        // Level-up loop
        // Levels 1–70: award 3 normal skill points per level (+3 at milestones 10,20,30,40,50,60,70)
        // After level 70: no normal skill points
        // Every 10 levels after 70 (80, 90, 100…): award 1 legendary point
        while (this.experience >= this.experienceToNext) {
            this.experience      -= this.experienceToNext;
            this.level           += 1;

            // Award normal skill points only up to level 70
            if (this.level <= XP_LEVELS_PER_CYCLE) {
                this.unallocatedSkillPoints += 3;

                // Bonus skill points at each icon milestone (every 10 levels, up to 70)
                if (this.level % 10 === 0 && this.level <= XP_LEVELS_PER_CYCLE) {
                    this.unallocatedSkillPoints += 3;
                }
            }

            // Award legendary points every 10 levels after 70 (80, 90, 100…)
            if (this.level > XP_LEVELS_PER_CYCLE && this.level % 10 === 0) {
                this.unallocatedLegendarySkillPoints += 1;
                console.log(`⭐ Legendary point at level ${this.level}! Total: ${this.unallocatedLegendarySkillPoints}`);
            }

            this.experienceToNext = this._calcXpToNext(this.level);

            EventBus.emit('player_level_up', {
                newLevel:      this.level,
                skillPoints:   this.unallocatedSkillPoints,
                legendaryLevel: this.legendaryLevel,
                player:        this.serialize()
            });

            console.log(`Level up → ${this.level}  (${this.unallocatedSkillPoints} unspent skill pts, ${this.unallocatedLegendarySkillPoints} legendary pts)`);
        }

        // Flag legendary eligibility
        if (this.level >= XP_LEVELS_PER_CYCLE) {
            this.canGoLegendary = true;
            // Drain any leftover XP so it doesn't roll over automatically
            this.experience = Math.min(this.experience, this.experienceToNext - 1);
        }

        if (this.level > oldLevel) this._checkLevelAchievements();

        EventBus.emit('experience_gained', {
            amount:    finalAmount,
            source,
            newTotal:  this.experience,
            leveledUp: this.level > oldLevel
        });
    }

    /**
     * Public wrapper kept for backward compatibility.
     * External code may call Player.awardExperience() or Player.gainExperience().
     */
    awardExperience(amount, source) { this._awardExperience(amount, source); }
    // Natural order: gainExperience(amount, source)
    gainExperience(amount, source) { this._awardExperience(amount, source); }
    // Deprecated alias: gainExperience(activity, amount) — old callers may use (activity, amount)
    gainExpDeprecated(activity, amount) { this._awardExperience(amount, activity); }

    // Backward-compatible alias: gainExperience(amount, source) — some callers
    // pass (amount, source) instead of (activity, amount).
    gainExp(amount, source) { this._awardExperience(amount, source); }

    // ═══════════════════════════════════════════════════════════════════════════
    // LEGENDARY SYSTEM
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Player voluntarily goes Legendary at level XP_LEVELS_PER_CYCLE (70).
     * Does NOT reset any progress — keeps level, XP, skill levels, and points.
     * Increments legendaryLevel and awards +1 permanent legendary skill point.
     * After level 70, continue leveling; every 10 levels grants another legendary point.
     */
    goLegendary() {
        if (!this.canGoLegendary) {
            console.warn(`Cannot go legendary — must be level ${XP_LEVELS_PER_CYCLE} first.`);
            return false;
        }

        this.legendaryLevel           += 1;
        this.totalLegendaryLevels     += 1;
        this.unallocatedLegendarySkillPoints += 1; // +1 permanent legendary point per cycle

        // Recalculate XP curve with new legendaryLevel multiplier
        this.experienceToNext = this._calcXpToNext(this.level);

        EventBus.emit('player_went_legendary', {
            legendaryLevel: this.legendaryLevel,
            legendarySkillPts: this.unallocatedLegendarySkillPoints,
            player: this.serialize()
        });

        // Check legendary awards
        if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this);

        console.log(`⭐ LEGENDARY LEVEL ${this.legendaryLevel}! +1 legendary skill point.`);
        return true;
    }

    /**
     * Get the level badge icon path for a given level (1-70).
     * Tier order: Iron(1-10), Bronze(11-20), Silver(21-30), Gold(31-40),
     * Frost(41-50), Crystal(51-60), Amethyst(61-70).
     */
    getLevelIconPath(level = this.level) {
var tiers = ["iron", "bronze", "silver", "gold", "frost", "crystal", "amethyst"];
var tierIndex = Math.min(6, Math.floor((level - 1) / 10));
var tier = tiers[tierIndex];
var levelInTier = ((level - 1) % 10) + 1;
        return `assets/images/Levels/${tier}/badge_${tier}_${String(levelInTier).padStart(2, '0')}.png`;
    }

    /**
     * Get the rank icon path for a given legendary count.
     * 0 → no rank icon; 1st legendary → Rank/1.png, etc.
     * Clamped to available Rank images (1-48).
     */
    getRankIconPath(totalLegendaryLevels = this.totalLegendaryLevels) {
var rank = Math.min(48, Math.max(1, totalLegendaryLevels));
        return `assets/images/Rank/${rank}.png`;
    }

    /**
     * Get the tier name for a given level.
     */
    getTierForLevel(level = this.level) {
var tiers = ["iron", "bronze", "silver", "gold", "frost", "crystal", "amethyst"];
        return tiers[Math.min(6, Math.floor((level - 1) / 10))];
    }

    /**
     * Allocate a LEGENDARY bonus point to a skill (permanent, survives resets).
     * Each point gives the same boost as one normal skill level.
     */
    allocateLegendaryPoint(skillKey) {
        if (!this.skills[skillKey]) {
            console.error(`Unknown skill: ${skillKey}`); return false;
        }
        if (this.unallocatedLegendarySkillPoints <= 0) {
            console.error('No legendary skill points available.'); return false;
        }

        this.skills[skillKey].legendaryBonusPts += 1;
        this.unallocatedLegendarySkillPoints    -= 1;

        EventBus.emit('legendary_skill_allocated', {
            skill:         skillKey,
            bonusPts:      this.skills[skillKey].legendaryBonusPts,
            remaining:     this.unallocatedLegendarySkillPoints
        });

        console.log(`Legendary point → ${skillKey} (${this.skills[skillKey].legendaryBonusPts} total legendary pts)`);
        return true;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SKILL POINT ALLOCATION
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Spend normal skill points to raise a skill by one level.
     * Cost is taken from SKILL_COST_TABLE[currentLevel].
     * Returns true on success.
     */
    allocateSkillPoint(skillKey) {
var skill     = this.skills[skillKey];
var def       = SKILL_DEFS[skillKey];

        if (!skill || !def) {
            console.error(`Unknown skill: ${skillKey}`); return false;
        }
        if (skill.level >= def.maxLevels) {
            console.warn(`${def.name} is already at max level (${def.maxLevels}).`); return false;
        }
var cost = SKILL_COST_TABLE[skill.level]; // cost to go from current level to next
        if (this.unallocatedSkillPoints < cost) {
            console.warn(`Need ${cost} skill pts to upgrade ${def.name}, have ${this.unallocatedSkillPoints}.`);
            return false;
        }

        this.unallocatedSkillPoints -= cost;
        skill.pointsSpent           += cost;
        skill.level                 += 1;

        // Check skill max awards
        if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this);

        EventBus.emit('skill_upgraded', {
            skill:       skillKey,
            newLevel:    skill.level,
            cost,
            remaining:   this.unallocatedSkillPoints,
            value:       this.getSkillValue(skillKey)
        });

        console.log(`${def.name} → level ${skill.level}  (cost ${cost} pts, ${this.unallocatedSkillPoints} remaining)`);
        return true;
    }

    /**
     * Points required to level a skill from its current level to next.
     * Returns null if already maxed.
     */
    skillUpgradeCost(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return null;
        if (skill.level >= def.maxLevels) return null;
        return SKILL_COST_TABLE[skill.level];
    }

    /**
     * Points remaining to max out a skill from current level.
     */
    skillPointsToMax(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return 0;
var total = 0;
        for (let lvl = skill.level; lvl < def.maxLevels; lvl++) {
            total += SKILL_COST_TABLE[lvl];
        }
        return total;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SKILL VALUE QUERIES
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Returns the TOTAL effective value of a skill (normal levels + legendary bonus pts).
     * For flat skills (attack, defense, etc.) this is a number.
     * For % skills this is a decimal (e.g. 0.15 = 15%).
     */
    getSkillValue(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return 0;
var totalLevels = skill.level + skill.legendaryBonusPts;
var raw = totalLevels * def.perLevel;

        return def.unit === '%' ? raw / 100 : raw;
    }

    /**
     * Returns the raw display value (e.g. "15%" or "750") for the UI.
     */
    getSkillDisplayValue(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return '—';
var totalLevels = skill.level + skill.legendaryBonusPts;
var raw         = totalLevels * def.perLevel;

        return def.unit === '%' ? `${raw}%` : `${raw}`;
    }

    /**
     * Backward-compatible accessor used by Nation.js and other systems.
     * Returns a 0..1 multiplier bonus (0 = no bonus, 0.5 = +50%).
     */
    getSkillBonus(skillKey) {
        // Map old skill names to new ones
var aliasMap = {
            diplomacy:    'diplomacy',
            economics:    'taxation',
            warfare:      'attack'
            // energy, intuition, evade, criticalDamage, criticalChance, block removed
        };
var resolved = aliasMap[skillKey.toLowerCase()] || skillKey.toLowerCase();
        return this.getSkillValue(resolved);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // NATION MECHANIC INTEGRATION
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Apply all relevant skill bonuses to a nation's computed stats.
     * Called by Nation whenever stats are recalculated.
     *
     * NOTE: Taxation is intentionally NOT applied here — Nation.calculateEconomy()
     * already adds the skill bonus to taxRate before this runs. Applying it again
     * here would cause a double-application on every day turn.
     */
    applyToNation(nation) {
        if (!nation) return;

        // Attack / Defense boost military strength
var attackVal  = this.getSkillValue('attack');
var defenseVal = this.getSkillValue('defense');
        nation.militaryStrength = (nation.militaryStrength || 0) + attackVal + defenseVal;

        // Diplomacy improves relations (reputation bonus kept as secondary effect)
        nation.reputationBonus = (nation.reputationBonus || 0) + Math.round(this.getSkillValue('diplomacy') * 100);

        // Intelligence stored for XP/tech literacy (applied in calculateEconomy / calculateLiteracy)
        nation.intelligenceBonus = this.getSkillValue('intelligence');

        // Luck stored for event system (probabilistic boost checked per-action)
        nation.luckBonus = this.getSkillValue('luck');

        // Discipline increases military unit max caps
var disciplineVal = this.getSkillValue('discipline');
        if (disciplineVal > 0) {
            nation.disciplineUnitCapBonus = (nation.disciplineUnitCapBonus || 0) + disciplineVal;
        }

        // Production bonus stored for resource system
var productionVal = this.getSkillValue('production');
        if (productionVal > 0) {
            nation.productionBonus = (nation.productionBonus || 0) + productionVal;
        }

        // ── Equipment production bonus (per-resource, applied in resource-system) ──
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(nation) || {};
        if (equipBonus.production) {
            nation.equipmentProductionBonus = (nation.equipmentProductionBonus || 0) + equipBonus.production;
        }
        // Equipment taxation bonus (applied in NationSystem.calculateEconomy)
        if (equipBonus.taxation) {
            nation.equipmentTaxationBonus = (nation.equipmentTaxationBonus || 0) + equipBonus.taxation;
        }

        // ── Equipment resource bonus from protective sets ──
var equipResourceBonus = window.EquipmentSystem?.getResourceBonus?.(nation) || {};
        for (const [resourceKey, percentBonus] of Object.entries(equipResourceBonus)) {
            nation.equipmentResourceBonus = nation.equipmentResourceBonus || {};
            nation.equipmentResourceBonus[resourceKey] = (nation.equipmentResourceBonus[resourceKey] || 0) + percentBonus / 100;
        }

        // ── Equipment clothing set stat bonus ──
var equipStatBonus = window.EquipmentSystem?.getClothingStatBonus?.(nation) || {};
        for (const [statKey, percentBonus] of Object.entries(equipStatBonus)) {
            // Apply clothing set stat bonus to nation
            nation.equipmentStatBonus = nation.equipmentStatBonus || {};
            nation.equipmentStatBonus[statKey] = (nation.equipmentStatBonus[statKey] || 0) + percentBonus / 100;
        }

        // Stewardship bonus stored for building/project/wonder cost reduction
var stewardshipVal = this.getSkillValue('stewardship');
        if (stewardshipVal > 0) {
            nation.stewardshipCostReduction = (nation.stewardshipCostReduction || 0) + stewardshipVal;
        }

        // Assistance bonus for trade/aid amount caps
var assistanceVal = this.getSkillValue('assistance');
        if (assistanceVal > 0) {
            nation.assistanceBonus = (nation.assistanceBonus || 0) + assistanceVal;
        }

        // Frugality bonus for World Bank tax reduction
var frugalityVal = this.getSkillValue('frugality');
        if (frugalityVal > 0) {
            nation.frugalityBonus = (nation.frugalityBonus || 0) + frugalityVal;
        }

        // Envoys bonus for slot counts
var envoysVal = this.getSkillValue('envoys');
        if (envoysVal > 0) {
            nation.envoysTradeSlots = (nation.envoysTradeSlots || 1) + Math.floor(envoysVal);
            nation.envoysAidSlots   = (nation.envoysAidSlots   || 1) + Math.floor(envoysVal);
        }

        // Coach bonus for sports injury/fans
var coachVal = this.getSkillValue('coach');
        if (coachVal > 0) {
            nation.coachBonus = (nation.coachBonus || 0) + coachVal;
        }

        // Promoter bonus for wrestling injury/fans
var promoterVal = this.getSkillValue('promoter');
        if (promoterVal > 0) {
            nation.promoterBonus = (nation.promoterBonus || 0) + promoterVal;
        }

        // Loyalty bonus for damage vs friend/foe
var loyaltyVal = this.getSkillValue('loyalty');
        if (loyaltyVal > 0) {
            nation.loyaltyBonus = (nation.loyaltyBonus || 0) + loyaltyVal;
        }

        // Profligacy bonus for casino max bet
var profligacyVal = this.getSkillValue('profligacy');
        if (profligacyVal > 0) {
            nation.profligacyBonus = (nation.profligacyBonus || 0) + profligacyVal;
        }
    }

    /**
     * Combat damage calculation helper (used by battle / military systems).
     * Returns { damage, isCrit, isParried, isMiss, evaded }
     *
     * Combat flow:
     * 1. Aim determines hit/miss (misses cannot crit)
     * 2. Crit chance determines if hit is critical
     * 3. Crit damage rolls between 1x and (1 + critDamageMax) on crit
     * 4. Luck: chance (luck/100) to apply a (luck/100)% boost to damage
     */
    calcCombatResult(baseDamage) {
var attack       = this.getSkillValue('attack');
var critSkill    = this.getSkillValue('critical'); // 0..1 (chance)
var critLevel    = this.skills.critical ? this.skills.critical.level + this.skills.critical.legendaryBonusPts : 0;
var critDamageMax = critLevel * 0.30; // 30% damage per level, max 300%
var aimBonus     = this.getSkillValue('aim');             // 0..1
var luck         = this.getSkillValue('luck');            // 0..1 flat (0-30)

        // Food/water consumable bonuses
var critChanceBoost = window.Nation?.nationStats?.criticalChanceBoost || 0;
var critDamageBoost = window.Nation?.nationStats?.criticalDamageBoost || 0;

        // ── Equipment bonuses ──────────────────────────────────────────
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(window.Nation) || {};
var equipAttack = equipBonus.attack || 0;
var equipCrit = equipBonus.critical || 0;
var equipAim = equipBonus.aim || 0;

        // Hit check (aim reduces miss rate) — include equipment aim
var hitRoll = Math.random();
var hitThreshold = Math.max(0.05, 0.25 - aimBonus - equipAim);
        if (hitRoll < hitThreshold) {
            return { damage: 0, isCrit: false, isParried: false, isMiss: true, evaded: false };
        }
var damage = baseDamage + attack + equipAttack;

        // Apply military morale from nation stats
        if (window.Nation?.nationStats?.militaryMorale) {
            damage *= window.Nation.nationStats.militaryMorale;
        }

        // Apply improvement bonuses based on unit type
        if (window.Nation?.improvementEffects) {
var effects = window.Nation.improvementEffects;
var militaryBonus = 1.0;
            if (effects.soldierEffectiveness) militaryBonus += effects.soldierEffectiveness * 0.25;
            if (effects.tankEffectiveness) militaryBonus += effects.tankEffectiveness * 0.25;
            if (effects.aircraftEffectiveness) militaryBonus += effects.aircraftEffectiveness * 0.25;
            if (effects.shipEffectiveness) militaryBonus += effects.shipEffectiveness * 0.25;
            damage *= militaryBonus;
        }

        // Critical hit roll — include equipment crit chance + consumable boost
var totalCritChance = critSkill + equipCrit + critChanceBoost;
var critRoll = Math.random();
var isCrit   = critRoll < totalCritChance;

        if (isCrit) {
            // Roll-based crit damage: between 1x and (1 + critDamageMax) total multiplier
            // Equipment crit also adds to damage multiplier
var totalCritDamageMax = critDamageMax + equipCrit + critDamageBoost;
var critMultiplier = 1 + (Math.random() * totalCritDamageMax);
            damage *= critMultiplier;
        }

        // Luck: chance-to-trigger boost — include equipment luck
var totalLuck = luck + (equipBonus.luck || 0);
        if (totalLuck > 0 && Math.random() < totalLuck / 100) {
            damage *= (1 + totalLuck / 100);
        }

        return { damage: Math.floor(damage), isCrit, isParried: false, isMiss: false, evaded: false };
    }

    /**
     * Defense calculation helper (used by battle / military systems).
     * Returns { reduced, blocked, parried, evaded, counterDamage }
     *
     * Defense flow:
     * 1. Defense value always subtracts from incoming damage
     * 2. Parry: chance to reflect damage back at attacker; block amount = % of Defense
     * 3. Critical applies to parry reflections
     */
    calcDefenseResult(incomingDamage) {
var defense = this.getSkillValue('defense');
var parryLevel = this.skills.parry ? this.skills.parry.level + this.skills.parry.legendaryBonusPts : 0;
var parryChance = parryLevel * 0.05; // 5% per level, max 50%
var parryBlockPct = parryLevel * 0.075; // 7.5% of Defense per level, max 75% of Defense
var luck = this.getSkillValue('luck');

        // Food/water consumable bonuses
var parryChanceBoost = window.Nation?.nationStats?.parryChanceBoost || 0;
var parryBlockBoost = window.Nation?.nationStats?.parryBlockBoost || 0;

        // ── Equipment bonuses ──────────────────────────────────────────
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(window.Nation) || {};
var equipDefense = equipBonus.defense || 0;
var equipLuck = equipBonus.luck || 0;

        // Parry check — include equipment parry/block and luck + consumable boosts
var parryRoll = Math.random();
var totalParryChance = Math.min(0.80, parryChance + parryChanceBoost + (equipBonus.block || 0) + (equipBonus.parry || 0) + (luck + equipLuck) * 0.005);
var parried = parryRoll < totalParryChance;

        // Base damage reduction from Defense skill
var reduction = defense + equipDefense;

        var counterDamage = 0;
        if (parried) {
            // Block amount = % of Defense + consumable boost
            var blockAmount = Math.floor(defense * (parryBlockPct + parryBlockBoost));
            reduction += blockAmount;

            // If block/parry amount exceeds incoming damage, 100% reflected back
            if (blockAmount >= incomingDamage) {
                counterDamage = incomingDamage; // Full reflect
            } else {
                // Remainder is reflected back
                counterDamage = Math.max(0, incomingDamage - reduction);
            }

            // Critical can apply to parry reflections
var critSkill = this.getSkillValue('critical');
var critLevel2 = this.skills.critical ? this.skills.critical.level + this.skills.critical.legendaryBonusPts : 0;
var critDamageMax2 = critLevel2 * 0.30;
            if (counterDamage > 0 && Math.random() < critSkill) {
                var critMult2 = 1 + (Math.random() * critDamageMax2);
                counterDamage = Math.floor(counterDamage * critMult2);
            }
        }

        return {
            reduced: Math.max(0, incomingDamage - reduction),
            blocked: parried,
            parried,
            evaded: false,
            counterDamage
        };
    }

    /**
     * Get Loyalty damage multiplier based on relationship.
     * Returns 1 + loyaltyBonus for Friends/Best Friends AND Foes/Nemesis.
     * relationship values: 'bestFriend', 'friend', 'neutral', 'foe', 'nemesis'
     */
    getLoyaltyMultiplier(relationship) {
        var loyaltyVal = this.getSkillValue('loyalty');
        if (loyaltyVal <= 0) return 1;
        if (relationship === 'bestFriend' || relationship === 'friend' ||
            relationship === 'foe' || relationship === 'nemesis') {
            return 1 + loyaltyVal;
        }
        return 1;
    }

    // ═════════════════════════════════════════════════════════════════════════════
    // EXPERIENCE EVENT HANDLERS
    // ═══════════════════════════════════════════════════════════════════════════

    _onDayPassed()            { this.statistics.playTime++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onTerritoryClaimed()     { this._awardExperience(500, 'Territory Claimed');    this.statistics.territoriesClaimed++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onBuildingConstructed()  { this._awardExperience(150, 'Building Constructed'); this.statistics.buildingsConstructed++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onResearchCompleted()    { this._awardExperience(300, 'Research Completed');   this.statistics.researchCompleted++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onBattleWon()            { this._awardExperience(1000,'Battle Won');           this.statistics.battlesWon++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onBattleLost()           { this._awardExperience(250, 'Battle Lost');          this.statistics.battlesLost++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onAllianceFormed()       { this._awardExperience(750, 'Alliance Formed');      this.statistics.alliancesFormed++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onTreatySigned()         { this._awardExperience(400, 'Treaty Signed');        this.statistics.treatiesSigned++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onSpyMission()           { this._awardExperience(200, 'Spy Mission Success');  this.statistics.spyMissions++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }

    // ═══════════════════════════════════════════════════════════════════════════
    // ACHIEVEMENTS
    // ═══════════════════════════════════════════════════════════════════════════

    _checkLevelAchievements() {
var milestones = [
            { level: 10,  id: 'level_10',  name: 'Rising Star',        desc: 'Reach level 10' },
            { level: 25,  id: 'level_25',  name: 'Experienced Leader', desc: 'Reach level 25' },
            { level: 50,  id: 'level_50',  name: 'Veteran Ruler',      desc: 'Reach level 50' },
            { level: 70,  id: 'level_70',  name: 'Legendary Ready',    desc: 'Reach level 70 — You may now go Legendary!' },
            { level: 75,  id: 'level_75',  name: 'Master Strategist',  desc: 'Reach level 75' }
        ];
        milestones.forEach(m => {
            if (this.level >= m.level && !this.achievements.has(m.id)) {
                this.achievements.add(m.id);
                EventBus.emit('achievement_unlocked', { achievement: m, player: this.serialize() });
                console.log(`🏆 Achievement: ${m.name}`);
            }
        });
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // UTILITIES
    // ═══════════════════════════════════════════════════════════════════════════

    _generateId() {
        return 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    getOverview() {
        return {
            basic: {
                playerId:           this.playerId,
                username:           this.username,
                level:              this.level,
                experience:         this.experience,
                experienceToNext:   this.experienceToNext,
                legendaryLevel:     this.legendaryLevel,
                canGoLegendary:     this.canGoLegendary,
                joinDate:           this.joinDate,
                lastActive:         this.lastActive
            },
            skillPoints: {
                normal:    this.unallocatedSkillPoints,
                legendary: this.unallocatedLegendarySkillPoints
            },
            skills: Object.entries(this.skills).map(([key, s]) => ({
                key,
                name:           SKILL_DEFS[key].name,
                icon:           SKILL_DEFS[key].icon,
                level:          s.level,
                maxLevels:      SKILL_DEFS[key].maxLevels,
                legendaryPts:   s.legendaryBonusPts,
                displayValue:   this.getSkillDisplayValue(key),
                upgradeCost:    this.skillUpgradeCost(key),
                ptsToMax:       this.skillPointsToMax(key)
            })),
            statistics:   { ...this.statistics },
            achievements: this.achievements.size,
            activeEffects: this.activeEffects.size
        };
    }

    updateLastActive() { this.lastActive = Date.now(); }

    // ── Active temporary effects ──────────────────────────────────────────────
    addActiveEffect(effectId, effect) {
        this.activeEffects.set(effectId, { ...effect, startTime: Date.now() });
        EventBus.emit('effect_applied', { effectId, effect });
    }

    removeActiveEffect(effectId) {
var removed = this.activeEffects.delete(effectId);
        if (removed) EventBus.emit('effect_removed', { effectId });
        return removed;
    }

    updateActiveEffects() {
var now = Date.now();
        for (const [id, effect] of this.activeEffects.entries()) {
            if (effect.duration && now - effect.startTime >= effect.duration) {
                this.removeActiveEffect(id);
            }
        }
    }

    // ── Faction helpers ───────────────────────────────────────────────────────
    joinFaction(factionKey, factionColor) {
        if (this.factionKey) return false;
        this.factionKey      = factionKey;
        this.factionColor    = factionColor;
        this.factionJoinDate = Date.now();
        this.factionRank     = 'Member';
        this._awardExperience(25, 'Faction Joined');
        EventBus.emit('faction_joined', { player: this.username, factionKey, factionColor });
        return true;
    }

    leaveFaction() {
        if (!this.factionKey) return false;
var old = this.factionKey;
        this.factionKey = this.factionColor = this.factionJoinDate = this.factionRank = null;
        EventBus.emit('faction_left', { player: this.username, oldFactionKey: old });
        return true;
    }

    getFactionInfo() {
        if (!this.factionKey) return null;
        return {
            key:             this.factionKey,
            color:           this.factionColor,
            joinDate:        this.factionJoinDate,
            rank:            this.factionRank,
            daysSinceJoined: Math.floor((Date.now() - this.factionJoinDate) / 86400000)
        };
    }

    canVoteInFaction() {
        return !!this.factionKey &&
               !!this.factionJoinDate &&
               (Date.now() - this.factionJoinDate) >= 86400000; // 24 h
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SERIALIZE / DESERIALIZE
    // ═══════════════════════════════════════════════════════════════════════════

    _serializeSkills() {
var out = {};
        Object.entries(this.skills).forEach(([key, s]) => {
            out[key] = {
                level:             s.level,
                pointsSpent:       s.pointsSpent,
                legendaryBonusPts: s.legendaryBonusPts
            };
        });
        return out;
    }

    _deserializeSkills(data) {
        Object.entries(data).forEach(([key, saved]) => {
            if (this.skills[key]) Object.assign(this.skills[key], saved);
        });
    }

    // Keep old names as aliases for any external save/load code
    serializeSkills()           { return this._serializeSkills(); }
    deserializeSkills(data)     { this._deserializeSkills(data); }

    serialize() {
        return {
            playerId:                       this.playerId,
            username:                       this.username,
            email:                          this.email,
            joinDate:                       this.joinDate,
            lastActive:                     this.lastActive,
            factionKey:                     this.factionKey,
            factionColor:                   this.factionColor,
            factionJoinDate:                this.factionJoinDate,
            factionRank:                    this.factionRank,
            level:                          this.level,
            experience:                     this.experience,
            totalExperience:                this.totalExperience,
            legendaryLevel:                 this.legendaryLevel,
            totalLegendaryLevels:           this.totalLegendaryLevels,
            canGoLegendary:                 this.canGoLegendary,
            unallocatedSkillPoints:         this.unallocatedSkillPoints,
            unallocatedLegendarySkillPoints: this.unallocatedLegendarySkillPoints,
            skills:                         this._serializeSkills(),
            statistics:                     { ...this.statistics },
            achievements:                   Array.from(this.achievements),
            titles:                         Array.from(this.titles),
            currentTitle:                   this.currentTitle,
            settings:                       { ...this.settings },
            activeEffects:                  Object.fromEntries(this.activeEffects)
        };
    }

    deserialize(data) {
        Object.keys(data).forEach(key => {
            if (key === 'achievements' || key === 'titles') {
                this[key] = new Set(data[key]);
            } else if (key === 'activeEffects') {
                this[key] = new Map(Object.entries(data[key]));
            } else if (key === 'skills') {
                this._deserializeSkills(data[key]);
            } else if (typeof data[key] === 'object' && data[key] !== null && !Array.isArray(data[key])) {
                this[key] = { ...data[key] };
            } else {
                this[key] = data[key];
            }
        });
        this.experienceToNext = this._calcXpToNext(this.level);
        this.canGoLegendary   = (this.level >= XP_LEVELS_PER_CYCLE);
        this.isInitialized    = true;
        EventBus.emit('player_loaded', { player: this.serialize() });
    }

    destroy() {
        EventBus.off(GameEvents.DAY_PASSED,           this._onDayPassed,           this);
        EventBus.off('territory_claimed',             this._onTerritoryClaimed,    this);
        EventBus.off(GameEvents.BUILDING_CONSTRUCTED, this._onBuildingConstructed, this);
        EventBus.off(GameEvents.RESEARCH_COMPLETED,   this._onResearchCompleted,   this);
        EventBus.off('battle_won',                    this._onBattleWon,           this);
        EventBus.off('battle_lost',                   this._onBattleLost,          this);
        EventBus.off('alliance_formed',               this._onAllianceFormed,      this);
        EventBus.off('treaty_signed',                 this._onTreatySigned,        this);
        EventBus.off('spy_mission_success',           this._onSpyMission,          this);
        this.isInitialized = false;
    }
}

// ─── Globals ──────────────────────────────────────────────────────────────────

// Expose skill definitions and cost table for UI components. Guarded so the
// server can require() this module in Node (settings migration lives here)
// while the browser sandbox still gets its globals.
if (typeof window !== 'undefined') {
  window.SKILL_DEFS       = SKILL_DEFS;
  window.SKILL_COST_TABLE = SKILL_COST_TABLE;
  window.XP_GROWTH_FACTOR = XP_GROWTH_FACTOR;
  window.XP_BASE_PER_LEVEL = XP_BASE_PER_LEVEL;
  window.XP_LEVELS_PER_CYCLE = XP_LEVELS_PER_CYCLE;

  // Expose class so other systems (e.g. AI nations) can instantiate new instances
  window.PlayerClass = PlayerClass;
}

// Create the singleton (replaced when a real player is loaded / created).
// Skipped under plain Node require() (no EventBus/browser sandbox) so the
// server can import ensureSettingsDefaults without instantiating the class.
var Player = (typeof window !== 'undefined' && typeof EventBus !== 'undefined') ? new PlayerClass() : null;

function ensureSettingsDefaults(player) {
  if (!player) return player;
  player.settings = player.settings || {};
  const s = player.settings;
  s.notifications = Object.assign({ 
    battles: true, 
    trade: true, 
    diplomacy: true, 
    research: true, 
    general: true,
    // New comprehensive notification types
    warDeclared: true,
    warRoundEnd: true,
    warEnded: true,
    treatyProposed: true,
    treatyDecided: true,
    aidReceived: true,
    aidDecided: true,
    situationSpawned: true,
    situationResolved: true,
    researchCompleted: true,
    electionEvent: true,
    allianceEvent: true,
    messageReceived: true,
    // Per-type channel toggles (In-Game, Discord)
    channels: {
      warDeclared:       { inGame: true, discord: true },
      warRoundEnd:       { inGame: true, discord: false },
      warEnded:          { inGame: true, discord: true },
      treatyProposed:    { inGame: true, discord: true },
      treatyDecided:     { inGame: true, discord: true },
      aidReceived:       { inGame: true, discord: false },
      aidDecided:        { inGame: true, discord: false },
      situationSpawned:  { inGame: true, discord: false },
      situationResolved: { inGame: true, discord: false },
      researchCompleted: { inGame: true, discord: false },
      electionEvent:     { inGame: true, discord: false },
      allianceEvent:     { inGame: true, discord: true },
      messageReceived:   { inGame: true, discord: false },
    }
  }, s.notifications || {});
  s.privacy = Object.assign({ showOnline: true, allowMessages: true, showStatistics: true, showWarStats: true, showPoliticsStats: true, showCasinoStats: true, showSportsStats: true, showWrestlingStats: true, showSocialStats: true, showOnLeaderboards: true }, s.privacy || {});
  s.ui = Object.assign({ theme: 'standard', textSize: 'normal', nameFont: 'system', nameColor: '#e9ecec', nameColorAccent: '#a8a8a8', musicEnabled: true, musicVolume: 35, cardSet: 'white-red', diceType: 'red', diceStyle: 'digits', reduceMotion: false, thematicMusic: true, musicThemes: ['war', 'peace'] }, s.ui || {});

  // Canonical musicVolume is an integer 0–100. Legacy modal saves stored a
  // 0–1 float; migrate fractional values only (integers 0–100 are canonical,
  // and an integer 1 means 1%, not 100%).
  if (typeof s.ui.musicVolume === 'number' && s.ui.musicVolume <= 1 && !Number.isInteger(s.ui.musicVolume)) {
    s.ui.musicVolume = Math.round(s.ui.musicVolume * 100);
  }
  if (typeof s.ui.musicVolume === 'number') {
    s.ui.musicVolume = Math.max(0, Math.min(100, Math.round(s.ui.musicVolume)));
  } else {
    s.ui.musicVolume = 35;
  }

  // Legacy dice vocab: casino diceSet/diceColor ∈ {red,blue,green,gold,
  // silver,obsidian} have no asset folders for gold/silver/obsidian; map to
  // the nearest diceType ∈ assets/images/Dice/ color folders.
  const LEGACY_DICE_COLOR = { gold: 'yellow', silver: 'white', obsidian: 'black' };
  const DICE_TYPES = ['white', 'black', 'blue', 'green', 'purple', 'red', 'yellow'];
  const legacyDice = s.ui.diceType || s.ui.diceColor || s.ui.diceSet;
  if (legacyDice) {
    const mapped = LEGACY_DICE_COLOR[legacyDice] || legacyDice;
    s.ui.diceType = DICE_TYPES.includes(mapped) ? mapped : 'red';
  }
  delete s.ui.diceColor;
  delete s.ui.diceSet;
  if (s.ui.diceStyle === 'numbers') s.ui.diceStyle = 'digits';
  if (s.ui.diceStyle !== 'dots' && s.ui.diceStyle !== 'digits') s.ui.diceStyle = 'digits';

  // Legacy modal card sets were TitleCase; canonical server vocab is lowercase.
  const LEGACY_CARD_SETS = {
    'Classic': 'classic', 'Dark': 'dark', 'Light': 'light', 'Artistic': 'artistic',
    'Off-White': 'off-white', 'White & Red tinted': 'white-red', 'White & Red Tinted': 'white-red',
  };
  if (LEGACY_CARD_SETS[s.ui.cardSet]) s.ui.cardSet = LEGACY_CARD_SETS[s.ui.cardSet];
  const CARD_SETS = ['artistic', 'classic', 'dark', 'light', 'off-white', 'white-red'];
  if (!CARD_SETS.includes(s.ui.cardSet)) s.ui.cardSet = 'white-red';

  // Dead/zombie keys from retired settings surfaces: flag/culture images were
  // URL strings read by nobody (nation.flag + nation.national* are canonical),
  // and mapZoom/showTutorial were never wired to state. Drop them lazily so
  // legacy saves clean up on the next settings write without a save rewrite.
  delete s.ui.flagImage;
  delete s.ui.nationalFood;
  delete s.ui.nationalWater;
  delete s.ui.nationalPet;
  delete s.ui.mapZoom;
  delete s.ui.showTutorial;
  delete s.customImages;

  s.inventoryLayout = s.inventoryLayout || {};
  if (typeof s.inventoryLayout.reverseTierOrder !== 'boolean') s.inventoryLayout.reverseTierOrder = false;
  if (!s.inventoryLayout.categoryOrder || typeof s.inventoryLayout.categoryOrder !== 'object' || Array.isArray(s.inventoryLayout.categoryOrder)) {
    s.inventoryLayout.categoryOrder = {};
  }
  return player;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PlayerClass, Player, SKILL_DEFS, SKILL_COST_TABLE, XP_GROWTH_FACTOR, XP_BASE_PER_LEVEL, XP_LEVELS_PER_CYCLE, ensureSettingsDefaults };
}



=======
/**
 * Player Entity — Progression, Skills, and Legendary System
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * ── LEVELING ──────────────────────────────────────────────────────────────────
 *   • 70 levels per "legendary cycle"
 *   • XP to advance from level N to N+1:
 *       floor( XP_BASE_PER_LEVEL × XP_GROWTH_FACTOR^(N-1) × legendaryLevel × tierMultiplier )
 *     where tierMultiplier scales post-70: ×2 (71–80), ×4 (81–90), ×8 (91–100), doubling every 10 levels
 *   • At level 70 the player keeps all progress (no skill reset). Continue leveling
 *     past 70; every 10 levels after 70 grants 1 permanent legendary point.
 *
 * ── SKILL POINTS ──────────────────────────────────────────────────────────────
 *   • Single unified pool. Start at 0 unallocated skill points
 *   • Gain 3 skill points per level → 210 total at level 70
 *   • +3 bonus skill points at each milestone (levels 10, 20, 30, 40, 50, 60, 70) → +21 total
 *   • Total spendable pool per cycle: 231 points
 *   • Can max exactly 6 of 18 skills (6 × 35 = 210) with 21 left for partials
 *   • 7 skills maxed (245 points) is mathematically impossible per cycle
 *
 * ── SKILL COST TABLE (per-skill, 10 levels, total = 35 points) ────────────────
 *   Level:  1   2   3   4   5   6   7   8   9  10
 *   Cost:   1   2   2   3   3   4   4   5   5   6
 *   Total:                        35
 *
 * ── 18 SKILLS ─────────────────────────────────────────────────────────────────
 *   Icons: assets/images/Skills/<skill-name>.png
 *
 *   Combat (5):
 *   Attack          +75  flat per level   (max  750)  Raw damage          [attack.png]
 *   Aim             +5%   per level       (max  50%)  Hit accuracy        [aim.png]
 *   Critical        +5% chance + +30% dmg (max 50%/300%) Crit chance+damage [critical.png]
 *   Defense         +75  flat per level   (max  750)  Flat damage reduction [defense.png]
 *   Parry           +5% reflect + 7.5% block (max 50%/75%) Block+Parry merged [parry.png]
 *
 *   Internal (4):
 *   Taxation        +3.5% per level       (max  35%)  Tax rate on citizen income [taxation.png]
 *   Production      +5%   per level       (max  50%)  Raw resource production [production.png]
 *   Stewardship     +2.5% per level       (max  25%)  Build/upkeep cost reduction [stewardship.png]
 *   Discipline      +2.5% per level       (max  25%)  Unit caps / cost reduction [discipline.png]
 *
 *   Foreign (4):
 *   Diplomacy       +10% per level        (max 100%)  Treaty length multiplier [diplomacy.png]
 *   Assistance      +50% per level        (max 500%)  Trade & Aid amount caps multiplier [assistance.png]
 *   Envoys          +1 trade slot +1 aid slot (max 11/11) Slot count increase   [envoys.png]
 *   Frugality       -2%   per level       (max -20%)  World Bank tax reduction  [frugality.png]
 *
 *   Passive (5):
 *   Luck            +3   flat per level   (max   30)  Chance-to-trigger luck boost [luck.png]
 *   Coach           -2% injury + +2% fans per level   (max 20%/20%) All sports teams [coach.png]
 *   Promoter        -4.5% injury + +3.5% fans per level (max 45%/35%) Wrestling   [promoter.png]
 *   Loyalty         +2.5% damage vs Friend/Foe per level (max 25%/25%)             [loyalty.png]
 *   Profligacy      +5   flat per level       (max   50)  Casino max bet increase [profligacy.png]
 *
 * Removed: Energy, Intuition, Evade, Critical Damage, Critical Chance, Block
 */

// ─── Skill Definitions ────────────────────────────────────────────────────────
var SKILL_DEFS = {
    attack: {
        name: 'Attack',
        description: 'Raw offensive power added to every combat action.',
        icon: 'assets/images/Skills/attack.png',
        perLevel: 75,          // flat value added per level
        unit: '',              // '' = flat number, '%' = percentage
        maxLevels: 10,
        maxValue: 750,
        category: 'combat'
    },
    defense: {
        name: 'Defense',
        description: 'Damage reduction applied before each hit lands.',
        icon: 'assets/images/Skills/defense.png',
        perLevel: 75,
        unit: '',
        maxLevels: 10,
        maxValue: 750,
        category: 'combat'
    },
    aim: {
        name: 'Aim',
        description: 'Increases hit accuracy, reducing miss chance.',
        icon: 'assets/images/Skills/aim.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'combat'
    },
    critical: {
        name: 'Critical',
        description: 'Critical hit chance AND damage combined (merged from Critical Chance + Critical Damage). Applies to attacks and parry reflections.',
        icon: 'assets/images/Skills/critical.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'combat'
    },
    parry: {
        name: 'Parry',
        description: 'Chance to reflect an incoming attack back at the attacker. Block amount is % of Defense (merged from Block + Parry).',
        icon: 'assets/images/Skills/parry.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'combat'
    },
    taxation: {
        name: 'Taxation',
        description: 'Tax rate applied to citizen income each turn (per-day revenue).',
        icon: 'assets/images/Skills/taxation.png',
        perLevel: 3.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 35,
        category: 'internal'
    },
    production: {
        name: 'Production',
        description: 'Raw resource production bonus on mined resources.',
        icon: 'assets/images/Skills/production.png',
        perLevel: 5,
        unit: '%',
        maxLevels: 10,
        maxValue: 50,
        category: 'internal'
    },
    stewardship: {
        name: 'Stewardship',
        description: 'Reduces improvement, project, and wonder cost and upkeep.',
        icon: 'assets/images/Skills/stewardship.png',
        perLevel: 2.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 25,
        category: 'internal'
    },
    discipline: {
        name: 'Discipline',
        description: 'Increases military unit max caps and reduces purchase cost.',
        icon: 'assets/images/Skills/discipline.png',
        perLevel: 2.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 25,
        category: 'internal'
    },
    diplomacy: {
        name: 'Diplomacy',
        description: 'Increases maximum allowed treaty length.',
        icon: 'assets/images/Skills/diplomacy.png',
        perLevel: 10,
        unit: '%',
        maxLevels: 10,
        maxValue: 100,
        category: 'foreign'
    },
    assistance: {
        name: 'Assistance',
        description: 'Increases trade and aid amount caps by 50% per level.',
        icon: 'assets/images/Skills/assistance.png',
        perLevel: 50,
        unit: '%',
        maxLevels: 10,
        maxValue: 500,
        category: 'foreign'
    },
    envoys: {
        name: 'Envoys',
        description: 'Increases trade slots and aid slots by 1 each per level (base 1 each).',
        icon: 'assets/images/Skills/envoys.png',
        perLevel: 1,
        unit: '',
        maxLevels: 10,
        maxValue: 10,
        category: 'foreign'
    },
    frugality: {
        name: 'Frugality',
        description: 'Reduces World Bank tax on trade and aid by 2% per level.',
        icon: 'assets/images/Skills/frugality.png',
        perLevel: 2,
        unit: '%',
        maxLevels: 10,
        maxValue: 20,
        category: 'foreign'
    },
    luck: {
        name: 'Luck',
        description: 'Chance to trigger a luck boost on combat actions.',
        icon: 'assets/images/Skills/luck.png',
        perLevel: 3,
        unit: '',
        maxLevels: 10,
        maxValue: 30,
        category: 'passive'
    },
    coach: {
        name: 'Coach',
        description: 'Reduces sports injury chance by 2% and increases fan gain by 2% per level for all sports teams.',
        icon: 'assets/images/Skills/coach.png',
        perLevel: 2,
        unit: '%',
        maxLevels: 10,
        maxValue: 20,
        category: 'passive'
    },
    promoter: {
        name: 'Promoter',
        description: 'Reduces wrestling injury chance by 4.5% and increases fan gain by 3.5% per level.',
        icon: 'assets/images/Skills/promoter.png',
        perLevel: 4.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 45,
        category: 'passive'
    },
    loyalty: {
        name: 'Loyalty',
        description: 'Adds +2.5% extra damage vs Friends/Best Friends and vs Foes/Nemesis per level.',
        icon: 'assets/images/Skills/loyalty.png',
        perLevel: 2.5,
        unit: '%',
        maxLevels: 10,
        maxValue: 25,
        category: 'passive'
    },
    profligacy: {
        name: 'Profligacy',
        description: 'Increases casino max bet limit by 5 per level (payouts scale with bet).',
        icon: 'assets/images/Skills/profligacy.png',
        perLevel: 5,
        unit: '',
        maxLevels: 10,
        maxValue: 50,
        category: 'passive'
    }
};

// ─── Skill level-cost table (index 0 = level 1 cost, sums to 35 over 10 levels)
// Levels cost 1,2,2,3,3,4,4,5,5,6 respectively per level-up
// Cumulative: level 10 = 35 points total per skill; 18 skills × 35 = 630 to max all
// Max 6 skills per 70-level cycle (6 × 35 = 210, leaves 21 points for partials)
// 7 skills maxed (245 points) is mathematically impossible per cycle
var SKILL_COST_TABLE = [1,2,2,3,3,4,4,5,5,6];

// XP growth constants
var XP_GROWTH_FACTOR = 1.025;

// ── Leveling constants ──
// Levels per legendary cycle (70)
var XP_LEVELS_PER_CYCLE = 70;

// Base XP per level
var XP_BASE_PER_LEVEL = 234;

// Tier multiplier for post-70 leveling.
// Levels 1-70: ×1, 71-80: ×2, 81-90: ×4, 91-100: ×8, etc.
// Each block of 10 levels after 70 doubles the multiplier.
function getXPTierMultiplier(level) {
    if (level <= XP_LEVELS_PER_CYCLE) return 1;
    var blocksPast70 = Math.floor((level - 1) / 10) - Math.floor(XP_LEVELS_PER_CYCLE / 10);
    return Math.pow(2, blocksPast70);
}

// ─── PlayerClass ──────────────────────────────────────────────────────────────
class PlayerClass {
    constructor() {
        this.isInitialized = false;

        // ── Identity ─────────────────────────────────────────────────────────
        this.playerId       = null;
        this.username       = '';
        this.email          = '';
        this.joinDate       = null;
        this.lastActive     = null;

        // ── Faction ──────────────────────────────────────────────────────────
        this.factionKey     = null;
        this.factionColor   = null;
        this.factionJoinDate = null;
        this.factionRank    = 'Member';

        // ── Leveling ─────────────────────────────────────────────────────────
        this.level                = 1;
        this.experience           = 0;
        this.totalExperience      = 0;
        this.experienceToNext     = 0;   // computed by calcXpToNext()

        // Legendary prestige
        this.legendaryLevel       = 1;   // starts at 1 (non-legendary), increments on prestige
        this.totalLegendaryLevels = 0;   // how many times they've gone legendary (legendaryLevel - 1)
        this.canGoLegendary       = false; // true only when level >= XP_LEVELS_PER_CYCLE (70)

        // ── Skill points ─────────────────────────────────────────────────────
        // Single unified pool: 3/level + milestone bonuses → 231 total at level 70
        // Max 6 skills per cycle (6 × 35 = 210), leaves 21 points for partials
        this.unallocatedSkillPoints          = 0;
        this.unallocatedLegendarySkillPoints = 0;  // legendary points (+1 per 10 levels after 70, never reset)

        // ── Envoys (skill-based slot counts) ───────────────────────────────────
        // Base: 1 trade slot + 1 aid slot. +1 each per Envoys skill level.
        this.envoysTradeSlots   = 1;
        this.envoysAidSlots     = 1;

        // ── Skills ───────────────────────────────────────────────────────────
        // Each skill entry:
        //   level            : 0-10 normal skill level
        //   legendaryBonusPts: permanent legendary bonus points allocated (never reset)
        //   pointsSpent      : normal points spent on this skill so far
        this.skills = {};

        // ── Statistics ───────────────────────────────────────────────────────
        this.statistics = {
            playTime:             0,
            loginsCount:          0,
            nationsCreated:       0,
            battlesWon:           0,
            battlesLost:          0,
            alliancesFormed:      0,
            territoriesClaimed:   0,
            buildingsConstructed: 0,
            researchCompleted:    0,
            treatiesSigned:       0,
            spyMissions:          0
        };

        // ── Achievements / Titles ────────────────────────────────────────────
        this.achievements = new Set();
        this.titles       = new Set();
        this.currentTitle = null;

        // ── Settings ─────────────────────────────────────────────────────────
        // Canonical account settings (see ensureSettingsDefaults for the
        // lazy migration of legacy saves). Images are NOT settings: the flag
        // lives on nation.flag, culture picks on nation.nationalFood/Water/Pet,
        // and Elite ruler/unit uploads in account.elite.cosmeticPrefs.
        this.settings = {
            notifications: { battles: true, trade: true, diplomacy: true, research: true, general: true },
            ui:            { theme: 'standard',
                              textSize: 'normal', nameFont: 'system',
                              nameColor: '#e9ecec', nameColorAccent: '#a8a8a8',
                              musicEnabled: true, musicVolume: 35,
                              reduceMotion: false,
                              thematicMusic: true,
                              musicThemes: ['war', 'peace'],
                              cardSet: 'white-red',
                              diceType: 'red',
                              diceStyle: 'digits' },
            privacy:       { showOnline: true, allowMessages: true, showStatistics: true, showWarStats: true, showPoliticsStats: true, showCasinoStats: true, showSportsStats: true, showWrestlingStats: true, showSocialStats: true, showOnLeaderboards: true },
            inventoryLayout: { reverseTierOrder: false }
        };

        // ── Active temporary effects ─────────────────────────────────────────
        this.activeEffects = new Map();

        // Bootstrap
        this._initSkills();
        this.experienceToNext = this._calcXpToNext(1);
        this._bindEvents();
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // BOOTSTRAP
    // ═══════════════════════════════════════════════════════════════════════════

    /** Build the skills map from SKILL_DEFS — all zeroed out */
    _initSkills() {
        this.skills = {};
        Object.keys(SKILL_DEFS).forEach(key => {
            this.skills[key] = {
                level:             0,   // current normal level (0-20)
                pointsSpent:       0,   // normal points spent on this skill
                legendaryBonusPts: 0    // permanent legendary bonus points
            };
        });
    }

    /** Initialize / load a player */
    initialize(playerData = {}) {
        this.playerId    = playerData.playerId  || this._generateId();
        this.username    = playerData.username  || 'Player';
        this.email       = playerData.email     || '';
        this.joinDate    = playerData.joinDate  || Date.now();
        this.lastActive  = Date.now();

        if (playerData.level)                this.level                = playerData.level;
        if (playerData.experience)           this.experience           = playerData.experience;
        if (playerData.totalExperience)      this.totalExperience      = playerData.totalExperience;
        if (playerData.legendaryLevel)       this.legendaryLevel       = playerData.legendaryLevel;
        if (playerData.totalLegendaryLevels) this.totalLegendaryLevels = playerData.totalLegendaryLevels;
        if (typeof playerData.unallocatedSkillPoints === 'number')
            this.unallocatedSkillPoints = playerData.unallocatedSkillPoints;
        if (typeof playerData.unallocatedLegendarySkillPoints === 'number')
            this.unallocatedLegendarySkillPoints = playerData.unallocatedLegendarySkillPoints;
        if (playerData.skills)      this._deserializeSkills(playerData.skills);
        if (playerData.statistics)  Object.assign(this.statistics, playerData.statistics);
        if (playerData.achievements) this.achievements = new Set(playerData.achievements);
        if (playerData.titles)       this.titles       = new Set(playerData.titles);

        this.experienceToNext = this._calcXpToNext(this.level);
        this.canGoLegendary   = (this.level >= XP_LEVELS_PER_CYCLE);

        this.statistics.loginsCount++;
        this._awardExperience(50, 'Daily Login'); // small daily reward

        this.isInitialized = true;

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('player_initialized', { player: this.serialize() });
        }
        console.log(`Player '${this.username}' (Level ${this.level}, Legendary ${this.legendaryLevel}) initialized`);
    }

    static create(playerData) {
        if (window.Player && window.Player.isInitialized) {
            console.warn('Player already exists');
            return false;
        }
var p = new PlayerClass();
        p.initialize(playerData);
        window.Player = p;
        return true;
    }

    _bindEvents() {
        EventBus.on(GameEvents.DAY_PASSED,            this._onDayPassed,           this);
        EventBus.on('territory_claimed',              this._onTerritoryClaimed,    this);
        EventBus.on(GameEvents.BUILDING_CONSTRUCTED,  this._onBuildingConstructed, this);
        EventBus.on(GameEvents.RESEARCH_COMPLETED,    this._onResearchCompleted,   this);
        EventBus.on('battle_won',                     this._onBattleWon,           this);
        EventBus.on('battle_lost',                    this._onBattleLost,          this);
        EventBus.on('alliance_formed',                this._onAllianceFormed,      this);
        EventBus.on('treaty_signed',                  this._onTreatySigned,        this);
        EventBus.on('spy_mission_success',            this._onSpyMission,          this);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // XP & LEVELING
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * XP required to go from level N to N+1.
     *   floor( XP_BASE_PER_LEVEL × XP_GROWTH_FACTOR^(N-1) × legendaryLevel × tierMultiplier )
     *   Tier multiplier: ×1 (levels 1–70), ×2 (71–80), ×4 (81–90), ×8 (91–100), doubling every 10 levels after 70
     */
    _calcXpToNext(level) {
        return Math.floor(XP_BASE_PER_LEVEL * Math.pow(XP_GROWTH_FACTOR, level - 1) * this.legendaryLevel * getXPTierMultiplier(level));
    }

    /** Award experience, trigger level-ups */
    _awardExperience(amount, source = 'Unknown') {
        if (amount <= 0) return;
var oldLevel = this.level;

        // Diplomacy skill gives a small XP multiplier (each level = +0.5%)
var diplomacyBonus = 1 + (this.getSkillValue('diplomacy') * 0.05);

        // Intelligence skill adds % XP on all goals/actions
var intelligenceBonus = 1 + this.getSkillValue('intelligence');

        // Relic: Mirror of Selfishness — XP +33%
var relicXpMult = this.relicXpMult || 1;
var finalAmount = Math.floor(amount * diplomacyBonus * intelligenceBonus * relicXpMult);

        this.experience      += finalAmount;
        this.totalExperience += finalAmount;

        // Level-up loop
        // Levels 1–70: award 3 normal skill points per level (+3 at milestones 10,20,30,40,50,60,70)
        // After level 70: no normal skill points
        // Every 10 levels after 70 (80, 90, 100…): award 1 legendary point
        while (this.experience >= this.experienceToNext) {
            this.experience      -= this.experienceToNext;
            this.level           += 1;

            // Award normal skill points only up to level 70
            if (this.level <= XP_LEVELS_PER_CYCLE) {
                this.unallocatedSkillPoints += 3;

                // Bonus skill points at each icon milestone (every 10 levels, up to 70)
                if (this.level % 10 === 0 && this.level <= XP_LEVELS_PER_CYCLE) {
                    this.unallocatedSkillPoints += 3;
                }
            }

            // Award legendary points every 10 levels after 70 (80, 90, 100…)
            if (this.level > XP_LEVELS_PER_CYCLE && this.level % 10 === 0) {
                this.unallocatedLegendarySkillPoints += 1;
                console.log(`⭐ Legendary point at level ${this.level}! Total: ${this.unallocatedLegendarySkillPoints}`);
            }

            this.experienceToNext = this._calcXpToNext(this.level);

            EventBus.emit('player_level_up', {
                newLevel:      this.level,
                skillPoints:   this.unallocatedSkillPoints,
                legendaryLevel: this.legendaryLevel,
                player:        this.serialize()
            });

            console.log(`Level up → ${this.level}  (${this.unallocatedSkillPoints} unspent skill pts, ${this.unallocatedLegendarySkillPoints} legendary pts)`);
        }

        // Flag legendary eligibility
        if (this.level >= XP_LEVELS_PER_CYCLE) {
            this.canGoLegendary = true;
            // Drain any leftover XP so it doesn't roll over automatically
            this.experience = Math.min(this.experience, this.experienceToNext - 1);
        }

        if (this.level > oldLevel) this._checkLevelAchievements();

        EventBus.emit('experience_gained', {
            amount:    finalAmount,
            source,
            newTotal:  this.experience,
            leveledUp: this.level > oldLevel
        });
    }

    /**
     * Public wrapper kept for backward compatibility.
     * External code may call Player.awardExperience() or Player.gainExperience().
     */
    awardExperience(amount, source) { this._awardExperience(amount, source); }
    // Natural order: gainExperience(amount, source)
    gainExperience(amount, source) { this._awardExperience(amount, source); }
    // Deprecated alias: gainExperience(activity, amount) — old callers may use (activity, amount)
    gainExpDeprecated(activity, amount) { this._awardExperience(amount, activity); }

    // Backward-compatible alias: gainExperience(amount, source) — some callers
    // pass (amount, source) instead of (activity, amount).
    gainExp(amount, source) { this._awardExperience(amount, source); }

    // ═══════════════════════════════════════════════════════════════════════════
    // LEGENDARY SYSTEM
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Player voluntarily goes Legendary at level XP_LEVELS_PER_CYCLE (70).
     * Does NOT reset any progress — keeps level, XP, skill levels, and points.
     * Increments legendaryLevel and awards +1 permanent legendary skill point.
     * After level 70, continue leveling; every 10 levels grants another legendary point.
     */
    goLegendary() {
        if (!this.canGoLegendary) {
            console.warn(`Cannot go legendary — must be level ${XP_LEVELS_PER_CYCLE} first.`);
            return false;
        }

        this.legendaryLevel           += 1;
        this.totalLegendaryLevels     += 1;
        this.unallocatedLegendarySkillPoints += 1; // +1 permanent legendary point per cycle

        // Recalculate XP curve with new legendaryLevel multiplier
        this.experienceToNext = this._calcXpToNext(this.level);

        EventBus.emit('player_went_legendary', {
            legendaryLevel: this.legendaryLevel,
            legendarySkillPts: this.unallocatedLegendarySkillPoints,
            player: this.serialize()
        });

        // Check legendary awards
        if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this);

        console.log(`⭐ LEGENDARY LEVEL ${this.legendaryLevel}! +1 legendary skill point.`);
        return true;
    }

    /**
     * Get the level badge icon path for a given level (1-70).
     * Tier order: Iron(1-10), Bronze(11-20), Silver(21-30), Gold(31-40),
     * Frost(41-50), Crystal(51-60), Amethyst(61-70).
     */
    getLevelIconPath(level = this.level) {
var tiers = ["iron", "bronze", "silver", "gold", "frost", "crystal", "amethyst"];
var tierIndex = Math.min(6, Math.floor((level - 1) / 10));
var tier = tiers[tierIndex];
var levelInTier = ((level - 1) % 10) + 1;
        return `assets/images/Levels/${tier}/badge_${tier}_${String(levelInTier).padStart(2, '0')}.png`;
    }

    /**
     * Get the rank icon path for a given legendary count.
     * 0 → no rank icon; 1st legendary → Rank/1.png, etc.
     * Clamped to available Rank images (1-48).
     */
    getRankIconPath(totalLegendaryLevels = this.totalLegendaryLevels) {
var rank = Math.min(48, Math.max(1, totalLegendaryLevels));
        return `assets/images/Rank/${rank}.png`;
    }

    /**
     * Get the tier name for a given level.
     */
    getTierForLevel(level = this.level) {
var tiers = ["iron", "bronze", "silver", "gold", "frost", "crystal", "amethyst"];
        return tiers[Math.min(6, Math.floor((level - 1) / 10))];
    }

    /**
     * Allocate a LEGENDARY bonus point to a skill (permanent, survives resets).
     * Each point gives the same boost as one normal skill level.
     */
    allocateLegendaryPoint(skillKey) {
        if (!this.skills[skillKey]) {
            console.error(`Unknown skill: ${skillKey}`); return false;
        }
        if (this.unallocatedLegendarySkillPoints <= 0) {
            console.error('No legendary skill points available.'); return false;
        }

        this.skills[skillKey].legendaryBonusPts += 1;
        this.unallocatedLegendarySkillPoints    -= 1;

        EventBus.emit('legendary_skill_allocated', {
            skill:         skillKey,
            bonusPts:      this.skills[skillKey].legendaryBonusPts,
            remaining:     this.unallocatedLegendarySkillPoints
        });

        console.log(`Legendary point → ${skillKey} (${this.skills[skillKey].legendaryBonusPts} total legendary pts)`);
        return true;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SKILL POINT ALLOCATION
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Spend normal skill points to raise a skill by one level.
     * Cost is taken from SKILL_COST_TABLE[currentLevel].
     * Returns true on success.
     */
    allocateSkillPoint(skillKey) {
var skill     = this.skills[skillKey];
var def       = SKILL_DEFS[skillKey];

        if (!skill || !def) {
            console.error(`Unknown skill: ${skillKey}`); return false;
        }
        if (skill.level >= def.maxLevels) {
            console.warn(`${def.name} is already at max level (${def.maxLevels}).`); return false;
        }
var cost = SKILL_COST_TABLE[skill.level]; // cost to go from current level to next
        if (this.unallocatedSkillPoints < cost) {
            console.warn(`Need ${cost} skill pts to upgrade ${def.name}, have ${this.unallocatedSkillPoints}.`);
            return false;
        }

        this.unallocatedSkillPoints -= cost;
        skill.pointsSpent           += cost;
        skill.level                 += 1;

        // Check skill max awards
        if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this);

        EventBus.emit('skill_upgraded', {
            skill:       skillKey,
            newLevel:    skill.level,
            cost,
            remaining:   this.unallocatedSkillPoints,
            value:       this.getSkillValue(skillKey)
        });

        console.log(`${def.name} → level ${skill.level}  (cost ${cost} pts, ${this.unallocatedSkillPoints} remaining)`);
        return true;
    }

    /**
     * Points required to level a skill from its current level to next.
     * Returns null if already maxed.
     */
    skillUpgradeCost(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return null;
        if (skill.level >= def.maxLevels) return null;
        return SKILL_COST_TABLE[skill.level];
    }

    /**
     * Points remaining to max out a skill from current level.
     */
    skillPointsToMax(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return 0;
var total = 0;
        for (let lvl = skill.level; lvl < def.maxLevels; lvl++) {
            total += SKILL_COST_TABLE[lvl];
        }
        return total;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SKILL VALUE QUERIES
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Returns the TOTAL effective value of a skill (normal levels + legendary bonus pts).
     * For flat skills (attack, defense, etc.) this is a number.
     * For % skills this is a decimal (e.g. 0.15 = 15%).
     */
    getSkillValue(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return 0;
var totalLevels = skill.level + skill.legendaryBonusPts;
var raw = totalLevels * def.perLevel;

        return def.unit === '%' ? raw / 100 : raw;
    }

    /**
     * Returns the raw display value (e.g. "15%" or "750") for the UI.
     */
    getSkillDisplayValue(skillKey) {
var skill = this.skills[skillKey];
var def   = SKILL_DEFS[skillKey];
        if (!skill || !def) return '—';
var totalLevels = skill.level + skill.legendaryBonusPts;
var raw         = totalLevels * def.perLevel;

        return def.unit === '%' ? `${raw}%` : `${raw}`;
    }

    /**
     * Backward-compatible accessor used by Nation.js and other systems.
     * Returns a 0..1 multiplier bonus (0 = no bonus, 0.5 = +50%).
     */
    getSkillBonus(skillKey) {
        // Map old skill names to new ones
var aliasMap = {
            diplomacy:    'diplomacy',
            economics:    'taxation',
            warfare:      'attack'
            // energy, intuition, evade, criticalDamage, criticalChance, block removed
        };
var resolved = aliasMap[skillKey.toLowerCase()] || skillKey.toLowerCase();
        return this.getSkillValue(resolved);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // NATION MECHANIC INTEGRATION
    // ═══════════════════════════════════════════════════════════════════════════

    /**
     * Apply all relevant skill bonuses to a nation's computed stats.
     * Called by Nation whenever stats are recalculated.
     *
     * NOTE: Taxation is intentionally NOT applied here — Nation.calculateEconomy()
     * already adds the skill bonus to taxRate before this runs. Applying it again
     * here would cause a double-application on every day turn.
     */
    applyToNation(nation) {
        if (!nation) return;

        // Attack / Defense boost military strength
var attackVal  = this.getSkillValue('attack');
var defenseVal = this.getSkillValue('defense');
        nation.militaryStrength = (nation.militaryStrength || 0) + attackVal + defenseVal;

        // Diplomacy improves relations (reputation bonus kept as secondary effect)
        nation.reputationBonus = (nation.reputationBonus || 0) + Math.round(this.getSkillValue('diplomacy') * 100);

        // Intelligence stored for XP/tech literacy (applied in calculateEconomy / calculateLiteracy)
        nation.intelligenceBonus = this.getSkillValue('intelligence');

        // Luck stored for event system (probabilistic boost checked per-action)
        nation.luckBonus = this.getSkillValue('luck');

        // Discipline increases military unit max caps
var disciplineVal = this.getSkillValue('discipline');
        if (disciplineVal > 0) {
            nation.disciplineUnitCapBonus = (nation.disciplineUnitCapBonus || 0) + disciplineVal;
        }

        // Production bonus stored for resource system
var productionVal = this.getSkillValue('production');
        if (productionVal > 0) {
            nation.productionBonus = (nation.productionBonus || 0) + productionVal;
        }

        // ── Equipment production bonus (per-resource, applied in resource-system) ──
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(nation) || {};
        if (equipBonus.production) {
            nation.equipmentProductionBonus = (nation.equipmentProductionBonus || 0) + equipBonus.production;
        }
        // Equipment taxation bonus (applied in NationSystem.calculateEconomy)
        if (equipBonus.taxation) {
            nation.equipmentTaxationBonus = (nation.equipmentTaxationBonus || 0) + equipBonus.taxation;
        }

        // ── Equipment resource bonus from protective sets ──
var equipResourceBonus = window.EquipmentSystem?.getResourceBonus?.(nation) || {};
        for (const [resourceKey, percentBonus] of Object.entries(equipResourceBonus)) {
            nation.equipmentResourceBonus = nation.equipmentResourceBonus || {};
            nation.equipmentResourceBonus[resourceKey] = (nation.equipmentResourceBonus[resourceKey] || 0) + percentBonus / 100;
        }

        // ── Equipment clothing set stat bonus ──
var equipStatBonus = window.EquipmentSystem?.getClothingStatBonus?.(nation) || {};
        for (const [statKey, percentBonus] of Object.entries(equipStatBonus)) {
            // Apply clothing set stat bonus to nation
            nation.equipmentStatBonus = nation.equipmentStatBonus || {};
            nation.equipmentStatBonus[statKey] = (nation.equipmentStatBonus[statKey] || 0) + percentBonus / 100;
        }

        // Stewardship bonus stored for building/project/wonder cost reduction
var stewardshipVal = this.getSkillValue('stewardship');
        if (stewardshipVal > 0) {
            nation.stewardshipCostReduction = (nation.stewardshipCostReduction || 0) + stewardshipVal;
        }

        // Assistance bonus for trade/aid amount caps
var assistanceVal = this.getSkillValue('assistance');
        if (assistanceVal > 0) {
            nation.assistanceBonus = (nation.assistanceBonus || 0) + assistanceVal;
        }

        // Frugality bonus for World Bank tax reduction
var frugalityVal = this.getSkillValue('frugality');
        if (frugalityVal > 0) {
            nation.frugalityBonus = (nation.frugalityBonus || 0) + frugalityVal;
        }

        // Envoys bonus for slot counts
var envoysVal = this.getSkillValue('envoys');
        if (envoysVal > 0) {
            nation.envoysTradeSlots = (nation.envoysTradeSlots || 1) + Math.floor(envoysVal);
            nation.envoysAidSlots   = (nation.envoysAidSlots   || 1) + Math.floor(envoysVal);
        }

        // Coach bonus for sports injury/fans
var coachVal = this.getSkillValue('coach');
        if (coachVal > 0) {
            nation.coachBonus = (nation.coachBonus || 0) + coachVal;
        }

        // Promoter bonus for wrestling injury/fans
var promoterVal = this.getSkillValue('promoter');
        if (promoterVal > 0) {
            nation.promoterBonus = (nation.promoterBonus || 0) + promoterVal;
        }

        // Loyalty bonus for damage vs friend/foe
var loyaltyVal = this.getSkillValue('loyalty');
        if (loyaltyVal > 0) {
            nation.loyaltyBonus = (nation.loyaltyBonus || 0) + loyaltyVal;
        }

        // Profligacy bonus for casino max bet
var profligacyVal = this.getSkillValue('profligacy');
        if (profligacyVal > 0) {
            nation.profligacyBonus = (nation.profligacyBonus || 0) + profligacyVal;
        }
    }

    /**
     * Combat damage calculation helper (used by battle / military systems).
     * Returns { damage, isCrit, isParried, isMiss, evaded }
     *
     * Combat flow:
     * 1. Aim determines hit/miss (misses cannot crit)
     * 2. Crit chance determines if hit is critical
     * 3. Crit damage rolls between 1x and (1 + critDamageMax) on crit
     * 4. Luck: chance (luck/100) to apply a (luck/100)% boost to damage
     */
    calcCombatResult(baseDamage) {
var attack       = this.getSkillValue('attack');
var critSkill    = this.getSkillValue('critical'); // 0..1 (chance)
var critLevel    = this.skills.critical ? this.skills.critical.level + this.skills.critical.legendaryBonusPts : 0;
var critDamageMax = critLevel * 0.30; // 30% damage per level, max 300%
var aimBonus     = this.getSkillValue('aim');             // 0..1
var luck         = this.getSkillValue('luck');            // 0..1 flat (0-30)

        // Food/water consumable bonuses
var critChanceBoost = window.Nation?.nationStats?.criticalChanceBoost || 0;
var critDamageBoost = window.Nation?.nationStats?.criticalDamageBoost || 0;

        // ── Equipment bonuses ──────────────────────────────────────────
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(window.Nation) || {};
var equipAttack = equipBonus.attack || 0;
var equipCrit = equipBonus.critical || 0;
var equipAim = equipBonus.aim || 0;

        // Hit check (aim reduces miss rate) — include equipment aim
var hitRoll = Math.random();
var hitThreshold = Math.max(0.05, 0.25 - aimBonus - equipAim);
        if (hitRoll < hitThreshold) {
            return { damage: 0, isCrit: false, isParried: false, isMiss: true, evaded: false };
        }
var damage = baseDamage + attack + equipAttack;

        // Apply military morale from nation stats
        if (window.Nation?.nationStats?.militaryMorale) {
            damage *= window.Nation.nationStats.militaryMorale;
        }

        // Apply improvement bonuses based on unit type
        if (window.Nation?.improvementEffects) {
var effects = window.Nation.improvementEffects;
var militaryBonus = 1.0;
            if (effects.soldierEffectiveness) militaryBonus += effects.soldierEffectiveness * 0.25;
            if (effects.tankEffectiveness) militaryBonus += effects.tankEffectiveness * 0.25;
            if (effects.aircraftEffectiveness) militaryBonus += effects.aircraftEffectiveness * 0.25;
            if (effects.shipEffectiveness) militaryBonus += effects.shipEffectiveness * 0.25;
            damage *= militaryBonus;
        }

        // Critical hit roll — include equipment crit chance + consumable boost
var totalCritChance = critSkill + equipCrit + critChanceBoost;
var critRoll = Math.random();
var isCrit   = critRoll < totalCritChance;

        if (isCrit) {
            // Roll-based crit damage: between 1x and (1 + critDamageMax) total multiplier
            // Equipment crit also adds to damage multiplier
var totalCritDamageMax = critDamageMax + equipCrit + critDamageBoost;
var critMultiplier = 1 + (Math.random() * totalCritDamageMax);
            damage *= critMultiplier;
        }

        // Luck: chance-to-trigger boost — include equipment luck
var totalLuck = luck + (equipBonus.luck || 0);
        if (totalLuck > 0 && Math.random() < totalLuck / 100) {
            damage *= (1 + totalLuck / 100);
        }

        return { damage: Math.floor(damage), isCrit, isParried: false, isMiss: false, evaded: false };
    }

    /**
     * Defense calculation helper (used by battle / military systems).
     * Returns { reduced, blocked, parried, evaded, counterDamage }
     *
     * Defense flow:
     * 1. Defense value always subtracts from incoming damage
     * 2. Parry: chance to reflect damage back at attacker; block amount = % of Defense
     * 3. Critical applies to parry reflections
     */
    calcDefenseResult(incomingDamage) {
var defense = this.getSkillValue('defense');
var parryLevel = this.skills.parry ? this.skills.parry.level + this.skills.parry.legendaryBonusPts : 0;
var parryChance = parryLevel * 0.05; // 5% per level, max 50%
var parryBlockPct = parryLevel * 0.075; // 7.5% of Defense per level, max 75% of Defense
var luck = this.getSkillValue('luck');

        // Food/water consumable bonuses
var parryChanceBoost = window.Nation?.nationStats?.parryChanceBoost || 0;
var parryBlockBoost = window.Nation?.nationStats?.parryBlockBoost || 0;

        // ── Equipment bonuses ──────────────────────────────────────────
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(window.Nation) || {};
var equipDefense = equipBonus.defense || 0;
var equipLuck = equipBonus.luck || 0;

        // Parry check — include equipment parry/block and luck + consumable boosts
var parryRoll = Math.random();
var totalParryChance = Math.min(0.80, parryChance + parryChanceBoost + (equipBonus.block || 0) + (equipBonus.parry || 0) + (luck + equipLuck) * 0.005);
var parried = parryRoll < totalParryChance;

        // Base damage reduction from Defense skill
var reduction = defense + equipDefense;

        var counterDamage = 0;
        if (parried) {
            // Block amount = % of Defense + consumable boost
            var blockAmount = Math.floor(defense * (parryBlockPct + parryBlockBoost));
            reduction += blockAmount;

            // If block/parry amount exceeds incoming damage, 100% reflected back
            if (blockAmount >= incomingDamage) {
                counterDamage = incomingDamage; // Full reflect
            } else {
                // Remainder is reflected back
                counterDamage = Math.max(0, incomingDamage - reduction);
            }

            // Critical can apply to parry reflections
var critSkill = this.getSkillValue('critical');
var critLevel2 = this.skills.critical ? this.skills.critical.level + this.skills.critical.legendaryBonusPts : 0;
var critDamageMax2 = critLevel2 * 0.30;
            if (counterDamage > 0 && Math.random() < critSkill) {
                var critMult2 = 1 + (Math.random() * critDamageMax2);
                counterDamage = Math.floor(counterDamage * critMult2);
            }
        }

        return {
            reduced: Math.max(0, incomingDamage - reduction),
            blocked: parried,
            parried,
            evaded: false,
            counterDamage
        };
    }

    /**
     * Get Loyalty damage multiplier based on relationship.
     * Returns 1 + loyaltyBonus for Friends/Best Friends AND Foes/Nemesis.
     * relationship values: 'bestFriend', 'friend', 'neutral', 'foe', 'nemesis'
     */
    getLoyaltyMultiplier(relationship) {
        var loyaltyVal = this.getSkillValue('loyalty');
        if (loyaltyVal <= 0) return 1;
        if (relationship === 'bestFriend' || relationship === 'friend' ||
            relationship === 'foe' || relationship === 'nemesis') {
            return 1 + loyaltyVal;
        }
        return 1;
    }

    // ═════════════════════════════════════════════════════════════════════════════
    // EXPERIENCE EVENT HANDLERS
    // ═══════════════════════════════════════════════════════════════════════════

    _onDayPassed()            { this.statistics.playTime++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onTerritoryClaimed()     { this._awardExperience(500, 'Territory Claimed');    this.statistics.territoriesClaimed++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onBuildingConstructed()  { this._awardExperience(150, 'Building Constructed'); this.statistics.buildingsConstructed++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onResearchCompleted()    { this._awardExperience(300, 'Research Completed');   this.statistics.researchCompleted++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onBattleWon()            { this._awardExperience(1000,'Battle Won');           this.statistics.battlesWon++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onBattleLost()           { this._awardExperience(250, 'Battle Lost');          this.statistics.battlesLost++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onAllianceFormed()       { this._awardExperience(750, 'Alliance Formed');      this.statistics.alliancesFormed++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onTreatySigned()         { this._awardExperience(400, 'Treaty Signed');        this.statistics.treatiesSigned++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }
    _onSpyMission()           { this._awardExperience(200, 'Spy Mission Success');  this.statistics.spyMissions++; if (window.AwardSystem) window.AwardSystem.checkPlayerAwards(this); }

    // ═══════════════════════════════════════════════════════════════════════════
    // ACHIEVEMENTS
    // ═══════════════════════════════════════════════════════════════════════════

    _checkLevelAchievements() {
var milestones = [
            { level: 10,  id: 'level_10',  name: 'Rising Star',        desc: 'Reach level 10' },
            { level: 25,  id: 'level_25',  name: 'Experienced Leader', desc: 'Reach level 25' },
            { level: 50,  id: 'level_50',  name: 'Veteran Ruler',      desc: 'Reach level 50' },
            { level: 70,  id: 'level_70',  name: 'Legendary Ready',    desc: 'Reach level 70 — You may now go Legendary!' },
            { level: 75,  id: 'level_75',  name: 'Master Strategist',  desc: 'Reach level 75' }
        ];
        milestones.forEach(m => {
            if (this.level >= m.level && !this.achievements.has(m.id)) {
                this.achievements.add(m.id);
                EventBus.emit('achievement_unlocked', { achievement: m, player: this.serialize() });
                console.log(`🏆 Achievement: ${m.name}`);
            }
        });
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // UTILITIES
    // ═══════════════════════════════════════════════════════════════════════════

    _generateId() {
        return 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    getOverview() {
        return {
            basic: {
                playerId:           this.playerId,
                username:           this.username,
                level:              this.level,
                experience:         this.experience,
                experienceToNext:   this.experienceToNext,
                legendaryLevel:     this.legendaryLevel,
                canGoLegendary:     this.canGoLegendary,
                joinDate:           this.joinDate,
                lastActive:         this.lastActive
            },
            skillPoints: {
                normal:    this.unallocatedSkillPoints,
                legendary: this.unallocatedLegendarySkillPoints
            },
            skills: Object.entries(this.skills).map(([key, s]) => ({
                key,
                name:           SKILL_DEFS[key].name,
                icon:           SKILL_DEFS[key].icon,
                level:          s.level,
                maxLevels:      SKILL_DEFS[key].maxLevels,
                legendaryPts:   s.legendaryBonusPts,
                displayValue:   this.getSkillDisplayValue(key),
                upgradeCost:    this.skillUpgradeCost(key),
                ptsToMax:       this.skillPointsToMax(key)
            })),
            statistics:   { ...this.statistics },
            achievements: this.achievements.size,
            activeEffects: this.activeEffects.size
        };
    }

    updateLastActive() { this.lastActive = Date.now(); }

    // ── Active temporary effects ──────────────────────────────────────────────
    addActiveEffect(effectId, effect) {
        this.activeEffects.set(effectId, { ...effect, startTime: Date.now() });
        EventBus.emit('effect_applied', { effectId, effect });
    }

    removeActiveEffect(effectId) {
var removed = this.activeEffects.delete(effectId);
        if (removed) EventBus.emit('effect_removed', { effectId });
        return removed;
    }

    updateActiveEffects() {
var now = Date.now();
        for (const [id, effect] of this.activeEffects.entries()) {
            if (effect.duration && now - effect.startTime >= effect.duration) {
                this.removeActiveEffect(id);
            }
        }
    }

    // ── Faction helpers ───────────────────────────────────────────────────────
    joinFaction(factionKey, factionColor) {
        if (this.factionKey) return false;
        this.factionKey      = factionKey;
        this.factionColor    = factionColor;
        this.factionJoinDate = Date.now();
        this.factionRank     = 'Member';
        this._awardExperience(25, 'Faction Joined');
        EventBus.emit('faction_joined', { player: this.username, factionKey, factionColor });
        return true;
    }

    leaveFaction() {
        if (!this.factionKey) return false;
var old = this.factionKey;
        this.factionKey = this.factionColor = this.factionJoinDate = this.factionRank = null;
        EventBus.emit('faction_left', { player: this.username, oldFactionKey: old });
        return true;
    }

    getFactionInfo() {
        if (!this.factionKey) return null;
        return {
            key:             this.factionKey,
            color:           this.factionColor,
            joinDate:        this.factionJoinDate,
            rank:            this.factionRank,
            daysSinceJoined: Math.floor((Date.now() - this.factionJoinDate) / 86400000)
        };
    }

    canVoteInFaction() {
        return !!this.factionKey &&
               !!this.factionJoinDate &&
               (Date.now() - this.factionJoinDate) >= 86400000; // 24 h
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SERIALIZE / DESERIALIZE
    // ═══════════════════════════════════════════════════════════════════════════

    _serializeSkills() {
var out = {};
        Object.entries(this.skills).forEach(([key, s]) => {
            out[key] = {
                level:             s.level,
                pointsSpent:       s.pointsSpent,
                legendaryBonusPts: s.legendaryBonusPts
            };
        });
        return out;
    }

    _deserializeSkills(data) {
        Object.entries(data).forEach(([key, saved]) => {
            if (this.skills[key]) Object.assign(this.skills[key], saved);
        });
    }

    // Keep old names as aliases for any external save/load code
    serializeSkills()           { return this._serializeSkills(); }
    deserializeSkills(data)     { this._deserializeSkills(data); }

    serialize() {
        return {
            playerId:                       this.playerId,
            username:                       this.username,
            email:                          this.email,
            joinDate:                       this.joinDate,
            lastActive:                     this.lastActive,
            factionKey:                     this.factionKey,
            factionColor:                   this.factionColor,
            factionJoinDate:                this.factionJoinDate,
            factionRank:                    this.factionRank,
            level:                          this.level,
            experience:                     this.experience,
            totalExperience:                this.totalExperience,
            legendaryLevel:                 this.legendaryLevel,
            totalLegendaryLevels:           this.totalLegendaryLevels,
            canGoLegendary:                 this.canGoLegendary,
            unallocatedSkillPoints:         this.unallocatedSkillPoints,
            unallocatedLegendarySkillPoints: this.unallocatedLegendarySkillPoints,
            skills:                         this._serializeSkills(),
            statistics:                     { ...this.statistics },
            achievements:                   Array.from(this.achievements),
            titles:                         Array.from(this.titles),
            currentTitle:                   this.currentTitle,
            settings:                       { ...this.settings },
            activeEffects:                  Object.fromEntries(this.activeEffects)
        };
    }

    deserialize(data) {
        Object.keys(data).forEach(key => {
            if (key === 'achievements' || key === 'titles') {
                this[key] = new Set(data[key]);
            } else if (key === 'activeEffects') {
                this[key] = new Map(Object.entries(data[key]));
            } else if (key === 'skills') {
                this._deserializeSkills(data[key]);
            } else if (typeof data[key] === 'object' && data[key] !== null && !Array.isArray(data[key])) {
                this[key] = { ...data[key] };
            } else {
                this[key] = data[key];
            }
        });
        this.experienceToNext = this._calcXpToNext(this.level);
        this.canGoLegendary   = (this.level >= XP_LEVELS_PER_CYCLE);
        this.isInitialized    = true;
        EventBus.emit('player_loaded', { player: this.serialize() });
    }

    destroy() {
        EventBus.off(GameEvents.DAY_PASSED,           this._onDayPassed,           this);
        EventBus.off('territory_claimed',             this._onTerritoryClaimed,    this);
        EventBus.off(GameEvents.BUILDING_CONSTRUCTED, this._onBuildingConstructed, this);
        EventBus.off(GameEvents.RESEARCH_COMPLETED,   this._onResearchCompleted,   this);
        EventBus.off('battle_won',                    this._onBattleWon,           this);
        EventBus.off('battle_lost',                   this._onBattleLost,          this);
        EventBus.off('alliance_formed',               this._onAllianceFormed,      this);
        EventBus.off('treaty_signed',                 this._onTreatySigned,        this);
        EventBus.off('spy_mission_success',           this._onSpyMission,          this);
        this.isInitialized = false;
    }
}

// ─── Globals ──────────────────────────────────────────────────────────────────

// Expose skill definitions and cost table for UI components. Guarded so the
// server can require() this module in Node (settings migration lives here)
// while the browser sandbox still gets its globals.
if (typeof window !== 'undefined') {
  window.SKILL_DEFS       = SKILL_DEFS;
  window.SKILL_COST_TABLE = SKILL_COST_TABLE;
  window.XP_GROWTH_FACTOR = XP_GROWTH_FACTOR;
  window.XP_BASE_PER_LEVEL = XP_BASE_PER_LEVEL;
  window.XP_LEVELS_PER_CYCLE = XP_LEVELS_PER_CYCLE;

  // Expose class so other systems (e.g. AI nations) can instantiate new instances
  window.PlayerClass = PlayerClass;
}

// Create the singleton (replaced when a real player is loaded / created).
// Skipped under plain Node require() (no EventBus/browser sandbox) so the
// server can import ensureSettingsDefaults without instantiating the class.
var Player = (typeof window !== 'undefined' && typeof EventBus !== 'undefined') ? new PlayerClass() : null;

function ensureSettingsDefaults(player) {
  if (!player) return player;
  player.settings = player.settings || {};
  const s = player.settings;
  s.notifications = Object.assign({ 
    battles: true, 
    trade: true, 
    diplomacy: true, 
    research: true, 
    general: true,
    // New comprehensive notification types
    warDeclared: true,
    warRoundEnd: true,
    warEnded: true,
    treatyProposed: true,
    treatyDecided: true,
    aidReceived: true,
    aidDecided: true,
    situationSpawned: true,
    situationResolved: true,
    researchCompleted: true,
    electionEvent: true,
    allianceEvent: true,
    messageReceived: true,
    // Per-type channel toggles (In-Game, Discord)
    channels: {
      warDeclared:       { inGame: true, discord: true },
      warRoundEnd:       { inGame: true, discord: false },
      warEnded:          { inGame: true, discord: true },
      treatyProposed:    { inGame: true, discord: true },
      treatyDecided:     { inGame: true, discord: true },
      aidReceived:       { inGame: true, discord: false },
      aidDecided:        { inGame: true, discord: false },
      situationSpawned:  { inGame: true, discord: false },
      situationResolved: { inGame: true, discord: false },
      researchCompleted: { inGame: true, discord: false },
      electionEvent:     { inGame: true, discord: false },
      allianceEvent:     { inGame: true, discord: true },
      messageReceived:   { inGame: true, discord: false },
    }
  }, s.notifications || {});
  s.privacy = Object.assign({ showOnline: true, allowMessages: true, showStatistics: true, showWarStats: true, showPoliticsStats: true, showCasinoStats: true, showSportsStats: true, showWrestlingStats: true, showSocialStats: true, showOnLeaderboards: true }, s.privacy || {});
  s.ui = Object.assign({ theme: 'standard', textSize: 'normal', nameFont: 'system', nameColor: '#e9ecec', nameColorAccent: '#a8a8a8', musicEnabled: true, musicVolume: 35, cardSet: 'white-red', diceType: 'red', diceStyle: 'digits', reduceMotion: false, thematicMusic: true, musicThemes: ['war', 'peace'] }, s.ui || {});

  // Canonical musicVolume is an integer 0–100. Legacy modal saves stored a
  // 0–1 float; migrate fractional values only (integers 0–100 are canonical,
  // and an integer 1 means 1%, not 100%).
  if (typeof s.ui.musicVolume === 'number' && s.ui.musicVolume <= 1 && !Number.isInteger(s.ui.musicVolume)) {
    s.ui.musicVolume = Math.round(s.ui.musicVolume * 100);
  }
  if (typeof s.ui.musicVolume === 'number') {
    s.ui.musicVolume = Math.max(0, Math.min(100, Math.round(s.ui.musicVolume)));
  } else {
    s.ui.musicVolume = 35;
  }

  // Legacy dice vocab: casino diceSet/diceColor ∈ {red,blue,green,gold,
  // silver,obsidian} have no asset folders for gold/silver/obsidian; map to
  // the nearest diceType ∈ assets/images/Dice/ color folders.
  const LEGACY_DICE_COLOR = { gold: 'yellow', silver: 'white', obsidian: 'black' };
  const DICE_TYPES = ['white', 'black', 'blue', 'green', 'purple', 'red', 'yellow'];
  const legacyDice = s.ui.diceType || s.ui.diceColor || s.ui.diceSet;
  if (legacyDice) {
    const mapped = LEGACY_DICE_COLOR[legacyDice] || legacyDice;
    s.ui.diceType = DICE_TYPES.includes(mapped) ? mapped : 'red';
  }
  delete s.ui.diceColor;
  delete s.ui.diceSet;
  if (s.ui.diceStyle === 'numbers') s.ui.diceStyle = 'digits';
  if (s.ui.diceStyle !== 'dots' && s.ui.diceStyle !== 'digits') s.ui.diceStyle = 'digits';

  // Legacy modal card sets were TitleCase; canonical server vocab is lowercase.
  const LEGACY_CARD_SETS = {
    'Classic': 'classic', 'Dark': 'dark', 'Light': 'light', 'Artistic': 'artistic',
    'Off-White': 'off-white', 'White & Red tinted': 'white-red', 'White & Red Tinted': 'white-red',
  };
  if (LEGACY_CARD_SETS[s.ui.cardSet]) s.ui.cardSet = LEGACY_CARD_SETS[s.ui.cardSet];
  const CARD_SETS = ['artistic', 'classic', 'dark', 'light', 'off-white', 'white-red'];
  if (!CARD_SETS.includes(s.ui.cardSet)) s.ui.cardSet = 'white-red';

  // Dead/zombie keys from retired settings surfaces: flag/culture images were
  // URL strings read by nobody (nation.flag + nation.national* are canonical),
  // and mapZoom/showTutorial were never wired to state. Drop them lazily so
  // legacy saves clean up on the next settings write without a save rewrite.
  delete s.ui.flagImage;
  delete s.ui.nationalFood;
  delete s.ui.nationalWater;
  delete s.ui.nationalPet;
  delete s.ui.mapZoom;
  delete s.ui.showTutorial;
  delete s.customImages;

  s.inventoryLayout = s.inventoryLayout || {};
  if (typeof s.inventoryLayout.reverseTierOrder !== 'boolean') s.inventoryLayout.reverseTierOrder = false;
  if (!s.inventoryLayout.categoryOrder || typeof s.inventoryLayout.categoryOrder !== 'object' || Array.isArray(s.inventoryLayout.categoryOrder)) {
    s.inventoryLayout.categoryOrder = {};
  }
  return player;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PlayerClass, Player, SKILL_DEFS, SKILL_COST_TABLE, XP_GROWTH_FACTOR, XP_BASE_PER_LEVEL, XP_LEVELS_PER_CYCLE, ensureSettingsDefaults };
}



>>>>>>> origin/main
