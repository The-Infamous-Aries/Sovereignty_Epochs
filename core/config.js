<<<<<<< HEAD
/**
 * Game Configuration and Constants
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 */
var GameConfig = {
    // Game Information
    GAME_TITLE: "Sovereignty Epochs",
    VERSION: "1.0.0",
    
    // ── Starting nation values ─────────────────────────────────────────────────
    // $10,000,000 money, 1,000 land (miles), 1,000 infra, 0 tech
    // First 10 map blocks (100 mi each) are free; after that cost money.
    INITIAL_RESOURCES: {
        money:     10_000_000
    },

    INITIAL_LAND:   1000,   // miles
    INITIAL_INFRA:  100,
    INITIAL_TECH:   0,     // Starting tech level; higher tech multiplies population growth (no longer gates existence)

    // Miles of land per visible map block
    MILES_PER_BLOCK: 100,
    // First N blocks given free at nation creation
    FREE_STARTING_BLOCKS: 10,

    // ── Starting player skill floors (base values before any skill points) ──
    BASE_ATTACK:   50,
    BASE_DEFENSE:  50,
    BASE_AIM:      10,    // % (not decimal — converted when used)
    BASE_ENERGY:   100,
    BASE_INTUITION: 50,
    BASE_LUCK:     5,     // %
    BASE_TAX_RATE: 2.5,   // % — matches the Taxation skill at level 0

    INITIAL_POPULATION: 100000,   // Final displayed pop at founding (neutral build)
    INITIAL_HAPPINESS:  50,
    INITIAL_GDP:        0,
    INITIAL_MILITARY:   50,   // = BASE_ATTACK + BASE_DEFENSE flat value

    // ── Time ──────────────────────────────────────────────────────────────
    // 1 turn = 1 real hour = 1 game day.  30 days/month, 12 months/year.
    GAME_SPEED: 3_600_000,   // ms — 1 real hour per turn
    MMO_MODE:   true,

    // ── Formulas (documented here, implemented in Nation.js) ─────────────
    //
    //  POPULATION:
    //    basePop    = Land * Infra * ageFactor
    //    techMult   = 1 + (effectiveTech * 0.1)   // tech=0 → ×1.0, tech=10 → ×2.0, no cap
    //    pop        = basePop * techMult * efficiencyMultipliers
    //    ageFactor  = max(1, nationAgeDays / 30)
    //    (Tech=0 is valid — nation starts with base population from land and infra alone)
    //
    //  LAND COST (per new 100-mile block after the first 10):
    //    cost = nextBlockNumber * (population / 1000) * 10
    //    where nextBlockNumber = current blocks owned + 1
    //
    //  INFRA COST (per +1 infra):
    //    cost = (currentInfra + 1) * (population / 1000) * 10
    //
    //  TECH COST (per +1 tech level):
    //    cost = nextTechLevel * (Land / 100) * (Infra / 100) * (population / 1000)
    //
    //  TAXABLE INCOME (per turn):
    //    taxableIncome = (Infra / 50) * population * Tech
    //
    //  TAX REVENUE (per turn):
    //    taxRevenue = taxableIncome * (taxRate / 100)
    //    taxRate starts at 2.5% (base); each Taxation skill level adds 2.5%
    //
    FORMULAS: {
        // ageFactor: max(1, totalDays / 30)
        AGE_FACTOR_DIVISOR:       30,
        // population = land * infra * tech * ageFactor
        POP_LAND_COEFF:           1,
        POP_INFRA_COEFF:          1,
        POP_TECH_COEFF:           1,
        // land/infra cost multipliers
        LAND_COST_POP_DIVISOR:    1000,
        LAND_COST_MULTIPLIER:     10,
        INFRA_COST_POP_DIVISOR:   1000,
        INFRA_COST_MULTIPLIER:    10,
        // tech cost multipliers
        TECH_COST_LAND_DIVISOR:   100,
        TECH_COST_INFRA_DIVISOR:  100,
        TECH_COST_POP_DIVISOR:    1000,
        // taxable income
        TAXABLE_INFRA_DIVISOR:    50,
    },
    
    // Player Progression System
    // XP formula: floor(234 × 1.025^(level-1) × legendaryLevel × tierMultiplier)
    // Tier multiplier: ×1 (levels 1–70), ×2 (71–80), ×4 (81–90), ×8 (91–100), doubling every 10 levels after 70
    // See Player.js — SKILL_DEFS and SKILL_COST_TABLE live there.
    PLAYER_LEVELS: {
        MAX_LEVEL:              200,       // No hard cap; XP scales exponentially post-70
        SKILL_POINTS_PER_LEVEL: 3,         // +3 per level → 210 total at level 70
        LEGENDARY_SKILL_REWARD: 1,         // +1 permanent legendary skill pt per cycle (post-70, every 10 levels)
        XP_BASE:                234,
        XP_GROWTH_FACTOR:       1.025
    },
    
    // Save System Settings
    SAVE: {
        AUTO_SAVE_INTERVAL: 300000, // 5 minutes in milliseconds
        MAX_SAVE_SLOTS: 10,
        COMPRESSION_ENABLED: true,
        BACKUP_COUNT: 3
    },
    
    // Debug Settings
    DEBUG: {
        ENABLED: true,
        LOG_LEVEL: 'info', // 'debug', 'info', 'warn', 'error'
        SHOW_FPS: false,
        SHOW_COORDINATES: false,
        UNLIMITED_RESOURCES: false
    },

    // Faction Colors — getter so GameConfig.FACTION_COLORS always returns
    // the live 10-color list from core/colors.js regardless of load order.
    // Returns a plain { key: hex, … } object for backwards compatibility.
    get FACTION_COLORS() {
        if (typeof GAME_COLORS === 'undefined') return {};
var out = {};
        for (const [k, v] of Object.entries(GAME_COLORS)) out[k] = v.hex;
        return out;
    },
    
    // UI Settings
    UI: {
        NOTIFICATION_DURATION: 5000,
        ANIMATION_DURATION: 300,
        TOOLTIP_DELAY: 500
    },
    
    // Player Skills — definitions live in entities/Player.js (SKILL_DEFS).
    // Keeping this stub so older code that references GameConfig.PLAYER_SKILLS
    // doesn't hard-crash; real skill logic uses SKILL_DEFS directly.
    PLAYER_SKILLS: {},

    // Experience Sources (flat XP rewards per activity)
    EXPERIENCE_SOURCES: {
        DAILY_LOGIN: 50,
        TERRITORY_CLAIMED: 500,
        BATTLE_WON: 1000,
        BATTLE_LOST: 250,
        ALLIANCE_FORMED: 750,
        RESEARCH_COMPLETED: 300,
        BUILDING_CONSTRUCTED: 150,
        TREATY_SIGNED: 400,
        SPY_MISSION_SUCCESS: 200,
        POPULATION_MILESTONE: 250,
        GDP_MILESTONE: 300
    },
    
    // Map Settings
    MAP: {
        WIDTH: 1200,
        HEIGHT: 800,
        INITIAL_ZOOM: 1.0,
        MIN_ZOOM: 0.5,
        MAX_ZOOM: 3.0,
        ZOOM_STEP: 0.1
    },
    
    // Building Costs
    BUILDING_COSTS: {
        HOUSE: { money: 1000 },
        FACTORY: { money: 5000 },
        FARM: { money: 2000 },
        POWER_PLANT: { money: 8000 },
        RESEARCH_CENTER: { money: 10000 },
        BARRACKS: { money: 3000 },
        HOSPITAL: { money: 6000 },
        SCHOOL: { money: 4000 }
    },
    
    // Military Unit Costs
    MILITARY_COSTS: {
        SOLDIER: { money: 100 },
        TANK: { money: 5000 },
        AIRCRAFT: { money: 20000 },
        SHIP: { money: 50000 }
    },

    // Aid Settings (nations can send aid to each other)
    AID: {
        COOLDOWN_MS: 3600000,       // 1 hour between aid sends
        MAX_AMOUNT: 1000000,        // Max money per aid transfer
        MIN_AMOUNT: 1000,           // Min money per aid transfer
    },
    
    // Population Growth
    POPULATION_GROWTH: {
        BASE_RATE: 0.001,        // 0.1% per day (legacy)
        HAPPINESS_MODIFIER: 0.002  // Additional growth based on happiness (legacy)
    },

    // ── New Population Formula Constants (§11) ─────────────────────────────────
    // All values are starting defaults in config, not hard-coded literals.
    POPULATION_FORMULA: {
        // Initial conditions
        INITIAL_POPULATION: 100000,          // Final displayed pop at founding (neutral build)
        INITIAL_LAND: 1000,                  // miles
        INITIAL_INFRA: 100,
        INITIAL_TECH: 0,
        AGE_FACTOR_AT_FOUNDING: 0.70,       // AgeFactor(0) = 0.70
        AGE_CUT_PER_DAY: 0.01,              // 30% → 0% cut over 30 days
        AGE_FULL_DAYS: 30,                  // Days until age cut fully decayed
        AGE_GAIN_PER_DAY: 0.0001,           // Post-day-30 additive gain (0.01%/day)
        AGE_GAIN_CAP: null,                 // Optional cap (null = uncapped)

        // Grace period
        GRACE_DAYS: 30,                     // Neutralize all graced factors to 1.0
        PHASE_IN_DAYS: 30,                  // Linear phase-in 30-60 days

        // Build exponents
        LAND_EXP: 0.6,
        INFRA_EXP: 0.9,
        TECH_DIVISOR: 500,                  // 1 + effectiveTech / 500

        // Scale factor
        SCALE_CAP: 1.6,
        SCALE_PER_DECADE: 0.12,

        // Vital rates (per year)
        BIRTH_BASE: 0.035,                  // 3.5% annual birth rate
        DEATH_BASE: 0.010,                  // 1.0% annual death rate

        // Mortality multipliers by age band (P0 calibration scalar applied)
        MORTALITY_MULT: {
            newborn: 2.0,
            infant: 1.6,
            toddler: 1.1,
            child: 0.7,
            teen: 0.55,
            youngAdult: 0.50,
            adult: 0.55,
            middleAged: 0.75,
            older: 1.4,
            senior: 2.6,
            elderly: 5.0
        },

        // Factor slopes/clamps (§3.3)
        HAPPINESS_FACTOR: { base: 0.80, slope: 0.004, clamp: [0.80, 1.20] },
        DISEASE_FACTOR: { base: 1.0, slope: -0.003, clamp: [0.70, 1.15] },
        CRIME_FACTOR: { base: 1.0, slope: -0.002, clamp: [0.80, 1.10] },
        LITERACY_FACTOR: { base: 0.85, slope: 0.003, clamp: [0.85, 1.15] },
        FOODWATER_BASE: 0.70,
        FOODWATER_WEIGHT: 0.15,             // per ratio (food + water)
        MILITARY_WEIGHTS: { soldier: 1, spy: 2, tank: 4, aircraft: 6, missile: 8, ship: 10, nuke: 20 },
        MILITARY_LOW: 0.10,
        MILITARY_HIGH: 0.45,

        // Event loss recovery
        EVENT_RECOVERY_PER_DAY: 0.005,

        // Population clamps
        POP_FLOOR: 1000,
        POP_CEILING: 1e15,
        DIRECT_CLAMP: [0.25, 4.0],

        // Education advancement rates (per real day)
        EDU_PRIMARY_RATE: 0.01,
        EDU_SECONDARY_RATE: 0.005,
        EDU_HIGHER_RATE: 0.002,

        // Birth factors (§6.3)
        BIRTH_HAPPINESS_BASE: 0.5,
        BIRTH_HAPPINESS_SCALE: 0.01,        // 0.5 + happiness/100
        BIRTH_DISEASE_BASE: 1.0,
        BIRTH_DISEASE_SCALE: 0.01,          // max(0.1, 1 - disease/100)
        BIRTH_ENV_BASE: 0.5,
        BIRTH_ENV_SCALE: 0.01,              // 0.5 + environment/100
        BIRTH_TECH_SCALE: 0.002,            // 1 + min(effTech * 0.002, 0.5)

        // Death factors (§6.3)
        DEATH_HAPPINESS_SCALE: 0.25,        // 1 + max(0, (50-h)/50) * 0.25
        DEATH_DISEASE_SCALE: 0.25,          // 1 + min(max(d,0)/100, 1) * 0.25
        DEATH_LITERACY_HEALTH_MAX_REDUCTION: 0.30, // Up to -30%
    },
    
    // Happiness Factors
    HAPPINESS_FACTORS: {
        UNEMPLOYMENT_PENALTY: -0.5,
        HEALTHCARE_BONUS: 0.3,
        EDUCATION_BONUS: 0.2,
        SAFETY_BONUS: 0.4,
        PROSPERITY_BONUS: 0.6
    },
    
    // Research Categories
    RESEARCH_CATEGORIES: {
        MILITARY: "military",
        ECONOMIC: "economic",
        INFRASTRUCTURE: "infrastructure",
        SOCIAL: "social",
        ENVIRONMENTAL: "environmental"
    },
    
    // Government Types
    GOVERNMENT_TYPES: {
        DEMOCRACY: {
            name: "Democracy",
            economyBonus: 1.1,
            militaryBonus: 0.9,
            happinessBonus: 1.2,
            corruptionPenalty: 0.95
        },
        MONARCHY: {
            name: "Monarchy",
            economyBonus: 1.0,
            militaryBonus: 1.1,
            happinessBonus: 0.9,
            corruptionPenalty: 0.9
        },
        REPUBLIC: {
            name: "Republic",
            economyBonus: 1.05,
            militaryBonus: 1.0,
            happinessBonus: 1.1,
            corruptionPenalty: 0.98
        },
        DICTATORSHIP: {
            name: "Dictatorship",
            economyBonus: 0.9,
            militaryBonus: 1.3,
            happinessBonus: 0.7,
            corruptionPenalty: 0.8
        }
    },
    
    // Economic Policies
    ECONOMIC_POLICIES: {
        CAPITALIST: { growth: 1.2, inequality: 1.3, innovation: 1.4 },
        SOCIALIST: { growth: 0.9, inequality: 0.7, welfare: 1.5 },
        MIXED: { growth: 1.0, inequality: 1.0, stability: 1.2 }
    },
};

// Resource Types Enumeration
var ResourceTypes = {
    MONEY: 'money',
    MATERIALS: 'materials',
    FOOD: 'food',
    ENERGY: 'energy',
    TECHNOLOGY: 'technology'
};

// Building Types Enumeration
var BuildingTypes = {
    RESIDENTIAL: 'residential',
    COMMERCIAL: 'commercial',
    INDUSTRIAL: 'industrial',
    MILITARY: 'military',
    GOVERNMENT: 'government',
    SPECIAL: 'special'
};

// Military Unit Types Enumeration
var MilitaryUnitTypes = {
    INFANTRY: 'infantry',
    ARMORED: 'armored',
    NAVAL: 'naval',
    AIR_FORCE: 'air_force',
    NUCLEAR: 'nuclear'
};

// Game Events Enumeration
var GameEvents = {
    // Game State
    GAME_STARTED: 'game_started',
    GAME_PAUSED: 'game_paused',
    GAME_RESUMED: 'game_resumed',
    GAME_SAVED: 'game_saved',
    GAME_LOADED: 'game_loaded',
    
    // Time Events
    DAY_PASSED: 'day_passed',
    MONTH_PASSED: 'month_passed',
    YEAR_PASSED: 'year_passed',
    
    // Nation Events
    NATION_CREATED: 'nation_created',
    NATION_UPDATED: 'nation_updated',
    NATION_LOADED:  'nation_loaded',
    RESOURCES_CHANGED: 'resources_changed',
    POPULATION_CHANGED: 'population_changed',
    HAPPINESS_CHANGED: 'happiness_changed',
    
    // Government & Religion Events
    GOVERNMENT_DEMAND: 'government_demand',
    GOVERNMENT_CHANGED: 'government_changed',
    RELIGION_DEMAND: 'religion_demand',
    RELIGION_CHANGED: 'religion_changed',

    // Player Progression Events
    PLAYER_LEVEL_UP:          'player_level_up',
    PLAYER_WENT_LEGENDARY:    'player_went_legendary',
    SKILL_UPGRADED:           'skill_upgraded',
    LEGENDARY_SKILL_ALLOCATED:'legendary_skill_allocated',
    EXPERIENCE_GAINED:        'experience_gained',
    ACHIEVEMENT_UNLOCKED:     'achievement_unlocked',
    
    // Building Events
    BUILDING_CONSTRUCTED: 'building_constructed',
    BUILDING_UPGRADED: 'building_upgraded',
    BUILDING_DESTROYED: 'building_destroyed',
    
    // Military Events
    UNIT_RECRUITED: 'unit_recruited',
    UNIT_DEPLOYED: 'unit_deployed',
    BATTLE_STARTED: 'battle_started',
    BATTLE_ENDED: 'battle_ended',
    
    // Diplomacy Events
    ALLIANCE_FORMED: 'alliance_formed',
    WAR_DECLARED: 'war_declared',
    PEACE_TREATY: 'peace_treaty',
    TRADE_AGREEMENT: 'trade_agreement',
    AID_SENT: 'aid_sent',
    AID_RECEIVED: 'aid_received',
    
    // Research Events
    RESEARCH_COMPLETED: 'research_completed',
    RESEARCH_STARTED: 'research_started',
    TECHNOLOGY_UNLOCKED: 'technology_unlocked',

    // Nation Territory / Infrastructure / Military Events
    TERRITORY_ADDED: 'territory_added',
    TERRITORY_REMOVED: 'territory_removed',
    INFRASTRUCTURE_BUILT: 'infrastructure_built',
    MILITARY_TRAINED: 'military_trained',
    DIPLOMATIC_RELATION_CHANGED: 'diplomatic_relation_changed',

    // Misc Nation events used in Nation.js
    RANDOM_EVENT: 'random_event',
    ANNUAL_REPORT: 'annual_report',

    // Equipment & Loot Events
    EQUIPMENT_ITEM_ACQUIRED: 'equipment_item_acquired',
    EQUIPMENT_ITEM_EQUIPPED: 'equipment_item_equipped',
    EQUIPMENT_ITEM_UNEQUIPPED: 'equipment_item_unequipped',
    EQUIPMENT_ITEM_BROKEN: 'equipment_item_broken',
    EQUIPMENT_SET_BONUS_ACTIVE: 'equipment_set_bonus_active',
    EQUIPMENT_CHEST_OPENED: 'equipment_chest_opened',
    
    // UI Events
    MODAL_OPENED: 'modal_opened',
    MODAL_CLOSED: 'modal_closed',
    NOTIFICATION_SHOWN: 'notification_shown',

    // Global System Events
    GLOBAL_AVERAGES_UPDATED: 'global_averages_updated',
    GLOBAL_ENVIRONMENT_CALCULATED: 'global_environment_calculated',
    GLOBAL_DISEASE_SPAWN_CHECK: 'global_disease_spawn_check',
    GLOBAL_DISEASE_OUTBREAK: 'global_disease_outbreak',
    GLOBAL_MAJORITY_SHIFTED: 'global_majority_shifted',
    GLOBAL_SPECIAL_OFFER: 'global_special_offer',
    GLOBAL_SPORTS_STATS_UPDATED: 'global_sports_stats_updated',
    GLOBAL_EDUCATION_BUILDING_STATS_UPDATED: 'global_education_building_stats_updated',
    GLOBAL_WAR_STATS_UPDATED: 'global_war_stats_updated',
    GLOBAL_MILITARY_UNIT_STATS_UPDATED: 'global_military_unit_stats_updated',
    GLOBAL_CURRENCY_STATS_UPDATED: 'global_currency_stats_updated',
    GLOBAL_DISEASE_STATS_UPDATED: 'global_disease_stats_updated',
    GLOBAL_POPULATION_DEMOGRAPHICS_UPDATED: 'global_population_demographics_updated',

    // Lottery Events
    LOTTERY_DRAWING_COMPLETE: 'lottery_drawing_complete',
    LOTTERY_PRIZE_WON: 'lottery_prize_won',
    LOTTERY_TICKET_PURCHASED: 'lottery_ticket_purchased'
};

// Export for module systems (if used)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GameConfig, ResourceTypes, BuildingTypes, MilitaryUnitTypes, GameEvents };
}

// Expose on window for browser script tags
if (typeof window !== 'undefined') {
    window.GameConfig = GameConfig;
    window.ResourceTypes = ResourceTypes;
    window.BuildingTypes = BuildingTypes;
    window.MilitaryUnitTypes = MilitaryUnitTypes;
    window.GameEvents = GameEvents;
}


=======
/**
 * Game Configuration and Constants
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 */
var GameConfig = {
    // Game Information
    GAME_TITLE: "Sovereignty Epochs",
    VERSION: "1.0.0",
    
    // ── Starting nation values ─────────────────────────────────────────────────
    // $10,000,000 money, 1,000 land (miles), 1,000 infra, 0 tech
    // First 10 map blocks (100 mi each) are free; after that cost money.
    INITIAL_RESOURCES: {
        money:     10_000_000
    },

    INITIAL_LAND:   1000,   // miles
    INITIAL_INFRA:  100,
    INITIAL_TECH:   0,     // Starting tech level; higher tech multiplies population growth (no longer gates existence)

    // Miles of land per visible map block
    MILES_PER_BLOCK: 100,
    // First N blocks given free at nation creation
    FREE_STARTING_BLOCKS: 10,

    // ── Starting player skill floors (base values before any skill points) ──
    BASE_ATTACK:   50,
    BASE_DEFENSE:  50,
    BASE_AIM:      10,    // % (not decimal — converted when used)
    BASE_ENERGY:   100,
    BASE_INTUITION: 50,
    BASE_LUCK:     5,     // %
    BASE_TAX_RATE: 2.5,   // % — matches the Taxation skill at level 0

    INITIAL_POPULATION: 100000,   // Final displayed pop at founding (neutral build)
    INITIAL_HAPPINESS:  50,
    INITIAL_GDP:        0,
    INITIAL_MILITARY:   50,   // = BASE_ATTACK + BASE_DEFENSE flat value

    // ── Time ──────────────────────────────────────────────────────────────
    // 1 turn = 1 real hour = 1 game day.  30 days/month, 12 months/year.
    GAME_SPEED: 3_600_000,   // ms — 1 real hour per turn
    MMO_MODE:   true,

    // ── Formulas (documented here, implemented in Nation.js) ─────────────
    //
    //  POPULATION:
    //    basePop    = Land * Infra * ageFactor
    //    techMult   = 1 + (effectiveTech * 0.1)   // tech=0 → ×1.0, tech=10 → ×2.0, no cap
    //    pop        = basePop * techMult * efficiencyMultipliers
    //    ageFactor  = max(1, nationAgeDays / 30)
    //    (Tech=0 is valid — nation starts with base population from land and infra alone)
    //
    //  LAND COST (per new 100-mile block after the first 10):
    //    cost = nextBlockNumber * (population / 1000) * 10
    //    where nextBlockNumber = current blocks owned + 1
    //
    //  INFRA COST (per +1 infra):
    //    cost = (currentInfra + 1) * (population / 1000) * 10
    //
    //  TECH COST (per +1 tech level):
    //    cost = nextTechLevel * (Land / 100) * (Infra / 100) * (population / 1000)
    //
    //  TAXABLE INCOME (per turn):
    //    taxableIncome = (Infra / 50) * population * Tech
    //
    //  TAX REVENUE (per turn):
    //    taxRevenue = taxableIncome * (taxRate / 100)
    //    taxRate starts at 2.5% (base); each Taxation skill level adds 2.5%
    //
    FORMULAS: {
        // ageFactor: max(1, totalDays / 30)
        AGE_FACTOR_DIVISOR:       30,
        // population = land * infra * tech * ageFactor
        POP_LAND_COEFF:           1,
        POP_INFRA_COEFF:          1,
        POP_TECH_COEFF:           1,
        // land/infra cost multipliers
        LAND_COST_POP_DIVISOR:    1000,
        LAND_COST_MULTIPLIER:     10,
        INFRA_COST_POP_DIVISOR:   1000,
        INFRA_COST_MULTIPLIER:    10,
        // tech cost multipliers
        TECH_COST_LAND_DIVISOR:   100,
        TECH_COST_INFRA_DIVISOR:  100,
        TECH_COST_POP_DIVISOR:    1000,
        // taxable income
        TAXABLE_INFRA_DIVISOR:    50,
    },
    
    // Player Progression System
    // XP formula: floor(234 × 1.025^(level-1) × legendaryLevel × tierMultiplier)
    // Tier multiplier: ×1 (levels 1–70), ×2 (71–80), ×4 (81–90), ×8 (91–100), doubling every 10 levels after 70
    // See Player.js — SKILL_DEFS and SKILL_COST_TABLE live there.
    PLAYER_LEVELS: {
        MAX_LEVEL:              200,       // No hard cap; XP scales exponentially post-70
        SKILL_POINTS_PER_LEVEL: 3,         // +3 per level → 210 total at level 70
        LEGENDARY_SKILL_REWARD: 1,         // +1 permanent legendary skill pt per cycle (post-70, every 10 levels)
        XP_BASE:                234,
        XP_GROWTH_FACTOR:       1.025
    },
    
    // Save System Settings
    SAVE: {
        AUTO_SAVE_INTERVAL: 300000, // 5 minutes in milliseconds
        MAX_SAVE_SLOTS: 10,
        COMPRESSION_ENABLED: true,
        BACKUP_COUNT: 3
    },
    
    // Debug Settings
    DEBUG: {
        ENABLED: true,
        LOG_LEVEL: 'info', // 'debug', 'info', 'warn', 'error'
        SHOW_FPS: false,
        SHOW_COORDINATES: false,
        UNLIMITED_RESOURCES: false
    },

    // Faction Colors — getter so GameConfig.FACTION_COLORS always returns
    // the live 10-color list from core/colors.js regardless of load order.
    // Returns a plain { key: hex, … } object for backwards compatibility.
    get FACTION_COLORS() {
        if (typeof GAME_COLORS === 'undefined') return {};
var out = {};
        for (const [k, v] of Object.entries(GAME_COLORS)) out[k] = v.hex;
        return out;
    },
    
    // UI Settings
    UI: {
        NOTIFICATION_DURATION: 5000,
        ANIMATION_DURATION: 300,
        TOOLTIP_DELAY: 500
    },
    
    // Player Skills — definitions live in entities/Player.js (SKILL_DEFS).
    // Keeping this stub so older code that references GameConfig.PLAYER_SKILLS
    // doesn't hard-crash; real skill logic uses SKILL_DEFS directly.
    PLAYER_SKILLS: {},

    // Experience Sources (flat XP rewards per activity)
    EXPERIENCE_SOURCES: {
        DAILY_LOGIN: 50,
        TERRITORY_CLAIMED: 500,
        BATTLE_WON: 1000,
        BATTLE_LOST: 250,
        ALLIANCE_FORMED: 750,
        RESEARCH_COMPLETED: 300,
        BUILDING_CONSTRUCTED: 150,
        TREATY_SIGNED: 400,
        SPY_MISSION_SUCCESS: 200,
        POPULATION_MILESTONE: 250,
        GDP_MILESTONE: 300
    },
    
    // Map Settings
    MAP: {
        WIDTH: 1200,
        HEIGHT: 800,
        INITIAL_ZOOM: 1.0,
        MIN_ZOOM: 0.5,
        MAX_ZOOM: 3.0,
        ZOOM_STEP: 0.1
    },
    
    // Building Costs
    BUILDING_COSTS: {
        HOUSE: { money: 1000 },
        FACTORY: { money: 5000 },
        FARM: { money: 2000 },
        POWER_PLANT: { money: 8000 },
        RESEARCH_CENTER: { money: 10000 },
        BARRACKS: { money: 3000 },
        HOSPITAL: { money: 6000 },
        SCHOOL: { money: 4000 }
    },
    
    // Military Unit Costs
    MILITARY_COSTS: {
        SOLDIER: { money: 100 },
        TANK: { money: 5000 },
        AIRCRAFT: { money: 20000 },
        SHIP: { money: 50000 }
    },

    // Aid Settings (nations can send aid to each other)
    AID: {
        COOLDOWN_MS: 3600000,       // 1 hour between aid sends
        MAX_AMOUNT: 1000000,        // Max money per aid transfer
        MIN_AMOUNT: 1000,           // Min money per aid transfer
    },
    
    // Population Growth
    POPULATION_GROWTH: {
        BASE_RATE: 0.001,        // 0.1% per day (legacy)
        HAPPINESS_MODIFIER: 0.002  // Additional growth based on happiness (legacy)
    },

    // ── New Population Formula Constants (§11) ─────────────────────────────────
    // All values are starting defaults in config, not hard-coded literals.
    POPULATION_FORMULA: {
        // Initial conditions
        INITIAL_POPULATION: 100000,          // Final displayed pop at founding (neutral build)
        INITIAL_LAND: 1000,                  // miles
        INITIAL_INFRA: 100,
        INITIAL_TECH: 0,
        AGE_FACTOR_AT_FOUNDING: 0.70,       // AgeFactor(0) = 0.70
        AGE_CUT_PER_DAY: 0.01,              // 30% → 0% cut over 30 days
        AGE_FULL_DAYS: 30,                  // Days until age cut fully decayed
        AGE_GAIN_PER_DAY: 0.0001,           // Post-day-30 additive gain (0.01%/day)
        AGE_GAIN_CAP: null,                 // Optional cap (null = uncapped)

        // Grace period
        GRACE_DAYS: 30,                     // Neutralize all graced factors to 1.0
        PHASE_IN_DAYS: 30,                  // Linear phase-in 30-60 days

        // Build exponents
        LAND_EXP: 0.6,
        INFRA_EXP: 0.9,
        TECH_DIVISOR: 500,                  // 1 + effectiveTech / 500

        // Scale factor
        SCALE_CAP: 1.6,
        SCALE_PER_DECADE: 0.12,

        // Vital rates (per year)
        BIRTH_BASE: 0.035,                  // 3.5% annual birth rate
        DEATH_BASE: 0.010,                  // 1.0% annual death rate

        // Mortality multipliers by age band (P0 calibration scalar applied)
        MORTALITY_MULT: {
            newborn: 2.0,
            infant: 1.6,
            toddler: 1.1,
            child: 0.7,
            teen: 0.55,
            youngAdult: 0.50,
            adult: 0.55,
            middleAged: 0.75,
            older: 1.4,
            senior: 2.6,
            elderly: 5.0
        },

        // Factor slopes/clamps (§3.3)
        HAPPINESS_FACTOR: { base: 0.80, slope: 0.004, clamp: [0.80, 1.20] },
        DISEASE_FACTOR: { base: 1.0, slope: -0.003, clamp: [0.70, 1.15] },
        CRIME_FACTOR: { base: 1.0, slope: -0.002, clamp: [0.80, 1.10] },
        LITERACY_FACTOR: { base: 0.85, slope: 0.003, clamp: [0.85, 1.15] },
        FOODWATER_BASE: 0.70,
        FOODWATER_WEIGHT: 0.15,             // per ratio (food + water)
        MILITARY_WEIGHTS: { soldier: 1, spy: 2, tank: 4, aircraft: 6, missile: 8, ship: 10, nuke: 20 },
        MILITARY_LOW: 0.10,
        MILITARY_HIGH: 0.45,

        // Event loss recovery
        EVENT_RECOVERY_PER_DAY: 0.005,

        // Population clamps
        POP_FLOOR: 1000,
        POP_CEILING: 1e15,
        DIRECT_CLAMP: [0.25, 4.0],

        // Education advancement rates (per real day)
        EDU_PRIMARY_RATE: 0.01,
        EDU_SECONDARY_RATE: 0.005,
        EDU_HIGHER_RATE: 0.002,

        // Birth factors (§6.3)
        BIRTH_HAPPINESS_BASE: 0.5,
        BIRTH_HAPPINESS_SCALE: 0.01,        // 0.5 + happiness/100
        BIRTH_DISEASE_BASE: 1.0,
        BIRTH_DISEASE_SCALE: 0.01,          // max(0.1, 1 - disease/100)
        BIRTH_ENV_BASE: 0.5,
        BIRTH_ENV_SCALE: 0.01,              // 0.5 + environment/100
        BIRTH_TECH_SCALE: 0.002,            // 1 + min(effTech * 0.002, 0.5)

        // Death factors (§6.3)
        DEATH_HAPPINESS_SCALE: 0.25,        // 1 + max(0, (50-h)/50) * 0.25
        DEATH_DISEASE_SCALE: 0.25,          // 1 + min(max(d,0)/100, 1) * 0.25
        DEATH_LITERACY_HEALTH_MAX_REDUCTION: 0.30, // Up to -30%
    },
    
    // Happiness Factors
    HAPPINESS_FACTORS: {
        UNEMPLOYMENT_PENALTY: -0.5,
        HEALTHCARE_BONUS: 0.3,
        EDUCATION_BONUS: 0.2,
        SAFETY_BONUS: 0.4,
        PROSPERITY_BONUS: 0.6
    },
    
    // Research Categories
    RESEARCH_CATEGORIES: {
        MILITARY: "military",
        ECONOMIC: "economic",
        INFRASTRUCTURE: "infrastructure",
        SOCIAL: "social",
        ENVIRONMENTAL: "environmental"
    },
    
    // Government Types
    GOVERNMENT_TYPES: {
        DEMOCRACY: {
            name: "Democracy",
            economyBonus: 1.1,
            militaryBonus: 0.9,
            happinessBonus: 1.2,
            corruptionPenalty: 0.95
        },
        MONARCHY: {
            name: "Monarchy",
            economyBonus: 1.0,
            militaryBonus: 1.1,
            happinessBonus: 0.9,
            corruptionPenalty: 0.9
        },
        REPUBLIC: {
            name: "Republic",
            economyBonus: 1.05,
            militaryBonus: 1.0,
            happinessBonus: 1.1,
            corruptionPenalty: 0.98
        },
        DICTATORSHIP: {
            name: "Dictatorship",
            economyBonus: 0.9,
            militaryBonus: 1.3,
            happinessBonus: 0.7,
            corruptionPenalty: 0.8
        }
    },
    
    // Economic Policies
    ECONOMIC_POLICIES: {
        CAPITALIST: { growth: 1.2, inequality: 1.3, innovation: 1.4 },
        SOCIALIST: { growth: 0.9, inequality: 0.7, welfare: 1.5 },
        MIXED: { growth: 1.0, inequality: 1.0, stability: 1.2 }
    },
};

// Resource Types Enumeration
var ResourceTypes = {
    MONEY: 'money',
    MATERIALS: 'materials',
    FOOD: 'food',
    ENERGY: 'energy',
    TECHNOLOGY: 'technology'
};

// Building Types Enumeration
var BuildingTypes = {
    RESIDENTIAL: 'residential',
    COMMERCIAL: 'commercial',
    INDUSTRIAL: 'industrial',
    MILITARY: 'military',
    GOVERNMENT: 'government',
    SPECIAL: 'special'
};

// Military Unit Types Enumeration
var MilitaryUnitTypes = {
    INFANTRY: 'infantry',
    ARMORED: 'armored',
    NAVAL: 'naval',
    AIR_FORCE: 'air_force',
    NUCLEAR: 'nuclear'
};

// Game Events Enumeration
var GameEvents = {
    // Game State
    GAME_STARTED: 'game_started',
    GAME_PAUSED: 'game_paused',
    GAME_RESUMED: 'game_resumed',
    GAME_SAVED: 'game_saved',
    GAME_LOADED: 'game_loaded',
    
    // Time Events
    DAY_PASSED: 'day_passed',
    MONTH_PASSED: 'month_passed',
    YEAR_PASSED: 'year_passed',
    
    // Nation Events
    NATION_CREATED: 'nation_created',
    NATION_UPDATED: 'nation_updated',
    NATION_LOADED:  'nation_loaded',
    RESOURCES_CHANGED: 'resources_changed',
    POPULATION_CHANGED: 'population_changed',
    HAPPINESS_CHANGED: 'happiness_changed',
    
    // Government & Religion Events
    GOVERNMENT_DEMAND: 'government_demand',
    GOVERNMENT_CHANGED: 'government_changed',
    RELIGION_DEMAND: 'religion_demand',
    RELIGION_CHANGED: 'religion_changed',

    // Player Progression Events
    PLAYER_LEVEL_UP:          'player_level_up',
    PLAYER_WENT_LEGENDARY:    'player_went_legendary',
    SKILL_UPGRADED:           'skill_upgraded',
    LEGENDARY_SKILL_ALLOCATED:'legendary_skill_allocated',
    EXPERIENCE_GAINED:        'experience_gained',
    ACHIEVEMENT_UNLOCKED:     'achievement_unlocked',
    
    // Building Events
    BUILDING_CONSTRUCTED: 'building_constructed',
    BUILDING_UPGRADED: 'building_upgraded',
    BUILDING_DESTROYED: 'building_destroyed',
    
    // Military Events
    UNIT_RECRUITED: 'unit_recruited',
    UNIT_DEPLOYED: 'unit_deployed',
    BATTLE_STARTED: 'battle_started',
    BATTLE_ENDED: 'battle_ended',
    
    // Diplomacy Events
    ALLIANCE_FORMED: 'alliance_formed',
    WAR_DECLARED: 'war_declared',
    PEACE_TREATY: 'peace_treaty',
    TRADE_AGREEMENT: 'trade_agreement',
    AID_SENT: 'aid_sent',
    AID_RECEIVED: 'aid_received',
    
    // Research Events
    RESEARCH_COMPLETED: 'research_completed',
    RESEARCH_STARTED: 'research_started',
    TECHNOLOGY_UNLOCKED: 'technology_unlocked',

    // Nation Territory / Infrastructure / Military Events
    TERRITORY_ADDED: 'territory_added',
    TERRITORY_REMOVED: 'territory_removed',
    INFRASTRUCTURE_BUILT: 'infrastructure_built',
    MILITARY_TRAINED: 'military_trained',
    DIPLOMATIC_RELATION_CHANGED: 'diplomatic_relation_changed',

    // Misc Nation events used in Nation.js
    RANDOM_EVENT: 'random_event',
    ANNUAL_REPORT: 'annual_report',

    // Equipment & Loot Events
    EQUIPMENT_ITEM_ACQUIRED: 'equipment_item_acquired',
    EQUIPMENT_ITEM_EQUIPPED: 'equipment_item_equipped',
    EQUIPMENT_ITEM_UNEQUIPPED: 'equipment_item_unequipped',
    EQUIPMENT_ITEM_BROKEN: 'equipment_item_broken',
    EQUIPMENT_SET_BONUS_ACTIVE: 'equipment_set_bonus_active',
    EQUIPMENT_CHEST_OPENED: 'equipment_chest_opened',
    
    // UI Events
    MODAL_OPENED: 'modal_opened',
    MODAL_CLOSED: 'modal_closed',
    NOTIFICATION_SHOWN: 'notification_shown',

    // Global System Events
    GLOBAL_AVERAGES_UPDATED: 'global_averages_updated',
    GLOBAL_ENVIRONMENT_CALCULATED: 'global_environment_calculated',
    GLOBAL_DISEASE_SPAWN_CHECK: 'global_disease_spawn_check',
    GLOBAL_DISEASE_OUTBREAK: 'global_disease_outbreak',
    GLOBAL_MAJORITY_SHIFTED: 'global_majority_shifted',
    GLOBAL_SPECIAL_OFFER: 'global_special_offer',
    GLOBAL_SPORTS_STATS_UPDATED: 'global_sports_stats_updated',
    GLOBAL_EDUCATION_BUILDING_STATS_UPDATED: 'global_education_building_stats_updated',
    GLOBAL_WAR_STATS_UPDATED: 'global_war_stats_updated',
    GLOBAL_MILITARY_UNIT_STATS_UPDATED: 'global_military_unit_stats_updated',
    GLOBAL_CURRENCY_STATS_UPDATED: 'global_currency_stats_updated',
    GLOBAL_DISEASE_STATS_UPDATED: 'global_disease_stats_updated',
    GLOBAL_POPULATION_DEMOGRAPHICS_UPDATED: 'global_population_demographics_updated',

    // Lottery Events
    LOTTERY_DRAWING_COMPLETE: 'lottery_drawing_complete',
    LOTTERY_PRIZE_WON: 'lottery_prize_won',
    LOTTERY_TICKET_PURCHASED: 'lottery_ticket_purchased'
};

// Export for module systems (if used)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GameConfig, ResourceTypes, BuildingTypes, MilitaryUnitTypes, GameEvents };
}

// Expose on window for browser script tags
if (typeof window !== 'undefined') {
    window.GameConfig = GameConfig;
    window.ResourceTypes = ResourceTypes;
    window.BuildingTypes = BuildingTypes;
    window.MilitaryUnitTypes = MilitaryUnitTypes;
    window.GameEvents = GameEvents;
}


>>>>>>> origin/main
