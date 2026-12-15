/**
 * Military Unit Entity - Represents individual military units and formations
 * Integrates with Nation's WarSystem, Player combat skills, and military calculations
 */

class MilitaryUnit {
    constructor(type, quantity, nationId = null, options = {}) {
        this.id = this.generateId();
        this.type = type; // 'soldiers', 'tanks', 'aircraft', 'ships', 'spies', 'missiles', 'nukes'
        this.quantity = quantity;
        this.nationId = nationId;
        this.created = Date.now();
        this._skipNationUpdate = options.skipNationUpdate === true;
        
        // Unit Status
        this.isActive = true;
        this.condition = 100; // 0-100 condition/readiness
        this.experience = 0; // Combat experience
        this.morale = 100; // Unit morale (affected by Nation.nationStats.militaryMorale)
        
        // Strength contribution at creation time (for accurate removal)
        this.strengthContribution = 0;
        
        // Unit Stats (integrates with Nation military system)
        this.baseStrength = this.calculateUnitStrength();
        this.effectiveStrength = this.calculateEffectiveStrength();
        this.maintenance = this.calculateMaintenanceCost();
        
        // Location and Deployment
        this.location = null; // City ID or coordinates
        this.deployment = 'garrison'; // 'garrison', 'patrol', 'combat', 'training'
        this.assignment = null; // Specific mission or target
        
        // Combat History (integrates with War System)
        this.battlesParticipated = 0;
        this.victories = 0;
        this.losses = 0;
        this.kills = 0;
        this.warDamageDealt = 0; // Total war damage for Nation statistics
        
        // Unit Modifications
        this.upgrades = [];
        this.specializations = [];
        
        // Population tied to this unit (1 citizen per combat unit, marked at purchase, killed on destruction)
        this.populationTied = 0;
        
        // Integration with Nation systems
        this.contributesToNationStrength = true;
        this.affectedByPlayerSkills = true;
        this.affectedByMilitaryMorale = true;
        
        // Events
        this.eventHistory = [];
        
        this.initializeUnitData();
    }
    
    generateId() {
        return 'unit_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // UNIT INITIALIZATION (Integrates with Nation's Military System)
    // ═════════════════════════════════════════════════════════════════════════
    
    initializeUnitData() {
var unitData = this.getNationUnitTypeData();
        if (unitData) {
            this.baseStrength = unitData.strength * this.quantity;
            this.baseMaintenance = unitData.maintenance;
            this.resources = unitData.resources || {};
            this.populationCost = unitData.populationCost;
            this.populationTied = unitData.populationCost * this.quantity;
        }
        
        // Recalculate derived values from current quantity (handles post-deserialize or post-modify)
        this.maintenance = this.calculateMaintenanceCost();
        this.effectiveStrength = this.calculateEffectiveStrength();
        
        // Update contribution to Nation (skip during deserialization to avoid double-counting)
        if (!this._skipNationUpdate) {
            this.updateNationMilitaryStrength();
        }
    }
    
    getNationUnitTypeData() {
var gameEngine = (typeof window !== 'undefined' ? window.GameEngine : undefined) || (typeof globalThis !== 'undefined' ? globalThis.GameEngine : undefined);
        if (gameEngine?.systems?.military || gameEngine?.systems?.war) {
            return this.getWarSystemUnitData();
        }
        return this.getUnitTypeData();
    }

    getWarSystemUnitData() {
        // Unit data matching Nation's war system calculations
var unitTypes = {
            soldiers: {
                strength: 0.01,
                maintenance: 2.5,
                populationCost: 1,
                resources: {},
                effectivenessBonus: 'soldierEffectiveness',
                moneyCost: 10,
                techRequired: 0,
            },
            tanks: {
                strength: 0.1,
                maintenance: 50,
                populationCost: 1,
                resources: { 'steel-manufactured': 5, 'gasoline-manufactured': 1, 'lead-manufactured': 1 },
                effectivenessBonus: 'tankEffectiveness',
                moneyCost: 250,
                techRequired: 150,
            },
            aircraft: {
                strength: 0.3,
                maintenance: 100,
                populationCost: 1,
                resources: { 'aluminum-manufactured': 5, 'gasoline-manufactured': 2, 'lead-manufactured': 2 },
                effectivenessBonus: 'aircraftEffectiveness',
                moneyCost: 500,
                techRequired: 300,
            },
            ships: {
                strength: 0.5,
                maintenance: 250,
                populationCost: 1,
                resources: { 'steel-manufactured': 10, 'gasoline-manufactured': 3, 'lead-manufactured': 3 },
                effectivenessBonus: 'shipEffectiveness',
                moneyCost: 1000,
                techRequired: 450,
            },
            spies: {
                strength: 1,
                maintenance: 500,
                populationCost: 1,
                resources: { 'copper-manufactured': 10, 'lead-manufactured': 10, 'uranium-manufactured': 10 },
                effectivenessBonus: 'spyEffectiveness',
                moneyCost: 10000,
                techRequired: 0,
            },
            missiles: {
                strength: 5,
                maintenance: 2500,
                populationCost: 0,
                resources: { 'aluminum-manufactured': 25, 'gasoline-manufactured': 25, 'lead-manufactured': 25 },
                effectivenessBonus: 'missileEffectiveness',
                moneyCost: 750000,
                techRequired: 0,
            },
            nukes: {
                strength: 15,
                maintenance: 7500,
                populationCost: 0,
                resources: { 'aluminum-manufactured': 100, 'gasoline-manufactured': 100, 'uranium-manufactured': 100 },
                effectivenessBonus: 'nuclearEffectiveness',
                moneyCost: 2500000,
                techRequired: 0,
            }
        };

        return unitTypes[this.type] || null;
    }

    getUnitTypeData() {
        // Use the same data as getWarSystemUnitData for consistency
        return this.getWarSystemUnitData();
    }

    /**
     * Get cost data for a unit type (money, population, tech, resources).
     * Used by nation-system.js calculateMilitaryCost() so costs live in one place.
     * @param {string} type - Unit type key
     * @returns {object|null} { moneyCost, populationCost, techRequired, resources } or null
     */
    static getUnitCostData(type) {
var data = (new MilitaryUnit(type, 1, null, { skipNationUpdate: true })).getNationUnitTypeData();
        if (!data) return null;
        return {
            moneyCost: data.moneyCost || 0,
            populationCost: data.populationCost || 0,
            techRequired: data.techRequired || 0,
            resources: data.resources || {},
        };
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // STRENGTH CALCULATIONS (Integrates with Nation & Player Systems)
    // ═════════════════════════════════════════════════════════════════════════
    
    calculateUnitStrength() {
var unitData = this.getNationUnitTypeData();
        if (!unitData) return 0;
        
        return unitData.strength * this.quantity;
    }
    
    calculateEffectiveStrength() {
var nation = (typeof window !== 'undefined' ? window.Nation : undefined) || globalThis.Nation;
var strength = this.baseStrength;
        
        // Apply condition modifier
        strength *= (this.condition / 100);
        
        // Apply experience bonus (max +50% like Player skills)
var experienceBonus = Math.min(0.5, this.experience / 1000);
        strength *= (1 + experienceBonus);
        
        // Apply unit morale (affected by Nation.nationStats.militaryMorale)
        if (this.affectedByMilitaryMorale && nation?.nationStats?.militaryMorale) {
            strength *= nation.nationStats.militaryMorale / 100;
        } else {
            strength *= (this.morale / 100);
        }

        // Apply Nation's improvement bonuses
        if (this.affectedByPlayerSkills && nation?.improvementEffects && this.contributesToNationStrength) {
var unitData = this.getNationUnitTypeData();
            if (unitData?.effectivenessBonus) {
var bonus = nation.improvementEffects[unitData.effectivenessBonus] || 0;
                strength *= (1 + bonus);
            }
        }

        // Apply Player skill bonuses
var player = (typeof window !== 'undefined' ? window.Player : undefined) || globalThis.Player;
        if (this.affectedByPlayerSkills && player) {
var attackBonus = player.getSkillValue('attack') || 0;
var defenseBonus = player.getSkillValue('defense') || 0;
            strength += (attackBonus + defenseBonus) * this.quantity;
        }

        // Apply government and religion bonuses
        if (nation?.governmentType?.militaryBonus) {
            strength *= nation.governmentType.militaryBonus;
        }

        this.effectiveStrength = Math.floor(strength);
        return this.effectiveStrength;
    }
    
    calculateMaintenanceCost() {
var unitData = this.getNationUnitTypeData();
        if (!unitData) return 0;
var cost = unitData.maintenance * this.quantity;

        // Efficiency bonuses from Player skills
var player = (typeof window !== 'undefined' ? window.Player : undefined) || globalThis.Player;
        if (player) {
var efficiencyReduction = player.getSkillValue('logistics') || 0;
            cost *= Math.max(0.1, 1 - efficiencyReduction); // clamp to prevent negative cost
        }

        return Math.floor(cost);
    }

    // ═════════════════════════════════════════════════════════════════════════
    // NATION INTEGRATION METHODS
    // ═════════════════════════════════════════════════════════════════════════
    
    /**
     * Update Nation's military strength and unit counts
     */
    updateNationMilitaryStrength() {
var nation = (typeof window !== 'undefined' ? window.Nation : undefined) || globalThis.Nation;
        if (!nation || !this.contributesToNationStrength) return;
        
        // Update unit counts in Nation.militaryUnits
        if (!nation.militaryUnits[this.type]) {
            nation.militaryUnits[this.type] = 0;
        }
        nation.militaryUnits[this.type] += this.quantity;
        
        // Update Nation's total military strength
var contribution = this.calculateEffectiveStrength();
        this.strengthContribution = contribution;
        nation.militaryStrength = (nation.militaryStrength || 0) + contribution;
        
        // Update military budget for maintenance
        nation.militaryBudget = (nation.militaryBudget || 0) + this.maintenance;
        
        return contribution;
    }
    
    /**
     * Remove this unit's contribution from Nation
     */
    removeFromNationMilitaryStrength() {
var nation = (typeof window !== 'undefined' ? window.Nation : undefined) || globalThis.Nation;
        if (!nation || !this.contributesToNationStrength) return;

        // Remove from unit counts (current quantity)
        if (nation.militaryUnits[this.type]) {
            nation.militaryUnits[this.type] = Math.max(0,
                nation.militaryUnits[this.type] - this.quantity
            );
        }

        // Remove from total strength using stored contribution (matches what was added)
        nation.militaryStrength = Math.max(0,
            (nation.militaryStrength || 0) - this.strengthContribution
        );

        // Remove maintenance cost using current maintenance
        nation.militaryBudget = Math.max(0,
            (nation.militaryBudget || 0) - this.calculateMaintenanceCost()
        );

        return this.strengthContribution;
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // UNIT OPERATIONS
    // ═════════════════════════════════════════════════════════════════════════
    
    deploy(location, deployment = 'patrol') {
        this.location = location;
        this.deployment = deployment;
        
        this.addEvent(`Deployed to ${location} for ${deployment}`, 'deployment');
        
        // Deployment affects morale and condition
        if (deployment === 'combat') {
            this.morale = Math.max(50, this.morale - 10);
        } else if (deployment === 'training') {
            this.morale = Math.min(100, this.morale + 5);
        }
    }
    
    recall() {
var oldLocation = this.location;
        this.location = null;
        this.deployment = 'garrison';
        this.assignment = null;
        
        this.addEvent(`Recalled from ${oldLocation}`, 'deployment');
        
        // Garrison duty improves morale
        this.morale = Math.min(100, this.morale + 5);
    }
    
    repair(amount = 25) {
var oldCondition = this.condition;
        this.condition = Math.min(100, this.condition + amount);
var repaired = this.condition - oldCondition;
        if (repaired > 0) {
            this.addEvent(`Repaired (+${repaired} condition)`, 'maintenance');
        }
        
        return repaired;
    }
    
    resupply() {
        this.condition = Math.min(100, this.condition + 15);
        this.morale = Math.min(100, this.morale + 10);
        
        this.addEvent('Unit resupplied', 'maintenance');
    }
    
    train(type = 'general') {
var trainingEffects = {
            general: { experience: 10, morale: 5, condition: -5 },
            combat: { experience: 20, morale: -5, condition: -10 },
            technical: { experience: 15, morale: 0, condition: 0 },
            leadership: { experience: 5, morale: 10, condition: 0 }
        };
var effects = trainingEffects[type] || trainingEffects.general;
        
        this.experience += effects.experience;
        this.morale = Math.max(0, Math.min(100, this.morale + effects.morale));
        this.condition = Math.max(0, Math.min(100, this.condition + effects.condition));
        
        this.addEvent(`Completed ${type} training`, 'training');
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // COMBAT OPERATIONS
    // ═════════════════════════════════════════════════════════════════════════
    
    engageCombat(enemy, terrain = 'normal') {
        this.battlesParticipated++;
var myStrength = this.calculateEffectiveStrength();
var enemyStrength = enemy.calculateEffectiveStrength();
        
        // Calculate combat outcome
var outcome = this.calculateCombatOutcome(myStrength, enemyStrength, terrain);
        
        // Apply combat results
        this.applyCombatResults(outcome);
        
        this.addEvent(`Combat vs ${enemy.type}: ${outcome.result}`, 'combat');
        
        return outcome;
    }
    
    calculateCombatOutcome(myStrength, enemyStrength, terrain) {
        // Base combat calculation with randomness
var myRoll = myStrength * (0.8 + Math.random() * 0.4);
var enemyRoll = enemyStrength * (0.8 + Math.random() * 0.4);
        
        // Terrain modifiers
var terrainMods = {
            urban: { defenders: 1.2, attackers: 0.9 },
            forest: { infantry: 1.1, vehicles: 0.8 },
            desert: { vehicles: 1.1, infantry: 0.9 },
            naval: { ships: 1.3, land: 0.3 },
            air: { aircraft: 1.2, ground: 0.7 }
        };
var result, damage, casualties;
        
        if (myRoll > enemyRoll * 1.2) {
            result = 'decisive_victory';
            damage = Math.floor(this.quantity * 0.05); // 5% losses
            casualties = Math.floor(enemyStrength * 0.3); // 30% enemy losses
        } else if (myRoll > enemyRoll) {
            result = 'victory';
            damage = Math.floor(this.quantity * 0.1); // 10% losses
            casualties = Math.floor(enemyStrength * 0.2); // 20% enemy losses
        } else if (myRoll > enemyRoll * 0.8) {
            result = 'draw';
            damage = Math.floor(this.quantity * 0.15); // 15% losses
            casualties = Math.floor(enemyStrength * 0.15); // 15% enemy losses
        } else if (myRoll > enemyRoll * 0.5) {
            result = 'defeat';
            damage = Math.floor(this.quantity * 0.25); // 25% losses
            casualties = Math.floor(enemyStrength * 0.1); // 10% enemy losses
        } else {
            result = 'crushing_defeat';
            damage = Math.floor(this.quantity * 0.4); // 40% losses
            casualties = Math.floor(enemyStrength * 0.05); // 5% enemy losses
        }
        
        return { result, damage, casualties, myRoll, enemyRoll };
    }
    
    applyCombatResults(outcome) {
        // Apply casualties
        this.takeCasualties(outcome.damage);
        
        // Update experience and morale based on result
        if (outcome.result.includes('victory')) {
            this.victories++;
            this.experience += 25;
            this.morale = Math.min(100, this.morale + 10);
        } else if (outcome.result.includes('defeat')) {
            this.losses++;
            this.experience += 10;
            this.morale = Math.max(25, this.morale - 15);
        } else {
            this.experience += 15;
            this.morale = Math.max(50, this.morale - 5);
        }
        
        // Combat degrades condition
        this.condition = Math.max(10, this.condition - 20);
        
        this.kills += outcome.casualties;
    }
    
    takeCasualties(casualties) {
var lost = Math.min(casualties, this.quantity);
var originalQuantity = this.quantity;
        this.quantity -= lost;
        
        if (lost > 0) {
            this.addEvent(`Lost ${lost} units in combat`, 'casualties');
        }

        // Unit is destroyed if no units remain
        if (this.quantity <= 0) {
            this.isActive = false;
            this.addEvent('Unit destroyed', 'status');
        }

        // Reduce Nation military strength proportionally to casualties lost
        if (lost > 0) {
var nation = (typeof window !== 'undefined' ? window.Nation : undefined) || globalThis.Nation;
            if (nation && this.nationId) {
                if (nation.militaryUnits && nation.militaryUnits[this.type]) {
var perUnitStrength = this.effectiveStrength / Math.max(1, originalQuantity);
var strengthLost = Math.floor(perUnitStrength * lost);
                    nation.militaryStrength = Math.max(0, (nation.militaryStrength || 0) - strengthLost);
                    nation.militaryUnits[this.type] = Math.max(0, (nation.militaryUnits[this.type] || 0) - lost);
                    nation.militaryBudget = Math.max(0, (nation.militaryBudget || 0) - (this.maintenance / Math.max(1, originalQuantity)) * lost);
                }
            }
            
            // Recalculate derived values for remaining units
            this.baseStrength = this.calculateUnitStrength();
            this.maintenance = this.calculateMaintenanceCost();
            this.effectiveStrength = this.calculateEffectiveStrength();
            this.strengthContribution = this.effectiveStrength;
        }

        return lost;
    }

    // ═════════════════════════════════════════════════════════════════════════
    // UPGRADES & SPECIALIZATIONS
    // ═════════════════════════════════════════════════════════════════════════
    
    addUpgrade(upgrade) {
        this.upgrades.push({
            name: upgrade.name,
            strengthBonus: upgrade.strengthBonus || 0,
            maintenanceIncrease: upgrade.maintenanceIncrease || 0,
            added: Date.now()
        });
        
        this.addEvent(`Upgraded with ${upgrade.name}`, 'upgrade');
    }
    
    addSpecialization(specialization) {
        if (!this.specializations.includes(specialization)) {
            this.specializations.push(specialization);
            this.addEvent(`Specialized in ${specialization}`, 'training');
        }
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // UNIT MANAGEMENT
    // ═════════════════════════════════════════════════════════════════════════
    
    reinforce(additionalUnits) {
        if (!additionalUnits || additionalUnits <= 0) return;
        
        // Remove current contribution from Nation
        this.removeFromNationMilitaryStrength();
        
        this.quantity += additionalUnits;
        
        // Recalculate derived values
        this.baseStrength = this.calculateUnitStrength();
        this.maintenance = this.calculateMaintenanceCost();
        this.effectiveStrength = this.calculateEffectiveStrength();
        
        // Re-add updated contribution to Nation
        this.updateNationMilitaryStrength();
        
        this.addEvent(`Reinforced with ${additionalUnits} units`, 'reinforcement');
    }
    
    split(splitQuantity) {
        if (splitQuantity >= this.quantity || splitQuantity <= 0) {
            return null; // Cannot split
        }
        
        // Remove original unit's full contribution from Nation
        this.removeFromNationMilitaryStrength();
        
        // Create new unit with split quantity (skip nation update - we'll add it manually)
var newUnit = new MilitaryUnit(this.type, splitQuantity, this.nationId, { skipNationUpdate: true });
        newUnit.experience = this.experience;
        newUnit.morale = this.morale;
        newUnit.condition = this.condition;
        newUnit.upgrades = [...this.upgrades];
        newUnit.specializations = [...this.specializations];
        
        // Recalculate new unit's derived values
        newUnit.baseStrength = newUnit.calculateUnitStrength();
        newUnit.maintenance = newUnit.calculateMaintenanceCost();
        newUnit.effectiveStrength = newUnit.calculateEffectiveStrength();
        
        // Register new unit with Nation
        newUnit.updateNationMilitaryStrength();
        
        // Reduce original unit's quantity and recalculate
        this.quantity -= splitQuantity;
        this.baseStrength = this.calculateUnitStrength();
        this.maintenance = this.calculateMaintenanceCost();
        this.effectiveStrength = this.calculateEffectiveStrength();
        
        // Re-add original unit's reduced contribution to Nation
        this.updateNationMilitaryStrength();
        
        this.addEvent(`Split ${splitQuantity} units into new formation`, 'organization');
        
        return newUnit;
    }
    
    merge(otherUnit) {
        if (otherUnit.type !== this.type) {
            return false; // Cannot merge different unit types
        }
        
        // Remove both units' contributions from Nation
        this.removeFromNationMilitaryStrength();
        otherUnit.removeFromNationMilitaryStrength();

        // Calculate total quantity BEFORE zeroing out other unit
var totalQuantity = this.quantity + otherUnit.quantity;

        // Mark other unit as inactive and empty
var otherUnitQty = otherUnit.quantity;
        otherUnit.isActive = false;
        otherUnit.quantity = 0;

        // Weighted averages for merging stats
        this.experience = Math.floor(
            (this.experience * this.quantity + otherUnit.experience * otherUnitQty) / totalQuantity
        );

        this.morale = Math.floor(
            (this.morale * this.quantity + otherUnit.morale * otherUnitQty) / totalQuantity
        );

        this.condition = Math.floor(
            (this.condition * this.quantity + otherUnit.condition * otherUnitQty) / totalQuantity
        );

        // Merge quantities
        this.quantity = totalQuantity;

        // Recalculate derived values
        this.baseStrength = this.calculateUnitStrength();
        this.maintenance = this.calculateMaintenanceCost();
        this.effectiveStrength = this.calculateEffectiveStrength();

        // Merge upgrades and specializations
        for (const upgrade of otherUnit.upgrades) {
            if (!this.upgrades.some(u => u.name === upgrade.name)) {
                this.upgrades.push(upgrade);
            }
        }

        for (const spec of otherUnit.specializations) {
            if (!this.specializations.includes(spec)) {
                this.specializations.push(spec);
            }
        }

        // Re-add merged contribution to Nation
        this.updateNationMilitaryStrength();

        this.addEvent(`Merged with ${otherUnit.type} unit (+${otherUnitQty})`, 'organization');

        return true;
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // EVENTS & HISTORY
    // ═════════════════════════════════════════════════════════════════════════
    
    addEvent(description, type = 'info') {
var event = {
            id: Date.now(),
            timestamp: Date.now(),
            description,
            type
        };
        
        this.eventHistory.push(event);
        
        // Keep only last 50 events
        if (this.eventHistory.length > 50) {
            this.eventHistory = this.eventHistory.slice(-50);
        }
        
        return event;
    }
    
    getRecentEvents(limit = 10) {
        return this.eventHistory.slice(-limit).reverse();
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // STATISTICS & INFORMATION
    // ═════════════════════════════════════════════════════════════════════════
    
    getStats() {
        return {
            id: this.id,
            type: this.type,
            quantity: this.quantity,
            
            // Combat stats
            baseStrength: this.baseStrength,
            effectiveStrength: this.calculateEffectiveStrength(),
            condition: this.condition,
            experience: this.experience,
            morale: this.morale,
            
            // Combat history
            battlesParticipated: this.battlesParticipated,
            victories: this.victories,
            losses: this.losses,
            kills: this.kills,
            winRate: this.battlesParticipated > 0 ? (this.victories / this.battlesParticipated * 100) : 0,
            
            // Deployment
            location: this.location,
            deployment: this.deployment,
            assignment: this.assignment,
            
            // Costs
            maintenance: this.calculateMaintenanceCost(),
            
            // Modifications
            upgradeCount: this.upgrades.length,
            specializationCount: this.specializations.length,
            
            // Status
            isActive: this.isActive,
            age: Date.now() - this.created
        };
    }
    
    getCombatRating() {
var strength = this.calculateEffectiveStrength();
var experience = this.experience;
var morale = this.morale;
var rating = 'Recruit';
var combined = (strength / 100) + (experience / 50) + (morale / 50);
        
        if (combined >= 15) rating = 'Elite';
        else if (combined >= 10) rating = 'Veteran';
        else if (combined >= 6) rating = 'Regular';
        else if (combined >= 3) rating = 'Trained';
        
        return rating;
    }
    
    getStatusSummary() {
var status = [];
        
        if (!this.isActive) status.push('Inactive');
        if (this.condition < 50) status.push('Poor Condition');
        if (this.morale < 50) status.push('Low Morale');
        if (this.quantity === 0) status.push('No Units');
        if (this.deployment === 'combat') status.push('In Combat');
        
        return status.length > 0 ? status : ['Operational'];
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // UPDATE CYCLE
    // ═════════════════════════════════════════════════════════════════════════
    
    update() {
        if (!this.isActive || this.quantity <= 0) return;
        
        // Natural condition degradation
        if (this.deployment === 'combat') {
            this.condition = Math.max(0, this.condition - 2);
        } else if (this.deployment === 'patrol') {
            this.condition = Math.max(0, this.condition - 0.5);
        }
        
        // Morale changes based on deployment
        if (this.deployment === 'garrison') {
            this.morale = Math.min(100, this.morale + 0.5);
        } else if (this.deployment === 'combat') {
            this.morale = Math.max(25, this.morale - 1);
        }
        
        // Experience decay if not in use
        if (this.deployment === 'garrison') {
            this.experience = Math.max(0, this.experience - 0.1);
        }
    }
    
    // ═════════════════════════════════════════════════════════════════════════
    // SERIALIZATION
    // ═════════════════════════════════════════════════════════════════════════
    
    serialize() {
        return {
            id: this.id,
            type: this.type,
            quantity: this.quantity,
            nationId: this.nationId,
            created: this.created,
            
            // Status
            isActive: this.isActive,
            condition: this.condition,
            experience: this.experience,
            morale: this.morale,
            
            // Deployment
            location: this.location,
            deployment: this.deployment,
            assignment: this.assignment,
            
            // Combat history
            battlesParticipated: this.battlesParticipated,
            victories: this.victories,
            losses: this.losses,
            kills: this.kills,
            
            // Modifications
            upgrades: [...this.upgrades],
            specializations: [...this.specializations],
            
            // Events
            eventHistory: [...this.eventHistory]
        };
    }
    
    static deserialize(data) {
var unit = new MilitaryUnit(data.type, data.quantity, data.nationId, { skipNationUpdate: true });
        
        // Restore properties
        unit.id = data.id;
        unit.created = data.created || Date.now();
        
        // Status
        unit.isActive = data.isActive !== undefined ? data.isActive : true;
        unit.condition = data.condition || 100;
        unit.experience = data.experience || 0;
        unit.morale = data.morale || 100;
        
        // Deployment
        unit.location = data.location || null;
        unit.deployment = data.deployment || 'garrison';
        unit.assignment = data.assignment || null;
        
        // Combat history
        unit.battlesParticipated = data.battlesParticipated || 0;
        unit.victories = data.victories || 0;
        unit.losses = data.losses || 0;
        unit.kills = data.kills || 0;
        
        // Modifications
        unit.upgrades = data.upgrades || [];
        unit.specializations = data.specializations || [];
        
        // Events
        unit.eventHistory = data.eventHistory || [];
        
        // Recalculate derived values from restored data
        unit.baseStrength = unit.calculateUnitStrength();
        unit.maintenance = unit.calculateMaintenanceCost();
        unit.effectiveStrength = unit.calculateEffectiveStrength();
        
        // Register deserialized unit with Nation's military tracking
        unit.updateNationMilitaryStrength();
        
        return unit;
    }
}

// Make available globally
if (typeof window !== 'undefined') {
    window.MilitaryUnit = MilitaryUnit;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MilitaryUnit;
}

