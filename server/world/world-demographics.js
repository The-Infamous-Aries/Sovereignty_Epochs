"use strict";

const { GameConfig } = require("../../core/config.js");

const POP = GameConfig.POPULATION_FORMULA;
const FORMULAS = GameConfig.FORMULAS;

const AGE_BANDS = [
    "newborn", "infant", "toddler", "child", "teen",
    "youngAdult", "adult", "middleAged", "older", "senior", "elderly"
];

const AGE_BAND_WIDTHS = {
    newborn: 5, infant: 7, toddler: 8, child: 15, teen: 70,
    youngAdult: 70, adult: 70, middleAged: 70, older: 20, senior: 20, elderly: 75
};

const EDUCATION_LEVELS = ["none", "primary", "secondary", "higher"];

const REPRODUCTIVE_BANDS = ["youngAdult", "adult", "middleAged"];

const WORKING_BANDS_BASE = ["teen", "youngAdult", "adult", "middleAged", "older"];

const JOB_DEFINITIONS = {
    // Tier 1 Jobs
    farm: { tier: 1, basePercentage: 4, jobs: [{ key: 'farmer', title: 'Farmer', level: 1, literacyReq: 0, basePercentage: 60 }, { key: 'farm_manager', title: 'Farm Manager', level: 2, literacyReq: 25, basePercentage: 40 }] },
    hospital: { tier: 1, basePercentage: 3, jobs: [{ key: 'nurse', title: 'Nurse', level: 1, literacyReq: 0, basePercentage: 70 }, { key: 'head_nurse', title: 'Head Nurse', level: 2, literacyReq: 30, basePercentage: 30 }] },
    policeStation: { tier: 1, basePercentage: 3, jobs: [{ key: 'officer', title: 'Police Officer', level: 1, literacyReq: 0, basePercentage: 75 }, { key: 'sergeant', title: 'Police Sergeant', level: 2, literacyReq: 25, basePercentage: 25 }] },
    school: { tier: 1, basePercentage: 3, jobs: [{ key: 'teacher', title: 'Teacher', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'principal', title: 'School Principal', level: 2, literacyReq: 35, basePercentage: 20 }] },
    casino: { tier: 1, basePercentage: 2, jobs: [{ key: 'dealer', title: 'Casino Dealer', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'pit_boss', title: 'Pit Boss', level: 2, literacyReq: 25, basePercentage: 20 }] },
    factory: { tier: 1, basePercentage: 3, jobs: [{ key: 'line_worker', title: 'Factory Line Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'shift_supervisor', title: 'Shift Supervisor', level: 2, literacyReq: 20, basePercentage: 15 }] },
    barracks: { tier: 1, basePercentage: 3, jobs: [{ key: 'soldier', title: 'Soldier', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'barracks_commander', title: 'Barracks Commander', level: 2, literacyReq: 25, basePercentage: 15 }] },
    airforceBase: { tier: 1, basePercentage: 2, jobs: [{ key: 'aircraft_technician', title: 'Aircraft Technician', level: 1, literacyReq: 10, basePercentage: 80 }, { key: 'base_commander', title: 'Base Commander', level: 2, literacyReq: 30, basePercentage: 20 }] },
    harbor: { tier: 1, basePercentage: 2, jobs: [{ key: 'dock_hand', title: 'Dock Hand', level: 1, literacyReq: 0, basePercentage: 75 }, { key: 'harbor_master', title: 'Harbor Master', level: 2, literacyReq: 25, basePercentage: 25 }] },
    embassy: { tier: 1, basePercentage: 2, jobs: [{ key: 'attaché', title: 'Embassy Attaché', level: 1, literacyReq: 15, basePercentage: 80 }, { key: 'embassy_director', title: 'Embassy Director', level: 2, literacyReq: 35, basePercentage: 20 }] },
    foreignAffairsOffice: { tier: 1, basePercentage: 1, jobs: [{ key: 'foreign_affairs_officer', title: 'Foreign Affairs Officer', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'foreign_affairs_director', title: 'Foreign Affairs Director', level: 2, literacyReq: 55, basePercentage: 30 }] },
    internalAffairsOffice: { tier: 1, basePercentage: 1, jobs: [{ key: 'internal_affairs_agent', title: 'Internal Affairs Agent', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'internal_affairs_director', title: 'Internal Affairs Director', level: 2, literacyReq: 55, basePercentage: 30 }] },
    recyclingCenter: { tier: 1, basePercentage: 3, jobs: [{ key: 'recycling_worker', title: 'Recycling Worker', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'recycling_supervisor', title: 'Recycling Supervisor', level: 2, literacyReq: 25, basePercentage: 20 }] },
    park: { tier: 1, basePercentage: 2, jobs: [{ key: 'park_ranger', title: 'Park Ranger', level: 1, literacyReq: 0, basePercentage: 75 }, { key: 'park_manager', title: 'Park Manager', level: 2, literacyReq: 25, basePercentage: 25 }] },
    treePlantation: { tier: 1, basePercentage: 2, jobs: [{ key: 'tree_planter', title: 'Tree Planter', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'forestry_manager', title: 'Forestry Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    researchLab: { tier: 1, basePercentage: 2, jobs: [{ key: 'lab_technician', title: 'Lab Technician', level: 1, literacyReq: 15, basePercentage: 75 }, { key: 'research_director', title: 'Research Director', level: 2, literacyReq: 40, basePercentage: 25 }] },
    well: { tier: 1, basePercentage: 3, jobs: [{ key: 'well_digger', title: 'Well Digger', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'well_manager', title: 'Well Manager', level: 2, literacyReq: 20, basePercentage: 20 }] },
    steelMill: { tier: 1, basePercentage: 2, jobs: [{ key: 'steel_worker', title: 'Steel Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'mill_supervisor', title: 'Mill Supervisor', level: 2, literacyReq: 20, basePercentage: 15 }] },
    bronzeSmelter: { tier: 1, basePercentage: 2, jobs: [{ key: 'bronze_worker', title: 'Bronze Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'bronze_smelter_supervisor', title: 'Smelter Supervisor', level: 2, literacyReq: 20, basePercentage: 15 }] },
    leadRefinery: { tier: 1, basePercentage: 2, jobs: [{ key: 'lead_worker', title: 'Lead Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'lead_refinery_supervisor', title: 'Refinery Supervisor', level: 2, literacyReq: 20, basePercentage: 15 }] },
    aluminumSmelter: { tier: 1, basePercentage: 2, jobs: [{ key: 'aluminum_worker', title: 'Aluminum Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'aluminum_smelter_supervisor', title: 'Smelter Supervisor', level: 2, literacyReq: 20, basePercentage: 15 }] },
    copperRefinery: { tier: 1, basePercentage: 2, jobs: [{ key: 'copper_worker', title: 'Copper Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'copper_refinery_supervisor', title: 'Refinery Supervisor', level: 2, literacyReq: 20, basePercentage: 15 }] },
    uraniumEnrichmentPlant: { tier: 1, basePercentage: 2, jobs: [{ key: 'uranium_technician', title: 'Uranium Technician', level: 1, literacyReq: 15, basePercentage: 80 }, { key: 'enrichment_director', title: 'Enrichment Director', level: 2, literacyReq: 35, basePercentage: 20 }] },
    gasolineRefinery: { tier: 1, basePercentage: 2, jobs: [{ key: 'refinery_worker', title: 'Refinery Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'refinery_manager', title: 'Refinery Manager', level: 2, literacyReq: 20, basePercentage: 15 }] },
    steelFoundry: { tier: 1, basePercentage: 2, jobs: [{ key: 'foundry_worker', title: 'Foundry Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'foundry_manager', title: 'Foundry Manager', level: 2, literacyReq: 20, basePercentage: 15 }] },
    bronzeCasting: { tier: 1, basePercentage: 2, jobs: [{ key: 'caster', title: 'Caster', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'casting_manager', title: 'Casting Manager', level: 2, literacyReq: 20, basePercentage: 15 }] },
    leadCasting: { tier: 1, basePercentage: 2, jobs: [{ key: 'lead_caster', title: 'Lead Caster', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'casting_manager', title: 'Casting Manager', level: 2, literacyReq: 20, basePercentage: 15 }] },
    aluminumExtrusion: { tier: 1, basePercentage: 2, jobs: [{ key: 'extrusion_technician', title: 'Extrusion Technician', level: 1, literacyReq: 5, basePercentage: 80 }, { key: 'extrusion_manager', title: 'Extrusion Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    copperDrawing: { tier: 1, basePercentage: 2, jobs: [{ key: 'drawing_technician', title: 'Drawing Technician', level: 1, literacyReq: 5, basePercentage: 80 }, { key: 'drawing_manager', title: 'Drawing Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    uraniumFuelFabrication: { tier: 1, basePercentage: 2, jobs: [{ key: 'fuel_fabricator', title: 'Fuel Fabricator', level: 1, literacyReq: 10, basePercentage: 80 }, { key: 'fabrication_director', title: 'Fabrication Director', level: 2, literacyReq: 30, basePercentage: 20 }] },
    gasolineBlending: { tier: 1, basePercentage: 2, jobs: [{ key: 'blending_technician', title: 'Blending Technician', level: 1, literacyReq: 5, basePercentage: 80 }, { key: 'blending_manager', title: 'Blending Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    communityGarden: { tier: 1, basePercentage: 2, jobs: [{ key: 'gardener', title: 'Gardener', level: 1, literacyReq: 0, basePercentage: 75 }, { key: 'garden_coordinator', title: 'Garden Coordinator', level: 2, literacyReq: 20, basePercentage: 25 }] },
    urbanArboretum: { tier: 1, basePercentage: 2, jobs: [{ key: 'arborist', title: 'Arborist', level: 1, literacyReq: 5, basePercentage: 75 }, { key: 'arboretum_manager', title: 'Arboretum Manager', level: 2, literacyReq: 25, basePercentage: 25 }] },
    wetlandsPreserve: { tier: 1, basePercentage: 2, jobs: [{ key: 'wetlands_keeper', title: 'Wetlands Keeper', level: 1, literacyReq: 5, basePercentage: 75 }, { key: 'preserve_manager', title: 'Preserve Manager', level: 2, literacyReq: 25, basePercentage: 25 }] },
    wasteTreatmentPlant: { tier: 1, basePercentage: 3, jobs: [{ key: 'treatment_operator', title: 'Treatment Operator', level: 1, literacyReq: 5, basePercentage: 80 }, { key: 'waste_treatment_manager', title: 'Plant Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    emissionsScrubberTower: { tier: 1, basePercentage: 2, jobs: [{ key: 'scrubber_operator', title: 'Scrubber Operator', level: 1, literacyReq: 10, basePercentage: 80 }, { key: 'tower_manager', title: 'Tower Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    bioremediationCenter: { tier: 1, basePercentage: 2, jobs: [{ key: 'bioremediation_technician', title: 'Bioremediation Technician', level: 1, literacyReq: 10, basePercentage: 75 }, { key: 'remediation_director', title: 'Remediation Director', level: 2, literacyReq: 30, basePercentage: 25 }] },
    // Tier 2 Jobs
    university: { tier: 2, basePercentage: 3, jobs: [{ key: 'professor', title: 'University Professor', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'dean', title: 'University Dean', level: 2, literacyReq: 75, basePercentage: 30 }] },
    advancedUniversity: { tier: 2, basePercentage: 1, jobs: [{ key: 'advanced_professor', title: 'Advanced Professor', level: 1, literacyReq: 60, basePercentage: 70 }, { key: 'advanced_dean', title: 'Advanced Dean', level: 2, literacyReq: 85, basePercentage: 30 }] },
    missileSilo: { tier: 2, basePercentage: 2, jobs: [{ key: 'missile_technician', title: 'Missile Technician', level: 1, literacyReq: 40, basePercentage: 75 }, { key: 'silo_commander', title: 'Silo Commander', level: 2, literacyReq: 60, basePercentage: 25 }] },
    ironCurtain: { tier: 2, basePercentage: 2, jobs: [{ key: 'interceptor_operator', title: 'Interceptor Operator', level: 1, literacyReq: 40, basePercentage: 80 }, { key: 'defense_director', title: 'Defense Director', level: 2, literacyReq: 60, basePercentage: 20 }] },
    nuclearShield: { tier: 2, basePercentage: 2, jobs: [{ key: 'nuclear_shield_operator', title: 'Nuclear Shield Operator', level: 1, literacyReq: 40, basePercentage: 80 }, { key: 'nuclear_shield_director', title: 'Nuclear Shield Director', level: 2, literacyReq: 60, basePercentage: 20 }] },
    commandCenter: { tier: 2, basePercentage: 2, jobs: [{ key: 'operations_officer', title: 'Operations Officer', level: 1, literacyReq: 40, basePercentage: 75 }, { key: 'command_director', title: 'Command Director', level: 2, literacyReq: 60, basePercentage: 25 }] },
    militaryAcademy: { tier: 2, basePercentage: 1, jobs: [{ key: 'drill_instructor', title: 'Drill Instructor', level: 1, literacyReq: 35, basePercentage: 70 }, { key: 'academy_commandant', title: 'Academy Commandant', level: 2, literacyReq: 60, basePercentage: 30 }] },
    ambulanceHub: { tier: 2, basePercentage: 2, jobs: [{ key: 'paramedic', title: 'Paramedic', level: 1, literacyReq: 30, basePercentage: 80 }, { key: 'medical_director', title: 'Medical Director', level: 2, literacyReq: 55, basePercentage: 20 }] },
    governmentStatue: { tier: 2, basePercentage: 1, jobs: [{ key: 'protocol_officer', title: 'Protocol Officer', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'government_liaison', title: 'Government Liaison', level: 2, literacyReq: 70, basePercentage: 30 }] },
    religiousStatue: { tier: 2, basePercentage: 1, jobs: [{ key: 'acolyte', title: 'Acolyte', level: 1, literacyReq: 20, basePercentage: 75 }, { key: 'high_priest', title: 'High Priest', level: 2, literacyReq: 50, basePercentage: 25 }] },
    spyOperations: { tier: 2, basePercentage: 2, jobs: [{ key: 'field_agent', title: 'Field Agent', level: 1, literacyReq: 40, basePercentage: 80 }, { key: 'station_chief', title: 'Station Chief', level: 2, literacyReq: 65, basePercentage: 20 }] },
    swatPolice: { tier: 2, basePercentage: 2, jobs: [{ key: 'swat_officer', title: 'SWAT Officer', level: 1, literacyReq: 30, basePercentage: 80 }, { key: 'swat_commander', title: 'SWAT Commander', level: 2, literacyReq: 55, basePercentage: 20 }] },
    advancedResearch: { tier: 2, basePercentage: 2, jobs: [{ key: 'research_assistant', title: 'Research Assistant', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'lead_researcher', title: 'Lead Researcher', level: 2, literacyReq: 75, basePercentage: 30 }] },
    enhancedPolice: { tier: 2, basePercentage: 2, jobs: [{ key: 'detective', title: 'Detective', level: 1, literacyReq: 35, basePercentage: 75 }, { key: 'police_chief', title: 'Police Chief', level: 2, literacyReq: 60, basePercentage: 25 }] },
    sportsBetting: { tier: 2, basePercentage: 2, jobs: [{ key: 'bookmaker', title: 'Bookmaker', level: 1, literacyReq: 20, basePercentage: 75 }, { key: 'casino_director', title: 'Casino Director', level: 2, literacyReq: 45, basePercentage: 25 }] },
    enhancedBarracks: { tier: 2, basePercentage: 1, jobs: [{ key: 'tactical_trainer', title: 'Tactical Trainer', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'training_director', title: 'Training Director', level: 2, literacyReq: 55, basePercentage: 30 }] },
    enhancedFactories: { tier: 2, basePercentage: 2, jobs: [{ key: 'production_lead', title: 'Production Lead', level: 1, literacyReq: 30, basePercentage: 75 }, { key: 'plant_manager', title: 'Plant Manager', level: 2, literacyReq: 55, basePercentage: 25 }] },
    enhancedAirforces: { tier: 2, basePercentage: 2, jobs: [{ key: 'flight_crew', title: 'Flight Crew', level: 1, literacyReq: 35, basePercentage: 80 }, { key: 'wing_commander', title: 'Wing Commander', level: 2, literacyReq: 60, basePercentage: 20 }] },
    enhancedNavy: { tier: 2, basePercentage: 2, jobs: [{ key: 'deck_hand', title: 'Naval Deck Hand', level: 1, literacyReq: 20, basePercentage: 80 }, { key: 'fleet_admiral', title: 'Fleet Admiral', level: 2, literacyReq: 60, basePercentage: 20 }] },
    broadcasting: { tier: 2, basePercentage: 2, jobs: [{ key: 'news_anchor', title: 'News Anchor', level: 1, literacyReq: 40, basePercentage: 75 }, { key: 'station_manager', title: 'Station Manager', level: 2, literacyReq: 60, basePercentage: 25 }] },
    financialAssistanceOffice: { tier: 2, basePercentage: 1, jobs: [{ key: 'aid_officer', title: 'Foreign Aid Officer', level: 1, literacyReq: 40, basePercentage: 70 }, { key: 'foreign_aid_director', title: 'Foreign Aid Director', level: 2, literacyReq: 65, basePercentage: 30 }] },
    officeOfRelationships: { tier: 2, basePercentage: 1, jobs: [{ key: 'diplomat', title: 'Diplomat', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'ambassador', title: 'Ambassador', level: 2, literacyReq: 70, basePercentage: 30 }] },
    enhancedRecycling: { tier: 2, basePercentage: 2, jobs: [{ key: 'recycling_technician', title: 'Recycling Technician', level: 1, literacyReq: 25, basePercentage: 80 }, { key: 'environmental_director', title: 'Environmental Director', level: 2, literacyReq: 50, basePercentage: 20 }] },
    advancedAgriculture: { tier: 2, basePercentage: 2, jobs: [{ key: 'agronomist', title: 'Agronomist', level: 1, literacyReq: 35, basePercentage: 75 }, { key: 'agriculture_director', title: 'Agriculture Director', level: 2, literacyReq: 60, basePercentage: 25 }] },
    farmSynergy: { tier: 2, basePercentage: 2, jobs: [{ key: 'crop_specialist', title: 'Crop Specialist', level: 1, literacyReq: 30, basePercentage: 75 }, { key: 'farm_coordinator', title: 'Farm Coordinator', level: 2, literacyReq: 55, basePercentage: 25 }] },
    advancedWellDrilling: { tier: 2, basePercentage: 2, jobs: [{ key: 'hydrologist', title: 'Hydrologist', level: 1, literacyReq: 35, basePercentage: 75 }, { key: 'water_director', title: 'Water Director', level: 2, literacyReq: 60, basePercentage: 25 }] },
    wellSynergy: { tier: 2, basePercentage: 2, jobs: [{ key: 'water_engineer', title: 'Water Engineer', level: 1, literacyReq: 30, basePercentage: 75 }, { key: 'resource_manager', title: 'Resource Manager', level: 2, literacyReq: 55, basePercentage: 25 }] },
    salvageYard: { tier: 2, basePercentage: 2, jobs: [{ key: 'salvage_worker', title: 'Salvage Worker', level: 1, literacyReq: 0, basePercentage: 85 }, { key: 'recovery_director', title: 'Recovery Director', level: 2, literacyReq: 35, basePercentage: 15 }] },
    militarySalvage: { tier: 2, basePercentage: 2, jobs: [{ key: 'salvage_technician', title: 'Salvage Technician', level: 1, literacyReq: 20, basePercentage: 80 }, { key: 'salvage_commander', title: 'Salvage Commander', level: 2, literacyReq: 45, basePercentage: 20 }] },
    greenSpaceInitiative: { tier: 2, basePercentage: 2, jobs: [{ key: 'green_space_worker', title: 'Green Space Worker', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'green_space_manager', title: 'Green Space Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    urbanForestryProgram: { tier: 2, basePercentage: 2, jobs: [{ key: 'urban_forester', title: 'Urban Forester', level: 1, literacyReq: 5, basePercentage: 75 }, { key: 'forestry_program_director', title: 'Forestry Program Director', level: 2, literacyReq: 40, basePercentage: 25 }] },
    carbonCaptureProgram: { tier: 2, basePercentage: 2, jobs: [{ key: 'carbon_technician', title: 'Carbon Technician', level: 1, literacyReq: 15, basePercentage: 75 }, { key: 'capture_director', title: 'Capture Director', level: 2, literacyReq: 40, basePercentage: 25 }] },
    zeroWasteInitiative: { tier: 2, basePercentage: 2, jobs: [{ key: 'waste_reduction_worker', title: 'Waste Reduction Worker', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'zero_waste_director', title: 'Zero Waste Director', level: 2, literacyReq: 35, basePercentage: 20 }] },
    cleanAirRegulations: { tier: 2, basePercentage: 1, jobs: [{ key: 'air_quality_inspector', title: 'Air Quality Inspector', level: 1, literacyReq: 25, basePercentage: 75 }, { key: 'air_regulations_director', title: 'Air Regulations Director', level: 2, literacyReq: 50, basePercentage: 25 }] },
    publicTransitExpansion: { tier: 2, basePercentage: 2, jobs: [{ key: 'transit_worker', title: 'Transit Worker', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'transit_manager', title: 'Transit Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    epaAgency: { tier: 2, basePercentage: 1, jobs: [{ key: 'epa_inspector', title: 'EPA Inspector', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'epa_director', title: 'EPA Director', level: 2, literacyReq: 55, basePercentage: 30 }] },
    foodProduction: { tier: 2, basePercentage: 2, jobs: [{ key: 'food_processor', title: 'Food Processor', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'food_production_manager', title: 'Production Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    waterProduction: { tier: 2, basePercentage: 2, jobs: [{ key: 'water_processor', title: 'Water Processor', level: 1, literacyReq: 0, basePercentage: 80 }, { key: 'water_production_manager', title: 'Production Manager', level: 2, literacyReq: 25, basePercentage: 20 }] },
    advancedExtraction: { tier: 2, basePercentage: 2, jobs: [{ key: 'extraction_technician', title: 'Extraction Technician', level: 1, literacyReq: 30, basePercentage: 75 }, { key: 'extraction_director', title: 'Extraction Director', level: 2, literacyReq: 60, basePercentage: 25 }] },
    extractionSynergy: { tier: 2, basePercentage: 1, jobs: [{ key: 'synergy_analyst', title: 'Synergy Analyst', level: 1, literacyReq: 40, basePercentage: 70 }, { key: 'extraction_optimizer', title: 'Extraction Optimizer', level: 2, literacyReq: 70, basePercentage: 30 }] },
    precisionCasting: { tier: 2, basePercentage: 2, jobs: [{ key: 'casting_specialist', title: 'Casting Specialist', level: 1, literacyReq: 35, basePercentage: 75 }, { key: 'precision_casting_director', title: 'Precision Casting Director', level: 2, literacyReq: 65, basePercentage: 25 }] },
    // Tier 3 Jobs
    governmentMonument: { tier: 3, basePercentage: 1, jobs: [{ key: 'state_architect', title: 'State Architect', level: 1, literacyReq: 60, basePercentage: 60 }, { key: 'national_governor', title: 'National Governor', level: 2, literacyReq: 85, basePercentage: 40 }] },
    religiousMonument: { tier: 3, basePercentage: 1, jobs: [{ key: 'temple_keeper', title: 'Temple Keeper', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'spiritual_leader', title: 'Spiritual Leader', level: 2, literacyReq: 80, basePercentage: 30 }] },
    great_library: { tier: 3, basePercentage: 2, jobs: [{ key: 'librarian', title: 'Senior Librarian', level: 1, literacyReq: 60, basePercentage: 65 }, { key: 'chief_archivist', title: 'Chief Archivist', level: 2, literacyReq: 90, basePercentage: 35 }] },
    grandResearchAcademy: { tier: 3, basePercentage: 2, jobs: [{ key: 'senior_researcher', title: 'Senior Researcher', level: 1, literacyReq: 70, basePercentage: 60 }, { key: 'academy_director', title: 'Academy Director', level: 2, literacyReq: 95, basePercentage: 40 }] },
    environmentalResearchComplex: { tier: 3, basePercentage: 2, jobs: [{ key: 'eco_scientist', title: 'Eco Scientist', level: 1, literacyReq: 65, basePercentage: 70 }, { key: 'environmental_director_wonder', title: 'Environmental Director', level: 2, literacyReq: 90, basePercentage: 30 }] },
    universalEducation: { tier: 3, basePercentage: 2, jobs: [{ key: 'education_coordinator', title: 'Education Coordinator', level: 1, literacyReq: 60, basePercentage: 70 }, { key: 'minister_of_education', title: 'Minister of Education', level: 2, literacyReq: 90, basePercentage: 30 }] },
    universalHealthcare: { tier: 3, basePercentage: 2, jobs: [{ key: 'healthcare_administrator', title: 'Healthcare Administrator', level: 1, literacyReq: 60, basePercentage: 70 }, { key: 'minister_of_health', title: 'Minister of Health', level: 2, literacyReq: 90, basePercentage: 30 }] },
    enhancedSilos: { tier: 3, basePercentage: 1, jobs: [{ key: 'missile_commander', title: 'Missile Commander', level: 1, literacyReq: 60, basePercentage: 70 }, { key: 'strategic_missile_director', title: 'Strategic Missile Director', level: 2, literacyReq: 90, basePercentage: 30 }] },
    enhancedSpyOps: { tier: 3, basePercentage: 2, jobs: [{ key: 'intelligence_officer', title: 'Intelligence Officer', level: 1, literacyReq: 65, basePercentage: 70 }, { key: 'spymaster', title: 'Spymaster', level: 2, literacyReq: 95, basePercentage: 30 }] },
    militaryRecovery: { tier: 3, basePercentage: 1, jobs: [{ key: 'salvage_specialist', title: 'Salvage Specialist', level: 1, literacyReq: 55, basePercentage: 70 }, { key: 'recovery_command', title: 'Recovery Command', level: 2, literacyReq: 85, basePercentage: 30 }] },
    enhancedSalvage: { tier: 3, basePercentage: 1, jobs: [{ key: 'recovery_engineer', title: 'Recovery Engineer', level: 1, literacyReq: 55, basePercentage: 70 }, { key: 'resource_recovery_director', title: 'Resource Recovery Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    nuclearWarheadFacility: { tier: 3, basePercentage: 1, jobs: [{ key: 'nuclear_technician', title: 'Nuclear Technician', level: 1, literacyReq: 70, basePercentage: 70 }, { key: 'nuclear_program_director', title: 'Nuclear Program Director', level: 2, literacyReq: 95, basePercentage: 30 }] },
    enhancedNuclearWarheads: { tier: 3, basePercentage: 1, jobs: [{ key: 'warhead_engineer', title: 'Warhead Engineer', level: 1, literacyReq: 75, basePercentage: 70 }, { key: 'arsenal_director', title: 'Arsenal Director', level: 2, literacyReq: 98, basePercentage: 30 }] },
    basketballStadium: { tier: 3, basePercentage: 1, jobs: [{ key: 'basketball_coach', title: 'Head Coach', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'basketball_gm', title: 'General Manager', level: 2, literacyReq: 60, basePercentage: 30 }] },
    hockeyStadium: { tier: 3, basePercentage: 1, jobs: [{ key: 'hockey_coach', title: 'Head Coach', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'hockey_gm', title: 'General Manager', level: 2, literacyReq: 60, basePercentage: 30 }] },
    soccerStadium: { tier: 3, basePercentage: 1, jobs: [{ key: 'soccer_coach', title: 'Head Coach', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'soccer_gm', title: 'General Manager', level: 2, literacyReq: 60, basePercentage: 30 }] },
    allianceHeadquarters: { tier: 3, basePercentage: 1, jobs: [{ key: 'alliance_liaison', title: 'Alliance Liaison', level: 1, literacyReq: 55, basePercentage: 70 }, { key: 'alliance_director', title: 'Alliance Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    supremeMining: { tier: 3, basePercentage: 2, jobs: [{ key: 'mine_engineer', title: 'Mine Engineer', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'mining_director', title: 'Mining Director', level: 2, literacyReq: 80, basePercentage: 30 }] },
    cleanMining: { tier: 3, basePercentage: 2, jobs: [{ key: 'env_engineer', title: 'Environmental Engineer', level: 1, literacyReq: 55, basePercentage: 70 }, { key: 'sustainability_director', title: 'Sustainability Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    supremeAssembly: { tier: 3, basePercentage: 2, jobs: [{ key: 'assembly_lead', title: 'Assembly Lead', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'manufacturing_director', title: 'Manufacturing Director', level: 2, literacyReq: 80, basePercentage: 30 }] },
    cleanAssembly: { tier: 3, basePercentage: 2, jobs: [{ key: 'green_manufacturing_lead', title: 'Green Manufacturing Lead', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'clean_production_director', title: 'Clean Production Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    supremeRecycling: { tier: 3, basePercentage: 2, jobs: [{ key: 'recycling_specialist', title: 'Recycling Specialist', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'env_director_wonder', title: 'Environmental Director', level: 2, literacyReq: 80, basePercentage: 30 }] },
    supremeMilitary: { tier: 3, basePercentage: 1, jobs: [{ key: 'strategic_officer', title: 'Strategic Officer', level: 1, literacyReq: 60, basePercentage: 70 }, { key: 'supreme_commander', title: 'Supreme Commander', level: 2, literacyReq: 95, basePercentage: 30 }] },
    internet: { tier: 3, basePercentage: 2, jobs: [{ key: 'network_engineer', title: 'Network Engineer', level: 1, literacyReq: 55, basePercentage: 70 }, { key: 'it_director', title: 'IT Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    abundanceTemple: { tier: 3, basePercentage: 1, jobs: [{ key: 'temple_farmer', title: 'Temple Farmer', level: 1, literacyReq: 40, basePercentage: 70 }, { key: 'high_provisioner', title: 'High Provisioner', level: 2, literacyReq: 75, basePercentage: 30 }] },
    aqueductOfLife: { tier: 3, basePercentage: 1, jobs: [{ key: 'water_keeper', title: 'Water Keeper', level: 1, literacyReq: 40, basePercentage: 70 }, { key: 'high_aqueduct_master', title: 'High Aqueduct Master', level: 2, literacyReq: 80, basePercentage: 30 }] },
    nationalParksSystem: { tier: 3, basePercentage: 2, jobs: [{ key: 'parks_ranger', title: 'Parks Ranger', level: 1, literacyReq: 40, basePercentage: 70 }, { key: 'parks_director', title: 'Parks Director', level: 2, literacyReq: 70, basePercentage: 30 }] },
    ancientForestPreserve: { tier: 3, basePercentage: 2, jobs: [{ key: 'forest_keeper', title: 'Forest Keeper', level: 1, literacyReq: 40, basePercentage: 70 }, { key: 'preserve_director', title: 'Preserve Director', level: 2, literacyReq: 75, basePercentage: 30 }] },
    carbonSequestrationFacility: { tier: 3, basePercentage: 2, jobs: [{ key: 'sequestration_technician', title: 'Sequestration Technician', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'carbon_director', title: 'Carbon Director', level: 2, literacyReq: 80, basePercentage: 30 }] },
    atmosphericFiltrationDome: { tier: 3, basePercentage: 2, jobs: [{ key: 'filtration_operator', title: 'Filtration Operator', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'dome_manager', title: 'Dome Manager', level: 2, literacyReq: 80, basePercentage: 30 }] },
    greenTechnologyInstitute: { tier: 3, basePercentage: 2, jobs: [{ key: 'green_tech_researcher', title: 'Green Tech Researcher', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'institute_director', title: 'Institute Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    globalClimateAccord: { tier: 3, basePercentage: 1, jobs: [{ key: 'climate_analyst', title: 'Climate Analyst', level: 1, literacyReq: 50, basePercentage: 70 }, { key: 'accord_director', title: 'Accord Director', level: 2, literacyReq: 85, basePercentage: 30 }] },
    zeroEmissionZone: { tier: 3, basePercentage: 1, jobs: [{ key: 'zone_inspector', title: 'Zone Inspector', level: 1, literacyReq: 45, basePercentage: 70 }, { key: 'zone_manager', title: 'Zone Manager', level: 2, literacyReq: 80, basePercentage: 30 }] },
    footballStadium: { tier: 3, basePercentage: 1, jobs: [{ key: 'football_coach', title: 'Head Coach', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'football_gm', title: 'General Manager', level: 2, literacyReq: 60, basePercentage: 30 }] },
    wrestlingArena: { tier: 3, basePercentage: 1, jobs: [{ key: 'wrestling_promoter', title: 'Wrestling Promoter', level: 1, literacyReq: 30, basePercentage: 70 }, { key: 'wrestling_gm', title: 'General Manager', level: 2, literacyReq: 60, basePercentage: 30 }] },
    planetaryCoreTap: { tier: 3, basePercentage: 1, jobs: [{ key: 'core_tap_engineer', title: 'Core Tap Engineer', level: 1, literacyReq: 70, basePercentage: 65 }, { key: 'planetary_extraction_director', title: 'Planetary Extraction Director', level: 2, literacyReq: 95, basePercentage: 35 }] },
    cleanExtraction: { tier: 3, basePercentage: 1, jobs: [{ key: 'clean_extraction_technician', title: 'Clean Extraction Technician', level: 1, literacyReq: 60, basePercentage: 70 }, { key: 'zero_emission_director', title: 'Zero Emission Director', level: 2, literacyReq: 90, basePercentage: 30 }] },
    automatedFoundryNetwork: { tier: 3, basePercentage: 2, jobs: [{ key: 'foundry_automation_engineer', title: 'Foundry Automation Engineer', level: 1, literacyReq: 65, basePercentage: 65 }, { key: 'automated_foundry_director', title: 'Automated Foundry Director', level: 2, literacyReq: 95, basePercentage: 35 }] },
    quantumAssemblyMatrix: { tier: 3, basePercentage: 1, jobs: [{ key: 'quantum_assembly_specialist', title: 'Quantum Assembly Specialist', level: 1, literacyReq: 80, basePercentage: 60 }, { key: 'quantum_manufacturing_director', title: 'Quantum Manufacturing Director', level: 2, literacyReq: 98, basePercentage: 40 }] }
};

const TIER_RANGES = {
    1: { min: 25000, max: 50000, levelBonus: 5000 },
    2: { min: 75000, max: 100000, levelBonus: 10000 },
    3: { min: 125000, max: 200000, levelBonus: 15000 }
};

const MODIFIER_REGISTRY = { STAT: [], DIRECT: [], RATE: [], STOCK_EVENT: [], NONE: [] };

function classifyModifier(key, source, reason) {
    const channels = ["STAT", "DIRECT", "RATE", "STOCK_EVENT", "NONE"];
    for (const ch of channels) {
        if (MODIFIER_REGISTRY[ch].some(e => e.key === key && e.source === source)) {
            return;
        }
    }
    if (!channels.includes(reason)) reason = "NONE";
    MODIFIER_REGISTRY[reason].push({ key, source, reason });
}

function registerModifiers() {
    MODIFIER_REGISTRY.STAT = [];
    MODIFIER_REGISTRY.DIRECT = [];
    MODIFIER_REGISTRY.RATE = [];
    MODIFIER_REGISTRY.STOCK_EVENT = [];
    MODIFIER_REGISTRY.NONE = [];

    classifyModifier("happinessModifier", "edict", "STAT");
    classifyModifier("diseaseModifier", "edict", "STAT");
    classifyModifier("crimeModifier", "edict", "STAT");
    classifyModifier("pollutionModifier", "edict", "STAT");
    classifyModifier("literacyBonus", "improvement", "STAT");
    classifyModifier("diseaseReduction", "improvement", "STAT");
    classifyModifier("crimeReduction", "improvement", "STAT");
    classifyModifier("happinessBonus", "improvement", "STAT");
    classifyModifier("environmentBonus", "improvement", "STAT");
    classifyModifier("pollutionReduction", "improvement", "STAT");
    classifyModifier("literacyBonus", "project", "STAT");
    classifyModifier("diseaseReduction", "project", "STAT");
    classifyModifier("crimeReduction", "project", "STAT");
    classifyModifier("happinessBonus", "project", "STAT");
    classifyModifier("literacyBonus", "wonder", "STAT");
    classifyModifier("diseaseReduction", "wonder", "STAT");
    classifyModifier("crimeReduction", "wonder", "STAT");
    classifyModifier("happinessBonus", "wonder", "STAT");
    classifyModifier("pollutionReduction", "wonder", "STAT");
    classifyModifier("populationEfficiency", "nationStats", "NONE", "Happiness-only, double-counts");
    classifyModifier("birthRateModifier", "edict", "DIRECT");
    classifyModifier("immigrationModifier", "edict", "DIRECT");
    classifyModifier("literacyBoostToddler", "edict", "RATE");
    classifyModifier("literacyBoostChild", "edict", "RATE");
    classifyModifier("growth", "research", "DIRECT");
    classifyModifier("population", "motion", "DIRECT");
    classifyModifier("birthRateModifier", "zone", "DIRECT");
    classifyModifier("automobiles", "bonusEffect", "DIRECT");
    classifyModifier("basicNeeds", "bonusEffect", "DIRECT");
    classifyModifier("populationReduction", "temporaryEffect", "STOCK_EVENT");
    classifyModifier("warCasualties", "war", "STOCK_EVENT");
    classifyModifier("sovereignWheelKill", "casino", "STOCK_EVENT");
    classifyModifier("militaryEffectivenessModifier", "edict", "NONE", "Affects military strength, not population");
    classifyModifier("taxRateModifier", "edict", "NONE", "Affects tax, not population");
    classifyModifier("improvementUpkeepModifier", "edict", "NONE", "Affects upkeep, not population");
}

registerModifiers();

function ageFactor(ageRealDays) {
    if (ageRealDays <= POP.AGE_FULL_DAYS) {
        return POP.AGE_FACTOR_AT_FOUNDING + POP.AGE_CUT_PER_DAY * ageRealDays;
    }
    const gain = POP.AGE_GAIN_PER_DAY;
    const cap = POP.AGE_GAIN_CAP;
    let result = 1.0 + gain * (ageRealDays - POP.AGE_FULL_DAYS);
    if (cap !== null && cap !== undefined) {
        result = Math.min(result, cap);
    }
    return result;
}

function gracedFactor(raw, ageRealDays) {
    if (ageRealDays < POP.GRACE_DAYS) return 1.0;
    if (ageRealDays >= POP.GRACE_DAYS + POP.PHASE_IN_DAYS) return raw;
    const phase = (ageRealDays - POP.GRACE_DAYS) / POP.PHASE_IN_DAYS;
    return 1.0 + (raw - 1.0) * phase;
}

function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}

function safePow(base, exp) {
    if (!Number.isFinite(base) || base < 0) return 0;
    return Math.pow(base, exp);
}

function calculatePopulation(nation, ctx) {
    const currentTurn = ctx.currentTurn;
    const prevPop = nation.population > 0 ? nation.population : POP.INITIAL_POPULATION;
    const foundedTurn = nation.foundedTurn ?? nation.foundedDay ?? 0;
    const ageRealDays = Math.max(0, (currentTurn - foundedTurn) / 24);

    const effectiveTech = (nation.tech || 0) + (nation.sharedTechnology || 0);

    const scale = clamp(1 + POP.SCALE_PER_DECADE * Math.log10(prevPop / 100000), 1, POP.SCALE_CAP);

    let C;
    if (!nation._popC) {
        const initLand = POP.INITIAL_LAND;
        const initInfra = POP.INITIAL_INFRA;
        const initScale = clamp(1 + POP.SCALE_PER_DECADE * Math.log10(POP.INITIAL_POPULATION / 100000), 1, POP.SCALE_CAP);
        const initFullBuild = initLand ** POP.LAND_EXP * initInfra ** POP.INFRA_EXP * (1 + 0 / POP.TECH_DIVISOR) * initScale;
        C = (POP.INITIAL_POPULATION / POP.AGE_FACTOR_AT_FOUNDING) / initFullBuild;
        nation._popC = C;
    } else {
        C = nation._popC;
    }

    const fullBuild = C * safePow(nation.land, POP.LAND_EXP) * safePow(nation.infra, POP.INFRA_EXP) * (1 + effectiveTech / POP.TECH_DIVISOR) * scale;

    const ageMult = ageFactor(ageRealDays);

    const ns = nation.nationStats || {};
    const happiness = clamp(ns.happiness || 0, 0, 100);
    const disease = clamp(ns.disease || 0, -100, 100);
    const crime = clamp(ns.crime || 0, -100, 100);
    const literacy = clamp(ns.literacy || 0, 0, 100);
    const environment = clamp(ns.environment || 50, 0, 100);

    let foodRatio = nation.foodRatio !== undefined ? clamp(nation.foodRatio, 0, 1) : 0;
    let waterRatio = nation.waterRatio !== undefined ? clamp(nation.waterRatio, 0, 1) : 0;
    if (nation.wonderEffects?.foodIndependence) foodRatio = 1;
    if (nation.wonderEffects?.waterIndependence) waterRatio = 1;
    const fFW = clamp(POP.FOODWATER_BASE + POP.FOODWATER_WEIGHT * foodRatio + POP.FOODWATER_WEIGHT * waterRatio, POP.FOODWATER_BASE, 1.0);

    const weightedUnits = Object.entries(POP.MILITARY_WEIGHTS).reduce((sum, [type, weight]) => {
        return sum + ((nation.militaryUnits?.[type] || 0) * weight);
    }, 0);
    const r = weightedUnits / Math.max(prevPop, 1);
    let fM;
    if (r < POP.MILITARY_LOW) {
        fM = 0.80 + 2.0 * r;
    } else if (r <= POP.MILITARY_HIGH) {
        fM = 1.0;
    } else {
        fM = Math.max(0.60, 1 - 0.8 * (r - POP.MILITARY_HIGH));
    }
    fM = clamp(fM, 0.60, 1.0);

    const fH = clamp(POP.HAPPINESS_FACTOR.base + POP.HAPPINESS_FACTOR.slope * happiness, ...POP.HAPPINESS_FACTOR.clamp);
    const fD = clamp(POP.DISEASE_FACTOR.base + POP.DISEASE_FACTOR.slope * disease, ...POP.DISEASE_FACTOR.clamp);
    const fC = clamp(POP.CRIME_FACTOR.base + POP.CRIME_FACTOR.slope * crime, ...POP.CRIME_FACTOR.clamp);
    const fL = clamp(POP.LITERACY_FACTOR.base + POP.LITERACY_FACTOR.slope * literacy, ...POP.LITERACY_FACTOR.clamp);

    const phase = clamp((ageRealDays - POP.GRACE_DAYS) / POP.PHASE_IN_DAYS, 0, 1);
    const graced = (f) => gracedFactor(f, ageRealDays);

    const gH = graced(fH);
    const gD = graced(fD);
    const gC = graced(fC);
    const gL = graced(fL);
    const gFW = graced(fFW);
    const gM = graced(fM);

    let directProduct = 1.0;
    const directSources = [];

    const gov = nation.governmentType || {};
    const rel = nation.religionType || {};
    const relicGovMult = nation.relicBoosts?.govEffectMult || 1;
    const relicRelMult = nation.relicBoosts?.religionEffectMult || 1;

    const govPopGrowth = (gov.bonuses?.populationGrowth || 0) * relicGovMult;
    const govPopPenalty = (gov.penalties?.populationGrowth || 1) * relicGovMult;
    if (govPopGrowth) { directProduct *= (1 + govPopGrowth); directSources.push({ source: "government", value: govPopGrowth }); }
    if (govPopPenalty !== 1) { directProduct *= govPopPenalty; directSources.push({ source: "government_penalty", value: govPopPenalty - 1 }); }

    const relPopGrowth = (rel.bonuses?.populationGrowth || 0) * relicRelMult;
    const relPopPenalty = (rel.penalties?.populationGrowth || 1) * relicRelMult;
    if (relPopGrowth) { directProduct *= (1 + relPopGrowth); directSources.push({ source: "religion", value: relPopGrowth }); }
    if (relPopPenalty !== 1) { directProduct *= relPopPenalty; directSources.push({ source: "religion_penalty", value: relPopPenalty - 1 }); }

    const edictBirth = nation.edictEffects?.birthRateModifier || 0;
    const edictImmigration = nation.edictEffects?.immigrationModifier || 0;
    if (edictBirth) { directProduct *= (1 + edictBirth); directSources.push({ source: "edict_birth", value: edictBirth }); }
    if (edictImmigration) { directProduct *= (1 + edictImmigration); directSources.push({ source: "edict_immigration", value: edictImmigration }); }

    const researchGrowth = nation.researchModifiers?.growth || 0;
    if (researchGrowth) { directProduct *= (1 + researchGrowth / 100); directSources.push({ source: "research", value: researchGrowth / 100 }); }

    const motionPop = nation.motionModifiers?.population || 1;
    if (motionPop !== 1) { directProduct *= motionPop; directSources.push({ source: "motion", value: motionPop - 1 }); }

    const zoneBirth = nation.birthRateModifier || 0;
    if (zoneBirth) { directProduct *= (1 + zoneBirth); directSources.push({ source: "zone_residential", value: zoneBirth }); }

    if (nation.bonusEffects?.automobiles) { directProduct *= 1.10; directSources.push({ source: "automobiles", value: 0.10 }); }
    if (nation.bonusEffects?.basicNeeds) { directProduct *= 1.15; directSources.push({ source: "basicNeeds", value: 0.15 }); }

    directProduct = clamp(directProduct, ...POP.DIRECT_CLAMP);
    const gDirect = graced(directProduct);

    const eventLossOffset = nation.demographics?.eventLossOffset || 0;

    let actualPop = fullBuild * ageMult * gH * gD * gC * gL * gFW * gM * gDirect - eventLossOffset;
    actualPop = Math.floor(clamp(actualPop, POP.POP_FLOOR, POP.POP_CEILING));

    if (!Number.isFinite(actualPop)) {
        actualPop = nation.population || POP.INITIAL_POPULATION;
    }

    nation.population = actualPop;

    nation.populationGrowth = {
        fullBuild: Math.round(fullBuild),
        ageRealDays: Math.round(ageRealDays * 10) / 10,
        ageFactor: Math.round(ageMult * 10000) / 10000,
        phase: Math.round(phase * 100) / 100,
        graceDaysLeft: Math.max(0, POP.GRACE_DAYS - Math.floor(ageRealDays)),
        factors: {
            build: Math.round(fullBuild / ageMult / gH / gD / gC / gL / gFW / gM / gDirect * 100) / 100,
            age: Math.round(ageMult * 10000) / 10000,
            happiness: Math.round(gH * 10000) / 10000,
            disease: Math.round(gD * 10000) / 10000,
            crime: Math.round(gC * 10000) / 10000,
            literacy: Math.round(gL * 10000) / 10000,
            foodWater: Math.round(gFW * 10000) / 10000,
            military: Math.round(gM * 10000) / 10000,
            direct: Math.round(gDirect * 10000) / 10000
        },
        military: { weightedUnits, ratio: Math.round(r * 10000) / 10000, band: r < POP.MILITARY_LOW ? "tooWeak" : r <= POP.MILITARY_HIGH ? "optimal" : "tooStrong" },
        foodRatio: Math.round(foodRatio * 100) / 100,
        waterRatio: Math.round(waterRatio * 100) / 100,
        directSources,
        forecastPerDay: 0
    };

    return nation.populationGrowth;
}

function seedDemographics(population, proportions = null) {
    const props = proportions || STEADY_PROPORTIONS;
    const ageCounts = {};
    for (const band of AGE_BANDS) {
        ageCounts[band] = Math.round(population * props[band]);
    }
    const diff = population - Object.values(ageCounts).reduce((a, b) => a + b, 0);
    if (diff !== 0) ageCounts.elderly += diff;

    const educationCounts = {};
    for (const band of AGE_BANDS) {
        educationCounts[band] = { none: ageCounts[band], primary: 0, secondary: 0, higher: 0 };
    }

    return {
        version: 1,
        lastTurn: 0,
        ageCounts,
        educationCounts,
        eventLossOffset: 0,
        lastStep: { birthsPerDay: 0, deathsPerDay: 0, migrationPerDay: 0 }
    };
}

const STEADY_PROPORTIONS = (() => {
    const widths = AGE_BAND_WIDTHS;
    const total = Object.values(widths).reduce((a, b) => a + b, 0);
    const out = {};
    for (const [band, w] of Object.entries(widths)) out[band] = w / total;
    return out;
})();

function stepDemographics(nation, ctx) {
    const currentTurn = ctx.currentTurn;
    const population = ctx.population;
    const demo = nation.demographics;
    if (!demo) return;

    const lastTurn = demo.lastTurn || 0;
    let deltaTurns = currentTurn - lastTurn;
    if (deltaTurns <= 0) return;

    const maxChunk = 24;
    while (deltaTurns > 0) {
        const chunk = Math.min(deltaTurns, maxChunk);
        stepDemographicsChunk(nation, chunk, population);
        deltaTurns -= chunk;
    }
    demo.lastTurn = currentTurn;
}

function stepDemographicsChunk(nation, deltaTurns, targetPop) {
    const demo = nation.demographics;
    const ns = nation.nationStats || {};
    const happiness = clamp(ns.happiness || 50, 0, 100);
    const disease = clamp(ns.disease || 0, -100, 100);
    const environment = clamp(ns.environment || 50, 0, 100);
    const effectiveTech = (nation.tech || 0) + (nation.sharedTechnology || 0);

    const dayFraction = deltaTurns / 24;

    const agingOut = {};
    for (let i = 0; i < AGE_BANDS.length - 1; i++) {
        const band = AGE_BANDS[i];
        const width = AGE_BAND_WIDTHS[band];
        const flow = Math.min(demo.ageCounts[band], demo.ageCounts[band] * deltaTurns / (width * 24));
        agingOut[band] = flow;
        demo.ageCounts[band] -= flow;
        demo.ageCounts[AGE_BANDS[i + 1]] = (demo.ageCounts[AGE_BANDS[i + 1]] || 0) + flow;
        for (const edu of EDUCATION_LEVELS) {
            const eduFlow = Math.min(demo.educationCounts[band][edu], demo.educationCounts[band][edu] * deltaTurns / (width * 24));
            demo.educationCounts[band][edu] -= eduFlow;
            demo.educationCounts[AGE_BANDS[i + 1]][edu] = (demo.educationCounts[AGE_BANDS[i + 1]][edu] || 0) + eduFlow;
        }
    }

    const reproductive = REPRODUCTIVE_BANDS.reduce((sum, b) => sum + (demo.ageCounts[b] || 0), 0);
    const birthHappiness = POP.BIRTH_HAPPINESS_BASE + POP.BIRTH_HAPPINESS_SCALE * happiness;
    const birthDisease = Math.max(0.1, 1 - Math.max(disease, 0) * POP.BIRTH_DISEASE_SCALE);
    const birthEnv = POP.BIRTH_ENV_BASE + POP.BIRTH_ENV_SCALE * environment;
    const birthTech = 1 + Math.min(effectiveTech * POP.BIRTH_TECH_SCALE, 0.5);
    const edictBirth = nation.edictEffects?.birthRateModifier || 0;
    const zoneBirth = nation.birthRateModifier || 0;
    const birthFactors = birthHappiness * birthDisease * birthEnv * birthTech * (1 + edictBirth + zoneBirth);
    const births = reproductive * (POP.BIRTH_BASE / 8760) * deltaTurns * birthFactors;
    demo.ageCounts.newborn = (demo.ageCounts.newborn || 0) + births;
    demo.educationCounts.newborn.none = (demo.educationCounts.newborn.none || 0) + births;

    let totalDeaths = 0;
    for (const band of AGE_BANDS) {
        const count = demo.ageCounts[band] || 0;
        if (count <= 0) continue;
        const mult = POP.MORTALITY_MULT[band] || 1;
        const deathHappiness = 1 + Math.max(0, (50 - happiness) / 50) * POP.DEATH_HAPPINESS_SCALE;
        const deathDisease = 1 + Math.min(Math.max(disease, 0) / 100, 1) * POP.DEATH_DISEASE_SCALE;
        const deathLiteracyHealth = Math.max(1 - POP.DEATH_LITERACY_HEALTH_MAX_REDUCTION, 1 - (ns.literacy || 0) / 100 * 0.15 - (ns.health || 75) / 100 * 0.15);
        const deaths = count * (POP.DEATH_BASE / 8760) * deltaTurns * mult * deathHappiness * deathDisease * deathLiteracyHealth;
        const actualDeaths = Math.min(count, deaths);
        demo.ageCounts[band] -= actualDeaths;
        for (const edu of EDUCATION_LEVELS) {
            const eduCount = demo.educationCounts[band][edu] || 0;
            const eduDeaths = Math.min(eduCount, eduCount * actualDeaths / count);
            demo.educationCounts[band][edu] -= eduDeaths;
        }
        totalDeaths += actualDeaths;
    }

    const prevActualPop = targetPop - (births - totalDeaths);
    const migration = (targetPop - prevActualPop) - (births - totalDeaths);

    if (migration > 0) {
        const ya = demo.ageCounts.youngAdult || 0;
        const ad = demo.ageCounts.adult || 0;
        const totalYA = ya + ad;
        if (totalYA > 0) {
            const yaEdu = demo.educationCounts.youngAdult;
            const adEdu = demo.educationCounts.adult;
            const yaAdd = migration * 0.6;
            const adAdd = migration * 0.4;
            for (const edu of EDUCATION_LEVELS) {
                const yaPct = yaEdu[edu] / ya || 0;
                const adPct = adEdu[edu] / ad || 0;
                demo.educationCounts.youngAdult[edu] = (demo.educationCounts.youngAdult[edu] || 0) + yaAdd * yaPct;
                demo.educationCounts.adult[edu] = (demo.educationCounts.adult[edu] || 0) + adAdd * adPct;
            }
            demo.ageCounts.youngAdult += yaAdd;
            demo.ageCounts.adult += adAdd;
        }
    } else if (migration < 0) {
        let out = -migration;
        const sourceBands = ["youngAdult", "adult", "middleAged"];
        const total = sourceBands.reduce((s, b) => s + (demo.ageCounts[b] || 0), 0);
        if (total > 0) {
            for (const band of sourceBands) {
                const count = demo.ageCounts[band] || 0;
                if (count <= 0) continue;
                const share = count / total;
                const take = Math.min(count, out * share);
                demo.ageCounts[band] -= take;
                for (const edu of EDUCATION_LEVELS) {
                    const eduCount = demo.educationCounts[band][edu] || 0;
                    const eduTake = Math.min(eduCount, eduCount * take / count);
                    demo.educationCounts[band][edu] -= eduTake;
                }
                out -= take;
            }
        }
    }

    const sum = Object.values(demo.ageCounts).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - targetPop) > 0.5) {
        const largest = AGE_BANDS.reduce((a, b) => demo.ageCounts[a] > demo.ageCounts[b] ? a : b);
        demo.ageCounts[largest] += targetPop - sum;
    }

    demo.lastStep = {
        birthsPerDay: births / dayFraction,
        deathsPerDay: totalDeaths / dayFraction,
        migrationPerDay: migration / dayFraction
    };

    advanceEducation(nation, dayFraction);
}

function advanceEducation(nation, dayFraction) {
    const demo = nation.demographics;
    const ns = nation.nationStats || {};
    const literacy = clamp(ns.literacy || 0, 0, 100);

    const gatePrimary = literacy > 0 ? 1 : 0;
    const gateSecondary = clamp((literacy - 25) / 50, 0, 1);
    const gateHigher = clamp((literacy - 50) / 50, 0, 1);

    const edictToddler = nation.edictEffects?.literacyBoostToddler || 0;
    const edictChild = nation.edictEffects?.literacyBoostChild || 0;

    const transitions = [
        { from: "child", to: "primary", rate: POP.EDU_PRIMARY_RATE, gate: gatePrimary, edict: edictChild },
        { from: "teen", to: "secondary", rate: POP.EDU_SECONDARY_RATE, gate: gateSecondary, edict: 0 },
        { from: "youngAdult", to: "higher", rate: POP.EDU_HIGHER_RATE, gate: gateHigher, edict: 0 },
        { from: "adult", to: "higher", rate: POP.EDU_HIGHER_RATE, gate: gateHigher, edict: 0 },
        { from: "middleAged", to: "higher", rate: POP.EDU_HIGHER_RATE, gate: gateHigher, edict: 0 },
        { from: "older", to: "higher", rate: POP.EDU_HIGHER_RATE, gate: gateHigher, edict: 0 }
    ];

    for (const t of transitions) {
        const fromCounts = demo.educationCounts[t.from];
        if (!fromCounts) continue;
        const eligible = fromCounts[t.to] || 0;
        const source = fromCounts.none;
        if (source <= 0) continue;
        const move = Math.min(source, source * t.rate * dayFraction * t.gate * (1 + t.edict));
        fromCounts.none -= move;
        fromCounts[t.to] = (fromCounts[t.to] || 0) + move;
    }
}

function applyPopulationLoss(nation, amount, kind) {
    const demo = nation.demographics;
    if (!demo) return;

    const bands = AGE_BANDS.slice(0, -1);
    let remaining = amount;

    if (kind === "death") {
        const weights = POP.MORTALITY_MULT;
        const total = bands.reduce((s, b) => s + (demo.ageCounts[b] || 0) * (weights[b] || 1), 0);
        
        // First pass: proportional allocation
        const takes = {};
        for (const band of bands) {
            const count = demo.ageCounts[band] || 0;
            if (count <= 0) continue;
            const share = (count * (weights[band] || 1)) / total;
            takes[band] = Math.min(count, remaining * share);
        }
        
        // Second pass: distribute any remaining
        let allocated = Object.values(takes).reduce((a, b) => a + b, 0);
        if (allocated < remaining) {
            const remainingAmount = remaining - allocated;
            // Distribute remaining proportionally to bands that still have population
            const availableBands = bands.filter(b => (demo.ageCounts[b] || 0) > takes[b]);
            const availableTotal = availableBands.reduce((s, b) => s + (demo.ageCounts[b] || 0) * (weights[b] || 1), 0);
            if (availableTotal > 0) {
                for (const band of availableBands) {
                    const count = demo.ageCounts[band] || 0;
                    const share = (count * (weights[band] || 1)) / availableTotal;
                    const additional = Math.min(count - (takes[band] || 0), remainingAmount * share);
                    takes[band] = (takes[band] || 0) + additional;
                }
            }
        }
        
        // Apply takes
        for (const band of bands) {
            const take = takes[band] || 0;
            if (take <= 0) continue;
            demo.ageCounts[band] -= take;
            for (const edu of EDUCATION_LEVELS) {
                const eduCount = demo.educationCounts[band][edu] || 0;
                const eduTake = Math.min(eduCount, eduCount * take / (demo.ageCounts[band] + take));
                demo.educationCounts[band][edu] -= eduTake;
            }
            remaining -= take;
        }
    } else {
        const workingBands = ["youngAdult", "adult", "middleAged", "older", "teen"];
        const total = workingBands.reduce((s, b) => s + (demo.ageCounts[b] || 0), 0);
        for (const band of workingBands) {
            if (remaining <= 0) break;
            const count = demo.ageCounts[band] || 0;
            if (count <= 0) continue;
            const share = count / total;
            const take = Math.min(count, remaining * share);
            demo.ageCounts[band] -= take;
            for (const edu of EDUCATION_LEVELS) {
                const eduCount = demo.educationCounts[band][edu] || 0;
                const eduTake = Math.min(eduCount, eduCount * take / count);
                demo.educationCounts[band][edu] -= eduTake;
            }
            remaining -= take;
        }
    }

    demo.eventLossOffset = (demo.eventLossOffset || 0) + amount;
}

function workingBands(nation) {
    const bands = [...WORKING_BANDS_BASE];
    const re = nation.researchModifiers || {};
    if (re.seniorsWorkTax > 0 || re.seniorsWorkTaxHalf > 0) bands.push("senior");
    const motion = nation.motionModifiers || {};
    if (motion.childLaborEnabled || nation.childLaborEnabled) bands.push("child");
    return bands;
}

function calculateJobDemand(nation) {
    const demand = {};
    for (const [building, def] of Object.entries(JOB_DEFINITIONS)) {
        const count = nation.improvements?.[building] || nation.projects?.[building] || nation.wonders?.[building] || 0;
        if (count <= 0) continue;
        const cap = def.basePercentage * count;
        const effectiveCap = Math.max(cap * 0.2, cap * 0.75);
        for (const job of def.jobs) {
            const key = `${building}_${job.key}`;
            demand[key] = {
                tier: def.tier,
                level: job.level,
                buildingType: building,
                title: job.title,
                literacyReq: job.literacyReq,
                demandPct: effectiveCap / 100,
                demandCount: 0
            };
        }
    }
    return demand;
}

function calculateIncomeModifier(nation) {
    let mod = 1.0;
    if (nation.nationStats?.happiness > 70) mod += (nation.nationStats.happiness - 70) * 0.005;
    if (nation.nationStats?.literacy > 50) mod += (nation.nationStats.literacy - 50) * 0.002;
    if (nation.bonusEffects?.automobiles) mod *= 1.10;
    if (nation.bonusEffects?.basicNeeds) mod *= 1.15;
    const gov = nation.governmentType || {};
    const rel = nation.religionType || {};
    if (gov.bonuses?.gdp) mod *= gov.bonuses.gdp;
    if (rel.bonuses?.gdp) mod *= rel.bonuses.gdp;
    return mod - 1;
}

function calculateUnemploymentRate(happiness, crime) {
    let rate = 0.05;
    if (happiness < 50) rate += (50 - happiness) * 0.002;
    if (crime > 20) rate += (crime - 20) * 0.001;
    return clamp(rate, 0.01, 0.50);
}

function calculateJobs(nation) {
    const demo = nation.demographics;
    if (!demo) return null;

    const wb = workingBands(nation);
    let workforce = 0;
    for (const band of wb) workforce += demo.ageCounts[band] || 0;

    const ns = nation.nationStats || {};
    const unemploymentRate = calculateUnemploymentRate(ns.happiness || 50, ns.crime || 0);
    const employed = workforce * (1 - unemploymentRate);
    const unemployed = workforce * unemploymentRate;

    const studentShare = 0.15;
    const students = Math.round(workforce * studentShare);
    const dependents = nation.population - workforce;
    const retired = (demo.ageCounts.senior || 0) + (demo.ageCounts.elderly || 0);

    const demand = calculateJobDemand(nation);
    const incomeModifier = calculateIncomeModifier(nation);
    const laborLawsMod = nation.edictEffects?.laborLawsModifier || 0;

    const pools = { none: 0, primary: 0, secondary: 0, higher: 0 };
    for (const band of wb) {
        const edu = demo.educationCounts[band];
        if (edu) {
            pools.none += edu.none || 0;
            pools.primary += edu.primary || 0;
            pools.secondary += edu.secondary || 0;
            pools.higher += edu.higher || 0;
        }
    }

    const sortedDemand = Object.entries(demand).sort((a, b) => {
        if (b[1].tier !== a[1].tier) return b[1].tier - a[1].tier;
        if (b[1].level !== a[1].level) return b[1].level - a[1].level;
        return b[1].demandPct - a[1].demandPct;
    });

    const buckets = {};
    let totalAssigned = 0;

    for (const [key, def] of sortedDemand) {
        if (totalAssigned >= employed) break;
        const demandCount = Math.floor(workforce * def.demandPct);
        if (demandCount <= 0) continue;

        let pool = null;
        if (def.literacyReq === 0) pool = "none";
        else if (def.literacyReq <= 25) pool = "primary";
        else if (def.literacyReq <= 50) pool = "secondary";
        else pool = "higher";

        const poolOrder = ["higher", "secondary", "primary", "none"];
        let assigned = 0;
        for (const p of poolOrder) {
            if (assigned >= demandCount) break;
            if (p === pool || (p === "higher" && pool !== "none") || (p === "secondary" && pool === "primary")) {
                const available = pools[p] || 0;
                const take = Math.min(available, demandCount - assigned);
                if (take > 0) {
                    pools[p] -= take;
                    assigned += take;
                }
            }
        }

        if (assigned > 0) {
            const tierRange = TIER_RANGES[def.tier];
            const avgIncome = (tierRange.min + tierRange.max) / 2 + tierRange.levelBonus * (def.level - 1);
            const finalIncome = avgIncome * (1 + incomeModifier) * (1 + laborLawsMod);
            let taxMultiplier = 1.0;
            if (wb.includes("senior") && def.buildingType !== "child") taxMultiplier = 0.5;
            if (wb.includes("child")) taxMultiplier = 1.0;

            buckets[key] = {
                tier: def.tier,
                level: def.level,
                buildingType: def.buildingType,
                title: def.title,
                count: Math.round(assigned),
                pctOfWorkforce: Math.round((assigned / workforce) * 10000) / 100,
                avgIncome: Math.round(finalIncome),
                totalIncome: Math.round(assigned * finalIncome),
                taxMultiplier
            };
            totalAssigned += assigned;
        }
    }

    const taxableWages = Object.values(buckets).reduce((sum, b) => sum + b.totalIncome * b.taxMultiplier, 0);
    const totalWages = Object.values(buckets).reduce((sum, b) => sum + b.totalIncome, 0);

    nation.jobs = {
        workforce: Math.round(workforce),
        employed: Math.round(totalAssigned),
        unemployed: Math.round(unemployed),
        students,
        retired,
        dependents: Math.round(dependents),
        unemploymentRate: Math.round(unemploymentRate * 10000) / 100,
        totalWages: Math.round(totalWages),
        taxableWages: Math.round(taxableWages),
        buckets
    };

    return nation.jobs;
}

module.exports = {
    ageFactor,
    gracedFactor,
    calculatePopulation,
    seedDemographics,
    stepDemographics,
    applyPopulationLoss,
    workingBands,
    calculateJobs,
    MODIFIER_REGISTRY,
    JOB_DEFINITIONS,
    TIER_RANGES,
    AGE_BANDS,
    AGE_BAND_WIDTHS,
    REPRODUCTIVE_BANDS,
    WORKING_BANDS_BASE,
    POP
};