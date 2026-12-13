# Empire.2 - Systems Documentation

This document catalogs all system files in the Empire.2 codebase, organized by category with brief descriptions and file links.

---

## Table of Contents

1. [Building Systems](#1-building-systems) - Unified building management (improvements, projects, wonders)
2. [Casino Systems](#2-casino-systems) - Gambling and casino game mechanics
3. [Chat Systems](#3-chat-systems) - Messaging and forum systems
4. [Equipment Systems](#4-equipment-systems) - Equipment generation and loot
5. [Market Systems](#5-market-systems) - Market economy and elite tiers
6. [Nation Systems](#6-nation-systems) - Nation management, economy, government, events
7. [Other Systems](#7-other-systems) - Miscellaneous systems (tarot, time, data integration)
8. [Population Systems](#8-population-systems) - Citizen management and jobs
9. [Resource Systems](#9-resource-systems) - Resource production, trade, relics
10. [Sports Systems](#10-sports-systems) - Sports leagues, wrestling, team management
11. [Tutorial Systems](#11-tutorial-systems) - Tutorial tasks and content
12. [War Systems](#12-war-systems) - War mechanics, diplomacy, alliances
13. [World Systems](#13-world-systems) - World-level systems (lottery, forum, bank, disease)
14. [XP Systems](#14-xp-systems) - Experience and goals

---

## 1. Building Systems

### `systems/Building/buildings-system.js`
**Unified Buildings Orchestrator** - Central coordinator for all building types (Improvements, Projects, Wonders). Manages build restrictions, timers, and delegates to subsystems. Uses infrastructure-based slots (1 per 25 infra) for improvements, territory-based slots for projects (1 starting + 1 per 2 territories, 14-day cooldown), and time-based cooldown for wonders (28 days, day 1 free). Handles XP awards on build/demolish.

### `systems/Building/improvements-system.js`
**Improvement Definitions & Management** - Defines 50+ improvement types across categories: Military (barracks, factory, airforceBase, harbor), Diplomacy (embassy, foreignAffairsOffice), Administration (internalAffairsOffice), Infrastructure (hospital, policeStation, recyclingCenter, school, park, treePlantation, communityGarden, urbanArboretum, wetlandsPreserve, wasteTreatmentPlant, emissionsScrubberTower, bioremediationCenter), Economic (casino), Science (researchLab), Food/Water (farm, well), Production (steelMill, bronzeSmelter, leadRefinery, aluminumSmelter, copperRefinery, uraniumEnrichmentPlant, gasolineRefinery), Transition (steelFoundry, bronzeCasting, leadCasting, aluminumExtrusion, copperDrawing, uraniumFuelFabrication, gasolineBlending). Handles costs, effects, pollution, stacking bonuses, and wonder interactions.

### `systems/Building/projects-system.js`
**Project Definitions & Management** - Defines 50+ project types: Military (missileSilo, ironCurtain, nuclearShield, commandCenter, militaryAcademy, spyOperations, enhancedBarracks, enhancedFactories, enhancedAirforces, enhancedNavy, militarySalvage), Education (university, advancedUniversity), Healthcare (ambulanceHub), Administration (governmentStatue, religiousStatue, epaAgency), Security (swatPolice, enhancedPolice), Science (advancedResearch), Economic (sportsBetting, financialAssistanceOffice, officeOfRelationships, broadcasting), Infrastructure (enhancedRecycling, salvageYard, urbanForestryProgram, greenSpaceInitiative, carbonCaptureProgram, zeroWasteInitiative, cleanAirRegulations, publicTransitExpansion), Food/Water (advancedAgriculture, farmSynergy, advancedWellDrilling, wellSynergy, foodProduction, waterProduction), Production Enhancement (advancedExtraction, extractionSynergy, precisionCasting). Handles tech requirements, resource costs, prerequisites, and effect application.

### `systems/Building/wonders-system.js`
**Wonder Definitions & Management** - Defines 40+ wonder types (highest tier): Administration (governmentMonument, religiousMonument, universalEducation, universalHealthcare, epaAgency, internet), Science (great_library, grandResearchAcademy, environmentalResearchComplex, greenTechnologyInstitute), Military (enhancedSilos, enhancedSpyOps, militaryRecovery, nuclearWarheadFacility, enhancedNuclearWarheads, supremeMilitary), Sports (basketballStadium, hockeyStadium, soccerStadium, footballStadium, wrestlingArena), Diplomacy (allianceHeadquarters), Production (supremeMining, cleanMining, supremeAssembly, cleanAssembly, planetaryCoreTap, cleanExtraction, automatedFoundryNetwork, quantumAssemblyMatrix), Infrastructure (enhancedSalvage, supremeRecycling, nationalParksSystem, ancientForestPreserve, carbonSequestrationFacility, atmosphericFiltrationDome, globalClimateAccord, zeroEmissionZone), Food/Water (abundanceTemple, aqueductOfLife). Handles prerequisites, costs, and powerful unique effects.

### `systems/Nation/buildings-system.js` *(Legacy)*
**Territory-Based Buildings Orchestrator** - Older version using territory-count restrictions: improvements = 1 slot per territory, projects = 1 per 10 territories (14-day cooldown), wonders = 1 per 20 territories (28-day cooldown). Superseded by `systems/Building/buildings-system.js` which uses infrastructure-based improvement slots. Kept for reference/compatibility.

---

## 2. Casino Systems

### `systems/Casino/casino-system.js`
**Main Casino Coordinator** - Central casino manager that integrates Blackjack, Gambler Dice, Sovereign Wheel, Keno, and Scratch-Off systems. Handles casino creation, table management, and game routing.

### `systems/Casino/cards/blackjack-system.js`
**Blackjack Game Logic** - Implements blackjack tables, seats, dealing, hitting, standing, doubling down, splitting, insurance, and payout calculations. Uses crypto for shuffling.

### `systems/Casino/dice/gambler-dice-system.js`
**Dice Gambling Game** - Implements dice betting tables with various bet types (pass line, don't pass, come, don't come, place bets, field, proposition bets). Handles dice rolling, bet resolution, and payouts.

### `systems/Casino/sovereign-wheel-system.js`
**Wheel of Fortune** - Spinning wheel game with multiple prize tiers, betting options, and jackpot mechanics.

### `systems/Casino/keno-system.js`
**Keno Lottery** - Number-picking lottery game with configurable pick counts, payout tables, and drawing mechanics.

### `systems/Casino/scratch-off-system.js`
**Scratch Card Game** - Instant-win scratch cards with various themes, prize tiers, and reveal mechanics.

---

## 3. Chat Systems

### `systems/Chat/messaging-system.js`
**Direct Messaging** - Private player-to-player messaging with inbox, sent messages, read/unread status, and notifications.

### `systems/Chat/forum-system.js`
**Forum System** - Public forum with threads, posts, categories, moderation, and search. Integrates with ForumDatabase.

---

## 4. Equipment Systems

### `systems/Equipment/equipment-loot-system.js`
**Equipment Generation & Drops** - Generates equipment with rarity tiers (common → legendary), sets, affixes, and stats. Uses loot tables for chest drops, enemy drops, and world events. Attaches `EQUIPMENT_WORLD_BANK_PRICES` and `EquipmentLootSystemInstance` to globalThis.

---

## 5. Market Systems

### `systems/Market/market-system.js`
**Market Operations** - Player-driven market for buying/selling resources, equipment, and items. Handles listings, transactions, fees, and search.

### `systems/Market/elite-system.js`
**Elite Tier System** - Premium market features for elite members: reduced fees, exclusive listings, priority access, and enhanced limits.

---

## 6. Nation Systems

### `systems/Nation/buildings-system.js`
*See [Building Systems](#1-building-systems) - Legacy territory-based version*

### `systems/Nation/economy-system.js`
**Economic Calculations** - Computes nation income, expenses, taxes, trade revenue, aid, and net worth. Handles economic modifiers from government, policies, improvements, projects, and wonders.

### `systems/Nation/edict-system.js`
**Government Edicts** - Domestic policy system with 16 edict categories. Each edict provides bonuses/penalties to nation stats (production, military, happiness, environment, etc.). Requires Internal Affairs Office improvement.

### `systems/Nation/events-system.js`
**Random Nation Events** - Triggers random events from data files: economic, sports, disaster, miracle, population, nation, military situations. Events have choices with consequences affecting nation stats.

### `systems/Nation/government-system.js`
**Government Types** - Defines government types (Democracy, Monarchy, Dictatorship, etc.) with unique bonuses, policy slots, and approval mechanics. Handles government changes and cooldowns.

### `systems/Nation/improvements-system.js`
*See `systems/Building/improvements-system.js` - Duplicate/legacy*

### `systems/Nation/nation-stats-calculator.js`
**Derived Nation Statistics** - Recalculates all derived nation stats: military capacity, pollution, disease, crime, literacy, happiness, environment, resource production, food/water coverage, and combat effectiveness.

### `systems/Nation/projects-system.js`
*See `systems/Building/projects-system.js` - Duplicate/legacy*

### `systems/Nation/religion-system.js`
**Religion Mechanics** - Defines religion types with unique bonuses (happiness, population growth, military, economic). Handles religion selection, conversion, and approval.

### `systems/Nation/research-system.js`
**Technology Research** - Manages research tree from data files. Handles research points, tech levels, unlocks, and research project completion.

### `systems/Nation/wonders-system.js`
*See `systems/Building/wonders-system.js` - Duplicate/legacy*

---

## 7. Other Systems

### `systems/Other/tarot-system.js`
**Tarot Card Readings** - Generates tarot readings with major/minor arcana cards. Uses crypto for shuffling. Reads card definitions from data files. Provides daily readings and custom spreads.

### `systems/time-system.js`
**Time/Day Management** - Game time progression: day/night cycle, turn processing, date tracking, and time-based events.

### `systems/nation-system.js`
**Nation Utilities** - Helper functions for nation operations: creation, deletion, validation, and common queries.

### `systems/data-integration-system.js`
**Data Import/Export** - Handles importing/exporting game data, backups, and data migration between versions.

---

## 8. Population Systems

### `systems/Population/population-system.js`
**Population Management** - Handles population growth, migration, happiness, literacy, crime, disease, and death rates. Integrates with citizen job system.

### `systems/Population/citizen-job-system.js`
**Job Assignments** - Assigns citizens to jobs (farmer, miner, factory worker, soldier, etc.). Calculates job satisfaction, productivity, and wages.

### `systems/Population/citizen-ties-system.js`
**Citizen Relationships** - Manages social connections between citizens: family, friends, rivals. Affects happiness, productivity, and event outcomes.

### `systems/Population/citizen-dialog-system.js`
**Dialogue Generation** - Generates contextual dialogue for citizens based on their job, traits, relationships, and current events.

---

## 9. Resource Systems

### `systems/Resource/resource-system.js`
**Resource Production/Consumption** - Manages staged resource system (raw → refined → manufactured). Handles production from improvements, transition improvements, consumption by military/industry, and pollution from production.

### `systems/Resource/trade-aid-system.js`
**Resource Trade & Foreign Aid** - Player-to-player resource trading, foreign aid proposals, acceptance windows, and intelligence pact tech sharing.

### `systems/Resource/relics-system.js`
**Relic Artifacts** - Unique powerful items with special effects. Handles relic discovery, activation, effects, and ownership.

---

## 10. Sports Systems

### `systems/Sports/sports-system.js`
**Sports League Management** - Generic sports league framework: seasons, schedules, standings, playoffs, and championships.

### `systems/Sports/wrestling-system.js`
**Wrestling League** - Professional wrestling promotion management: shows, matches, storylines, championships, and ratings.

### `systems/Sports/wrestler-system.js`
**Wrestler Generation** - Creates wrestlers with names, signatures, finishers, stats (strength, charisma, technical, high-flying), and trait combinations. Reads from wrestling data files.

### `systems/Sports/team-player-system.js`
**Team Sports Players** - Generates players for team sports (basketball, hockey, soccer, football) with positions, stats, traits, and injury history. Reads from sports data files.

### `systems/Sports/draft-system.js`
**Draft Mechanics** - Player draft system for team sports: draft order, picks, contracts, and rookie scaling.

### `systems/Sports/ai-team-system.js`
**AI Team Management** - AI-controlled team operations: roster management, lineups, trades, free agency, and strategy.

---

## 11. Tutorial Systems

### `systems/Tutorial/tutorial-tasks.js`
**Tutorial Task Definitions** - Step-by-step tutorial tasks with objectives, rewards, and progression tracking.

### `systems/Tutorial/tutorial-content.js`
**Tutorial Content/Text** - Localized text, tooltips, and guidance for each tutorial step.

---

## 12. War Systems

### `systems/War/war-system.js`
**War Mechanics** - War declaration, combat resolution, battle calculations, casualties, territory capture, and peace treaties. Optionally loads war-terms-system.

### `systems/War/war-terms-system.js`
**War Terms/Conditions** - Defines surrender terms, reparations, territory concessions, and treaty conditions.

### `systems/War/diplomacy-system.js`
**War Diplomacy** - Diplomatic actions during war: ceasefire proposals, peace negotiations, third-party mediation.

### `systems/War/alliance-system.js`
**Alliance Warfare** - Alliance war coordination: joint declarations, shared intelligence, coordinated attacks, and mutual defense.

---

## 13. World Systems

### `systems/World/world-lottery-system.js`
**World Lottery** - Global lottery with ticket sales, drawings, jackpots, and prize distribution.

### `systems/World/world-forum-system.js`
**World Forum** - Global forum for all nations: proposals, voting, color motions, congress elections, and world affairs.

### `systems/World/world-bank-system.js`
**World Bank** - Global financial institution: loans, interest, reserves, and economic interventions.

### `systems/World/motion-system.js`
**Motion/Orbit Mechanics** - Planetary motion, orbital mechanics, and celestial events affecting gameplay.

### `systems/World/global-system.js`
**Global World State** - World-level variables: global pollution, global events, world wonders, and shared resources.

### `systems/World/disease-system.js`
**Disease Simulation** - Global and national disease outbreaks, spread mechanics, cure research, and pandemic events. Reads from disease data files.

---

## 14. XP Systems

### `systems/XP/xp-goals-system.js`
**Experience & Goals** - XP progression, daily/weekly goals, achievement tracking, and rewards for building, combat, economy, and social activities.

---

## Summary Statistics

| Category | System Count | Key Files |
|----------|-------------|-----------|
| Building | 4 (+3 legacy) | buildings-system, improvements-system, projects-system, wonders-system |
| Casino | 6 | casino-system, blackjack-system, gambler-dice-system, sovereign-wheel-system, keno-system, scratch-off-system |
| Chat | 2 | messaging-system, forum-system |
| Equipment | 1 | equipment-loot-system |
| Market | 2 | market-system, elite-system |
| Nation | 9 (+3 legacy) | economy-system, edict-system, events-system, government-system, nation-stats-calculator, religion-system, research-system |
| Other | 3 | tarot-system, time-system, nation-system, data-integration-system |
| Population | 4 | population-system, citizen-job-system, citizen-ties-system, citizen-dialog-system |
| Resource | 3 | resource-system, trade-aid-system, relics-system |
| Sports | 5 | sports-system, wrestling-system, wrestler-system, team-player-system, draft-system, ai-team-system |
| Tutorial | 2 | tutorial-tasks, tutorial-content |
| War | 4 | war-system, war-terms-system, diplomacy-system, alliance-system |
| World | 5 | world-lottery-system, world-forum-system, world-bank-system, motion-system, global-system, disease-system |
| XP | 1 | xp-goals-system |
| **Total** | **50+** | |

---

## Notes

- **Legacy Duplicates**: `systems/Nation/` contains legacy versions of buildings-system, improvements-system, projects-system, and wonders-system that use territory-based restrictions. The active implementations are in `systems/Building/`.
- **Module Resolution**: All systems use relative paths (`require('./file')`) and attach to `window`/`globalThis` for browser/server compatibility.
- **EventBus**: Most systems communicate via `EventBus` (pub/sub) defined in `core/event-system.js`.
- **Data Files**: Systems read definitions from `assets/data/` (equipment, research, events, diseases, sports, wrestling, awards).