# Requirements Document

## Introduction

This feature reworks the nation world map into a dynamically expanding, three-zoom-level, canvas-rendered world with a five-type territory zone system, per-turn map loot spawning (keys, chests, raw resources), AI nations that buy and claim land under the same rules as players, and a nation relocation mechanic. All legacy per-tile terrain-based resource generation and slot-reveal mechanics are removed, and legacy map files are deleted so only the actively used map system remains. The world map grows without bound as nations join and expand, guarantees ample claimable space, and remains performant at 10,000+ territory tiles.

## Glossary

- **World_Map**: The authoritative, server-side, sparse (unbounded-coordinate) collection of territory tiles that constitutes the game world's geography.
- **Territory**: A single map tile (100 square miles) that may be unclaimed (claimable) or owned by exactly one nation.
- **Claimable_Tile**: A territory not owned by any nation.
- **Empty_Claimable_Floor**: The guaranteed minimum number of claimable tiles in the world; at least 5 times the total number of claimed territories, with a floor of 10,000 at world start.
- **Land_Block**: A purchased unit of land capacity; each land block permits one territory claim (current rule: 1 block per 100 land owned).
- **Zone_Type**: One of five assignments (Industrial, Residential, Commercial, Military, Conservation) applied to each owned territory. Default is Conservation.
- **Zone_Queue**: A persisted, five-slot queue of zone types that determines the zone type of a nation's next five claimed territories.
- **Territory_Luck_Level**: `floor(total owned territories / 5)` for a nation.
- **Luck**: The player's luck skill value plus equipment luck bonuses, as computed by the existing luck skill system.
- **Map_Loot**: A claimable key, chest, or raw resource quantity spawned on a nation's own territory, visible and claimable on the Surrounding Area map level.
- **Loot_Expiry**: The rule that map loot despawns 168 game turns (7 real days) after its spawn time.
- **Mine_Stack**: The stacking value of a nation's mine improvements for a raw resource: 10 for a single mine, 10 x mineCount + 10 when mineCount >= 2 (a stack of 5 mines = 60).
- **Raw_Resource**: One of the seven minable minerals: steel, bronze, lead, aluminum, copper, uranium, gasoline.
- **Move_Token**: The purchasable token consumed to relocate a nation after its free move is used.
- **Relocation**: Abandoning all current territories (returned to claimable), refunding land blocks as unplaced land blocks, and claiming a new territory anywhere unclaimed.
- **AI_Nation**: A non-player nation that follows the same economic and territorial rules as player nations.
- **Game_Turn**: One day advance of the world turn loop.
- **Zone_Modifier**: An overall boost (>33% of territories in a zone type) or penalty (<10% of territories in a zone type) applied after all other efficiency/effect calculations for the affected stat.
- **Canvas_Renderer**: The GPU-friendly 2D canvas-based map renderer that replaces the legacy DOM-button grid.
- **Map_Level**: One of the three zoom/interaction layers: User Nation Level, Surrounding Area Level, World Level.

## Requirements

### Requirement 1: Dynamic World Expansion

**User Story:** As a player, I want the world map to always have plenty of unclaimed space, so that I and new nations can always expand.

#### Acceptance Criteria

1. THE World_Map SHALL maintain, at every observable world state (world creation, after each territory claim, after each territory release or abandonment, and after each save/load cycle), a count of Claimable_Tiles greater than or equal to max(10,000, 5 x total claimed territories) (the Empty_Claimable_Floor invariant).
2. WHEN a new world is created, THE World_Map SHALL generate at least 10,000 Claimable_Tiles before the world accepts any player action.
3. WHEN a territory claim would reduce the count of Claimable_Tiles below the Empty_Claimable_Floor, THE World_Map SHALL generate new Claimable_Tiles, in contiguous batches adjacent to already-generated tiles, sufficient to raise the Claimable_Tile count to at least max(10,000, 5 x total claimed territories after the claim), and the claim SHALL only complete after the expansion is applied.
4. IF the World_Map cannot generate new Claimable_Tiles to restore the Empty_Claimable_Floor (for example, generation fails during the claim), THEN THE System SHALL reject the territory claim, return an error to the claiming nation indicating the claim could not be completed, and leave the World_Map, the claiming nation's land blocks, and all territory ownership unchanged.
5. THE World_Map SHALL store each territory as an individual sparse entry keyed by its coordinate pair, SHALL allocate no storage for coordinates without territories, SHALL support integer coordinate magnitudes of at least 1,000,000 on each axis, and SHALL keep total world storage proportional to the count of territories, not to the coordinate range in use.
6. WHEN the world is loaded from a legacy save with a fixed-bounds map (including the 51x51 legacy grid), THE System SHALL migrate every claimed territory with its owning nation into the sparse World_Map, preserve the exact count and ownership of claimed territories (migrated count equals legacy count), and fill the world with Claimable_Tiles until the Empty_Claimable_Floor invariant holds.
7. IF migration of a legacy save cannot preserve all claimed territories, THEN THE System SHALL abort the save load with an error indicating migration failed, and SHALL NOT write a partially migrated World_Map.

### Requirement 2: Three-Zoom-Level Canvas Map

**User Story:** As a player, I want a fast, layered map with three zoom levels, so that I can manage my zones, interact with neighbors, and view the whole world without lag.

#### Acceptance Criteria

1. THE Canvas_Renderer SHALL be the sole renderer for all map display, and THE Map_UI SHALL render no DOM-based territory grid elements for map display at any Map_Level.
2. WHEN the User Nation Level is opened, THE Map_UI SHALL display all territories owned by the user at the closest zoom of the three Map_Levels, and WHERE a territory is owned by the user, THE Map_UI SHALL accept a zone-type assignment from the set {Industrial, Residential, Commercial, Military, Conservation} for that territory, and SHALL color-code each tile by its assigned zone type using the palette: Industrial = orange/amber, Residential = green, Commercial = blue, Military = red, Conservation = teal/emerald.
3. WHILE the player selects zone assignments on the User Nation Level, THE Map_UI SHALL recalculate and display the percentage of the user's owned territories assigned to each zone type, and WHEN any zone assignment is added or changed, THE Map_UI SHALL update every displayed percentage within 1 second of the change, with each percentage summing across all types to 100% of owned territories (rounded to the nearest whole percent).
4. WHEN the Surrounding Area Level is opened, THE Map_UI SHALL allow panning across the full extent of the World_Map and zooming within that level, and WHEN the user interacts with a territory owned by another nation, THE Map_UI SHALL offer the actions: view nation profile, send message, declare war, and propose treaty, using the existing nation/alliance interaction modals, and WHERE a Map_Loot exists on one of the user's own territories, THE Map_UI SHALL offer a claim action that, WHEN invoked, transfers the Map_Loot to the user per server-authoritative state.
5. WHEN the World Level is opened, THE Map_UI SHALL display the entire World_Map in a single view, and THE Map_UI SHALL display a legend identifying all displayed map element categories and at least one filter that can hide and show each legend category, and WHERE a filter is active, THE Map_UI SHALL omit the filtered elements from the map display.
6. WHERE any Map_Level is active, THE Map_UI SHALL support keyboard navigation between map elements, zoom in and zoom out, panning, filters, and the legend, and IF any keyboard, zoom, pan, filter, or legend operation is performed, THEN THE Map_UI SHALL complete the operation without throwing a runtime error and shall remain in a usable interactive state.
7. WHILE rendering 10,000 or more territory tiles, THE Canvas_Renderer SHALL complete each rendered frame within a 16 millisecond frame budget on commodity hardware, measured as average frame time over a 10 second continuous pan-and-zoom session, and IF a frame exceeds the 16 millisecond budget, THEN the Canvas_Renderer SHALL apply level-of-detail rendering to reduce per-frame tile detail until average frame time returns within the budget.
8. WHEN a world update is received from the server, THE Map_UI SHALL synchronize displayed territory ownership, zone types, and Map_Loot to match the server-authoritative state within 2 seconds of the update, and IF a displayed element no longer exists in server-authoritative state, THEN THE Map_UI SHALL remove it from the display, and IF new elements exist, THEN THE Map_UI SHALL add them.

### Requirement 3: Five Zone Types and Zone Modifiers

**User Story:** As a player, I want to assign each of my territories one of five zone types with meaningful trade-offs, so that territory shape drives my nation's strategy.

#### Acceptance Criteria

1. THE System SHALL support exactly five Zone_Types: Industrial, Residential, Commercial, Military, Conservation, and any zone assignment outside these five types SHALL be rejected.
2. WHEN a nation is created, THE System SHALL initialize its Zone_Queue with exactly five slots, each defaulting to the Conservation type (players then freely edit each slot per Requirement 4).
3. WHEN a nation claims a territory, THE System SHALL assign it the zone type at the front of that nation's Zone_Queue, remove that slot, and refill the emptied slot at the back of the queue with the Conservation type, keeping the queue at exactly five slots at all times.
4. WHEN the bot restarts or a session resumes, THE System SHALL restore each nation's Zone_Queue with its exact pre-restart contents and order, and subsequent claims SHALL continue drawing from the front of that restored queue.
5. THE System SHALL compute a nation's zone share for a Zone_Type as (count of that nation's territories with that zone type / total count of that nation's territories) x 100, truncated to two decimal places, evaluated only for nations with at least one territory.
6. WHEN a nation's zone share for a Zone_Type is strictly greater than 33 percent, THE System SHALL apply the boost Zone_Modifier for that type's affected stats after all other efficiency and effect calculations for those stats have been applied.
7. WHEN a nation's zone share for a Zone_Type is strictly less than 10 percent, THE System SHALL apply the penalty Zone_Modifier for that type's affected stats after all other efficiency and effect calculations for those stats have been applied.
8. WHEN a nation's zone share for a Zone_Type is greater than or equal to 10 percent and less than or equal to 33 percent, THE System SHALL apply neither the boost nor the penalty Zone_Modifier for that zone type.
9. THE Industrial Zone_Type SHALL affect raw resource production, manufactured resource stage transitions, and pollution.
10. THE Residential Zone_Type SHALL be the only Zone_Type in which citizens live, SHALL affect population density, happiness, crime, and disease, and no citizens SHALL reside in territories of the other four Zone_Types.
11. THE Commercial Zone_Type SHALL affect citizen income and tax rates via the Commercial Zone_Modifier applied under the threshold rules in criteria 6 through 8.
12. THE Military Zone_Type SHALL designate military training zones and SHALL affect military unit efficiency.
13. THE Conservation Zone_Type SHALL affect environment, happiness, and pollution.
14. WHEN a player changes a zone assignment, THE System SHALL accept the change at any time without consuming the Zone_Queue, defer its gameplay effect until all stat calculations of the next Game_Turn have completed, and apply the new zone's modifiers starting from the following Game_Turn.
15. IF a player submits a zone change specifying a zone type other than the five supported Zone_Types, THEN THE System SHALL reject the change with an error message indicating an invalid zone type and leave the territory's current zone assignment unchanged.
16. THE System SHALL compute a nation's population only as the sum of populations of its Residential territories, with non-Residential territories contributing zero citizens to the nation's total population.

### Requirement 4: Zone Queue Management

**User Story:** As a player, I want to pre-set the zone type of my next five claimed territories, so that expansion automatically follows my plan.

#### Acceptance Criteria

1. WHEN a player edits the Zone_Queue, THE Map_UI SHALL present all 5 slots as independently selectable controls, where each slot can be set to any of the 5 Zone_Types (Industrial, Residential, Commercial, Military, Conservation) with any combination of repeats permitted, including all 5 slots set to the same Zone_Type.
2. THE System SHALL default every empty or newly created Zone_Queue slot to Conservation, and IF a Zone_Queue has fewer than 5 filled slots at load time, THEN THE System SHALL append Conservation slots until the queue contains exactly 5 slots.
3. WHEN a queued territory is claimed, THE System SHALL assign the front slot's Zone_Type to that territory, remove the front slot, shift the remaining slots forward by one position, and append a Conservation slot at the tail, such that the queue length remains exactly 5 after every claim (queue-shift identity: for queue q, claim(q) consumes head and appends Conservation).
4. WHEN the Zone_Queue is saved, THE System SHALL persist the exact slot order and contents so that after a session restart the queue is identical, slot for slot, to the state before the restart.
5. WHEN the Map_UI renders the Zone_Queue editor, THE Map_UI SHALL display each slot's current Zone_Type and its position number (1 through 5, with position 1 firing on the next claim), and the Zone_Types of any 2 or more slots set to the same type shall remain individually visible and individually editable.
6. WHILE a nation owns 1 or more territories, THE Map_UI SHALL display, for each of the 5 Zone_Types, the percentage of that nation's territories assigned to that type, where the 5 displayed percentages sum to 100 percent, are shown simultaneously, and are color-coded using the same share thresholds as Requirement 2.3 (above 33 percent indicating the boost state, below 10 percent indicating the penalty state, 10 to 33 percent indicating the neutral state).
7. IF a nation owns 0 territories, THEN THE Map_UI SHALL display all 5 zone-type percentages as 0 percent without error, and the Zone_Queue shall still be viewable and editable.

### Requirement 5: Map Loot Spawning — Keys and Chests

**User Story:** As a player, I want a chance each turn for keys and chests to appear on my territories, so that owning and exploring land is rewarding.

#### Acceptance Criteria

1. WHEN a Game_Turn completes, THE System SHALL roll, for each nation, one spawn check per loot type (Key1–Key4, Chest1–Chest4), where each chance is computed as (terrLevel x luck) / divisor, expressed as a percentage with a minimum of 0% and a maximum of 100%, using divisors: Key1 = 10, Key2 = 250, Key3 = 500, Key4 = 1000, Chest1 = 50, Chest2 = 250, Chest3 = 1250, Chest4 = 6250, where terrLevel is floor(territories owned by the nation / 5) and luck is the nation's Luck (player luck skill value + equipment luck), and a spawn succeeds when the roll result is strictly less than the computed chance.
2. THE System SHALL allow at most 1 spawn of each loot type per nation per turn, while permitting all 8 loot types to spawn on the same turn for the same nation.
3. WHEN a loot spawn succeeds, THE System SHALL place exactly 1 of that item as claimable Map_Loot on exactly one of the nation's own territories, and SHALL place no Map_Loot of that type on any other territory of that nation in the same turn.
4. WHEN a player claims Map_Loot located on their own territory via the Surrounding Area Level, THE System SHALL grant exactly 1 of that item to the nation's inventory (keys to the keys inventory, chests to the chests inventory) and remove the loot from the map within the same claim action, such that the item cannot be claimed twice.
5. IF a Map_Loot is not claimed within 168 Game_Turns of the turn on which it spawned, THEN THE System SHALL remove it from the map at the end of the 168th subsequent Game_Turn, and the loot is permanently lost with no inventory grant.
6. THE System SHALL compute key and chest spawn chances from no inputs other than Territory_Luck_Level and Luck, such that two nations with identical Territory_Luck_Level and Luck on the same turn have identical spawn chances for every loot type.
7. IF a nation owns 0 territories, or the nation's Luck is 0, THEN THE System SHALL produce a spawn chance of 0% for every loot type, resulting in no Map_Loot spawns for that nation that turn.
8. IF a player attempts to claim Map_Loot located on a territory the player does not own, THEN THE System SHALL reject the claim, leave the Map_Loot in place, and not modify the nation's inventory.

### Requirement 6: Map Loot Spawning — Raw Resources

**User Story:** As a player, I want mined resources to appear on my map each turn, so that territory ownership feeds my economy.

#### Acceptance Criteria

1. WHEN a Game_Turn completes, THE System SHALL roll a spawn chance once per Raw_Resource (steel, bronze, lead, aluminum, copper, uranium, gasoline) for each nation whose mineCount for that Raw_Resource is at least 1, and SHALL NOT roll for that nation when its mineCount for that Raw_Resource is 0.
2. THE System SHALL compute Mine_Stack for a nation and a Raw_Resource as 10 x mineCount + 10 when mineCount >= 2, and as 10 when mineCount = 1 (mineCount = 1 -> Mine_Stack 10; mineCount = 5 -> Mine_Stack 60).
3. THE System SHALL compute the spawn chance per Raw_Resource as (Mine_Stack + luck x terrLevel) / 100 percent, where luck is the nation's Luck and terrLevel is the nation's Territory_Luck_Level, and SHALL treat the spawn chance as capped at 100 percent when the computed value exceeds 100 percent and floored at 0 percent when it is negative.
4. WHEN a spawn roll for a Raw_Resource succeeds, THE System SHALL place exactly one claimable Map_Loot on the nation's territory with a quantity equal to luck + Mine_Stack x terrLevel x random(1–5), where random(1–5) is an integer from 1 to 5 inclusive.
5. THE System SHALL allow at most one claimable Map_Loot set per Raw_Resource per nation per Game_Turn, and SHALL reset this per-turn limit at the start of each Game_Turn.
6. IF a raw resource Map_Loot has remained unclaimed for 168 consecutive Game_Turns after the turn in which it spawned, THEN THE System SHALL remove that Map_Loot from the map so it can no longer be claimed, and its quantity SHALL NOT be added to any stockpile.
7. WHILE a nation's mineCount for a given Raw_Resource is 0, THE System SHALL NOT spawn or roll a spawn for that Raw_Resource for that nation, in any Game_Turn.
8. WHEN a player claims a raw resource Map_Loot, THE System SHALL remove that Map_Loot from the map and add its full spawned quantity to the claiming nation's stockpile of that Raw_Resource.
9. IF a raw resource Map_Loot does not exist at the location the player attempts to claim, THEN THE System SHALL display an error message indicating the loot is no longer available and SHALL NOT modify the nation's stockpile.

### Requirement 7: Loot Visibility and Claiming

**User Story:** As a player, I want to see and toggle loot on my own territories from the map, so that collecting rewards feels like map play.

#### Acceptance Criteria

1. WHEN Map_Loot exists on any territory, THE Map_UI SHALL display it on the Surrounding Area Level for all viewers, and SHALL show a claim affordance on that loot only when the viewing nation owns the territory.
2. THE System SHALL only permit claiming Map_Loot on territories owned by the claiming nation.
3. WHEN Map_Loot is claimed, THE System SHALL remove it from the map state and add the granted items to the nation in the same atomic operation, such that after the claim either both the removal and the grant are applied or neither is (claim atomicity invariant: grant count equals 1 per key/chest loot, and the full spawned quantity per raw resource loot).
4. WHEN a key or chest Map_Loot is claimed, THE System SHALL grant exactly 1 of that item to the nation's equipment keys/chests inventory; WHEN a raw resource Map_Loot is claimed, THE System SHALL grant its full spawned quantity to the nation's resource stockpile.
5. IF a nation attempts to claim Map_Loot on a territory it does not own, or loot that has expired or already been claimed, THEN THE System SHALL reject the claim, return an error message indicating the reason, and leave both the map state and the nation's inventory unchanged.
6. WHEN an AI_Nation has unclaimed Map_Loot on its own territory, THE AI_Nation SHALL claim it under the same ownership, granting, and atomicity rules as player nations.

### Requirement 8: Nation Relocation

**User Story:** As a player, I want to relocate my nation, so that I can move to a better position on the map.

#### Acceptance Criteria

1. WHEN a nation claims its initial territory, THE System SHALL grant that nation exactly 1 free relocation, and THE System SHALL not grant additional free relocations on any subsequent territory claim or relocation.
2. WHEN a nation that has an unused free relocation completes a relocation, THE System SHALL not consume a Move_Token and THE System SHALL mark that nation's free relocation as used.
3. WHEN a nation that has no free relocation available completes a relocation, THE System SHALL consume exactly 1 Move_Token as the entire cost, with no cooldown period applied, and THE System SHALL not deduct any other resource besides that 1 Move_Token.
4. IF a nation with no free relocation available and fewer than 1 Move_Token in its inventory attempts to relocate, THEN THE System SHALL reject the relocation attempt, SHALL display an error message indicating insufficient Move_Tokens, and SHALL leave the nation's current territories, unplaced Land_Blocks, free relocation status, and Move_Token count unchanged.
5. WHEN a relocation completes, THE System SHALL return all of the nation's current territories to unclaimed status, SHALL convert all of the nation's placed land blocks into unplaced Land_Blocks, and SHALL claim exactly the 1 selected target territory as the nation's new location, such that the nation owns exactly 1 territory upon completion.
6. THE System SHALL permit a relocation target only if that territory is currently unclaimed, and IF the selected target territory is claimed by any nation at the moment the relocation is processed, THEN THE System SHALL reject the relocation and SHALL leave the relocating nation's territories and resources unchanged.
7. WHEN a relocation completes, THE System SHALL set the new territory's Zone_Type to the Zone_Type at the front of the Zone_Queue, SHALL remove that Zone_Type from the Zone_Queue, and SHALL satisfy the relocation refund identity: unplaced Land_Blocks = land blocks owned − 1.
8. WHEN a relocation completes, THE System SHALL remove all Map_Loot instances belonging to the relocating nation from the abandoned territories.

### Requirement 9: AI Nation Map Behavior

**User Story:** As a player, I want AI nations to expand on the map realistically, so that the world feels alive and competitive.

#### Acceptance Criteria

1. THE AI_Nation SHALL acquire territory slots only by buying land with its own currency balance, and IF the current land purchase price exceeds the AI_Nation's currency balance, THEN THE AI_Nation SHALL not buy land (no external funding, subsidies, or grants from the System, players, or other nations may pay for AI land).
2. WHEN an AI_Nation's count of unplaced Land_Blocks is 0 and its currency balance is at least the current land purchase price, THE AI_Nation SHALL buy land (100 miles per purchase) before attempting any territory claim, applying the same land-block accounting as player nations.
3. WHEN an AI_Nation has at least 1 unplaced Land_Block, THE AI_Nation SHALL claim at most 1 unclaimed territory adjacent to one of its existing territories per Game_Turn, with 0 claims on turns where no adjacent territory is unclaimed.
4. WHEN the world is created, THE System SHALL seed each AI_Nation with exactly 1 initial territory (an unclaimed territory) and grant it the same 1 free relocation as a player nation claiming its initial territory.
5. WHEN the AI turn of a Game_Turn executes, THE AI_Nation SHALL claim all Map_Loot present on its own territories under the same claim rules, atomicity, and expiry as player nations (Requirement 7).
6. THE World_Map SHALL display AI_Nation territories with the same ownership indicator, adjacency, loot, and zone visualization used for player nation territories, with no visual distinction between AI and player ownership.
7. THE AI_Nation SHALL follow the same zone assignment, loot, relocation, and land-block rules as player nations, including claiming Zone_Type from the front of its Zone_Queue per claim, and no mechanic available to player nations shall be structurally unavailable to AI_Nations (same-rules invariant).
8. WHEN an AI_Nation claims a territory, THE AI_Nation SHALL apply the Zone_Type from the front of its Zone_Queue, where the AI_Nation fills its Zone_Queue using the same queue mechanics as players, with queue slot selection influenced only by its personality weights.

### Requirement 10: Legacy Map System Removal

**User Story:** As a developer, I want all legacy map code deleted, so that the repository contains only the actively used map system.

#### Acceptance Criteria

1. THE System SHALL remove all legacy per-tile terrain-based resource generation, per-tile income, territory tax, per-tile population growth, per-tile resource extraction, and slot-reveal mechanics, such that no source file in the repository contains definitions or invocations of the legacy functions that implement them (including `generateTileResources`, `calculateTerritoryPurchaseCost`, and `recordTerritoryPurchase`), while preserving World Bank mechanics unrelated to territory (currency rates, loans, resource buy/sell).
2. WHEN the new map system is complete, THE Repository SHALL contain no files under the legacy `map/` directory (including `map-data.js`, `territory-manager.js`, `map-interaction.js`, and the `Filters/` subdirectory), and `server/world-claim.js` SHALL be deleted and its import in `server/world.js` replaced by the new `server/world-map.js` module.
3. IF any file in the repository (including `index.html`, `server.js`, `core/game-engine.js`, and `ui/live/game.js`) references a deleted legacy map file by path, script tag, require/import, or global object name (including `MapIntegration`, `EnhancedMapRenderer`, `MapRenderer`, `GridMap`, and `TerritoryManager` from the legacy `map/` directory), THEN the removal work SHALL be considered incomplete and that reference SHALL be removed or rewritten to point at the new map system.
4. WHEN the System starts after legacy removal, THE System SHALL load and run with zero runtime errors, zero uncaught module-resolution failures, and zero console warnings referencing deleted legacy map modules during a full startup and one complete map page load.
5. WHEN an existing save containing a legacy fixed-bounds map is loaded, THE System SHALL migrate it to the new map state such that: (a) the number of territories owned by each nation after migration equals the number before migration, (b) every land block recorded in the legacy save resolves to a corresponding land block in the new map state, and (c) a migration report is produced listing each migrated territory with its pre- and post-migration owner.
6. IF a legacy save contains territory data in a format the migration cannot map to the new map state, THEN THE System SHALL load the save without crashing, preserve all non-map save data (nations, economy, military) unchanged, mark the unmigratable territory data in the migration report, and surface an error message indicating the migration failure to the developer.
7. WHEN the legacy map code is deleted, THE System SHALL be verified by running the test suite for the new map system modules (`server/world-map.js`, `server/world-zones.js`, `server/world-map-loot.js`, `server/world-move.js`) with all tests passing and no test file importing a module under the deleted `map/` directory.

### Requirement 11: Save Migration and State Integrity

**User Story:** As a player, I want my existing nation and territories preserved, so that the rework does not reset my progress.

#### Acceptance Criteria

1. WHEN the new map system loads a legacy save containing at least one nation with owned territories, THE System SHALL migrate all territory ownership records, per-nation land block counts, and nation placements without any loss, such that the post-migration nation set is identical to the pre-migration nation set (same identifiers, same territory counts, same land block totals).
2. WHEN migration of a legacy save completes, THE System SHALL assign every migrated territory a Zone_Type of "Conservation" and SHALL initialize each nation's Zone_Queue to exactly 5 Conservation slots and a free relocation counter of 0.
3. WHEN a nation created after the rework claims its initial territory, THE System SHALL grant that nation exactly 1 free relocation, and THE System SHALL not grant free relocations for migrated nations (their initial placement predates the rework).
4. IF the same save is migrated a second time, THEN THE System SHALL perform no changes to territories, zones, Zone_Queues, or relocation counters, and SHALL return the same state as after the first migration.
5. IF a legacy save is missing, unreadable, or fails territory validation (any territory references a nation that does not exist in the save), THEN THE System SHALL abort migration, leave the save unchanged, and display an error message indicating that migration could not be completed, without deleting or overwriting the original save file.
6. WHEN any Game_Turn ends or any player map action completes, THE System SHALL update the Map_UI to reflect the authoritative server map state (territories, zones, Zone_Queues, loot, relocation counters) within 5 seconds, and THE System SHALL retain the server-side state as the sole authoritative source for all map data.

### Requirement 12: Quality and Performance Bar

**User Story:** As a player, I want a flawless map experience, so that map play is reliable and enjoyable.

#### Acceptance Criteria

1. WHILE a player completes a full interaction pass on each Map_Level (opening filters and toggling at least 3 of them, zooming in and out at least once, panning in every direction, invoking at least 3 keyboard navigation commands, opening the legend, and performing every nation interaction available on that level), THE Map_UI SHALL complete all of these interactions with zero unhandled errors, zero frozen or blank states lasting longer than 2 seconds, and every control producing its documented visible effect.
2. WHEN the world contains 10,000 or more territory tiles, THE Canvas_Renderer SHALL complete at least 95% of rendered frames within 16 milliseconds and 100% of frames within 100 milliseconds, measured over a 60-second continuous pan-and-zoom session, and THE Map_UI SHALL register pan, zoom, and keyboard input responses within 100 milliseconds of the input.
3. WHEN any map action (claim, zone change, loot claim, relocation) is performed, THE System SHALL validate it server-side before applying state changes, and the validation response SHALL reach the initiating client within 2 seconds under normal operation.
4. IF any map action is invalid (unowned tile, non-adjacent claim, insufficient land blocks, expired loot), THEN THE System SHALL reject the action, return an error to the initiating player identifying the action type and the reason for rejection (for example, the specific tile or resource deficiency), and leave all map state (territories, zone types, Zone_Queue, Map_Loot, relocation counters) byte-identical to its pre-request state, and THE Map_UI SHALL display the rejection to the player within 2 seconds of receiving it.
5. WHEN any map regression test in the automated suite covering Map_Level navigation, zone assignment, loot claiming, relocation, and invalid-action rejection runs, THE System SHALL pass 100% of the suite's cases with zero unhandled errors logged by the error monitor.
6. WHILE the Map_UI is in active use, THE Error_Monitor SHALL record every unhandled error with its timestamp and the triggering interaction, and WHEN an unhandled error occurs, THE Map_UI SHALL remain operable (zoom, pan, filters, legend, and keyboard navigation still respond within 100 milliseconds).
