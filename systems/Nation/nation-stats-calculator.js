/**
 * Nation Stats Calculator - Comprehensive Statistics System
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Calculates and updates all nation statistics including:
 * - Crime, Pollution, Disease, Environment
 * - Military morale and efficiency (per unit type)
 * - Derived modifiers (happiness, population, tax efficiency)
 */

class NationStatsCalculator {
    constructor() {
        this.isInitialized = false;
    }

    /**
     * Initialize the calculator
     */
    initialize() {
        this.isInitialized = true;
        console.log('NationStatsCalculator initialized');
    }

    /**
     * Main entry point - calculate all nation statistics
     * @param {Nation} nation - The nation entity to calculate stats for
     */
    calculateAllStats(nation) {
        if (!nation) return;

        // Ensure nationStats exists
        if (!nation.nationStats) {
            this.initializeNationStats(nation);
        }

        // Calculate base stats
        this.calculateLiteracy(nation);
        this.calculatePollution(nation);
        this.calculateDisease(nation);
        this.calculateCrime(nation);
        this.calculateEnvironment(nation);

        // Calculate derived effects and military stats
        this.calculateDerivedEffects(nation);
        this.calculateMilitaryStats(nation);

        // Sync literacy for award system
        if (nation.statistics) {
            nation.statistics.literacyScore = nation.nationStats?.literacy || 0;
        }
    }

    /**
     * Initialize nation stats with default values
     */
    initializeNationStats(nation) {
        if (!nation) return;

        nation.nationStats = {
            happiness: GameConfig.INITIAL_HAPPINESS || 50,
            pollution: 0,
            disease: 0,
            crime: 0,
            literacy: 0,
            environment: 50,
            happinessModifier: 1.0,
            populationEfficiency: 1.0,
            militaryMorale: 1.0,
            taxEfficiency: 1.0
        };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // BASIC STAT CALCULATIONS
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate literacy rate (0-200%)
     * Based on tech level, schools, universities, and wonder effects
     */
    calculateLiteracy(nation) {
        if (!nation) return;

        // Base literacy from tech level (0-95%, max at 5000 tech)
        // Starts at 0.05% for 50 levels, accelerates at each 1000 levels
        let techLit = Math.min(5000, nation.tech + (nation.sharedTechnology || 0));
        let baseLiteracy;

        if (techLit <= 50) {
            baseLiteracy = (techLit / 50) * 0.05;
        } else if (techLit <= 1000) {
            baseLiteracy = 0.05 + ((techLit - 50) / 950) * 4.95;
        } else if (techLit <= 2000) {
            baseLiteracy = 5 + ((techLit - 1000) / 1000) * 10;
        } else if (techLit <= 3000) {
            baseLiteracy = 15 + ((techLit - 2000) / 1000) * 15;
        } else if (techLit <= 4000) {
            baseLiteracy = 30 + ((techLit - 3000) / 1000) * 20;
        } else {
            baseLiteracy = 50 + ((techLit - 4000) / 1000) * 45;
        }

        // School bonus
        let schoolBonus = 0;
        if (nation.improvementEffects?.literacyBonus) {
            schoolBonus = nation.improvementEffects.literacyBonus * 100;
        }

        // University bonus
        let universityBonus = 0;
        if (nation.projectEffects?.universityLiteracyBonus) {
            universityBonus = nation.projectEffects.universityLiteracyBonus * 100;
        }

        // Universal Education wonder bonus
        let wonderEducationBonus = 0;
        if (nation.wonderEffects?.universalEducationLiteracyBonus) {
            wonderEducationBonus = nation.wonderEffects.universalEducationLiteracyBonus * 100;
        }

        nation.nationStats.literacy = Math.min(200, baseLiteracy + schoolBonus + universityBonus + wonderEducationBonus);
    }

    /**
     * Calculate pollution level (-500 to 500)
     * Based on industrial production, improvements, projects, and wonders
     */
    calculatePollution(nation) {
        if (!nation) return;

        let totalPollution = 0;

        // Add pollution from mineral production improvements (steelMill, bronzeSmelter, etc.)
        let mineralProductionImprovements = ['steelMill', 'bronzeSmelter', 'leadRefinery', 'aluminumSmelter', 'copperRefinery', 'uraniumEnrichmentPlant', 'gasolineRefinery'];
        let mineralProductionPollution = 0;
        for (const mpi of mineralProductionImprovements) {
            mineralProductionPollution += (nation.improvements?.[mpi] || 0) * 75; // 75 pollution per mine
        }

        // Wonder effect: Clean Mine Operations removes 75% of pollution
        if (nation.wonderEffects?.cleanMineOperations) {
            mineralProductionPollution = Math.floor(mineralProductionPollution * 0.25);
        }

        // Wonder effect: Supreme Mining Complex adds +50 pollution per mine
        if (nation.wonderEffects?.supremeMineEfficiency) {
            let mineCount = mineralProductionPollution / 75;
            mineralProductionPollution += mineCount * 50;
        }
        totalPollution += mineralProductionPollution;

        // Add pollution from transition improvements
        let transitionImprovements = ['steelFoundry', 'bronzeCasting', 'leadCasting', 'aluminumExtrusion', 'copperDrawing', 'uraniumFuelFabrication', 'gasolineBlending'];
        let transitionPollution = 0;
        for (const transImp of transitionImprovements) {
            transitionPollution += (nation.improvements?.[transImp] || 0) * 125; // 125 pollution per plant
        }

        // Wonder effect: Clean Assembly Operations removes 50% of pollution
        if (nation.wonderEffects?.cleanAssemblyOperations) {
            transitionPollution = Math.floor(transitionPollution * 0.5);
        }

        // Wonder effect: Supreme Manufacturing Complex adds +75 per plant
        if (nation.wonderEffects?.supremeAssemblyEfficiency) {
            let transitionCount = transitionPollution / 125;
            transitionPollution += transitionCount * 75;
        }
        totalPollution += transitionPollution;

        // Add pollution from factories
        let factoryCount = nation.improvements?.factory || 0;
        totalPollution += factoryCount * 50;

        // Add pollution from research labs
        let researchLabCount = nation.improvements?.researchLab || 0;
        let researchLabPollution = researchLabCount * 25;

        // Wonder effect: Environmental Research Complex cuts lab pollution by half
        if (nation.wonderEffects?.greenTechnologyInstitute) {
            researchLabPollution = Math.floor(researchLabPollution * 0.5);
        }
        totalPollution += researchLabPollution;

        // Add pollution from projects
        totalPollution += (nation.projects?.missileSilo || 0) * 50;
        totalPollution += (nation.projects?.ironCurtain || 0) * 50;
        totalPollution += (nation.projects?.nuclearShield || 0) * 50;
        totalPollution += (nation.projects?.spyOperations || 0) * 50;
        totalPollution += (nation.projects?.enhancedBarracks || 0) * 75;
        totalPollution += (nation.projects?.enhancedFactories || 0) * 150;
        totalPollution += (nation.projects?.enhancedAirforces || 0) * 225;
        totalPollution += (nation.projects?.enhancedNavy || 0) * 300;
        totalPollution += (nation.projects?.sportsBetting || 0) * 200;

        // Add pollution from wonders
        totalPollution += (nation.wonders?.nuclearWarheadFacility || 0) * 50;
        totalPollution += (nation.wonders?.enhancedNuclearWarheads || 0) * 100;

        // Wonder pollution production from wonderEffects
        let wonderPollutionProduction = nation.wonderEffects?.pollutionProduction || 0;
        totalPollution += wonderPollutionProduction;

        // Wonder effect: Supreme Military Command Complex doubles pollution from max-stacked military improvements
        if (nation.wonderEffects?.supremeMilitaryBonus) {
            let militaryImprovements = ['barracks', 'factory', 'airforceBase', 'harbor'];
            let militaryProductionPollution = 0;
            for (const mi of militaryImprovements) {
                let count = nation.improvements?.[mi] || 0;
                if (count >= 5) {
                    if (mi === 'barracks') militaryProductionPollution += count * 25;
                    if (mi === 'factory') militaryProductionPollution += count * 50;
                    if (mi === 'airforceBase') militaryProductionPollution += count * 75;
                    if (mi === 'harbor') militaryProductionPollution += count * 100;
                }
            }
            totalPollution += militaryProductionPollution;
        }

        // Add pollution reduction from projects
        totalPollution -= (nation.projects?.militarySalvage || 0) * 50;
        totalPollution -= (nation.projects?.foodProduction || 0) * 100;
        totalPollution -= (nation.projects?.waterProduction || 0) * 100;

        // Absolute point reductions from green improvements
        let recyclingCount = nation.improvements?.recyclingCenter || 0;
        totalPollution -= recyclingCount * 300;
        if (nation.projectEffects?.enhancedRecycling && !nation.wonderEffects?.supremeRecycling) {
            totalPollution -= recyclingCount * 300;
        }
        if (nation.wonderEffects?.supremeRecycling) {
            totalPollution -= recyclingCount * 600;
        }

        let parkCount = nation.improvements?.park || 0;
        totalPollution -= parkCount * 75;
        if (nation.projectEffects?.parkExpansion) {
            totalPollution -= parkCount * 75;
        }
        if (nation.wonderEffects?.nationalParksSystem) {
            totalPollution -= parkCount * 75;
        }

        let treeCount = nation.improvements?.treePlantation || 0;
        totalPollution -= treeCount * 150;
        if (nation.projectEffects?.arboretumInitiative) {
            totalPollution -= treeCount * 150;
        }
        if (nation.wonderEffects?.ancientForestPreserve) {
            totalPollution -= treeCount * 150;
        }

        let gardenCount = nation.improvements?.communityGarden || 0;
        totalPollution -= gardenCount * 60;

        let arboretumCount = nation.improvements?.urbanArboretum || 0;
        totalPollution -= arboretumCount * 110;

        let wetlandsCount = nation.improvements?.wetlandsPreserve || 0;
        totalPollution -= wetlandsCount * 140;

        let wasteCount = nation.improvements?.wasteTreatmentPlant || 0;
        totalPollution -= wasteCount * 180;
        if (nation.projectEffects?.zeroWasteInitiative) {
            totalPollution -= wasteCount * 180;
        }

        let scrubberCount = nation.improvements?.emissionsScrubberTower || 0;
        totalPollution -= scrubberCount * 160;

        let bioCount = nation.improvements?.bioremediationCenter || 0;
        totalPollution -= bioCount * 130;

        if (nation.projectEffects?.carbonCaptureProgram) {
            totalPollution -= transitionPollution * 0.10;
        }

        if (nation.projectEffects?.publicTransitExpansion) {
            let harborCount = nation.improvements?.harbor || 0;
            let airforceCount = nation.improvements?.airforceBase || 0;
            totalPollution -= (harborCount + airforceCount) * 50;
        }

        if (nation.projectEffects?.urbanForestryProgram) {
            totalPollution -= 200;
        }

        if (nation.projectEffects?.epaAgency) {
            totalPollution -= 250;
        }

        if (nation.wonderEffects?.carbonSequestrationFacility) {
            totalPollution -= 600;
        }

        if (nation.wonderEffects?.atmosphericFiltrationDome) {
            totalPollution -= 700;
        }

        if (nation.wonderEffects?.nationalArboretum) {
            totalPollution -= 400;
        }

        if (nation.wonderEffects?.greatWetlandsRestoration) {
            totalPollution -= 500;
        }

        if (nation.wonderEffects?.zeroEmissionZone) {
            totalPollution -= 300;
            let harborCount = nation.improvements?.harbor || 0;
            let airforceCount = nation.improvements?.airforceBase || 0;
            totalPollution -= (harborCount * 50 + airforceCount * 75);
        }

        // Apply percentage-based modifiers from edicts and wonders
        let pollutionMultiplier = 1.0;

        if (nation.projectEffects?.cleanAirRegulations) {
            pollutionMultiplier -= 0.15;
        }

        if (nation.wonderEffects?.globalClimateAccord) {
            pollutionMultiplier -= 0.10;
        }

        pollutionMultiplier += (nation.edictEffects?.pollutionModifier || 0);

        totalPollution = Math.max(-500, Math.min(500, Math.floor(totalPollution * Math.max(0, pollutionMultiplier))));

        // Relic: Unburning Torch - Pollution divided by 2
        if (nation.relicBoosts?.pollutionMult) {
            totalPollution = Math.floor(totalPollution * nation.relicBoosts.pollutionMult);
        }

        nation.nationStats.pollution = totalPollution;
    }

    /**
     * Calculate disease rate (-100 to 100)
     * Based on pollution, healthcare, environment, and edicts
     */
    calculateDisease(nation) {
        if (!nation) return;

        let baseDisease = 0;
        let edictDiseaseMod = nation.edictEffects?.diseaseModifier || 0;

        // Pollution increases disease (10% of pollution)
        let pollutionEffect = nation.nationStats.pollution * 0.1;

        // Hospital reduction
        let hospitalReduction = 0;
        if (nation.improvementEffects?.diseaseReduction) {
            hospitalReduction = nation.improvementEffects.diseaseReduction * 100;
        }

        // Ambulance Hub reduction
        let ambulanceReduction = 0;
        if (nation.projectEffects?.ambulanceDiseaseReduction) {
            ambulanceReduction = nation.projectEffects.ambulanceDiseaseReduction * 100;
        }

        // Universal Healthcare wonder reduction
        let wonderHealthcareReduction = 0;
        if (nation.wonderEffects?.universalHealthcareDiseaseReduction) {
            wonderHealthcareReduction = nation.wonderEffects.universalHealthcareDiseaseReduction * 100;
        }

        // Environment quality affects disease
        let environmentEffect = (50 - nation.nationStats.environment) * 0.2;

        nation.nationStats.disease = Math.max(-100, Math.min(100,
            baseDisease + pollutionEffect - hospitalReduction - ambulanceReduction - wonderHealthcareReduction + environmentEffect + edictDiseaseMod
        ));

        // Relic: Ashes of Ancestors - No national diseases spawn
        if (nation.relicBoosts?.ashesOfAncestors) {
            nation.nationStats.disease = 0;
        }
    }

    /**
     * Calculate crime rate (-100 to 100)
     * Based on policing, happiness, literacy, and entertainment
     */
    calculateCrime(nation) {
        if (!nation) return;

        let baseCrime = 0;
        let edictCrimeMod = nation.edictEffects?.crimeModifier || 0;

        // Police station reduction
        let policeReduction = 0;
        if (nation.improvementEffects?.crimeReduction) {
            policeReduction = nation.improvementEffects.crimeReduction * 100;
        }

        // SWAT police reduction
        let swatReduction = 0;
        if (nation.projectEffects?.swatCrimeReduction) {
            swatReduction = nation.projectEffects.swatCrimeReduction * 100;
        }

        // Casino increase
        let casinoIncrease = 0;
        if (nation.improvementEffects?.crimeIncrease) {
            casinoIncrease = nation.improvementEffects.crimeIncrease * 100;
        }

        // Sports betting increase
        let sportsBettingIncrease = 0;
        if (nation.projectEffects?.sportsBettingCrimeIncrease) {
            sportsBettingIncrease = nation.projectEffects.sportsBettingCrimeIncrease * 100;
        }

        // Literacy reduces crime (20% of literacy)
        let literacyEffect = -(nation.nationStats.literacy * 0.2);

        // Happiness reduces crime
        let happinessEffect = -(nation.nationStats.happiness - 50) * 0.1;

        nation.nationStats.crime = Math.max(-100, Math.min(100,
            baseCrime - policeReduction - swatReduction + casinoIncrease + sportsBettingIncrease + literacyEffect + happinessEffect + edictCrimeMod
        ));

        // Relic: Unbreakable Lock - Crime reduced by 33%
        if (nation.relicBoosts?.crimeMult) {
            nation.nationStats.crime = Math.floor(nation.nationStats.crime * nation.relicBoosts.crimeMult);
        }
    }

    /**
     * Calculate happiness (0-100)
     * Based on pollution, disease, crime, literacy, and government/religion
     */
    calculateHappiness(nation) {
        if (!nation) return;

        let happiness = GameConfig.INITIAL_HAPPINESS || 50;
        happiness += nation.edictEffects?.happinessModifier || 0;

        // Negative factors from other stats
        happiness -= nation.nationStats.pollution * 0.1;
        happiness -= nation.nationStats.disease * 0.20;
        happiness -= nation.nationStats.crime * 0.10;
        happiness += nation.nationStats.literacy * 0.10;

        // Improvement effects
        if (nation.improvementEffects?.happinessBonus) {
            happiness += nation.improvementEffects.happinessBonus * 100;
        }

        // Tree plantation happiness bonus
        if (nation.improvementEffects?.treeHappinessBonus) {
            happiness += nation.improvementEffects.treeHappinessBonus * 2;
        }

        // Project effects
        if (nation.projectEffects?.happinessBonus) {
            happiness += nation.projectEffects.happinessBonus * 100;
        }

        // Wonder effects
        if (nation.wonderEffects?.happinessBonus) {
            happiness += nation.wonderEffects.happinessBonus * 100;
        }

        // Relic: Mask of Joy - +30 happiness
        if (nation.relicBoosts?.happinessAdd) {
            happiness += nation.relicBoosts.happinessAdd;
        }

        // Government type happiness bonus
        if (nation.governmentHappinessBonus) {
            happiness *= nation.governmentHappinessBonus;
        }

        // Religion happiness bonus
        if (nation.religionHappinessBonus) {
            happiness *= nation.religionHappinessBonus;
        }

        nation.nationStats.happiness = Math.max(0, Math.min(100, Math.round(happiness)));
    }

    /**
     * Calculate environment score (0-100)
     * Based on pollution levels
     */
    calculateEnvironment(nation) {
        if (!nation) return;

        let environment = 50 - nation.nationStats.pollution * 0.1;
        environment += nation.edictEffects?.environmentModifier || 0;

        // Wonder effects
        if (nation.wonderEffects?.environmentBonus) {
            environment += nation.wonderEffects.environmentBonus * 100;
        }

        // Tree plantation environment bonus
        if (nation.improvementEffects?.treeEnvironmentBonus) {
            environment += nation.improvementEffects.treeEnvironmentBonus * 5;
        }

        nation.nationStats.environment = Math.max(0, Math.min(100, Math.round(environment)));
    }

    // ═════════════════════════════════════════════════════════════════════════
    // DERIVED EFFECTS AND MILITARY STATS
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate derived multipliers and military-specific stats
     */
    calculateDerivedEffects(nation) {
        if (!nation) return;

        let h = nation.nationStats.happiness || 50;
        let c = nation.nationStats.crime || 0;

        // Population efficiency (0.5 to 1.5 based on happiness)
        nation.nationStats.populationEfficiency = Math.max(0.5, Math.min(1.5, 1.0 + (h - 50) * 0.01));

        // Military morale (0.5 to 1.5 based on happiness and pay)
        // Already has base from government/religion, apply happiness modifier
        let baseMorale = nation.militaryMorale || 1.0;
        nation.nationStats.militaryMorale = Math.max(0.5, Math.min(1.5, baseMorale * (1.0 + (h - 50) * 0.005)));

        // Tax efficiency (0.5 to 1.5 based on happiness and crime)
        nation.nationStats.taxEfficiency = Math.max(0.5, Math.min(1.5, 1.0 + (h - 50) * 0.005 - c * 0.005));

        // Overall happiness modifier
        nation.nationStats.happinessModifier = Math.max(0.5, Math.min(2.0, h / 50));

        // Calculate per-unit-type military efficiency
        this.calculateMilitaryEfficiency(nation);
    }

    /**
     * Calculate military efficiency for each unit type
     * Military efficiency affects combat effectiveness and maintenance costs
     */
    calculateMilitaryEfficiency(nation) {
        if (!nation) return;

        // Initialize military efficiency map if not exists
        if (!nation.nationStats.militaryEfficiency) {
            nation.nationStats.militaryEfficiency = {};
        }

        // Base efficiency values by unit type
        const baseEfficiency = {
            soldiers: 1.0,
            tanks: 1.0,
            aircraft: 1.0,
            ships: 1.0,
            spies: 1.0,
            missiles: 1.0,
            nukes: 1.0
        };

        // Apply government bonus
        let govBonus = nation.governmentType?.militaryBonus || 1.0;

        // Apply religion bonus
        let relBonus = nation.religionHappinessBonus || 1.0;

        // Apply wonder effects (if any)
        let wonderBonus = 1.0;
        if (nation.wonderEffects?.militaryTrainingBonus) {
            wonderBonus *= (1 + nation.wonderEffects.militaryTrainingBonus);
        }

        // Calculate efficiency for each unit type
        for (const [unitType, baseEff] of Object.entries(baseEfficiency)) {
            let efficiency = baseEff * govBonus * relBonus * wonderBonus;

            // Apply happiness-based modifier (military efficiency scales with happiness)
            let h = nation.nationStats.happiness || 50;
            efficiency *= (0.8 + (h / 100) * 0.4); // 0.8 to 1.2 based on happiness

            // Apply technology modifier (better tech = better efficiency)
            let tech = nation.tech + (nation.sharedTechnology || 0);
            efficiency *= (1 + Math.min(0.5, tech / 10000)); // Max +50% from tech

            // Apply improvement effects (barracks, etc.)
            let improvementBonus = 0;
            if (unitType === 'soldiers' && nation.improvementEffects?.soldierEffectiveness) {
                improvementBonus = nation.improvementEffects.soldierEffectiveness;
            }
            if (unitType === 'tanks' && nation.improvementEffects?.tankEffectiveness) {
                improvementBonus = nation.improvementEffects.tankEffectiveness;
            }
            if (unitType === 'aircraft' && nation.improvementEffects?.aircraftEffectiveness) {
                improvementBonus = nation.improvementEffects.aircraftEffectiveness;
            }
            if (unitType === 'ships' && nation.improvementEffects?.shipEffectiveness) {
                improvementBonus = nation.improvementEffects.shipEffectiveness;
            }

            efficiency *= (1 + improvementBonus);

            // Apply edict effects
            if (nation.edictEffects?.militaryEfficiencyModifier) {
                efficiency *= (1 + nation.edictEffects.militaryEfficiencyModifier);
            }

            // Relic: Battle Standard — Attack +10% in war
            if (nation.relicBoosts?.battleStandardAttack) {
                if (unitType === 'soldiers' || unitType === 'tanks' || unitType === 'aircraft' || unitType === 'ships') {
                    efficiency *= (1 + nation.relicBoosts.battleStandardAttack);
                }
            }

            // Clamp to reasonable range
            efficiency = Math.max(0.5, Math.min(2.0, efficiency));

            nation.nationStats.militaryEfficiency[unitType] = Math.round(efficiency * 100) / 100;
        }

        // Calculate overall military strength based on efficiency
        this.calculateMilitaryStrength(nation);
    }

    /**
     * Calculate total military strength from units and efficiency
     */
    calculateMilitaryStrength(nation) {
        if (!nation) return;

        let totalStrength = 0;

        // Get unit strength data
        const unitData = {
            soldiers: { base: 0.01 },
            tanks: { base: 0.1 },
            aircraft: { base: 0.3 },
            ships: { base: 0.5 },
            spies: { base: 1.0 },
            missiles: { base: 5 },
            nukes: { base: 15 }
        };

        // Calculate strength for each unit type
        for (const [unitType, count] of Object.entries(nation.militaryUnits || {})) {
            if (count <= 0) continue;

            let unitEfficiency = nation.nationStats.militaryEfficiency?.[unitType] || 1.0;
            let baseStrength = unitData[unitType]?.base || 0;

            // Apply efficiency
            totalStrength += count * baseStrength * unitEfficiency;
        }

        // Apply government bonus to total strength
        let govBonus = nation.governmentType?.militaryBonus || 1.0;
        totalStrength *= govBonus;

        // Apply wonder effects
        if (nation.wonderEffects?.militaryStrengthBonus) {
            totalStrength *= (1 + nation.wonderEffects.militaryStrengthBonus);
        }

        // Apply relic bonuses
        if (nation.relicBoosts?.angerIdolAttack) {
            totalStrength *= (1 + nation.relicBoosts.angerIdolAttack);
        }

        nation.militaryStrength = Math.floor(totalStrength * 100) / 100;
    }

    // ═════════════════════════════════════════════════════════════════════════
    // MILITARY MAINTENANCE SYSTEM
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Calculate military maintenance costs using MilitaryUnit.getUnitCostData()
     * Called daily to deduct upkeep from resources/money
     */
    calculateMilitaryMaintenance(nation) {
        if (!nation) return 0;

        let totalMaintenance = 0;
        let maintenanceDeficit = false;

        // Get unit upkeep data from MilitaryUnit.js (single source of truth)
        const unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'spies', 'missiles', 'nukes'];

        // Calculate maintenance for each unit type
        for (const unitType of unitTypes) {
            let count = nation.militaryUnits?.[unitType] || 0;
            if (count <= 0) continue;

            // Get maintenance cost from MilitaryUnit.js
            let unitData = (new MilitaryUnit(unitType, 1, null, { skipNationUpdate: true })).getNationUnitTypeData();
            if (!unitData) continue;

            let upkeep = unitData.maintenance || 0;
            let maintenance = upkeep * count;

            // Apply efficiency reduction from logistics skill (Player.applyToNation sets this)
            if (nation.playerId && window.Player && window.Player.getSkillValue) {
                let logisticsBonus = window.Player.getSkillValue('logistics') || 0;
                maintenance *= (1 - Math.min(0.5, logisticsBonus / 10000)); // Max 50% reduction
            }

            // Apply edict effects (militaryCostModifier affects upkeep)
            if (nation.edictEffects?.militaryCostModifier) {
                maintenance *= (1 + nation.edictEffects.militaryCostModifier);
            }

            // Apply tempMilitaryUpkeep reductions from food/water consumption
            let upkeepTypeMap = { soldiers: 'soldier', tanks: 'tank', aircraft: 'aircraft', ships: 'ship', spies: 'spies' };
            let unitKey = upkeepTypeMap[unitType];
            if (unitKey && nation.resources?.tempMilitaryUpkeep?.[unitKey]) {
                maintenance *= (1 - nation.resources.tempMilitaryUpkeep[unitKey]);
            }

            // Apply wonder effects (militaryTrainingBonus reduces cost)
            if (nation.wonderEffects?.militaryTrainingBonus) {
                maintenance *= (1 - nation.wonderEffects.militaryTrainingBonus);
            }

            totalMaintenance += Math.floor(maintenance);
        }

        // Update nation state
        nation.militaryBudget = totalMaintenance;

        // Check for deficit
        if (totalMaintenance > nation.money) {
            maintenanceDeficit = true;
            console.warn(`Military maintenance deficit: $${totalMaintenance} needed, $${nation.money} available`);
        }

        nation.militaryMaintenanceDeficit = maintenanceDeficit;

        return totalMaintenance;
    }

    /**
     * Pay military maintenance costs from nation resources
     * Deducts from money and applies penalty if in deficit
     */
    payMilitaryMaintenance(nation) {
        if (!nation) return;

        let maintenance = this.calculateMilitaryMaintenance(nation);

        if (maintenance <= 0) return;

        // Deduct from money
        nation.money = Math.max(0, nation.money - maintenance);

        // Apply deficit penalties
        if (nation.militaryMaintenanceDeficit) {
            // 5% happiness penalty for each $1000 deficit
            let deficitAmount = maintenance;
            let happinessPenalty = Math.floor(deficitAmount / 1000) * 5;

            // Reduce happiness
            if (nation.nationStats) {
                nation.nationStats.happiness = Math.max(0, (nation.nationStats.happiness || 50) - happinessPenalty);
            } else {
                nation.happiness = Math.max(0, (nation.happiness || 50) - happinessPenalty);
            }

            // 2% military morale penalty for each $1000 deficit
            let moralePenalty = Math.floor(deficitAmount / 1000) * 2;
            nation.militaryMorale = Math.max(0.5, (nation.militaryMorale || 1.0) - (moralePenalty / 100));

            console.warn(`Military maintenance deficit penalties applied: -${happinessPenalty}% happiness, -${moralePenalty}% morale`);
        }

        // Emit event for UI updates
        if (typeof EventBus !== 'undefined') {
            EventBus.emit('military_maintenance_paid', {
                costs: { money: maintenance },
                nation: nation
            });
        }
    }

    /**
     * Apply unit condition decay based on deployment
     * Called daily to simulate wear and tear on units
     */
    applyUnitConditionDecay(nation) {
        if (!nation || !nation.militaryUnits) return;

        const decayRates = {
            garrison: 0.1,      // 0.1% per day in garrison
            patrol: 0.2,        // 0.2% per day on patrol
            combat: 0.5,        // 0.5% per day in combat
            training: 0.3       // 0.3% per day in training
        };

        const unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'spies', 'missiles', 'nukes'];

        for (const unitType of unitTypes) {
            let count = nation.militaryUnits[unitType] || 0;
            if (count <= 0) continue;

            // Get deployment status from nation or default to garrison
            let deployment = 'garrison';
            if (nation.militaryDeployment) {
                deployment = nation.militaryDeployment[unitType] || 'garrison';
            }

            let decayRate = decayRates[deployment] || 0.1;
            let conditionDecay = count * decayRate;

            console.log(`${unitType}: ${count} units, ${deployment} deployment, ${conditionDecay} condition decay`);
        }
    }

    /**
     * Apply maintenance from resources (food/water) if available
     * This is a feature where nations can use consumables to reduce maintenance costs
     */
    applyResourceMaintenanceReduction(nation) {
        if (!nation) return 0;

        let reduction = 0;
        let reductionType = null;

        // Check for active resource bonuses that reduce maintenance
        if (nation.activeResourceBonuses) {
            for (const bonus of nation.activeResourceBonuses) {
                if (bonus.type === 'maintenanceReduction') {
                    reduction = Math.max(reduction, bonus.value);
                    reductionType = bonus.source || 'unknown';
                }
            }
        }

        return { reduction, reductionType };
    }

    // ═════════════════════════════════════════════════════════════════════════
    // STATISTICS TRACKING
    // ═════════════════════════════════════════════════════════════════════════

    /**
     * Track daily statistics based on nation stats
     */
    trackDailyStats(nation) {
        if (!nation) return;

        // Pollution tracking
        let pollution = nation.nationStats.pollution || 0;
        if (pollution <= 0) {
            nation.statistics.zeroPollutionDays = (nation.statistics.zeroPollutionDays || 0) + 1;
        } else {
            nation.statistics.zeroPollutionDays = 0;
        }

        // Crime tracking
        let crime = nation.nationStats.crime || 0;
        if (crime <= 0) {
            nation.statistics.zeroCrimeDays = (nation.statistics.zeroCrimeDays || 0) + 1;
        } else {
            nation.statistics.zeroCrimeDays = 0;
        }

        // Disease tracking
        let disease = nation.nationStats.disease || 0;
        if (disease <= 0) {
            nation.statistics.zeroDiseaseDays = (nation.statistics.zeroDiseaseDays || 0) + 1;
        } else {
            nation.statistics.zeroDiseaseDays = 0;
        }

        // Perfect happiness tracking
        let happiness = nation.nationStats.happiness || 0;
        if (happiness >= 100) {
            nation.statistics.perfectHappinessDays = (nation.statistics.perfectHappinessDays || 0) + 1;
        } else {
            nation.statistics.perfectHappinessDays = 0;
        }
    }
}

// Export for use in NationSystem
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NationStatsCalculator;
}