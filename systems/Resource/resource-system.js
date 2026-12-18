<<<<<<< HEAD
/**
 * Resource System - Empire Builder
 * Sovereignty Epochs (Empire.2)
 *
 * Handles staged mineral resources (7 minerals × 5 stages), food/water
 * production and consumption, World Bank staged pricing with complex
 * currency-based tax rates, global resource monitoring, and food/water
 * timed bonus effects.
 *
 * Follows the same class pattern as ImprovementsSystem / ProjectsSystem.
 *
 * Tax rate design: mirrors WorldBankSystem.calculateTaxInterestRate()
 * (world-bank-system.js:376) — complex, currency-based, not flat.
 *
 * Resource target stock: wb.targets[resource] — World Bank's target
 * inventory level. Price adjusts on inventory/target ratio.
 *
 * Food/water 72h purchase tracking: records each food/water buy with
 * turn number; price factor decays over 72 hours (oldest = least effect).
 */

if (typeof require !== 'undefined') {
    globalThis.EQUIPMENT_WORLD_BANK_PRICES = require("../../assets/data/equipment/chests.js").EQUIPMENT_WORLD_BANK_PRICES;
    globalThis.EquipmentLootSystemInstance = require("../Equipment/equipment-loot-system.js").EquipmentLootSystemInstance;
}

class ResourceSystem {
    constructor() {
        this.isInitialized = false;

        // ── Stage / transition constants ─────────────────────────────────
        this.minerals = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];
        this.stages = ['raw', 'stage1', 'stage2', 'stage3', 'manufactured'];
        this.stageMultipliers = { raw: 1, stage1: 2, stage2: 4, stage3: 8, manufactured: 16 };
        this.transitionChain = {
            raw: 'stage1',
            stage1: 'stage2',
            stage2: 'stage3',
            stage3: 'manufactured',
        };
        this.conversionRatio = 2; // 2 units of stage N → 1 unit of stage N+1

        // ── Production settings ──────────────────────────────────────────
        this.baseProductionRate = 1.0; // raw per improvement per turn
        this.stackBonuses = [0, 0, 0.33, 0.75, 1.25]; // index = Math.min(count,5)-1
        // Transition: 1 slot per improvement per turn, priority to higher stages
        // Stacking bonus: count 1-3: +0, count 4: +1, count 5: +2 (precisionCasting doubles, supremeAssembly triples)

        // ── Food/water settings ──────────────────────────────────────────
        this.foodWaterProductionRate = 0.25; // per turn per project
        this.foodWaterIntuitionCost = 10;    // base intuition cost per consumption
        this.foodWaterDurationTurns = 2;
        this.foodWaterBasePrice = 50;        // must be > mineral raw base price (1.0)
        this.foodWaterPurchaseWindowHours = 72; // 72-hour purchase tracking window

        // ── Effect key mapping (plan §4.2.3) ─────────────────────────────
        // Each entry: { target, mode }
        //   mode 'mult1plus'     → target *= (1 + val)   [val can be +/-]
        //   mode 'mult1minus'    → target *= (1 - val)   [val positive = benefit]
        //   mode 'costUpDown'    → tempMilitaryCost/Upkeep: benefit ×(1-val), penalty ×(1+val)
        //   mode 'add'           → target += val
        //   mode 'addX5'         → target += val × 5
        this.effectKeyMap = {
            soldierEffectiveness:     { target: 'improvementEffects.soldierEffectiveness',     mode: 'mult1plus' },
            tankEffectiveness:        { target: 'improvementEffects.tankEffectiveness',        mode: 'mult1plus' },
            aircraftEffectiveness:    { target: 'improvementEffects.aircraftEffectiveness',    mode: 'mult1plus' },
            shipEffectiveness:        { target: 'improvementEffects.shipEffectiveness',        mode: 'mult1plus' },
            militaryStrength:         { target: 'policyEffects.militaryStrength',              mode: 'mult1plus' },
            militaryMorale:           { target: 'nationStats.militaryMorale',                  mode: 'mult1plus' },
            purchaseCost:             { target: 'tempMilitaryCost',                            mode: 'costUpDown' },
            upkeepCost:               { target: 'tempMilitaryUpkeep',                          mode: 'costUpDown' },
            nukeMissileInfraDamage:   { target: 'policyEffects.nukeMissileInfraDamage',        mode: 'mult1plus' },
            taxRate:                  { target: 'policyEffects.taxEfficiency',                 mode: 'mult1plus' },
            buildingCostReduction:    { target: 'policyEffects.buildingCostReduction',         mode: 'mult1minus' },
            buildingUpkeepReduction:  { target: 'policyEffects.buildingUpkeepReduction',       mode: 'mult1minus' },
            taxableIncome:            { target: 'improvementEffects.taxableIncomeBonus',       mode: 'mult1plus' },
            energyRegen:              { target: 'improvementEffects.energyRegenModifier',      mode: 'mult1plus' },
            intuitionRegen:           { target: 'improvementEffects.intuitionRegenModifier',   mode: 'mult1plus' },
            literacyBonus:            { target: 'improvementEffects.literacyBonus',            mode: 'mult1plus' },
            happiness:                { target: 'edictEffects.happinessModifier',              mode: 'add' },
            environment:              { target: 'improvementEffects.treeEnvironmentBonus',     mode: 'addX5' },
            pollution:                { target: 'improvementEffects.pollutionModifier',        mode: 'mult1plus' },
            crime:                    { target: 'improvementEffects.crimeModifier',            mode: 'mult1plus' },
            militaryRecruitmentRate:  { target: 'policyEffects.militaryRecruitmentRate',       mode: 'mult1plus' },
            militaryTrainingSpeed:    { target: 'policyEffects.militaryTrainingSpeed',         mode: 'mult1plus' },
            criticalChanceBoost:      { target: 'nationStats.criticalChanceBoost',             mode: 'add' },
            criticalDamageBoost:      { target: 'nationStats.criticalDamageBoost',             mode: 'add' },
            parryChanceBoost:         { target: 'nationStats.parryChanceBoost',                mode: 'add' },
            parryBlockBoost:          { target: 'nationStats.parryBlockBoost',                 mode: 'add' },
        };

        // ── Food types (plan §4.1) ───────────────────────────────────────
        // benefit: military, penalty: econ. value = signed number.
        this.foodTypes = {
            burger:  { name: 'Burger',  category: 'food',  benefit: { key: 'soldierEffectiveness',     value: 0.50 }, penalty: { key: 'taxRate',                     value: -0.075 }, duration: 2, intuitionCost: 10 },
            cake:    { name: 'Cake',    category: 'food',  benefit: { key: 'tankEffectiveness',        value: 0.50 }, penalty: { key: 'buildingCostReduction',       value: -0.10 }, duration: 2, intuitionCost: 10 },
            cookie:  { name: 'Cookie',  category: 'food',  benefit: { key: 'aircraftEffectiveness',    value: 0.50 }, penalty: { key: 'buildingUpkeepReduction',     value: -0.10 }, duration: 2, intuitionCost: 10 },
            donut:   { name: 'Donut',   category: 'food',  benefit: { key: 'shipEffectiveness',        value: 0.50 }, penalty: { key: 'taxableIncome',               value: -0.10 }, duration: 2, intuitionCost: 10 },
            hotdog:  { name: 'Hotdog',  category: 'food',  benefit: [{ key: 'criticalChanceBoost', value: 0.20 }, { key: 'criticalDamageBoost', value: 1.00 }], penalty: { key: 'taxRate', value: -0.075 }, duration: 2, intuitionCost: 10 },
            pizza:   { name: 'Pizza',   category: 'food',  benefit: { key: 'militaryMorale',           value: 0.25 }, penalty: { key: 'intuitionRegen',                value: -0.15 }, duration: 2, intuitionCost: 10 },
            ramen:   { name: 'Ramen',   category: 'food',  benefit: [{ key: 'parryChanceBoost', value: 0.20 }, { key: 'parryBlockBoost', value: 0.20 }], penalty: { key: 'literacyBonus', value: -0.20 }, duration: 2, intuitionCost: 10 },
            salad:   { name: 'Salad',   category: 'food',  benefit: { key: 'purchaseCost',  unitType: 'tank',    value: 0.15 }, penalty: { key: 'happiness',               value: -0.15 }, duration: 2, intuitionCost: 10 },
            steak:   { name: 'Steak',   category: 'food',  benefit: { key: 'purchaseCost',  unitType: 'aircraft',value: 0.15 }, penalty: { key: 'environment',             value: -0.15 }, duration: 2, intuitionCost: 10 },
            sushi:   { name: 'Sushi',   category: 'food',  benefit: { key: 'purchaseCost',  unitType: 'ship',    value: 0.15 }, penalty: { key: 'pollution',                 value: 0.15 }, duration: 2, intuitionCost: 10 },
            taco:    { name: 'Taco',    category: 'food',  benefit: { key: 'nukeMissileInfraDamage',   value: 0.33 }, penalty: { key: 'crime',                           value: 0.15 }, duration: 2, intuitionCost: 10 },
        };

        // ── Water types (plan §4.2) ──────────────────────────────────────
        // benefit: econ, penalty: military. value = signed number.
        this.waterTypes = {
            beer:        { name: 'Beer',        category: 'water', benefit: { key: 'taxRate',                    value: 0.075 }, penalty: { key: 'tankEffectiveness',         value: -0.50 }, duration: 2, intuitionCost: 10 },
            coffee:      { name: 'Coffee',      category: 'water', benefit: { key: 'buildingCostReduction',     value: 0.10 }, penalty: { key: 'aircraftEffectiveness',     value: -0.50 }, duration: 2, intuitionCost: 10 },
            'energy-drink': { name: 'Energy Drink', category: 'water', benefit: { key: 'buildingUpkeepReduction',value: 0.10 }, penalty: { key: 'shipEffectiveness',         value: -0.50 }, duration: 2, intuitionCost: 10 },
            juice:       { name: 'Juice',       category: 'water', benefit: { key: 'taxableIncome',             value: 0.10 }, penalty: { key: 'militaryStrength',            value: -0.25 }, duration: 2, intuitionCost: 10 },
            liquor:      { name: 'Liquor',      category: 'water', benefit: { key: 'energyRegen',               value: 0.50 }, penalty: [{ key: 'criticalChanceBoost', value: -0.20 }, { key: 'criticalDamageBoost', value: -1.00 }], duration: 2, intuitionCost: 10 },
            milk:        { name: 'Milk',        category: 'water', benefit: { key: 'intuitionRegen',            value: 0.15 }, penalty: [{ key: 'parryChanceBoost', value: -0.20 }, { key: 'parryBlockBoost', value: -0.20 }], duration: 2, intuitionCost: 10 },
            milkshake:   { name: 'Milkshake',   category: 'water', benefit: { key: 'literacyBonus',             value: 0.20 }, penalty: { key: 'purchaseCost',  unitType: 'tank',    value: 0.15 }, duration: 2, intuitionCost: 10 },
            smoothie:    { name: 'Smoothie',    category: 'water', benefit: { key: 'happiness',                 value: 0.15 }, penalty: { key: 'purchaseCost',  unitType: 'aircraft',value: 0.15 }, duration: 2, intuitionCost: 10 },
            soda:        { name: 'Soda',        category: 'water', benefit: { key: 'environment',               value: 0.15 }, penalty: { key: 'purchaseCost',  unitType: 'ship',    value: 0.15 }, duration: 2, intuitionCost: 10 },
            water:       { name: 'Water',       category: 'water', benefit: { key: 'pollution',                 value: -0.15 }, penalty: { key: 'nukeMissileInfraDamage',      value: -0.33 }, duration: 2, intuitionCost: 10 },
            wine:        { name: 'Wine',        category: 'water', benefit: { key: 'crime',                     value: -0.15 }, penalty: { key: 'soldierEffectiveness',        value: -0.50 }, duration: 2, intuitionCost: 10 },
        };

        // Combined lookup for consumeFoodWater()
        this.consumableTypes = {};
        for (const [key, def] of Object.entries(this.foodTypes)) this.consumableTypes[key] = def;
        for (const [key, def] of Object.entries(this.waterTypes)) this.consumableTypes[key] = def;

        // ── Unit types that use tempMilitaryCost/Upkeep ──────────────────
        this.costUnitTypes = ['soldier', 'tank', 'aircraft', 'ship'];

        this.isInitialized = true;
    }

    /**
     * Initialize the resource system (called from constructor).
     */
    initialize() {
        if (this.isInitialized) return;
        this.bindEvents();
        this.isInitialized = true;
    }

    /**
     * Bind event listeners.
     * Note: world.js also calls processTurn/processFoodWater directly
     * (see plan §10.5). This EventBus binding is for event-driven usage.
     */
    bindEvents() {
var bus = typeof window !== 'undefined' ? window.EventBus : (typeof EventBus !== 'undefined' ? EventBus : null);
        if (bus) {
            bus.on('turn_processed', this._onTurnProcessed.bind(this));
        }
    }

    _onTurnProcessed(data) {
var nation = data && data.nation ? data.nation : null;
        if (nation) {
            this.processTurn(nation);
            this.processFoodWater(nation);
            this.applyActiveBonuses(nation);
        }
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Default nation resource state
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Returns the default staged resource object for a new nation.
     * Matches plan §3.5 exactly.
     */
    getDefaultNationResources() {
var resources = { money: 10_000_000 };
        for (const mineral of this.minerals) {
            resources[mineral] = { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 };
        }
        resources.food = 0;
        resources.water = 0;
        resources.foodTypes = {};
        resources.waterTypes = {};
var foodTypes = ['burger', 'cake', 'cookie', 'donut', 'hotdog', 'pizza', 'ramen', 'salad', 'steak', 'sushi', 'taco'];
var waterTypes = ['beer', 'coffee', 'energy-drink', 'juice', 'liquor', 'milk', 'milkshake', 'smoothie', 'soda', 'water', 'wine'];
        foodTypes.forEach(t => { resources.foodTypes[t] = 0; });
        waterTypes.forEach(t => { resources.waterTypes[t] = 0; });
        resources.tempMilitaryCost = {};
        resources.tempMilitaryUpkeep = {};
        return resources;
    }

    /**
     * Returns the default resourceWonderEffects object.
     */
    getDefaultResourceWonderEffects() {
        return {
            supremeMining:  { active: false, stackBonus: 0 },
            supremeAssembly: { active: false, bonusSlots: 0 },
            planetaryCoreTap: { active: false },
            cleanExtraction: { active: false },
            automatedFoundryNetwork: { active: false },
            quantumAssemblyMatrix: { active: false },
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Global resource monitoring
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Compute global resource totals across all nations.
     * Returns shape matching plan §3:
     *   { steel: { raw: {totalAmount, producerCount}, stage1: {...}, ..., rawProducerCount, totalAllStages }, ...,
     *     food: {totalAmount, producerCount}, water: {totalAmount, producerCount} }
     */
    computeGlobalResources(allNations) {
var globalResources = {};

        for (const mineral of this.minerals) {
            globalResources[mineral] = {};
var totalAllStages = 0;
var rawProducerCount = 0;

            for (const stage of this.stages) {
var totalAmount = 0;
var producerCount = 0;
                for (const nation of allNations) {
var res = nation.resources && nation.resources[mineral];
                    if (res && res[stage] > 0) {
                        totalAmount += res[stage];
                        producerCount += 1;
                    }
                }
                globalResources[mineral][stage] = { totalAmount, producerCount };
                totalAllStages += totalAmount;
                if (stage === 'raw') {
                    // rawProducerCount = nations with production improvement > 0
                    for (const nation of allNations) {
var prodKey = this._productionImprovementKey(mineral);
                        if (nation.improvements && nation.improvements[prodKey] > 0) {
                            rawProducerCount += 1;
                        }
                    }
                }
            }
            globalResources[mineral].rawProducerCount = rawProducerCount;
            globalResources[mineral].totalAllStages = totalAllStages;
        }

        // Food / water (flat)
        for (const fw of ['food', 'water']) {
var totalAmount = 0;
var producerCount = 0;
var projKey = fw === 'food' ? 'foodProduction' : 'waterProduction';
            for (const nation of allNations) {
var amt = nation.resources && nation.resources[fw] !== undefined ? nation.resources[fw] : 0;
                totalAmount += amt;
                if (nation.projects && nation.projects[projKey] > 0) producerCount += 1;
            }
            globalResources[fw] = { totalAmount, producerCount };
        }

        return globalResources;
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Mineral production
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate raw production for a mineral resource.
     * base = 1.0 × count; stackBonus from stackBonuses array; supremeMining wonder
     * doubles stackBonus for stacks >= 3; advancedExtraction project doubles base rate;
     * extractionSynergy project increases max stack bonus to +250%; planetaryCoreTap wonder ×3.
     */
    calculateRawProduction(nation, resourceKey) {
var prodKey = this._productionImprovementKey(resourceKey);
var count = nation.improvements && nation.improvements[prodKey] ? nation.improvements[prodKey] : 0;
        if (count === 0) return 0;
var base = this.baseProductionRate * count;
var stackIndex = Math.min(count, 5) - 1;
var stackBonus = this.stackBonuses[stackIndex] || 0;

        // Advanced Extraction project: doubles base rate (1.0 → 2.0 per improvement)
        if (nation.projectEffects?.advancedExtraction) {
            base *= 2;
        }

        // Supreme Mining wonder: doubles stack bonus for stacks >= 3
var wonderEffects = nation.wonderEffects;
        if (wonderEffects && wonderEffects.supremeMineEfficiency && count >= 3) {
            stackBonus = Math.min(stackBonus * 2, 2.5); // cap at +250% (3.5x total)
        }

        // Extraction Synergy project: ensures max stack bonus of +250% at count 5
        if (nation.projectEffects?.extractionSynergy && count >= 5) {
            stackBonus = Math.max(stackBonus, 2.5);
        }

        // Base production with stack bonus
        var production = base * (1 + stackBonus) * (1 + (nation.equipmentProductionBonus || 0)) * (1 + (nation.productionBonus || 0)) * (1 + (globalThis.EquipmentLootSystemInstance.getResourceBonus(nation)[resourceKey] || 0) / 100) * (nation.relicBoosts?.rawProductionMult || 1);

        // Planetary Core Tap wonder: ×3 multiplier after all other multipliers
        if (wonderEffects && wonderEffects.planetaryCoreTap) {
            production *= 3;
        }

        // Industrial zone boost is applied in world-zone-modifiers.js to resourceProduction.rawProduced

        return production;
    }

    /**
     * Calculate transition capacity for a mineral resource.
     * Base = count × 2 input units per cycle. Converted pairs capped at count.
     * supremeAssembly wonder reduces timer gate by 1 (used in processTurn).
     */
    calculateTransitionCapacity(nation, resourceKey) {
var transKey = this._transitionImprovementKey(resourceKey);
var count = nation.improvements && nation.improvements[transKey] ? nation.improvements[transKey] : 0;
        return count * this.transitionCapacityPerImprovement; // input units per cycle
    }

    _productionImprovementKey(resourceKey) {
var map = {
            steel: 'steelMill', bronze: 'bronzeSmelter', lead: 'leadRefinery',
            aluminum: 'aluminumSmelter', copper: 'copperRefinery',
            uranium: 'uraniumEnrichmentPlant', gasoline: 'gasolineRefinery',
        };
        return map[resourceKey];
    }

    _transitionImprovementKey(resourceKey) {
var map = {
            steel: 'steelFoundry', bronze: 'bronzeCasting', lead: 'leadCasting',
            aluminum: 'aluminumExtrusion', copper: 'copperDrawing',
            uranium: 'uraniumFuelFabrication', gasoline: 'gasolineBlending',
        };
        return map[resourceKey];
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Per-turn processing (minerals + food/water)
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Process one turn of mineral production and staging for a nation.
     * Called from world.js processTurn() (plan §10.5).
     */
    processTurn(nation) {
        if (!nation.resources) return;

        // Initialize production tracking for this turn
        if (!nation.resourceProduction) nation.resourceProduction = {};
        nation.resourceProduction.rawProduced = nation.resourceProduction.rawProduced || {};
        nation.resourceProduction.manufacturedProduced = nation.resourceProduction.manufacturedProduced || {};

        for (const mineral of this.minerals) {
            // Ensure resource object exists
            if (!nation.resources[mineral]) {
                nation.resources[mineral] = { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 };
            }
var res = nation.resources[mineral];

            // 1. Add raw production to raw stage
var rawProd = this.calculateRawProduction(nation, mineral);
            if (rawProd > 0) {
                res.raw += rawProd;
                // Track raw production
                nation.resourceProduction.rawProduced[mineral] = (nation.resourceProduction.rawProduced[mineral] || 0) + rawProd;
            }

            // 2. Calculate transition slots with all modifiers
            //    Base: 1 slot per improvement (Automated Foundry Network doubles to 2)
            //    Stacking: count 1-3: +0, count 4: +1, count 5: +2
            //    Precision Casting project: doubles stacking bonus
            //    Supreme Assembly wonder: triples stacking bonus (after project)
            //    Quantum Assembly Matrix wonder: doubles ALL slots at count 5
var transKey = this._transitionImprovementKey(mineral);
var transCount = nation.improvements && nation.improvements[transKey]
                ? nation.improvements[transKey]
                : 0;
var wonderEffects = nation.wonderEffects;

            // Base slots (1 per improvement, doubled by Automated Foundry Network)
var baseSlots = transCount * (wonderEffects?.automatedFoundryNetwork ? 2 : 1);

            // Stacking bonus
var stackingBonus = this._getTransitionStackingBonus(transCount, nation);

            // Total before Quantum Assembly Matrix
var totalSlots = baseSlots + stackingBonus;

            // Quantum Assembly Matrix: doubles ALL slots at count 5
            if (wonderEffects?.quantumAssemblyMatrix && transCount === 5) {
                totalSlots *= 2;
            }

var slotsRemaining = totalSlots;

            // 3. Process stages in PRIORITY ORDER: highest value first (manufactured ← stage3 ← stage2 ← stage1 ← raw)
            //    Each slot converts 2 units → 1 unit of next stage
            //    Can touch any/all stages each turn, higher stages first
            const stages = ['stage3', 'stage2', 'stage1', 'raw'];

            for (const stage of stages) {
var nextStage = this.transitionChain[stage];
                if (!nextStage) continue;

                // How many 2-unit pairs available at this stage
var available = Math.floor((res[stage] || 0) / 2);
                if (available === 0) continue;

                // Use slots for this stage (up to available pairs and remaining slots)
var transitions = Math.min(available, slotsRemaining);
                if (transitions === 0) continue;

                // Consume input, produce output
                res[stage] -= transitions * 2;
                // Relic: Transition Bell — produces +1 extra Manufactured per transition (2→3 total)
var manufacturedBonus = (nextStage === 'manufactured' && nation.relicBoosts?.transitionBell) ? 2 : 1;
                res[nextStage] = (res[nextStage] || 0) + transitions * manufacturedBonus;
                slotsRemaining -= transitions;

                // Track manufactured production when stage3 → manufactured
                if (nextStage === 'manufactured') {
                    nation.resourceProduction.manufacturedProduced[mineral] = (nation.resourceProduction.manufacturedProduced[mineral] || 0) + transitions * manufacturedBonus;
                }

                if (slotsRemaining === 0) break;
            }
        }
    }

    /**
     * Get stacking bonus transition slots for transition improvements.
     * Transparent formula:
     *   count 1-3: +0 bonus slots
     *   count 4: +1 bonus slot
     *   count 5: +2 bonus slots
     *   Precision Casting project: doubles the bonus
     *   Supreme Assembly wonder: triples the bonus (after project)
     *   Max total slots at 5 improvements: 5 base + 2 bonus = 7 (or 5 + 12 = 17 with project+wonder).
     */
    _getTransitionStackingBonus(count, nation) {
        if (count <= 3) return 0;
        var bonus = (count === 4) ? 1 : 2; // count 4: +1, count 5: +2

        // Precision Casting project: doubles the stacking bonus
        if (nation.projectEffects?.precisionCasting) {
            bonus *= 2; // count 4: +2, count 5: +4
        }

        // Supreme Assembly wonder: triples the bonus (after project)
        var wonderEffects = nation.wonderEffects;
        if (wonderEffects?.supremeAssemblyEfficiency) {
            bonus *= 3; // count 4: +6, count 5: +12 (or +3/+6 without project)
        }

        return bonus;
    }

    /**
     * Process one turn of food/water production for a nation.
     * Called from world.js processTurn() (plan §10.5).
     */
    processFoodWater(nation) {
        if (!nation.resources) return;
var foodCount = nation.projects && nation.projects.foodProduction ? nation.projects.foodProduction : 0;
var waterCount = nation.projects && nation.projects.waterProduction ? nation.projects.waterProduction : 0;

        // Relic: Edible Egg — Food production ×100% (only if food production project)
var foodRate = this.foodWaterProductionRate;
        if (foodCount > 0 && nation.relicBoosts?.edibleEgg) {
            foodRate = foodRate * 2; // +100%
        }

        // Relic: Mysterious Egg — 0.1 of ALL food types instead of 0.25 of nation food type
var mysteriousEggActive = false;
        if (foodCount > 0 && nation.relicBoosts?.mysteriousEgg) {
            mysteriousEggActive = true;
            foodRate = 0.1; // override: 0.1 per all food types instead of 0.25 per nation food type
        }

        // Relic: Potable Drink — Water production ×100% (only if water production project)
var waterRate = this.foodWaterProductionRate;
        if (waterCount > 0 && nation.relicBoosts?.potableDrink) {
            waterRate = waterRate * 2; // +100%
        }

        // Relic: Mysterious Drink — 0.1 of ALL water types instead of 0.25 of nation water type
var mysteriousDrinkActive = false;
        if (waterCount > 0 && nation.relicBoosts?.mysteriousDrink) {
            mysteriousDrinkActive = true;
            waterRate = 0.1; // override: 0.1 per all water types instead of 0.25 per nation water type
        }

        if (foodCount > 0) {
            if (mysteriousEggActive) {
                // Produces 0.1 of ALL food types instead of 0.25 of nation's food type
var foodTypes = ['burger', 'cake', 'cookie', 'donut', 'hotdog', 'pizza', 'ramen', 'salad', 'steak', 'sushi', 'taco'];
                for (const ft of foodTypes) {
                    nation.resources.foodTypes = nation.resources.foodTypes || {};
                    nation.resources.foodTypes[ft] = (nation.resources.foodTypes[ft] || 0) + foodRate;
                }
                // Also add to generic food pool
                nation.resources.food = (nation.resources.food || 0) + foodRate * foodCount;
            } else {
                nation.resources.food = (nation.resources.food || 0) + foodRate * foodCount;
            }
        }
        if (waterCount > 0) {
            if (mysteriousDrinkActive) {
                // Produces 0.1 of ALL water types instead of 0.25 of nation's water type
var waterTypes = ['beer', 'coffee', 'energy-drink', 'juice', 'liquor', 'milk', 'milkshake', 'smoothie', 'soda', 'water', 'wine'];
                for (const wt of waterTypes) {
                    nation.resources.waterTypes = nation.resources.waterTypes || {};
                    nation.resources.waterTypes[wt] = (nation.resources.waterTypes[wt] || 0) + waterRate;
                }
                // Also add to generic water pool
                nation.resources.water = (nation.resources.water || 0) + waterRate * waterCount;
            } else {
                nation.resources.water = (nation.resources.water || 0) + waterRate * waterCount;
            }
        }
    }

    // ═════════════════════════════════════════════════════════════════════════
    // World Bank pricing
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate the complex resource tax rate for a nation.
     * Mirrors WorldBankSystem.calculateTaxInterestRate() (world-bank-system.js:376)
     * but adapted for resource trades. NOT a flat rate.
     *
     * Factors:
     *   - baseRate = 0.005 (0.5%)
     *   - Currency usage: more nations on currency = more stable = lower rate
     *   - Stacked taxes: more nations stacking taxes = higher demand = higher rate
     *   - Volatility: other currencies rising/falling = uncertainty = higher rate
     *   - Global tax multiplier (inverse of global rise multiplier)
     *   - World Lottery rate impact (inverse: bank payouts lower tax rates)
     *
     * Returns a decimal rate (e.g. 0.025 = 2.5%), clamped 0 to 0.15.
     */
    calculateResourceTaxRate(nation, worldBankState) {
        if (!nation || !nation.currency) return 0.005;
var currencyKey = nation.currency;

        // Determine totalNations before using it in currency usage calc
var totalNations = worldBankState && worldBankState.totalNations !== undefined
            ? worldBankState.totalNations
            : (nation.allianceNations ? nation.allianceNations.length : 1);

        // Factor 1: Currency usage
var nationsOnCurrency = 0;
        if (worldBankState && worldBankState.currencyStats) {
var stats = worldBankState.currencyStats[currencyKey];
            nationsOnCurrency = stats ? (stats.pctOfNations ? Math.round(stats.pctOfNations / 100 * totalNations) : 0) : 0;
        }
var usageFactor = totalNations > 0 ? nationsOnCurrency / totalNations : 0;

        // Factor 2: Stacked taxes
var nationsWithStackedTaxes = 0;
        if (worldBankState && worldBankState.nationsWithStackedTaxes !== undefined) {
            nationsWithStackedTaxes = worldBankState.nationsWithStackedTaxes[currencyKey] || 0;
        }
var stackedFactor = nationsOnCurrency > 0 ? nationsWithStackedTaxes / nationsOnCurrency : 0;

        // Factor 3: Volatility from other currencies
var volatilityFactor = 0;
        if (worldBankState && worldBankState.currencyStats) {
var baseRate = 100; // canonical baseRate from CURRENCIES
var totalVol = 0;
var count = 0;
            for (const [key, stats] of Object.entries(worldBankState.currencyStats)) {
                if (key === currencyKey) continue;
var currentRate = stats.rate || stats.baseRate || 100;
var change = Math.abs(currentRate - baseRate) / baseRate;
                totalVol += change;
                count++;
            }
            volatilityFactor = count > 0 ? totalVol / count : 0;
        }

        // Combined rate (mirrors calculateTaxInterestRate)
var baseRate = 0.005;
var rate = baseRate * (1 + usageFactor * 0.5) * (1 + stackedFactor * 1.0) * (1 + volatilityFactor * 0.5);

        // Global tax multiplier (inverse of global rise: when global rates rise, taxes fall)
        // Use worldBankState.globalRiseMultiplier if available, else neutral 1.0
var globalRiseMult = worldBankState && worldBankState.globalRiseMultiplier !== undefined
            ? worldBankState.globalRiseMultiplier
            : 1.0;
var globalTaxMult = Math.max(0.5, Math.min(2.0, 1 / globalRiseMult));
        rate = rate * globalTaxMult;

        // World Lottery rate impact (inverse for taxes)
var lotteryImpact = worldBankState && worldBankState.lotteryRateImpactMultiplier !== undefined
            ? worldBankState.lotteryRateImpactMultiplier
            : 1.0;
        rate = rate / lotteryImpact;

        return Math.min(Math.max(rate, 0), 0.15); // 0% to 15%
    }

    /**
     * Get the food/water 72-hour purchase price factor.
     * Purchases in the last 72h raise price; effect decays the older the purchase.
     * decayWeight = max(0, 1 - ageInHours / 72) — 1.0 at 0h, 0.0 at 72h+.
     * Note: purchase history timestamps use Date.now() milliseconds.
     */
    getFoodWaterPurchase72hFactor(resourceKey, worldBankState) {
        if (resourceKey !== 'food' && resourceKey !== 'water') return 1.0;
        if (!worldBankState || !worldBankState.foodWaterPurchaseHistory) return 1.0;
var history = worldBankState.foodWaterPurchaseHistory[resourceKey] || [];
        if (history.length === 0) return 1.0;
var windowMs = this.foodWaterPurchaseWindowHours * 60 * 60 * 1000;
var now = Date.now();
var totalWeightedAmount = 0;
        for (const entry of history) {
var ageMs = now - entry.at;
            if (ageMs > windowMs) continue; // outside 72h window
var ageHours = ageMs / (60 * 60 * 1000);
var decayWeight = Math.max(0, 1 - ageHours / this.foodWaterPurchaseWindowHours);
            totalWeightedAmount += entry.amount * decayWeight;
        }

        // Factor: 1 + (weighted amount / 10000) — each 10,000 units weighted adds 10%
var factor = 1 + Math.min(totalWeightedAmount / 10000, 1.0);
        return factor;
    }

    /**
     * Record a food/water purchase for 72-hour price tracking.
     * Called from worldBankBuy after a successful purchase.
     */
    recordFoodWaterPurchase(resourceKey, amount, worldBankState, at) {
        if (resourceKey !== 'food' && resourceKey !== 'water') return;
        if (!worldBankState) return;
        worldBankState.foodWaterPurchaseHistory = worldBankState.foodWaterPurchaseHistory || {};
        worldBankState.foodWaterPurchaseHistory[resourceKey] = worldBankState.foodWaterPurchaseHistory[resourceKey] || [];
        worldBankState.foodWaterPurchaseHistory[resourceKey].push({ amount, at: at || Date.now() });

        // Prune entries older than 72 hours
var windowMs = this.foodWaterPurchaseWindowHours * 60 * 60 * 1000;
var now = at || Date.now();
        worldBankState.foodWaterPurchaseHistory[resourceKey] = worldBankState.foodWaterPurchaseHistory[resourceKey].filter(
            e => now - e.at <= windowMs
        );
    }

    /**
     * Calculate buy/sell price for a resource.
     * resourceKey: mineral key or 'food'/'water'
     * stage: 'raw'|'stage1'|'stage2'|'stage3'|'manufactured' for minerals, null for food/water
     * globalData: result of computeGlobalResources()
     * nation: the buying/selling nation (for complex tax rate)
     * worldBankState: this.state.worldBank (for targets, inventory, currency stats, purchase history)
     */
    getWorldBankPrice(resourceKey, stage, globalData, nation, worldBankState) {
var basePrice;
var globalTotalAmount = 0;
var producerCount = 0;
        // Normalize compound mineral keys (e.g. 'steel-raw') into bare mineral + stage.
        // Callers (world-trade.js, world-actions.js, world.js) pass catalog compound
        // keys with stage=null; without this, minerals fell through to the food/water
        // branch and were priced at the food/water base (50) instead of stage-multiplied.
        if (resourceKey && typeof resourceKey === 'string' && resourceKey.includes('-')) {
var parsed = this.parseCompoundKey(resourceKey);
            if (this.minerals.includes(parsed.resource) && parsed.stage) {
                resourceKey = parsed.resource;
                stage = parsed.stage;
            }
        }
var isMineral = this.minerals.includes(resourceKey);
var isEquipment = Object.keys(EQUIPMENT_WORLD_BANK_PRICES).includes(resourceKey);

        if (isMineral) {
            // Base price by stage multiplier — raw base price = 1 currency unit
var rawBasePrice = 1;
            basePrice = rawBasePrice * (this.stageMultipliers[stage] || 1);
var g = globalData && globalData[resourceKey];
            if (g) {
                globalTotalAmount = g[stage] ? g[stage].totalAmount : 0;
                producerCount = g[stage] ? g[stage].producerCount : 0;
            }
        } else if (isEquipment) {
            // Equipment items (keys/chests) — fixed base price, supply factor from WB inventory/targets
            basePrice = EQUIPMENT_WORLD_BANK_PRICES[resourceKey];
var targetStock = worldBankState && worldBankState.targets && worldBankState.targets[resourceKey] !== undefined
                ? worldBankState.targets[resourceKey]
                : 10000;
            globalTotalAmount = worldBankState && worldBankState.inventory && worldBankState.inventory[resourceKey] !== undefined
                ? worldBankState.inventory[resourceKey]
                : 0;
            producerCount = 0; // equipment has no producers
        } else {
            // food / water — base price higher than mineral raw base price (1.0)
            basePrice = (typeof GameConfig !== 'undefined' && GameConfig.FOOD_WATER_BASE_PRICE !== undefined)
                ? GameConfig.FOOD_WATER_BASE_PRICE : 50;
var g = globalData && globalData[resourceKey];
            if (g) {
                globalTotalAmount = g.totalAmount || 0;
                producerCount = g.producerCount || 0;
            }
        }

        // ── Resource target stock ─────────────────────────────────────────
        // wb.targets[resource] = World Bank's target inventory level.
        // Price adjusts on inventory/target ratio.
var targetStock = worldBankState && worldBankState.targets && worldBankState.targets[resourceKey] !== undefined
            ? worldBankState.targets[resourceKey]
            : (typeof GameConfig !== 'undefined' && GameConfig.RESOURCE_TARGET_STOCK && GameConfig.RESOURCE_TARGET_STOCK[resourceKey] !== undefined)
                ? GameConfig.RESOURCE_TARGET_STOCK[resourceKey]
                : 10000;
var totalNations = worldBankState && worldBankState.totalNations !== undefined
            ? worldBankState.totalNations
            : (nation.allianceNations ? nation.allianceNations.length : 1);

        // Supply factor: inventory vs target stock
var supplyFactor = Math.max(0.5, Math.min(2.0, 1 - (globalTotalAmount / targetStock)));

        // Producer factor: more producers → slightly higher (industrial demand).
        // Guard against totalNations == 0 (a nation with no alliance and no
        // worldBank.totalNations) which would otherwise yield NaN via 0/0.
var producerFactor = Math.max(1.0, Math.min(1.5, 1 + (producerCount / Math.max(totalNations, 1))));

        // Food/water 72-hour purchase factor
var fwPurchaseFactor = 1.0;
        if (!isMineral) {
            fwPurchaseFactor = this.getFoodWaterPurchase72hFactor(resourceKey, worldBankState);
        }
var preTaxPrice = basePrice * supplyFactor * producerFactor * fwPurchaseFactor;

        // ── Complex tax rate (mirrors calculateTaxInterestRate) ───────────
var taxRate = this.calculateResourceTaxRate(nation, worldBankState);
var buyPrice = preTaxPrice * (1 + taxRate);
var sellPrice = preTaxPrice * (1 - taxRate);

        return {
            buyPrice: Math.max(0, Math.floor(buyPrice * 100) / 100),
            sellPrice: Math.max(0, Math.floor(sellPrice * 100) / 100),
            preTaxPrice: Math.max(0, Math.floor(preTaxPrice * 100) / 100),
            taxRate,
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Food/water consumption
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Consume 1 unit of food or water, applying timed bonuses/penalties.
     *
     * @param {object} nation - The consuming nation
     * @param {string} type - Food/water key (e.g. 'burger', 'water')
     * @param {boolean} skipIntuition - If true, luck/evade saved the intuition cost (resource still consumed)
     * @returns {object} { success, benefit, penalty, turnsRemaining, type, category, intuitionConsumed }
     */
    consumeFoodWater(nation, type, skipIntuition = false) {
var def = this.consumableTypes[type];
        if (!def) return { success: false, reason: `Unknown consumable type: ${type}` };

        // Check resource availability (1 unit) — food/water are stored as flat keys
var category = def.category; // 'food' or 'water'
var has = nation.resources && nation.resources[category] !== undefined
            ? nation.resources[category] >= 1
            : false;
        if (!has) return { success: false, reason: `Insufficient ${category}` };

        // Check intuition cost (unless luck/evade saved it)
var intuitionConsumed = 0;
        if (!skipIntuition) {
var player = nation.player;
var intuition = player && player.intuition !== undefined ? player.intuition : 0;
            if (intuition < this.foodWaterIntuitionCost) {
                return { success: false, reason: `Insufficient intuition (need ${this.foodWaterIntuitionCost})` };
            }
            nation.resources[category] -= 1;
            if (player) {
                player.intuition = intuition - this.foodWaterIntuitionCost;
                intuitionConsumed = this.foodWaterIntuitionCost;
            }
        } else {
            // Luck/evade saved intuition — still consume the resource
            nation.resources[category] -= 1;
        }

        // Initialize activeResourceBonuses if needed
        if (!nation.activeResourceBonuses) nation.activeResourceBonuses = [];

        // Push bonus entry
var bonus = {
            type,
            category: def.category,
            turnsRemaining: def.duration,
            benefit: def.benefit,
            penalty: def.penalty,
        };
        nation.activeResourceBonuses.push(bonus);

        return {
            success: true,
            benefit: def.benefit,
            penalty: def.penalty,
            turnsRemaining: def.duration,
            type,
            category: def.category,
            intuitionConsumed,
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Bonus application (called from world.js refresh)
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Apply active food/water bonuses to a nation's effect targets.
     * Decrements turnsRemaining and removes expired bonuses.
     * Called from world.js refresh() (plan §10.5).
     */
    applyActiveBonuses(nation) {
        if (!nation.activeResourceBonuses || nation.activeResourceBonuses.length === 0) return;
var surviving = [];

        for (const bonus of nation.activeResourceBonuses) {
            bonus.turnsRemaining -= 1;
            if (bonus.turnsRemaining <= 0) continue; // expired
            surviving.push(bonus);

            this._applyEffect(nation, bonus.benefit, true);
            this._applyEffect(nation, bonus.penalty, false);
        }

        nation.activeResourceBonuses = surviving;
    }

    /**
     * Apply a single benefit/penalty effect to a nation.
     * isBenefit: true for benefit, false for penalty.
     */
    _applyEffect(nation, effect, isBenefit) {
        if (!effect) return;
        // Support both single effect object and array of effects
        var effects = Array.isArray(effect) ? effect : [effect];
        for (const eff of effects) {
            if (!eff || !eff.key) continue;
            var mapping = this.effectKeyMap[eff.key];
            if (!mapping) continue;
            var val = eff.value;
            if (val === undefined) continue;

            // For costUpDown effects, val is stored positive; benefit uses ×(1-val), penalty uses ×(1+val)
            if (mapping.mode === 'costUpDown') {
                var unitType = eff.unitType;
                var resolved = this._resolveTarget(nation, mapping.target);
                if (!resolved) return;
                // Ensure the cost object exists on the nation
                var costObj = resolved.obj[resolved.prop];
                if (!costObj || typeof costObj !== 'object') return;
                var key = unitType ? unitType : 'default';
                var current = costObj[key] !== undefined ? costObj[key] : 0;
                var multiplier;
                if (isBenefit) {
                    multiplier = 1 - val;
                } else {
                    multiplier = 1 + val;
                }
                costObj[key] = current * multiplier;
                continue;
            }

            // For all other modes, resolve the target object + property
            var resolved = this._resolveTarget(nation, mapping.target);
            if (!resolved || !resolved.obj || resolved.prop === undefined) continue;
            var current = resolved.obj[resolved.prop] !== undefined ? resolved.obj[resolved.prop] : 0;
            var newVal;

            switch (mapping.mode) {
                case 'mult1plus':
                    newVal = current * (1 + val);
                    break;
                case 'mult1minus':
                    newVal = current * (1 - val);
                    break;
                case 'add':
                    newVal = current + val;
                    break;
                case 'addX5':
                    newVal = current + val * 5;
                    break;
                default:
                    newVal = current * (1 + val);
            }

            resolved.obj[resolved.prop] = newVal;
        }
    }

    /**
     * Resolve a dotted target path like 'improvementEffects.soldierEffectiveness'
     * to { obj, prop }. Starts resolution from `nation`.
     * Returns null if any intermediate path is missing (does not auto-create).
     */
    _resolveTarget(nation, path) {
var parts = path.split('.');
var obj = nation;
        for (let i = 0; i < parts.length - 1; i++) {
var p = parts[i];
            if (obj[p] === undefined) return null;
            obj = obj[p];
        }
var prop = parts[parts.length - 1];
        return { obj, prop };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Wonder effects
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Apply wonder build/demolish effects to the resource system.
     * Called from wonders-system.js buildWonder() / demolishWonder().
     */
    applyWonderEffects(nation, wonderKey, isBuilding) {
        if (!nation.wonderEffects) nation.wonderEffects = {};

        if (wonderKey === 'supremeMining') {
            nation.wonderEffects.supremeMineEfficiency = isBuilding;
            nation.wonderEffects.supremeMineStackBonus = isBuilding ? 0.50 : 0;
        } else if (wonderKey === 'supremeAssembly') {
            nation.wonderEffects.supremeAssemblyEfficiency = isBuilding;
            nation.wonderEffects.supremeAssemblyBonusSlots = isBuilding ? 1 : 0;
        } else if (wonderKey === 'planetaryCoreTap') {
            nation.wonderEffects.planetaryCoreTap = isBuilding;
        } else if (wonderKey === 'cleanExtraction') {
            nation.wonderEffects.cleanExtraction = isBuilding;
        } else if (wonderKey === 'automatedFoundryNetwork') {
            nation.wonderEffects.automatedFoundryNetwork = isBuilding;
        } else if (wonderKey === 'quantumAssemblyMatrix') {
            nation.wonderEffects.quantumAssemblyMatrix = isBuilding;
        }
        // cleanMining / cleanAssembly effects are wired in nation-system.js
        // calculatePollution() / calculateCrime() — not handled here.
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Compound key helpers (for affordability/pay/worldBank/catalog)
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Parse a compound key like 'steel-manufactured' into { resource, stage }.
     * Flat keys like 'food' return { resource: 'food', stage: null }.
     */
    parseCompoundKey(resourceKey) {
        if (resourceKey.includes('-')) {
var parts = resourceKey.split('-');
var stage = parts.pop();
var resource = parts.join('-');
            return { resource, stage };
        }
        return { resource: resourceKey, stage: null };
    }

    /**
     * Get the amount of a resource a nation has, handling staged vs flat keys.
     */
    getResourceAmount(nation, resourceKey) {
        const { resource, stage } = this.parseCompoundKey(resourceKey);
        if (!nation.resources) return 0;
        if (stage) {
var res = nation.resources[resource];
            return res && res[stage] !== undefined ? res[stage] : 0;
        }
        return nation.resources[resource] !== undefined ? nation.resources[resource] : 0;
    }

    /**
     * Deduct an amount of a resource from a nation, handling staged vs flat keys.
     * Returns true if sufficient and deducted, false otherwise.
     */
    deductResource(nation, resourceKey, amount) {
        const { resource, stage } = this.parseCompoundKey(resourceKey);
        if (!nation.resources) return false;
var has = this.getResourceAmount(nation, resourceKey);
        if (has < amount) return false;
        if (stage) {
            nation.resources[resource][stage] -= amount;
        } else {
            nation.resources[resource] -= amount;
        }
        return true;
    }

    /**
     * Add an amount of a resource to a nation, handling staged vs flat keys.
     */
    addResource(nation, resourceKey, amount) {
        const { resource, stage } = this.parseCompoundKey(resourceKey);
        if (!nation.resources) return;
        if (stage) {
            nation.resources[resource][stage] = (nation.resources[resource][stage] || 0) + amount;
        } else {
            nation.resources[resource] = (nation.resources[resource] || 0) + amount;
        }
    }

    /**
     * Build the 37-item staged World Bank catalog resource list.
     * Replaces r.resources.basicResources + manufacturedResources (plan §9/§10.5).
     */
    buildCatalogResources() {
var items = [];
        for (const m of this.minerals) {
            for (const s of this.stages) {
                items.push(`${m}-${s}`);
            }
        }
        items.push('food', 'water');
        return items;
    }
}

// Export for module systems (if used)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ResourceSystem };
}

=======
/**
 * Resource System - Empire Builder
 * Sovereignty Epochs (Empire.2)
 *
 * Handles staged mineral resources (7 minerals × 5 stages), food/water
 * production and consumption, World Bank staged pricing with complex
 * currency-based tax rates, global resource monitoring, and food/water
 * timed bonus effects.
 *
 * Follows the same class pattern as ImprovementsSystem / ProjectsSystem.
 *
 * Tax rate design: mirrors WorldBankSystem.calculateTaxInterestRate()
 * (world-bank-system.js:376) — complex, currency-based, not flat.
 *
 * Resource target stock: wb.targets[resource] — World Bank's target
 * inventory level. Price adjusts on inventory/target ratio.
 *
 * Food/water 72h purchase tracking: records each food/water buy with
 * turn number; price factor decays over 72 hours (oldest = least effect).
 */

if (typeof require !== 'undefined') {
    globalThis.EQUIPMENT_WORLD_BANK_PRICES = require("../../assets/data/equipment/chests.js").EQUIPMENT_WORLD_BANK_PRICES;
    globalThis.EquipmentLootSystemInstance = require("../Equipment/equipment-loot-system.js").EquipmentLootSystemInstance;
}

class ResourceSystem {
    constructor() {
        this.isInitialized = false;

        // ── Stage / transition constants ─────────────────────────────────
        this.minerals = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];
        this.stages = ['raw', 'stage1', 'stage2', 'stage3', 'manufactured'];
        this.stageMultipliers = { raw: 1, stage1: 2, stage2: 4, stage3: 8, manufactured: 16 };
        this.transitionChain = {
            raw: 'stage1',
            stage1: 'stage2',
            stage2: 'stage3',
            stage3: 'manufactured',
        };
        this.conversionRatio = 2; // 2 units of stage N → 1 unit of stage N+1

        // ── Production settings ──────────────────────────────────────────
        this.baseProductionRate = 1.0; // raw per improvement per turn
        this.stackBonuses = [0, 0, 0.33, 0.75, 1.25]; // index = Math.min(count,5)-1
        // Transition: 1 slot per improvement per turn, priority to higher stages
        // Stacking bonus: count 1-3: +0, count 4: +1, count 5: +2 (precisionCasting doubles, supremeAssembly triples)

        // ── Food/water settings ──────────────────────────────────────────
        this.foodWaterProductionRate = 0.25; // per turn per project
        this.foodWaterIntuitionCost = 10;    // base intuition cost per consumption
        this.foodWaterDurationTurns = 2;
        this.foodWaterBasePrice = 50;        // must be > mineral raw base price (1.0)
        this.foodWaterPurchaseWindowHours = 72; // 72-hour purchase tracking window

        // ── Effect key mapping (plan §4.2.3) ─────────────────────────────
        // Each entry: { target, mode }
        //   mode 'mult1plus'     → target *= (1 + val)   [val can be +/-]
        //   mode 'mult1minus'    → target *= (1 - val)   [val positive = benefit]
        //   mode 'costUpDown'    → tempMilitaryCost/Upkeep: benefit ×(1-val), penalty ×(1+val)
        //   mode 'add'           → target += val
        //   mode 'addX5'         → target += val × 5
        this.effectKeyMap = {
            soldierEffectiveness:     { target: 'improvementEffects.soldierEffectiveness',     mode: 'mult1plus' },
            tankEffectiveness:        { target: 'improvementEffects.tankEffectiveness',        mode: 'mult1plus' },
            aircraftEffectiveness:    { target: 'improvementEffects.aircraftEffectiveness',    mode: 'mult1plus' },
            shipEffectiveness:        { target: 'improvementEffects.shipEffectiveness',        mode: 'mult1plus' },
            militaryStrength:         { target: 'policyEffects.militaryStrength',              mode: 'mult1plus' },
            militaryMorale:           { target: 'nationStats.militaryMorale',                  mode: 'mult1plus' },
            purchaseCost:             { target: 'tempMilitaryCost',                            mode: 'costUpDown' },
            upkeepCost:               { target: 'tempMilitaryUpkeep',                          mode: 'costUpDown' },
            nukeMissileInfraDamage:   { target: 'policyEffects.nukeMissileInfraDamage',        mode: 'mult1plus' },
            taxRate:                  { target: 'policyEffects.taxEfficiency',                 mode: 'mult1plus' },
            buildingCostReduction:    { target: 'policyEffects.buildingCostReduction',         mode: 'mult1minus' },
            buildingUpkeepReduction:  { target: 'policyEffects.buildingUpkeepReduction',       mode: 'mult1minus' },
            taxableIncome:            { target: 'improvementEffects.taxableIncomeBonus',       mode: 'mult1plus' },
            energyRegen:              { target: 'improvementEffects.energyRegenModifier',      mode: 'mult1plus' },
            intuitionRegen:           { target: 'improvementEffects.intuitionRegenModifier',   mode: 'mult1plus' },
            literacyBonus:            { target: 'improvementEffects.literacyBonus',            mode: 'mult1plus' },
            happiness:                { target: 'edictEffects.happinessModifier',              mode: 'add' },
            environment:              { target: 'improvementEffects.treeEnvironmentBonus',     mode: 'addX5' },
            pollution:                { target: 'improvementEffects.pollutionModifier',        mode: 'mult1plus' },
            crime:                    { target: 'improvementEffects.crimeModifier',            mode: 'mult1plus' },
            militaryRecruitmentRate:  { target: 'policyEffects.militaryRecruitmentRate',       mode: 'mult1plus' },
            militaryTrainingSpeed:    { target: 'policyEffects.militaryTrainingSpeed',         mode: 'mult1plus' },
            criticalChanceBoost:      { target: 'nationStats.criticalChanceBoost',             mode: 'add' },
            criticalDamageBoost:      { target: 'nationStats.criticalDamageBoost',             mode: 'add' },
            parryChanceBoost:         { target: 'nationStats.parryChanceBoost',                mode: 'add' },
            parryBlockBoost:          { target: 'nationStats.parryBlockBoost',                 mode: 'add' },
        };

        // ── Food types (plan §4.1) ───────────────────────────────────────
        // benefit: military, penalty: econ. value = signed number.
        this.foodTypes = {
            burger:  { name: 'Burger',  category: 'food',  benefit: { key: 'soldierEffectiveness',     value: 0.50 }, penalty: { key: 'taxRate',                     value: -0.075 }, duration: 2, intuitionCost: 10 },
            cake:    { name: 'Cake',    category: 'food',  benefit: { key: 'tankEffectiveness',        value: 0.50 }, penalty: { key: 'buildingCostReduction',       value: -0.10 }, duration: 2, intuitionCost: 10 },
            cookie:  { name: 'Cookie',  category: 'food',  benefit: { key: 'aircraftEffectiveness',    value: 0.50 }, penalty: { key: 'buildingUpkeepReduction',     value: -0.10 }, duration: 2, intuitionCost: 10 },
            donut:   { name: 'Donut',   category: 'food',  benefit: { key: 'shipEffectiveness',        value: 0.50 }, penalty: { key: 'taxableIncome',               value: -0.10 }, duration: 2, intuitionCost: 10 },
            hotdog:  { name: 'Hotdog',  category: 'food',  benefit: [{ key: 'criticalChanceBoost', value: 0.20 }, { key: 'criticalDamageBoost', value: 1.00 }], penalty: { key: 'taxRate', value: -0.075 }, duration: 2, intuitionCost: 10 },
            pizza:   { name: 'Pizza',   category: 'food',  benefit: { key: 'militaryMorale',           value: 0.25 }, penalty: { key: 'intuitionRegen',                value: -0.15 }, duration: 2, intuitionCost: 10 },
            ramen:   { name: 'Ramen',   category: 'food',  benefit: [{ key: 'parryChanceBoost', value: 0.20 }, { key: 'parryBlockBoost', value: 0.20 }], penalty: { key: 'literacyBonus', value: -0.20 }, duration: 2, intuitionCost: 10 },
            salad:   { name: 'Salad',   category: 'food',  benefit: { key: 'purchaseCost',  unitType: 'tank',    value: 0.15 }, penalty: { key: 'happiness',               value: -0.15 }, duration: 2, intuitionCost: 10 },
            steak:   { name: 'Steak',   category: 'food',  benefit: { key: 'purchaseCost',  unitType: 'aircraft',value: 0.15 }, penalty: { key: 'environment',             value: -0.15 }, duration: 2, intuitionCost: 10 },
            sushi:   { name: 'Sushi',   category: 'food',  benefit: { key: 'purchaseCost',  unitType: 'ship',    value: 0.15 }, penalty: { key: 'pollution',                 value: 0.15 }, duration: 2, intuitionCost: 10 },
            taco:    { name: 'Taco',    category: 'food',  benefit: { key: 'nukeMissileInfraDamage',   value: 0.33 }, penalty: { key: 'crime',                           value: 0.15 }, duration: 2, intuitionCost: 10 },
        };

        // ── Water types (plan §4.2) ──────────────────────────────────────
        // benefit: econ, penalty: military. value = signed number.
        this.waterTypes = {
            beer:        { name: 'Beer',        category: 'water', benefit: { key: 'taxRate',                    value: 0.075 }, penalty: { key: 'tankEffectiveness',         value: -0.50 }, duration: 2, intuitionCost: 10 },
            coffee:      { name: 'Coffee',      category: 'water', benefit: { key: 'buildingCostReduction',     value: 0.10 }, penalty: { key: 'aircraftEffectiveness',     value: -0.50 }, duration: 2, intuitionCost: 10 },
            'energy-drink': { name: 'Energy Drink', category: 'water', benefit: { key: 'buildingUpkeepReduction',value: 0.10 }, penalty: { key: 'shipEffectiveness',         value: -0.50 }, duration: 2, intuitionCost: 10 },
            juice:       { name: 'Juice',       category: 'water', benefit: { key: 'taxableIncome',             value: 0.10 }, penalty: { key: 'militaryStrength',            value: -0.25 }, duration: 2, intuitionCost: 10 },
            liquor:      { name: 'Liquor',      category: 'water', benefit: { key: 'energyRegen',               value: 0.50 }, penalty: [{ key: 'criticalChanceBoost', value: -0.20 }, { key: 'criticalDamageBoost', value: -1.00 }], duration: 2, intuitionCost: 10 },
            milk:        { name: 'Milk',        category: 'water', benefit: { key: 'intuitionRegen',            value: 0.15 }, penalty: [{ key: 'parryChanceBoost', value: -0.20 }, { key: 'parryBlockBoost', value: -0.20 }], duration: 2, intuitionCost: 10 },
            milkshake:   { name: 'Milkshake',   category: 'water', benefit: { key: 'literacyBonus',             value: 0.20 }, penalty: { key: 'purchaseCost',  unitType: 'tank',    value: 0.15 }, duration: 2, intuitionCost: 10 },
            smoothie:    { name: 'Smoothie',    category: 'water', benefit: { key: 'happiness',                 value: 0.15 }, penalty: { key: 'purchaseCost',  unitType: 'aircraft',value: 0.15 }, duration: 2, intuitionCost: 10 },
            soda:        { name: 'Soda',        category: 'water', benefit: { key: 'environment',               value: 0.15 }, penalty: { key: 'purchaseCost',  unitType: 'ship',    value: 0.15 }, duration: 2, intuitionCost: 10 },
            water:       { name: 'Water',       category: 'water', benefit: { key: 'pollution',                 value: -0.15 }, penalty: { key: 'nukeMissileInfraDamage',      value: -0.33 }, duration: 2, intuitionCost: 10 },
            wine:        { name: 'Wine',        category: 'water', benefit: { key: 'crime',                     value: -0.15 }, penalty: { key: 'soldierEffectiveness',        value: -0.50 }, duration: 2, intuitionCost: 10 },
        };

        // Combined lookup for consumeFoodWater()
        this.consumableTypes = {};
        for (const [key, def] of Object.entries(this.foodTypes)) this.consumableTypes[key] = def;
        for (const [key, def] of Object.entries(this.waterTypes)) this.consumableTypes[key] = def;

        // ── Unit types that use tempMilitaryCost/Upkeep ──────────────────
        this.costUnitTypes = ['soldier', 'tank', 'aircraft', 'ship'];

        this.isInitialized = true;
    }

    /**
     * Initialize the resource system (called from constructor).
     */
    initialize() {
        if (this.isInitialized) return;
        this.bindEvents();
        this.isInitialized = true;
    }

    /**
     * Bind event listeners.
     * Note: world.js also calls processTurn/processFoodWater directly
     * (see plan §10.5). This EventBus binding is for event-driven usage.
     */
    bindEvents() {
var bus = typeof window !== 'undefined' ? window.EventBus : (typeof EventBus !== 'undefined' ? EventBus : null);
        if (bus) {
            bus.on('turn_processed', this._onTurnProcessed.bind(this));
        }
    }

    _onTurnProcessed(data) {
var nation = data && data.nation ? data.nation : null;
        if (nation) {
            this.processTurn(nation);
            this.processFoodWater(nation);
            this.applyActiveBonuses(nation);
        }
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Default nation resource state
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Returns the default staged resource object for a new nation.
     * Matches plan §3.5 exactly.
     */
    getDefaultNationResources() {
var resources = { money: 10_000_000 };
        for (const mineral of this.minerals) {
            resources[mineral] = { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 };
        }
        resources.food = 0;
        resources.water = 0;
        resources.foodTypes = {};
        resources.waterTypes = {};
var foodTypes = ['burger', 'cake', 'cookie', 'donut', 'hotdog', 'pizza', 'ramen', 'salad', 'steak', 'sushi', 'taco'];
var waterTypes = ['beer', 'coffee', 'energy-drink', 'juice', 'liquor', 'milk', 'milkshake', 'smoothie', 'soda', 'water', 'wine'];
        foodTypes.forEach(t => { resources.foodTypes[t] = 0; });
        waterTypes.forEach(t => { resources.waterTypes[t] = 0; });
        resources.tempMilitaryCost = {};
        resources.tempMilitaryUpkeep = {};
        return resources;
    }

    /**
     * Returns the default resourceWonderEffects object.
     */
    getDefaultResourceWonderEffects() {
        return {
            supremeMining:  { active: false, stackBonus: 0 },
            supremeAssembly: { active: false, bonusSlots: 0 },
            planetaryCoreTap: { active: false },
            cleanExtraction: { active: false },
            automatedFoundryNetwork: { active: false },
            quantumAssemblyMatrix: { active: false },
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Global resource monitoring
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Compute global resource totals across all nations.
     * Returns shape matching plan §3:
     *   { steel: { raw: {totalAmount, producerCount}, stage1: {...}, ..., rawProducerCount, totalAllStages }, ...,
     *     food: {totalAmount, producerCount}, water: {totalAmount, producerCount} }
     */
    computeGlobalResources(allNations) {
var globalResources = {};

        for (const mineral of this.minerals) {
            globalResources[mineral] = {};
var totalAllStages = 0;
var rawProducerCount = 0;

            for (const stage of this.stages) {
var totalAmount = 0;
var producerCount = 0;
                for (const nation of allNations) {
var res = nation.resources && nation.resources[mineral];
                    if (res && res[stage] > 0) {
                        totalAmount += res[stage];
                        producerCount += 1;
                    }
                }
                globalResources[mineral][stage] = { totalAmount, producerCount };
                totalAllStages += totalAmount;
                if (stage === 'raw') {
                    // rawProducerCount = nations with production improvement > 0
                    for (const nation of allNations) {
var prodKey = this._productionImprovementKey(mineral);
                        if (nation.improvements && nation.improvements[prodKey] > 0) {
                            rawProducerCount += 1;
                        }
                    }
                }
            }
            globalResources[mineral].rawProducerCount = rawProducerCount;
            globalResources[mineral].totalAllStages = totalAllStages;
        }

        // Food / water (flat)
        for (const fw of ['food', 'water']) {
var totalAmount = 0;
var producerCount = 0;
var projKey = fw === 'food' ? 'foodProduction' : 'waterProduction';
            for (const nation of allNations) {
var amt = nation.resources && nation.resources[fw] !== undefined ? nation.resources[fw] : 0;
                totalAmount += amt;
                if (nation.projects && nation.projects[projKey] > 0) producerCount += 1;
            }
            globalResources[fw] = { totalAmount, producerCount };
        }

        return globalResources;
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Mineral production
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate raw production for a mineral resource.
     * base = 1.0 × count; stackBonus from stackBonuses array; supremeMining wonder
     * doubles stackBonus for stacks >= 3; advancedExtraction project doubles base rate;
     * extractionSynergy project increases max stack bonus to +250%; planetaryCoreTap wonder ×3.
     */
    calculateRawProduction(nation, resourceKey) {
var prodKey = this._productionImprovementKey(resourceKey);
var count = nation.improvements && nation.improvements[prodKey] ? nation.improvements[prodKey] : 0;
        if (count === 0) return 0;
var base = this.baseProductionRate * count;
var stackIndex = Math.min(count, 5) - 1;
var stackBonus = this.stackBonuses[stackIndex] || 0;

        // Advanced Extraction project: doubles base rate (1.0 → 2.0 per improvement)
        if (nation.projectEffects?.advancedExtraction) {
            base *= 2;
        }

        // Supreme Mining wonder: doubles stack bonus for stacks >= 3
var wonderEffects = nation.wonderEffects;
        if (wonderEffects && wonderEffects.supremeMineEfficiency && count >= 3) {
            stackBonus = Math.min(stackBonus * 2, 2.5); // cap at +250% (3.5x total)
        }

        // Extraction Synergy project: ensures max stack bonus of +250% at count 5
        if (nation.projectEffects?.extractionSynergy && count >= 5) {
            stackBonus = Math.max(stackBonus, 2.5);
        }

        // Base production with stack bonus
        var production = base * (1 + stackBonus) * (1 + (nation.equipmentProductionBonus || 0)) * (1 + (nation.productionBonus || 0)) * (1 + (globalThis.EquipmentLootSystemInstance.getResourceBonus(nation)[resourceKey] || 0) / 100) * (nation.relicBoosts?.rawProductionMult || 1);

        // Planetary Core Tap wonder: ×3 multiplier after all other multipliers
        if (wonderEffects && wonderEffects.planetaryCoreTap) {
            production *= 3;
        }

        // Industrial zone boost is applied in world-zone-modifiers.js to resourceProduction.rawProduced

        return production;
    }

    /**
     * Calculate transition capacity for a mineral resource.
     * Base = count × 2 input units per cycle. Converted pairs capped at count.
     * supremeAssembly wonder reduces timer gate by 1 (used in processTurn).
     */
    calculateTransitionCapacity(nation, resourceKey) {
var transKey = this._transitionImprovementKey(resourceKey);
var count = nation.improvements && nation.improvements[transKey] ? nation.improvements[transKey] : 0;
        return count * this.transitionCapacityPerImprovement; // input units per cycle
    }

    _productionImprovementKey(resourceKey) {
var map = {
            steel: 'steelMill', bronze: 'bronzeSmelter', lead: 'leadRefinery',
            aluminum: 'aluminumSmelter', copper: 'copperRefinery',
            uranium: 'uraniumEnrichmentPlant', gasoline: 'gasolineRefinery',
        };
        return map[resourceKey];
    }

    _transitionImprovementKey(resourceKey) {
var map = {
            steel: 'steelFoundry', bronze: 'bronzeCasting', lead: 'leadCasting',
            aluminum: 'aluminumExtrusion', copper: 'copperDrawing',
            uranium: 'uraniumFuelFabrication', gasoline: 'gasolineBlending',
        };
        return map[resourceKey];
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Per-turn processing (minerals + food/water)
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Process one turn of mineral production and staging for a nation.
     * Called from world.js processTurn() (plan §10.5).
     */
    processTurn(nation) {
        if (!nation.resources) return;

        // Initialize production tracking for this turn
        if (!nation.resourceProduction) nation.resourceProduction = {};
        nation.resourceProduction.rawProduced = nation.resourceProduction.rawProduced || {};
        nation.resourceProduction.manufacturedProduced = nation.resourceProduction.manufacturedProduced || {};

        for (const mineral of this.minerals) {
            // Ensure resource object exists
            if (!nation.resources[mineral]) {
                nation.resources[mineral] = { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 };
            }
var res = nation.resources[mineral];

            // 1. Add raw production to raw stage
var rawProd = this.calculateRawProduction(nation, mineral);
            if (rawProd > 0) {
                res.raw += rawProd;
                // Track raw production
                nation.resourceProduction.rawProduced[mineral] = (nation.resourceProduction.rawProduced[mineral] || 0) + rawProd;
            }

            // 2. Calculate transition slots with all modifiers
            //    Base: 1 slot per improvement (Automated Foundry Network doubles to 2)
            //    Stacking: count 1-3: +0, count 4: +1, count 5: +2
            //    Precision Casting project: doubles stacking bonus
            //    Supreme Assembly wonder: triples stacking bonus (after project)
            //    Quantum Assembly Matrix wonder: doubles ALL slots at count 5
var transKey = this._transitionImprovementKey(mineral);
var transCount = nation.improvements && nation.improvements[transKey]
                ? nation.improvements[transKey]
                : 0;
var wonderEffects = nation.wonderEffects;

            // Base slots (1 per improvement, doubled by Automated Foundry Network)
var baseSlots = transCount * (wonderEffects?.automatedFoundryNetwork ? 2 : 1);

            // Stacking bonus
var stackingBonus = this._getTransitionStackingBonus(transCount, nation);

            // Total before Quantum Assembly Matrix
var totalSlots = baseSlots + stackingBonus;

            // Quantum Assembly Matrix: doubles ALL slots at count 5
            if (wonderEffects?.quantumAssemblyMatrix && transCount === 5) {
                totalSlots *= 2;
            }

var slotsRemaining = totalSlots;

            // 3. Process stages in PRIORITY ORDER: highest value first (manufactured ← stage3 ← stage2 ← stage1 ← raw)
            //    Each slot converts 2 units → 1 unit of next stage
            //    Can touch any/all stages each turn, higher stages first
            const stages = ['stage3', 'stage2', 'stage1', 'raw'];

            for (const stage of stages) {
var nextStage = this.transitionChain[stage];
                if (!nextStage) continue;

                // How many 2-unit pairs available at this stage
var available = Math.floor((res[stage] || 0) / 2);
                if (available === 0) continue;

                // Use slots for this stage (up to available pairs and remaining slots)
var transitions = Math.min(available, slotsRemaining);
                if (transitions === 0) continue;

                // Consume input, produce output
                res[stage] -= transitions * 2;
                // Relic: Transition Bell — produces +1 extra Manufactured per transition (2→3 total)
var manufacturedBonus = (nextStage === 'manufactured' && nation.relicBoosts?.transitionBell) ? 2 : 1;
                res[nextStage] = (res[nextStage] || 0) + transitions * manufacturedBonus;
                slotsRemaining -= transitions;

                // Track manufactured production when stage3 → manufactured
                if (nextStage === 'manufactured') {
                    nation.resourceProduction.manufacturedProduced[mineral] = (nation.resourceProduction.manufacturedProduced[mineral] || 0) + transitions * manufacturedBonus;
                }

                if (slotsRemaining === 0) break;
            }
        }
    }

    /**
     * Get stacking bonus transition slots for transition improvements.
     * Transparent formula:
     *   count 1-3: +0 bonus slots
     *   count 4: +1 bonus slot
     *   count 5: +2 bonus slots
     *   Precision Casting project: doubles the bonus
     *   Supreme Assembly wonder: triples the bonus (after project)
     *   Max total slots at 5 improvements: 5 base + 2 bonus = 7 (or 5 + 12 = 17 with project+wonder).
     */
    _getTransitionStackingBonus(count, nation) {
        if (count <= 3) return 0;
        var bonus = (count === 4) ? 1 : 2; // count 4: +1, count 5: +2

        // Precision Casting project: doubles the stacking bonus
        if (nation.projectEffects?.precisionCasting) {
            bonus *= 2; // count 4: +2, count 5: +4
        }

        // Supreme Assembly wonder: triples the bonus (after project)
        var wonderEffects = nation.wonderEffects;
        if (wonderEffects?.supremeAssemblyEfficiency) {
            bonus *= 3; // count 4: +6, count 5: +12 (or +3/+6 without project)
        }

        return bonus;
    }

    /**
     * Process one turn of food/water production for a nation.
     * Called from world.js processTurn() (plan §10.5).
     */
    processFoodWater(nation) {
        if (!nation.resources) return;
var foodCount = nation.projects && nation.projects.foodProduction ? nation.projects.foodProduction : 0;
var waterCount = nation.projects && nation.projects.waterProduction ? nation.projects.waterProduction : 0;

        // Relic: Edible Egg — Food production ×100% (only if food production project)
var foodRate = this.foodWaterProductionRate;
        if (foodCount > 0 && nation.relicBoosts?.edibleEgg) {
            foodRate = foodRate * 2; // +100%
        }

        // Relic: Mysterious Egg — 0.1 of ALL food types instead of 0.25 of nation food type
var mysteriousEggActive = false;
        if (foodCount > 0 && nation.relicBoosts?.mysteriousEgg) {
            mysteriousEggActive = true;
            foodRate = 0.1; // override: 0.1 per all food types instead of 0.25 per nation food type
        }

        // Relic: Potable Drink — Water production ×100% (only if water production project)
var waterRate = this.foodWaterProductionRate;
        if (waterCount > 0 && nation.relicBoosts?.potableDrink) {
            waterRate = waterRate * 2; // +100%
        }

        // Relic: Mysterious Drink — 0.1 of ALL water types instead of 0.25 of nation water type
var mysteriousDrinkActive = false;
        if (waterCount > 0 && nation.relicBoosts?.mysteriousDrink) {
            mysteriousDrinkActive = true;
            waterRate = 0.1; // override: 0.1 per all water types instead of 0.25 per nation water type
        }

        if (foodCount > 0) {
            if (mysteriousEggActive) {
                // Produces 0.1 of ALL food types instead of 0.25 of nation's food type
var foodTypes = ['burger', 'cake', 'cookie', 'donut', 'hotdog', 'pizza', 'ramen', 'salad', 'steak', 'sushi', 'taco'];
                for (const ft of foodTypes) {
                    nation.resources.foodTypes = nation.resources.foodTypes || {};
                    nation.resources.foodTypes[ft] = (nation.resources.foodTypes[ft] || 0) + foodRate;
                }
                // Also add to generic food pool
                nation.resources.food = (nation.resources.food || 0) + foodRate * foodCount;
            } else {
                nation.resources.food = (nation.resources.food || 0) + foodRate * foodCount;
            }
        }
        if (waterCount > 0) {
            if (mysteriousDrinkActive) {
                // Produces 0.1 of ALL water types instead of 0.25 of nation's water type
var waterTypes = ['beer', 'coffee', 'energy-drink', 'juice', 'liquor', 'milk', 'milkshake', 'smoothie', 'soda', 'water', 'wine'];
                for (const wt of waterTypes) {
                    nation.resources.waterTypes = nation.resources.waterTypes || {};
                    nation.resources.waterTypes[wt] = (nation.resources.waterTypes[wt] || 0) + waterRate;
                }
                // Also add to generic water pool
                nation.resources.water = (nation.resources.water || 0) + waterRate * waterCount;
            } else {
                nation.resources.water = (nation.resources.water || 0) + waterRate * waterCount;
            }
        }
    }

    // ═════════════════════════════════════════════════════════════════════════
    // World Bank pricing
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate the complex resource tax rate for a nation.
     * Mirrors WorldBankSystem.calculateTaxInterestRate() (world-bank-system.js:376)
     * but adapted for resource trades. NOT a flat rate.
     *
     * Factors:
     *   - baseRate = 0.005 (0.5%)
     *   - Currency usage: more nations on currency = more stable = lower rate
     *   - Stacked taxes: more nations stacking taxes = higher demand = higher rate
     *   - Volatility: other currencies rising/falling = uncertainty = higher rate
     *   - Global tax multiplier (inverse of global rise multiplier)
     *   - World Lottery rate impact (inverse: bank payouts lower tax rates)
     *
     * Returns a decimal rate (e.g. 0.025 = 2.5%), clamped 0 to 0.15.
     */
    calculateResourceTaxRate(nation, worldBankState) {
        if (!nation || !nation.currency) return 0.005;
var currencyKey = nation.currency;

        // Determine totalNations before using it in currency usage calc
var totalNations = worldBankState && worldBankState.totalNations !== undefined
            ? worldBankState.totalNations
            : (nation.allianceNations ? nation.allianceNations.length : 1);

        // Factor 1: Currency usage
var nationsOnCurrency = 0;
        if (worldBankState && worldBankState.currencyStats) {
var stats = worldBankState.currencyStats[currencyKey];
            nationsOnCurrency = stats ? (stats.pctOfNations ? Math.round(stats.pctOfNations / 100 * totalNations) : 0) : 0;
        }
var usageFactor = totalNations > 0 ? nationsOnCurrency / totalNations : 0;

        // Factor 2: Stacked taxes
var nationsWithStackedTaxes = 0;
        if (worldBankState && worldBankState.nationsWithStackedTaxes !== undefined) {
            nationsWithStackedTaxes = worldBankState.nationsWithStackedTaxes[currencyKey] || 0;
        }
var stackedFactor = nationsOnCurrency > 0 ? nationsWithStackedTaxes / nationsOnCurrency : 0;

        // Factor 3: Volatility from other currencies
var volatilityFactor = 0;
        if (worldBankState && worldBankState.currencyStats) {
var baseRate = 100; // canonical baseRate from CURRENCIES
var totalVol = 0;
var count = 0;
            for (const [key, stats] of Object.entries(worldBankState.currencyStats)) {
                if (key === currencyKey) continue;
var currentRate = stats.rate || stats.baseRate || 100;
var change = Math.abs(currentRate - baseRate) / baseRate;
                totalVol += change;
                count++;
            }
            volatilityFactor = count > 0 ? totalVol / count : 0;
        }

        // Combined rate (mirrors calculateTaxInterestRate)
var baseRate = 0.005;
var rate = baseRate * (1 + usageFactor * 0.5) * (1 + stackedFactor * 1.0) * (1 + volatilityFactor * 0.5);

        // Global tax multiplier (inverse of global rise: when global rates rise, taxes fall)
        // Use worldBankState.globalRiseMultiplier if available, else neutral 1.0
var globalRiseMult = worldBankState && worldBankState.globalRiseMultiplier !== undefined
            ? worldBankState.globalRiseMultiplier
            : 1.0;
var globalTaxMult = Math.max(0.5, Math.min(2.0, 1 / globalRiseMult));
        rate = rate * globalTaxMult;

        // World Lottery rate impact (inverse for taxes)
var lotteryImpact = worldBankState && worldBankState.lotteryRateImpactMultiplier !== undefined
            ? worldBankState.lotteryRateImpactMultiplier
            : 1.0;
        rate = rate / lotteryImpact;

        return Math.min(Math.max(rate, 0), 0.15); // 0% to 15%
    }

    /**
     * Get the food/water 72-hour purchase price factor.
     * Purchases in the last 72h raise price; effect decays the older the purchase.
     * decayWeight = max(0, 1 - ageInHours / 72) — 1.0 at 0h, 0.0 at 72h+.
     * Note: purchase history timestamps use Date.now() milliseconds.
     */
    getFoodWaterPurchase72hFactor(resourceKey, worldBankState) {
        if (resourceKey !== 'food' && resourceKey !== 'water') return 1.0;
        if (!worldBankState || !worldBankState.foodWaterPurchaseHistory) return 1.0;
var history = worldBankState.foodWaterPurchaseHistory[resourceKey] || [];
        if (history.length === 0) return 1.0;
var windowMs = this.foodWaterPurchaseWindowHours * 60 * 60 * 1000;
var now = Date.now();
var totalWeightedAmount = 0;
        for (const entry of history) {
var ageMs = now - entry.at;
            if (ageMs > windowMs) continue; // outside 72h window
var ageHours = ageMs / (60 * 60 * 1000);
var decayWeight = Math.max(0, 1 - ageHours / this.foodWaterPurchaseWindowHours);
            totalWeightedAmount += entry.amount * decayWeight;
        }

        // Factor: 1 + (weighted amount / 10000) — each 10,000 units weighted adds 10%
var factor = 1 + Math.min(totalWeightedAmount / 10000, 1.0);
        return factor;
    }

    /**
     * Record a food/water purchase for 72-hour price tracking.
     * Called from worldBankBuy after a successful purchase.
     */
    recordFoodWaterPurchase(resourceKey, amount, worldBankState, at) {
        if (resourceKey !== 'food' && resourceKey !== 'water') return;
        if (!worldBankState) return;
        worldBankState.foodWaterPurchaseHistory = worldBankState.foodWaterPurchaseHistory || {};
        worldBankState.foodWaterPurchaseHistory[resourceKey] = worldBankState.foodWaterPurchaseHistory[resourceKey] || [];
        worldBankState.foodWaterPurchaseHistory[resourceKey].push({ amount, at: at || Date.now() });

        // Prune entries older than 72 hours
var windowMs = this.foodWaterPurchaseWindowHours * 60 * 60 * 1000;
var now = at || Date.now();
        worldBankState.foodWaterPurchaseHistory[resourceKey] = worldBankState.foodWaterPurchaseHistory[resourceKey].filter(
            e => now - e.at <= windowMs
        );
    }

    /**
     * Calculate buy/sell price for a resource.
     * resourceKey: mineral key or 'food'/'water'
     * stage: 'raw'|'stage1'|'stage2'|'stage3'|'manufactured' for minerals, null for food/water
     * globalData: result of computeGlobalResources()
     * nation: the buying/selling nation (for complex tax rate)
     * worldBankState: this.state.worldBank (for targets, inventory, currency stats, purchase history)
     */
    getWorldBankPrice(resourceKey, stage, globalData, nation, worldBankState) {
var basePrice;
var globalTotalAmount = 0;
var producerCount = 0;
        // Normalize compound mineral keys (e.g. 'steel-raw') into bare mineral + stage.
        // Callers (world-trade.js, world-actions.js, world.js) pass catalog compound
        // keys with stage=null; without this, minerals fell through to the food/water
        // branch and were priced at the food/water base (50) instead of stage-multiplied.
        if (resourceKey && typeof resourceKey === 'string' && resourceKey.includes('-')) {
var parsed = this.parseCompoundKey(resourceKey);
            if (this.minerals.includes(parsed.resource) && parsed.stage) {
                resourceKey = parsed.resource;
                stage = parsed.stage;
            }
        }
var isMineral = this.minerals.includes(resourceKey);
var isEquipment = Object.keys(EQUIPMENT_WORLD_BANK_PRICES).includes(resourceKey);

        if (isMineral) {
            // Base price by stage multiplier — raw base price = 1 currency unit
var rawBasePrice = 1;
            basePrice = rawBasePrice * (this.stageMultipliers[stage] || 1);
var g = globalData && globalData[resourceKey];
            if (g) {
                globalTotalAmount = g[stage] ? g[stage].totalAmount : 0;
                producerCount = g[stage] ? g[stage].producerCount : 0;
            }
        } else if (isEquipment) {
            // Equipment items (keys/chests) — fixed base price, supply factor from WB inventory/targets
            basePrice = EQUIPMENT_WORLD_BANK_PRICES[resourceKey];
var targetStock = worldBankState && worldBankState.targets && worldBankState.targets[resourceKey] !== undefined
                ? worldBankState.targets[resourceKey]
                : 10000;
            globalTotalAmount = worldBankState && worldBankState.inventory && worldBankState.inventory[resourceKey] !== undefined
                ? worldBankState.inventory[resourceKey]
                : 0;
            producerCount = 0; // equipment has no producers
        } else {
            // food / water — base price higher than mineral raw base price (1.0)
            basePrice = (typeof GameConfig !== 'undefined' && GameConfig.FOOD_WATER_BASE_PRICE !== undefined)
                ? GameConfig.FOOD_WATER_BASE_PRICE : 50;
var g = globalData && globalData[resourceKey];
            if (g) {
                globalTotalAmount = g.totalAmount || 0;
                producerCount = g.producerCount || 0;
            }
        }

        // ── Resource target stock ─────────────────────────────────────────
        // wb.targets[resource] = World Bank's target inventory level.
        // Price adjusts on inventory/target ratio.
var targetStock = worldBankState && worldBankState.targets && worldBankState.targets[resourceKey] !== undefined
            ? worldBankState.targets[resourceKey]
            : (typeof GameConfig !== 'undefined' && GameConfig.RESOURCE_TARGET_STOCK && GameConfig.RESOURCE_TARGET_STOCK[resourceKey] !== undefined)
                ? GameConfig.RESOURCE_TARGET_STOCK[resourceKey]
                : 10000;
var totalNations = worldBankState && worldBankState.totalNations !== undefined
            ? worldBankState.totalNations
            : (nation.allianceNations ? nation.allianceNations.length : 1);

        // Supply factor: inventory vs target stock
var supplyFactor = Math.max(0.5, Math.min(2.0, 1 - (globalTotalAmount / targetStock)));

        // Producer factor: more producers → slightly higher (industrial demand).
        // Guard against totalNations == 0 (a nation with no alliance and no
        // worldBank.totalNations) which would otherwise yield NaN via 0/0.
var producerFactor = Math.max(1.0, Math.min(1.5, 1 + (producerCount / Math.max(totalNations, 1))));

        // Food/water 72-hour purchase factor
var fwPurchaseFactor = 1.0;
        if (!isMineral) {
            fwPurchaseFactor = this.getFoodWaterPurchase72hFactor(resourceKey, worldBankState);
        }
var preTaxPrice = basePrice * supplyFactor * producerFactor * fwPurchaseFactor;

        // ── Complex tax rate (mirrors calculateTaxInterestRate) ───────────
var taxRate = this.calculateResourceTaxRate(nation, worldBankState);
var buyPrice = preTaxPrice * (1 + taxRate);
var sellPrice = preTaxPrice * (1 - taxRate);

        return {
            buyPrice: Math.max(0, Math.floor(buyPrice * 100) / 100),
            sellPrice: Math.max(0, Math.floor(sellPrice * 100) / 100),
            preTaxPrice: Math.max(0, Math.floor(preTaxPrice * 100) / 100),
            taxRate,
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Food/water consumption
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Consume 1 unit of food or water, applying timed bonuses/penalties.
     *
     * @param {object} nation - The consuming nation
     * @param {string} type - Food/water key (e.g. 'burger', 'water')
     * @param {boolean} skipIntuition - If true, luck/evade saved the intuition cost (resource still consumed)
     * @returns {object} { success, benefit, penalty, turnsRemaining, type, category, intuitionConsumed }
     */
    consumeFoodWater(nation, type, skipIntuition = false) {
var def = this.consumableTypes[type];
        if (!def) return { success: false, reason: `Unknown consumable type: ${type}` };

        // Check resource availability (1 unit) — food/water are stored as flat keys
var category = def.category; // 'food' or 'water'
var has = nation.resources && nation.resources[category] !== undefined
            ? nation.resources[category] >= 1
            : false;
        if (!has) return { success: false, reason: `Insufficient ${category}` };

        // Check intuition cost (unless luck/evade saved it)
var intuitionConsumed = 0;
        if (!skipIntuition) {
var player = nation.player;
var intuition = player && player.intuition !== undefined ? player.intuition : 0;
            if (intuition < this.foodWaterIntuitionCost) {
                return { success: false, reason: `Insufficient intuition (need ${this.foodWaterIntuitionCost})` };
            }
            nation.resources[category] -= 1;
            if (player) {
                player.intuition = intuition - this.foodWaterIntuitionCost;
                intuitionConsumed = this.foodWaterIntuitionCost;
            }
        } else {
            // Luck/evade saved intuition — still consume the resource
            nation.resources[category] -= 1;
        }

        // Initialize activeResourceBonuses if needed
        if (!nation.activeResourceBonuses) nation.activeResourceBonuses = [];

        // Push bonus entry
var bonus = {
            type,
            category: def.category,
            turnsRemaining: def.duration,
            benefit: def.benefit,
            penalty: def.penalty,
        };
        nation.activeResourceBonuses.push(bonus);

        return {
            success: true,
            benefit: def.benefit,
            penalty: def.penalty,
            turnsRemaining: def.duration,
            type,
            category: def.category,
            intuitionConsumed,
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Bonus application (called from world.js refresh)
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Apply active food/water bonuses to a nation's effect targets.
     * Decrements turnsRemaining and removes expired bonuses.
     * Called from world.js refresh() (plan §10.5).
     */
    applyActiveBonuses(nation) {
        if (!nation.activeResourceBonuses || nation.activeResourceBonuses.length === 0) return;
var surviving = [];

        for (const bonus of nation.activeResourceBonuses) {
            bonus.turnsRemaining -= 1;
            if (bonus.turnsRemaining <= 0) continue; // expired
            surviving.push(bonus);

            this._applyEffect(nation, bonus.benefit, true);
            this._applyEffect(nation, bonus.penalty, false);
        }

        nation.activeResourceBonuses = surviving;
    }

    /**
     * Apply a single benefit/penalty effect to a nation.
     * isBenefit: true for benefit, false for penalty.
     */
    _applyEffect(nation, effect, isBenefit) {
        if (!effect) return;
        // Support both single effect object and array of effects
        var effects = Array.isArray(effect) ? effect : [effect];
        for (const eff of effects) {
            if (!eff || !eff.key) continue;
            var mapping = this.effectKeyMap[eff.key];
            if (!mapping) continue;
            var val = eff.value;
            if (val === undefined) continue;

            // For costUpDown effects, val is stored positive; benefit uses ×(1-val), penalty uses ×(1+val)
            if (mapping.mode === 'costUpDown') {
                var unitType = eff.unitType;
                var resolved = this._resolveTarget(nation, mapping.target);
                if (!resolved) return;
                // Ensure the cost object exists on the nation
                var costObj = resolved.obj[resolved.prop];
                if (!costObj || typeof costObj !== 'object') return;
                var key = unitType ? unitType : 'default';
                var current = costObj[key] !== undefined ? costObj[key] : 0;
                var multiplier;
                if (isBenefit) {
                    multiplier = 1 - val;
                } else {
                    multiplier = 1 + val;
                }
                costObj[key] = current * multiplier;
                continue;
            }

            // For all other modes, resolve the target object + property
            var resolved = this._resolveTarget(nation, mapping.target);
            if (!resolved || !resolved.obj || resolved.prop === undefined) continue;
            var current = resolved.obj[resolved.prop] !== undefined ? resolved.obj[resolved.prop] : 0;
            var newVal;

            switch (mapping.mode) {
                case 'mult1plus':
                    newVal = current * (1 + val);
                    break;
                case 'mult1minus':
                    newVal = current * (1 - val);
                    break;
                case 'add':
                    newVal = current + val;
                    break;
                case 'addX5':
                    newVal = current + val * 5;
                    break;
                default:
                    newVal = current * (1 + val);
            }

            resolved.obj[resolved.prop] = newVal;
        }
    }

    /**
     * Resolve a dotted target path like 'improvementEffects.soldierEffectiveness'
     * to { obj, prop }. Starts resolution from `nation`.
     * Returns null if any intermediate path is missing (does not auto-create).
     */
    _resolveTarget(nation, path) {
var parts = path.split('.');
var obj = nation;
        for (let i = 0; i < parts.length - 1; i++) {
var p = parts[i];
            if (obj[p] === undefined) return null;
            obj = obj[p];
        }
var prop = parts[parts.length - 1];
        return { obj, prop };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Wonder effects
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Apply wonder build/demolish effects to the resource system.
     * Called from wonders-system.js buildWonder() / demolishWonder().
     */
    applyWonderEffects(nation, wonderKey, isBuilding) {
        if (!nation.wonderEffects) nation.wonderEffects = {};

        if (wonderKey === 'supremeMining') {
            nation.wonderEffects.supremeMineEfficiency = isBuilding;
            nation.wonderEffects.supremeMineStackBonus = isBuilding ? 0.50 : 0;
        } else if (wonderKey === 'supremeAssembly') {
            nation.wonderEffects.supremeAssemblyEfficiency = isBuilding;
            nation.wonderEffects.supremeAssemblyBonusSlots = isBuilding ? 1 : 0;
        } else if (wonderKey === 'planetaryCoreTap') {
            nation.wonderEffects.planetaryCoreTap = isBuilding;
        } else if (wonderKey === 'cleanExtraction') {
            nation.wonderEffects.cleanExtraction = isBuilding;
        } else if (wonderKey === 'automatedFoundryNetwork') {
            nation.wonderEffects.automatedFoundryNetwork = isBuilding;
        } else if (wonderKey === 'quantumAssemblyMatrix') {
            nation.wonderEffects.quantumAssemblyMatrix = isBuilding;
        }
        // cleanMining / cleanAssembly effects are wired in nation-system.js
        // calculatePollution() / calculateCrime() — not handled here.
    }

    // ═════════════════════════════════════════════════════════════════════════
    // Compound key helpers (for affordability/pay/worldBank/catalog)
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Parse a compound key like 'steel-manufactured' into { resource, stage }.
     * Flat keys like 'food' return { resource: 'food', stage: null }.
     */
    parseCompoundKey(resourceKey) {
        if (resourceKey.includes('-')) {
var parts = resourceKey.split('-');
var stage = parts.pop();
var resource = parts.join('-');
            return { resource, stage };
        }
        return { resource: resourceKey, stage: null };
    }

    /**
     * Get the amount of a resource a nation has, handling staged vs flat keys.
     */
    getResourceAmount(nation, resourceKey) {
        const { resource, stage } = this.parseCompoundKey(resourceKey);
        if (!nation.resources) return 0;
        if (stage) {
var res = nation.resources[resource];
            return res && res[stage] !== undefined ? res[stage] : 0;
        }
        return nation.resources[resource] !== undefined ? nation.resources[resource] : 0;
    }

    /**
     * Deduct an amount of a resource from a nation, handling staged vs flat keys.
     * Returns true if sufficient and deducted, false otherwise.
     */
    deductResource(nation, resourceKey, amount) {
        const { resource, stage } = this.parseCompoundKey(resourceKey);
        if (!nation.resources) return false;
var has = this.getResourceAmount(nation, resourceKey);
        if (has < amount) return false;
        if (stage) {
            nation.resources[resource][stage] -= amount;
        } else {
            nation.resources[resource] -= amount;
        }
        return true;
    }

    /**
     * Add an amount of a resource to a nation, handling staged vs flat keys.
     */
    addResource(nation, resourceKey, amount) {
        const { resource, stage } = this.parseCompoundKey(resourceKey);
        if (!nation.resources) return;
        if (stage) {
            nation.resources[resource][stage] = (nation.resources[resource][stage] || 0) + amount;
        } else {
            nation.resources[resource] = (nation.resources[resource] || 0) + amount;
        }
    }

    /**
     * Build the 37-item staged World Bank catalog resource list.
     * Replaces r.resources.basicResources + manufacturedResources (plan §9/§10.5).
     */
    buildCatalogResources() {
var items = [];
        for (const m of this.minerals) {
            for (const s of this.stages) {
                items.push(`${m}-${s}`);
            }
        }
        items.push('food', 'water');
        return items;
    }
}

// Export for module systems (if used)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ResourceSystem };
}

>>>>>>> origin/main
