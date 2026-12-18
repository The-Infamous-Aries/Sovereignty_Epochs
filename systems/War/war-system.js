<<<<<<< HEAD
/**
 * War System - Combat and Battle Mechanics
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 * MilitaryUnit entity is the truth source for units.
 * PopulationSystem is the truth source for population.
 */

// ── Dependency: WarTermsSystem (casus belli, peace mechanics, loot/destruction formulas) ──
var _warTermsSys = null;
if (typeof require !== 'undefined') {
    try { _warTermsSys = require('./war-terms-system.js'); } catch(e) {}
}
if (!_warTermsSys && typeof window !== 'undefined') {
    _warTermsSys = window.WarTermsSystem;
}

// ── Counter-Mode pre-roll (mirrors server/world-war.js resolveCounterMode) ──
// Properties:
// - R is always in [0, 1]
// - reducedDamage is in [0, incomingDamage]
// - pool values never go below 0
// - consumed quantity equals floor(pool[type] * R) for each type
// - attackerWeight = 0: returns incomingDamage unchanged (missiles/nukes-only attack)
function resolveCounterMode(w, defenderNationIds, incomingDamage, sentUnits) {
    const attackerWeight = (sentUnits.soldiers || 0) * 0.01
        + (sentUnits.tanks || 0) * 0.1
        + (sentUnits.aircraft || 0) * 0.3
        + (sentUnits.ships || 0) * 0.5;

    if (attackerWeight === 0) return incomingDamage; // weapons-only attack; counter pool does not engage

    let counterWeight = 0;
    for (const nationId of defenderNationIds) {
        const pool = (w.counterUnits && w.counterUnits[nationId]) || {};
        counterWeight += (pool.soldiers || 0) * 0.01
            + (pool.tanks || 0) * 0.1
            + (pool.aircraft || 0) * 0.3
            + (pool.ships || 0) * 0.5;
    }

    if (counterWeight === 0) return incomingDamage; // no counter units; pass through

    const R = Math.min(1.0, counterWeight / attackerWeight);
    const reducedDamage = Math.floor(incomingDamage * (1 - R));

    // Consume counter units proportionally
    for (const nationId of defenderNationIds) {
        const pool = w.counterUnits && w.counterUnits[nationId];
        if (!pool) continue;
        for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
            const consumed = Math.floor((pool[type] || 0) * R);
            pool[type] = Math.max(0, (pool[type] || 0) - consumed);
        }
    }

    return reducedDamage;
}

class WarSystem {
    constructor() {
        this.activeWars = new Map(); // warId -> war data
        this.historicalWars = new Map(); // warId -> completed war data (permanent archive)
        this.warCounter = 1;

        // Timer tracking for cleanup
        this.roundTimeouts = new Map(); // warId -> setTimeout ID

        // Per-nation cumulative war statistics (across all wars, active + historical)
        this.nationWarStats = new Map(); // nationId -> { warsWon, warsLost, warsDraw, totalDamageDealt, totalDamageReceived, totalUnitsKilled, totalUnitsLost, totalInfraDestroyed, totalInfraReceived, totalLootGained, totalLootLost, totalAttacks, totalBattles }

        // Relationship combat tracking (for stats and leaderboards)
        // nationId -> { sameSideFriends: Map<friendId, count>, vsFoes: Map<foeId, count> }
        this.relationshipCombatStats = new Map();

        // War Terms System - truth source for casus belli, peace mechanics, loot/destruction formulas
        this.warTermsSystem = new _warTermsSys();

        // War configuration
        this.MAX_SIDES = 2; // Attacker vs Defender sides
        this.ROUNDS_PER_WAR = 3; // Best of 3
        this.ROUND_DURATION_HOURS = 4;
        this.PREPARATION_MINUTES = 15;

        // Missile/Nuke damage values
        this.MISSILE_BASE_DAMAGE = 500; // Infra damage
        this.NUKE_BASE_DAMAGE = 2000;   // Infra damage
        this.MISSILE_HAPPINESS_PENALTY = 5;
        this.NUKE_HAPPINESS_PENALTY = 15;

        // Deploy Virus configuration
        this.VIRUS_BASE_INFECTION_RATE = 0.10; // 10% base
        this.VIRUS_MAX_INFECTION_RATE = 1.00; // 100% max
        this.VIRUS_SPY_BONUS_PER_SPY = 0.005; // 0.5% per attacking spy
        this.VIRUS_DEFENSE_PENALTY_PER_DEF_SPY = 0.003; // 0.3% per defending spy
        this.VIRUS_MIN_DISEASE_DURATION = 3; // days
        this.VIRUS_MAX_DISEASE_DURATION = 7; // days

        this.initialize();
    }

    /**
     * Initialize the war system
     */
    async initialize() {
        console.log('Initializing War System...');

        // Bind event listeners
        this.bindEvents();

        console.log('War System initialized');
        return true;
    }

    /**
     * Bind system events
     */
    bindEvents() {
        this._onDeclareWar = (data) => this.handleWarDeclaration(data);
        this._onJoinWar = (data) => this.handleJoinWar(data);
        this._onWarAttack = (data) => this.handleWarAttack(data);
        this._onMissileLaunch = (data) => this.handleMissileLaunch(data);
        this._onNukeLaunch = (data) => this.handleNukeLaunch(data);
        this._onSpyOperation = (data) => this.handleSpyOperation(data);
        this._onSueForPeace = (data) => this.handleSueForPeace(data);
        this._onOfferPeaceTerms = (data) => this.handleOfferPeaceTerms(data);
        this._onAcceptPeaceTerms = (data) => this.handleAcceptPeaceTerms(data);
        this._onRejectPeaceTerms = (data) => this.handleRejectPeaceTerms(data);
        this._onRoundTimer = (data) => this.processRoundEnd(data);

        EventBus.on('declare_war', this._onDeclareWar);
        EventBus.on('join_war', this._onJoinWar);
        EventBus.on('attack_in_war', this._onWarAttack);
        EventBus.on('launch_missile_in_war', this._onMissileLaunch);
        EventBus.on('launch_nuke_in_war', this._onNukeLaunch);
        EventBus.on('launch_spy_operation', this._onSpyOperation);
        EventBus.on('sue_for_peace', this._onSueForPeace);
        EventBus.on('offer_peace_terms', this._onOfferPeaceTerms);
        EventBus.on('accept_peace_terms', this._onAcceptPeaceTerms);
        EventBus.on('reject_peace_terms', this._onRejectPeaceTerms);
        EventBus.on('round_timer', this._onRoundTimer);
    }

    /**
     * Declare war between two nations or alliances
     * warType: 'solo_nation', 'nation', 'solo_alliance', 'alliance'
     *   - solo_nation: Nation vs Nation, other nations CANNOT join
     *   - nation: Nation vs Nation, other nations CAN join
     *   - solo_alliance: Alliance vs Alliance, other alliances CANNOT join
     *   - alliance: Alliance vs Alliance, other alliances CAN join
     */
    declareWar(data) {
        const {
            attackerNationId,
            defenderNationId,
            warType = 'nation',
            casusBelliId = 'general_dispute',
            reason = 'Territorial Dispute'
        } = data;

        // Validate war type
var validWarTypes = ['solo_nation', 'nation', 'solo_alliance', 'alliance'];
        if (!validWarTypes.includes(warType)) {
            throw new Error(`Invalid war type: ${warType}. Must be one of: ${validWarTypes.join(', ')}`);
        }

        // Validate casus belli
        if (!this.warTermsSystem.isValidCasusBelli(casusBelliId)) {
            throw new Error(`Invalid casus belli: ${casusBelliId}`);
        }

        // Validate war type restrictions
        if (warType === 'solo_nation' || warType === 'solo_alliance') {
            // Solo wars: only the two participants, no one else can join
            // (enforced in joinWar via war.solo flag)
        }

        // Validation checks
        if (attackerNationId === defenderNationId) {
            throw new Error('Cannot declare war on yourself');
        }
var attackerNation = this.getNationById(attackerNationId);
var defenderNation = this.getNationById(defenderNationId);

        if (!attackerNation || !defenderNation) {
            throw new Error('One or both nations not found');
        }

        // Register starting nations with WarTermsSystem so peace-term lookups resolve by id
        this.warTermsSystem.registerNation(attackerNation);
        this.warTermsSystem.registerNation(defenderNation);

        // Check war type compatibility with alliances
        if (warType === 'solo_nation' && attackerNation.allianceId) {
            throw new Error('Solo nation wars cannot involve alliance members');
        }
        if (warType === 'solo_nation' && defenderNation.allianceId) {
            throw new Error('Solo nation wars cannot target alliance members');
        }

        // Check if attacker has available offensive war slots
        if (!this.hasAvailableOffensiveSlots(attackerNation)) {
            throw new Error('No available offensive war slots. Build Command Centers to increase capacity.');
        }

        // Check if defender has available defensive war slots
        if (!this.hasAvailableDefensiveSlots(defenderNation)) {
            throw new Error('Target nation has no available defensive war slots.');
        }

        // Check if nations are already at war
        if (this.areNationsAtWar(attackerNationId, defenderNationId)) {
            throw new Error('Nations are already at war');
        }

        // Diplomacy system peace pact / alliance peace treaty check
        if (window.DiplomacySystem && typeof window.DiplomacySystem.canDeclareWar === 'function') {
var warCheck = window.DiplomacySystem.canDeclareWar(attackerNationId, defenderNationId);
            if (!warCheck.allowed) {
                throw new Error(`Cannot declare war: ${warCheck.reason}`);
            }
        }

        // Relic: Candle of Peace — defender holding candle cannot be declared on
        if (defenderNation.relics && defenderNation.relics.some(r => r.relicId === 'candle-of-peace')) {
            throw new Error('Cannot declare war: target nation holds the Candle of Peace');
        }

        // Relic: Relic Liberation — defender must hold ≥1 relic, attacker must hold <2
        if (casusBelliId === 'relic_liberation') {
var defenderRelics = defenderNation.relics || [];
            if (defenderRelics.length === 0) {
                throw new Error('Cannot declare Relic Liberation: target nation holds no relics');
            }
var attackerRelics = attackerNation.relics || [];
            if (attackerRelics.length >= 2) {
                throw new Error('Cannot declare Relic Liberation: attacker already holds 2 relics');
            }
        }

        // Sanction check - neither attacker nor defender can be under attack sanctions
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var attackerCheck = window.motionSystem.canPerformAction(attackerNationId, defenderNationId, 'attack');
            if (!attackerCheck.allowed) {
                throw new Error(`Cannot declare war: ${attackerCheck.reason}`);
            }
var defenderCheck = window.motionSystem.canPerformAction(defenderNationId, attackerNationId, 'attack');
            if (!defenderCheck.allowed) {
                throw new Error(`Cannot declare war: target nation is under sanctions: ${defenderCheck.reason}`);
            }
        }

        // Create new war
var warId = `war_${this.warCounter++}`;
var startTime = Date.now() + (this.PREPARATION_MINUTES * 60 * 1000);

        // Track wars fought for award system
        attackerNation.statistics.warsFought = (attackerNation.statistics.warsFought || 0) + 1;
        defenderNation.statistics.warsFought = (defenderNation.statistics.warsFought || 0) + 1;

        // Get MilitaryUnit entities for each nation (truth source for units)
var attackerMilitaryUnits = this.getMilitaryUnitEntities(attackerNation);
var defenderMilitaryUnits = this.getMilitaryUnitEntities(defenderNation);

        // Get war type and casus belli modifiers
var warTypeMod = this.warTermsSystem.getWarTypeModifier(warType);
var cbMod = this.warTermsSystem.getCasusBelli(casusBelliId);
var war = {
            id: warId,
            warType: warType,
            casusBelliId: casusBelliId,
            casusBelli: cbMod ? { ...cbMod } : null,
            warTypeMod: warTypeMod ? { ...warTypeMod } : null,
            solo: warType === 'solo_nation' || warType === 'solo_alliance',
            reason: reason,
            startTime: startTime,
            status: 'preparing', // preparing, active, ended
            currentRound: 0,
            rounds: [],
            originalAttacker: attackerNationId,
            originalDefender: defenderNationId,

            sides: {
                attacker: {
                    nations: [attackerNationId],
                    alliances: new Set(),
                    totalDamage: 0,
                    totalDamageReceived: 0,
                    totalLootGained: 0,
                    totalLootLost: 0,
                    roundsWon: 0,
                    units: this.getNationMilitaryUnitsSummary(attackerNation),
                    militaryUnitEntities: attackerMilitaryUnits, // Map of unitId -> MilitaryUnit
                    damageRankings: new Map(), // nationId -> damage dealt
                    damageReceivedRankings: new Map(), // nationId -> damage received
                    allianceRankings: new Map(), // allianceId -> total alliance damage
                    missilesFired: 0,
                    nukesFired: 0,
                    spyOperations: new Map() // nationId -> operation results
                },
                defender: {
                    nations: [defenderNationId],
                    alliances: new Set(),
                    totalDamage: 0,
                    totalDamageReceived: 0,
                    totalLootGained: 0,
                    totalLootLost: 0,
                    roundsWon: 0,
                    units: this.getNationMilitaryUnitsSummary(defenderNation),
                    militaryUnitEntities: defenderMilitaryUnits, // Map of unitId -> MilitaryUnit
                    damageRankings: new Map(),
                    damageReceivedRankings: new Map(),
                    allianceRankings: new Map(),
                    missilesFired: 0,
                    nukesFired: 0,
                    spyOperations: new Map()
                }
            },

            // Treaty obligations tracking
            treatyObligations: new Map(), // allianceId -> { type, fulfilled, requiredParticipation, currentParticipation }

            // War statistics
            totalAttacks: 0,
            participantStats: new Map(),

            // War Advantages state
            advantages: {
                attacker: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 },
                defender: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 }
            },
            attackStreaks: {},
            sabotageStrikes: { attacker: { missiles: 0, nukes: 0 }, defender: { missiles: 0, nukes: 0 } },
            lossOfFaith: { attacker: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 }, defender: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 } },
            nextRoundAttrition: null,
            nextRoundFortification: false,
            counterUnits: {}
        };

        // Initialize participant stats for starting nations (joinWar handles joiners)
        war.participantStats.set(attackerNationId, {
            attacks: 0,
            damage: 0,
            roundDamage: 0,
            damageReceived: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {},
            unitsKilled: {},
            infraDestroyed: 0,
            infraReceived: 0,
            lootGained: 0,
            roundLootGained: 0,
            lootLost: 0,
            userStatuses: {
                tableTurner: false,
                damageLeader: false,
                scavenger: false
            }
        });
        war.participantStats.set(defenderNationId, {
            attacks: 0,
            damage: 0,
            roundDamage: 0,
            damageReceived: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {},
            unitsKilled: {},
            infraDestroyed: 0,
            infraReceived: 0,
            lootGained: 0,
            roundLootGained: 0,
            lootLost: 0,
            userStatuses: {
                tableTurner: false,
                damageLeader: false,
                scavenger: false
            }
        });

        // Process treaty obligations
        this.processTreatyObligations(war, attackerNation, defenderNation);

        this.activeWars.set(warId, war);

        // Schedule round start
var roundStartTimeout = setTimeout(() => {
            this.startWarRound(warId);
            this.roundTimeouts.delete(warId);
        }, this.PREPARATION_MINUTES * 60 * 1000);
        this.roundTimeouts.set(warId, roundStartTimeout);

        // Emit events
        this.safeEmit('war_declared', {
            warId: warId,
            warType: warType,
            war: war,
            attacker: attackerNation,
            defender: defenderNation
        });

        console.log(`War declared: ${attackerNation.name} vs ${defenderNation.name} (${warType})`);
        return warId;
    }

    /**
     * Get MilitaryUnit entities for a nation (truth source for units)
     */
    getMilitaryUnitEntities(nation) {
var entities = new Map();
var units = nation.militaryUnits || {};
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'spies', 'missiles', 'nukes'];

        unitTypes.forEach(type => {
var count = units[type] || 0;
            if (count > 0) {
                // Create MilitaryUnit entity as the truth source for these units
                // skipNationUpdate: true because Nation.militaryUnits already has these counted
var militaryUnit = new MilitaryUnit(type, count, nation.id, { skipNationUpdate: true });
                entities.set(type, militaryUnit);
            }
        });

        return entities;
    }

    /**
     * Get military unit summary for a nation (numbers only, for backward compat)
     */
    getNationMilitaryUnitsSummary(nation) {
        return {
            soldiers: nation.militaryUnits?.soldiers || 0,
            tanks: nation.militaryUnits?.tanks || 0,
            aircraft: nation.militaryUnits?.aircraft || 0,
            ships: nation.militaryUnits?.ships || 0,
            spies: nation.militaryUnits?.spies || 0,
            missiles: nation.militaryUnits?.missiles || 0,
            nukes: nation.militaryUnits?.nukes || 0
        };
    }

    /**
     * Get total military-eligible population from Population System (truth source for population)
     */
    getMilitaryEligiblePopulation(nationId) {
var nation = this.getNationById(nationId);
        if (!nation || !window.PopulationSystem) return 0;
        return window.PopulationSystem.getMilitaryEligiblePopulation();
    }

    /**
     * Compute effective weight for a single nation's MilitaryUnit entities
     * Mirrors MilitaryUnit.calculateEffectiveStrength exactly:
     * baseStrength × (condition/100) × (1 + experienceBonus) × (morale/100) × (1 + improvementEffectivenessBonus)
     * + (attackBonus + defenseBonus) × quantity × governmentBonus
     * Returns { ground, air, sea } where ground = soldiers+tanks, air = aircraft, sea = ships.
     */
    nationEffectiveWeight(nationId, warSide) {
var nation = this.getNationById(nationId);
        if (!nation) return { ground: 0, air: 0, sea: 0 };
var unitEntities = warSide?.militaryUnitEntities || new Map();
var improvements = nation.improvementEffects || {};
var player = this.getPlayerByNationId(nationId);
var attackBonus = player ? player.getSkillValue('attack') || 0 : 0;
var defenseBonus = player ? player.getSkillValue('defense') || 0 : 0;
var govBonus = nation.governmentType?.militaryBonus || 1;
var morale = nation.nationStats?.militaryMorale || 100;
var ground = 0, air = 0, sea = 0;

        // Soldiers
var su = unitEntities.get('soldiers');
        if (su && su.quantity > 0) {
var str = su.quantity * 0.01;
            str *= (su.condition / 100);
            str *= (1 + Math.min(0.5, su.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.soldierEffectiveness || 0));
            str += (attackBonus + defenseBonus) * su.quantity * govBonus;
            ground += str;
        }

        // Tanks
var tu = unitEntities.get('tanks');
        if (tu && tu.quantity > 0) {
var str = tu.quantity * 0.1;
            str *= (tu.condition / 100);
            str *= (1 + Math.min(0.5, tu.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.tankEffectiveness || 0));
            str += (attackBonus + defenseBonus) * tu.quantity * govBonus;
            ground += str;
        }

        // Aircraft
var au = unitEntities.get('aircraft');
        if (au && au.quantity > 0) {
var str = au.quantity * 0.3;
            str *= (au.condition / 100);
            str *= (1 + Math.min(0.5, au.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.aircraftEffectiveness || 0));
            str += (attackBonus + defenseBonus) * au.quantity * govBonus;
            air += str;
        }

        // Ships
var cu = unitEntities.get('ships');
        if (cu && cu.quantity > 0) {
var str = cu.quantity * 0.5;
            str *= (cu.condition / 100);
            str *= (1 + Math.min(0.5, cu.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.shipEffectiveness || 0));
            str += (attackBonus + defenseBonus) * cu.quantity * govBonus;
            sea += str;
        }

        return { ground, air, sea };
    }

    /**
     * Sum effective weight across all nations on a war side.
     */
    sideEffectiveWeight(warSide) {
        if (!warSide) return { ground: 0, air: 0, sea: 0 };
var ground = 0, air = 0, sea = 0;
        for (const nationId of warSide.nations) {
var w = this.nationEffectiveWeight(nationId, warSide);
            ground += w.ground;
            air += w.air;
            sea += w.sea;
        }
        return { ground, air, sea };
    }

    /**
     * Compute effective weight for a set of *sent* units (no MilitaryUnit entity condition/experience modifiers).
     * Uses the same base formula as nationEffectiveWeight but reads quantities from the units object.
     * Returns { ground, air, sea }.
     */
    sentUnitEffectiveWeightFromUnits(units, nation, player) {
        if (!nation || !player) return { ground: 0, air: 0, sea: 0 };
        const improvements = nation.improvementEffects || {};
        const attackBonus = player.getSkillValue('attack') || 0;
        const defenseBonus = player.getSkillValue('defense') || 0;
        const govBonus = nation.governmentType?.militaryBonus || 1;
        const morale = (nation.nationStats?.militaryMorale || 100) / 100;

        let ground = 0, air = 0, sea = 0;

        const soldiers = units.soldiers || 0;
        if (soldiers > 0) {
            let str = soldiers * 0.01 * morale * (1 + (improvements.soldierEffectiveness || 0));
            str += (attackBonus + defenseBonus) * soldiers * govBonus;
            ground += str;
        }
        const tanks = units.tanks || 0;
        if (tanks > 0) {
            let str = tanks * 0.1 * morale * (1 + (improvements.tankEffectiveness || 0));
            str += (attackBonus + defenseBonus) * tanks * govBonus;
            ground += str;
        }
        const aircraft = units.aircraft || 0;
        if (aircraft > 0) {
            let str = aircraft * 0.3 * morale * (1 + (improvements.aircraftEffectiveness || 0));
            str += (attackBonus + defenseBonus) * aircraft * govBonus;
            air += str;
        }
        const ships = units.ships || 0;
        if (ships > 0) {
            let str = ships * 0.5 * morale * (1 + (improvements.shipEffectiveness || 0));
            str += (attackBonus + defenseBonus) * ships * govBonus;
            sea += str;
        }
        return { ground, air, sea };
    }

    /**
     * Compute simplified weight of the counter pool for one side across all its nations.
     * No MilitaryUnit entity modifiers — counter pool units are pre-committed and use base weights.
     * domain: 'ground' | 'air' | 'sea'
     */
    counterPoolWeight(war, side, domain) {
        if (!war || !war.sides?.[side]) return 0;
        let total = 0;
        for (const nationId of war.sides[side].nations) {
            const pool = (war.counterUnits && war.counterUnits[nationId]) || {};
            if (domain === 'ground') total += (pool.soldiers || 0) * 0.01 + (pool.tanks || 0) * 0.1;
            else if (domain === 'air') total += (pool.aircraft || 0) * 0.3;
            else if (domain === 'sea') total += (pool.ships || 0) * 0.5;
        }
        return total;
    }

    /**
     * Get total population from Population System (truth source for population)
     */
    getTotalPopulation(nationId) {
var nation = this.getNationById(nationId);
        if (!nation || !window.PopulationSystem) return 0;
        return window.PopulationSystem.getTotalPopulation();
    }

    /**
     * Join an existing war
     */
    joinWar(data) {
        const { warId, nationId, side } = data; // side: 'attacker' or 'defender'
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }

        // Solo wars: no one else can join
        if (war.solo) {
            throw new Error('This is a solo war - no other nations can join');
        }

        if (war.status !== 'preparing' && war.status !== 'active') {
            throw new Error('Cannot join ended war');
        }
var nation = this.getNationById(nationId);
        if (!nation) {
            throw new Error('Nation not found');
        }

        // Check war type compatibility
        if (war.warType === 'solo_nation' && nation.allianceId) {
            throw new Error('Solo nation wars cannot involve alliance members');
        }

        // Enforce max participants per side based on war type modifier
var warTypeMod = this.warTermsSystem.getWarTypeModifier(war.warType);
        if (warTypeMod && warTypeMod.maxParticipantsPerSide) {
var maxPerSide = warTypeMod.maxParticipantsPerSide;
var sideData = war.sides[side];
            if (war.warType === 'solo_alliance' || war.warType === 'alliance') {
                // Limit is on whole alliances; multiple nations from same alliance count as one
var willAddNewAlliance = nation.allianceId && !sideData.alliances.has(nation.allianceId);
var prospectiveAlliances = sideData.alliances.size + (willAddNewAlliance ? 1 : 0);
                if (prospectiveAlliances > maxPerSide) {
                    throw new Error(
                        `This side already has the maximum of ${maxPerSide} alliances. Cannot join.`
                    );
                }
            } else {
                // Limit is on nations
                if (sideData.nations.length >= maxPerSide) {
                    throw new Error(
                        `This side already has the maximum of ${maxPerSide} nations. Cannot join.`
                    );
                }
            }
        }

        // Register joining nation with WarTermsSystem so peace-term lookups resolve by id
        this.warTermsSystem.registerNation(nation);

        // Check if nation has appropriate war slots based on side joining
        if (side === 'attacker') {
            if (!this.hasAvailableOffensiveSlots(nation)) {
                throw new Error('No available offensive war slots');
            }
        } else {
            if (!this.hasAvailableDefensiveSlots(nation)) {
                throw new Error('No available defensive war slots');
            }
        }

        // Check if already in this war
        if (war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId)) {
            throw new Error('Already participating in this war');
        }

        // Add nation to war
        war.sides[side].nations.push(nationId);

        // Initialize Counter Mode pool for the joining nation
        war.counterUnits ||= {};
        if (!war.counterUnits[nationId]) {
            war.counterUnits[nationId] = { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
        }

        // Track wars fought for award system
        nation.statistics.warsFought = (nation.statistics.warsFought || 0) + 1;

        // Track alliance participation
        if (nation.allianceId) {
            war.sides[side].alliances.add(nation.allianceId);
        }

        // Add nation's military unit entities
var nationUnitEntities = this.getMilitaryUnitEntities(nation);
        this.addUnitEntitiesToSide(war.sides[side], nationUnitEntities);

        // Add nation's military units summary
var nationUnits = this.getNationMilitaryUnitsSummary(nation);
        this.addUnitsToSide(war.sides[side], nationUnits);

        // Initialize damage rankings
        war.sides[side].damageRankings.set(nationId, 0);
        if (nation.allianceId) {
            if (!war.sides[side].allianceRankings.has(nation.allianceId)) {
                war.sides[side].allianceRankings.set(nation.allianceId, 0);
            }
        }

        // Initialize participant stats
        war.participantStats.set(nationId, {
            attacks: 0,
            damage: 0,
            roundDamage: 0,
            damageReceived: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {},
            unitsKilled: {},
            infraDestroyed: 0,
            infraReceived: 0,
            lootGained: 0,
            roundLootGained: 0,
            lootLost: 0,
            userStatuses: {
                tableTurner: false,
                damageLeader: false,
                scavenger: false
            }
        });

        this.safeEmit('war_joined', {
            warId: warId,
            nationId: nationId,
            side: side,
            nation: nation
        });

        console.log(`${nation.name} joined war ${warId} on ${side} side`);
        return true;
    }

    /**
     * Assign units to or clear the Counter Mode pool for the calling nation.
     *
     * Counter Mode invariant:
     *   nation.militaryUnits[type] + war.counterUnits[nationId][type]
     *   === pre-assignment value for each eligible type
     *   (holds after assignment, after consumption, and after war end)
     *
     * **Validates: Counter Mode pre-assignment conservation property**
     *
     * @param {object} data
     * @param {string} data.warId
     * @param {string} data.nationId
     * @param {boolean} [data.clear]      - true to return pool to nation (preparing only)
     * @param {object}  [data.units]      - { soldiers, tanks, aircraft, ships } to assign
     */
    setCounter(data) {
        const { warId, nationId } = data;
        const war = this.activeWars.get(warId);
        const nation = this.getNationById(nationId);
        if (!war || !nation) throw new Error('War not found');

        // Check participant and not ended
        const inWar =
            war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId);
        if (!inWar || war.status === 'ended') throw new Error('War not found');

        // Ensure counterUnits exists (back-fill for existing wars)
        war.counterUnits = war.counterUnits || {};

        if (data.clear === true) {
            if (war.status !== 'preparing') {
                throw new Error('Can only clear counter pool during preparation');
            }
            const pool = war.counterUnits[nationId];
            for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
                nation.militaryUnits[type] =
                    (nation.militaryUnits[type] || 0) + (pool ? (pool[type] || 0) : 0);
            }
            war.counterUnits[nationId] = { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
            return;
        }

        // Assignment path
        if (war.status !== 'active' && war.status !== 'preparing') {
            throw new Error('War not found');
        }
        const units = data.units || {};
        for (const forbidden of ['missiles', 'nukes', 'spies']) {
            if (units[forbidden] !== undefined) {
                throw new Error('Only soldiers/tanks/aircraft/ships eligible for Counter Mode');
            }
        }
        const eligibleTypes = ['soldiers', 'tanks', 'aircraft', 'ships'];
        for (const type of eligibleTypes) {
            const qty = units[type] || 0;
            if (!Number.isSafeInteger(qty) || qty < 0) {
                throw new Error(`Invalid quantity for ${type}`);
            }
            if (qty > (nation.militaryUnits[type] || 0)) {
                throw new Error(`Insufficient ${type}`);
            }
        }
        if (eligibleTypes.reduce((s, t) => s + (units[t] || 0), 0) < 1) {
            throw new Error('At least 1 unit must be assigned to Counter Mode');
        }
        war.counterUnits[nationId] = war.counterUnits[nationId] ||
            { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
        for (const type of eligibleTypes) {
            nation.militaryUnits[type] -= units[type] || 0;
            war.counterUnits[nationId][type] += units[type] || 0;
        }
    }

    /**
     * Execute attack in war with full skill integration
     */
    executeAttack(data) {
        const { warId, attackerNationId, targetSide } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
        if (!attackerNation) {
            throw new Error('Attacker nation not found');
        }

        var attackerPlayer = this.getPlayerByNationId(attackerNationId);
        if (!attackerPlayer) {
            throw new Error('Attacker player not found');
        }

        // Property: any payload with sum < 1, negative values, or quantities
        // exceeding stock is rejected with zero state changes.
        if (data.units != null) {
            const units = data.units;
            const types = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];
            let total = 0;
            for (const type of types) {
                const qty = units[type] || 0;
                if (!Number.isSafeInteger(qty) || qty < 0)
                    throw new Error(`Invalid quantity for ${type}`);
                if (qty > (attackerNation.militaryUnits[type] || 0))
                    throw new Error(`Insufficient ${type}`);
                total += qty;
            }
            if (total < 1) throw new Error('At least 1 unit must be sent');
        }

        // Sanction check - attacker cannot attack if sanctioned against target side nations
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var targetNations = war.sides[targetSide].nations || [];
            for (const targetNationId of targetNations) {
var attackCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
                if (!attackCheck.allowed) {
                    throw new Error(`Cannot attack: ${attackCheck.reason}`);
                }
            }
        }

        // Calculate base attack damage (uses sent units when provided by the
        // in-war unit-selection payload; falls back to full nation units)
var baseDamage = this.calculateBaseDamage(attackerNation, attackerPlayer, war, data.units);
var finalDamage = baseDamage;

        // Check for critical hit
var isCritical = this.rollCriticalHit(attackerPlayer, attackerNationId, war);
        if (isCritical) {
var critDamage = this.calculateCriticalDamage(baseDamage, attackerPlayer, attackerNationId, war);
            finalDamage += critDamage;
        }

        // Apply all bonuses (including treaties)
var attackerSide = this.getAttackerSide(war, attackerNationId);
        finalDamage = this.applyAttackBonuses(finalDamage, attackerNation, attackerPlayer, war, attackerSide);

        // --- War Advantages: streak tracking and grant/removal ---
        // Property: for any attack where sentUnits.soldiers === 0 AND sentUnits.tanks === 0,
        // war.attackStreaks[nationId].ground is identical before and after the attack.
        // Reworked: acting weight comes from SENT units (sentUnitEffectiveWeightFromUnits),
        // opposing weight comes from the opposing side's COUNTER POOL (counterPoolWeight).
        // Each domain is gated on the corresponding unit type being sent; if none are sent,
        // that domain's streak is left unchanged.
        const sentUnits = data.units || {};
        const actingSideData = war.sides[attackerSide];
        const opposingSideKey = attackerSide === 'attacker' ? 'defender' : 'attacker';
        const oppAdv = war.advantages[opposingSideKey];

        if (!war.attackStreaks[attackerNationId]) {
            war.attackStreaks[attackerNationId] = { ground: 0, air: 0, sea: 0 };
        }
        const streak = war.attackStreaks[attackerNationId];

        const sentWeight = this.sentUnitEffectiveWeightFromUnits(sentUnits, attackerNation, attackerPlayer);

        // GROUND — only if soldiers or tanks sent
        if ((sentUnits.soldiers || 0) + (sentUnits.tanks || 0) > 0) {
            const actingW = sentWeight.ground;
            const opposingW = this.counterPoolWeight(war, opposingSideKey, 'ground');
            if (actingW > opposingW * 1.25) {
                streak.ground++;
                if (streak.ground === 3) {
                    war.advantages[attackerSide].ground = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
                }
            } else {
                streak.ground = 0;
            }
            if (oppAdv.ground && actingW >= opposingW * 0.66) {
                oppAdv.ground = null;
            }
        } // else: no ground units — streak.ground unchanged

        // AIR — only if aircraft sent
        if ((sentUnits.aircraft || 0) > 0) {
            const actingW = sentWeight.air;
            const opposingW = this.counterPoolWeight(war, opposingSideKey, 'air');
            if (actingW > opposingW * 1.25) {
                streak.air++;
                if (streak.air === 3) {
                    war.advantages[attackerSide].air = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
                }
            } else {
                streak.air = 0;
            }
            if (oppAdv.air && actingW >= opposingW * 0.66) {
                oppAdv.air = null;
            }
        }

        // SEA + BLOCKADE — only if ships sent
        if ((sentUnits.ships || 0) > 0) {
            const actingW = sentWeight.sea;
            const opposingW = this.counterPoolWeight(war, opposingSideKey, 'sea');
            if (actingW > opposingW * 1.25) {
                streak.sea++;
                if (streak.sea === 3) {
                    war.advantages[attackerSide].sea = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
                }
            } else {
                streak.sea = 0;
            }
            // Naval Blockade: 1 attack, >1.33x ship weight
            if (actingW > opposingW * 1.33 && !war.advantages[attackerSide].blockade) {
                war.advantages[attackerSide].blockade = { grantedBy: attackerNationId, blockaderSide: attackerSide, blockadeWeight: actingW };
            }
            if (oppAdv.blockade && actingW >= (oppAdv.blockadeWeight || 0) * 0.5) {
                oppAdv.blockade = null;
            }
            if (oppAdv.sea && actingW >= opposingW * 0.66) {
                oppAdv.sea = null;
            }
        }


        // Process parry tennis for all defending nations
var defendingSide = war.sides[targetSide];
var totalDefenseDamage = 0;

        // 5.3 — Counter-mode pre-roll: reduce conventional damage before defense rolls.
        // Use the defender side's nations as the counter pool source.
        // Missiles/nukes in data.units do NOT contribute to attackerWeight.
        const counterSentUnits = data.units || {};
        const counterDefenderNationIds = (war.sides[targetSide] && war.sides[targetSide].nations) || [];
        finalDamage = resolveCounterMode(war, counterDefenderNationIds, finalDamage, counterSentUnits);

        // For each defender, run parry tennis exchange (max 3 back-and-forth)
        defendingSide.nations.forEach(defenderNationId => {
            var tennisResult = this.executeParryTennis(attackerNationId, defenderNationId, finalDamage, war);
            totalDefenseDamage += tennisResult.damageToAttacker;
            finalDamage = tennisResult.damageToDefender;
        });

        // Apply damage to war round
var currentRound = war.rounds[war.currentRound - 1];
        if (!currentRound) {
            throw new Error('No active war round found');
        }

        currentRound.damage[attackerSide] += finalDamage;
        currentRound.damage[targetSide] += totalDefenseDamage;

        // Track per-round damage for Damage Leader evaluation
var attStatsRound = war.participantStats.get(attackerNationId);
        if (attStatsRound) {
            attStatsRound.roundDamage += finalDamage;
        }

        // Award XP for war damage dealt
        try {
            if (window.XPGoalsSystem) {
                window.XPGoalsSystem.awardWarDamage(finalDamage, { warId: war.id, attackerNationId });
            }
        } catch(e) {}

        // Track damage received for defending nations (distribute counter damage among defenders)
var defenderCount = defendingSide.nations.length;
var damagePerDefender = defenderCount > 0 ? Math.floor(totalDefenseDamage / defenderCount) : 0;
var remainingDamage = totalDefenseDamage;

        defendingSide.nations.forEach((defenderNationId, index) => {
var stats = war.participantStats.get(defenderNationId);
            // Last defender gets any remainder from integer division
var defenderDamage = index === defenderCount - 1 ? remainingDamage : damagePerDefender;
            remainingDamage -= defenderDamage;
            if (stats) {
                stats.damageReceived += defenderDamage;
            }
            // Award XP for defender counter-damage
            try {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarDamage(defenderDamage, { warId: war.id, defenderNationId });
                }
            } catch(e) {}
            // Update damage received rankings
            war.sides[targetSide].damageReceivedRankings.set(
                defenderNationId,
                (war.sides[targetSide].damageReceivedRankings.get(defenderNationId) || 0) + defenderDamage
            );
        });

        // Update damage rankings in real-time
        this.updateDamageRankings(war, attackerNationId, finalDamage, attackerSide);
        if (totalDefenseDamage > 0) {
            // Distribute defense damage among defenders for ranking
var defensePerDefender = Math.floor(totalDefenseDamage / defendingSide.nations.length);
            defendingSide.nations.forEach(defenderNationId => {
                this.updateDamageRankings(war, defenderNationId, defensePerDefender, targetSide);
            });
        }

        // Track damage received for attacker (from counter-damage)
var attackerStats = war.participantStats.get(attackerNationId);
        if (attackerStats) {
            attackerStats.damageReceived += totalDefenseDamage;
        }

        // Calculate loot and destruction from this attack using WarTermsSystem
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';

        // Get attacker tech and skills
        attackerNation = this.getNationById(attackerNationId);
var attackerTech = attackerNation?.tech || 0;
var attackerSkills = attackerPlayer ? {
            aim: attackerPlayer.getSkillValue('aim') || 0,
            luck: attackerPlayer.getSkillValue('luck') || 0,
            critical: attackerPlayer.getSkillValue('critical') || 0,
            criticalLevel: attackerPlayer.skills.critical ? attackerPlayer.skills.critical.level + attackerPlayer.skills.critical.legendaryBonusPts : 0,
            attack: attackerPlayer.getSkillValue('attack') || 0,
            defense: attackerPlayer.getSkillValue('defense') || 0,
            parry: attackerPlayer.getSkillValue('parry') || 0,
            parryLevel: attackerPlayer.skills.parry ? attackerPlayer.skills.parry.level + attackerPlayer.skills.parry.legendaryBonusPts : 0
        } : {};

        // Get defender tech and skills (primary defender on target side)
var defenderNationId = defendingSide.nations[0];
var defenderPlayer = defenderNationId ? this.getPlayerByNationId(defenderNationId) : null;
var defenderNation = defenderNationId ? this.getNationById(defenderNationId) : null;
var defenderTech = defenderNation?.tech || 0;
var defenderSkills = defenderPlayer ? {
            aim: defenderPlayer.getSkillValue('aim') || 0,
            luck: defenderPlayer.getSkillValue('luck') || 0,
            critical: defenderPlayer.getSkillValue('critical') || 0,
            criticalLevel: defenderPlayer.skills.critical ? defenderPlayer.skills.critical.level + defenderPlayer.skills.critical.legendaryBonusPts : 0,
            attack: defenderPlayer.getSkillValue('attack') || 0,
            defense: defenderPlayer.getSkillValue('defense') || 0,
            parry: defenderPlayer.getSkillValue('parry') || 0,
            parryLevel: defenderPlayer.skills.parry ? defenderPlayer.skills.parry.level + defenderPlayer.skills.parry.legendaryBonusPts : 0
        } : {};

        // Random integer for loot variance (0-100)
var randomInt = Math.floor(Math.random() * 101);

        // Estimate unit mix from total damage
var estimatedUnitMix = this.warTermsSystem.estimateUnitMixFromDamage(finalDamage + totalDefenseDamage);

        // Calculate loot for attacker (damage they dealt) using new damage-based formula
var attackerLoot = this.warTermsSystem.calculateAttackLoot(
            finalDamage,
            estimatedUnitMix,
            attackerTech,
            attackerSkills,
            cbId,
            wtId,
            randomInt
        );

        // Calculate units destroyed/lost for both sides
var unitLoss = this.warTermsSystem.calculateUnitsDestroyed(
            finalDamage,
            totalDefenseDamage,
            attackerSkills,
            defenderSkills,
            attackerTech,
            defenderTech,
            cbId,
            wtId
        );

        // Calculate infra destruction from damage dealt (no unit-based infra)
var destruction = this.warTermsSystem.calculateInfraDestruction(
            finalDamage + totalDefenseDamage,
            cbId,
            wtId
        );

        // Track loot gained by attacker and lost by defender
        if (attackerLoot.cash > 0) {
            war.sides[attackerSide].totalLootGained = (war.sides[attackerSide].totalLootGained || 0) + attackerLoot.cash;
            war.sides[targetSide].totalLootLost = (war.sides[targetSide].totalLootLost || 0) + attackerLoot.cash;
var attackerStats = war.participantStats.get(attackerNationId);
            if (attackerStats) {
                attackerStats.lootGained = (attackerStats.lootGained || 0) + attackerLoot.cash;
                attackerStats.roundLootGained = (attackerStats.roundLootGained || 0) + attackerLoot.cash;
            }

            defendingSide.nations.forEach(defenderNationId => {
var defenderStats = war.participantStats.get(defenderNationId);
                if (defenderStats) {
                    defenderStats.lootLost = (defenderStats.lootLost || 0) + Math.floor(attackerLoot.cash / defendingSide.nations.length);
                }
            });
        }

        // Track infra destruction
        defendingSide.nations.forEach(defenderNationId => {
var defenderStats = war.participantStats.get(defenderNationId);
            if (defenderStats) {
                defenderStats.infraReceived = (defenderStats.infraReceived || 0) + Math.floor(destruction.totalInfra / defendingSide.nations.length);
            }
        });

        if (attackerStats) {
            attackerStats.infraDestroyed = (attackerStats.infraDestroyed || 0) + Math.floor(destruction.totalInfra / 2);
        }

        // Update statistics
        this.updateWarStatistics(war, attackerNationId, {
            damage: finalDamage,
            damageReceived: totalDefenseDamage,
            infraDestroyed: Math.floor(destruction.totalInfra / 2),
            isCritical: isCritical
        });

        // Emit attack event
        this.safeEmit('war_attack_executed', {
            warId: warId,
            attacker: attackerNation,
            damage: finalDamage,
            isCritical: isCritical,
            defenseDamage: totalDefenseDamage
        });

        // Track relationship combat stats for leaderboards
var attackerSideForTracking = this.getAttackerSide(war, attackerNationId);
        if (attackerSideForTracking) {
            this.trackRelationshipCombat(attackerNationId, war, attackerSideForTracking);
        }

        return {
            damage: finalDamage,
            isCritical: isCritical,
            defenseDamage: totalDefenseDamage
        };
    }

    /**
     * Launch missile in war
     */
    launchMissile(data) {
        const { warId, attackerNationId, targetSide } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
        if (!attackerNation) {
            throw new Error('Attacker nation not found');
        }

        // Sanction check - attacker cannot launch missiles if sanctioned against target side
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var targetNations = war.sides[targetSide].nations || [];
            for (const targetNationId of targetNations) {
var attackCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
                if (!attackCheck.allowed) {
                    throw new Error(`Cannot launch missile: ${attackCheck.reason}`);
                }
            }
        }

        // Check if attacker is in this war
var attackerSide = this.getAttackerSide(war, attackerNationId);
        if (!attackerSide) {
            throw new Error('Nation not participating in this war');
        }

        // Check if nation has missiles
        if (!attackerNation.militaryUnits?.missiles || attackerNation.militaryUnits.missiles === 0) {
            throw new Error('No missiles available');
        }

        // Check if nation has missiles
        if (!attackerNation.militaryUnits?.missiles || attackerNation.militaryUnits.missiles === 0) {
            throw new Error('No missiles available');
        }

        // Consume resources
        attackerNation.militaryUnits.missiles--;
        // Update MilitaryUnit entity truth source
var missileUnit = war.sides[attackerSide].militaryUnitEntities?.get('missiles');
        if (missileUnit && missileUnit.quantity > 0) {
            missileUnit.quantity--;
        }

        // Calculate if missile is intercepted
var isIntercepted = this.calculateInterception(war.sides[targetSide], 'missile', attackerNationId, war);

        if (isIntercepted) {
            // Missile blocked - attacker gets happiness penalty, defenders get boost
            this.applyMissileInterceptionEffects(war, attackerNationId, targetSide);
            attackerNation.statistics.missileLaunches = (attackerNation.statistics.missileLaunches || 0) + 1;

            // --- Loss of Faith: attacking side missed ---
var lofAtt = war.lossOfFaith[attackerSide];
            lofAtt.consecutiveMisses++;
            lofAtt.consecutiveHits = 0;
            if (lofAtt.consecutiveMisses >= 2) {
                lofAtt.interceptionBonus = Math.min(0.50, 0.10 + (lofAtt.consecutiveMisses - 2) * 0.05);
            }

            // --- Missile Impact: reset stack on block ---
            war.advantages[attackerSide].missileStack = 0;

            // --- Intuition Ready: NOT consumed on interception ---

            this.safeEmit('missile_intercepted', {
                warId: warId,
                attacker: attackerNation,
                interceptedBy: targetSide
            });

            return { intercepted: true, damage: 0 };
        } else {
            // Missile hits - calculate damage
var damage = this.calculateMissileDamage(attackerNation, attackerPlayer, attackerNationId, war);

            // Track missile hit for award system
            attackerNation.statistics.missileHits = (attackerNation.statistics.missileHits || 0) + 1;
            attackerNation.statistics.missileLaunches = (attackerNation.statistics.missileLaunches || 0) + 1;

            // --- Missile Impact: increment stack on hit ---
            war.advantages[attackerSide].missileStack = Math.min(5, war.advantages[attackerSide].missileStack + 1);

            // --- Loss of Faith: attacking side hit successfully ---
var lofAtt2 = war.lossOfFaith[attackerSide];
            lofAtt2.consecutiveHits++;
            lofAtt2.consecutiveMisses = 0;
            if (lofAtt2.consecutiveHits >= 3) {
                lofAtt2.interceptionBonus = 0;
                lofAtt2.consecutiveMisses = 0;
                lofAtt2.consecutiveHits = 0;
            }

            // --- Economic Sabotage: count strike if target is blockaded ---
            if (war.advantages[targetSide].blockade) {
var ss = war.sabotageStrikes[attackerSide];
                ss.missiles++;
                // Check for completed sets (4 missiles, or 1 nuke + 2 missiles, or 2 nukes)
var sabotageApplied = false;
                if (ss.nukes >= 2) {
                    ss.nukes -= 2;
                    sabotageApplied = true;
                } else if (ss.missiles >= 4) {
                    ss.missiles -= 4;
                    sabotageApplied = true;
                } else if (ss.nukes >= 1 && ss.missiles >= 2) {
                    ss.nukes -= 1;
                    ss.missiles -= 2;
                    sabotageApplied = true;
                }
                if (sabotageApplied) {
                    this.applyEconomicSabotage(war, targetSide);
                }
            }

            // Apply damage to all nations on target side
            this.applyMissileHitEffects(war, targetSide, damage, attackerNationId);

            // Award XP for missile damage
            try {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarDamage(damage, { warId: warId, attackerNationId, weapon: 'missile' });
                }
            } catch(e) {}

            // Update war statistics
            war.sides[attackerSide].missilesFired++;

            this.safeEmit('missile_hit', {
                warId: warId,
                attacker: attackerNation,
                targetSide: targetSide,
                damage: damage
            });

            return { intercepted: false, damage: damage };
        }
    }

    /**
     * Launch nuke in war
     */
    launchNuke(data) {
        const { warId, attackerNationId, targetSide } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
        if (!attackerNation) {
            throw new Error('Attacker nation not found');
        }

        // Sanction check - attacker cannot launch nukes if sanctioned against target side
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var targetNations = war.sides[targetSide].nations || [];
            for (const targetNationId of targetNations) {
var attackCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
                if (!attackCheck.allowed) {
                    throw new Error(`Cannot launch nuke: ${attackCheck.reason}`);
                }
            }
        }

        // Check if attacker is in this war
var attackerSide = this.getAttackerSide(war, attackerNationId);
        if (!attackerSide) {
            throw new Error('Nation not participating in this war');
        }

        // Check if nation has nukes
        if (!attackerNation.militaryUnits?.nukes || attackerNation.militaryUnits.nukes === 0) {
            throw new Error('No nukes available');
        }

        // Consume resources
        attackerNation.militaryUnits.nukes--;
        // Update MilitaryUnit entity truth source
var nukeUnit = war.sides[attackerSide].militaryUnitEntities?.get('nukes');
        if (nukeUnit && nukeUnit.quantity > 0) {
            nukeUnit.quantity--;
        }

        // Calculate if nuke is intercepted
var isIntercepted = this.calculateInterception(war.sides[targetSide], 'nuke', attackerNationId, war);

        if (isIntercepted) {
            // Nuke blocked - attacker gets happiness penalty, defenders get boost
            this.applyNukeInterceptionEffects(war, attackerNationId, targetSide);
            attackerNation.statistics.nukeLaunches = (attackerNation.statistics.nukeLaunches || 0) + 1;

            // --- Loss of Faith: attacking side missed ---
var lofAtt = war.lossOfFaith[attackerSide];
            lofAtt.consecutiveMisses++;
            lofAtt.consecutiveHits = 0;
            if (lofAtt.consecutiveMisses >= 2) {
                lofAtt.interceptionBonus = Math.min(0.50, 0.10 + (lofAtt.consecutiveMisses - 2) * 0.05);
            }

            // --- Nuke Impact: reset stack on block ---
            war.advantages[attackerSide].nukeStack = 0;

            // --- Intuition Ready: NOT consumed on interception ---

            this.safeEmit('nuke_intercepted', {
                warId: warId,
                attacker: attackerNation,
                interceptedBy: targetSide
            });

            return { intercepted: true, damage: 0 };
        } else {
            // Nuke hits - massive damage
var damage = this.calculateNukeDamage(attackerNation, attackerPlayer, attackerNationId, war);

            // Track nuke hit for award system
            attackerNation.statistics.nukeHits = (attackerNation.statistics.nukeHits || 0) + 1;
            attackerNation.statistics.nukeLaunches = (attackerNation.statistics.nukeLaunches || 0) + 1;

            // --- Nuke Impact: increment stack on hit ---
            war.advantages[attackerSide].nukeStack = Math.min(5, war.advantages[attackerSide].nukeStack + 1);

            // --- Loss of Faith: attacking side hit successfully ---
var lofAtt2 = war.lossOfFaith[attackerSide];
            lofAtt2.consecutiveHits++;
            lofAtt2.consecutiveMisses = 0;
            if (lofAtt2.consecutiveHits >= 3) {
                lofAtt2.interceptionBonus = 0;
                lofAtt2.consecutiveMisses = 0;
                lofAtt2.consecutiveHits = 0;
            }

            // --- Economic Sabotage: count strike if target is blockaded ---
            if (war.advantages[targetSide].blockade) {
var ss = war.sabotageStrikes[attackerSide];
                ss.nukes++;
                // Check for completed sets (2 nukes, or 1 nuke + 2 missiles, or 4 missiles)
var sabotageApplied = false;
                if (ss.nukes >= 2) {
                    ss.nukes -= 2;
                    sabotageApplied = true;
                } else if (ss.nukes >= 1 && ss.missiles >= 2) {
                    ss.nukes -= 1;
                    ss.missiles -= 2;
                    sabotageApplied = true;
                } else if (ss.missiles >= 4) {
                    ss.missiles -= 4;
                    sabotageApplied = true;
                }
                if (sabotageApplied) {
                    this.applyEconomicSabotage(war, targetSide);
                }
            }

            // Apply damage to all nations on target side
            this.applyNukeHitEffects(war, targetSide, damage, attackerNationId);

            // Award XP for nuke damage
            try {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarDamage(damage, { warId: warId, attackerNationId, weapon: 'nuke' });
                }
            } catch(e) {}

            // Update war statistics
            war.sides[attackerSide].nukesFired++;

            this.safeEmit('nuke_hit', {
                warId: warId,
                attacker: attackerNation,
                targetSide: targetSide,
                damage: damage
            });

            return { intercepted: false, damage: damage };
        }
    }

    /**
     * Launch spy operation in war
     */
    launchSpyOperation(data) {
        const { warId, attackerNationId, targetNationId, operation } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
var targetNation = this.getNationById(targetNationId);

        if (!attackerNation || !targetNation) {
            throw new Error('One or both nations not found');
        }

        // Check if attacker is in this war
var attackerSide = this.getAttackerSide(war, attackerNationId);
        if (!attackerSide) {
            throw new Error('Nation not participating in this war');
        }

        // Check if target is on the opposite side
var targetSide = attackerSide === 'attacker' ? 'defender' : 'attacker';
        if (!war.sides[targetSide].nations.includes(targetNationId)) {
            throw new Error('Target nation is not on the opposing side');
        }

        // Intelligence pact check: partners cannot spy on each other
        if (window.DiplomacySystem && typeof window.DiplomacySystem.canSpyOn === 'function') {
var spyCheck = window.DiplomacySystem.canSpyOn(attackerNationId, targetNationId);
            if (!spyCheck.allowed) {
                throw new Error(`Cannot spy: ${spyCheck.reason}`);
            }
        }

        // Sanction check - attacker cannot spy if sanctioned against target
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var spyCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
            if (!spyCheck.allowed) {
                throw new Error(`Cannot spy: ${spyCheck.reason}`);
            }
        }

        // Check if nation has spies
        if (!attackerNation.militaryUnits?.spies || attackerNation.militaryUnits.spies === 0) {
            throw new Error('No spies available');
        }

        // Check operation type
        if (!this.SPY_OPERATION_COSTS) {
            throw new Error('Spy operations not configured');
        }

        // Check if nation has spies
        if (!attackerNation.militaryUnits?.spies || attackerNation.militaryUnits.spies === 0) {
            throw new Error('No spies available');
        }

        // Consume resources
        // Deduct spies from attacker for the operation
        attackerNation.militaryUnits.spies--;
        // Update MilitaryUnit entity truth source
var spyUnit = war.sides[attackerSide].militaryUnitEntities?.get('spies');
        if (spyUnit && spyUnit.quantity > 0) {
            spyUnit.quantity--;
        }

        // Execute spy operation
var result = this.executeSpyOperation(
            attackerNation,
            targetNation,
            attackerPlayer,
            operation,
            war
        );

        // Record operation in war
        if (!war.sides[attackerSide].spyOperations.has(attackerNationId)) {
            war.sides[attackerSide].spyOperations.set(attackerNationId, []);
        }
        war.sides[attackerSide].spyOperations.get(attackerNationId).push({
            operation: operation,
            target: targetNationId,
            result: result,
            timestamp: Date.now()
        });

        this.safeEmit('spy_operation_executed', {
            warId: warId,
            attacker: attackerNation,
            target: targetNation,
            operation: operation,
            result: result
        });

        // Intelligence pact: share gather intel results with all partners
        if (operation === 'gatherIntel' && window.DiplomacySystem) {
var partners = window.DiplomacySystem.getIntelligencePartners(attackerNationId);
            for (const partnerId of partners) {
                this.safeEmit('intel_shared_with_partner', {
                    warId: warId,
                    sourceNation: attackerNationId,
                    partnerNationId: partnerId,
                    targetNation: targetNationId,
                    operation: operation,
                    result: result
                });
            }
        }

        return result;
    }

    /**
     * Calculate missile damage
     */
    calculateMissileDamage(attackerNation, attackerPlayer, attackerNationId, war = null) {
        // Base damage range: 500-1000
var damage = 500 + Math.floor(Math.random() * 500);

        // Apply aim skill bonus (each aim level adds ~2% damage)
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
        damage *= (1 + aimSkill * 0.02);

        // Apply luck skill bonus (each luck level adds ~1% damage)
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
        damage *= (1 + luckSkill * 0.01);

        // Apply military morale
        if (attackerNation.nationStats?.militaryMorale) {
            damage *= attackerNation.nationStats.militaryMorale;
        }

        return Math.floor(damage);
    }

    /**
     * Calculate nuke damage
     */
    calculateNukeDamage(attackerNation, attackerPlayer, attackerNationId, war = null) {
        // Base damage range: 2000-5000
var damage = 2000 + Math.floor(Math.random() * 3000);

        // Apply aim skill bonus (each aim level adds ~2% damage)
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
        damage *= (1 + aimSkill * 0.02);

        // Apply luck skill bonus (each luck level adds ~1% damage)
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
        damage *= (1 + luckSkill * 0.01);

        // Apply military morale
        if (attackerNation.nationStats?.militaryMorale) {
            damage *= attackerNation.nationStats.militaryMorale;
        }

        return Math.floor(damage);
    }

    /**
     * Apply effects when missile is intercepted
     */
    applyMissileInterceptionEffects(war, attackerNationId, targetSide) {
        // Attacker gets happiness penalty
var attackerNation = this.getNationById(attackerNationId);
        if (attackerNation && attackerNation.temporaryEffects) {
            attackerNation.temporaryEffects.push({
                type: 'happinessReduction',
                amount: this.MISSILE_HAPPINESS_PENALTY,
                turnsRemaining: 24, // 1 day
                description: 'Missile intercepted - military embarrassment'
            });
        }

        // Defenders get happiness boost
        war.sides[targetSide].nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (nation) {
                nation.statistics.missilesBlocked = (nation.statistics.missilesBlocked || 0) + 1;
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessBonus',
                        amount: Math.floor(this.MISSILE_HAPPINESS_PENALTY / 2),
                        turnsRemaining: 24, // 1 day
                        description: 'Successful missile defense'
                    });
                }
            }
        });
    }

    /**
     * Apply effects when nuke is intercepted
     */
    applyNukeInterceptionEffects(war, attackerNationId, targetSide) {
        // Attacker gets larger happiness penalty
var attackerNation = this.getNationById(attackerNationId);
        if (attackerNation && attackerNation.temporaryEffects) {
            attackerNation.temporaryEffects.push({
                type: 'happinessReduction',
                amount: this.NUKE_HAPPINESS_PENALTY,
                turnsRemaining: 48, // 2 days
                description: 'Nuclear missile intercepted - major military failure'
            });
        }

        // Defenders get larger happiness boost
        war.sides[targetSide].nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (nation) {
                nation.statistics.missilesBlocked = (nation.statistics.missilesBlocked || 0) + 1;
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessBonus',
                        amount: Math.floor(this.NUKE_HAPPINESS_PENALTY / 2),
                        turnsRemaining: 48, // 2 days
                        description: 'Successful nuclear defense - national pride'
                    });
                }
            }
        });
    }

    /**
     * Apply effects when missile hits
     * Infra damage (low), unit kills (soldiers, tanks, aircraft, ships)
     */
    applyMissileHitEffects(war, targetSide, damage, attackerNationId) {
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';
var infraResult = this.warTermsSystem.calculateInfraDestruction(damage, cbId, wtId);
var infraMultiplier = infraResult.totalInfra > 0 ? infraResult.totalInfra / damage : 1.0;
var attackerNation = this.getNationById(attackerNationId);
var attackerPlayer = attackerNation ? this.getPlayerByNationId(attackerNationId) : null;
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
var critSkill = attackerPlayer ? attackerPlayer.getSkillValue('critical') || 0 : 0;
var targetNations = war.sides[targetSide].nations;

        targetNations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;

            // Infra damage (low for missiles: 5-15%)
var damagePercent = 0.05 + (Math.random() * 0.10);
var currentInfra = nation.infra || 0;
var infraLoss = Math.floor(currentInfra * damagePercent * infraMultiplier);
            if (currentInfra < 5) {
                infraLoss = currentInfra;
            } else {
                infraLoss = Math.max(5, infraLoss);
            }
            nation.infra = Math.max(0, currentInfra - infraLoss);

            // Unit kills (missiles only: soldiers, tanks, aircraft, ships)
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships'];
            unitTypes.forEach(unitType => {
var currentUnits = nation.militaryUnits?.[unitType] || 0;
                if (currentUnits === 0) return;
var baseKillRate = {
                    soldiers: 0.002,
                    tanks: 0.005,
                    aircraft: 0.003,
                    ships: 0.004
                }[unitType] || 0;
var skillMultiplier = 1 + (aimSkill * 0.005) + (luckSkill * 0.002) + (critSkill * 0.001);
var randomFactor = 0.5 + Math.random() * 1.0; // 0.5x to 1.5x
var unitKill = Math.floor(currentUnits * baseKillRate * skillMultiplier * randomFactor * infraMultiplier);
                unitKill = Math.min(unitKill, currentUnits);

                if (unitKill > 0) {
                    nation.militaryUnits[unitType] = Math.max(0, currentUnits - unitKill);

                    // Update MilitaryUnit entity truth source
var warObj = this.getWarByNationId(nationId);
                    if (warObj) {
var unitEntity = warObj.sides[targetSide]?.militaryUnitEntities?.get(unitType);
                        if (unitEntity) {
                            unitEntity.takeCasualties(unitKill);
                        }
                    }

                    // Record combat deaths in Population System
                    if (window.PopulationSystem && unitKill > 0) {
                        window.PopulationSystem.recordMilitaryCombatDeaths(unitKill, unitType);
                    }

                    // Track units killed by attacker
var attackerStats = war.participantStats.get(attackerNationId);
                    if (attackerStats) {
                        if (!attackerStats.unitsKilled[unitType]) attackerStats.unitsKilled[unitType] = 0;
                        attackerStats.unitsKilled[unitType] += unitKill;
                    }

                    // Track units lost by defender
var defenderStats = war.participantStats.get(nationId);
                    if (defenderStats) {
                        if (!defenderStats.unitsLost[unitType]) defenderStats.unitsLost[unitType] = 0;
                        defenderStats.unitsLost[unitType] += unitKill;
                    }
                }
            });

            // Track infra destroyed/received
var attackerStats = war.participantStats.get(attackerNationId);
            if (attackerStats) {
                attackerStats.infraDestroyed = (attackerStats.infraDestroyed || 0) + infraLoss;
            }
var defenderStats = war.participantStats.get(nationId);
            if (defenderStats) {
                defenderStats.infraReceived = (defenderStats.infraReceived || 0) + infraLoss;
            }

            // Happiness penalty
            if (nation.temporaryEffects) {
                nation.temporaryEffects.push({
                    type: 'happinessReduction',
                    amount: this.MISSILE_HAPPINESS_PENALTY,
                    turnsRemaining: 48,
                    description: 'Missile strike casualties'
                });
            }

            console.log(`Missile hit ${nation.name}: ${infraLoss} infra destroyed, happiness penalty applied`);
        });

        // Missiles yield no loot (per war-terms-system: missiles have 0 loot multiplier)
    }

    /**
     * Apply effects when nuke hits
     * Infra damage (high: 20-65%), tech damage (nukes only)
     */
    applyNukeHitEffects(war, targetSide, damage, attackerNationId) {
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';
var infraResult = this.warTermsSystem.calculateInfraDestruction(damage, cbId, wtId);
var infraMultiplier = infraResult.totalInfra > 0 ? infraResult.totalInfra / damage : 1.0;
var attackerNation = this.getNationById(attackerNationId);
var attackerPlayer = attackerNation ? this.getPlayerByNationId(attackerNationId) : null;
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
var techSkill = attackerPlayer ? attackerPlayer.getSkillValue('technology') || 0 : 0;
var targetNations = war.sides[targetSide].nations;

        targetNations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;

            // Infra damage (high for nukes: 20-65%)
var damagePercent = 0.20 + (Math.random() * 0.45);
var currentInfra = nation.infra || 0;
var infraLoss = Math.floor(currentInfra * damagePercent * infraMultiplier);
            if (currentInfra < 100) {
                infraLoss = currentInfra;
            } else {
                infraLoss = Math.max(100, infraLoss);
            }
            nation.infra = Math.max(0, currentInfra - infraLoss);

            // Tech damage (nukes only: 2-8% of enemy tech)
var currentTech = nation.tech || 0;
            if (currentTech > 0) {
var baseTechDamageRate = 0.02 + (Math.random() * 0.06);
var skillMultiplier = 1 + (aimSkill * 0.003) + (luckSkill * 0.002) + (techSkill * 0.005);
var randomFactor = 0.5 + Math.random() * 1.0;
var techDamage = Math.floor(currentTech * baseTechDamageRate * skillMultiplier * randomFactor * infraMultiplier);
                techDamage = Math.min(techDamage, currentTech);

                if (techDamage > 0) {
                    nation.tech = Math.max(0, currentTech - techDamage);
var attackerStats = war.participantStats.get(attackerNationId);
                    if (attackerStats) {
                        if (!attackerStats.techDestroyed) attackerStats.techDestroyed = 0;
                        attackerStats.techDestroyed += techDamage;
                    }
var defenderStats = war.participantStats.get(nationId);
                    if (defenderStats) {
                        if (!defenderStats.techReceived) defenderStats.techReceived = 0;
                        defenderStats.techReceived += techDamage;
                    }
                }
            }

            // Track infra destroyed/received
var attackerStats = war.participantStats.get(attackerNationId);
            if (attackerStats) {
                attackerStats.infraDestroyed = (attackerStats.infraDestroyed || 0) + infraLoss;
            }
var defenderStats = war.participantStats.get(nationId);
            if (defenderStats) {
                defenderStats.infraReceived = (defenderStats.infraReceived || 0) + infraLoss;
            }

            // Record combat deaths from nuclear strike in Population System
var nukeUnitKill = Math.max(1, Math.floor((nation.militaryUnits?.soldiers || 0) * 0.05 +
                (nation.militaryUnits?.tanks || 0) * 0.1 +
                (nation.militaryUnits?.aircraft || 0) * 0.1 +
                (nation.militaryUnits?.ships || 0) * 0.05));
            if (window.PopulationSystem && nukeUnitKill > 0) {
                window.PopulationSystem.recordMilitaryCombatDeaths(nukeUnitKill);
            }

            // Massive happiness penalty
            if (nation.temporaryEffects) {
                nation.temporaryEffects.push({
                    type: 'happinessReduction',
                    amount: this.NUKE_HAPPINESS_PENALTY,
                    turnsRemaining: 120,
                    description: 'Nuclear devastation - massive casualties'
                });
            }

            // Additional environmental damage
            if (nation.nationStats) {
                nation.nationStats.environment = Math.max(0, nation.nationStats.environment - 10);
                nation.nationStats.pollution = Math.min(100, nation.nationStats.pollution + 15);
            }

            console.log(`Nuclear strike hit ${nation.name}: ${infraLoss} infra destroyed (${Math.round(damagePercent * 100)}% damage), severe penalties applied`);
        });

        // Nukes yield no loot (per war-terms-system: nukes have 0 loot multiplier)
    }

    /**
     * Apply Economic Sabotage to a blockaded side: +24 hours of World Bank/Trade/Aid block
     * Persists past war end via nation.economicSabotageEndsAt
     */
    applyEconomicSabotage(war, targetSide) {
var now = Date.now();
var oneDayMs = 24 * 60 * 60 * 1000;

        war.sides[targetSide].nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;
var currentEnd = nation.economicSabotageEndsAt || 0;
            // Extend from current time if already expired, or from existing end time
var newEnd = Math.max(now, currentEnd) + oneDayMs;
            nation.economicSabotageEndsAt = newEnd;
        });

        console.log(`Economic Sabotage applied to ${targetSide} side: World Bank/Trade/Aid blocked for 24 hours`);
    }

    /**
     * Execute spy operation
     */
    executeSpyOperation(attackerNation, targetNation, attackerPlayer, operation, war = null) {
        // Calculate success chance based on spy counts and player skills
var offensiveSpies = attackerNation.militaryUnits?.spies || 0;
var defensiveSpies = targetNation.militaryUnits?.spies || 0;
var aimSkill = attackerPlayer.getSkillValue('aim') || 0;
var luckSkill = attackerPlayer.getSkillValue('luck') || 0;

        // Special handling for Deploy Virus
        if (operation === 'deployVirus') {
            return this.executeDeployVirus(attackerNation, targetNation, attackerPlayer, war);
        }

        // Base success chance: 50% + spy advantage + skills + random
var successChance = 0.5;
        successChance += Math.min(0.3, (offensiveSpies - defensiveSpies) * 0.02); // Spy advantage
        successChance += aimSkill * 0.003; // Aim bonus
        successChance += luckSkill * 0.002; // Luck bonus
        successChance += (Math.random() - 0.5) * 0.2; // Random factor

        // Cap between 10% and 90%
        successChance = Math.max(0.1, Math.min(0.9, successChance));
var isSuccess = Math.random() < successChance;

        if (!isSuccess) {
            // Operation failed - potential spy loss
            if (Math.random() < 0.3 && attackerNation.militaryUnits.spies > 0) {
                attackerNation.militaryUnits.spies--;
var spyUnit = war?.sides[this.getAttackerSide(war, attackerNation.id)]?.militaryUnitEntities?.get('spies');
                if (spyUnit && spyUnit.quantity > 0) {
                    spyUnit.quantity--;
                }
                return {
                    success: false,
                    message: 'Operation failed - spy captured',
                    spyLost: true
                };
            }
            return {
                success: false,
                message: 'Operation failed - no additional consequences'
            };
        }

        // Operation succeeded - execute effects with randomized scaling
var result = {
            success: true,
            message: '',
            data: {}
        };

        switch (operation) {
            case 'gatherIntel':
                result.message = 'Intelligence gathered successfully';
                result.data = {
                    population: targetNation.population,
                    militaryUnits: { ...targetNation.militaryUnits },
                    happiness: targetNation.happiness,
                    infra: targetNation.infra,
                    tech: targetNation.tech
                };
                break;

            case 'disruptHappiness':
                // Base 5% to 25% happiness disruption, min 2 points
var happinessPercent = 0.05 + (Math.random() * 0.20);
var baseHappiness = targetNation.happiness || 50;
var happinessDamage = Math.floor(baseHappiness * happinessPercent);
                happinessDamage = Math.max(2, happinessDamage); // Minimum 2 points

                if (targetNation.temporaryEffects) {
                    targetNation.temporaryEffects.push({
                        type: 'happinessReduction',
                        amount: happinessDamage,
                        turnsRemaining: 24,
                        description: 'Sabotage and propaganda operations'
                    });
                }
                result.message = `Disrupted enemy happiness by ${happinessDamage} points (${Math.round(happinessPercent * 100)}% reduction)`;
                result.data.happinessDamage = happinessDamage;
                break;

            case 'targetInfra':
                // Base 5% to 15% infra damage, min 1 point
var infraPercent = 0.05 + (Math.random() * 0.10);
var currentInfra = targetNation.infra || 0;
var infraDamage = Math.floor(currentInfra * infraPercent);
                infraDamage = Math.max(1, infraDamage); // Minimum 1 point

                targetNation.infra = Math.max(0, currentInfra - infraDamage);
                result.message = `Sabotaged enemy infrastructure: ${infraDamage} points destroyed (${Math.round(infraPercent * 100)}% damage)`;
                result.data.infraDamage = infraDamage;
                break;

            case 'targetTech':
                // Base 5% to 20% tech disruption, min 5 points
var techPercent = 0.05 + (Math.random() * 0.15);
var currentTech = targetNation.tech || 0;
var techDamage = Math.floor(currentTech * techPercent);
                techDamage = Math.max(5, techDamage); // Minimum 5 points

                targetNation.tech = Math.max(0, currentTech - techDamage);
                result.message = `Disrupted enemy research: ${techDamage} tech points lost (${Math.round(techPercent * 100)}% reduction)`;
                result.data.techDamage = techDamage;
                break;

            case 'targetSoldiers':
                this.applyUnitCasualty(targetNation, attackerNation, 'soldiers', 0.10, 0.20, 10, result, 'Eliminated', 'soldiers', war);
                break;

            case 'targetTanks':
                this.applyUnitCasualty(targetNation, attackerNation, 'tanks', 0.08, 0.25, 3, result, 'Sabotaged', 'tanks', war);
                break;

            case 'targetAircraft':
                this.applyUnitCasualty(targetNation, attackerNation, 'aircraft', 0.10, 0.35, 2, result, 'Destroyed', 'aircraft', war);
                break;

            case 'targetShips':
                this.applyUnitCasualty(targetNation, attackerNation, 'ships', 0.12, 0.40, 1, result, 'Sunk', 'ships', war);
                break;

            case 'targetMissiles':
                this.applyUnitCasualty(targetNation, attackerNation, 'missiles', 0.15, 0.45, 1, result, 'Destroyed', 'missiles', war);
                break;

            case 'targetNukes':
                this.applyUnitCasualty(targetNation, attackerNation, 'nukes', 0.20, 0.45, 1, result, 'Sabotaged', 'nukes', war);
                break;

            case 'assassinateSpies':
                this.applyUnitCasualty(targetNation, attackerNation, 'spies', 0.25, 0.45, 1, result, 'Eliminated', 'spies', war);
                break;

            default:
                result.success = false;
                result.message = 'Unknown operation type';
                break;
        }

        return result;
    }

    /**
     * Apply unit casualties to target nation via MilitaryUnit entity and Population System
     */
    applyUnitCasualty(targetNation, attackerNation, unitType, minPercent, maxPercent, minUnits, result, verb, statKey, war = null) {
var percent = minPercent + (Math.random() * (maxPercent - minPercent));
var currentUnits = targetNation.militaryUnits[unitType] || 0;
var unitLoss = Math.floor(currentUnits * percent);
        unitLoss = Math.max(minUnits, unitLoss); // Minimum units
        unitLoss = Math.min(unitLoss, currentUnits); // Can't exceed available

        // Update MilitaryUnit entity (truth source for units) if war context is available
        // takeCasualties() also updates Nation.militaryUnits and Nation.militaryStrength
        if (war && window.MilitaryUnit) {
var attackerSide = this.getAttackerSide(war, targetNation.id);
            if (attackerSide) {
var unitEntity = war.sides[attackerSide]?.militaryUnitEntities?.get(unitType);
                if (unitEntity) {
                    unitEntity.takeCasualties(unitLoss);
                }
            }
        } else {
            // No war context: update nation's mirror count directly
            targetNation.militaryUnits[unitType] = Math.max(0, currentUnits - unitLoss);
            if (targetNation.updateMilitaryStrength) {
                targetNation.updateMilitaryStrength();
            }
        }

        // Record combat deaths in Population System (truth source for population)
        if (window.PopulationSystem && unitLoss > 0) {
            window.PopulationSystem.recordMilitaryCombatDeaths(unitLoss, unitType);
        }

        // Track units killed by attacker (spy operation)
        if (war) {
var attackerSide = this.getAttackerSide(war, attackerNation.id);
            if (attackerSide) {
var attackerStats = war.participantStats.get(attackerNation.id);
                if (attackerStats) {
                    if (!attackerStats.unitsKilled[unitType]) {
                        attackerStats.unitsKilled[unitType] = 0;
                    }
                    attackerStats.unitsKilled[unitType] += unitLoss;
                }
            }
        }

        result.message = `${verb} ${unitLoss} enemy ${unitType} (${Math.round(percent * 100)}% of forces)`;
        result.data[statKey + 'Loss'] = unitLoss;
    }

    /**
     * Execute Deploy Virus spy operation
     * Complex formula based on spy operation success rate, attacking spies, and defending spies
     */
    executeDeployVirus(attackerNation, targetNation, attackerPlayer, war = null) {
var offensiveSpies = attackerNation.militaryUnits?.spies || 0;
var defensiveSpies = targetNation.militaryUnits?.spies || 0;
var aimSkill = attackerPlayer.getSkillValue('aim') || 0;
var luckSkill = attackerPlayer.getSkillValue('luck') || 0;

        // Complex success rate formula:
        // Base: 30%
        // + Spy advantage: (offensiveSpies - defensiveSpies) * 0.5% (capped at 40%)
        // + Aim skill: aim * 0.2% (capped at 20%)
        // + Luck skill: luck * 0.1% (capped at 10%)
        // - Defense penalty: defensiveSpies * 0.4% (capped at 30%)
        // + Random factor: ±10%
        // Max: 100%, Min: 5%
var successRate = this.VIRUS_BASE_INFECTION_RATE; // 10%

        // Spy advantage bonus
var spyAdvantage = Math.min(0.40, (offensiveSpies - defensiveSpies) * this.VIRUS_SPY_BONUS_PER_SPY);
        successRate += spyAdvantage;

        // Aim skill bonus
var aimBonus = Math.min(0.20, aimSkill * 0.002);
        successRate += aimBonus;

        // Luck skill bonus
var luckBonus = Math.min(0.10, luckSkill * 0.001);
        successRate += luckBonus;

        // Defense penalty from defending spies
var defensePenalty = Math.min(0.30, defensiveSpies * this.VIRUS_DEFENSE_PENALTY_PER_DEF_SPY);
        successRate -= defensePenalty;

        // Random factor
        successRate += (Math.random() - 0.5) * 0.20; // ±10%

        // Cap at 100% max, 5% min
        successRate = Math.max(0.05, Math.min(this.VIRUS_MAX_INFECTION_RATE, successRate));
var isSuccess = Math.random() < successRate;

        if (!isSuccess) {
            // Operation failed - potential spy loss
            if (Math.random() < 0.3 && attackerNation.militaryUnits.spies > 0) {
                attackerNation.militaryUnits.spies--;
var spyUnit = war?.sides[this.getAttackerSide(war, attackerNation.id)]?.militaryUnitEntities?.get('spies');
                if (spyUnit && spyUnit.quantity > 0) {
                    spyUnit.quantity--;
                }
                return {
                    success: false,
                    message: 'Virus deployment failed - spy captured',
                    spyLost: true,
                    successRate: Math.round(successRate * 100)
                };
            }
            return {
                success: false,
                message: 'Virus deployment failed - virus neutralized',
                successRate: Math.round(successRate * 100)
            };
        }

        // Virus successfully deployed - spawn Minor Disease on defending nation next turn
var diseaseDuration = Math.floor(
            this.VIRUS_MIN_DISEASE_DURATION +
            Math.random() * (this.VIRUS_MAX_DISEASE_DURATION - this.VIRUS_MIN_DISEASE_DURATION + 1)
        );

        if (targetNation.temporaryEffects) {
            targetNation.temporaryEffects.push({
                type: 'minor_disease',
                amount: 0, // disease severity is tracked by disease system
                turnsRemaining: diseaseDuration,
                description: `Minor Disease outbreak (${diseaseDuration} days) - deployed by enemy spy`,
                source: 'deployVirus',
                sourceNation: attackerNation.id
            });
        }

        // Also apply happiness penalty from disease fear
var happinessPenalty = Math.floor(5 + Math.random() * 10); // 5-15 points
        if (targetNation.temporaryEffects) {
            targetNation.temporaryEffects.push({
                type: 'happinessReduction',
                amount: happinessPenalty,
                turnsRemaining: diseaseDuration,
                description: 'Disease outbreak fear - public panic'
            });
        }

        return {
            success: true,
            message: `Minor Disease deployed to ${targetNation.name} (${diseaseDuration} day outbreak)`,
            diseaseSpawned: true,
            diseaseDuration: diseaseDuration,
            happinessPenalty: happinessPenalty,
            successRate: Math.round(successRate * 100),
            data: {
                diseaseType: 'minor_disease',
                duration: diseaseDuration
            }
        };
    }

    /**
     * Calculate base attack damage
     */
    calculateBaseDamage(attackerNation, attackerPlayer, war, sentUnits) {
        // Base attack from player skills
var baseDamage = attackerPlayer.getSkillValue('attack') || 0;

        // Add military unit contributions using MilitaryUnit entities (truth source).
        // When sentUnits is provided (in-war unit-selection attacks), compute the
        // unit contribution from the sent units ONLY. Missiles and nukes never
        // contribute to conventional damage when a sentUnits payload is given.
var units = sentUnits != null ? sentUnits : (attackerNation.militaryUnits || {});
var unitDamage = {
            soldiers: (units.soldiers || 0) * 0.01,
            tanks: (units.tanks || 0) * 0.1,
            aircraft: (units.aircraft || 0) * 0.3,
            ships: (units.ships || 0) * 0.5,
            missiles: sentUnits != null ? 0 : (units.missiles || 0) * 5,
            nukes: sentUnits != null ? 0 : (units.nukes || 0) * 15
        };

        // Determine attacker's side and opposing side for advantage checks
var attackerSide = war ? this.getAttackerSide(war, attackerNation.id) : null;
var opposingSide = attackerSide ? (attackerSide === 'attacker' ? 'defender' : 'attacker') : null;
var opposingAdv = war && opposingSide ? war.advantages[opposingSide] : null;

        // Apply unit effectiveness bonuses from improvements
        if (attackerNation.improvementEffects) {
var effects = attackerNation.improvementEffects;
            if (effects.soldierEffectiveness) {
                unitDamage.soldiers *= (1 + effects.soldierEffectiveness);
            }
            if (effects.tankEffectiveness) {
                unitDamage.tanks *= (1 + effects.tankEffectiveness);
            }
            if (effects.aircraftEffectiveness) {
                unitDamage.aircraft *= (1 + effects.aircraftEffectiveness);
            }
            if (effects.shipEffectiveness) {
                unitDamage.ships *= (1 + effects.shipEffectiveness);
            }
        }

        // Ground Advantage: opposing side's soldier & tank effectiveness ×0.9
        if (opposingAdv && !opposingAdv.ground) {
            unitDamage.soldiers *= 0.9;
            unitDamage.tanks *= 0.9;
        }

        // Air Advantage: opposing side's aircraft effectiveness ×0.9
        if (opposingAdv && !opposingAdv.air) {
            unitDamage.aircraft *= 0.9;
        }

        // Sea Advantage: opposing side's ship effectiveness ×0.9
        if (opposingAdv && !opposingAdv.sea) {
            unitDamage.ships *= 0.9;
        }

        // Sum all unit damage
var totalUnitDamage = Object.values(unitDamage).reduce((sum, damage) => sum + damage, 0);

        // Apply military morale
var militaryMorale = 1.0;
        if (attackerNation.nationStats?.militaryMorale) {
            militaryMorale = attackerNation.nationStats.militaryMorale;
        }

        baseDamage = (baseDamage + totalUnitDamage) * militaryMorale;

        return Math.floor(baseDamage);
    }

    /**
     * Roll for critical hit based on player's critical skill (chance)
     */
    rollCriticalHit(player, attackerNationId, war = null) {
var critChance = player.getSkillValue('critical') || 0;

        // Air Advantage: holding side gets ×1.5 critical chance (applied before the 50% hard cap)
var effectiveCritChance = critChance;
        if (war && attackerNationId) {
var attackerSide = this.getAttackerSide(war, attackerNationId);
var attackingSideAdv = war && attackerSide ? war.advantages[attackerSide] : null;
            if (attackingSideAdv && attackingSideAdv.air) {
                effectiveCritChance *= 1.5;
            }
        }

        // Hard cap at 50% (level 10 = 50%, legendary points beyond provide no additional crit chance)
var totalChance = Math.min(0.50, effectiveCritChance);

        return Math.random() < totalChance;
    }

    /**
     * Calculate critical damage
     * Roll-based: damage multiplier between 1.0 and (1 + critDamageMax/100)
     * Level 10 = max 300% bonus → roll range 1x to 4x total
     */
    calculateCriticalDamage(baseDamage, player, attackerNationId, war = null) {
var critLevel = player.skills.critical ? player.skills.critical.level + player.skills.critical.legendaryBonusPts : 0;
var critDamageMax = critLevel * 0.30; // 30% damage per level, max 300%

        // Sea Advantage: holding side gets ×1.5 critical damage
var critDamageMultiplier = critDamageMax;
        if (war && attackerNationId) {
var attackerSide = this.getAttackerSide(war, attackerNationId);
var attackingSideAdv = war && attackerSide ? war.advantages[attackerSide] : null;
            if (attackingSideAdv && attackingSideAdv.sea) {
                critDamageMultiplier *= 1.5;
            }
        }

        // Roll between 1.0 and (1 + critDamageMultiplier) total multiplier
var rollMultiplier = 1 + (Math.random() * critDamageMultiplier);

        return Math.floor(baseDamage * rollMultiplier);
    }

    /**
     * Apply all attack bonuses (diplomatic, friend/foe, treaties, etc.)
     */
    applyAttackBonuses(damage, attackerNation, attackerPlayer, war, warSide) {
var bonusMultiplier = 1.0;

        // Apply diplomatic combat bonuses
        if (window.ImprovementsSystem) {
var warParticipants = [
                ...war.sides.attacker.nations,
                ...war.sides.defender.nations
            ];
var diplomaticBonus = window.ImprovementsSystem.calculateDiplomaticCombatBonus(
                attackerNation, null, warParticipants
            );
            bonusMultiplier += diplomaticBonus;
        }

        // Apply treaty damage bonuses
var treatyBonus = this.calculateTreatyDamageBonus(attackerNation, war, warSide);
        bonusMultiplier *= treatyBonus;

        // Apply Friend/Foe/BestFriend/Nemesis relationship bonuses
var relationshipBonus = this.calculateRelationshipDamageBonus(attackerNation.id, war, warSide);
        bonusMultiplier += relationshipBonus;

        // Apply Table Turner user status: ×1.25 attack modifier
var attStats = war.participantStats.get(attackerNation.id);
        if (attStats && attStats.userStatuses && attStats.userStatuses.tableTurner) {
            bonusMultiplier *= 1.25;
        }

        // Apply Loyalty damage bonus vs Friends/Best Friends and Foes/Nemesis
var attackerPlayer = this.getPlayerByNationId(attackerNation.id);
        if (attackerPlayer && attackerPlayer.getLoyaltyMultiplier) {
            var loyaltyVal = attackerPlayer.getSkillValue('loyalty');
            if (loyaltyVal > 0) {
                var targetSide = attackerSide === 'attacker' ? 'defender' : 'attacker';
                var targetNations = war.sides[targetSide].nations || [];
                var hasFriendOrFoe = false;
                for (var tni of targetNations) {
                    var rel = this.getRelationship(attackerNation.id, tni);
                    if (rel === 'bestFriend' || rel === 'friend' || rel === 'foe' || rel === 'nemesis') {
                        hasFriendOrFoe = true;
                        break;
                    }
                }
                if (hasFriendOrFoe) {
                    bonusMultiplier *= (1 + loyaltyVal);
                }
            }
        }

        return Math.floor(damage * bonusMultiplier);
    }

    /**
     * Calculate relationship-based damage bonus for attacker.
     * Friend: +5% when fighting on same side as friend
     * Best Friend: +10% when fighting on same side as best friend
     * Foe: +5% when attacking a foe
     * Nemesis: +10% when attacking a nemesis
     */
    calculateRelationshipDamageBonus(attackerNationId, war, attackerSide) {
var relationshipBonus = 0;
var opposingSide = attackerSide === 'attacker' ? 'defender' : 'attacker';

        // Get DiplomacySystem for relationship lookups
var diplomacySystem = window.DiplomacySystem;
        if (!diplomacySystem) return 0;

        // Check same-side friends/bestFriends (fighting alongside them)
        war.sides[attackerSide].nations.forEach(nationId => {
            if (nationId === attackerNationId) return;
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'bestFriend') {
                relationshipBonus += 0.10; // +10%
            } else if (rel === 'friend') {
                relationshipBonus += 0.05; // +5%
            }
        });

        // Check opposing-side foes/nemesis (fighting against them)
        war.sides[opposingSide].nations.forEach(nationId => {
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'nemesis') {
                relationshipBonus += 0.10; // +10%
            } else if (rel === 'foe') {
                relationshipBonus += 0.05; // +5%
            }
        });

        return relationshipBonus;
    }

    /**
     * Track relationship combat stats for leaderboards.
     * Call after each attack execution.
     */
    trackRelationshipCombat(attackerNationId, war, attackerSide) {
var diplomacySystem = window.DiplomacySystem;
        if (!diplomacySystem) return;
var opposingSide = attackerSide === 'attacker' ? 'defender' : 'attacker';

        // Initialize tracking for attacker if needed
        if (!this.relationshipCombatStats.has(attackerNationId)) {
            this.relationshipCombatStats.set(attackerNationId, {
                sameSideFriends: new Map(),
                vsFoes: new Map()
            });
        }
var stats = this.relationshipCombatStats.get(attackerNationId);

        // Track same-side friends/bestFriends
        war.sides[attackerSide].nations.forEach(nationId => {
            if (nationId === attackerNationId) return;
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'friend' || rel === 'bestFriend') {
var count = stats.sameSideFriends.get(nationId) || 0;
                stats.sameSideFriends.set(nationId, count + 1);
            }
        });

        // Track vs foes/nemesis on opposing side
        war.sides[opposingSide].nations.forEach(nationId => {
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'foe' || rel === 'nemesis') {
var count = stats.vsFoes.get(nationId) || 0;
                stats.vsFoes.set(nationId, count + 1);
            }
        });
    }

    /**
     * Get relationship combat stats for a nation (for leaderboards)
     */
    getRelationshipCombatStats(nationId) {
        return this.relationshipCombatStats.get(nationId) || {
            sameSideFriends: new Map(),
            vsFoes: new Map()
        };
    }

    /**
     * Get all relationship combat stats for leaderboard display
     */
    getAllRelationshipCombatStats() {
var allStats = {};
        this.relationshipCombatStats.forEach((stats, nationId) => {
            allStats[nationId] = {
                sameSideFriendCount: Array.from(stats.sameSideFriends.entries()).reduce((sum, [, c]) => sum + c, 0),
                vsFoeCount: Array.from(stats.vsFoes.entries()).reduce((sum, [, c]) => sum + c, 0),
                sameSideFriends: Object.fromEntries(stats.sameSideFriends),
                vsFoes: Object.fromEntries(stats.vsFoes)
            };
        });
        return allStats;
    }

    /**
     * Process defense for a defending nation
     * Implements parry tennis: defender can parry attack back, attacker can parry back, etc.
     * Max 3 exchanges to prevent infinite loops.
     */
    processDefense(defenderNationId, incomingDamage, war, attackerPlayer = null, exchangeCount = 0) {
var defenderNation = this.getNationById(defenderNationId);
var defenderPlayer = this.getPlayerByNationId(defenderNationId);

        if (!defenderNation || !defenderPlayer) {
            return { damage: incomingDamage, counterDamage: 0 };
        }

        // Max 3 parry exchanges to prevent infinite loops
        if (exchangeCount >= 3) {
            return { damage: incomingDamage, counterDamage: 0 };
        }

var finalDamage = incomingDamage;
var counterDamage = 0;

        // Defense value always subtracts from incoming damage
var defenseValue = defenderPlayer.getSkillValue('defense') || 0;
var luck = defenderPlayer.getSkillValue('luck') || 0;

        // ── Equipment bonuses ──────────────────────────────────────────
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(window.Nation) || {};
var equipDefense = equipBonus.defense || 0;

        // Parry chance: 5% per level, max 50%
var parryLevel = defenderPlayer.skills.parry ? defenderPlayer.skills.parry.level + defenderPlayer.skills.parry.legendaryBonusPts : 0;
var parryChance = Math.min(0.80, parryLevel * 0.05 + (luck * 0.005));

        // Parry block amount: 7.5% of Defense per level, max 75% of Defense
var parryBlockPct = parryLevel * 0.075;

        // Parry roll
var parryRoll = Math.random();
var parried = parryRoll < parryChance;

        if (parried) {
            // Block amount = % of Defense skill value
            var blockAmount = Math.floor(defenseValue * parryBlockPct);

            // If block/parry amount exceeds incoming damage, 100% reflected back
            if (blockAmount >= finalDamage) {
                counterDamage = finalDamage; // Full reflect - overage sent back
                finalDamage = 0;
            } else {
                // Reduce damage by Defense + block amount
                finalDamage = Math.max(0, finalDamage - defenseValue - blockAmount);
                // Remainder is reflected back at attacker
                counterDamage = Math.max(0, incomingDamage - defenseValue - blockAmount);
            }

            // Apply Counter Mode defender weight bonus if available in war
            if (war) {
                var defenderSide = this.getAttackerSide(war, defenderNationId);
                var defenderSideAdv = war && defenderSide ? war.advantages[defenderSide] : null;
                if (defenderSideAdv && defenderSideAdv.ground) {
                    counterDamage = Math.floor(counterDamage * 1.25);
                }
            }

            // Critical can apply to parry reflections
            if (counterDamage > 0) {
                var critLevel = defenderPlayer.skills.critical ? defenderPlayer.skills.critical.level + defenderPlayer.skills.critical.legendaryBonusPts : 0;
                var critDamageMax = critLevel * 0.30; // 30% per level
                if (Math.random() < defenderPlayer.getSkillValue('critical')) {
                    var critMult = 1 + (Math.random() * critDamageMax);
                    counterDamage = Math.floor(counterDamage * critMult);
                }
            }

            // Attacker parries back (tennis exchange) — recursive call with roles swapped
            if (counterDamage > 0 && attackerPlayer && exchangeCount < 2) {
                var parryResult = this.processDefense(
                    attackerPlayer ? (this.getNationById(attackerPlayer.playerId) || {}) : null,
                    counterDamage,
                    war,
                    defenderPlayer,
                    exchangeCount + 1
                );
                // The attacker's parry reduces the counter damage that comes back to defender
                counterDamage = parryResult.counterDamage || 0;
                // Damage that gets through attacker's parry goes to defender as additional damage
                finalDamage += parryResult.damage || 0;
            }

            // Update stats
var stats = war.participantStats.get(defenderNationId);
            if (stats) {
                stats.parries = (stats.parries || 0) + 1;
            }
        } else {
            // No parry, just apply defense value reduction
            finalDamage = Math.max(0, finalDamage - defenseValue + equipDefense);
        }

        return {
            damage: Math.floor(finalDamage),
            counterDamage: Math.floor(counterDamage)
        };
    }

    /**
     * Execute parry tennis exchange between attacker and defender.
     * Damage bounces back and forth up to 3 times.
     * Returns { damageToDefender, damageToAttacker, parryCount }
     */
    executeParryTennis(attackerNationId, defenderNationId, incomingDamage, war) {
        var attackerPlayer = this.getPlayerByNationId(attackerNationId);
        var defenderPlayer = this.getPlayerByNationId(defenderNationId);

        if (!attackerPlayer || !defenderPlayer) {
            return { damageToDefender: incomingDamage, damageToAttacker: 0, parryCount: 0 };
        }

        var totalDamageToDefender = 0;
        var totalDamageToAttacker = 0;
        var currentDamage = incomingDamage;
        var exchanges = 0;
        var parryCount = 0;
        var lastDefResult = null;
        var lastAttResult = null;

        while (exchanges < 3 && currentDamage > 0) {
            // Defender parries currentDamage (attacker -> defender direction)
            lastDefResult = defenderPlayer.calcDefenseResult(currentDamage);
            totalDamageToDefender += lastDefResult.reduced;
            var reflectToAttacker = lastDefResult.counterDamage;

            if (lastDefResult.parried) parryCount++;

            if (reflectToAttacker <= 0) break;

            // Attacker parries the reflect (defender -> attacker direction)
            lastAttResult = attackerPlayer.calcDefenseResult(reflectToAttacker);
            totalDamageToAttacker += lastAttResult.reduced;
            var reflectToDefender = lastAttResult.counterDamage;

            if (lastAttResult.parried) parryCount++;

            if (reflectToDefender <= 0) break;

            currentDamage = reflectToDefender;
            exchanges++;
        }

        // Update participant stats (mirrors processDefense behavior)
        if (war && war.participantStats) {
            if (lastDefResult && lastDefResult.parried) {
                var dStats = war.participantStats.get(defenderNationId);
                if (dStats) dStats.parries = (dStats.parries || 0) + 1;
            }
            if (lastAttResult && lastAttResult.parried) {
                var aStats = war.participantStats.get(attackerNationId);
                if (aStats) aStats.parries = (aStats.parries || 0) + 1;
            }
        }

        return { damageToDefender: totalDamageToDefender, damageToAttacker: totalDamageToAttacker, parryCount: parryCount };
    }


    /**
     * Start a new war round
     */
    startWarRound(warId) {
var war = this.activeWars.get(warId);
        if (!war) return;

        war.currentRound++;
        war.status = 'active';

        // Reset per-round user statuses (Table Turner, Damage Leader, Scavenger)
        for (const [nationId, stats] of war.participantStats) {
            if (stats.userStatuses) {
                stats.userStatuses.tableTurner = false;
                stats.userStatuses.damageLeader = false;
                stats.userStatuses.scavenger = false;
                stats.roundDamage = 0; // Reset per-round damage tracking
                stats.roundLootGained = 0; // Reset per-round loot tracking
            }
        }

        // Initialize round data
var round = {
            number: war.currentRound,
            startTime: Date.now(),
            endTime: Date.now() + (this.ROUND_DURATION_HOURS * 60 * 60 * 1000),
            damage: {
                attacker: 0,
                defender: 0
            },
            winner: null,
            attacks: []
        };

        war.rounds.push(round);

        // Schedule round end
var roundEndTimeout = setTimeout(() => {
            this.endWarRound(warId);
            this.roundTimeouts.delete(warId);
        }, this.ROUND_DURATION_HOURS * 60 * 60 * 1000);
        this.roundTimeouts.set(warId, roundEndTimeout);

        this.safeEmit('war_round_started', {
            warId: warId,
            round: round,
            war: war
        });

        console.log(`War ${warId} Round ${war.currentRound} started`);
    }

    /**
     * Process round timer event - ends the current war round
     */
    processRoundEnd(data) {
var warId = data && data.warId ? data.warId : null;
        if (!warId) {
            console.error('processRoundEnd called without warId');
            return;
        }
        this.endWarRound(warId);
    }

    /**
     * End current war round and determine winner
     */
    endWarRound(warId) {
var war = this.activeWars.get(warId);
        if (!war || war.currentRound === 0) return;
var currentRound = war.rounds[war.currentRound - 1];

        // Determine round winner
        if (currentRound.damage.attacker > currentRound.damage.defender) {
            currentRound.winner = 'attacker';
            war.sides.attacker.roundsWon++;
        } else if (currentRound.damage.defender > currentRound.damage.attacker) {
            currentRound.winner = 'defender';
            war.sides.defender.roundsWon++;
        } else {
            currentRound.winner = 'draw';
        }

        console.log(`War ${warId} Round ${war.currentRound} ended. Winner: ${currentRound.winner}`);

        // --- Determine round winner with 25% threshold ---
        // Attacker must exceed defender damage by 25% to win the round.
        // Otherwise defender holds/wins the round (supports turtling).
        var attDmg = currentRound.damage.attacker || 0;
        var defDmg = currentRound.damage.defender || 0;
        var attackerThreshold = defDmg * 1.25;

        if (attDmg > attackerThreshold) {
            currentRound.winner = 'attacker';
            war.sides.attacker.roundsWon++;
        } else if (defDmg > attDmg) {
            currentRound.winner = 'defender';
            war.sides.defender.roundsWon++;
        } else {
            // Tie (or attacker didn't exceed by 25% and defender didn't exceed attacker) → draw, defender holds
            currentRound.winner = 'draw';
        }

        // --- Fortification Advantage: evaluate BEFORE casualties ---
        // If round damage is within 1% window, halve both sides' casualties this round
        if (attDmg > 0 && defDmg > 0) {
            var higher = Math.max(attDmg, defDmg);
            var lower = Math.min(attDmg, defDmg);
            if (lower >= higher * 0.99) {
                war.nextRoundFortification = true;
            } else {
                war.nextRoundFortification = false;
            }
        } else {
            war.nextRoundFortification = false;
        }

        // Process unit casualties via MilitaryUnit entities and Population System
        // (applies Attrition ×2 from previous round and Fortification ×0.5 if active)
        this.processUnitCasualties(war, currentRound);

        // Reset Fortification flag after casualties are processed
        war.nextRoundFortification = false;

        // --- Attrition Advantage: grant for NEXT round if >3× damage this round ---
        // Round 2 attrition only applies if war proceeds to round 3 (1-1)
var warWillContinue = !(war.sides.attacker.roundsWon >= 2 || war.sides.defender.roundsWon >= 2 || war.currentRound >= 3);
        if (war.currentRound === 1 || (war.currentRound === 2 && warWillContinue)) {
            if (attDmg > defDmg * 3) {
                war.nextRoundAttrition = 'defender'; // defender took >3× damage
            } else if (defDmg > attDmg * 3) {
                war.nextRoundAttrition = 'attacker'; // attacker took >3× damage
            } else {
                war.nextRoundAttrition = null;
            }
        } else {
            war.nextRoundAttrition = null;
        }

        // --- User Statuses: evaluate for next round ---
        this.evaluateUserStatuses(war, currentRound);

        // --- War end check with tiebreaker structure ---
        // Best of 3 (rounds 1-3): first to 2 round wins takes the war
        // If tied after round 3 → extend to best of 5 (rounds 4-5)
        // If tied after round 5 (2-2) → FINAL tiebreaker round (round 6)
        // Max 6 rounds total
        var roundsWonA = war.sides.attacker.roundsWon || 0;
        var roundsWonD = war.sides.defender.roundsWon || 0;
        var warOver = false;

        if (war.currentRound <= 3) {
            // Best of 3 phase
            if (roundsWonA >= 2 || roundsWonD >= 2) {
                warOver = true;
            } else if (war.currentRound >= 3) {
                // Reached round 3 without a clincher → extend to best of 5
                war.warPhase = 'best_of_5';
            }
        } else if (war.currentRound <= 5) {
            // Best of 5 phase
            if (roundsWonA >= 3 || roundsWonD >= 3) {
                warOver = true;
            } else if (war.currentRound >= 5 && roundsWonA === 2 && roundsWonD === 2) {
                // Tied 2-2 → final tiebreaker round 6
                war.warPhase = 'tiebreaker';
            }
        } else {
            // Round 6 (final tiebreaker) → war always ends
            warOver = true;
        }

        if (warOver) {
            this.endWar(warId);
        } else {
            // Start next round after a brief pause
            var nextRoundTimeout = setTimeout(() => {
                this.startWarRound(warId);
                this.roundTimeouts.delete(warId);
            }, 60000); // 1 minute break between rounds
            this.roundTimeouts.set(warId, nextRoundTimeout);
        }

        this.safeEmit('war_round_ended', {
            warId: warId,
            round: currentRound,
            war: war
        });
    }

    /**
     * Process unit casualties based on war damage
     */
    processUnitCasualties(war, round) {
        // Calculate casualty percentage based on damage ratio
var totalDamage = round.damage.attacker + round.damage.defender;
        if (totalDamage === 0) return;

        // Determine casualty multipliers from advantages
var attritionVictim = war.nextRoundAttrition; // 'attacker' | 'defender' | null
var fortificationActive = war.nextRoundFortification === true;

        // Process attacker casualties - per-nation based on damage received
        war.sides.attacker.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation || !nation.militaryUnits) return;
var stats = war.participantStats.get(nationId);
var damageReceived = stats ? stats.damageReceived : 0;
var casualtyPercent = Math.min(0.25, damageReceived / totalDamage * 0.5);

            // Attrition: ×2 casualties for victim side
            if (attritionVictim === 'attacker') {
                casualtyPercent *= 2;
            }
            // Fortification: ×0.5 casualties for both sides
            if (fortificationActive) {
                casualtyPercent *= 0.5;
            }

            this.applyCasualtiesToNation(war, nationId, casualtyPercent);
        });

        // Process defender casualties - per-nation based on damage received
        war.sides.defender.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation || !nation.militaryUnits) return;
var stats = war.participantStats.get(nationId);
var damageReceived = stats ? stats.damageReceived : 0;
var casualtyPercent = Math.min(0.25, damageReceived / totalDamage * 0.5);

            // Attrition: ×2 casualties for victim side
            if (attritionVictim === 'defender') {
                casualtyPercent *= 2;
            }
            // Fortification: ×0.5 casualties for both sides
            if (fortificationActive) {
                casualtyPercent *= 0.5;
            }

            this.applyCasualtiesToNation(war, nationId, casualtyPercent);
        });
    }

    /**
     * Evaluate per-nation User Statuses at end of round.
     * Table Turner: dealt damage while side went from losing→winning
     * Damage Leader: most damage on side
     * Scavenger: most loot gained on side
     */
    evaluateUserStatuses(war, currentRound) {
var attDmg = currentRound.damage.attacker || 0;
var defDmg = currentRound.damage.defender || 0;

        // --- Table Turner: side went from losing to winning ---
        // Determine if each side was losing at start of round vs winning at end
        // We track this via roundsWon: a side that was behind in roundsWon before this round
        // but ahead after this round has "turned the tables"
var prevAttackerRounds = war.sides.attacker.roundsWon - (currentRound.winner === 'attacker' ? 1 : 0);
var prevDefenderRounds = war.sides.defender.roundsWon - (currentRound.winner === 'defender' ? 1 : 0);

        // Attacker side was losing before this round if prevAttackerRounds < prevDefenderRounds
var attackerWasLosing = prevAttackerRounds < prevDefenderRounds;
        // Attacker is winning after this round if they have more roundsWon
var attackerIsWinning = war.sides.attacker.roundsWon > war.sides.defender.roundsWon;
var defenderWasLosing = prevDefenderRounds < prevAttackerRounds;
var defenderIsWinning = war.sides.defender.roundsWon > war.sides.attacker.roundsWon;

        // Grant Table Turner to nations on the side that turned the tables
        if (attackerWasLosing && attackerIsWinning) {
            war.sides.attacker.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
                if (stats && stats.roundDamage > 0) {
                    stats.userStatuses.tableTurner = true;
                }
            });
        }
        if (defenderWasLosing && defenderIsWinning) {
            war.sides.defender.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
                if (stats && stats.roundDamage > 0) {
                    stats.userStatuses.tableTurner = true;
                }
            });
        }

        // --- Damage Leader: most damage on each side ---
        this.evaluateDamageLeader(war, 'attacker');
        this.evaluateDamageLeader(war, 'defender');

        // --- Scavenger: most loot gained on each side ---
        this.evaluateScavenger(war, 'attacker');
        this.evaluateScavenger(war, 'defender');
    }

    evaluateDamageLeader(war, side) {
var sideData = war.sides[side];
var maxDamage = -1;
var maxNationId = null;
var tie = false;

        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (!stats) return;
            if (stats.roundDamage > maxDamage) {
                maxDamage = stats.roundDamage;
                maxNationId = nationId;
                tie = false;
            } else if (stats.roundDamage === maxDamage && maxNationId !== null) {
                tie = true;
            }
        });

        // Reset all damageLeader on this side first
        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.damageLeader = false;
            }
        });

        // Grant to sole leader (no tie)
        if (maxNationId !== null && !tie) {
var stats = war.participantStats.get(maxNationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.damageLeader = true;
            }
        }
    }

    evaluateScavenger(war, side) {
var sideData = war.sides[side];
var maxLoot = -1;
var maxNationId = null;
var tie = false;

        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (!stats) return;
            if (stats.roundLootGained > maxLoot) {
                maxLoot = stats.roundLootGained;
                maxNationId = nationId;
                tie = false;
            } else if (stats.roundLootGained === maxLoot && maxNationId !== null) {
                tie = true;
            }
        });

        // Reset all scavenger on this side first
        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.scavenger = false;
            }
        });

        // Grant to sole leader (no tie)
        if (maxNationId !== null && !tie) {
var stats = war.participantStats.get(maxNationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.scavenger = true;
            }
        }
    }

    /**
     * Apply casualties to a single nation via MilitaryUnit entity and Population System
     */
    applyCasualtiesToNation(war, nationId, casualtyPercent) {
var nation = this.getNationById(nationId);
        if (!nation || !nation.militaryUnits) return;
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];
var sideKey = this.getAttackerSide(war, nationId) || 'attacker';
var side = war.sides[sideKey];

        unitTypes.forEach(unitType => {
var currentUnits = nation.militaryUnits[unitType] || 0;
            if (currentUnits === 0) return;
var casualties = Math.floor(currentUnits * casualtyPercent);
            if (casualties > 0) {
                // Apply soldier loss reduction from Military Recovery wonder
var actualCasualties = casualties;
                if (unitType === 'soldiers' && nation.wonderEffects?.soldierLossReduction) {
                    actualCasualties = Math.floor(casualties * (1 - nation.wonderEffects.soldierLossReduction));
                    console.log(`Soldier casualties reduced from ${casualties} to ${actualCasualties} by Military Recovery wonder`);
                }

                // Update MilitaryUnit entity (truth source for units)
var unitEntity = side?.militaryUnitEntities?.get(unitType);
                if (unitEntity) {
                    unitEntity.takeCasualties(actualCasualties);
                }

                // Record combat deaths in Population System (truth source for population)
                if (window.PopulationSystem && actualCasualties > 0) {
                    window.PopulationSystem.recordMilitaryCombatDeaths(actualCasualties, unitType);
                }

                // Update war statistics
var stats = war.participantStats.get(nationId);
                if (stats) {
                    if (!stats.unitsLost[unitType]) {
                        stats.unitsLost[unitType] = 0;
                    }
                    stats.unitsLost[unitType] += actualCasualties;
                }

                // Update side unit summary to reflect casualties
                if (side && side.units) {
                    side.units[unitType] = Math.max(0, (side.units[unitType] || 0) - actualCasualties);
                }

                // Process resource recovery for destroyed tanks, aircraft, and ships
                if (['tanks', 'aircraft', 'ships'].includes(unitType)) {
                    this.processResourceRecovery(nation, unitType, actualCasualties);
                }
            }
        });

        // Update military strength after casualties
        if (nation.updateMilitaryStrength) {
            nation.updateMilitaryStrength();
        }
    }

    /**
     * Apply casualties to a war side via MilitaryUnit entities and Population System
     */
    applyCasualties(war, side, casualtyPercent) {
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];

        side.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation || !nation.militaryUnits) return;

            unitTypes.forEach(unitType => {
var currentUnits = nation.militaryUnits[unitType] || 0;
                if (currentUnits === 0) return;
var casualties = Math.floor(currentUnits * casualtyPercent);
                if (casualties > 0) {
                    // Apply soldier loss reduction from Military Recovery wonder
var actualCasualties = casualties;
                    if (unitType === 'soldiers' && nation.wonderEffects?.soldierLossReduction) {
                        actualCasualties = Math.floor(casualties * (1 - nation.wonderEffects.soldierLossReduction));
                        console.log(`Soldier casualties reduced from ${casualties} to ${actualCasualties} by Military Recovery wonder`);
                    }

                    // Update MilitaryUnit entity (truth source for units)
var sideKey = side === war.sides.attacker ? 'attacker' : 'defender';
var unitEntity = war.sides[sideKey]?.militaryUnitEntities?.get(unitType);
                    if (unitEntity) {
                        unitEntity.takeCasualties(actualCasualties);
                    }

                    // Record combat deaths in Population System (truth source for population)
                    if (window.PopulationSystem && actualCasualties > 0) {
                        window.PopulationSystem.recordMilitaryCombatDeaths(actualCasualties, unitType);
                    }

                    // Track units killed by the opposing side (whoever is applying these casualties)
var opposingSideKey = side === war.sides.attacker ? 'defender' : 'attacker';
                    war.sides[opposingSideKey].nations.forEach(opposingNationId => {
var opposingStats = war.participantStats.get(opposingNationId);
                        if (opposingStats) {
                            if (!opposingStats.unitsKilled[unitType]) {
                                opposingStats.unitsKilled[unitType] = 0;
                            }
                            opposingStats.unitsKilled[unitType] += actualCasualties;
                        }
                    });

                    // Process resource recovery for destroyed tanks, aircraft, and ships
                    if (['tanks', 'aircraft', 'ships'].includes(unitType)) {
                        this.processResourceRecovery(nation, unitType, actualCasualties);
                    }

                    // Update war statistics
var stats = war.participantStats.get(nationId);
                    if (stats) {
                        if (!stats.unitsLost[unitType]) {
                            stats.unitsLost[unitType] = 0;
                        }
                        stats.unitsLost[unitType] += actualCasualties;
                    }

                    // Update side unit summary to reflect casualties (prevent drift)
                    if (side.units) {
                        side.units[unitType] = Math.max(0, (side.units[unitType] || 0) - actualCasualties);
                    }
                }
            });

            // Update military strength after casualties
            if (nation.updateMilitaryStrength) {
                nation.updateMilitaryStrength();
            }
        });
    }

    /**
     * Process resource recovery from destroyed military units
     */
    processResourceRecovery(nation, unitType, destroyedCount) {
        // Check if nation has Military Salvage projects
var salvageProjects = nation.projects?.militarySalvage || 0;
        if (salvageProjects === 0) return;

        // Base recovery rate from Military Salvage projects (9% per project)
var recoveryRate = nation.projectEffects?.militarySalvageRate || 0;

        // Check if Military Recovery wonder doubles the rate
        if (nation.wonderEffects?.militaryRecoveryEnabled && nation.wonderEffects?.enhancedSalvageRate) {
            recoveryRate = nation.wonderEffects.enhancedSalvageRate;
        }

        if (recoveryRate === 0) return;

        // Resources removed - money-only economy, no resource recovery
        return;
    }

    /**
     * End war and determine overall winner
     */
    endWar(warId) {
var war = this.activeWars.get(warId);
        if (!war) return;

        war.status = 'ended';
        war.endTime = Date.now();

        // Zero all counter pool entries on war end (units are destroyed, not returned)
        war.counterUnits = war.counterUnits || {};
        const allParticipants = new Set([
            ...(war.sides.attacker.nations || []),
            ...(war.sides.defender.nations || [])
        ]);
        for (const nationId of allParticipants) {
            if (war.counterUnits[nationId]) {
                for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
                    war.counterUnits[nationId][type] = 0;
                }
            }
        }

        // Determine war winner
var warWinner = null;
        if (war.sides.attacker.roundsWon > war.sides.defender.roundsWon) {
            warWinner = 'attacker';
        } else if (war.sides.defender.roundsWon > war.sides.attacker.roundsWon) {
            warWinner = 'defender';
        } else {
            warWinner = 'draw';
        }

        war.winner = warWinner;

        // Relic: Relic Liberation — winner takes a relic from loser
        if (war.casusBelliId === 'relic_liberation' && warWinner !== 'draw') {
var winnerSide = warWinner;
var winnerNations = war.sides[winnerSide].nations;
var loserNations = war.sides[winnerSide === 'attacker' ? 'defender' : 'attacker'].nations;
var winnerNation = winnerNations[0] && this.getNationById(winnerNations[0]);
var loserNation = loserNations[0] && this.getNationById(loserNations[0]);

            if (winnerNation && loserNation && window.relicSystem) {
                // Determine which relic to take: named in war.reason, or random from loser
var targetRelicId = null;
                if (war.reason) {
var heldRelic = loserNation.relics?.find(r => {
var def = window.RelicSystem?.getRelic?.(r.relicId);
                        return def && def.name.toLowerCase().includes(war.reason.toLowerCase());
                    });
                    if (heldRelic) targetRelicId = heldRelic.relicId;
                }
                if (!targetRelicId && loserNation.relics && loserNation.relics.length > 0) {
var random = loserNation.relics[Math.floor(Math.random() * loserNation.relics.length)];
                    targetRelicId = random.relicId;
                }

                if (targetRelicId && winnerNation.relics && winnerNation.relics.length < 2) {
                    window.relicSystem.transferRelic(loserNation, winnerNation, targetRelicId, { state: { day: war.round || 0 } });
                }
            }
        }

        // Enforce treaty obligations - apply penalties for unfulfilled obligations
        this.enforceTreatyObligations(war);

        // Calculate war reparations using WarTermsSystem formulas
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';
var reparations = this.calculateWarReparations(war, warWinner, cbId, wtId);

        // Process war rewards and penalties (reparations already applied via peace terms or here)
        this.processWarOutcome(war, reparations);

        // Archive war to historicalWars (permanent record)
        this.archiveWar(war);

        // Clear round timeout for this war
        if (this.roundTimeouts.has(warId)) {
            clearTimeout(this.roundTimeouts.get(warId));
            this.roundTimeouts.delete(warId);
        }

        // Remove war from active wars after a delay (for viewing results)
var cleanupTimeout = setTimeout(() => {
            this.activeWars.delete(warId);
            this.roundTimeouts.delete(warId);
        }, 24 * 60 * 60 * 1000); // Keep for 24 hours
        this.roundTimeouts.set(warId + '_cleanup', cleanupTimeout);

        this.safeEmit('war_ended', {
            warId: warId,
            war: war,
            winner: warWinner,
            reparations: reparations
        });

        console.log(`War ${warId} ended. Winner: ${warWinner}`);
    }

    /**
     * Enforce treaty obligations at war end - apply penalties for unfulfilled obligations.
     * Penalties: relationship damage with treaty partner, cash penalty based on treaty type.
     */
    enforceTreatyObligations(war) {
var diplomacySystem = window.DiplomacySystem;
        if (!diplomacySystem) return;

        war.treatyObligations.forEach((obligation, obligatedAllianceId) => {
            if (obligation.fulfilled) return;
var obligationAlliance = this.getAllianceById(obligatedAllianceId);
            if (!obligationAlliance) return;

            // Determine which side the obligated alliance was on
var obligatedSide = obligation.side; // 'attacker' or 'defender'

            // Get all nations from the obligated alliance that were in the war
var allianceNationsInWar = war.sides[obligatedSide]?.nations.filter(nationId => {
var nation = this.getNationById(nationId);
                return nation && nation.allianceId === obligatedAllianceId;
            }) || [];

            // Apply penalty to each member nation of the obligated alliance
            allianceNationsInWar.forEach(nationId => {
var nation = this.getNationById(nationId);
var player = this.getPlayerByNationId(nationId);
                if (!nation || !player) return;

                // Cash penalty based on treaty type
var cashPenalty = 0;
                switch (obligation.type) {
                    case 'protectorate':
                    case 'extension':
                        cashPenalty = 500000; // $500K
                        break;
                    case 'mutual_defense':
                    case 'mutual_aggression':
                        cashPenalty = 250000; // $250K
                        break;
                    case 'optional_defense':
                    case 'optional_aggression':
                        cashPenalty = 100000; // $100K
                        break;
                    default:
                        cashPenalty = 50000; // $50K default
                        break;
                }

                if (cashPenalty > 0 && nation.money !== undefined) {
                    nation.money = Math.max(0, (nation.money || 0) - cashPenalty);
                }

                // Happiness penalty for failing treaty obligation
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessReduction',
                        amount: 10,
                        turnsRemaining: 72, // 3 days
                        description: `Failed treaty obligation: ${obligation.type}`
                    });
                }

            // Damage relationship with treaty partner alliance members
var partnerAllianceId = obligation.partnerAllianceId;
var partnerAlliance = this.getAllianceById(partnerAllianceId);
            if (partnerAlliance && partnerAlliance.members) {
                partnerAlliance.members.forEach(partnerNationId => {
                    if (partnerNationId === nationId) return;
                    // Damage relationship: friend -> neutral, foe/nemesis stays
var diplomacy = diplomacySystem?.nationDiplomacy?.get(nationId);
                    if (diplomacy && diplomacy.relationships) {
var rel = diplomacySystem.getRelationship(nationId, partnerNationId);
                        if (rel === 'friend') {
var idx = diplomacy.relationships.friends.indexOf(partnerNationId);
                            if (idx >= 0) diplomacy.relationships.friends.splice(idx, 1);
                        } else if (rel === 'bestFriend') {
                            diplomacy.relationships.bestFriend = null;
                        }
                    }
                });
            }

                console.log(`Treaty obligation penalty applied to ${nation.name}: -$${cashPenalty} for unfulfilled ${obligation.type}`);
            });
        });
    }

    /**
     * Calculate war reparations using WarTermsSystem formulas
     * Based on damage dealt, casus belli, and war type modifiers
     */
    calculateWarReparations(war, warWinner, casusBelliId, warTypeId) {
        if (!warWinner || warWinner === 'draw') return null;
var winners = war.sides[warWinner].nations;
var losers = war.sides[warWinner === 'attacker' ? 'defender' : 'attacker'].nations;

        // Calculate total damage dealt by winners and damage received by losers
var totalWinnerDamage = 0;
var totalLoserInfraLost = 0;
var totalLoserUnitsLost = 0;

        losers.forEach(loserId => {
var loserStats = war.participantStats.get(loserId);
            if (loserStats) {
                totalLoserInfraLost += loserStats.infraReceived || 0;
                Object.values(loserStats.unitsLost || {}).forEach(count => {
                    totalLoserUnitsLost += count;
                });
            }
        });

        winners.forEach(winnerId => {
var winnerStats = war.participantStats.get(winnerId);
            if (winnerStats) {
                totalWinnerDamage += winnerStats.damage || 0;
            }
        });

        // Use WarTermsSystem for cash reparation calculation
var cashReparation = this.warTermsSystem.calculateCashReparations(
            totalWinnerDamage,
            casusBelliId,
            warTypeId
        );

        // Build reparations object
var reparations = {
            warWinner: warWinner,
            winnerNations: winners,
            loserNations: losers,
            totalReparationAmount: cashReparation,
            perWinner: {},
            perLoser: {},
            casusBelliId: casusBelliId,
            warTypeId: warTypeId
        };

        // Split among winners proportionally to damage dealt
        winners.forEach(winnerId => {
var winnerStats = war.participantStats.get(winnerId);
var winnerDamage = winnerStats ? winnerStats.damage : 0;
var winnerShare = totalWinnerDamage > 0
                ? Math.floor(cashReparation * (winnerDamage / totalWinnerDamage))
                : 0;

            reparations.perWinner[winnerId] = {
                damageDealt: winnerDamage,
                reparationAmount: winnerShare
            };
        });

        // Split among losers proportionally to damage received
        losers.forEach(loserId => {
var loserStats = war.participantStats.get(loserId);
var loserDamage = loserStats ? loserStats.damageReceived : 0;
var loserShare = totalLoserUnitsLost > 0
                ? Math.floor(cashReparation * (loserDamage / totalLoserUnitsLost))
                : 0;

            reparations.perLoser[loserId] = {
                damageReceived: loserDamage,
                reparationAmount: loserShare
            };
        });

        return reparations;
    }

    /**
     * Archive a completed war to historicalWars for permanent record
     */
    archiveWar(war) {
var archiveEntry = {
            id: war.id,
            warType: war.warType,
            solo: war.solo,
            reason: war.reason,
            startTime: war.startTime,
            endTime: war.endTime,
            status: war.status,
            winner: war.winner,
            originalAttacker: war.originalAttacker,
            originalDefender: war.originalDefender,
            rounds: war.rounds,
            totalAttacks: war.totalAttacks,
            sides: {
                attacker: {
                    nations: [...war.sides.attacker.nations],
                    alliances: Array.from(war.sides.attacker.alliances),
                    totalDamage: war.sides.attacker.totalDamage,
                    totalDamageReceived: war.sides.attacker.totalDamageReceived || 0,
                    totalLootGained: war.sides.attacker.totalLootGained || 0,
                    totalLootLost: war.sides.attacker.totalLootLost || 0,
                    roundsWon: war.sides.attacker.roundsWon,
                    damageRankings: Array.from(war.sides.attacker.damageRankings.entries()),
                    damageReceivedRankings: Array.from(war.sides.attacker.damageReceivedRankings.entries()),
                    allianceRankings: Array.from(war.sides.attacker.allianceRankings.entries()),
                    missilesFired: war.sides.attacker.missilesFired,
                    nukesFired: war.sides.attacker.nukesFired,
                    spyOperations: Array.from(war.sides.attacker.spyOperations.entries())
                },
                defender: {
                    nations: [...war.sides.defender.nations],
                    alliances: Array.from(war.sides.defender.alliances),
                    totalDamage: war.sides.defender.totalDamage,
                    totalDamageReceived: war.sides.defender.totalDamageReceived || 0,
                    totalLootGained: war.sides.defender.totalLootGained || 0,
                    totalLootLost: war.sides.defender.totalLootLost || 0,
                    roundsWon: war.sides.defender.roundsWon,
                    damageRankings: Array.from(war.sides.defender.damageRankings.entries()),
                    damageReceivedRankings: Array.from(war.sides.defender.damageReceivedRankings.entries()),
                    allianceRankings: Array.from(war.sides.defender.allianceRankings.entries()),
                    missilesFired: war.sides.defender.missilesFired,
                    nukesFired: war.sides.defender.nukesFired,
                    spyOperations: Array.from(war.sides.defender.spyOperations.entries())
                }
            },
            participantStats: {},
            treatyObligations: Array.from(war.treatyObligations.entries())
        };

        // Copy participant stats (convert Maps to plain objects)
        war.participantStats.forEach((stats, nationId) => {
            archiveEntry.participantStats[nationId] = {
                attacks: stats.attacks,
                damage: stats.damage,
                damageReceived: stats.damageReceived,
                criticalHits: stats.criticalHits,
                blocks: stats.blocks,
                parries: stats.parries,
                unitsLost: { ...stats.unitsLost },
                unitsKilled: { ...stats.unitsKilled },
                infraDestroyed: stats.infraDestroyed,
                infraReceived: stats.infraReceived,
                lootGained: stats.lootGained,
                lootLost: stats.lootLost
            };
        });

        this.historicalWars.set(war.id, archiveEntry);

        // Update cumulative nation war stats
        this.updateCumulativeNationWarStats(archiveEntry);
    }

    /**
     * Update cumulative per-nation war statistics from an archived war
     */
    updateCumulativeNationWarStats(archivedWar) {
var allNationIds = [
            ...archivedWar.sides.attacker.nations,
            ...archivedWar.sides.defender.nations
        ];

        allNationIds.forEach(nationId => {
            if (!this.nationWarStats.has(nationId)) {
                this.nationWarStats.set(nationId, {
                    warsWon: 0,
                    warsLost: 0,
                    warsDraw: 0,
                    totalDamageDealt: 0,
                    totalDamageReceived: 0,
                    totalUnitsKilled: 0,
                    totalUnitsLost: 0,
                    totalInfraDestroyed: 0,
                    totalInfraReceived: 0,
                    totalLootGained: 0,
                    totalLootLost: 0,
                    totalAttacks: 0,
                    totalBattles: 0
                });
            }
var nationStats = this.nationWarStats.get(nationId);
var stats = archivedWar.participantStats[nationId];
var isAttacker = archivedWar.sides.attacker.nations.includes(nationId);

            nationStats.totalBattles++;

            if (archivedWar.winner === 'draw') {
                nationStats.warsDraw++;
            } else if (
                (archivedWar.winner === 'attacker' && isAttacker) ||
                (archivedWar.winner === 'defender' && !isAttacker)
            ) {
                nationStats.warsWon++;
            } else {
                nationStats.warsLost++;
            }

            if (stats) {
                nationStats.totalDamageDealt += stats.damage || 0;
                nationStats.totalDamageReceived += stats.damageReceived || 0;
                nationStats.totalUnitsKilled += Object.values(stats.unitsKilled || {}).reduce((a, b) => a + b, 0);
                nationStats.totalUnitsLost += Object.values(stats.unitsLost || {}).reduce((a, b) => a + b, 0);
                nationStats.totalInfraDestroyed += stats.infraDestroyed || 0;
                nationStats.totalInfraReceived += stats.infraReceived || 0;
                nationStats.totalLootGained += stats.lootGained || 0;
                nationStats.totalLootLost += stats.lootLost || 0;
                nationStats.totalAttacks += stats.attacks || 0;
            }
        });
    }

    /**
     * Process war outcome rewards and penalties (with reparations)
     */
    processWarOutcome(war, reparations) {
var winnerSide = war.winner;
        if (!winnerSide || winnerSide === 'draw') return;
var winners = war.sides[winnerSide].nations;
var losers = war.sides[winnerSide === 'attacker' ? 'defender' : 'attacker'].nations;

        // Process winners
        winners.forEach(nationId => {
var nation = this.getNationById(nationId);
var player = this.getPlayerByNationId(nationId);

            if (nation && player) {
                // Award experience for winning via XP Goals System
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarWin(1, { warId: war.id });
                } else {
                    player._awardExperience(1000, 'War Victory');
                }

                // Update statistics
                if (nation.statistics) {
                    nation.statistics.warsWon = (nation.statistics.warsWon || 0) + 1;
                }

                // Check awards for war win
                if (window.AwardSystem) {
                    window.AwardSystem.checkNationAwards(nation);
                }

                // Apply reparations loot
                if (reparations && reparations.perWinner[nationId]) {
var loot = reparations.perWinner[nationId].reparationAmount;
                    if (loot > 0) {
                        if (nation.currencyBalances) {
                            nation.currencyBalances.aurel = (nation.currencyBalances.aurel || 0) + loot;
                        } else {
                            nation.money = (nation.money || 0) + loot;
                        }
var stats = war.participantStats.get(nationId);
                        if (stats) {
                            stats.lootGained += loot;
                        }
                        war.sides[winnerSide].totalLootGained =
                            (war.sides[winnerSide].totalLootGained || 0) + loot;
                    }
                }

                // Happiness bonus for victory
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessBonus',
                        amount: 5,
                        turnsRemaining: 72, // 3 days
                        description: 'Victory celebration'
                    });
                }
            }
        });

        // Process losers
        losers.forEach(nationId => {
var nation = this.getNationById(nationId);
var player = this.getPlayerByNationId(nationId);

            if (nation && player) {
                // Award lesser experience for participation via XP Goals System
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarParticipate(1, { warId: war.id });
                } else {
                    player._awardExperience(250, 'War Participation');
                }

                // Update statistics
                if (nation.statistics) {
                    nation.statistics.warsLost = (nation.statistics.warsLost || 0) + 1;
                }

                // Check awards for war loss
                if (window.AwardSystem) {
                    window.AwardSystem.checkNationAwards(nation);
                }

                // Pay reparations
                if (reparations && reparations.perLoser[nationId]) {
var loot = reparations.perLoser[nationId].reparationAmount;
                    if (loot > 0) {
                        if (nation.currencyBalances) {
                            nation.currencyBalances.aurel = Math.max(0, (nation.currencyBalances.aurel || 0) - loot);
                        } else {
                            nation.money = Math.max(0, (nation.money || 0) - loot);
                        }
var stats = war.participantStats.get(nationId);
                        if (stats) {
                            stats.lootLost += loot;
                        }
var loserSide = winnerSide === 'attacker' ? 'defender' : 'attacker';
                        war.sides[loserSide].totalLootLost =
                            (war.sides[loserSide].totalLootLost || 0) + loot;
                    }
                }

                // Temporary happiness penalty
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessReduction',
                        amount: 3,
                        turnsRemaining: 48, // 2 days
                        description: 'War defeat morale impact'
                    });
                }
            }
        });
    }

    /**
     * Sue for peace - initiate peace negotiations
     * Uses WarTermsSystem for casus belli compatibility validation
     */
    sueForPeace(warId, suingNationId, terms) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
        if (war.status !== 'active') {
            throw new Error('Cannot sue for peace in a non-active war');
        }
var suingNation = this.getNationById(suingNationId);
        if (!suingNation) {
            throw new Error('Suing nation not found');
        }
var suingSide = this.getAttackerSide(war, suingNationId);
        if (!suingSide) {
            throw new Error('Nation is not participating in this war');
        }

        // Validate peace terms via WarTermsSystem
        if (terms && terms.termTypeId) {
var validation = this.warTermsSystem.validatePeaceTerm(
                war,
                suingNationId,
                terms.termTypeId,
                terms.termValue
            );
            if (!validation.valid) {
                throw new Error(validation.error);
            }
        }

        // Initialize peace negotiation if not exists
        if (!war.peaceNegotiation) {
            war.peaceNegotiation = {
                initiatedBy: suingNationId,
                initiatedAt: Date.now(),
                terms: terms || {},
                offeredBy: null,
                acceptedBy: null,
                rejectedBy: null,
                status: 'pending' // pending, offered, accepted, rejected, expired
            };
        } else {
            // Update existing negotiation
            war.peaceNegotiation.initiatedBy = suingNationId;
            war.peaceNegotiation.initiatedAt = Date.now();
            war.peaceNegotiation.terms = terms || {};
            war.peaceNegotiation.status = 'pending';
        }

        this.safeEmit('peace_sued', {
            warId: warId,
            suingNationId: suingNationId,
            suingNation: suingNation,
            terms: terms || {}
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Offer peace terms - formal offer from one side to the other
     * Uses WarTermsSystem for validation
     */
    offerPeaceTerms(warId, offeringNationId, terms) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
        if (war.status !== 'active') {
            throw new Error('Cannot offer terms in a non-active war');
        }
var offeringNation = this.getNationById(offeringNationId);
        if (!offeringNation) {
            throw new Error('Offering nation not found');
        }
var offeringSide = this.getAttackerSide(war, offeringNationId);
        if (!offeringSide) {
            throw new Error('Nation is not participating in this war');
        }

        // Validate peace terms via WarTermsSystem
        if (terms && terms.termTypeId) {
var validation = this.warTermsSystem.validatePeaceTerm(
                war,
                offeringNationId,
                terms.termTypeId,
                terms.termValue
            );
            if (!validation.valid) {
                throw new Error(validation.error);
            }
        }

        war.peaceNegotiation = war.peaceNegotiation || {};
        war.peaceNegotiation.offeredBy = offeringNationId;
        war.peaceNegotiation.offeredAt = Date.now();
        war.peaceNegotiation.terms = terms || {};
        war.peaceNegotiation.status = 'offered';

        this.safeEmit('peace_terms_offered', {
            warId: warId,
            offeringNationId: offeringNationId,
            offeringNation: offeringNation,
            terms: terms || {}
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Accept peace terms - end war with agreed terms
     * Uses WarTermsSystem to apply terms (cash, tech, land, peace length)
     */
    acceptPeaceTerms(warId, acceptingNationId) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
var acceptingNation = this.getNationById(acceptingNationId);
        if (!acceptingNation) {
            throw new Error('Accepting nation not found');
        }
var acceptingSide = this.getAttackerSide(war, acceptingNationId);
        if (!acceptingSide) {
            throw new Error('Nation is not participating in this war');
        }

        if (!war.peaceNegotiation || war.peaceNegotiation.status !== 'offered') {
            throw new Error('No peace terms have been offered to accept');
        }

        // Apply terms via WarTermsSystem (truth source for peace mechanics)
var economySystem = window.EconomySystem;
var applyResult = this.warTermsSystem.applyPeaceTerms(
            war,
            war.peaceNegotiation.terms,
            economySystem
        );

        if (!applyResult.applied) {
            throw new Error(applyResult.error || 'Failed to apply peace terms');
        }

        war.peaceNegotiation.acceptedBy = acceptingNationId;
        war.peaceNegotiation.acceptedAt = Date.now();
        war.peaceNegotiation.status = 'accepted';
        war.peaceNegotiation.appliedEffects = applyResult.effects;

        // End the war
        war.winner = acceptingSide === 'attacker' ? 'defender' : 'attacker';
        this.endWar(warId);

        this.safeEmit('peace_terms_accepted', {
            warId: warId,
            acceptingNationId: acceptingNationId,
            acceptingNation: acceptingNation,
            terms: war.peaceNegotiation.terms,
            effects: applyResult.effects
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Reject peace terms
     */
    rejectPeaceTerms(warId, rejectingNationId) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
var rejectingNation = this.getNationById(rejectingNationId);
        if (!rejectingNation) {
            throw new Error('Rejecting nation not found');
        }
var rejectingSide = this.getAttackerSide(war, rejectingNationId);
        if (!rejectingSide) {
            throw new Error('Nation is not participating in this war');
        }

        if (!war.peaceNegotiation || war.peaceNegotiation.status !== 'offered') {
            throw new Error('No peace terms have been offered to reject');
        }

        war.peaceNegotiation.rejectedBy = rejectingNationId;
        war.peaceNegotiation.rejectedAt = Date.now();
        war.peaceNegotiation.status = 'rejected';

        this.safeEmit('peace_terms_rejected', {
            warId: warId,
            rejectingNationId: rejectingNationId,
            rejectingNation: rejectingNation
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Apply accepted peace terms to nations (delegated to WarTermsSystem)
     * Kept for backward compatibility - delegates to WarTermsSystem.applyPeaceTerms
     */
    applyPeaceTerms(war, terms, economySystem = null) {
        return this.warTermsSystem.applyPeaceTerms(war, terms, economySystem || window.EconomySystem);
    }

    /**
     * Get historical wars archive
     */
    getHistoricalWars() {
        return Array.from(this.historicalWars.values());
    }

    /**
     * Get a specific historical war by ID
     */
    getHistoricalWar(warId) {
        return this.historicalWars.get(warId);
    }

    /**
     * Get war history for a specific nation (both active and historical)
     */
    getNationWarHistory(nationId) {
var activeWars = this.getWarsForNation(nationId);
var historicalWars = Array.from(this.historicalWars.values()).filter(war =>
            war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId)
        );

        return {
            active: activeWars,
            historical: historicalWars,
            cumulativeStats: this.getCumulativeNationWarStats(nationId)
        };
    }

    /**
     * Get cumulative war statistics for a nation across all wars
     */
    getCumulativeNationWarStats(nationId) {
        return this.nationWarStats.get(nationId) || {
            warsWon: 0,
            warsLost: 0,
            warsDraw: 0,
            totalDamageDealt: 0,
            totalDamageReceived: 0,
            totalUnitsKilled: 0,
            totalUnitsLost: 0,
            totalInfraDestroyed: 0,
            totalInfraReceived: 0,
            totalLootGained: 0,
            totalLootLost: 0,
            totalAttacks: 0,
            totalBattles: 0
        };
    }

    /**
     * Get comprehensive war summary for a war
     */
    getWarSummary(warId) {
var war = this.activeWars.get(warId) || this.historicalWars.get(warId);
        if (!war) return null;
var summary = {
            id: war.id,
            warType: war.warType,
            solo: war.solo,
            reason: war.reason,
            status: war.status,
            winner: war.winner,
            startTime: war.startTime,
            endTime: war.endTime,
            totalAttacks: war.totalAttacks,
            originalAttacker: war.originalAttacker,
            originalDefender: war.originalDefender,
            sides: {
                attacker: {
                    nations: war.sides.attacker.nations,
                    totalDamage: war.sides.attacker.totalDamage,
                    totalDamageReceived: war.sides.attacker.totalDamageReceived || 0,
                    totalLootGained: war.sides.attacker.totalLootGained || 0,
                    totalLootLost: war.sides.attacker.totalLootLost || 0,
                    roundsWon: war.sides.attacker.roundsWon,
                    damageRankings: war.sides.attacker.nationRankingsSorted || [],
                    allianceRankings: war.sides.attacker.allianceRankingsSorted || []
                },
                defender: {
                    nations: war.sides.defender.nations,
                    totalDamage: war.sides.defender.totalDamage,
                    totalDamageReceived: war.sides.defender.totalDamageReceived || 0,
                    totalLootGained: war.sides.defender.totalLootGained || 0,
                    totalLootLost: war.sides.defender.totalLootLost || 0,
                    roundsWon: war.sides.defender.roundsWon,
                    damageRankings: war.sides.defender.nationRankingsSorted || [],
                    allianceRankings: war.sides.defender.allianceRankingsSorted || []
                }
            },
            participantStats: {},
            peaceNegotiation: war.peaceNegotiation || null
        };

        // Copy participant stats
        if (war.participantStats) {
            war.participantStats.forEach((stats, nationId) => {
                summary.participantStats[nationId] = {
                    attacks: stats.attacks,
                    damage: stats.damage,
                    damageReceived: stats.damageReceived,
                    criticalHits: stats.criticalHits,
                    blocks: stats.blocks,
                    parries: stats.parries,
                    unitsLost: { ...stats.unitsLost },
                    unitsKilled: { ...stats.unitsKilled },
                    infraDestroyed: stats.infraDestroyed,
                    infraReceived: stats.infraReceived,
                    lootGained: stats.lootGained,
                    lootLost: stats.lootLost
                };
            });
        }

        return summary;
    }

    /**
     * Process energy regeneration for all players
     */
    /**
     * Utility functions
     */
    getNationById(nationId) {
        // Try window.Nation first (single player active nation)
        if (window.Nation && window.Nation.id === nationId) {
            return window.Nation;
        }

        // Try DataManager currentPlayer nations (multi-nation support)
        if (window.DataManager && window.DataManager.currentPlayer) {
var nations = window.DataManager.currentPlayer.nations || [];
var found = nations.find(n => n.id === nationId);
            if (found) return found;
        }

        // Try DataManager directly
        if (window.DataManager && window.DataManager.nations) {
var found = window.DataManager.nations.find(n => n.id === nationId);
            if (found) return found;
        }

        // Try GameEngine currentNation
        if (window.GameEngine && window.GameEngine.currentNation && window.GameEngine.currentNation.id === nationId) {
            return window.GameEngine.currentNation;
        }

        // Try GameEngine nations map
        if (window.GameEngine && window.GameEngine.nations) {
var found = window.GameEngine.nations[nationId];
            if (found) return found;
        }

        return null;
    }

    getPlayerByNationId(nationId) {
        // Single player: return global Player if nation matches
        if (window.Player && window.Nation && window.Nation.id === nationId) {
            return window.Player;
        }

        // Multiplayer: look up player by nation ID via DataManager
        if (window.DataManager && window.DataManager.currentPlayer) {
var player = window.DataManager.currentPlayer;
            if (player.id === nationId || (player.nationId === nationId)) {
                return player;
            }
        }

        // Try GameEngine players map
        if (window.GameEngine && window.GameEngine.players) {
var player = window.GameEngine.players[nationId] || window.GameEngine.players.find(p => p.nationId === nationId);
            if (player) return player;
        }

        return null;
    }

    getNationMilitaryUnits(nation) {
        return {
            soldiers: nation.militaryUnits?.soldiers || 0,
            tanks: nation.militaryUnits?.tanks || 0,
            aircraft: nation.militaryUnits?.aircraft || 0,
            ships: nation.militaryUnits?.ships || 0,
            spies: nation.militaryUnits?.spies || 0,
            missiles: nation.militaryUnits?.missiles || 0,
            nukes: nation.militaryUnits?.nukes || 0
        };
    }

    addUnitsToSide(side, units) {
        if (!side.units) {
            side.units = {
                soldiers: 0, tanks: 0, aircraft: 0, ships: 0,
                spies: 0, missiles: 0, nukes: 0
            };
        }

        Object.keys(units).forEach(unitType => {
            side.units[unitType] += units[unitType];
        });
    }

    addUnitEntitiesToSide(side, unitEntities) {
        if (!side.militaryUnitEntities) {
            side.militaryUnitEntities = new Map();
        }

        unitEntities.forEach((entity, type) => {
var existing = side.militaryUnitEntities.get(type);
            if (existing) {
                existing.quantity += entity.quantity;
            } else {
                side.militaryUnitEntities.set(type, entity);
            }
        });
    }

    hasAvailableOffensiveSlots(nation) {
var maxOffensiveWars = 2; // Base capacity

        // Command Centers increase war capacity
        if (nation.projectEffects?.offensiveWarSlots) {
            maxOffensiveWars = nation.projectEffects.offensiveWarSlots;
        }

        // Count current offensive wars (wars where this nation is attacking)
var currentOffensiveWars = 0;
        this.activeWars.forEach(war => {
            if (war.status === 'active' && war.sides.attacker.nations.includes(nation.id)) {
                currentOffensiveWars++;
            }
        });

        return currentOffensiveWars < maxOffensiveWars;
    }

    hasAvailableDefensiveSlots(nation) {
var maxDefensiveWars = 2; // Base capacity

        // Command Centers increase war capacity
        if (nation.projectEffects?.defensiveWarSlots) {
            maxDefensiveWars = nation.projectEffects.defensiveWarSlots;
        }

        // Count current defensive wars (wars where this nation is defending)
var currentDefensiveWars = 0;
        this.activeWars.forEach(war => {
            if (war.status === 'active' && war.sides.defender.nations.includes(nation.id)) {
                currentDefensiveWars++;
            }
        });

        return currentDefensiveWars < maxDefensiveWars;
    }

    // Legacy function for compatibility - checks both offensive and defensive slots
    hasAvailableWarSlots(nation) {
        return this.hasAvailableOffensiveSlots(nation) || this.hasAvailableDefensiveSlots(nation);
    }

    areNationsAtWar(nationId1, nationId2) {
        for (let war of this.activeWars.values()) {
var attackerHasNation1 = war.sides.attacker.nations.includes(nationId1);
var attackerHasNation2 = war.sides.attacker.nations.includes(nationId2);
var defenderHasNation1 = war.sides.defender.nations.includes(nationId1);
var defenderHasNation2 = war.sides.defender.nations.includes(nationId2);

            // Check if they're on opposite sides
            if ((attackerHasNation1 && defenderHasNation2) ||
                (attackerHasNation2 && defenderHasNation1)) {
                return true;
            }
        }
        return false;
    }

    getAttackerSide(war, nationId) {
        if (war.sides.attacker.nations.includes(nationId)) {
            return 'attacker';
        } else if (war.sides.defender.nations.includes(nationId)) {
            return 'defender';
        }
        return null;
    }

    getWarByNationId(nationId) {
        for (let war of this.activeWars.values()) {
            if (war.sides.attacker.nations.includes(nationId) ||
                war.sides.defender.nations.includes(nationId)) {
                return war;
            }
        }
        return null;
    }

    updateWarStatistics(war, nationId, attackData) {
var stats = war.participantStats.get(nationId);
        if (stats) {
            stats.attacks++;
            stats.damage += attackData.damage;
            if (attackData.damageReceived) {
                stats.damageReceived += attackData.damageReceived;
            }
            if (attackData.isCritical) {
                stats.criticalHits++;
            }
            if (attackData.infraDestroyed) {
                stats.infraDestroyed += attackData.infraDestroyed;
            }
            if (attackData.unitsKilled) {
                Object.keys(attackData.unitsKilled).forEach(unitType => {
                    if (!stats.unitsKilled[unitType]) {
                        stats.unitsKilled[unitType] = 0;
                    }
                    stats.unitsKilled[unitType] += attackData.unitsKilled[unitType];
                });
            }
        }

        war.totalAttacks++;
    }

    /**
     * Get all active wars
     */
    getActiveWars() {
        return Array.from(this.activeWars.values());
    }

    /**
     * Get war by ID
     */
    getWar(warId) {
        return this.activeWars.get(warId);
    }

    /**
     * Get wars involving a specific nation
     */
    getWarsForNation(nationId) {
        return this.getActiveWars().filter(war =>
            war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId)
        );
    }

    /**
     * Get war statistics for a nation (active wars + cumulative historical)
     */
    getWarStats(nationId) {
var activeStats = {
            totalWars: 0,
            activeWars: 0,
            totalAttacks: 0,
            totalDamage: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {}
        };

        this.activeWars.forEach(war => {
var participantStats = war.participantStats.get(nationId);
            if (participantStats) {
                activeStats.totalWars++;
                if (war.status === 'active') {
                    activeStats.activeWars++;
                }
                activeStats.totalAttacks += participantStats.attacks;
                activeStats.totalDamage += participantStats.damage;
                activeStats.criticalHits += participantStats.criticalHits;
                activeStats.blocks += participantStats.blocks;
                activeStats.parries += participantStats.parries;

                Object.keys(participantStats.unitsLost).forEach(unitType => {
                    if (!activeStats.unitsLost[unitType]) {
                        activeStats.unitsLost[unitType] = 0;
                    }
                    activeStats.unitsLost[unitType] += participantStats.unitsLost[unitType];
                });
            }
        });

        // Merge with cumulative historical stats
var cumulative = this.getCumulativeNationWarStats(nationId);

        return {
            activeWars: activeStats.activeWars,
            totalActiveWars: activeStats.totalWars,
            totalActiveAttacks: activeStats.totalAttacks,
            totalActiveDamage: activeStats.totalDamage,
            totalActiveCriticalHits: activeStats.criticalHits,
            totalActiveBlocks: activeStats.blocks,
            totalActiveParries: activeStats.parries,
            totalActiveUnitsLost: activeStats.unitsLost,
            // Cumulative across all wars (active + historical)
            cumulativeWarsWon: cumulative.warsWon,
            cumulativeWarsLost: cumulative.warsLost,
            cumulativeWarsDraw: cumulative.warsDraw,
            cumulativeTotalDamageDealt: cumulative.totalDamageDealt,
            cumulativeTotalDamageReceived: cumulative.totalDamageReceived,
            cumulativeTotalUnitsKilled: cumulative.totalUnitsKilled,
            cumulativeTotalUnitsLost: cumulative.totalUnitsLost,
            cumulativeTotalInfraDestroyed: cumulative.totalInfraDestroyed,
            cumulativeTotalInfraReceived: cumulative.totalInfraReceived,
            cumulativeTotalLootGained: cumulative.totalLootGained,
            cumulativeTotalLootLost: cumulative.totalLootLost,
            cumulativeTotalAttacks: cumulative.totalAttacks,
            cumulativeTotalBattles: cumulative.totalBattles
        };
    }

    // ════════════════════════════════════════════════════════════════════════════
    // WAR TERMS SYSTEM QUERY METHODS (delegated to WarTermsSystem - truth source)
    // ═════════════════════════════════════════════════════════════════════════════

    /**
     * Get all available casus belli types
     */
    getCasusBelliTypes() {
        return this.warTermsSystem.getCasusBelliTypes();
    }

    /**
     * Get a specific casus belli configuration
     */
    getCasusBelli(casusBelliId) {
        return this.warTermsSystem.getCasusBelli(casusBelliId);
    }

    /**
     * Validate that a casus belli ID is valid
     */
    isValidCasusBelli(casusBelliId) {
        return this.warTermsSystem.isValidCasusBelli(casusBelliId);
    }

    /**
     * Get casus belli modifier for a specific attribute
     */
    getCasusBelliModifier(casusBelliId, attribute) {
        return this.warTermsSystem.getCasusBelliModifier(casusBelliId, attribute);
    }

    /**
     * Check if a casus belli allows a specific peace term type
     */
    doesCasusBelliAllowTerm(casusBelliId, termTypeId) {
        return this.warTermsSystem.doesCasusBelliAllowTerm(casusBelliId, termTypeId);
    }

    /**
     * Get all war type modifiers
     */
    getWarTypeModifiers() {
        return this.warTermsSystem.getWarTypeModifiers();
    }

    /**
     * Get a specific war type modifier
     */
    getWarTypeModifier(warTypeId) {
        return this.warTermsSystem.getWarTypeModifier(warTypeId);
    }

    /**
     * Get combined modifier for war type + casus belli
     */
    getCombinedWarModifier(warTypeId, casusBelliId, attribute) {
        return this.warTermsSystem.getCombinedWarModifier(warTypeId, casusBelliId, attribute);
    }

    /**
     * Get all peace term types
     */
    getPeaceTermTypes() {
        return this.warTermsSystem.getPeaceTermTypes();
    }

    /**
     * Get a specific peace term type configuration
     */
    getPeaceTermType(termTypeId) {
        return this.warTermsSystem.getPeaceTermType(termTypeId);
    }

    /**
     * Validate a peace term offer
     */
    validatePeaceTerm(war, offeringNationId, termTypeId, termValue) {
        return this.warTermsSystem.validatePeaceTerm(war, offeringNationId, termTypeId, termValue);
    }

    /**
     * Calculate attack loot based on damage dealt (new formula)
     */
    calculateAttackLoot(damageDealt, unitMix, attackerTech, attackerSkills, casusBelliId, warTypeId, randomInt = 50) {
        return this.warTermsSystem.calculateAttackLoot(damageDealt, unitMix, attackerTech, attackerSkills, casusBelliId, warTypeId, randomInt);
    }

    /**
     * Calculate if missile/nuke is intercepted
     * Checks wonders AND projects that provide missile/nuke defense
     * Factors in defender aim/luck (boosts interception) and attacker aim/luck (reduces interception)
     */
    calculateInterception(targetSide, weaponType, attackerPlayerId = null, war = null) {
var totalInterceptionChance = 0;
var defenderAimTotal = 0;
var defenderLuckTotal = 0;

        targetSide.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;
var player = this.getPlayerByNationId(nationId);
            if (player) {
                defenderAimTotal += player.getSkillValue('aim') || 0;
                defenderLuckTotal += player.getSkillValue('luck') || 0;
            }

            // Check wonders that block missiles/nukes
            if (nation.wonderEffects?.ironCurtainInterception) {
                totalInterceptionChance += nation.wonderEffects.ironCurtainInterception;
            }

            // Check projects that block missiles/nukes
            if (nation.projects) {
                if (weaponType === 'missile' && nation.projects.ironCurtain) {
                    totalInterceptionChance += nation.projectEffects?.missileInterception || 0;
                }
                if (weaponType === 'nuke' && nation.projects.nuclearShield) {
                    totalInterceptionChance += nation.projectEffects?.nukeInterception || 0;
                }
            }

            // Check improvements that provide missile/nuke defense
            if (nation.improvements?.antiMissileBattery) {
                totalInterceptionChance += nation.improvementEffects?.antiMissileBatteryRate || 0.05;
            }
            if (nation.improvements?.sdioSystem && weaponType === 'nuke') {
                totalInterceptionChance += nation.improvementEffects?.sdioRate || 0.03;
            }
        });

        // Defender aim/luck boost interception chance (+1% per aim, +0.5% per luck across all defenders)
        totalInterceptionChance += defenderAimTotal * 0.01;
        totalInterceptionChance += defenderLuckTotal * 0.005;

        // Attacker aim/luck reduces interception chance (-0.5% per aim, -0.25% per luck)
        if (attackerPlayerId) {
var attackerPlayer = this.getPlayerByNationId(attackerPlayerId);
            if (attackerPlayer) {
var attackerAim = attackerPlayer.getSkillValue('aim') || 0;
var attackerLuck = attackerPlayer.getSkillValue('luck') || 0;
                totalInterceptionChance -= attackerAim * 0.005;
                totalInterceptionChance -= attackerLuck * 0.0025;
            }
        }

        // Loss of Faith: interception bonus against the attacking side
        if (war && attackerPlayerId) {
var attackerSide = this.getAttackerSide(war, attackerPlayerId);
var lof = war && attackerSide ? war.lossOfFaith[attackerSide] : null;
            if (lof && lof.interceptionBonus > 0) {
                totalInterceptionChance += lof.interceptionBonus;
            }
        }

        totalInterceptionChance = Math.max(0, Math.min(0.95, totalInterceptionChance));

        if (weaponType === 'nuke') {
            totalInterceptionChance *= 0.7;
        }

        return Math.random() < totalInterceptionChance;
    }

    /**
     * Calculate population casualties from unit destruction
     */
    calculatePopulationCasualties(unitsDestroyed, casusBelliId) {
        return this.warTermsSystem.calculatePopulationCasualties(unitsDestroyed, casusBelliId);
    }

    /**
     * Calculate cash reparations based on damage dealt
     */
    calculateCashReparations(damageDealt, casusBelliId, warTypeId) {
        return this.warTermsSystem.calculateCashReparations(damageDealt, casusBelliId, warTypeId);
    }

    /**
     * Calculate tech loot from enemy technology
     */
    calculateTechLoot(enemyTech, casusBelliId, warTypeId) {
        return this.warTermsSystem.calculateTechLoot(enemyTech, casusBelliId, warTypeId);
    }

    /**
     * Calculate land annexation based on casus belli and war type
     */
    calculateLandAnnexation(enemyLand, casusBelliId, warTypeId) {
        return this.warTermsSystem.calculateLandAnnexation(enemyLand, casusBelliId, warTypeId);
    }

    /**
     * Create a peace term offer
     */
    createPeaceTermOffer(offeringNationId, targetNationId, termTypeId, termValue, casusBelliId, warTypeId) {
        return this.warTermsSystem.createPeaceTermOffer(
            offeringNationId, targetNationId, termTypeId, termValue, casusBelliId, warTypeId
        );
    }

    /**
     * Apply accepted peace terms to nations
     */
    applyPeaceTermsViaTermsSystem(war, terms, economySystem = null) {
        return this.warTermsSystem.applyPeaceTerms(war, terms, economySystem || window.EconomySystem);
    }

    /**
     * Calculate total war round loot
     */
    calculateWarRoundLoot(warRound, casusBelliId, warTypeId, attackerTech = 0, defenderTech = 0, attackerSkills = {}, defenderSkills = {}, randomInt = 50) {
        return this.warTermsSystem.calculateWarRoundLoot(warRound, casusBelliId, warTypeId, attackerTech, defenderTech, attackerSkills, defenderSkills, randomInt);
    }

    /**
     * Handle event callbacks
     */
    handleWarDeclaration(data) {
        try {
            return this.declareWar(data);
        } catch (error) {
            console.error('War declaration failed:', error.message);
            this.safeEmit('war_declaration_failed', { error: error.message, data });
        }
    }

    handleJoinWar(data) {
        try {
            return this.joinWar(data);
        } catch (error) {
            console.error('Join war failed:', error.message);
            this.safeEmit('join_war_failed', { error: error.message, data });
        }
    }

    handleWarAttack(data) {
        try {
            return this.executeAttack(data);
        } catch (error) {
            console.error('War attack failed:', error.message);
            this.safeEmit('war_attack_failed', { error: error.message, data });
        }
    }

    handleMissileLaunch(data) {
        try {
            return this.launchMissile(data);
        } catch (error) {
            console.error('Missile launch failed:', error.message);
            this.safeEmit('missile_launch_failed', { error: error.message, data });
        }
    }

    handleNukeLaunch(data) {
        try {
            return this.launchNuke(data);
        } catch (error) {
            console.error('Nuke launch failed:', error.message);
            this.safeEmit('nuke_launch_failed', { error: error.message, data });
        }
    }

    handleSpyOperation(data) {
        try {
            return this.launchSpyOperation(data);
        } catch (error) {
            console.error('Spy operation failed:', error.message);
            this.safeEmit('spy_operation_failed', { error: error.message, data });
        }
    }

    handleSueForPeace(data) {
        try {
            return this.sueForPeace(data.warId, data.nationId, data.terms);
        } catch (error) {
            console.error('Sue for peace failed:', error.message);
            this.safeEmit('sue_for_peace_failed', { error: error.message, data });
        }
    }

    handleOfferPeaceTerms(data) {
        try {
            return this.offerPeaceTerms(data.warId, data.nationId, data.terms);
        } catch (error) {
            console.error('Offer peace terms failed:', error.message);
            this.safeEmit('offer_peace_terms_failed', { error: error.message, data });
        }
    }

    handleAcceptPeaceTerms(data) {
        try {
            return this.acceptPeaceTerms(data.warId, data.nationId);
        } catch (error) {
            console.error('Accept peace terms failed:', error.message);
            this.safeEmit('accept_peace_terms_failed', { error: error.message, data });
        }
    }

    handleRejectPeaceTerms(data) {
        try {
            return this.rejectPeaceTerms(data.warId, data.nationId);
        } catch (error) {
            console.error('Reject peace terms failed:', error.message);
            this.safeEmit('reject_peace_terms_failed', { error: error.message, data });
        }
    }

    /**
     * Process treaty obligations when war is declared
     */
    processTreatyObligations(war, attackerNation, defenderNation) {
        // Check attacker's alliance treaties (offensive war for attacker)
        if (attackerNation.allianceId) {
            this.checkAllianceTreaties(war, attackerNation.allianceId, 'attacker', 'offensive');
        }

        // Check defender's alliance treaties (defensive war for defender)
        if (defenderNation.allianceId) {
            this.checkAllianceTreaties(war, defenderNation.allianceId, 'defender', 'defensive');
        }
    }

    /**
     * Check alliance treaties and set up obligations
     */
    checkAllianceTreaties(war, allianceId, warSide, warType) {
var alliance = this.getAllianceById(allianceId);
        if (!alliance || !alliance.treaties) return;

        alliance.treaties.forEach(treaty => {
var treatyType = treaty.type;
var partnerAllianceId = treaty.partnerId;

            // Determine if this treaty creates war obligations
var isObligated = false;
var requiredParticipationPercent = 0;

            switch (treatyType) {
                case 'protectorate':
                    isObligated = true;
                    requiredParticipationPercent = 20; // 20% of alliance must participate
                    break;

                case 'extension':
                    isObligated = true;
                    requiredParticipationPercent = 20;
                    break;

                case 'mutual_defense':
                    if (warType === 'defensive') {
                        isObligated = true;
                        requiredParticipationPercent = 20;
                    }
                    break;

                case 'mutual_aggression':
                    if (warType === 'offensive') {
                        isObligated = true;
                        requiredParticipationPercent = 20;
                    }
                    break;

                case 'optional_defense':
                    if (warType === 'defensive') {
                        isObligated = true;
                        requiredParticipationPercent = 10; // Only 10% required for optional
                    }
                    break;

                case 'optional_aggression':
                    if (warType === 'offensive') {
                        isObligated = true;
                        requiredParticipationPercent = 10;
                    }
                    break;

                // intelligence_sharing and peace_treaty provide no war bonuses
                case 'intelligence_sharing':
                case 'peace_treaty':
                default:
                    isObligated = false;
                    break;
            }

            if (isObligated) {
var partnerAlliance = this.getAllianceById(partnerAllianceId);
                if (partnerAlliance) {
                    war.treatyObligations.set(partnerAllianceId, {
                        type: treatyType,
                        warType: warType,
                        side: warSide,
                        requiredParticipationPercent: requiredParticipationPercent,
                        currentParticipationPercent: 0,
                        fulfilled: false,
                        allianceMemberCount: partnerAlliance.members.length,
                        participatingMembers: 0
                    });

                    // Notify the obligated alliance
                    this.safeEmit('treaty_obligation_created', {
                        warId: war.id,
                        obligatedAllianceId: partnerAllianceId,
                        treatyType: treatyType,
                        warType: warType,
                        requiredParticipation: requiredParticipationPercent
                    });
                }
            }
        });
    }

    /**
     * Calculate treaty damage bonuses
     */
    calculateTreatyDamageBonus(attackerNation, war, warSide) {
var bonusMultiplier = 1.0;

        if (!attackerNation.allianceId) return bonusMultiplier;
var alliance = this.getAllianceById(attackerNation.allianceId);
        if (!alliance || !alliance.treaties) return bonusMultiplier;

        // Determine war type for the attacker
var isAttackerSide = warSide === 'attacker';
var isOriginalAttacker = war.originalAttacker === attackerNation.id;

        // War type from attacker's perspective
var attackerWarType;
        if (isAttackerSide) {
            attackerWarType = isOriginalAttacker ? 'offensive' : 'offensive'; // Joining attacker side = offensive
        } else {
            attackerWarType = 'defensive'; // Defending = defensive
        }

        alliance.treaties.forEach(treaty => {
var treatyType = treaty.type;
var treatyBonus = 0;

            switch (treatyType) {
                case 'protectorate':
                    treatyBonus = 0.15; // 15% damage bonus
                    break;

                case 'extension':
                    treatyBonus = 0.12; // 12% damage bonus
                    break;

                case 'mutual_defense':
                case 'mutual_aggression':
                    treatyBonus = 0.10; // 10% damage bonus
                    break;

                case 'optional_defense':
                    if (attackerWarType === 'defensive') {
                        treatyBonus = 0.08; // 8% bonus for defensive wars only
                    }
                    break;

                case 'optional_aggression':
                    if (attackerWarType === 'offensive') {
                        treatyBonus = 0.08; // 8% bonus for offensive wars only
                    }
                    break;

                // No bonuses for intelligence or peace treaties
                case 'intelligence_sharing':
                case 'peace_treaty':
                default:
                    treatyBonus = 0;
                    break;
            }

            // Check if treaty partner alliance is also participating in the war
var partnerAllianceId = treaty.partnerId;
var partnerAlliance = this.getAllianceById(partnerAllianceId);

            if (partnerAlliance && treatyBonus > 0) {
                // Check if any partner alliance members are fighting on the same side
var partnerMembersInWar = war.sides[warSide].nations.filter(nationId => {
var nation = this.getNationById(nationId);
                    return nation && nation.allianceId === partnerAllianceId;
                });

                if (partnerMembersInWar.length > 0) {
                    bonusMultiplier += treatyBonus;
                    console.log(`Treaty bonus applied: ${treatyType} +${Math.round(treatyBonus * 100)}%`);
                }
            }
        });

        return Math.min(bonusMultiplier, 2.5); // Cap at 150% bonus
    }

    /**
     * Update damage rankings in real-time
     */
    updateDamageRankings(war, attackerNationId, damage, side) {
var warSide = war.sides[side];
var attackerNation = this.getNationById(attackerNationId);

        // Update individual nation damage ranking
var currentDamage = warSide.damageRankings.get(attackerNationId) || 0;
        warSide.damageRankings.set(attackerNationId, currentDamage + damage);

        // Update alliance damage ranking
        if (attackerNation && attackerNation.allianceId) {
var allianceId = attackerNation.allianceId;
var currentAllianceDamage = warSide.allianceRankings.get(allianceId) || 0;
            warSide.allianceRankings.set(allianceId, currentAllianceDamage + damage);

            // Track alliance participation for treaty obligations
            this.updateAllianceParticipation(war, allianceId, attackerNationId);
        }

        // Sort rankings for display
        this.sortDamageRankings(war);
    }

    /**
     * Update alliance participation tracking for treaty obligations
     */
    updateAllianceParticipation(war, allianceId, nationId) {
        war.treatyObligations.forEach((obligation, obligatedAllianceId) => {
            if (obligatedAllianceId === allianceId) {
                // Count unique participating members
                if (!obligation.participatingNations) {
                    obligation.participatingNations = new Set();
                }

                if (!obligation.participatingNations.has(nationId)) {
                    obligation.participatingNations.add(nationId);
                    obligation.participatingMembers = obligation.participatingNations.size;
                    obligation.currentParticipationPercent =
                        (obligation.participatingMembers / obligation.allianceMemberCount) * 100;

                    // Check if obligation is now fulfilled
                    if (obligation.currentParticipationPercent >= obligation.requiredParticipationPercent) {
                        obligation.fulfilled = true;

                        this.safeEmit('treaty_obligation_fulfilled', {
                            warId: war.id,
                            allianceId: allianceId,
                            treatyType: obligation.type,
                            participationPercent: obligation.currentParticipationPercent
                        });
                    }
                }
            }
        });
    }

    /**
     * Sort damage rankings for display
     */
    sortDamageRankings(war) {
        ['attacker', 'defender'].forEach(side => {
var warSide = war.sides[side];

            // Convert Maps to sorted arrays for UI display
            warSide.nationRankingsSorted = Array.from(warSide.damageRankings.entries())
                .sort((a, b) => b[1] - a[1]); // Sort by damage descending

            warSide.allianceRankingsSorted = Array.from(warSide.allianceRankings.entries())
                .sort((a, b) => b[1] - a[1]); // Sort by damage descending
        });
    }

    /**
     * Get alliance by ID
     */
    getAllianceById(allianceId) {
        // This would integrate with your alliance management system
        // For now, return null - implement based on your alliance storage
        if (window.AllianceSystem) {
            return window.AllianceSystem.getAlliance(allianceId);
        }
        return null;
    }

    /**
     * Check if nation can declare war (not violating peace treaties)
     */
    canDeclareWar(attackerNationId, defenderNationId) {
var attackerNation = this.getNationById(attackerNationId);
var defenderNation = this.getNationById(defenderNationId);

        if (!attackerNation || !defenderNation) return false;

        // Check for peace treaties between alliances
        if (attackerNation.allianceId && defenderNation.allianceId) {
var attackerAlliance = this.getAllianceById(attackerNation.allianceId);
            if (attackerAlliance && attackerAlliance.treaties) {
var peaceTreaty = attackerAlliance.treaties.find(treaty =>
                    treaty.partnerId === defenderNation.allianceId &&
                    treaty.type === 'peace_treaty'
                );

                if (peaceTreaty) {
                    throw new Error('Cannot declare war: Peace treaty exists between alliances');
                }
            }
        }

        return true;
    }

    /**
     * Get war type for a nation (offensive or defensive)
     */
    getWarTypeForNation(war, nationId) {
        if (war.originalAttacker === nationId) {
            return 'offensive'; // Original attacker
        } else if (war.originalDefender === nationId) {
            return 'defensive'; // Original defender
        } else if (war.sides.attacker.nations.includes(nationId)) {
            return 'offensive'; // Joined attacker side
        } else if (war.sides.defender.nations.includes(nationId)) {
            return 'defensive'; // Joined defender side
        }
        return null;
    }

    /**
     * Get treaty obligations status for a war
     */
    getTreatyObligationsStatus(warId) {
var war = this.activeWars.get(warId);
        if (!war) return [];
var obligations = [];
        war.treatyObligations.forEach((obligation, allianceId) => {
var alliance = this.getAllianceById(allianceId);
            obligations.push({
                allianceId: allianceId,
                allianceName: alliance?.name || allianceId,
                treatyType: obligation.type,
                warType: obligation.warType,
                side: obligation.side,
                requiredParticipation: obligation.requiredParticipationPercent,
                currentParticipation: obligation.currentParticipationPercent,
                fulfilled: obligation.fulfilled,
                participatingMembers: obligation.participatingMembers,
                totalMembers: obligation.allianceMemberCount
            });
        });

        return obligations;
    }

    /**
     * Safely emit an event, guarded against undefined EventBus
     */
    safeEmit(eventName, data) {
        if (typeof EventBus !== 'undefined') {
            EventBus.emit(eventName, data);
        }
    }

    /**
     * Get damage rankings for a war
     */
    getDamageRankings(warId) {
var war = this.activeWars.get(warId);
        if (!war) return null;

        return {
            attacker: {
                nations: war.sides.attacker.nationRankingsSorted || [],
                alliances: war.sides.attacker.allianceRankingsSorted || []
            },
            defender: {
                nations: war.sides.defender.nationRankingsSorted || [],
                alliances: war.sides.defender.allianceRankingsSorted || []
            }
        };
    }

    /**
     * Destroy the war system - clean up timers and event listeners
     */
    destroy() {
        // Clear energy regeneration interval
        if (this.energyIntervalId) {
            clearInterval(this.energyIntervalId);
            this.energyIntervalId = null;
        }

        // Clear all round timeouts
        for (const [warId, timeoutId] of this.roundTimeouts.entries()) {
            clearTimeout(timeoutId);
        }
        this.roundTimeouts.clear();

        // Clear all active wars
        this.activeWars.clear();

        // Unbind event listeners
        if (typeof EventBus !== 'undefined') {
            EventBus.off('declare_war', this._onDeclareWar);
            EventBus.off('join_war', this._onJoinWar);
            EventBus.off('attack_in_war', this._onWarAttack);
            EventBus.off('launch_missile_in_war', this._onMissileLaunch);
            EventBus.off('launch_nuke_in_war', this._onNukeLaunch);
            EventBus.off('launch_spy_operation', this._onSpyOperation);
            EventBus.off('sue_for_peace', this._onSueForPeace);
            EventBus.off('offer_peace_terms', this._onOfferPeaceTerms);
            EventBus.off('accept_peace_terms', this._onAcceptPeaceTerms);
            EventBus.off('reject_peace_terms', this._onRejectPeaceTerms);
            EventBus.off('round_timer', this._onRoundTimer);
        }

        console.log('War System destroyed');
    }
}

// Export the system
window.WarSystem = WarSystem;



=======
/**
 * War System - Combat and Battle Mechanics
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 * MilitaryUnit entity is the truth source for units.
 * PopulationSystem is the truth source for population.
 */

// ── Dependency: WarTermsSystem (casus belli, peace mechanics, loot/destruction formulas) ──
var _warTermsSys = null;
if (typeof require !== 'undefined') {
    try { _warTermsSys = require('./war-terms-system.js'); } catch(e) {}
}
if (!_warTermsSys && typeof window !== 'undefined') {
    _warTermsSys = window.WarTermsSystem;
}

// ── Counter-Mode pre-roll (mirrors server/world-war.js resolveCounterMode) ──
// Properties:
// - R is always in [0, 1]
// - reducedDamage is in [0, incomingDamage]
// - pool values never go below 0
// - consumed quantity equals floor(pool[type] * R) for each type
// - attackerWeight = 0: returns incomingDamage unchanged (missiles/nukes-only attack)
function resolveCounterMode(w, defenderNationIds, incomingDamage, sentUnits) {
    const attackerWeight = (sentUnits.soldiers || 0) * 0.01
        + (sentUnits.tanks || 0) * 0.1
        + (sentUnits.aircraft || 0) * 0.3
        + (sentUnits.ships || 0) * 0.5;

    if (attackerWeight === 0) return incomingDamage; // weapons-only attack; counter pool does not engage

    let counterWeight = 0;
    for (const nationId of defenderNationIds) {
        const pool = (w.counterUnits && w.counterUnits[nationId]) || {};
        counterWeight += (pool.soldiers || 0) * 0.01
            + (pool.tanks || 0) * 0.1
            + (pool.aircraft || 0) * 0.3
            + (pool.ships || 0) * 0.5;
    }

    if (counterWeight === 0) return incomingDamage; // no counter units; pass through

    const R = Math.min(1.0, counterWeight / attackerWeight);
    const reducedDamage = Math.floor(incomingDamage * (1 - R));

    // Consume counter units proportionally
    for (const nationId of defenderNationIds) {
        const pool = w.counterUnits && w.counterUnits[nationId];
        if (!pool) continue;
        for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
            const consumed = Math.floor((pool[type] || 0) * R);
            pool[type] = Math.max(0, (pool[type] || 0) - consumed);
        }
    }

    return reducedDamage;
}

class WarSystem {
    constructor() {
        this.activeWars = new Map(); // warId -> war data
        this.historicalWars = new Map(); // warId -> completed war data (permanent archive)
        this.warCounter = 1;

        // Timer tracking for cleanup
        this.roundTimeouts = new Map(); // warId -> setTimeout ID

        // Per-nation cumulative war statistics (across all wars, active + historical)
        this.nationWarStats = new Map(); // nationId -> { warsWon, warsLost, warsDraw, totalDamageDealt, totalDamageReceived, totalUnitsKilled, totalUnitsLost, totalInfraDestroyed, totalInfraReceived, totalLootGained, totalLootLost, totalAttacks, totalBattles }

        // Relationship combat tracking (for stats and leaderboards)
        // nationId -> { sameSideFriends: Map<friendId, count>, vsFoes: Map<foeId, count> }
        this.relationshipCombatStats = new Map();

        // War Terms System - truth source for casus belli, peace mechanics, loot/destruction formulas
        this.warTermsSystem = new _warTermsSys();

        // War configuration
        this.MAX_SIDES = 2; // Attacker vs Defender sides
        this.ROUNDS_PER_WAR = 3; // Best of 3
        this.ROUND_DURATION_HOURS = 4;
        this.PREPARATION_MINUTES = 15;

        // Missile/Nuke damage values
        this.MISSILE_BASE_DAMAGE = 500; // Infra damage
        this.NUKE_BASE_DAMAGE = 2000;   // Infra damage
        this.MISSILE_HAPPINESS_PENALTY = 5;
        this.NUKE_HAPPINESS_PENALTY = 15;

        // Deploy Virus configuration
        this.VIRUS_BASE_INFECTION_RATE = 0.10; // 10% base
        this.VIRUS_MAX_INFECTION_RATE = 1.00; // 100% max
        this.VIRUS_SPY_BONUS_PER_SPY = 0.005; // 0.5% per attacking spy
        this.VIRUS_DEFENSE_PENALTY_PER_DEF_SPY = 0.003; // 0.3% per defending spy
        this.VIRUS_MIN_DISEASE_DURATION = 3; // days
        this.VIRUS_MAX_DISEASE_DURATION = 7; // days

        this.initialize();
    }

    /**
     * Initialize the war system
     */
    async initialize() {
        console.log('Initializing War System...');

        // Bind event listeners
        this.bindEvents();

        console.log('War System initialized');
        return true;
    }

    /**
     * Bind system events
     */
    bindEvents() {
        this._onDeclareWar = (data) => this.handleWarDeclaration(data);
        this._onJoinWar = (data) => this.handleJoinWar(data);
        this._onWarAttack = (data) => this.handleWarAttack(data);
        this._onMissileLaunch = (data) => this.handleMissileLaunch(data);
        this._onNukeLaunch = (data) => this.handleNukeLaunch(data);
        this._onSpyOperation = (data) => this.handleSpyOperation(data);
        this._onSueForPeace = (data) => this.handleSueForPeace(data);
        this._onOfferPeaceTerms = (data) => this.handleOfferPeaceTerms(data);
        this._onAcceptPeaceTerms = (data) => this.handleAcceptPeaceTerms(data);
        this._onRejectPeaceTerms = (data) => this.handleRejectPeaceTerms(data);
        this._onRoundTimer = (data) => this.processRoundEnd(data);

        EventBus.on('declare_war', this._onDeclareWar);
        EventBus.on('join_war', this._onJoinWar);
        EventBus.on('attack_in_war', this._onWarAttack);
        EventBus.on('launch_missile_in_war', this._onMissileLaunch);
        EventBus.on('launch_nuke_in_war', this._onNukeLaunch);
        EventBus.on('launch_spy_operation', this._onSpyOperation);
        EventBus.on('sue_for_peace', this._onSueForPeace);
        EventBus.on('offer_peace_terms', this._onOfferPeaceTerms);
        EventBus.on('accept_peace_terms', this._onAcceptPeaceTerms);
        EventBus.on('reject_peace_terms', this._onRejectPeaceTerms);
        EventBus.on('round_timer', this._onRoundTimer);
    }

    /**
     * Declare war between two nations or alliances
     * warType: 'solo_nation', 'nation', 'solo_alliance', 'alliance'
     *   - solo_nation: Nation vs Nation, other nations CANNOT join
     *   - nation: Nation vs Nation, other nations CAN join
     *   - solo_alliance: Alliance vs Alliance, other alliances CANNOT join
     *   - alliance: Alliance vs Alliance, other alliances CAN join
     */
    declareWar(data) {
        const {
            attackerNationId,
            defenderNationId,
            warType = 'nation',
            casusBelliId = 'general_dispute',
            reason = 'Territorial Dispute'
        } = data;

        // Validate war type
var validWarTypes = ['solo_nation', 'nation', 'solo_alliance', 'alliance'];
        if (!validWarTypes.includes(warType)) {
            throw new Error(`Invalid war type: ${warType}. Must be one of: ${validWarTypes.join(', ')}`);
        }

        // Validate casus belli
        if (!this.warTermsSystem.isValidCasusBelli(casusBelliId)) {
            throw new Error(`Invalid casus belli: ${casusBelliId}`);
        }

        // Validate war type restrictions
        if (warType === 'solo_nation' || warType === 'solo_alliance') {
            // Solo wars: only the two participants, no one else can join
            // (enforced in joinWar via war.solo flag)
        }

        // Validation checks
        if (attackerNationId === defenderNationId) {
            throw new Error('Cannot declare war on yourself');
        }
var attackerNation = this.getNationById(attackerNationId);
var defenderNation = this.getNationById(defenderNationId);

        if (!attackerNation || !defenderNation) {
            throw new Error('One or both nations not found');
        }

        // Register starting nations with WarTermsSystem so peace-term lookups resolve by id
        this.warTermsSystem.registerNation(attackerNation);
        this.warTermsSystem.registerNation(defenderNation);

        // Check war type compatibility with alliances
        if (warType === 'solo_nation' && attackerNation.allianceId) {
            throw new Error('Solo nation wars cannot involve alliance members');
        }
        if (warType === 'solo_nation' && defenderNation.allianceId) {
            throw new Error('Solo nation wars cannot target alliance members');
        }

        // Check if attacker has available offensive war slots
        if (!this.hasAvailableOffensiveSlots(attackerNation)) {
            throw new Error('No available offensive war slots. Build Command Centers to increase capacity.');
        }

        // Check if defender has available defensive war slots
        if (!this.hasAvailableDefensiveSlots(defenderNation)) {
            throw new Error('Target nation has no available defensive war slots.');
        }

        // Check if nations are already at war
        if (this.areNationsAtWar(attackerNationId, defenderNationId)) {
            throw new Error('Nations are already at war');
        }

        // Diplomacy system peace pact / alliance peace treaty check
        if (window.DiplomacySystem && typeof window.DiplomacySystem.canDeclareWar === 'function') {
var warCheck = window.DiplomacySystem.canDeclareWar(attackerNationId, defenderNationId);
            if (!warCheck.allowed) {
                throw new Error(`Cannot declare war: ${warCheck.reason}`);
            }
        }

        // Relic: Candle of Peace — defender holding candle cannot be declared on
        if (defenderNation.relics && defenderNation.relics.some(r => r.relicId === 'candle-of-peace')) {
            throw new Error('Cannot declare war: target nation holds the Candle of Peace');
        }

        // Relic: Relic Liberation — defender must hold ≥1 relic, attacker must hold <2
        if (casusBelliId === 'relic_liberation') {
var defenderRelics = defenderNation.relics || [];
            if (defenderRelics.length === 0) {
                throw new Error('Cannot declare Relic Liberation: target nation holds no relics');
            }
var attackerRelics = attackerNation.relics || [];
            if (attackerRelics.length >= 2) {
                throw new Error('Cannot declare Relic Liberation: attacker already holds 2 relics');
            }
        }

        // Sanction check - neither attacker nor defender can be under attack sanctions
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var attackerCheck = window.motionSystem.canPerformAction(attackerNationId, defenderNationId, 'attack');
            if (!attackerCheck.allowed) {
                throw new Error(`Cannot declare war: ${attackerCheck.reason}`);
            }
var defenderCheck = window.motionSystem.canPerformAction(defenderNationId, attackerNationId, 'attack');
            if (!defenderCheck.allowed) {
                throw new Error(`Cannot declare war: target nation is under sanctions: ${defenderCheck.reason}`);
            }
        }

        // Create new war
var warId = `war_${this.warCounter++}`;
var startTime = Date.now() + (this.PREPARATION_MINUTES * 60 * 1000);

        // Track wars fought for award system
        attackerNation.statistics.warsFought = (attackerNation.statistics.warsFought || 0) + 1;
        defenderNation.statistics.warsFought = (defenderNation.statistics.warsFought || 0) + 1;

        // Get MilitaryUnit entities for each nation (truth source for units)
var attackerMilitaryUnits = this.getMilitaryUnitEntities(attackerNation);
var defenderMilitaryUnits = this.getMilitaryUnitEntities(defenderNation);

        // Get war type and casus belli modifiers
var warTypeMod = this.warTermsSystem.getWarTypeModifier(warType);
var cbMod = this.warTermsSystem.getCasusBelli(casusBelliId);
var war = {
            id: warId,
            warType: warType,
            casusBelliId: casusBelliId,
            casusBelli: cbMod ? { ...cbMod } : null,
            warTypeMod: warTypeMod ? { ...warTypeMod } : null,
            solo: warType === 'solo_nation' || warType === 'solo_alliance',
            reason: reason,
            startTime: startTime,
            status: 'preparing', // preparing, active, ended
            currentRound: 0,
            rounds: [],
            originalAttacker: attackerNationId,
            originalDefender: defenderNationId,

            sides: {
                attacker: {
                    nations: [attackerNationId],
                    alliances: new Set(),
                    totalDamage: 0,
                    totalDamageReceived: 0,
                    totalLootGained: 0,
                    totalLootLost: 0,
                    roundsWon: 0,
                    units: this.getNationMilitaryUnitsSummary(attackerNation),
                    militaryUnitEntities: attackerMilitaryUnits, // Map of unitId -> MilitaryUnit
                    damageRankings: new Map(), // nationId -> damage dealt
                    damageReceivedRankings: new Map(), // nationId -> damage received
                    allianceRankings: new Map(), // allianceId -> total alliance damage
                    missilesFired: 0,
                    nukesFired: 0,
                    spyOperations: new Map() // nationId -> operation results
                },
                defender: {
                    nations: [defenderNationId],
                    alliances: new Set(),
                    totalDamage: 0,
                    totalDamageReceived: 0,
                    totalLootGained: 0,
                    totalLootLost: 0,
                    roundsWon: 0,
                    units: this.getNationMilitaryUnitsSummary(defenderNation),
                    militaryUnitEntities: defenderMilitaryUnits, // Map of unitId -> MilitaryUnit
                    damageRankings: new Map(),
                    damageReceivedRankings: new Map(),
                    allianceRankings: new Map(),
                    missilesFired: 0,
                    nukesFired: 0,
                    spyOperations: new Map()
                }
            },

            // Treaty obligations tracking
            treatyObligations: new Map(), // allianceId -> { type, fulfilled, requiredParticipation, currentParticipation }

            // War statistics
            totalAttacks: 0,
            participantStats: new Map(),

            // War Advantages state
            advantages: {
                attacker: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 },
                defender: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 }
            },
            attackStreaks: {},
            sabotageStrikes: { attacker: { missiles: 0, nukes: 0 }, defender: { missiles: 0, nukes: 0 } },
            lossOfFaith: { attacker: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 }, defender: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 } },
            nextRoundAttrition: null,
            nextRoundFortification: false,
            counterUnits: {}
        };

        // Initialize participant stats for starting nations (joinWar handles joiners)
        war.participantStats.set(attackerNationId, {
            attacks: 0,
            damage: 0,
            roundDamage: 0,
            damageReceived: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {},
            unitsKilled: {},
            infraDestroyed: 0,
            infraReceived: 0,
            lootGained: 0,
            roundLootGained: 0,
            lootLost: 0,
            userStatuses: {
                tableTurner: false,
                damageLeader: false,
                scavenger: false
            }
        });
        war.participantStats.set(defenderNationId, {
            attacks: 0,
            damage: 0,
            roundDamage: 0,
            damageReceived: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {},
            unitsKilled: {},
            infraDestroyed: 0,
            infraReceived: 0,
            lootGained: 0,
            roundLootGained: 0,
            lootLost: 0,
            userStatuses: {
                tableTurner: false,
                damageLeader: false,
                scavenger: false
            }
        });

        // Process treaty obligations
        this.processTreatyObligations(war, attackerNation, defenderNation);

        this.activeWars.set(warId, war);

        // Schedule round start
var roundStartTimeout = setTimeout(() => {
            this.startWarRound(warId);
            this.roundTimeouts.delete(warId);
        }, this.PREPARATION_MINUTES * 60 * 1000);
        this.roundTimeouts.set(warId, roundStartTimeout);

        // Emit events
        this.safeEmit('war_declared', {
            warId: warId,
            warType: warType,
            war: war,
            attacker: attackerNation,
            defender: defenderNation
        });

        console.log(`War declared: ${attackerNation.name} vs ${defenderNation.name} (${warType})`);
        return warId;
    }

    /**
     * Get MilitaryUnit entities for a nation (truth source for units)
     */
    getMilitaryUnitEntities(nation) {
var entities = new Map();
var units = nation.militaryUnits || {};
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'spies', 'missiles', 'nukes'];

        unitTypes.forEach(type => {
var count = units[type] || 0;
            if (count > 0) {
                // Create MilitaryUnit entity as the truth source for these units
                // skipNationUpdate: true because Nation.militaryUnits already has these counted
var militaryUnit = new MilitaryUnit(type, count, nation.id, { skipNationUpdate: true });
                entities.set(type, militaryUnit);
            }
        });

        return entities;
    }

    /**
     * Get military unit summary for a nation (numbers only, for backward compat)
     */
    getNationMilitaryUnitsSummary(nation) {
        return {
            soldiers: nation.militaryUnits?.soldiers || 0,
            tanks: nation.militaryUnits?.tanks || 0,
            aircraft: nation.militaryUnits?.aircraft || 0,
            ships: nation.militaryUnits?.ships || 0,
            spies: nation.militaryUnits?.spies || 0,
            missiles: nation.militaryUnits?.missiles || 0,
            nukes: nation.militaryUnits?.nukes || 0
        };
    }

    /**
     * Get total military-eligible population from Population System (truth source for population)
     */
    getMilitaryEligiblePopulation(nationId) {
var nation = this.getNationById(nationId);
        if (!nation || !window.PopulationSystem) return 0;
        return window.PopulationSystem.getMilitaryEligiblePopulation();
    }

    /**
     * Compute effective weight for a single nation's MilitaryUnit entities
     * Mirrors MilitaryUnit.calculateEffectiveStrength exactly:
     * baseStrength × (condition/100) × (1 + experienceBonus) × (morale/100) × (1 + improvementEffectivenessBonus)
     * + (attackBonus + defenseBonus) × quantity × governmentBonus
     * Returns { ground, air, sea } where ground = soldiers+tanks, air = aircraft, sea = ships.
     */
    nationEffectiveWeight(nationId, warSide) {
var nation = this.getNationById(nationId);
        if (!nation) return { ground: 0, air: 0, sea: 0 };
var unitEntities = warSide?.militaryUnitEntities || new Map();
var improvements = nation.improvementEffects || {};
var player = this.getPlayerByNationId(nationId);
var attackBonus = player ? player.getSkillValue('attack') || 0 : 0;
var defenseBonus = player ? player.getSkillValue('defense') || 0 : 0;
var govBonus = nation.governmentType?.militaryBonus || 1;
var morale = nation.nationStats?.militaryMorale || 100;
var ground = 0, air = 0, sea = 0;

        // Soldiers
var su = unitEntities.get('soldiers');
        if (su && su.quantity > 0) {
var str = su.quantity * 0.01;
            str *= (su.condition / 100);
            str *= (1 + Math.min(0.5, su.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.soldierEffectiveness || 0));
            str += (attackBonus + defenseBonus) * su.quantity * govBonus;
            ground += str;
        }

        // Tanks
var tu = unitEntities.get('tanks');
        if (tu && tu.quantity > 0) {
var str = tu.quantity * 0.1;
            str *= (tu.condition / 100);
            str *= (1 + Math.min(0.5, tu.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.tankEffectiveness || 0));
            str += (attackBonus + defenseBonus) * tu.quantity * govBonus;
            ground += str;
        }

        // Aircraft
var au = unitEntities.get('aircraft');
        if (au && au.quantity > 0) {
var str = au.quantity * 0.3;
            str *= (au.condition / 100);
            str *= (1 + Math.min(0.5, au.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.aircraftEffectiveness || 0));
            str += (attackBonus + defenseBonus) * au.quantity * govBonus;
            air += str;
        }

        // Ships
var cu = unitEntities.get('ships');
        if (cu && cu.quantity > 0) {
var str = cu.quantity * 0.5;
            str *= (cu.condition / 100);
            str *= (1 + Math.min(0.5, cu.experience / 1000));
            str *= (morale / 100);
            str *= (1 + (improvements.shipEffectiveness || 0));
            str += (attackBonus + defenseBonus) * cu.quantity * govBonus;
            sea += str;
        }

        return { ground, air, sea };
    }

    /**
     * Sum effective weight across all nations on a war side.
     */
    sideEffectiveWeight(warSide) {
        if (!warSide) return { ground: 0, air: 0, sea: 0 };
var ground = 0, air = 0, sea = 0;
        for (const nationId of warSide.nations) {
var w = this.nationEffectiveWeight(nationId, warSide);
            ground += w.ground;
            air += w.air;
            sea += w.sea;
        }
        return { ground, air, sea };
    }

    /**
     * Compute effective weight for a set of *sent* units (no MilitaryUnit entity condition/experience modifiers).
     * Uses the same base formula as nationEffectiveWeight but reads quantities from the units object.
     * Returns { ground, air, sea }.
     */
    sentUnitEffectiveWeightFromUnits(units, nation, player) {
        if (!nation || !player) return { ground: 0, air: 0, sea: 0 };
        const improvements = nation.improvementEffects || {};
        const attackBonus = player.getSkillValue('attack') || 0;
        const defenseBonus = player.getSkillValue('defense') || 0;
        const govBonus = nation.governmentType?.militaryBonus || 1;
        const morale = (nation.nationStats?.militaryMorale || 100) / 100;

        let ground = 0, air = 0, sea = 0;

        const soldiers = units.soldiers || 0;
        if (soldiers > 0) {
            let str = soldiers * 0.01 * morale * (1 + (improvements.soldierEffectiveness || 0));
            str += (attackBonus + defenseBonus) * soldiers * govBonus;
            ground += str;
        }
        const tanks = units.tanks || 0;
        if (tanks > 0) {
            let str = tanks * 0.1 * morale * (1 + (improvements.tankEffectiveness || 0));
            str += (attackBonus + defenseBonus) * tanks * govBonus;
            ground += str;
        }
        const aircraft = units.aircraft || 0;
        if (aircraft > 0) {
            let str = aircraft * 0.3 * morale * (1 + (improvements.aircraftEffectiveness || 0));
            str += (attackBonus + defenseBonus) * aircraft * govBonus;
            air += str;
        }
        const ships = units.ships || 0;
        if (ships > 0) {
            let str = ships * 0.5 * morale * (1 + (improvements.shipEffectiveness || 0));
            str += (attackBonus + defenseBonus) * ships * govBonus;
            sea += str;
        }
        return { ground, air, sea };
    }

    /**
     * Compute simplified weight of the counter pool for one side across all its nations.
     * No MilitaryUnit entity modifiers — counter pool units are pre-committed and use base weights.
     * domain: 'ground' | 'air' | 'sea'
     */
    counterPoolWeight(war, side, domain) {
        if (!war || !war.sides?.[side]) return 0;
        let total = 0;
        for (const nationId of war.sides[side].nations) {
            const pool = (war.counterUnits && war.counterUnits[nationId]) || {};
            if (domain === 'ground') total += (pool.soldiers || 0) * 0.01 + (pool.tanks || 0) * 0.1;
            else if (domain === 'air') total += (pool.aircraft || 0) * 0.3;
            else if (domain === 'sea') total += (pool.ships || 0) * 0.5;
        }
        return total;
    }

    /**
     * Get total population from Population System (truth source for population)
     */
    getTotalPopulation(nationId) {
var nation = this.getNationById(nationId);
        if (!nation || !window.PopulationSystem) return 0;
        return window.PopulationSystem.getTotalPopulation();
    }

    /**
     * Join an existing war
     */
    joinWar(data) {
        const { warId, nationId, side } = data; // side: 'attacker' or 'defender'
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }

        // Solo wars: no one else can join
        if (war.solo) {
            throw new Error('This is a solo war - no other nations can join');
        }

        if (war.status !== 'preparing' && war.status !== 'active') {
            throw new Error('Cannot join ended war');
        }
var nation = this.getNationById(nationId);
        if (!nation) {
            throw new Error('Nation not found');
        }

        // Check war type compatibility
        if (war.warType === 'solo_nation' && nation.allianceId) {
            throw new Error('Solo nation wars cannot involve alliance members');
        }

        // Enforce max participants per side based on war type modifier
var warTypeMod = this.warTermsSystem.getWarTypeModifier(war.warType);
        if (warTypeMod && warTypeMod.maxParticipantsPerSide) {
var maxPerSide = warTypeMod.maxParticipantsPerSide;
var sideData = war.sides[side];
            if (war.warType === 'solo_alliance' || war.warType === 'alliance') {
                // Limit is on whole alliances; multiple nations from same alliance count as one
var willAddNewAlliance = nation.allianceId && !sideData.alliances.has(nation.allianceId);
var prospectiveAlliances = sideData.alliances.size + (willAddNewAlliance ? 1 : 0);
                if (prospectiveAlliances > maxPerSide) {
                    throw new Error(
                        `This side already has the maximum of ${maxPerSide} alliances. Cannot join.`
                    );
                }
            } else {
                // Limit is on nations
                if (sideData.nations.length >= maxPerSide) {
                    throw new Error(
                        `This side already has the maximum of ${maxPerSide} nations. Cannot join.`
                    );
                }
            }
        }

        // Register joining nation with WarTermsSystem so peace-term lookups resolve by id
        this.warTermsSystem.registerNation(nation);

        // Check if nation has appropriate war slots based on side joining
        if (side === 'attacker') {
            if (!this.hasAvailableOffensiveSlots(nation)) {
                throw new Error('No available offensive war slots');
            }
        } else {
            if (!this.hasAvailableDefensiveSlots(nation)) {
                throw new Error('No available defensive war slots');
            }
        }

        // Check if already in this war
        if (war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId)) {
            throw new Error('Already participating in this war');
        }

        // Add nation to war
        war.sides[side].nations.push(nationId);

        // Initialize Counter Mode pool for the joining nation
        war.counterUnits ||= {};
        if (!war.counterUnits[nationId]) {
            war.counterUnits[nationId] = { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
        }

        // Track wars fought for award system
        nation.statistics.warsFought = (nation.statistics.warsFought || 0) + 1;

        // Track alliance participation
        if (nation.allianceId) {
            war.sides[side].alliances.add(nation.allianceId);
        }

        // Add nation's military unit entities
var nationUnitEntities = this.getMilitaryUnitEntities(nation);
        this.addUnitEntitiesToSide(war.sides[side], nationUnitEntities);

        // Add nation's military units summary
var nationUnits = this.getNationMilitaryUnitsSummary(nation);
        this.addUnitsToSide(war.sides[side], nationUnits);

        // Initialize damage rankings
        war.sides[side].damageRankings.set(nationId, 0);
        if (nation.allianceId) {
            if (!war.sides[side].allianceRankings.has(nation.allianceId)) {
                war.sides[side].allianceRankings.set(nation.allianceId, 0);
            }
        }

        // Initialize participant stats
        war.participantStats.set(nationId, {
            attacks: 0,
            damage: 0,
            roundDamage: 0,
            damageReceived: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {},
            unitsKilled: {},
            infraDestroyed: 0,
            infraReceived: 0,
            lootGained: 0,
            roundLootGained: 0,
            lootLost: 0,
            userStatuses: {
                tableTurner: false,
                damageLeader: false,
                scavenger: false
            }
        });

        this.safeEmit('war_joined', {
            warId: warId,
            nationId: nationId,
            side: side,
            nation: nation
        });

        console.log(`${nation.name} joined war ${warId} on ${side} side`);
        return true;
    }

    /**
     * Assign units to or clear the Counter Mode pool for the calling nation.
     *
     * Counter Mode invariant:
     *   nation.militaryUnits[type] + war.counterUnits[nationId][type]
     *   === pre-assignment value for each eligible type
     *   (holds after assignment, after consumption, and after war end)
     *
     * **Validates: Counter Mode pre-assignment conservation property**
     *
     * @param {object} data
     * @param {string} data.warId
     * @param {string} data.nationId
     * @param {boolean} [data.clear]      - true to return pool to nation (preparing only)
     * @param {object}  [data.units]      - { soldiers, tanks, aircraft, ships } to assign
     */
    setCounter(data) {
        const { warId, nationId } = data;
        const war = this.activeWars.get(warId);
        const nation = this.getNationById(nationId);
        if (!war || !nation) throw new Error('War not found');

        // Check participant and not ended
        const inWar =
            war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId);
        if (!inWar || war.status === 'ended') throw new Error('War not found');

        // Ensure counterUnits exists (back-fill for existing wars)
        war.counterUnits = war.counterUnits || {};

        if (data.clear === true) {
            if (war.status !== 'preparing') {
                throw new Error('Can only clear counter pool during preparation');
            }
            const pool = war.counterUnits[nationId];
            for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
                nation.militaryUnits[type] =
                    (nation.militaryUnits[type] || 0) + (pool ? (pool[type] || 0) : 0);
            }
            war.counterUnits[nationId] = { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
            return;
        }

        // Assignment path
        if (war.status !== 'active' && war.status !== 'preparing') {
            throw new Error('War not found');
        }
        const units = data.units || {};
        for (const forbidden of ['missiles', 'nukes', 'spies']) {
            if (units[forbidden] !== undefined) {
                throw new Error('Only soldiers/tanks/aircraft/ships eligible for Counter Mode');
            }
        }
        const eligibleTypes = ['soldiers', 'tanks', 'aircraft', 'ships'];
        for (const type of eligibleTypes) {
            const qty = units[type] || 0;
            if (!Number.isSafeInteger(qty) || qty < 0) {
                throw new Error(`Invalid quantity for ${type}`);
            }
            if (qty > (nation.militaryUnits[type] || 0)) {
                throw new Error(`Insufficient ${type}`);
            }
        }
        if (eligibleTypes.reduce((s, t) => s + (units[t] || 0), 0) < 1) {
            throw new Error('At least 1 unit must be assigned to Counter Mode');
        }
        war.counterUnits[nationId] = war.counterUnits[nationId] ||
            { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
        for (const type of eligibleTypes) {
            nation.militaryUnits[type] -= units[type] || 0;
            war.counterUnits[nationId][type] += units[type] || 0;
        }
    }

    /**
     * Execute attack in war with full skill integration
     */
    executeAttack(data) {
        const { warId, attackerNationId, targetSide } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
        if (!attackerNation) {
            throw new Error('Attacker nation not found');
        }

        var attackerPlayer = this.getPlayerByNationId(attackerNationId);
        if (!attackerPlayer) {
            throw new Error('Attacker player not found');
        }

        // Property: any payload with sum < 1, negative values, or quantities
        // exceeding stock is rejected with zero state changes.
        if (data.units != null) {
            const units = data.units;
            const types = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];
            let total = 0;
            for (const type of types) {
                const qty = units[type] || 0;
                if (!Number.isSafeInteger(qty) || qty < 0)
                    throw new Error(`Invalid quantity for ${type}`);
                if (qty > (attackerNation.militaryUnits[type] || 0))
                    throw new Error(`Insufficient ${type}`);
                total += qty;
            }
            if (total < 1) throw new Error('At least 1 unit must be sent');
        }

        // Sanction check - attacker cannot attack if sanctioned against target side nations
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var targetNations = war.sides[targetSide].nations || [];
            for (const targetNationId of targetNations) {
var attackCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
                if (!attackCheck.allowed) {
                    throw new Error(`Cannot attack: ${attackCheck.reason}`);
                }
            }
        }

        // Calculate base attack damage (uses sent units when provided by the
        // in-war unit-selection payload; falls back to full nation units)
var baseDamage = this.calculateBaseDamage(attackerNation, attackerPlayer, war, data.units);
var finalDamage = baseDamage;

        // Check for critical hit
var isCritical = this.rollCriticalHit(attackerPlayer, attackerNationId, war);
        if (isCritical) {
var critDamage = this.calculateCriticalDamage(baseDamage, attackerPlayer, attackerNationId, war);
            finalDamage += critDamage;
        }

        // Apply all bonuses (including treaties)
var attackerSide = this.getAttackerSide(war, attackerNationId);
        finalDamage = this.applyAttackBonuses(finalDamage, attackerNation, attackerPlayer, war, attackerSide);

        // --- War Advantages: streak tracking and grant/removal ---
        // Property: for any attack where sentUnits.soldiers === 0 AND sentUnits.tanks === 0,
        // war.attackStreaks[nationId].ground is identical before and after the attack.
        // Reworked: acting weight comes from SENT units (sentUnitEffectiveWeightFromUnits),
        // opposing weight comes from the opposing side's COUNTER POOL (counterPoolWeight).
        // Each domain is gated on the corresponding unit type being sent; if none are sent,
        // that domain's streak is left unchanged.
        const sentUnits = data.units || {};
        const actingSideData = war.sides[attackerSide];
        const opposingSideKey = attackerSide === 'attacker' ? 'defender' : 'attacker';
        const oppAdv = war.advantages[opposingSideKey];

        if (!war.attackStreaks[attackerNationId]) {
            war.attackStreaks[attackerNationId] = { ground: 0, air: 0, sea: 0 };
        }
        const streak = war.attackStreaks[attackerNationId];

        const sentWeight = this.sentUnitEffectiveWeightFromUnits(sentUnits, attackerNation, attackerPlayer);

        // GROUND — only if soldiers or tanks sent
        if ((sentUnits.soldiers || 0) + (sentUnits.tanks || 0) > 0) {
            const actingW = sentWeight.ground;
            const opposingW = this.counterPoolWeight(war, opposingSideKey, 'ground');
            if (actingW > opposingW * 1.25) {
                streak.ground++;
                if (streak.ground === 3) {
                    war.advantages[attackerSide].ground = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
                }
            } else {
                streak.ground = 0;
            }
            if (oppAdv.ground && actingW >= opposingW * 0.66) {
                oppAdv.ground = null;
            }
        } // else: no ground units — streak.ground unchanged

        // AIR — only if aircraft sent
        if ((sentUnits.aircraft || 0) > 0) {
            const actingW = sentWeight.air;
            const opposingW = this.counterPoolWeight(war, opposingSideKey, 'air');
            if (actingW > opposingW * 1.25) {
                streak.air++;
                if (streak.air === 3) {
                    war.advantages[attackerSide].air = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
                }
            } else {
                streak.air = 0;
            }
            if (oppAdv.air && actingW >= opposingW * 0.66) {
                oppAdv.air = null;
            }
        }

        // SEA + BLOCKADE — only if ships sent
        if ((sentUnits.ships || 0) > 0) {
            const actingW = sentWeight.sea;
            const opposingW = this.counterPoolWeight(war, opposingSideKey, 'sea');
            if (actingW > opposingW * 1.25) {
                streak.sea++;
                if (streak.sea === 3) {
                    war.advantages[attackerSide].sea = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
                }
            } else {
                streak.sea = 0;
            }
            // Naval Blockade: 1 attack, >1.33x ship weight
            if (actingW > opposingW * 1.33 && !war.advantages[attackerSide].blockade) {
                war.advantages[attackerSide].blockade = { grantedBy: attackerNationId, blockaderSide: attackerSide, blockadeWeight: actingW };
            }
            if (oppAdv.blockade && actingW >= (oppAdv.blockadeWeight || 0) * 0.5) {
                oppAdv.blockade = null;
            }
            if (oppAdv.sea && actingW >= opposingW * 0.66) {
                oppAdv.sea = null;
            }
        }


        // Process parry tennis for all defending nations
var defendingSide = war.sides[targetSide];
var totalDefenseDamage = 0;

        // 5.3 — Counter-mode pre-roll: reduce conventional damage before defense rolls.
        // Use the defender side's nations as the counter pool source.
        // Missiles/nukes in data.units do NOT contribute to attackerWeight.
        const counterSentUnits = data.units || {};
        const counterDefenderNationIds = (war.sides[targetSide] && war.sides[targetSide].nations) || [];
        finalDamage = resolveCounterMode(war, counterDefenderNationIds, finalDamage, counterSentUnits);

        // For each defender, run parry tennis exchange (max 3 back-and-forth)
        defendingSide.nations.forEach(defenderNationId => {
            var tennisResult = this.executeParryTennis(attackerNationId, defenderNationId, finalDamage, war);
            totalDefenseDamage += tennisResult.damageToAttacker;
            finalDamage = tennisResult.damageToDefender;
        });

        // Apply damage to war round
var currentRound = war.rounds[war.currentRound - 1];
        if (!currentRound) {
            throw new Error('No active war round found');
        }

        currentRound.damage[attackerSide] += finalDamage;
        currentRound.damage[targetSide] += totalDefenseDamage;

        // Track per-round damage for Damage Leader evaluation
var attStatsRound = war.participantStats.get(attackerNationId);
        if (attStatsRound) {
            attStatsRound.roundDamage += finalDamage;
        }

        // Award XP for war damage dealt
        try {
            if (window.XPGoalsSystem) {
                window.XPGoalsSystem.awardWarDamage(finalDamage, { warId: war.id, attackerNationId });
            }
        } catch(e) {}

        // Track damage received for defending nations (distribute counter damage among defenders)
var defenderCount = defendingSide.nations.length;
var damagePerDefender = defenderCount > 0 ? Math.floor(totalDefenseDamage / defenderCount) : 0;
var remainingDamage = totalDefenseDamage;

        defendingSide.nations.forEach((defenderNationId, index) => {
var stats = war.participantStats.get(defenderNationId);
            // Last defender gets any remainder from integer division
var defenderDamage = index === defenderCount - 1 ? remainingDamage : damagePerDefender;
            remainingDamage -= defenderDamage;
            if (stats) {
                stats.damageReceived += defenderDamage;
            }
            // Award XP for defender counter-damage
            try {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarDamage(defenderDamage, { warId: war.id, defenderNationId });
                }
            } catch(e) {}
            // Update damage received rankings
            war.sides[targetSide].damageReceivedRankings.set(
                defenderNationId,
                (war.sides[targetSide].damageReceivedRankings.get(defenderNationId) || 0) + defenderDamage
            );
        });

        // Update damage rankings in real-time
        this.updateDamageRankings(war, attackerNationId, finalDamage, attackerSide);
        if (totalDefenseDamage > 0) {
            // Distribute defense damage among defenders for ranking
var defensePerDefender = Math.floor(totalDefenseDamage / defendingSide.nations.length);
            defendingSide.nations.forEach(defenderNationId => {
                this.updateDamageRankings(war, defenderNationId, defensePerDefender, targetSide);
            });
        }

        // Track damage received for attacker (from counter-damage)
var attackerStats = war.participantStats.get(attackerNationId);
        if (attackerStats) {
            attackerStats.damageReceived += totalDefenseDamage;
        }

        // Calculate loot and destruction from this attack using WarTermsSystem
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';

        // Get attacker tech and skills
        attackerNation = this.getNationById(attackerNationId);
var attackerTech = attackerNation?.tech || 0;
var attackerSkills = attackerPlayer ? {
            aim: attackerPlayer.getSkillValue('aim') || 0,
            luck: attackerPlayer.getSkillValue('luck') || 0,
            critical: attackerPlayer.getSkillValue('critical') || 0,
            criticalLevel: attackerPlayer.skills.critical ? attackerPlayer.skills.critical.level + attackerPlayer.skills.critical.legendaryBonusPts : 0,
            attack: attackerPlayer.getSkillValue('attack') || 0,
            defense: attackerPlayer.getSkillValue('defense') || 0,
            parry: attackerPlayer.getSkillValue('parry') || 0,
            parryLevel: attackerPlayer.skills.parry ? attackerPlayer.skills.parry.level + attackerPlayer.skills.parry.legendaryBonusPts : 0
        } : {};

        // Get defender tech and skills (primary defender on target side)
var defenderNationId = defendingSide.nations[0];
var defenderPlayer = defenderNationId ? this.getPlayerByNationId(defenderNationId) : null;
var defenderNation = defenderNationId ? this.getNationById(defenderNationId) : null;
var defenderTech = defenderNation?.tech || 0;
var defenderSkills = defenderPlayer ? {
            aim: defenderPlayer.getSkillValue('aim') || 0,
            luck: defenderPlayer.getSkillValue('luck') || 0,
            critical: defenderPlayer.getSkillValue('critical') || 0,
            criticalLevel: defenderPlayer.skills.critical ? defenderPlayer.skills.critical.level + defenderPlayer.skills.critical.legendaryBonusPts : 0,
            attack: defenderPlayer.getSkillValue('attack') || 0,
            defense: defenderPlayer.getSkillValue('defense') || 0,
            parry: defenderPlayer.getSkillValue('parry') || 0,
            parryLevel: defenderPlayer.skills.parry ? defenderPlayer.skills.parry.level + defenderPlayer.skills.parry.legendaryBonusPts : 0
        } : {};

        // Random integer for loot variance (0-100)
var randomInt = Math.floor(Math.random() * 101);

        // Estimate unit mix from total damage
var estimatedUnitMix = this.warTermsSystem.estimateUnitMixFromDamage(finalDamage + totalDefenseDamage);

        // Calculate loot for attacker (damage they dealt) using new damage-based formula
var attackerLoot = this.warTermsSystem.calculateAttackLoot(
            finalDamage,
            estimatedUnitMix,
            attackerTech,
            attackerSkills,
            cbId,
            wtId,
            randomInt
        );

        // Calculate units destroyed/lost for both sides
var unitLoss = this.warTermsSystem.calculateUnitsDestroyed(
            finalDamage,
            totalDefenseDamage,
            attackerSkills,
            defenderSkills,
            attackerTech,
            defenderTech,
            cbId,
            wtId
        );

        // Calculate infra destruction from damage dealt (no unit-based infra)
var destruction = this.warTermsSystem.calculateInfraDestruction(
            finalDamage + totalDefenseDamage,
            cbId,
            wtId
        );

        // Track loot gained by attacker and lost by defender
        if (attackerLoot.cash > 0) {
            war.sides[attackerSide].totalLootGained = (war.sides[attackerSide].totalLootGained || 0) + attackerLoot.cash;
            war.sides[targetSide].totalLootLost = (war.sides[targetSide].totalLootLost || 0) + attackerLoot.cash;
var attackerStats = war.participantStats.get(attackerNationId);
            if (attackerStats) {
                attackerStats.lootGained = (attackerStats.lootGained || 0) + attackerLoot.cash;
                attackerStats.roundLootGained = (attackerStats.roundLootGained || 0) + attackerLoot.cash;
            }

            defendingSide.nations.forEach(defenderNationId => {
var defenderStats = war.participantStats.get(defenderNationId);
                if (defenderStats) {
                    defenderStats.lootLost = (defenderStats.lootLost || 0) + Math.floor(attackerLoot.cash / defendingSide.nations.length);
                }
            });
        }

        // Track infra destruction
        defendingSide.nations.forEach(defenderNationId => {
var defenderStats = war.participantStats.get(defenderNationId);
            if (defenderStats) {
                defenderStats.infraReceived = (defenderStats.infraReceived || 0) + Math.floor(destruction.totalInfra / defendingSide.nations.length);
            }
        });

        if (attackerStats) {
            attackerStats.infraDestroyed = (attackerStats.infraDestroyed || 0) + Math.floor(destruction.totalInfra / 2);
        }

        // Update statistics
        this.updateWarStatistics(war, attackerNationId, {
            damage: finalDamage,
            damageReceived: totalDefenseDamage,
            infraDestroyed: Math.floor(destruction.totalInfra / 2),
            isCritical: isCritical
        });

        // Emit attack event
        this.safeEmit('war_attack_executed', {
            warId: warId,
            attacker: attackerNation,
            damage: finalDamage,
            isCritical: isCritical,
            defenseDamage: totalDefenseDamage
        });

        // Track relationship combat stats for leaderboards
var attackerSideForTracking = this.getAttackerSide(war, attackerNationId);
        if (attackerSideForTracking) {
            this.trackRelationshipCombat(attackerNationId, war, attackerSideForTracking);
        }

        return {
            damage: finalDamage,
            isCritical: isCritical,
            defenseDamage: totalDefenseDamage
        };
    }

    /**
     * Launch missile in war
     */
    launchMissile(data) {
        const { warId, attackerNationId, targetSide } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
        if (!attackerNation) {
            throw new Error('Attacker nation not found');
        }

        // Sanction check - attacker cannot launch missiles if sanctioned against target side
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var targetNations = war.sides[targetSide].nations || [];
            for (const targetNationId of targetNations) {
var attackCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
                if (!attackCheck.allowed) {
                    throw new Error(`Cannot launch missile: ${attackCheck.reason}`);
                }
            }
        }

        // Check if attacker is in this war
var attackerSide = this.getAttackerSide(war, attackerNationId);
        if (!attackerSide) {
            throw new Error('Nation not participating in this war');
        }

        // Check if nation has missiles
        if (!attackerNation.militaryUnits?.missiles || attackerNation.militaryUnits.missiles === 0) {
            throw new Error('No missiles available');
        }

        // Check if nation has missiles
        if (!attackerNation.militaryUnits?.missiles || attackerNation.militaryUnits.missiles === 0) {
            throw new Error('No missiles available');
        }

        // Consume resources
        attackerNation.militaryUnits.missiles--;
        // Update MilitaryUnit entity truth source
var missileUnit = war.sides[attackerSide].militaryUnitEntities?.get('missiles');
        if (missileUnit && missileUnit.quantity > 0) {
            missileUnit.quantity--;
        }

        // Calculate if missile is intercepted
var isIntercepted = this.calculateInterception(war.sides[targetSide], 'missile', attackerNationId, war);

        if (isIntercepted) {
            // Missile blocked - attacker gets happiness penalty, defenders get boost
            this.applyMissileInterceptionEffects(war, attackerNationId, targetSide);
            attackerNation.statistics.missileLaunches = (attackerNation.statistics.missileLaunches || 0) + 1;

            // --- Loss of Faith: attacking side missed ---
var lofAtt = war.lossOfFaith[attackerSide];
            lofAtt.consecutiveMisses++;
            lofAtt.consecutiveHits = 0;
            if (lofAtt.consecutiveMisses >= 2) {
                lofAtt.interceptionBonus = Math.min(0.50, 0.10 + (lofAtt.consecutiveMisses - 2) * 0.05);
            }

            // --- Missile Impact: reset stack on block ---
            war.advantages[attackerSide].missileStack = 0;

            // --- Intuition Ready: NOT consumed on interception ---

            this.safeEmit('missile_intercepted', {
                warId: warId,
                attacker: attackerNation,
                interceptedBy: targetSide
            });

            return { intercepted: true, damage: 0 };
        } else {
            // Missile hits - calculate damage
var damage = this.calculateMissileDamage(attackerNation, attackerPlayer, attackerNationId, war);

            // Track missile hit for award system
            attackerNation.statistics.missileHits = (attackerNation.statistics.missileHits || 0) + 1;
            attackerNation.statistics.missileLaunches = (attackerNation.statistics.missileLaunches || 0) + 1;

            // --- Missile Impact: increment stack on hit ---
            war.advantages[attackerSide].missileStack = Math.min(5, war.advantages[attackerSide].missileStack + 1);

            // --- Loss of Faith: attacking side hit successfully ---
var lofAtt2 = war.lossOfFaith[attackerSide];
            lofAtt2.consecutiveHits++;
            lofAtt2.consecutiveMisses = 0;
            if (lofAtt2.consecutiveHits >= 3) {
                lofAtt2.interceptionBonus = 0;
                lofAtt2.consecutiveMisses = 0;
                lofAtt2.consecutiveHits = 0;
            }

            // --- Economic Sabotage: count strike if target is blockaded ---
            if (war.advantages[targetSide].blockade) {
var ss = war.sabotageStrikes[attackerSide];
                ss.missiles++;
                // Check for completed sets (4 missiles, or 1 nuke + 2 missiles, or 2 nukes)
var sabotageApplied = false;
                if (ss.nukes >= 2) {
                    ss.nukes -= 2;
                    sabotageApplied = true;
                } else if (ss.missiles >= 4) {
                    ss.missiles -= 4;
                    sabotageApplied = true;
                } else if (ss.nukes >= 1 && ss.missiles >= 2) {
                    ss.nukes -= 1;
                    ss.missiles -= 2;
                    sabotageApplied = true;
                }
                if (sabotageApplied) {
                    this.applyEconomicSabotage(war, targetSide);
                }
            }

            // Apply damage to all nations on target side
            this.applyMissileHitEffects(war, targetSide, damage, attackerNationId);

            // Award XP for missile damage
            try {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarDamage(damage, { warId: warId, attackerNationId, weapon: 'missile' });
                }
            } catch(e) {}

            // Update war statistics
            war.sides[attackerSide].missilesFired++;

            this.safeEmit('missile_hit', {
                warId: warId,
                attacker: attackerNation,
                targetSide: targetSide,
                damage: damage
            });

            return { intercepted: false, damage: damage };
        }
    }

    /**
     * Launch nuke in war
     */
    launchNuke(data) {
        const { warId, attackerNationId, targetSide } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
        if (!attackerNation) {
            throw new Error('Attacker nation not found');
        }

        // Sanction check - attacker cannot launch nukes if sanctioned against target side
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var targetNations = war.sides[targetSide].nations || [];
            for (const targetNationId of targetNations) {
var attackCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
                if (!attackCheck.allowed) {
                    throw new Error(`Cannot launch nuke: ${attackCheck.reason}`);
                }
            }
        }

        // Check if attacker is in this war
var attackerSide = this.getAttackerSide(war, attackerNationId);
        if (!attackerSide) {
            throw new Error('Nation not participating in this war');
        }

        // Check if nation has nukes
        if (!attackerNation.militaryUnits?.nukes || attackerNation.militaryUnits.nukes === 0) {
            throw new Error('No nukes available');
        }

        // Consume resources
        attackerNation.militaryUnits.nukes--;
        // Update MilitaryUnit entity truth source
var nukeUnit = war.sides[attackerSide].militaryUnitEntities?.get('nukes');
        if (nukeUnit && nukeUnit.quantity > 0) {
            nukeUnit.quantity--;
        }

        // Calculate if nuke is intercepted
var isIntercepted = this.calculateInterception(war.sides[targetSide], 'nuke', attackerNationId, war);

        if (isIntercepted) {
            // Nuke blocked - attacker gets happiness penalty, defenders get boost
            this.applyNukeInterceptionEffects(war, attackerNationId, targetSide);
            attackerNation.statistics.nukeLaunches = (attackerNation.statistics.nukeLaunches || 0) + 1;

            // --- Loss of Faith: attacking side missed ---
var lofAtt = war.lossOfFaith[attackerSide];
            lofAtt.consecutiveMisses++;
            lofAtt.consecutiveHits = 0;
            if (lofAtt.consecutiveMisses >= 2) {
                lofAtt.interceptionBonus = Math.min(0.50, 0.10 + (lofAtt.consecutiveMisses - 2) * 0.05);
            }

            // --- Nuke Impact: reset stack on block ---
            war.advantages[attackerSide].nukeStack = 0;

            // --- Intuition Ready: NOT consumed on interception ---

            this.safeEmit('nuke_intercepted', {
                warId: warId,
                attacker: attackerNation,
                interceptedBy: targetSide
            });

            return { intercepted: true, damage: 0 };
        } else {
            // Nuke hits - massive damage
var damage = this.calculateNukeDamage(attackerNation, attackerPlayer, attackerNationId, war);

            // Track nuke hit for award system
            attackerNation.statistics.nukeHits = (attackerNation.statistics.nukeHits || 0) + 1;
            attackerNation.statistics.nukeLaunches = (attackerNation.statistics.nukeLaunches || 0) + 1;

            // --- Nuke Impact: increment stack on hit ---
            war.advantages[attackerSide].nukeStack = Math.min(5, war.advantages[attackerSide].nukeStack + 1);

            // --- Loss of Faith: attacking side hit successfully ---
var lofAtt2 = war.lossOfFaith[attackerSide];
            lofAtt2.consecutiveHits++;
            lofAtt2.consecutiveMisses = 0;
            if (lofAtt2.consecutiveHits >= 3) {
                lofAtt2.interceptionBonus = 0;
                lofAtt2.consecutiveMisses = 0;
                lofAtt2.consecutiveHits = 0;
            }

            // --- Economic Sabotage: count strike if target is blockaded ---
            if (war.advantages[targetSide].blockade) {
var ss = war.sabotageStrikes[attackerSide];
                ss.nukes++;
                // Check for completed sets (2 nukes, or 1 nuke + 2 missiles, or 4 missiles)
var sabotageApplied = false;
                if (ss.nukes >= 2) {
                    ss.nukes -= 2;
                    sabotageApplied = true;
                } else if (ss.nukes >= 1 && ss.missiles >= 2) {
                    ss.nukes -= 1;
                    ss.missiles -= 2;
                    sabotageApplied = true;
                } else if (ss.missiles >= 4) {
                    ss.missiles -= 4;
                    sabotageApplied = true;
                }
                if (sabotageApplied) {
                    this.applyEconomicSabotage(war, targetSide);
                }
            }

            // Apply damage to all nations on target side
            this.applyNukeHitEffects(war, targetSide, damage, attackerNationId);

            // Award XP for nuke damage
            try {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarDamage(damage, { warId: warId, attackerNationId, weapon: 'nuke' });
                }
            } catch(e) {}

            // Update war statistics
            war.sides[attackerSide].nukesFired++;

            this.safeEmit('nuke_hit', {
                warId: warId,
                attacker: attackerNation,
                targetSide: targetSide,
                damage: damage
            });

            return { intercepted: false, damage: damage };
        }
    }

    /**
     * Launch spy operation in war
     */
    launchSpyOperation(data) {
        const { warId, attackerNationId, targetNationId, operation } = data;
var war = this.activeWars.get(warId);
        if (!war || war.status !== 'active') {
            throw new Error('War not active or not found');
        }
var attackerNation = this.getNationById(attackerNationId);
var targetNation = this.getNationById(targetNationId);

        if (!attackerNation || !targetNation) {
            throw new Error('One or both nations not found');
        }

        // Check if attacker is in this war
var attackerSide = this.getAttackerSide(war, attackerNationId);
        if (!attackerSide) {
            throw new Error('Nation not participating in this war');
        }

        // Check if target is on the opposite side
var targetSide = attackerSide === 'attacker' ? 'defender' : 'attacker';
        if (!war.sides[targetSide].nations.includes(targetNationId)) {
            throw new Error('Target nation is not on the opposing side');
        }

        // Intelligence pact check: partners cannot spy on each other
        if (window.DiplomacySystem && typeof window.DiplomacySystem.canSpyOn === 'function') {
var spyCheck = window.DiplomacySystem.canSpyOn(attackerNationId, targetNationId);
            if (!spyCheck.allowed) {
                throw new Error(`Cannot spy: ${spyCheck.reason}`);
            }
        }

        // Sanction check - attacker cannot spy if sanctioned against target
        if (window.motionSystem && typeof window.motionSystem.canPerformAction === 'function') {
var spyCheck = window.motionSystem.canPerformAction(attackerNationId, targetNationId, 'attack');
            if (!spyCheck.allowed) {
                throw new Error(`Cannot spy: ${spyCheck.reason}`);
            }
        }

        // Check if nation has spies
        if (!attackerNation.militaryUnits?.spies || attackerNation.militaryUnits.spies === 0) {
            throw new Error('No spies available');
        }

        // Check operation type
        if (!this.SPY_OPERATION_COSTS) {
            throw new Error('Spy operations not configured');
        }

        // Check if nation has spies
        if (!attackerNation.militaryUnits?.spies || attackerNation.militaryUnits.spies === 0) {
            throw new Error('No spies available');
        }

        // Consume resources
        // Deduct spies from attacker for the operation
        attackerNation.militaryUnits.spies--;
        // Update MilitaryUnit entity truth source
var spyUnit = war.sides[attackerSide].militaryUnitEntities?.get('spies');
        if (spyUnit && spyUnit.quantity > 0) {
            spyUnit.quantity--;
        }

        // Execute spy operation
var result = this.executeSpyOperation(
            attackerNation,
            targetNation,
            attackerPlayer,
            operation,
            war
        );

        // Record operation in war
        if (!war.sides[attackerSide].spyOperations.has(attackerNationId)) {
            war.sides[attackerSide].spyOperations.set(attackerNationId, []);
        }
        war.sides[attackerSide].spyOperations.get(attackerNationId).push({
            operation: operation,
            target: targetNationId,
            result: result,
            timestamp: Date.now()
        });

        this.safeEmit('spy_operation_executed', {
            warId: warId,
            attacker: attackerNation,
            target: targetNation,
            operation: operation,
            result: result
        });

        // Intelligence pact: share gather intel results with all partners
        if (operation === 'gatherIntel' && window.DiplomacySystem) {
var partners = window.DiplomacySystem.getIntelligencePartners(attackerNationId);
            for (const partnerId of partners) {
                this.safeEmit('intel_shared_with_partner', {
                    warId: warId,
                    sourceNation: attackerNationId,
                    partnerNationId: partnerId,
                    targetNation: targetNationId,
                    operation: operation,
                    result: result
                });
            }
        }

        return result;
    }

    /**
     * Calculate missile damage
     */
    calculateMissileDamage(attackerNation, attackerPlayer, attackerNationId, war = null) {
        // Base damage range: 500-1000
var damage = 500 + Math.floor(Math.random() * 500);

        // Apply aim skill bonus (each aim level adds ~2% damage)
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
        damage *= (1 + aimSkill * 0.02);

        // Apply luck skill bonus (each luck level adds ~1% damage)
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
        damage *= (1 + luckSkill * 0.01);

        // Apply military morale
        if (attackerNation.nationStats?.militaryMorale) {
            damage *= attackerNation.nationStats.militaryMorale;
        }

        return Math.floor(damage);
    }

    /**
     * Calculate nuke damage
     */
    calculateNukeDamage(attackerNation, attackerPlayer, attackerNationId, war = null) {
        // Base damage range: 2000-5000
var damage = 2000 + Math.floor(Math.random() * 3000);

        // Apply aim skill bonus (each aim level adds ~2% damage)
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
        damage *= (1 + aimSkill * 0.02);

        // Apply luck skill bonus (each luck level adds ~1% damage)
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
        damage *= (1 + luckSkill * 0.01);

        // Apply military morale
        if (attackerNation.nationStats?.militaryMorale) {
            damage *= attackerNation.nationStats.militaryMorale;
        }

        return Math.floor(damage);
    }

    /**
     * Apply effects when missile is intercepted
     */
    applyMissileInterceptionEffects(war, attackerNationId, targetSide) {
        // Attacker gets happiness penalty
var attackerNation = this.getNationById(attackerNationId);
        if (attackerNation && attackerNation.temporaryEffects) {
            attackerNation.temporaryEffects.push({
                type: 'happinessReduction',
                amount: this.MISSILE_HAPPINESS_PENALTY,
                turnsRemaining: 24, // 1 day
                description: 'Missile intercepted - military embarrassment'
            });
        }

        // Defenders get happiness boost
        war.sides[targetSide].nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (nation) {
                nation.statistics.missilesBlocked = (nation.statistics.missilesBlocked || 0) + 1;
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessBonus',
                        amount: Math.floor(this.MISSILE_HAPPINESS_PENALTY / 2),
                        turnsRemaining: 24, // 1 day
                        description: 'Successful missile defense'
                    });
                }
            }
        });
    }

    /**
     * Apply effects when nuke is intercepted
     */
    applyNukeInterceptionEffects(war, attackerNationId, targetSide) {
        // Attacker gets larger happiness penalty
var attackerNation = this.getNationById(attackerNationId);
        if (attackerNation && attackerNation.temporaryEffects) {
            attackerNation.temporaryEffects.push({
                type: 'happinessReduction',
                amount: this.NUKE_HAPPINESS_PENALTY,
                turnsRemaining: 48, // 2 days
                description: 'Nuclear missile intercepted - major military failure'
            });
        }

        // Defenders get larger happiness boost
        war.sides[targetSide].nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (nation) {
                nation.statistics.missilesBlocked = (nation.statistics.missilesBlocked || 0) + 1;
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessBonus',
                        amount: Math.floor(this.NUKE_HAPPINESS_PENALTY / 2),
                        turnsRemaining: 48, // 2 days
                        description: 'Successful nuclear defense - national pride'
                    });
                }
            }
        });
    }

    /**
     * Apply effects when missile hits
     * Infra damage (low), unit kills (soldiers, tanks, aircraft, ships)
     */
    applyMissileHitEffects(war, targetSide, damage, attackerNationId) {
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';
var infraResult = this.warTermsSystem.calculateInfraDestruction(damage, cbId, wtId);
var infraMultiplier = infraResult.totalInfra > 0 ? infraResult.totalInfra / damage : 1.0;
var attackerNation = this.getNationById(attackerNationId);
var attackerPlayer = attackerNation ? this.getPlayerByNationId(attackerNationId) : null;
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
var critSkill = attackerPlayer ? attackerPlayer.getSkillValue('critical') || 0 : 0;
var targetNations = war.sides[targetSide].nations;

        targetNations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;

            // Infra damage (low for missiles: 5-15%)
var damagePercent = 0.05 + (Math.random() * 0.10);
var currentInfra = nation.infra || 0;
var infraLoss = Math.floor(currentInfra * damagePercent * infraMultiplier);
            if (currentInfra < 5) {
                infraLoss = currentInfra;
            } else {
                infraLoss = Math.max(5, infraLoss);
            }
            nation.infra = Math.max(0, currentInfra - infraLoss);

            // Unit kills (missiles only: soldiers, tanks, aircraft, ships)
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships'];
            unitTypes.forEach(unitType => {
var currentUnits = nation.militaryUnits?.[unitType] || 0;
                if (currentUnits === 0) return;
var baseKillRate = {
                    soldiers: 0.002,
                    tanks: 0.005,
                    aircraft: 0.003,
                    ships: 0.004
                }[unitType] || 0;
var skillMultiplier = 1 + (aimSkill * 0.005) + (luckSkill * 0.002) + (critSkill * 0.001);
var randomFactor = 0.5 + Math.random() * 1.0; // 0.5x to 1.5x
var unitKill = Math.floor(currentUnits * baseKillRate * skillMultiplier * randomFactor * infraMultiplier);
                unitKill = Math.min(unitKill, currentUnits);

                if (unitKill > 0) {
                    nation.militaryUnits[unitType] = Math.max(0, currentUnits - unitKill);

                    // Update MilitaryUnit entity truth source
var warObj = this.getWarByNationId(nationId);
                    if (warObj) {
var unitEntity = warObj.sides[targetSide]?.militaryUnitEntities?.get(unitType);
                        if (unitEntity) {
                            unitEntity.takeCasualties(unitKill);
                        }
                    }

                    // Record combat deaths in Population System
                    if (window.PopulationSystem && unitKill > 0) {
                        window.PopulationSystem.recordMilitaryCombatDeaths(unitKill, unitType);
                    }

                    // Track units killed by attacker
var attackerStats = war.participantStats.get(attackerNationId);
                    if (attackerStats) {
                        if (!attackerStats.unitsKilled[unitType]) attackerStats.unitsKilled[unitType] = 0;
                        attackerStats.unitsKilled[unitType] += unitKill;
                    }

                    // Track units lost by defender
var defenderStats = war.participantStats.get(nationId);
                    if (defenderStats) {
                        if (!defenderStats.unitsLost[unitType]) defenderStats.unitsLost[unitType] = 0;
                        defenderStats.unitsLost[unitType] += unitKill;
                    }
                }
            });

            // Track infra destroyed/received
var attackerStats = war.participantStats.get(attackerNationId);
            if (attackerStats) {
                attackerStats.infraDestroyed = (attackerStats.infraDestroyed || 0) + infraLoss;
            }
var defenderStats = war.participantStats.get(nationId);
            if (defenderStats) {
                defenderStats.infraReceived = (defenderStats.infraReceived || 0) + infraLoss;
            }

            // Happiness penalty
            if (nation.temporaryEffects) {
                nation.temporaryEffects.push({
                    type: 'happinessReduction',
                    amount: this.MISSILE_HAPPINESS_PENALTY,
                    turnsRemaining: 48,
                    description: 'Missile strike casualties'
                });
            }

            console.log(`Missile hit ${nation.name}: ${infraLoss} infra destroyed, happiness penalty applied`);
        });

        // Missiles yield no loot (per war-terms-system: missiles have 0 loot multiplier)
    }

    /**
     * Apply effects when nuke hits
     * Infra damage (high: 20-65%), tech damage (nukes only)
     */
    applyNukeHitEffects(war, targetSide, damage, attackerNationId) {
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';
var infraResult = this.warTermsSystem.calculateInfraDestruction(damage, cbId, wtId);
var infraMultiplier = infraResult.totalInfra > 0 ? infraResult.totalInfra / damage : 1.0;
var attackerNation = this.getNationById(attackerNationId);
var attackerPlayer = attackerNation ? this.getPlayerByNationId(attackerNationId) : null;
var aimSkill = attackerPlayer ? attackerPlayer.getSkillValue('aim') || 0 : 0;
var luckSkill = attackerPlayer ? attackerPlayer.getSkillValue('luck') || 0 : 0;
var techSkill = attackerPlayer ? attackerPlayer.getSkillValue('technology') || 0 : 0;
var targetNations = war.sides[targetSide].nations;

        targetNations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;

            // Infra damage (high for nukes: 20-65%)
var damagePercent = 0.20 + (Math.random() * 0.45);
var currentInfra = nation.infra || 0;
var infraLoss = Math.floor(currentInfra * damagePercent * infraMultiplier);
            if (currentInfra < 100) {
                infraLoss = currentInfra;
            } else {
                infraLoss = Math.max(100, infraLoss);
            }
            nation.infra = Math.max(0, currentInfra - infraLoss);

            // Tech damage (nukes only: 2-8% of enemy tech)
var currentTech = nation.tech || 0;
            if (currentTech > 0) {
var baseTechDamageRate = 0.02 + (Math.random() * 0.06);
var skillMultiplier = 1 + (aimSkill * 0.003) + (luckSkill * 0.002) + (techSkill * 0.005);
var randomFactor = 0.5 + Math.random() * 1.0;
var techDamage = Math.floor(currentTech * baseTechDamageRate * skillMultiplier * randomFactor * infraMultiplier);
                techDamage = Math.min(techDamage, currentTech);

                if (techDamage > 0) {
                    nation.tech = Math.max(0, currentTech - techDamage);
var attackerStats = war.participantStats.get(attackerNationId);
                    if (attackerStats) {
                        if (!attackerStats.techDestroyed) attackerStats.techDestroyed = 0;
                        attackerStats.techDestroyed += techDamage;
                    }
var defenderStats = war.participantStats.get(nationId);
                    if (defenderStats) {
                        if (!defenderStats.techReceived) defenderStats.techReceived = 0;
                        defenderStats.techReceived += techDamage;
                    }
                }
            }

            // Track infra destroyed/received
var attackerStats = war.participantStats.get(attackerNationId);
            if (attackerStats) {
                attackerStats.infraDestroyed = (attackerStats.infraDestroyed || 0) + infraLoss;
            }
var defenderStats = war.participantStats.get(nationId);
            if (defenderStats) {
                defenderStats.infraReceived = (defenderStats.infraReceived || 0) + infraLoss;
            }

            // Record combat deaths from nuclear strike in Population System
var nukeUnitKill = Math.max(1, Math.floor((nation.militaryUnits?.soldiers || 0) * 0.05 +
                (nation.militaryUnits?.tanks || 0) * 0.1 +
                (nation.militaryUnits?.aircraft || 0) * 0.1 +
                (nation.militaryUnits?.ships || 0) * 0.05));
            if (window.PopulationSystem && nukeUnitKill > 0) {
                window.PopulationSystem.recordMilitaryCombatDeaths(nukeUnitKill);
            }

            // Massive happiness penalty
            if (nation.temporaryEffects) {
                nation.temporaryEffects.push({
                    type: 'happinessReduction',
                    amount: this.NUKE_HAPPINESS_PENALTY,
                    turnsRemaining: 120,
                    description: 'Nuclear devastation - massive casualties'
                });
            }

            // Additional environmental damage
            if (nation.nationStats) {
                nation.nationStats.environment = Math.max(0, nation.nationStats.environment - 10);
                nation.nationStats.pollution = Math.min(100, nation.nationStats.pollution + 15);
            }

            console.log(`Nuclear strike hit ${nation.name}: ${infraLoss} infra destroyed (${Math.round(damagePercent * 100)}% damage), severe penalties applied`);
        });

        // Nukes yield no loot (per war-terms-system: nukes have 0 loot multiplier)
    }

    /**
     * Apply Economic Sabotage to a blockaded side: +24 hours of World Bank/Trade/Aid block
     * Persists past war end via nation.economicSabotageEndsAt
     */
    applyEconomicSabotage(war, targetSide) {
var now = Date.now();
var oneDayMs = 24 * 60 * 60 * 1000;

        war.sides[targetSide].nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;
var currentEnd = nation.economicSabotageEndsAt || 0;
            // Extend from current time if already expired, or from existing end time
var newEnd = Math.max(now, currentEnd) + oneDayMs;
            nation.economicSabotageEndsAt = newEnd;
        });

        console.log(`Economic Sabotage applied to ${targetSide} side: World Bank/Trade/Aid blocked for 24 hours`);
    }

    /**
     * Execute spy operation
     */
    executeSpyOperation(attackerNation, targetNation, attackerPlayer, operation, war = null) {
        // Calculate success chance based on spy counts and player skills
var offensiveSpies = attackerNation.militaryUnits?.spies || 0;
var defensiveSpies = targetNation.militaryUnits?.spies || 0;
var aimSkill = attackerPlayer.getSkillValue('aim') || 0;
var luckSkill = attackerPlayer.getSkillValue('luck') || 0;

        // Special handling for Deploy Virus
        if (operation === 'deployVirus') {
            return this.executeDeployVirus(attackerNation, targetNation, attackerPlayer, war);
        }

        // Base success chance: 50% + spy advantage + skills + random
var successChance = 0.5;
        successChance += Math.min(0.3, (offensiveSpies - defensiveSpies) * 0.02); // Spy advantage
        successChance += aimSkill * 0.003; // Aim bonus
        successChance += luckSkill * 0.002; // Luck bonus
        successChance += (Math.random() - 0.5) * 0.2; // Random factor

        // Cap between 10% and 90%
        successChance = Math.max(0.1, Math.min(0.9, successChance));
var isSuccess = Math.random() < successChance;

        if (!isSuccess) {
            // Operation failed - potential spy loss
            if (Math.random() < 0.3 && attackerNation.militaryUnits.spies > 0) {
                attackerNation.militaryUnits.spies--;
var spyUnit = war?.sides[this.getAttackerSide(war, attackerNation.id)]?.militaryUnitEntities?.get('spies');
                if (spyUnit && spyUnit.quantity > 0) {
                    spyUnit.quantity--;
                }
                return {
                    success: false,
                    message: 'Operation failed - spy captured',
                    spyLost: true
                };
            }
            return {
                success: false,
                message: 'Operation failed - no additional consequences'
            };
        }

        // Operation succeeded - execute effects with randomized scaling
var result = {
            success: true,
            message: '',
            data: {}
        };

        switch (operation) {
            case 'gatherIntel':
                result.message = 'Intelligence gathered successfully';
                result.data = {
                    population: targetNation.population,
                    militaryUnits: { ...targetNation.militaryUnits },
                    happiness: targetNation.happiness,
                    infra: targetNation.infra,
                    tech: targetNation.tech
                };
                break;

            case 'disruptHappiness':
                // Base 5% to 25% happiness disruption, min 2 points
var happinessPercent = 0.05 + (Math.random() * 0.20);
var baseHappiness = targetNation.happiness || 50;
var happinessDamage = Math.floor(baseHappiness * happinessPercent);
                happinessDamage = Math.max(2, happinessDamage); // Minimum 2 points

                if (targetNation.temporaryEffects) {
                    targetNation.temporaryEffects.push({
                        type: 'happinessReduction',
                        amount: happinessDamage,
                        turnsRemaining: 24,
                        description: 'Sabotage and propaganda operations'
                    });
                }
                result.message = `Disrupted enemy happiness by ${happinessDamage} points (${Math.round(happinessPercent * 100)}% reduction)`;
                result.data.happinessDamage = happinessDamage;
                break;

            case 'targetInfra':
                // Base 5% to 15% infra damage, min 1 point
var infraPercent = 0.05 + (Math.random() * 0.10);
var currentInfra = targetNation.infra || 0;
var infraDamage = Math.floor(currentInfra * infraPercent);
                infraDamage = Math.max(1, infraDamage); // Minimum 1 point

                targetNation.infra = Math.max(0, currentInfra - infraDamage);
                result.message = `Sabotaged enemy infrastructure: ${infraDamage} points destroyed (${Math.round(infraPercent * 100)}% damage)`;
                result.data.infraDamage = infraDamage;
                break;

            case 'targetTech':
                // Base 5% to 20% tech disruption, min 5 points
var techPercent = 0.05 + (Math.random() * 0.15);
var currentTech = targetNation.tech || 0;
var techDamage = Math.floor(currentTech * techPercent);
                techDamage = Math.max(5, techDamage); // Minimum 5 points

                targetNation.tech = Math.max(0, currentTech - techDamage);
                result.message = `Disrupted enemy research: ${techDamage} tech points lost (${Math.round(techPercent * 100)}% reduction)`;
                result.data.techDamage = techDamage;
                break;

            case 'targetSoldiers':
                this.applyUnitCasualty(targetNation, attackerNation, 'soldiers', 0.10, 0.20, 10, result, 'Eliminated', 'soldiers', war);
                break;

            case 'targetTanks':
                this.applyUnitCasualty(targetNation, attackerNation, 'tanks', 0.08, 0.25, 3, result, 'Sabotaged', 'tanks', war);
                break;

            case 'targetAircraft':
                this.applyUnitCasualty(targetNation, attackerNation, 'aircraft', 0.10, 0.35, 2, result, 'Destroyed', 'aircraft', war);
                break;

            case 'targetShips':
                this.applyUnitCasualty(targetNation, attackerNation, 'ships', 0.12, 0.40, 1, result, 'Sunk', 'ships', war);
                break;

            case 'targetMissiles':
                this.applyUnitCasualty(targetNation, attackerNation, 'missiles', 0.15, 0.45, 1, result, 'Destroyed', 'missiles', war);
                break;

            case 'targetNukes':
                this.applyUnitCasualty(targetNation, attackerNation, 'nukes', 0.20, 0.45, 1, result, 'Sabotaged', 'nukes', war);
                break;

            case 'assassinateSpies':
                this.applyUnitCasualty(targetNation, attackerNation, 'spies', 0.25, 0.45, 1, result, 'Eliminated', 'spies', war);
                break;

            default:
                result.success = false;
                result.message = 'Unknown operation type';
                break;
        }

        return result;
    }

    /**
     * Apply unit casualties to target nation via MilitaryUnit entity and Population System
     */
    applyUnitCasualty(targetNation, attackerNation, unitType, minPercent, maxPercent, minUnits, result, verb, statKey, war = null) {
var percent = minPercent + (Math.random() * (maxPercent - minPercent));
var currentUnits = targetNation.militaryUnits[unitType] || 0;
var unitLoss = Math.floor(currentUnits * percent);
        unitLoss = Math.max(minUnits, unitLoss); // Minimum units
        unitLoss = Math.min(unitLoss, currentUnits); // Can't exceed available

        // Update MilitaryUnit entity (truth source for units) if war context is available
        // takeCasualties() also updates Nation.militaryUnits and Nation.militaryStrength
        if (war && window.MilitaryUnit) {
var attackerSide = this.getAttackerSide(war, targetNation.id);
            if (attackerSide) {
var unitEntity = war.sides[attackerSide]?.militaryUnitEntities?.get(unitType);
                if (unitEntity) {
                    unitEntity.takeCasualties(unitLoss);
                }
            }
        } else {
            // No war context: update nation's mirror count directly
            targetNation.militaryUnits[unitType] = Math.max(0, currentUnits - unitLoss);
            if (targetNation.updateMilitaryStrength) {
                targetNation.updateMilitaryStrength();
            }
        }

        // Record combat deaths in Population System (truth source for population)
        if (window.PopulationSystem && unitLoss > 0) {
            window.PopulationSystem.recordMilitaryCombatDeaths(unitLoss, unitType);
        }

        // Track units killed by attacker (spy operation)
        if (war) {
var attackerSide = this.getAttackerSide(war, attackerNation.id);
            if (attackerSide) {
var attackerStats = war.participantStats.get(attackerNation.id);
                if (attackerStats) {
                    if (!attackerStats.unitsKilled[unitType]) {
                        attackerStats.unitsKilled[unitType] = 0;
                    }
                    attackerStats.unitsKilled[unitType] += unitLoss;
                }
            }
        }

        result.message = `${verb} ${unitLoss} enemy ${unitType} (${Math.round(percent * 100)}% of forces)`;
        result.data[statKey + 'Loss'] = unitLoss;
    }

    /**
     * Execute Deploy Virus spy operation
     * Complex formula based on spy operation success rate, attacking spies, and defending spies
     */
    executeDeployVirus(attackerNation, targetNation, attackerPlayer, war = null) {
var offensiveSpies = attackerNation.militaryUnits?.spies || 0;
var defensiveSpies = targetNation.militaryUnits?.spies || 0;
var aimSkill = attackerPlayer.getSkillValue('aim') || 0;
var luckSkill = attackerPlayer.getSkillValue('luck') || 0;

        // Complex success rate formula:
        // Base: 30%
        // + Spy advantage: (offensiveSpies - defensiveSpies) * 0.5% (capped at 40%)
        // + Aim skill: aim * 0.2% (capped at 20%)
        // + Luck skill: luck * 0.1% (capped at 10%)
        // - Defense penalty: defensiveSpies * 0.4% (capped at 30%)
        // + Random factor: ±10%
        // Max: 100%, Min: 5%
var successRate = this.VIRUS_BASE_INFECTION_RATE; // 10%

        // Spy advantage bonus
var spyAdvantage = Math.min(0.40, (offensiveSpies - defensiveSpies) * this.VIRUS_SPY_BONUS_PER_SPY);
        successRate += spyAdvantage;

        // Aim skill bonus
var aimBonus = Math.min(0.20, aimSkill * 0.002);
        successRate += aimBonus;

        // Luck skill bonus
var luckBonus = Math.min(0.10, luckSkill * 0.001);
        successRate += luckBonus;

        // Defense penalty from defending spies
var defensePenalty = Math.min(0.30, defensiveSpies * this.VIRUS_DEFENSE_PENALTY_PER_DEF_SPY);
        successRate -= defensePenalty;

        // Random factor
        successRate += (Math.random() - 0.5) * 0.20; // ±10%

        // Cap at 100% max, 5% min
        successRate = Math.max(0.05, Math.min(this.VIRUS_MAX_INFECTION_RATE, successRate));
var isSuccess = Math.random() < successRate;

        if (!isSuccess) {
            // Operation failed - potential spy loss
            if (Math.random() < 0.3 && attackerNation.militaryUnits.spies > 0) {
                attackerNation.militaryUnits.spies--;
var spyUnit = war?.sides[this.getAttackerSide(war, attackerNation.id)]?.militaryUnitEntities?.get('spies');
                if (spyUnit && spyUnit.quantity > 0) {
                    spyUnit.quantity--;
                }
                return {
                    success: false,
                    message: 'Virus deployment failed - spy captured',
                    spyLost: true,
                    successRate: Math.round(successRate * 100)
                };
            }
            return {
                success: false,
                message: 'Virus deployment failed - virus neutralized',
                successRate: Math.round(successRate * 100)
            };
        }

        // Virus successfully deployed - spawn Minor Disease on defending nation next turn
var diseaseDuration = Math.floor(
            this.VIRUS_MIN_DISEASE_DURATION +
            Math.random() * (this.VIRUS_MAX_DISEASE_DURATION - this.VIRUS_MIN_DISEASE_DURATION + 1)
        );

        if (targetNation.temporaryEffects) {
            targetNation.temporaryEffects.push({
                type: 'minor_disease',
                amount: 0, // disease severity is tracked by disease system
                turnsRemaining: diseaseDuration,
                description: `Minor Disease outbreak (${diseaseDuration} days) - deployed by enemy spy`,
                source: 'deployVirus',
                sourceNation: attackerNation.id
            });
        }

        // Also apply happiness penalty from disease fear
var happinessPenalty = Math.floor(5 + Math.random() * 10); // 5-15 points
        if (targetNation.temporaryEffects) {
            targetNation.temporaryEffects.push({
                type: 'happinessReduction',
                amount: happinessPenalty,
                turnsRemaining: diseaseDuration,
                description: 'Disease outbreak fear - public panic'
            });
        }

        return {
            success: true,
            message: `Minor Disease deployed to ${targetNation.name} (${diseaseDuration} day outbreak)`,
            diseaseSpawned: true,
            diseaseDuration: diseaseDuration,
            happinessPenalty: happinessPenalty,
            successRate: Math.round(successRate * 100),
            data: {
                diseaseType: 'minor_disease',
                duration: diseaseDuration
            }
        };
    }

    /**
     * Calculate base attack damage
     */
    calculateBaseDamage(attackerNation, attackerPlayer, war, sentUnits) {
        // Base attack from player skills
var baseDamage = attackerPlayer.getSkillValue('attack') || 0;

        // Add military unit contributions using MilitaryUnit entities (truth source).
        // When sentUnits is provided (in-war unit-selection attacks), compute the
        // unit contribution from the sent units ONLY. Missiles and nukes never
        // contribute to conventional damage when a sentUnits payload is given.
var units = sentUnits != null ? sentUnits : (attackerNation.militaryUnits || {});
var unitDamage = {
            soldiers: (units.soldiers || 0) * 0.01,
            tanks: (units.tanks || 0) * 0.1,
            aircraft: (units.aircraft || 0) * 0.3,
            ships: (units.ships || 0) * 0.5,
            missiles: sentUnits != null ? 0 : (units.missiles || 0) * 5,
            nukes: sentUnits != null ? 0 : (units.nukes || 0) * 15
        };

        // Determine attacker's side and opposing side for advantage checks
var attackerSide = war ? this.getAttackerSide(war, attackerNation.id) : null;
var opposingSide = attackerSide ? (attackerSide === 'attacker' ? 'defender' : 'attacker') : null;
var opposingAdv = war && opposingSide ? war.advantages[opposingSide] : null;

        // Apply unit effectiveness bonuses from improvements
        if (attackerNation.improvementEffects) {
var effects = attackerNation.improvementEffects;
            if (effects.soldierEffectiveness) {
                unitDamage.soldiers *= (1 + effects.soldierEffectiveness);
            }
            if (effects.tankEffectiveness) {
                unitDamage.tanks *= (1 + effects.tankEffectiveness);
            }
            if (effects.aircraftEffectiveness) {
                unitDamage.aircraft *= (1 + effects.aircraftEffectiveness);
            }
            if (effects.shipEffectiveness) {
                unitDamage.ships *= (1 + effects.shipEffectiveness);
            }
        }

        // Ground Advantage: opposing side's soldier & tank effectiveness ×0.9
        if (opposingAdv && !opposingAdv.ground) {
            unitDamage.soldiers *= 0.9;
            unitDamage.tanks *= 0.9;
        }

        // Air Advantage: opposing side's aircraft effectiveness ×0.9
        if (opposingAdv && !opposingAdv.air) {
            unitDamage.aircraft *= 0.9;
        }

        // Sea Advantage: opposing side's ship effectiveness ×0.9
        if (opposingAdv && !opposingAdv.sea) {
            unitDamage.ships *= 0.9;
        }

        // Sum all unit damage
var totalUnitDamage = Object.values(unitDamage).reduce((sum, damage) => sum + damage, 0);

        // Apply military morale
var militaryMorale = 1.0;
        if (attackerNation.nationStats?.militaryMorale) {
            militaryMorale = attackerNation.nationStats.militaryMorale;
        }

        baseDamage = (baseDamage + totalUnitDamage) * militaryMorale;

        return Math.floor(baseDamage);
    }

    /**
     * Roll for critical hit based on player's critical skill (chance)
     */
    rollCriticalHit(player, attackerNationId, war = null) {
var critChance = player.getSkillValue('critical') || 0;

        // Air Advantage: holding side gets ×1.5 critical chance (applied before the 50% hard cap)
var effectiveCritChance = critChance;
        if (war && attackerNationId) {
var attackerSide = this.getAttackerSide(war, attackerNationId);
var attackingSideAdv = war && attackerSide ? war.advantages[attackerSide] : null;
            if (attackingSideAdv && attackingSideAdv.air) {
                effectiveCritChance *= 1.5;
            }
        }

        // Hard cap at 50% (level 10 = 50%, legendary points beyond provide no additional crit chance)
var totalChance = Math.min(0.50, effectiveCritChance);

        return Math.random() < totalChance;
    }

    /**
     * Calculate critical damage
     * Roll-based: damage multiplier between 1.0 and (1 + critDamageMax/100)
     * Level 10 = max 300% bonus → roll range 1x to 4x total
     */
    calculateCriticalDamage(baseDamage, player, attackerNationId, war = null) {
var critLevel = player.skills.critical ? player.skills.critical.level + player.skills.critical.legendaryBonusPts : 0;
var critDamageMax = critLevel * 0.30; // 30% damage per level, max 300%

        // Sea Advantage: holding side gets ×1.5 critical damage
var critDamageMultiplier = critDamageMax;
        if (war && attackerNationId) {
var attackerSide = this.getAttackerSide(war, attackerNationId);
var attackingSideAdv = war && attackerSide ? war.advantages[attackerSide] : null;
            if (attackingSideAdv && attackingSideAdv.sea) {
                critDamageMultiplier *= 1.5;
            }
        }

        // Roll between 1.0 and (1 + critDamageMultiplier) total multiplier
var rollMultiplier = 1 + (Math.random() * critDamageMultiplier);

        return Math.floor(baseDamage * rollMultiplier);
    }

    /**
     * Apply all attack bonuses (diplomatic, friend/foe, treaties, etc.)
     */
    applyAttackBonuses(damage, attackerNation, attackerPlayer, war, warSide) {
var bonusMultiplier = 1.0;

        // Apply diplomatic combat bonuses
        if (window.ImprovementsSystem) {
var warParticipants = [
                ...war.sides.attacker.nations,
                ...war.sides.defender.nations
            ];
var diplomaticBonus = window.ImprovementsSystem.calculateDiplomaticCombatBonus(
                attackerNation, null, warParticipants
            );
            bonusMultiplier += diplomaticBonus;
        }

        // Apply treaty damage bonuses
var treatyBonus = this.calculateTreatyDamageBonus(attackerNation, war, warSide);
        bonusMultiplier *= treatyBonus;

        // Apply Friend/Foe/BestFriend/Nemesis relationship bonuses
var relationshipBonus = this.calculateRelationshipDamageBonus(attackerNation.id, war, warSide);
        bonusMultiplier += relationshipBonus;

        // Apply Table Turner user status: ×1.25 attack modifier
var attStats = war.participantStats.get(attackerNation.id);
        if (attStats && attStats.userStatuses && attStats.userStatuses.tableTurner) {
            bonusMultiplier *= 1.25;
        }

        // Apply Loyalty damage bonus vs Friends/Best Friends and Foes/Nemesis
var attackerPlayer = this.getPlayerByNationId(attackerNation.id);
        if (attackerPlayer && attackerPlayer.getLoyaltyMultiplier) {
            var loyaltyVal = attackerPlayer.getSkillValue('loyalty');
            if (loyaltyVal > 0) {
                var targetSide = attackerSide === 'attacker' ? 'defender' : 'attacker';
                var targetNations = war.sides[targetSide].nations || [];
                var hasFriendOrFoe = false;
                for (var tni of targetNations) {
                    var rel = this.getRelationship(attackerNation.id, tni);
                    if (rel === 'bestFriend' || rel === 'friend' || rel === 'foe' || rel === 'nemesis') {
                        hasFriendOrFoe = true;
                        break;
                    }
                }
                if (hasFriendOrFoe) {
                    bonusMultiplier *= (1 + loyaltyVal);
                }
            }
        }

        return Math.floor(damage * bonusMultiplier);
    }

    /**
     * Calculate relationship-based damage bonus for attacker.
     * Friend: +5% when fighting on same side as friend
     * Best Friend: +10% when fighting on same side as best friend
     * Foe: +5% when attacking a foe
     * Nemesis: +10% when attacking a nemesis
     */
    calculateRelationshipDamageBonus(attackerNationId, war, attackerSide) {
var relationshipBonus = 0;
var opposingSide = attackerSide === 'attacker' ? 'defender' : 'attacker';

        // Get DiplomacySystem for relationship lookups
var diplomacySystem = window.DiplomacySystem;
        if (!diplomacySystem) return 0;

        // Check same-side friends/bestFriends (fighting alongside them)
        war.sides[attackerSide].nations.forEach(nationId => {
            if (nationId === attackerNationId) return;
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'bestFriend') {
                relationshipBonus += 0.10; // +10%
            } else if (rel === 'friend') {
                relationshipBonus += 0.05; // +5%
            }
        });

        // Check opposing-side foes/nemesis (fighting against them)
        war.sides[opposingSide].nations.forEach(nationId => {
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'nemesis') {
                relationshipBonus += 0.10; // +10%
            } else if (rel === 'foe') {
                relationshipBonus += 0.05; // +5%
            }
        });

        return relationshipBonus;
    }

    /**
     * Track relationship combat stats for leaderboards.
     * Call after each attack execution.
     */
    trackRelationshipCombat(attackerNationId, war, attackerSide) {
var diplomacySystem = window.DiplomacySystem;
        if (!diplomacySystem) return;
var opposingSide = attackerSide === 'attacker' ? 'defender' : 'attacker';

        // Initialize tracking for attacker if needed
        if (!this.relationshipCombatStats.has(attackerNationId)) {
            this.relationshipCombatStats.set(attackerNationId, {
                sameSideFriends: new Map(),
                vsFoes: new Map()
            });
        }
var stats = this.relationshipCombatStats.get(attackerNationId);

        // Track same-side friends/bestFriends
        war.sides[attackerSide].nations.forEach(nationId => {
            if (nationId === attackerNationId) return;
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'friend' || rel === 'bestFriend') {
var count = stats.sameSideFriends.get(nationId) || 0;
                stats.sameSideFriends.set(nationId, count + 1);
            }
        });

        // Track vs foes/nemesis on opposing side
        war.sides[opposingSide].nations.forEach(nationId => {
var rel = diplomacySystem.getRelationship(attackerNationId, nationId);
            if (rel === 'foe' || rel === 'nemesis') {
var count = stats.vsFoes.get(nationId) || 0;
                stats.vsFoes.set(nationId, count + 1);
            }
        });
    }

    /**
     * Get relationship combat stats for a nation (for leaderboards)
     */
    getRelationshipCombatStats(nationId) {
        return this.relationshipCombatStats.get(nationId) || {
            sameSideFriends: new Map(),
            vsFoes: new Map()
        };
    }

    /**
     * Get all relationship combat stats for leaderboard display
     */
    getAllRelationshipCombatStats() {
var allStats = {};
        this.relationshipCombatStats.forEach((stats, nationId) => {
            allStats[nationId] = {
                sameSideFriendCount: Array.from(stats.sameSideFriends.entries()).reduce((sum, [, c]) => sum + c, 0),
                vsFoeCount: Array.from(stats.vsFoes.entries()).reduce((sum, [, c]) => sum + c, 0),
                sameSideFriends: Object.fromEntries(stats.sameSideFriends),
                vsFoes: Object.fromEntries(stats.vsFoes)
            };
        });
        return allStats;
    }

    /**
     * Process defense for a defending nation
     * Implements parry tennis: defender can parry attack back, attacker can parry back, etc.
     * Max 3 exchanges to prevent infinite loops.
     */
    processDefense(defenderNationId, incomingDamage, war, attackerPlayer = null, exchangeCount = 0) {
var defenderNation = this.getNationById(defenderNationId);
var defenderPlayer = this.getPlayerByNationId(defenderNationId);

        if (!defenderNation || !defenderPlayer) {
            return { damage: incomingDamage, counterDamage: 0 };
        }

        // Max 3 parry exchanges to prevent infinite loops
        if (exchangeCount >= 3) {
            return { damage: incomingDamage, counterDamage: 0 };
        }

var finalDamage = incomingDamage;
var counterDamage = 0;

        // Defense value always subtracts from incoming damage
var defenseValue = defenderPlayer.getSkillValue('defense') || 0;
var luck = defenderPlayer.getSkillValue('luck') || 0;

        // ── Equipment bonuses ──────────────────────────────────────────
var equipBonus = window.EquipmentSystem?.getNationBonuses?.(window.Nation) || {};
var equipDefense = equipBonus.defense || 0;

        // Parry chance: 5% per level, max 50%
var parryLevel = defenderPlayer.skills.parry ? defenderPlayer.skills.parry.level + defenderPlayer.skills.parry.legendaryBonusPts : 0;
var parryChance = Math.min(0.80, parryLevel * 0.05 + (luck * 0.005));

        // Parry block amount: 7.5% of Defense per level, max 75% of Defense
var parryBlockPct = parryLevel * 0.075;

        // Parry roll
var parryRoll = Math.random();
var parried = parryRoll < parryChance;

        if (parried) {
            // Block amount = % of Defense skill value
            var blockAmount = Math.floor(defenseValue * parryBlockPct);

            // If block/parry amount exceeds incoming damage, 100% reflected back
            if (blockAmount >= finalDamage) {
                counterDamage = finalDamage; // Full reflect - overage sent back
                finalDamage = 0;
            } else {
                // Reduce damage by Defense + block amount
                finalDamage = Math.max(0, finalDamage - defenseValue - blockAmount);
                // Remainder is reflected back at attacker
                counterDamage = Math.max(0, incomingDamage - defenseValue - blockAmount);
            }

            // Apply Counter Mode defender weight bonus if available in war
            if (war) {
                var defenderSide = this.getAttackerSide(war, defenderNationId);
                var defenderSideAdv = war && defenderSide ? war.advantages[defenderSide] : null;
                if (defenderSideAdv && defenderSideAdv.ground) {
                    counterDamage = Math.floor(counterDamage * 1.25);
                }
            }

            // Critical can apply to parry reflections
            if (counterDamage > 0) {
                var critLevel = defenderPlayer.skills.critical ? defenderPlayer.skills.critical.level + defenderPlayer.skills.critical.legendaryBonusPts : 0;
                var critDamageMax = critLevel * 0.30; // 30% per level
                if (Math.random() < defenderPlayer.getSkillValue('critical')) {
                    var critMult = 1 + (Math.random() * critDamageMax);
                    counterDamage = Math.floor(counterDamage * critMult);
                }
            }

            // Attacker parries back (tennis exchange) — recursive call with roles swapped
            if (counterDamage > 0 && attackerPlayer && exchangeCount < 2) {
                var parryResult = this.processDefense(
                    attackerPlayer ? (this.getNationById(attackerPlayer.playerId) || {}) : null,
                    counterDamage,
                    war,
                    defenderPlayer,
                    exchangeCount + 1
                );
                // The attacker's parry reduces the counter damage that comes back to defender
                counterDamage = parryResult.counterDamage || 0;
                // Damage that gets through attacker's parry goes to defender as additional damage
                finalDamage += parryResult.damage || 0;
            }

            // Update stats
var stats = war.participantStats.get(defenderNationId);
            if (stats) {
                stats.parries = (stats.parries || 0) + 1;
            }
        } else {
            // No parry, just apply defense value reduction
            finalDamage = Math.max(0, finalDamage - defenseValue + equipDefense);
        }

        return {
            damage: Math.floor(finalDamage),
            counterDamage: Math.floor(counterDamage)
        };
    }

    /**
     * Execute parry tennis exchange between attacker and defender.
     * Damage bounces back and forth up to 3 times.
     * Returns { damageToDefender, damageToAttacker, parryCount }
     */
    executeParryTennis(attackerNationId, defenderNationId, incomingDamage, war) {
        var attackerPlayer = this.getPlayerByNationId(attackerNationId);
        var defenderPlayer = this.getPlayerByNationId(defenderNationId);

        if (!attackerPlayer || !defenderPlayer) {
            return { damageToDefender: incomingDamage, damageToAttacker: 0, parryCount: 0 };
        }

        var totalDamageToDefender = 0;
        var totalDamageToAttacker = 0;
        var currentDamage = incomingDamage;
        var exchanges = 0;
        var parryCount = 0;
        var lastDefResult = null;
        var lastAttResult = null;

        while (exchanges < 3 && currentDamage > 0) {
            // Defender parries currentDamage (attacker -> defender direction)
            lastDefResult = defenderPlayer.calcDefenseResult(currentDamage);
            totalDamageToDefender += lastDefResult.reduced;
            var reflectToAttacker = lastDefResult.counterDamage;

            if (lastDefResult.parried) parryCount++;

            if (reflectToAttacker <= 0) break;

            // Attacker parries the reflect (defender -> attacker direction)
            lastAttResult = attackerPlayer.calcDefenseResult(reflectToAttacker);
            totalDamageToAttacker += lastAttResult.reduced;
            var reflectToDefender = lastAttResult.counterDamage;

            if (lastAttResult.parried) parryCount++;

            if (reflectToDefender <= 0) break;

            currentDamage = reflectToDefender;
            exchanges++;
        }

        // Update participant stats (mirrors processDefense behavior)
        if (war && war.participantStats) {
            if (lastDefResult && lastDefResult.parried) {
                var dStats = war.participantStats.get(defenderNationId);
                if (dStats) dStats.parries = (dStats.parries || 0) + 1;
            }
            if (lastAttResult && lastAttResult.parried) {
                var aStats = war.participantStats.get(attackerNationId);
                if (aStats) aStats.parries = (aStats.parries || 0) + 1;
            }
        }

        return { damageToDefender: totalDamageToDefender, damageToAttacker: totalDamageToAttacker, parryCount: parryCount };
    }


    /**
     * Start a new war round
     */
    startWarRound(warId) {
var war = this.activeWars.get(warId);
        if (!war) return;

        war.currentRound++;
        war.status = 'active';

        // Reset per-round user statuses (Table Turner, Damage Leader, Scavenger)
        for (const [nationId, stats] of war.participantStats) {
            if (stats.userStatuses) {
                stats.userStatuses.tableTurner = false;
                stats.userStatuses.damageLeader = false;
                stats.userStatuses.scavenger = false;
                stats.roundDamage = 0; // Reset per-round damage tracking
                stats.roundLootGained = 0; // Reset per-round loot tracking
            }
        }

        // Initialize round data
var round = {
            number: war.currentRound,
            startTime: Date.now(),
            endTime: Date.now() + (this.ROUND_DURATION_HOURS * 60 * 60 * 1000),
            damage: {
                attacker: 0,
                defender: 0
            },
            winner: null,
            attacks: []
        };

        war.rounds.push(round);

        // Schedule round end
var roundEndTimeout = setTimeout(() => {
            this.endWarRound(warId);
            this.roundTimeouts.delete(warId);
        }, this.ROUND_DURATION_HOURS * 60 * 60 * 1000);
        this.roundTimeouts.set(warId, roundEndTimeout);

        this.safeEmit('war_round_started', {
            warId: warId,
            round: round,
            war: war
        });

        console.log(`War ${warId} Round ${war.currentRound} started`);
    }

    /**
     * Process round timer event - ends the current war round
     */
    processRoundEnd(data) {
var warId = data && data.warId ? data.warId : null;
        if (!warId) {
            console.error('processRoundEnd called without warId');
            return;
        }
        this.endWarRound(warId);
    }

    /**
     * End current war round and determine winner
     */
    endWarRound(warId) {
var war = this.activeWars.get(warId);
        if (!war || war.currentRound === 0) return;
var currentRound = war.rounds[war.currentRound - 1];

        // Determine round winner
        if (currentRound.damage.attacker > currentRound.damage.defender) {
            currentRound.winner = 'attacker';
            war.sides.attacker.roundsWon++;
        } else if (currentRound.damage.defender > currentRound.damage.attacker) {
            currentRound.winner = 'defender';
            war.sides.defender.roundsWon++;
        } else {
            currentRound.winner = 'draw';
        }

        console.log(`War ${warId} Round ${war.currentRound} ended. Winner: ${currentRound.winner}`);

        // --- Determine round winner with 25% threshold ---
        // Attacker must exceed defender damage by 25% to win the round.
        // Otherwise defender holds/wins the round (supports turtling).
        var attDmg = currentRound.damage.attacker || 0;
        var defDmg = currentRound.damage.defender || 0;
        var attackerThreshold = defDmg * 1.25;

        if (attDmg > attackerThreshold) {
            currentRound.winner = 'attacker';
            war.sides.attacker.roundsWon++;
        } else if (defDmg > attDmg) {
            currentRound.winner = 'defender';
            war.sides.defender.roundsWon++;
        } else {
            // Tie (or attacker didn't exceed by 25% and defender didn't exceed attacker) → draw, defender holds
            currentRound.winner = 'draw';
        }

        // --- Fortification Advantage: evaluate BEFORE casualties ---
        // If round damage is within 1% window, halve both sides' casualties this round
        if (attDmg > 0 && defDmg > 0) {
            var higher = Math.max(attDmg, defDmg);
            var lower = Math.min(attDmg, defDmg);
            if (lower >= higher * 0.99) {
                war.nextRoundFortification = true;
            } else {
                war.nextRoundFortification = false;
            }
        } else {
            war.nextRoundFortification = false;
        }

        // Process unit casualties via MilitaryUnit entities and Population System
        // (applies Attrition ×2 from previous round and Fortification ×0.5 if active)
        this.processUnitCasualties(war, currentRound);

        // Reset Fortification flag after casualties are processed
        war.nextRoundFortification = false;

        // --- Attrition Advantage: grant for NEXT round if >3× damage this round ---
        // Round 2 attrition only applies if war proceeds to round 3 (1-1)
var warWillContinue = !(war.sides.attacker.roundsWon >= 2 || war.sides.defender.roundsWon >= 2 || war.currentRound >= 3);
        if (war.currentRound === 1 || (war.currentRound === 2 && warWillContinue)) {
            if (attDmg > defDmg * 3) {
                war.nextRoundAttrition = 'defender'; // defender took >3× damage
            } else if (defDmg > attDmg * 3) {
                war.nextRoundAttrition = 'attacker'; // attacker took >3× damage
            } else {
                war.nextRoundAttrition = null;
            }
        } else {
            war.nextRoundAttrition = null;
        }

        // --- User Statuses: evaluate for next round ---
        this.evaluateUserStatuses(war, currentRound);

        // --- War end check with tiebreaker structure ---
        // Best of 3 (rounds 1-3): first to 2 round wins takes the war
        // If tied after round 3 → extend to best of 5 (rounds 4-5)
        // If tied after round 5 (2-2) → FINAL tiebreaker round (round 6)
        // Max 6 rounds total
        var roundsWonA = war.sides.attacker.roundsWon || 0;
        var roundsWonD = war.sides.defender.roundsWon || 0;
        var warOver = false;

        if (war.currentRound <= 3) {
            // Best of 3 phase
            if (roundsWonA >= 2 || roundsWonD >= 2) {
                warOver = true;
            } else if (war.currentRound >= 3) {
                // Reached round 3 without a clincher → extend to best of 5
                war.warPhase = 'best_of_5';
            }
        } else if (war.currentRound <= 5) {
            // Best of 5 phase
            if (roundsWonA >= 3 || roundsWonD >= 3) {
                warOver = true;
            } else if (war.currentRound >= 5 && roundsWonA === 2 && roundsWonD === 2) {
                // Tied 2-2 → final tiebreaker round 6
                war.warPhase = 'tiebreaker';
            }
        } else {
            // Round 6 (final tiebreaker) → war always ends
            warOver = true;
        }

        if (warOver) {
            this.endWar(warId);
        } else {
            // Start next round after a brief pause
            var nextRoundTimeout = setTimeout(() => {
                this.startWarRound(warId);
                this.roundTimeouts.delete(warId);
            }, 60000); // 1 minute break between rounds
            this.roundTimeouts.set(warId, nextRoundTimeout);
        }

        this.safeEmit('war_round_ended', {
            warId: warId,
            round: currentRound,
            war: war
        });
    }

    /**
     * Process unit casualties based on war damage
     */
    processUnitCasualties(war, round) {
        // Calculate casualty percentage based on damage ratio
var totalDamage = round.damage.attacker + round.damage.defender;
        if (totalDamage === 0) return;

        // Determine casualty multipliers from advantages
var attritionVictim = war.nextRoundAttrition; // 'attacker' | 'defender' | null
var fortificationActive = war.nextRoundFortification === true;

        // Process attacker casualties - per-nation based on damage received
        war.sides.attacker.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation || !nation.militaryUnits) return;
var stats = war.participantStats.get(nationId);
var damageReceived = stats ? stats.damageReceived : 0;
var casualtyPercent = Math.min(0.25, damageReceived / totalDamage * 0.5);

            // Attrition: ×2 casualties for victim side
            if (attritionVictim === 'attacker') {
                casualtyPercent *= 2;
            }
            // Fortification: ×0.5 casualties for both sides
            if (fortificationActive) {
                casualtyPercent *= 0.5;
            }

            this.applyCasualtiesToNation(war, nationId, casualtyPercent);
        });

        // Process defender casualties - per-nation based on damage received
        war.sides.defender.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation || !nation.militaryUnits) return;
var stats = war.participantStats.get(nationId);
var damageReceived = stats ? stats.damageReceived : 0;
var casualtyPercent = Math.min(0.25, damageReceived / totalDamage * 0.5);

            // Attrition: ×2 casualties for victim side
            if (attritionVictim === 'defender') {
                casualtyPercent *= 2;
            }
            // Fortification: ×0.5 casualties for both sides
            if (fortificationActive) {
                casualtyPercent *= 0.5;
            }

            this.applyCasualtiesToNation(war, nationId, casualtyPercent);
        });
    }

    /**
     * Evaluate per-nation User Statuses at end of round.
     * Table Turner: dealt damage while side went from losing→winning
     * Damage Leader: most damage on side
     * Scavenger: most loot gained on side
     */
    evaluateUserStatuses(war, currentRound) {
var attDmg = currentRound.damage.attacker || 0;
var defDmg = currentRound.damage.defender || 0;

        // --- Table Turner: side went from losing to winning ---
        // Determine if each side was losing at start of round vs winning at end
        // We track this via roundsWon: a side that was behind in roundsWon before this round
        // but ahead after this round has "turned the tables"
var prevAttackerRounds = war.sides.attacker.roundsWon - (currentRound.winner === 'attacker' ? 1 : 0);
var prevDefenderRounds = war.sides.defender.roundsWon - (currentRound.winner === 'defender' ? 1 : 0);

        // Attacker side was losing before this round if prevAttackerRounds < prevDefenderRounds
var attackerWasLosing = prevAttackerRounds < prevDefenderRounds;
        // Attacker is winning after this round if they have more roundsWon
var attackerIsWinning = war.sides.attacker.roundsWon > war.sides.defender.roundsWon;
var defenderWasLosing = prevDefenderRounds < prevAttackerRounds;
var defenderIsWinning = war.sides.defender.roundsWon > war.sides.attacker.roundsWon;

        // Grant Table Turner to nations on the side that turned the tables
        if (attackerWasLosing && attackerIsWinning) {
            war.sides.attacker.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
                if (stats && stats.roundDamage > 0) {
                    stats.userStatuses.tableTurner = true;
                }
            });
        }
        if (defenderWasLosing && defenderIsWinning) {
            war.sides.defender.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
                if (stats && stats.roundDamage > 0) {
                    stats.userStatuses.tableTurner = true;
                }
            });
        }

        // --- Damage Leader: most damage on each side ---
        this.evaluateDamageLeader(war, 'attacker');
        this.evaluateDamageLeader(war, 'defender');

        // --- Scavenger: most loot gained on each side ---
        this.evaluateScavenger(war, 'attacker');
        this.evaluateScavenger(war, 'defender');
    }

    evaluateDamageLeader(war, side) {
var sideData = war.sides[side];
var maxDamage = -1;
var maxNationId = null;
var tie = false;

        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (!stats) return;
            if (stats.roundDamage > maxDamage) {
                maxDamage = stats.roundDamage;
                maxNationId = nationId;
                tie = false;
            } else if (stats.roundDamage === maxDamage && maxNationId !== null) {
                tie = true;
            }
        });

        // Reset all damageLeader on this side first
        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.damageLeader = false;
            }
        });

        // Grant to sole leader (no tie)
        if (maxNationId !== null && !tie) {
var stats = war.participantStats.get(maxNationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.damageLeader = true;
            }
        }
    }

    evaluateScavenger(war, side) {
var sideData = war.sides[side];
var maxLoot = -1;
var maxNationId = null;
var tie = false;

        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (!stats) return;
            if (stats.roundLootGained > maxLoot) {
                maxLoot = stats.roundLootGained;
                maxNationId = nationId;
                tie = false;
            } else if (stats.roundLootGained === maxLoot && maxNationId !== null) {
                tie = true;
            }
        });

        // Reset all scavenger on this side first
        sideData.nations.forEach(nationId => {
var stats = war.participantStats.get(nationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.scavenger = false;
            }
        });

        // Grant to sole leader (no tie)
        if (maxNationId !== null && !tie) {
var stats = war.participantStats.get(maxNationId);
            if (stats && stats.userStatuses) {
                stats.userStatuses.scavenger = true;
            }
        }
    }

    /**
     * Apply casualties to a single nation via MilitaryUnit entity and Population System
     */
    applyCasualtiesToNation(war, nationId, casualtyPercent) {
var nation = this.getNationById(nationId);
        if (!nation || !nation.militaryUnits) return;
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];
var sideKey = this.getAttackerSide(war, nationId) || 'attacker';
var side = war.sides[sideKey];

        unitTypes.forEach(unitType => {
var currentUnits = nation.militaryUnits[unitType] || 0;
            if (currentUnits === 0) return;
var casualties = Math.floor(currentUnits * casualtyPercent);
            if (casualties > 0) {
                // Apply soldier loss reduction from Military Recovery wonder
var actualCasualties = casualties;
                if (unitType === 'soldiers' && nation.wonderEffects?.soldierLossReduction) {
                    actualCasualties = Math.floor(casualties * (1 - nation.wonderEffects.soldierLossReduction));
                    console.log(`Soldier casualties reduced from ${casualties} to ${actualCasualties} by Military Recovery wonder`);
                }

                // Update MilitaryUnit entity (truth source for units)
var unitEntity = side?.militaryUnitEntities?.get(unitType);
                if (unitEntity) {
                    unitEntity.takeCasualties(actualCasualties);
                }

                // Record combat deaths in Population System (truth source for population)
                if (window.PopulationSystem && actualCasualties > 0) {
                    window.PopulationSystem.recordMilitaryCombatDeaths(actualCasualties, unitType);
                }

                // Update war statistics
var stats = war.participantStats.get(nationId);
                if (stats) {
                    if (!stats.unitsLost[unitType]) {
                        stats.unitsLost[unitType] = 0;
                    }
                    stats.unitsLost[unitType] += actualCasualties;
                }

                // Update side unit summary to reflect casualties
                if (side && side.units) {
                    side.units[unitType] = Math.max(0, (side.units[unitType] || 0) - actualCasualties);
                }

                // Process resource recovery for destroyed tanks, aircraft, and ships
                if (['tanks', 'aircraft', 'ships'].includes(unitType)) {
                    this.processResourceRecovery(nation, unitType, actualCasualties);
                }
            }
        });

        // Update military strength after casualties
        if (nation.updateMilitaryStrength) {
            nation.updateMilitaryStrength();
        }
    }

    /**
     * Apply casualties to a war side via MilitaryUnit entities and Population System
     */
    applyCasualties(war, side, casualtyPercent) {
var unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];

        side.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation || !nation.militaryUnits) return;

            unitTypes.forEach(unitType => {
var currentUnits = nation.militaryUnits[unitType] || 0;
                if (currentUnits === 0) return;
var casualties = Math.floor(currentUnits * casualtyPercent);
                if (casualties > 0) {
                    // Apply soldier loss reduction from Military Recovery wonder
var actualCasualties = casualties;
                    if (unitType === 'soldiers' && nation.wonderEffects?.soldierLossReduction) {
                        actualCasualties = Math.floor(casualties * (1 - nation.wonderEffects.soldierLossReduction));
                        console.log(`Soldier casualties reduced from ${casualties} to ${actualCasualties} by Military Recovery wonder`);
                    }

                    // Update MilitaryUnit entity (truth source for units)
var sideKey = side === war.sides.attacker ? 'attacker' : 'defender';
var unitEntity = war.sides[sideKey]?.militaryUnitEntities?.get(unitType);
                    if (unitEntity) {
                        unitEntity.takeCasualties(actualCasualties);
                    }

                    // Record combat deaths in Population System (truth source for population)
                    if (window.PopulationSystem && actualCasualties > 0) {
                        window.PopulationSystem.recordMilitaryCombatDeaths(actualCasualties, unitType);
                    }

                    // Track units killed by the opposing side (whoever is applying these casualties)
var opposingSideKey = side === war.sides.attacker ? 'defender' : 'attacker';
                    war.sides[opposingSideKey].nations.forEach(opposingNationId => {
var opposingStats = war.participantStats.get(opposingNationId);
                        if (opposingStats) {
                            if (!opposingStats.unitsKilled[unitType]) {
                                opposingStats.unitsKilled[unitType] = 0;
                            }
                            opposingStats.unitsKilled[unitType] += actualCasualties;
                        }
                    });

                    // Process resource recovery for destroyed tanks, aircraft, and ships
                    if (['tanks', 'aircraft', 'ships'].includes(unitType)) {
                        this.processResourceRecovery(nation, unitType, actualCasualties);
                    }

                    // Update war statistics
var stats = war.participantStats.get(nationId);
                    if (stats) {
                        if (!stats.unitsLost[unitType]) {
                            stats.unitsLost[unitType] = 0;
                        }
                        stats.unitsLost[unitType] += actualCasualties;
                    }

                    // Update side unit summary to reflect casualties (prevent drift)
                    if (side.units) {
                        side.units[unitType] = Math.max(0, (side.units[unitType] || 0) - actualCasualties);
                    }
                }
            });

            // Update military strength after casualties
            if (nation.updateMilitaryStrength) {
                nation.updateMilitaryStrength();
            }
        });
    }

    /**
     * Process resource recovery from destroyed military units
     */
    processResourceRecovery(nation, unitType, destroyedCount) {
        // Check if nation has Military Salvage projects
var salvageProjects = nation.projects?.militarySalvage || 0;
        if (salvageProjects === 0) return;

        // Base recovery rate from Military Salvage projects (9% per project)
var recoveryRate = nation.projectEffects?.militarySalvageRate || 0;

        // Check if Military Recovery wonder doubles the rate
        if (nation.wonderEffects?.militaryRecoveryEnabled && nation.wonderEffects?.enhancedSalvageRate) {
            recoveryRate = nation.wonderEffects.enhancedSalvageRate;
        }

        if (recoveryRate === 0) return;

        // Resources removed - money-only economy, no resource recovery
        return;
    }

    /**
     * End war and determine overall winner
     */
    endWar(warId) {
var war = this.activeWars.get(warId);
        if (!war) return;

        war.status = 'ended';
        war.endTime = Date.now();

        // Zero all counter pool entries on war end (units are destroyed, not returned)
        war.counterUnits = war.counterUnits || {};
        const allParticipants = new Set([
            ...(war.sides.attacker.nations || []),
            ...(war.sides.defender.nations || [])
        ]);
        for (const nationId of allParticipants) {
            if (war.counterUnits[nationId]) {
                for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
                    war.counterUnits[nationId][type] = 0;
                }
            }
        }

        // Determine war winner
var warWinner = null;
        if (war.sides.attacker.roundsWon > war.sides.defender.roundsWon) {
            warWinner = 'attacker';
        } else if (war.sides.defender.roundsWon > war.sides.attacker.roundsWon) {
            warWinner = 'defender';
        } else {
            warWinner = 'draw';
        }

        war.winner = warWinner;

        // Relic: Relic Liberation — winner takes a relic from loser
        if (war.casusBelliId === 'relic_liberation' && warWinner !== 'draw') {
var winnerSide = warWinner;
var winnerNations = war.sides[winnerSide].nations;
var loserNations = war.sides[winnerSide === 'attacker' ? 'defender' : 'attacker'].nations;
var winnerNation = winnerNations[0] && this.getNationById(winnerNations[0]);
var loserNation = loserNations[0] && this.getNationById(loserNations[0]);

            if (winnerNation && loserNation && window.relicSystem) {
                // Determine which relic to take: named in war.reason, or random from loser
var targetRelicId = null;
                if (war.reason) {
var heldRelic = loserNation.relics?.find(r => {
var def = window.RelicSystem?.getRelic?.(r.relicId);
                        return def && def.name.toLowerCase().includes(war.reason.toLowerCase());
                    });
                    if (heldRelic) targetRelicId = heldRelic.relicId;
                }
                if (!targetRelicId && loserNation.relics && loserNation.relics.length > 0) {
var random = loserNation.relics[Math.floor(Math.random() * loserNation.relics.length)];
                    targetRelicId = random.relicId;
                }

                if (targetRelicId && winnerNation.relics && winnerNation.relics.length < 2) {
                    window.relicSystem.transferRelic(loserNation, winnerNation, targetRelicId, { state: { day: war.round || 0 } });
                }
            }
        }

        // Enforce treaty obligations - apply penalties for unfulfilled obligations
        this.enforceTreatyObligations(war);

        // Calculate war reparations using WarTermsSystem formulas
var cbId = war.casusBelliId || 'general_dispute';
var wtId = war.warType || 'nation';
var reparations = this.calculateWarReparations(war, warWinner, cbId, wtId);

        // Process war rewards and penalties (reparations already applied via peace terms or here)
        this.processWarOutcome(war, reparations);

        // Archive war to historicalWars (permanent record)
        this.archiveWar(war);

        // Clear round timeout for this war
        if (this.roundTimeouts.has(warId)) {
            clearTimeout(this.roundTimeouts.get(warId));
            this.roundTimeouts.delete(warId);
        }

        // Remove war from active wars after a delay (for viewing results)
var cleanupTimeout = setTimeout(() => {
            this.activeWars.delete(warId);
            this.roundTimeouts.delete(warId);
        }, 24 * 60 * 60 * 1000); // Keep for 24 hours
        this.roundTimeouts.set(warId + '_cleanup', cleanupTimeout);

        this.safeEmit('war_ended', {
            warId: warId,
            war: war,
            winner: warWinner,
            reparations: reparations
        });

        console.log(`War ${warId} ended. Winner: ${warWinner}`);
    }

    /**
     * Enforce treaty obligations at war end - apply penalties for unfulfilled obligations.
     * Penalties: relationship damage with treaty partner, cash penalty based on treaty type.
     */
    enforceTreatyObligations(war) {
var diplomacySystem = window.DiplomacySystem;
        if (!diplomacySystem) return;

        war.treatyObligations.forEach((obligation, obligatedAllianceId) => {
            if (obligation.fulfilled) return;
var obligationAlliance = this.getAllianceById(obligatedAllianceId);
            if (!obligationAlliance) return;

            // Determine which side the obligated alliance was on
var obligatedSide = obligation.side; // 'attacker' or 'defender'

            // Get all nations from the obligated alliance that were in the war
var allianceNationsInWar = war.sides[obligatedSide]?.nations.filter(nationId => {
var nation = this.getNationById(nationId);
                return nation && nation.allianceId === obligatedAllianceId;
            }) || [];

            // Apply penalty to each member nation of the obligated alliance
            allianceNationsInWar.forEach(nationId => {
var nation = this.getNationById(nationId);
var player = this.getPlayerByNationId(nationId);
                if (!nation || !player) return;

                // Cash penalty based on treaty type
var cashPenalty = 0;
                switch (obligation.type) {
                    case 'protectorate':
                    case 'extension':
                        cashPenalty = 500000; // $500K
                        break;
                    case 'mutual_defense':
                    case 'mutual_aggression':
                        cashPenalty = 250000; // $250K
                        break;
                    case 'optional_defense':
                    case 'optional_aggression':
                        cashPenalty = 100000; // $100K
                        break;
                    default:
                        cashPenalty = 50000; // $50K default
                        break;
                }

                if (cashPenalty > 0 && nation.money !== undefined) {
                    nation.money = Math.max(0, (nation.money || 0) - cashPenalty);
                }

                // Happiness penalty for failing treaty obligation
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessReduction',
                        amount: 10,
                        turnsRemaining: 72, // 3 days
                        description: `Failed treaty obligation: ${obligation.type}`
                    });
                }

            // Damage relationship with treaty partner alliance members
var partnerAllianceId = obligation.partnerAllianceId;
var partnerAlliance = this.getAllianceById(partnerAllianceId);
            if (partnerAlliance && partnerAlliance.members) {
                partnerAlliance.members.forEach(partnerNationId => {
                    if (partnerNationId === nationId) return;
                    // Damage relationship: friend -> neutral, foe/nemesis stays
var diplomacy = diplomacySystem?.nationDiplomacy?.get(nationId);
                    if (diplomacy && diplomacy.relationships) {
var rel = diplomacySystem.getRelationship(nationId, partnerNationId);
                        if (rel === 'friend') {
var idx = diplomacy.relationships.friends.indexOf(partnerNationId);
                            if (idx >= 0) diplomacy.relationships.friends.splice(idx, 1);
                        } else if (rel === 'bestFriend') {
                            diplomacy.relationships.bestFriend = null;
                        }
                    }
                });
            }

                console.log(`Treaty obligation penalty applied to ${nation.name}: -$${cashPenalty} for unfulfilled ${obligation.type}`);
            });
        });
    }

    /**
     * Calculate war reparations using WarTermsSystem formulas
     * Based on damage dealt, casus belli, and war type modifiers
     */
    calculateWarReparations(war, warWinner, casusBelliId, warTypeId) {
        if (!warWinner || warWinner === 'draw') return null;
var winners = war.sides[warWinner].nations;
var losers = war.sides[warWinner === 'attacker' ? 'defender' : 'attacker'].nations;

        // Calculate total damage dealt by winners and damage received by losers
var totalWinnerDamage = 0;
var totalLoserInfraLost = 0;
var totalLoserUnitsLost = 0;

        losers.forEach(loserId => {
var loserStats = war.participantStats.get(loserId);
            if (loserStats) {
                totalLoserInfraLost += loserStats.infraReceived || 0;
                Object.values(loserStats.unitsLost || {}).forEach(count => {
                    totalLoserUnitsLost += count;
                });
            }
        });

        winners.forEach(winnerId => {
var winnerStats = war.participantStats.get(winnerId);
            if (winnerStats) {
                totalWinnerDamage += winnerStats.damage || 0;
            }
        });

        // Use WarTermsSystem for cash reparation calculation
var cashReparation = this.warTermsSystem.calculateCashReparations(
            totalWinnerDamage,
            casusBelliId,
            warTypeId
        );

        // Build reparations object
var reparations = {
            warWinner: warWinner,
            winnerNations: winners,
            loserNations: losers,
            totalReparationAmount: cashReparation,
            perWinner: {},
            perLoser: {},
            casusBelliId: casusBelliId,
            warTypeId: warTypeId
        };

        // Split among winners proportionally to damage dealt
        winners.forEach(winnerId => {
var winnerStats = war.participantStats.get(winnerId);
var winnerDamage = winnerStats ? winnerStats.damage : 0;
var winnerShare = totalWinnerDamage > 0
                ? Math.floor(cashReparation * (winnerDamage / totalWinnerDamage))
                : 0;

            reparations.perWinner[winnerId] = {
                damageDealt: winnerDamage,
                reparationAmount: winnerShare
            };
        });

        // Split among losers proportionally to damage received
        losers.forEach(loserId => {
var loserStats = war.participantStats.get(loserId);
var loserDamage = loserStats ? loserStats.damageReceived : 0;
var loserShare = totalLoserUnitsLost > 0
                ? Math.floor(cashReparation * (loserDamage / totalLoserUnitsLost))
                : 0;

            reparations.perLoser[loserId] = {
                damageReceived: loserDamage,
                reparationAmount: loserShare
            };
        });

        return reparations;
    }

    /**
     * Archive a completed war to historicalWars for permanent record
     */
    archiveWar(war) {
var archiveEntry = {
            id: war.id,
            warType: war.warType,
            solo: war.solo,
            reason: war.reason,
            startTime: war.startTime,
            endTime: war.endTime,
            status: war.status,
            winner: war.winner,
            originalAttacker: war.originalAttacker,
            originalDefender: war.originalDefender,
            rounds: war.rounds,
            totalAttacks: war.totalAttacks,
            sides: {
                attacker: {
                    nations: [...war.sides.attacker.nations],
                    alliances: Array.from(war.sides.attacker.alliances),
                    totalDamage: war.sides.attacker.totalDamage,
                    totalDamageReceived: war.sides.attacker.totalDamageReceived || 0,
                    totalLootGained: war.sides.attacker.totalLootGained || 0,
                    totalLootLost: war.sides.attacker.totalLootLost || 0,
                    roundsWon: war.sides.attacker.roundsWon,
                    damageRankings: Array.from(war.sides.attacker.damageRankings.entries()),
                    damageReceivedRankings: Array.from(war.sides.attacker.damageReceivedRankings.entries()),
                    allianceRankings: Array.from(war.sides.attacker.allianceRankings.entries()),
                    missilesFired: war.sides.attacker.missilesFired,
                    nukesFired: war.sides.attacker.nukesFired,
                    spyOperations: Array.from(war.sides.attacker.spyOperations.entries())
                },
                defender: {
                    nations: [...war.sides.defender.nations],
                    alliances: Array.from(war.sides.defender.alliances),
                    totalDamage: war.sides.defender.totalDamage,
                    totalDamageReceived: war.sides.defender.totalDamageReceived || 0,
                    totalLootGained: war.sides.defender.totalLootGained || 0,
                    totalLootLost: war.sides.defender.totalLootLost || 0,
                    roundsWon: war.sides.defender.roundsWon,
                    damageRankings: Array.from(war.sides.defender.damageRankings.entries()),
                    damageReceivedRankings: Array.from(war.sides.defender.damageReceivedRankings.entries()),
                    allianceRankings: Array.from(war.sides.defender.allianceRankings.entries()),
                    missilesFired: war.sides.defender.missilesFired,
                    nukesFired: war.sides.defender.nukesFired,
                    spyOperations: Array.from(war.sides.defender.spyOperations.entries())
                }
            },
            participantStats: {},
            treatyObligations: Array.from(war.treatyObligations.entries())
        };

        // Copy participant stats (convert Maps to plain objects)
        war.participantStats.forEach((stats, nationId) => {
            archiveEntry.participantStats[nationId] = {
                attacks: stats.attacks,
                damage: stats.damage,
                damageReceived: stats.damageReceived,
                criticalHits: stats.criticalHits,
                blocks: stats.blocks,
                parries: stats.parries,
                unitsLost: { ...stats.unitsLost },
                unitsKilled: { ...stats.unitsKilled },
                infraDestroyed: stats.infraDestroyed,
                infraReceived: stats.infraReceived,
                lootGained: stats.lootGained,
                lootLost: stats.lootLost
            };
        });

        this.historicalWars.set(war.id, archiveEntry);

        // Update cumulative nation war stats
        this.updateCumulativeNationWarStats(archiveEntry);
    }

    /**
     * Update cumulative per-nation war statistics from an archived war
     */
    updateCumulativeNationWarStats(archivedWar) {
var allNationIds = [
            ...archivedWar.sides.attacker.nations,
            ...archivedWar.sides.defender.nations
        ];

        allNationIds.forEach(nationId => {
            if (!this.nationWarStats.has(nationId)) {
                this.nationWarStats.set(nationId, {
                    warsWon: 0,
                    warsLost: 0,
                    warsDraw: 0,
                    totalDamageDealt: 0,
                    totalDamageReceived: 0,
                    totalUnitsKilled: 0,
                    totalUnitsLost: 0,
                    totalInfraDestroyed: 0,
                    totalInfraReceived: 0,
                    totalLootGained: 0,
                    totalLootLost: 0,
                    totalAttacks: 0,
                    totalBattles: 0
                });
            }
var nationStats = this.nationWarStats.get(nationId);
var stats = archivedWar.participantStats[nationId];
var isAttacker = archivedWar.sides.attacker.nations.includes(nationId);

            nationStats.totalBattles++;

            if (archivedWar.winner === 'draw') {
                nationStats.warsDraw++;
            } else if (
                (archivedWar.winner === 'attacker' && isAttacker) ||
                (archivedWar.winner === 'defender' && !isAttacker)
            ) {
                nationStats.warsWon++;
            } else {
                nationStats.warsLost++;
            }

            if (stats) {
                nationStats.totalDamageDealt += stats.damage || 0;
                nationStats.totalDamageReceived += stats.damageReceived || 0;
                nationStats.totalUnitsKilled += Object.values(stats.unitsKilled || {}).reduce((a, b) => a + b, 0);
                nationStats.totalUnitsLost += Object.values(stats.unitsLost || {}).reduce((a, b) => a + b, 0);
                nationStats.totalInfraDestroyed += stats.infraDestroyed || 0;
                nationStats.totalInfraReceived += stats.infraReceived || 0;
                nationStats.totalLootGained += stats.lootGained || 0;
                nationStats.totalLootLost += stats.lootLost || 0;
                nationStats.totalAttacks += stats.attacks || 0;
            }
        });
    }

    /**
     * Process war outcome rewards and penalties (with reparations)
     */
    processWarOutcome(war, reparations) {
var winnerSide = war.winner;
        if (!winnerSide || winnerSide === 'draw') return;
var winners = war.sides[winnerSide].nations;
var losers = war.sides[winnerSide === 'attacker' ? 'defender' : 'attacker'].nations;

        // Process winners
        winners.forEach(nationId => {
var nation = this.getNationById(nationId);
var player = this.getPlayerByNationId(nationId);

            if (nation && player) {
                // Award experience for winning via XP Goals System
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarWin(1, { warId: war.id });
                } else {
                    player._awardExperience(1000, 'War Victory');
                }

                // Update statistics
                if (nation.statistics) {
                    nation.statistics.warsWon = (nation.statistics.warsWon || 0) + 1;
                }

                // Check awards for war win
                if (window.AwardSystem) {
                    window.AwardSystem.checkNationAwards(nation);
                }

                // Apply reparations loot
                if (reparations && reparations.perWinner[nationId]) {
var loot = reparations.perWinner[nationId].reparationAmount;
                    if (loot > 0) {
                        if (nation.currencyBalances) {
                            nation.currencyBalances.aurel = (nation.currencyBalances.aurel || 0) + loot;
                        } else {
                            nation.money = (nation.money || 0) + loot;
                        }
var stats = war.participantStats.get(nationId);
                        if (stats) {
                            stats.lootGained += loot;
                        }
                        war.sides[winnerSide].totalLootGained =
                            (war.sides[winnerSide].totalLootGained || 0) + loot;
                    }
                }

                // Happiness bonus for victory
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessBonus',
                        amount: 5,
                        turnsRemaining: 72, // 3 days
                        description: 'Victory celebration'
                    });
                }
            }
        });

        // Process losers
        losers.forEach(nationId => {
var nation = this.getNationById(nationId);
var player = this.getPlayerByNationId(nationId);

            if (nation && player) {
                // Award lesser experience for participation via XP Goals System
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardWarParticipate(1, { warId: war.id });
                } else {
                    player._awardExperience(250, 'War Participation');
                }

                // Update statistics
                if (nation.statistics) {
                    nation.statistics.warsLost = (nation.statistics.warsLost || 0) + 1;
                }

                // Check awards for war loss
                if (window.AwardSystem) {
                    window.AwardSystem.checkNationAwards(nation);
                }

                // Pay reparations
                if (reparations && reparations.perLoser[nationId]) {
var loot = reparations.perLoser[nationId].reparationAmount;
                    if (loot > 0) {
                        if (nation.currencyBalances) {
                            nation.currencyBalances.aurel = Math.max(0, (nation.currencyBalances.aurel || 0) - loot);
                        } else {
                            nation.money = Math.max(0, (nation.money || 0) - loot);
                        }
var stats = war.participantStats.get(nationId);
                        if (stats) {
                            stats.lootLost += loot;
                        }
var loserSide = winnerSide === 'attacker' ? 'defender' : 'attacker';
                        war.sides[loserSide].totalLootLost =
                            (war.sides[loserSide].totalLootLost || 0) + loot;
                    }
                }

                // Temporary happiness penalty
                if (nation.temporaryEffects) {
                    nation.temporaryEffects.push({
                        type: 'happinessReduction',
                        amount: 3,
                        turnsRemaining: 48, // 2 days
                        description: 'War defeat morale impact'
                    });
                }
            }
        });
    }

    /**
     * Sue for peace - initiate peace negotiations
     * Uses WarTermsSystem for casus belli compatibility validation
     */
    sueForPeace(warId, suingNationId, terms) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
        if (war.status !== 'active') {
            throw new Error('Cannot sue for peace in a non-active war');
        }
var suingNation = this.getNationById(suingNationId);
        if (!suingNation) {
            throw new Error('Suing nation not found');
        }
var suingSide = this.getAttackerSide(war, suingNationId);
        if (!suingSide) {
            throw new Error('Nation is not participating in this war');
        }

        // Validate peace terms via WarTermsSystem
        if (terms && terms.termTypeId) {
var validation = this.warTermsSystem.validatePeaceTerm(
                war,
                suingNationId,
                terms.termTypeId,
                terms.termValue
            );
            if (!validation.valid) {
                throw new Error(validation.error);
            }
        }

        // Initialize peace negotiation if not exists
        if (!war.peaceNegotiation) {
            war.peaceNegotiation = {
                initiatedBy: suingNationId,
                initiatedAt: Date.now(),
                terms: terms || {},
                offeredBy: null,
                acceptedBy: null,
                rejectedBy: null,
                status: 'pending' // pending, offered, accepted, rejected, expired
            };
        } else {
            // Update existing negotiation
            war.peaceNegotiation.initiatedBy = suingNationId;
            war.peaceNegotiation.initiatedAt = Date.now();
            war.peaceNegotiation.terms = terms || {};
            war.peaceNegotiation.status = 'pending';
        }

        this.safeEmit('peace_sued', {
            warId: warId,
            suingNationId: suingNationId,
            suingNation: suingNation,
            terms: terms || {}
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Offer peace terms - formal offer from one side to the other
     * Uses WarTermsSystem for validation
     */
    offerPeaceTerms(warId, offeringNationId, terms) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
        if (war.status !== 'active') {
            throw new Error('Cannot offer terms in a non-active war');
        }
var offeringNation = this.getNationById(offeringNationId);
        if (!offeringNation) {
            throw new Error('Offering nation not found');
        }
var offeringSide = this.getAttackerSide(war, offeringNationId);
        if (!offeringSide) {
            throw new Error('Nation is not participating in this war');
        }

        // Validate peace terms via WarTermsSystem
        if (terms && terms.termTypeId) {
var validation = this.warTermsSystem.validatePeaceTerm(
                war,
                offeringNationId,
                terms.termTypeId,
                terms.termValue
            );
            if (!validation.valid) {
                throw new Error(validation.error);
            }
        }

        war.peaceNegotiation = war.peaceNegotiation || {};
        war.peaceNegotiation.offeredBy = offeringNationId;
        war.peaceNegotiation.offeredAt = Date.now();
        war.peaceNegotiation.terms = terms || {};
        war.peaceNegotiation.status = 'offered';

        this.safeEmit('peace_terms_offered', {
            warId: warId,
            offeringNationId: offeringNationId,
            offeringNation: offeringNation,
            terms: terms || {}
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Accept peace terms - end war with agreed terms
     * Uses WarTermsSystem to apply terms (cash, tech, land, peace length)
     */
    acceptPeaceTerms(warId, acceptingNationId) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
var acceptingNation = this.getNationById(acceptingNationId);
        if (!acceptingNation) {
            throw new Error('Accepting nation not found');
        }
var acceptingSide = this.getAttackerSide(war, acceptingNationId);
        if (!acceptingSide) {
            throw new Error('Nation is not participating in this war');
        }

        if (!war.peaceNegotiation || war.peaceNegotiation.status !== 'offered') {
            throw new Error('No peace terms have been offered to accept');
        }

        // Apply terms via WarTermsSystem (truth source for peace mechanics)
var economySystem = window.EconomySystem;
var applyResult = this.warTermsSystem.applyPeaceTerms(
            war,
            war.peaceNegotiation.terms,
            economySystem
        );

        if (!applyResult.applied) {
            throw new Error(applyResult.error || 'Failed to apply peace terms');
        }

        war.peaceNegotiation.acceptedBy = acceptingNationId;
        war.peaceNegotiation.acceptedAt = Date.now();
        war.peaceNegotiation.status = 'accepted';
        war.peaceNegotiation.appliedEffects = applyResult.effects;

        // End the war
        war.winner = acceptingSide === 'attacker' ? 'defender' : 'attacker';
        this.endWar(warId);

        this.safeEmit('peace_terms_accepted', {
            warId: warId,
            acceptingNationId: acceptingNationId,
            acceptingNation: acceptingNation,
            terms: war.peaceNegotiation.terms,
            effects: applyResult.effects
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Reject peace terms
     */
    rejectPeaceTerms(warId, rejectingNationId) {
var war = this.activeWars.get(warId);
        if (!war) {
            throw new Error('War not found');
        }
var rejectingNation = this.getNationById(rejectingNationId);
        if (!rejectingNation) {
            throw new Error('Rejecting nation not found');
        }
var rejectingSide = this.getAttackerSide(war, rejectingNationId);
        if (!rejectingSide) {
            throw new Error('Nation is not participating in this war');
        }

        if (!war.peaceNegotiation || war.peaceNegotiation.status !== 'offered') {
            throw new Error('No peace terms have been offered to reject');
        }

        war.peaceNegotiation.rejectedBy = rejectingNationId;
        war.peaceNegotiation.rejectedAt = Date.now();
        war.peaceNegotiation.status = 'rejected';

        this.safeEmit('peace_terms_rejected', {
            warId: warId,
            rejectingNationId: rejectingNationId,
            rejectingNation: rejectingNation
        });

        return {
            warId: warId,
            peaceNegotiation: war.peaceNegotiation
        };
    }

    /**
     * Apply accepted peace terms to nations (delegated to WarTermsSystem)
     * Kept for backward compatibility - delegates to WarTermsSystem.applyPeaceTerms
     */
    applyPeaceTerms(war, terms, economySystem = null) {
        return this.warTermsSystem.applyPeaceTerms(war, terms, economySystem || window.EconomySystem);
    }

    /**
     * Get historical wars archive
     */
    getHistoricalWars() {
        return Array.from(this.historicalWars.values());
    }

    /**
     * Get a specific historical war by ID
     */
    getHistoricalWar(warId) {
        return this.historicalWars.get(warId);
    }

    /**
     * Get war history for a specific nation (both active and historical)
     */
    getNationWarHistory(nationId) {
var activeWars = this.getWarsForNation(nationId);
var historicalWars = Array.from(this.historicalWars.values()).filter(war =>
            war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId)
        );

        return {
            active: activeWars,
            historical: historicalWars,
            cumulativeStats: this.getCumulativeNationWarStats(nationId)
        };
    }

    /**
     * Get cumulative war statistics for a nation across all wars
     */
    getCumulativeNationWarStats(nationId) {
        return this.nationWarStats.get(nationId) || {
            warsWon: 0,
            warsLost: 0,
            warsDraw: 0,
            totalDamageDealt: 0,
            totalDamageReceived: 0,
            totalUnitsKilled: 0,
            totalUnitsLost: 0,
            totalInfraDestroyed: 0,
            totalInfraReceived: 0,
            totalLootGained: 0,
            totalLootLost: 0,
            totalAttacks: 0,
            totalBattles: 0
        };
    }

    /**
     * Get comprehensive war summary for a war
     */
    getWarSummary(warId) {
var war = this.activeWars.get(warId) || this.historicalWars.get(warId);
        if (!war) return null;
var summary = {
            id: war.id,
            warType: war.warType,
            solo: war.solo,
            reason: war.reason,
            status: war.status,
            winner: war.winner,
            startTime: war.startTime,
            endTime: war.endTime,
            totalAttacks: war.totalAttacks,
            originalAttacker: war.originalAttacker,
            originalDefender: war.originalDefender,
            sides: {
                attacker: {
                    nations: war.sides.attacker.nations,
                    totalDamage: war.sides.attacker.totalDamage,
                    totalDamageReceived: war.sides.attacker.totalDamageReceived || 0,
                    totalLootGained: war.sides.attacker.totalLootGained || 0,
                    totalLootLost: war.sides.attacker.totalLootLost || 0,
                    roundsWon: war.sides.attacker.roundsWon,
                    damageRankings: war.sides.attacker.nationRankingsSorted || [],
                    allianceRankings: war.sides.attacker.allianceRankingsSorted || []
                },
                defender: {
                    nations: war.sides.defender.nations,
                    totalDamage: war.sides.defender.totalDamage,
                    totalDamageReceived: war.sides.defender.totalDamageReceived || 0,
                    totalLootGained: war.sides.defender.totalLootGained || 0,
                    totalLootLost: war.sides.defender.totalLootLost || 0,
                    roundsWon: war.sides.defender.roundsWon,
                    damageRankings: war.sides.defender.nationRankingsSorted || [],
                    allianceRankings: war.sides.defender.allianceRankingsSorted || []
                }
            },
            participantStats: {},
            peaceNegotiation: war.peaceNegotiation || null
        };

        // Copy participant stats
        if (war.participantStats) {
            war.participantStats.forEach((stats, nationId) => {
                summary.participantStats[nationId] = {
                    attacks: stats.attacks,
                    damage: stats.damage,
                    damageReceived: stats.damageReceived,
                    criticalHits: stats.criticalHits,
                    blocks: stats.blocks,
                    parries: stats.parries,
                    unitsLost: { ...stats.unitsLost },
                    unitsKilled: { ...stats.unitsKilled },
                    infraDestroyed: stats.infraDestroyed,
                    infraReceived: stats.infraReceived,
                    lootGained: stats.lootGained,
                    lootLost: stats.lootLost
                };
            });
        }

        return summary;
    }

    /**
     * Process energy regeneration for all players
     */
    /**
     * Utility functions
     */
    getNationById(nationId) {
        // Try window.Nation first (single player active nation)
        if (window.Nation && window.Nation.id === nationId) {
            return window.Nation;
        }

        // Try DataManager currentPlayer nations (multi-nation support)
        if (window.DataManager && window.DataManager.currentPlayer) {
var nations = window.DataManager.currentPlayer.nations || [];
var found = nations.find(n => n.id === nationId);
            if (found) return found;
        }

        // Try DataManager directly
        if (window.DataManager && window.DataManager.nations) {
var found = window.DataManager.nations.find(n => n.id === nationId);
            if (found) return found;
        }

        // Try GameEngine currentNation
        if (window.GameEngine && window.GameEngine.currentNation && window.GameEngine.currentNation.id === nationId) {
            return window.GameEngine.currentNation;
        }

        // Try GameEngine nations map
        if (window.GameEngine && window.GameEngine.nations) {
var found = window.GameEngine.nations[nationId];
            if (found) return found;
        }

        return null;
    }

    getPlayerByNationId(nationId) {
        // Single player: return global Player if nation matches
        if (window.Player && window.Nation && window.Nation.id === nationId) {
            return window.Player;
        }

        // Multiplayer: look up player by nation ID via DataManager
        if (window.DataManager && window.DataManager.currentPlayer) {
var player = window.DataManager.currentPlayer;
            if (player.id === nationId || (player.nationId === nationId)) {
                return player;
            }
        }

        // Try GameEngine players map
        if (window.GameEngine && window.GameEngine.players) {
var player = window.GameEngine.players[nationId] || window.GameEngine.players.find(p => p.nationId === nationId);
            if (player) return player;
        }

        return null;
    }

    getNationMilitaryUnits(nation) {
        return {
            soldiers: nation.militaryUnits?.soldiers || 0,
            tanks: nation.militaryUnits?.tanks || 0,
            aircraft: nation.militaryUnits?.aircraft || 0,
            ships: nation.militaryUnits?.ships || 0,
            spies: nation.militaryUnits?.spies || 0,
            missiles: nation.militaryUnits?.missiles || 0,
            nukes: nation.militaryUnits?.nukes || 0
        };
    }

    addUnitsToSide(side, units) {
        if (!side.units) {
            side.units = {
                soldiers: 0, tanks: 0, aircraft: 0, ships: 0,
                spies: 0, missiles: 0, nukes: 0
            };
        }

        Object.keys(units).forEach(unitType => {
            side.units[unitType] += units[unitType];
        });
    }

    addUnitEntitiesToSide(side, unitEntities) {
        if (!side.militaryUnitEntities) {
            side.militaryUnitEntities = new Map();
        }

        unitEntities.forEach((entity, type) => {
var existing = side.militaryUnitEntities.get(type);
            if (existing) {
                existing.quantity += entity.quantity;
            } else {
                side.militaryUnitEntities.set(type, entity);
            }
        });
    }

    hasAvailableOffensiveSlots(nation) {
var maxOffensiveWars = 2; // Base capacity

        // Command Centers increase war capacity
        if (nation.projectEffects?.offensiveWarSlots) {
            maxOffensiveWars = nation.projectEffects.offensiveWarSlots;
        }

        // Count current offensive wars (wars where this nation is attacking)
var currentOffensiveWars = 0;
        this.activeWars.forEach(war => {
            if (war.status === 'active' && war.sides.attacker.nations.includes(nation.id)) {
                currentOffensiveWars++;
            }
        });

        return currentOffensiveWars < maxOffensiveWars;
    }

    hasAvailableDefensiveSlots(nation) {
var maxDefensiveWars = 2; // Base capacity

        // Command Centers increase war capacity
        if (nation.projectEffects?.defensiveWarSlots) {
            maxDefensiveWars = nation.projectEffects.defensiveWarSlots;
        }

        // Count current defensive wars (wars where this nation is defending)
var currentDefensiveWars = 0;
        this.activeWars.forEach(war => {
            if (war.status === 'active' && war.sides.defender.nations.includes(nation.id)) {
                currentDefensiveWars++;
            }
        });

        return currentDefensiveWars < maxDefensiveWars;
    }

    // Legacy function for compatibility - checks both offensive and defensive slots
    hasAvailableWarSlots(nation) {
        return this.hasAvailableOffensiveSlots(nation) || this.hasAvailableDefensiveSlots(nation);
    }

    areNationsAtWar(nationId1, nationId2) {
        for (let war of this.activeWars.values()) {
var attackerHasNation1 = war.sides.attacker.nations.includes(nationId1);
var attackerHasNation2 = war.sides.attacker.nations.includes(nationId2);
var defenderHasNation1 = war.sides.defender.nations.includes(nationId1);
var defenderHasNation2 = war.sides.defender.nations.includes(nationId2);

            // Check if they're on opposite sides
            if ((attackerHasNation1 && defenderHasNation2) ||
                (attackerHasNation2 && defenderHasNation1)) {
                return true;
            }
        }
        return false;
    }

    getAttackerSide(war, nationId) {
        if (war.sides.attacker.nations.includes(nationId)) {
            return 'attacker';
        } else if (war.sides.defender.nations.includes(nationId)) {
            return 'defender';
        }
        return null;
    }

    getWarByNationId(nationId) {
        for (let war of this.activeWars.values()) {
            if (war.sides.attacker.nations.includes(nationId) ||
                war.sides.defender.nations.includes(nationId)) {
                return war;
            }
        }
        return null;
    }

    updateWarStatistics(war, nationId, attackData) {
var stats = war.participantStats.get(nationId);
        if (stats) {
            stats.attacks++;
            stats.damage += attackData.damage;
            if (attackData.damageReceived) {
                stats.damageReceived += attackData.damageReceived;
            }
            if (attackData.isCritical) {
                stats.criticalHits++;
            }
            if (attackData.infraDestroyed) {
                stats.infraDestroyed += attackData.infraDestroyed;
            }
            if (attackData.unitsKilled) {
                Object.keys(attackData.unitsKilled).forEach(unitType => {
                    if (!stats.unitsKilled[unitType]) {
                        stats.unitsKilled[unitType] = 0;
                    }
                    stats.unitsKilled[unitType] += attackData.unitsKilled[unitType];
                });
            }
        }

        war.totalAttacks++;
    }

    /**
     * Get all active wars
     */
    getActiveWars() {
        return Array.from(this.activeWars.values());
    }

    /**
     * Get war by ID
     */
    getWar(warId) {
        return this.activeWars.get(warId);
    }

    /**
     * Get wars involving a specific nation
     */
    getWarsForNation(nationId) {
        return this.getActiveWars().filter(war =>
            war.sides.attacker.nations.includes(nationId) ||
            war.sides.defender.nations.includes(nationId)
        );
    }

    /**
     * Get war statistics for a nation (active wars + cumulative historical)
     */
    getWarStats(nationId) {
var activeStats = {
            totalWars: 0,
            activeWars: 0,
            totalAttacks: 0,
            totalDamage: 0,
            criticalHits: 0,
            blocks: 0,
            parries: 0,
            unitsLost: {}
        };

        this.activeWars.forEach(war => {
var participantStats = war.participantStats.get(nationId);
            if (participantStats) {
                activeStats.totalWars++;
                if (war.status === 'active') {
                    activeStats.activeWars++;
                }
                activeStats.totalAttacks += participantStats.attacks;
                activeStats.totalDamage += participantStats.damage;
                activeStats.criticalHits += participantStats.criticalHits;
                activeStats.blocks += participantStats.blocks;
                activeStats.parries += participantStats.parries;

                Object.keys(participantStats.unitsLost).forEach(unitType => {
                    if (!activeStats.unitsLost[unitType]) {
                        activeStats.unitsLost[unitType] = 0;
                    }
                    activeStats.unitsLost[unitType] += participantStats.unitsLost[unitType];
                });
            }
        });

        // Merge with cumulative historical stats
var cumulative = this.getCumulativeNationWarStats(nationId);

        return {
            activeWars: activeStats.activeWars,
            totalActiveWars: activeStats.totalWars,
            totalActiveAttacks: activeStats.totalAttacks,
            totalActiveDamage: activeStats.totalDamage,
            totalActiveCriticalHits: activeStats.criticalHits,
            totalActiveBlocks: activeStats.blocks,
            totalActiveParries: activeStats.parries,
            totalActiveUnitsLost: activeStats.unitsLost,
            // Cumulative across all wars (active + historical)
            cumulativeWarsWon: cumulative.warsWon,
            cumulativeWarsLost: cumulative.warsLost,
            cumulativeWarsDraw: cumulative.warsDraw,
            cumulativeTotalDamageDealt: cumulative.totalDamageDealt,
            cumulativeTotalDamageReceived: cumulative.totalDamageReceived,
            cumulativeTotalUnitsKilled: cumulative.totalUnitsKilled,
            cumulativeTotalUnitsLost: cumulative.totalUnitsLost,
            cumulativeTotalInfraDestroyed: cumulative.totalInfraDestroyed,
            cumulativeTotalInfraReceived: cumulative.totalInfraReceived,
            cumulativeTotalLootGained: cumulative.totalLootGained,
            cumulativeTotalLootLost: cumulative.totalLootLost,
            cumulativeTotalAttacks: cumulative.totalAttacks,
            cumulativeTotalBattles: cumulative.totalBattles
        };
    }

    // ════════════════════════════════════════════════════════════════════════════
    // WAR TERMS SYSTEM QUERY METHODS (delegated to WarTermsSystem - truth source)
    // ═════════════════════════════════════════════════════════════════════════════

    /**
     * Get all available casus belli types
     */
    getCasusBelliTypes() {
        return this.warTermsSystem.getCasusBelliTypes();
    }

    /**
     * Get a specific casus belli configuration
     */
    getCasusBelli(casusBelliId) {
        return this.warTermsSystem.getCasusBelli(casusBelliId);
    }

    /**
     * Validate that a casus belli ID is valid
     */
    isValidCasusBelli(casusBelliId) {
        return this.warTermsSystem.isValidCasusBelli(casusBelliId);
    }

    /**
     * Get casus belli modifier for a specific attribute
     */
    getCasusBelliModifier(casusBelliId, attribute) {
        return this.warTermsSystem.getCasusBelliModifier(casusBelliId, attribute);
    }

    /**
     * Check if a casus belli allows a specific peace term type
     */
    doesCasusBelliAllowTerm(casusBelliId, termTypeId) {
        return this.warTermsSystem.doesCasusBelliAllowTerm(casusBelliId, termTypeId);
    }

    /**
     * Get all war type modifiers
     */
    getWarTypeModifiers() {
        return this.warTermsSystem.getWarTypeModifiers();
    }

    /**
     * Get a specific war type modifier
     */
    getWarTypeModifier(warTypeId) {
        return this.warTermsSystem.getWarTypeModifier(warTypeId);
    }

    /**
     * Get combined modifier for war type + casus belli
     */
    getCombinedWarModifier(warTypeId, casusBelliId, attribute) {
        return this.warTermsSystem.getCombinedWarModifier(warTypeId, casusBelliId, attribute);
    }

    /**
     * Get all peace term types
     */
    getPeaceTermTypes() {
        return this.warTermsSystem.getPeaceTermTypes();
    }

    /**
     * Get a specific peace term type configuration
     */
    getPeaceTermType(termTypeId) {
        return this.warTermsSystem.getPeaceTermType(termTypeId);
    }

    /**
     * Validate a peace term offer
     */
    validatePeaceTerm(war, offeringNationId, termTypeId, termValue) {
        return this.warTermsSystem.validatePeaceTerm(war, offeringNationId, termTypeId, termValue);
    }

    /**
     * Calculate attack loot based on damage dealt (new formula)
     */
    calculateAttackLoot(damageDealt, unitMix, attackerTech, attackerSkills, casusBelliId, warTypeId, randomInt = 50) {
        return this.warTermsSystem.calculateAttackLoot(damageDealt, unitMix, attackerTech, attackerSkills, casusBelliId, warTypeId, randomInt);
    }

    /**
     * Calculate if missile/nuke is intercepted
     * Checks wonders AND projects that provide missile/nuke defense
     * Factors in defender aim/luck (boosts interception) and attacker aim/luck (reduces interception)
     */
    calculateInterception(targetSide, weaponType, attackerPlayerId = null, war = null) {
var totalInterceptionChance = 0;
var defenderAimTotal = 0;
var defenderLuckTotal = 0;

        targetSide.nations.forEach(nationId => {
var nation = this.getNationById(nationId);
            if (!nation) return;
var player = this.getPlayerByNationId(nationId);
            if (player) {
                defenderAimTotal += player.getSkillValue('aim') || 0;
                defenderLuckTotal += player.getSkillValue('luck') || 0;
            }

            // Check wonders that block missiles/nukes
            if (nation.wonderEffects?.ironCurtainInterception) {
                totalInterceptionChance += nation.wonderEffects.ironCurtainInterception;
            }

            // Check projects that block missiles/nukes
            if (nation.projects) {
                if (weaponType === 'missile' && nation.projects.ironCurtain) {
                    totalInterceptionChance += nation.projectEffects?.missileInterception || 0;
                }
                if (weaponType === 'nuke' && nation.projects.nuclearShield) {
                    totalInterceptionChance += nation.projectEffects?.nukeInterception || 0;
                }
            }

            // Check improvements that provide missile/nuke defense
            if (nation.improvements?.antiMissileBattery) {
                totalInterceptionChance += nation.improvementEffects?.antiMissileBatteryRate || 0.05;
            }
            if (nation.improvements?.sdioSystem && weaponType === 'nuke') {
                totalInterceptionChance += nation.improvementEffects?.sdioRate || 0.03;
            }
        });

        // Defender aim/luck boost interception chance (+1% per aim, +0.5% per luck across all defenders)
        totalInterceptionChance += defenderAimTotal * 0.01;
        totalInterceptionChance += defenderLuckTotal * 0.005;

        // Attacker aim/luck reduces interception chance (-0.5% per aim, -0.25% per luck)
        if (attackerPlayerId) {
var attackerPlayer = this.getPlayerByNationId(attackerPlayerId);
            if (attackerPlayer) {
var attackerAim = attackerPlayer.getSkillValue('aim') || 0;
var attackerLuck = attackerPlayer.getSkillValue('luck') || 0;
                totalInterceptionChance -= attackerAim * 0.005;
                totalInterceptionChance -= attackerLuck * 0.0025;
            }
        }

        // Loss of Faith: interception bonus against the attacking side
        if (war && attackerPlayerId) {
var attackerSide = this.getAttackerSide(war, attackerPlayerId);
var lof = war && attackerSide ? war.lossOfFaith[attackerSide] : null;
            if (lof && lof.interceptionBonus > 0) {
                totalInterceptionChance += lof.interceptionBonus;
            }
        }

        totalInterceptionChance = Math.max(0, Math.min(0.95, totalInterceptionChance));

        if (weaponType === 'nuke') {
            totalInterceptionChance *= 0.7;
        }

        return Math.random() < totalInterceptionChance;
    }

    /**
     * Calculate population casualties from unit destruction
     */
    calculatePopulationCasualties(unitsDestroyed, casusBelliId) {
        return this.warTermsSystem.calculatePopulationCasualties(unitsDestroyed, casusBelliId);
    }

    /**
     * Calculate cash reparations based on damage dealt
     */
    calculateCashReparations(damageDealt, casusBelliId, warTypeId) {
        return this.warTermsSystem.calculateCashReparations(damageDealt, casusBelliId, warTypeId);
    }

    /**
     * Calculate tech loot from enemy technology
     */
    calculateTechLoot(enemyTech, casusBelliId, warTypeId) {
        return this.warTermsSystem.calculateTechLoot(enemyTech, casusBelliId, warTypeId);
    }

    /**
     * Calculate land annexation based on casus belli and war type
     */
    calculateLandAnnexation(enemyLand, casusBelliId, warTypeId) {
        return this.warTermsSystem.calculateLandAnnexation(enemyLand, casusBelliId, warTypeId);
    }

    /**
     * Create a peace term offer
     */
    createPeaceTermOffer(offeringNationId, targetNationId, termTypeId, termValue, casusBelliId, warTypeId) {
        return this.warTermsSystem.createPeaceTermOffer(
            offeringNationId, targetNationId, termTypeId, termValue, casusBelliId, warTypeId
        );
    }

    /**
     * Apply accepted peace terms to nations
     */
    applyPeaceTermsViaTermsSystem(war, terms, economySystem = null) {
        return this.warTermsSystem.applyPeaceTerms(war, terms, economySystem || window.EconomySystem);
    }

    /**
     * Calculate total war round loot
     */
    calculateWarRoundLoot(warRound, casusBelliId, warTypeId, attackerTech = 0, defenderTech = 0, attackerSkills = {}, defenderSkills = {}, randomInt = 50) {
        return this.warTermsSystem.calculateWarRoundLoot(warRound, casusBelliId, warTypeId, attackerTech, defenderTech, attackerSkills, defenderSkills, randomInt);
    }

    /**
     * Handle event callbacks
     */
    handleWarDeclaration(data) {
        try {
            return this.declareWar(data);
        } catch (error) {
            console.error('War declaration failed:', error.message);
            this.safeEmit('war_declaration_failed', { error: error.message, data });
        }
    }

    handleJoinWar(data) {
        try {
            return this.joinWar(data);
        } catch (error) {
            console.error('Join war failed:', error.message);
            this.safeEmit('join_war_failed', { error: error.message, data });
        }
    }

    handleWarAttack(data) {
        try {
            return this.executeAttack(data);
        } catch (error) {
            console.error('War attack failed:', error.message);
            this.safeEmit('war_attack_failed', { error: error.message, data });
        }
    }

    handleMissileLaunch(data) {
        try {
            return this.launchMissile(data);
        } catch (error) {
            console.error('Missile launch failed:', error.message);
            this.safeEmit('missile_launch_failed', { error: error.message, data });
        }
    }

    handleNukeLaunch(data) {
        try {
            return this.launchNuke(data);
        } catch (error) {
            console.error('Nuke launch failed:', error.message);
            this.safeEmit('nuke_launch_failed', { error: error.message, data });
        }
    }

    handleSpyOperation(data) {
        try {
            return this.launchSpyOperation(data);
        } catch (error) {
            console.error('Spy operation failed:', error.message);
            this.safeEmit('spy_operation_failed', { error: error.message, data });
        }
    }

    handleSueForPeace(data) {
        try {
            return this.sueForPeace(data.warId, data.nationId, data.terms);
        } catch (error) {
            console.error('Sue for peace failed:', error.message);
            this.safeEmit('sue_for_peace_failed', { error: error.message, data });
        }
    }

    handleOfferPeaceTerms(data) {
        try {
            return this.offerPeaceTerms(data.warId, data.nationId, data.terms);
        } catch (error) {
            console.error('Offer peace terms failed:', error.message);
            this.safeEmit('offer_peace_terms_failed', { error: error.message, data });
        }
    }

    handleAcceptPeaceTerms(data) {
        try {
            return this.acceptPeaceTerms(data.warId, data.nationId);
        } catch (error) {
            console.error('Accept peace terms failed:', error.message);
            this.safeEmit('accept_peace_terms_failed', { error: error.message, data });
        }
    }

    handleRejectPeaceTerms(data) {
        try {
            return this.rejectPeaceTerms(data.warId, data.nationId);
        } catch (error) {
            console.error('Reject peace terms failed:', error.message);
            this.safeEmit('reject_peace_terms_failed', { error: error.message, data });
        }
    }

    /**
     * Process treaty obligations when war is declared
     */
    processTreatyObligations(war, attackerNation, defenderNation) {
        // Check attacker's alliance treaties (offensive war for attacker)
        if (attackerNation.allianceId) {
            this.checkAllianceTreaties(war, attackerNation.allianceId, 'attacker', 'offensive');
        }

        // Check defender's alliance treaties (defensive war for defender)
        if (defenderNation.allianceId) {
            this.checkAllianceTreaties(war, defenderNation.allianceId, 'defender', 'defensive');
        }
    }

    /**
     * Check alliance treaties and set up obligations
     */
    checkAllianceTreaties(war, allianceId, warSide, warType) {
var alliance = this.getAllianceById(allianceId);
        if (!alliance || !alliance.treaties) return;

        alliance.treaties.forEach(treaty => {
var treatyType = treaty.type;
var partnerAllianceId = treaty.partnerId;

            // Determine if this treaty creates war obligations
var isObligated = false;
var requiredParticipationPercent = 0;

            switch (treatyType) {
                case 'protectorate':
                    isObligated = true;
                    requiredParticipationPercent = 20; // 20% of alliance must participate
                    break;

                case 'extension':
                    isObligated = true;
                    requiredParticipationPercent = 20;
                    break;

                case 'mutual_defense':
                    if (warType === 'defensive') {
                        isObligated = true;
                        requiredParticipationPercent = 20;
                    }
                    break;

                case 'mutual_aggression':
                    if (warType === 'offensive') {
                        isObligated = true;
                        requiredParticipationPercent = 20;
                    }
                    break;

                case 'optional_defense':
                    if (warType === 'defensive') {
                        isObligated = true;
                        requiredParticipationPercent = 10; // Only 10% required for optional
                    }
                    break;

                case 'optional_aggression':
                    if (warType === 'offensive') {
                        isObligated = true;
                        requiredParticipationPercent = 10;
                    }
                    break;

                // intelligence_sharing and peace_treaty provide no war bonuses
                case 'intelligence_sharing':
                case 'peace_treaty':
                default:
                    isObligated = false;
                    break;
            }

            if (isObligated) {
var partnerAlliance = this.getAllianceById(partnerAllianceId);
                if (partnerAlliance) {
                    war.treatyObligations.set(partnerAllianceId, {
                        type: treatyType,
                        warType: warType,
                        side: warSide,
                        requiredParticipationPercent: requiredParticipationPercent,
                        currentParticipationPercent: 0,
                        fulfilled: false,
                        allianceMemberCount: partnerAlliance.members.length,
                        participatingMembers: 0
                    });

                    // Notify the obligated alliance
                    this.safeEmit('treaty_obligation_created', {
                        warId: war.id,
                        obligatedAllianceId: partnerAllianceId,
                        treatyType: treatyType,
                        warType: warType,
                        requiredParticipation: requiredParticipationPercent
                    });
                }
            }
        });
    }

    /**
     * Calculate treaty damage bonuses
     */
    calculateTreatyDamageBonus(attackerNation, war, warSide) {
var bonusMultiplier = 1.0;

        if (!attackerNation.allianceId) return bonusMultiplier;
var alliance = this.getAllianceById(attackerNation.allianceId);
        if (!alliance || !alliance.treaties) return bonusMultiplier;

        // Determine war type for the attacker
var isAttackerSide = warSide === 'attacker';
var isOriginalAttacker = war.originalAttacker === attackerNation.id;

        // War type from attacker's perspective
var attackerWarType;
        if (isAttackerSide) {
            attackerWarType = isOriginalAttacker ? 'offensive' : 'offensive'; // Joining attacker side = offensive
        } else {
            attackerWarType = 'defensive'; // Defending = defensive
        }

        alliance.treaties.forEach(treaty => {
var treatyType = treaty.type;
var treatyBonus = 0;

            switch (treatyType) {
                case 'protectorate':
                    treatyBonus = 0.15; // 15% damage bonus
                    break;

                case 'extension':
                    treatyBonus = 0.12; // 12% damage bonus
                    break;

                case 'mutual_defense':
                case 'mutual_aggression':
                    treatyBonus = 0.10; // 10% damage bonus
                    break;

                case 'optional_defense':
                    if (attackerWarType === 'defensive') {
                        treatyBonus = 0.08; // 8% bonus for defensive wars only
                    }
                    break;

                case 'optional_aggression':
                    if (attackerWarType === 'offensive') {
                        treatyBonus = 0.08; // 8% bonus for offensive wars only
                    }
                    break;

                // No bonuses for intelligence or peace treaties
                case 'intelligence_sharing':
                case 'peace_treaty':
                default:
                    treatyBonus = 0;
                    break;
            }

            // Check if treaty partner alliance is also participating in the war
var partnerAllianceId = treaty.partnerId;
var partnerAlliance = this.getAllianceById(partnerAllianceId);

            if (partnerAlliance && treatyBonus > 0) {
                // Check if any partner alliance members are fighting on the same side
var partnerMembersInWar = war.sides[warSide].nations.filter(nationId => {
var nation = this.getNationById(nationId);
                    return nation && nation.allianceId === partnerAllianceId;
                });

                if (partnerMembersInWar.length > 0) {
                    bonusMultiplier += treatyBonus;
                    console.log(`Treaty bonus applied: ${treatyType} +${Math.round(treatyBonus * 100)}%`);
                }
            }
        });

        return Math.min(bonusMultiplier, 2.5); // Cap at 150% bonus
    }

    /**
     * Update damage rankings in real-time
     */
    updateDamageRankings(war, attackerNationId, damage, side) {
var warSide = war.sides[side];
var attackerNation = this.getNationById(attackerNationId);

        // Update individual nation damage ranking
var currentDamage = warSide.damageRankings.get(attackerNationId) || 0;
        warSide.damageRankings.set(attackerNationId, currentDamage + damage);

        // Update alliance damage ranking
        if (attackerNation && attackerNation.allianceId) {
var allianceId = attackerNation.allianceId;
var currentAllianceDamage = warSide.allianceRankings.get(allianceId) || 0;
            warSide.allianceRankings.set(allianceId, currentAllianceDamage + damage);

            // Track alliance participation for treaty obligations
            this.updateAllianceParticipation(war, allianceId, attackerNationId);
        }

        // Sort rankings for display
        this.sortDamageRankings(war);
    }

    /**
     * Update alliance participation tracking for treaty obligations
     */
    updateAllianceParticipation(war, allianceId, nationId) {
        war.treatyObligations.forEach((obligation, obligatedAllianceId) => {
            if (obligatedAllianceId === allianceId) {
                // Count unique participating members
                if (!obligation.participatingNations) {
                    obligation.participatingNations = new Set();
                }

                if (!obligation.participatingNations.has(nationId)) {
                    obligation.participatingNations.add(nationId);
                    obligation.participatingMembers = obligation.participatingNations.size;
                    obligation.currentParticipationPercent =
                        (obligation.participatingMembers / obligation.allianceMemberCount) * 100;

                    // Check if obligation is now fulfilled
                    if (obligation.currentParticipationPercent >= obligation.requiredParticipationPercent) {
                        obligation.fulfilled = true;

                        this.safeEmit('treaty_obligation_fulfilled', {
                            warId: war.id,
                            allianceId: allianceId,
                            treatyType: obligation.type,
                            participationPercent: obligation.currentParticipationPercent
                        });
                    }
                }
            }
        });
    }

    /**
     * Sort damage rankings for display
     */
    sortDamageRankings(war) {
        ['attacker', 'defender'].forEach(side => {
var warSide = war.sides[side];

            // Convert Maps to sorted arrays for UI display
            warSide.nationRankingsSorted = Array.from(warSide.damageRankings.entries())
                .sort((a, b) => b[1] - a[1]); // Sort by damage descending

            warSide.allianceRankingsSorted = Array.from(warSide.allianceRankings.entries())
                .sort((a, b) => b[1] - a[1]); // Sort by damage descending
        });
    }

    /**
     * Get alliance by ID
     */
    getAllianceById(allianceId) {
        // This would integrate with your alliance management system
        // For now, return null - implement based on your alliance storage
        if (window.AllianceSystem) {
            return window.AllianceSystem.getAlliance(allianceId);
        }
        return null;
    }

    /**
     * Check if nation can declare war (not violating peace treaties)
     */
    canDeclareWar(attackerNationId, defenderNationId) {
var attackerNation = this.getNationById(attackerNationId);
var defenderNation = this.getNationById(defenderNationId);

        if (!attackerNation || !defenderNation) return false;

        // Check for peace treaties between alliances
        if (attackerNation.allianceId && defenderNation.allianceId) {
var attackerAlliance = this.getAllianceById(attackerNation.allianceId);
            if (attackerAlliance && attackerAlliance.treaties) {
var peaceTreaty = attackerAlliance.treaties.find(treaty =>
                    treaty.partnerId === defenderNation.allianceId &&
                    treaty.type === 'peace_treaty'
                );

                if (peaceTreaty) {
                    throw new Error('Cannot declare war: Peace treaty exists between alliances');
                }
            }
        }

        return true;
    }

    /**
     * Get war type for a nation (offensive or defensive)
     */
    getWarTypeForNation(war, nationId) {
        if (war.originalAttacker === nationId) {
            return 'offensive'; // Original attacker
        } else if (war.originalDefender === nationId) {
            return 'defensive'; // Original defender
        } else if (war.sides.attacker.nations.includes(nationId)) {
            return 'offensive'; // Joined attacker side
        } else if (war.sides.defender.nations.includes(nationId)) {
            return 'defensive'; // Joined defender side
        }
        return null;
    }

    /**
     * Get treaty obligations status for a war
     */
    getTreatyObligationsStatus(warId) {
var war = this.activeWars.get(warId);
        if (!war) return [];
var obligations = [];
        war.treatyObligations.forEach((obligation, allianceId) => {
var alliance = this.getAllianceById(allianceId);
            obligations.push({
                allianceId: allianceId,
                allianceName: alliance?.name || allianceId,
                treatyType: obligation.type,
                warType: obligation.warType,
                side: obligation.side,
                requiredParticipation: obligation.requiredParticipationPercent,
                currentParticipation: obligation.currentParticipationPercent,
                fulfilled: obligation.fulfilled,
                participatingMembers: obligation.participatingMembers,
                totalMembers: obligation.allianceMemberCount
            });
        });

        return obligations;
    }

    /**
     * Safely emit an event, guarded against undefined EventBus
     */
    safeEmit(eventName, data) {
        if (typeof EventBus !== 'undefined') {
            EventBus.emit(eventName, data);
        }
    }

    /**
     * Get damage rankings for a war
     */
    getDamageRankings(warId) {
var war = this.activeWars.get(warId);
        if (!war) return null;

        return {
            attacker: {
                nations: war.sides.attacker.nationRankingsSorted || [],
                alliances: war.sides.attacker.allianceRankingsSorted || []
            },
            defender: {
                nations: war.sides.defender.nationRankingsSorted || [],
                alliances: war.sides.defender.allianceRankingsSorted || []
            }
        };
    }

    /**
     * Destroy the war system - clean up timers and event listeners
     */
    destroy() {
        // Clear energy regeneration interval
        if (this.energyIntervalId) {
            clearInterval(this.energyIntervalId);
            this.energyIntervalId = null;
        }

        // Clear all round timeouts
        for (const [warId, timeoutId] of this.roundTimeouts.entries()) {
            clearTimeout(timeoutId);
        }
        this.roundTimeouts.clear();

        // Clear all active wars
        this.activeWars.clear();

        // Unbind event listeners
        if (typeof EventBus !== 'undefined') {
            EventBus.off('declare_war', this._onDeclareWar);
            EventBus.off('join_war', this._onJoinWar);
            EventBus.off('attack_in_war', this._onWarAttack);
            EventBus.off('launch_missile_in_war', this._onMissileLaunch);
            EventBus.off('launch_nuke_in_war', this._onNukeLaunch);
            EventBus.off('launch_spy_operation', this._onSpyOperation);
            EventBus.off('sue_for_peace', this._onSueForPeace);
            EventBus.off('offer_peace_terms', this._onOfferPeaceTerms);
            EventBus.off('accept_peace_terms', this._onAcceptPeaceTerms);
            EventBus.off('reject_peace_terms', this._onRejectPeaceTerms);
            EventBus.off('round_timer', this._onRoundTimer);
        }

        console.log('War System destroyed');
    }
}

// Export the system
window.WarSystem = WarSystem;



>>>>>>> origin/main
