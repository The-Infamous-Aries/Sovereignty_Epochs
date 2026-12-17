# Implementation Plan: Dynamic Map World Rework

## Overview

This plan converts the approved design into 12 incremental implementation phases: a sparse server-authoritative world map, complete legacy `map/` removal, the five-zone system and its turn-loop stat effects, map loot (keys, chests, raw resources), atomic loot claiming, nation relocation, AI map behavior, a three-zoom-level canvas renderer, state sync/persistence, and an end-to-end regression and performance gate. Implementation language is JavaScript (Node server modules + browser client), per the design.

Phases 1 and 2 land together (one checkpoint) because deleting `server/world-claim.js` and the `map/` directory must coincide with the new `world-map.js` claim path or the server cannot boot. Every later phase keeps the codebase bootable and the existing test suite green.

All property-based tests use `fast-check` (minimum 100 iterations per property), tagged `**Feature: dynamic-map-world-rework, Property N: ...**` per the design's Testing Strategy.

## Tasks

- [x] 1. Dynamic world grid core (`server/world-map.js`) + legacy strip (coordinated landing)
  - [x] 1.1 Write tests for the expansion and claim invariants (tests-first)
    - Scaffold `tests/` (or extend existing suite) with `fast-check` as a dev dependency.
    - **Property 1: Empty_Claimable_Floor invariant** — claimable ≥ max(10,000, 5 × claimed) at every observable state (creation, claim, abandon, save/load); a claim that would break the floor completes only after expansion. **Validates: Requirements 1.1, 1.2, 1.3**
    - **Property 2: Sparse storage proportionality** — map storage proportional to territory count, absent coordinates cost nothing, coordinates up to ±1,000,000 supported. **Validates: Requirement 1.5**
    - **Property 14: Invalid-action state preservation (claim subset)** — non-adjacent claim, already-claimed tile, insufficient land blocks, and expansion failure leave all state unchanged with an identifying rejection. **Validates: Requirements 1.4, 12.4**
    - Unit tests: world creation generates ≥ 10,000 claimable before any player action; ring growth emits contiguous batches adjacent to existing tiles; generation failure (`MapGenerationError`) restores the pre-attempt snapshot.
  - [x] 1.2 Implement `MapSystem` in `server/world-map.js`
    - `state.territories` sparse map (key `"x,y"` → `{ownerId, zone, claimedTurn}`), `state.mapExtent {minX, minY, maxX, maxY, generatedCount, nextSide}`.
    - `claim(world, r, x, y)`: generated/adjacency check, `n.territories.length < n.mapBlocks` block rule (same as legacy `world-claim.js` line 28), `ensureFloor(state, +1)` BEFORE completing the claim, zone from queue head via a stub `consumeQueueHead` hook (real implementation in Task 3; default `'Conservation'` until then), one-time free-relocation grant flag on first claim.
    - `abandon(world, r, x, y)`: release to claimable, restore floor check.
    - `ensureFloor(state, claimedDelta)`: chunked ring expansion (CHUNK = 256, round-robin N/E/S/W), throws `MapGenerationError` on generation failure.
    - `claimableCount`, `isGenerated`, `serializeState`/`restoreState`.
    - Guard the claim path in one synchronous section (existing `server/lock.js` where available).
    - _Requirements: 1.1–1.5, 8.1 (grant hook)_
  - [x] 1.3 Implement legacy 51×51 save migration
    - `migrateLegacySave(world, state)`: migrate `state.territories` grid into the sparse map, set `mapExtent` over legacy bounds then expand to the floor, preserve exact claimed-count/ownership (assert migrated count equals legacy count), produce the migration report (pre/post owner per territory), mark `state.mapMigration = {version, report, appliedAt}`.
    - Idempotence: second run is a no-op returning identical state; unmigratable rows are marked in the report while non-map data loads; hard failure aborts load with no partial write and the original save untouched.
    - _Requirements: 1.6, 1.7, 10.5, 10.6, 11.1, 11.5_
    - [ ]* 1.4 Write property tests for migration preservation and idempotence
      - **Property 13: Migration preservation and idempotence** — post-migration nation set (ids, territory counts, land block totals) equals pre-migration; every migrated territory is Conservation with a 5-Conservation queue and 0 free relocations; second migration changes nothing. **Validates: Requirements 1.6, 10.5, 11.1, 11.2, 11.3, 11.4**
  - [x] 1.5 Delete legacy map system and all references
    - Delete `server/world-claim.js`; switch `server/world.js`'s import to `require('./world-map')` and route the claim action to `MapSystem.claim`.
    - Delete the entire `map/` directory (`map-data.js`, `territory-manager.js`, `map-interaction.js`, `enhanced-map-renderer.js`, `map-renderer.js`, `map-integration.js`, `map-ui-collapsible.js`, `map-ui-styles.css`, `Filters/`).
    - Remove legacy per-tile terrain resource generation, per-tile income, territory tax, per-tile population growth, per-tile resource extraction, and slot-reveal mechanics, including `generateTileResources`, `calculateTerritoryPurchaseCost`, `recordTerritoryPurchase`.
    - Sweep references in `index.html` (script tags), `server.js`, `core/game-engine.js`, `ui/live/game.js` (incl. the 51×51 loop ~line 2807 and `data-map-tile` handler ~line 3747) for symbols `MapIntegration`, `EnhancedMapRenderer`, `MapRenderer`, `GridMap`, `TerritoryManager`.
    - Preserve World Bank mechanics unrelated to territory (currency rates, loans, resource buy/sell in `world-currency.js`/`world-market.js`); remove only territory-tax hooks.
    - In `ui/live/game.js`, reduce `mapPage()` (~line 2779) to a shell with a single mount point placeholder that Task 10 fills; keep `mapToggleType`/`mapToggleTarget` and `window.MapModals` flows alive (re-bound later to canvas hit-testing) so the UI does not error in the interim.
    - _Requirements: 10.1, 10.2, 10.3_
    - [ ]* 1.6 Add legacy-reference guard test
      - Automated grep test: no file references a deleted legacy map path, script tag, require, or global; no test imports a module under `map/`. **Validates: Requirements 10.3, 10.7**

- [x] 2. Checkpoint — server boots and legacy is gone
  - Run the full test suite for `server/world-map.js`; ensure the server starts with zero module-resolution errors, zero console warnings referencing deleted modules, and one map page load succeeds (smoke, automated where possible). Ask the user if questions arise.

- [x] 3. Zone assignment system (`server/world-zones.js`)
  - [x] 3.1 Write zone queue and share tests (tests-first)
    - **Property 3: Queue-shift identity** — claim consumes head, appends Conservation, length stays exactly 5; consuming 5 claims shifts remaining slots forward one position with a Conservation-filled tail. **Validates: Requirements 3.3, 4.3**
    - **Property 4: Queue persistence round trip** — serialize → deserialize yields the identical 5-slot order; short queues backfill with only Conservation. **Validates: Requirements 3.4, 4.2, 4.4**
    - **Property 5: Zone share and threshold mapping** — share = trunc2(count/total × 100); five shares sum to 100% (±2dp rounding); all 0% at 0 territories; modifier is boost iff > 33, penalty iff < 10, neutral in [10, 33]. **Validates: Requirements 3.5–3.8, 3.16, 4.6, 4.7**
    - **Property 6: Zone validation and staging** — invalid type rejected with assignment unchanged; valid change staged in `n.zonePending`, never consumes the queue, effect deferred until after the next Game_Turn's calculations. **Validates: Requirements 3.14, 3.15, 4.1**
    - Unit tests: any of 5^5 slot combinations accepted, repeats visible/editable individually; 0-territory nation renders 0% without error and queue still editable.
  - [x] 3.2 Implement `ZoneSystem`
    - Nation fields: `n.zoneQueue` (exactly 5 strings), `n.zonePending` map, computed `n.zoneShares` cache.
    - `setZone` (validates the five types, stages via `zonePending`), `editQueue`, `consumeQueueHead` (shift + Conservation push — now the real implementation used by `world-map.js` claim), `normalizeQueue` (backfill on load), `share(n, type)`, `zoneModifier(n, type)`, `nationPopulation` (Residential-only sum).
    - Wire the `map:setZone` and `map:editZoneQueue` action routes through the existing form-action dispatch, validated server-side.
    - Default every migrated territory and new queue to Conservation; persisted via existing `saveNation` in `core/data-persistence.js`.
    - _Requirements: 3.1–3.4, 3.15, 3.16, 4.1–4.7, 11.2_

- [x] 4. Zone stat effects in `processTurn`
  - [x] 4.1 Write turn-ordering integration tests (tests-first)
    - Full turn pipeline: zone modifiers applied after resource, disease, crime, happiness, income, tax, military-efficiency, and pollution calculations; neutral nations' stats unchanged by the modifier stage; staged zone change from turn T takes effect only after turn T+1's calculations (effect basis turn T+2). **Validates: Requirements 3.14 and the post-calculation ordering guarantee**
    - Unit tests: > 33% share applies the boost, < 10% the penalty, [10, 33] neither, per type's affected stat; population computed only from Residential territories.
  - [x] 4.2 Implement the modifier pipeline in `server/world.js`
    - Add `worldZones.applyStagedModifiers(r)` as a dedicated final stage at the end of `processTurn(r)` (integration point: `processTurn` ~line 1170 in `server/world.js`; day loop ~line 1100): apply `n.zonePending` entries, clear `zonePending`, then for each of the five types apply the boost/penalty multiplier to the already-computed stats.
    - Per-type hooks: Industrial → raw resource production, manufactured stage transitions, pollution; Residential → population density, happiness, crime, disease (citizens reside only in Residential); Commercial → citizen income, tax rates; Military → unit efficiency; Conservation → environment, happiness, pollution.
    - Assert in tests that no subsequent mutation touches modified stats.
    - _Requirements: 3.6–3.16, 3.16 population rule_

- [x] 5. Nation relocation (`server/world-move.js`)
  - [x] 5.1 Write relocation transaction tests (tests-first)
    - **Property 11: Relocation transaction** — completed relocation leaves exactly 1 owned territory, prior territories claimable, unplaced blocks = mapBlocks − 1, new zone from queue head, mover's loot removed from abandoned tiles, cost 0 tokens when free move available (then used) else exactly 1 Move_Token with no other deduction; claimed target or missing token rejects with no state change; free relocation granted exactly once per nation, at the initial claim. **Validates: Requirements 8.1–8.8**
  - [x] 5.2 Implement `MoveSystem.relocate`
    - Order: target-generated/claimable check, target-claimed rejection (Req 8.6), free-move (set `n.freeRelocation = 0`) or token path (`consumeMoveToken(n, 1)` integrating the existing market-elite-tokens balance), then the transaction: abandon all current territories, `removeLootOn(tKey, ownerId)` for each, claim the new territory with zone from `consumeQueueHead`, assert the refund identity.
    - All validation before any mutation (single synchronous section); insufficient tokens leaves territories, unplaced blocks, free status, and token count unchanged.
    - Wire the `map:moveNation {x, y}` action route.
    - _Requirements: 8.1–8.8_

- [x] 6. Map loot spawning — keys and chests (`server/world-map-loot.js`)
  - [x] 6.1 Write key/chest spawn property tests (tests-first)
    - **Property 7: Key/chest spawn chance purity** — chance = clamp(terrLevel × luck / divisor, 0, 100) with divisors Key1=10, Key2=250, Key3=500, Key4=1000, Chest1=50, Chest2=250, Chest3=1250, Chest4=6250; identical terrLevel + luck ⇒ identical chances; 0% when 0 territories or luck 0; at most 1 spawn per type per turn, all 8 may fire, each placing exactly 1 item on exactly 1 own territory; roll succeeds when strictly less than chance. **Validates: Requirements 5.1, 5.2, 5.3, 5.6, 5.7**
    - Run with an injected deterministic PRNG.
  - [x] 6.2 Implement key/chest spawning
    - `state.mapLoot` sparse map keyed `"<x>,<y>#<lootId>"` with `{lootId, type, category, resource, quantity, ownerId, x, y, spawnTurn}`; `terrLevel = floor(territories / 5)`; `luck = player luck skill + equipment luck`.
    - `runSpawnTurn(world, r, n)` called from the `server/world.js` day loop after each nation's `processTurn`; per-turn caps reset each turn; loot placed on a random own territory.
    - _Requirements: 5.1–5.3, 5.6, 5.7_

- [x] 7. Raw resource map spawns
  - [x] 7.1 Write resource spawn property tests (tests-first)
    - **Property 8: Raw resource spawn formula** — Mine_Stack = 10 if mineCount = 1 else 10·mineCount + 10 (mc=5 → 60); chance = clamp((Mine_Stack + luck·terrLevel)/100, 0, 100); successful spawn quantity = luck + Mine_Stack·terrLevel·randInt(1,5); mineCount = 0 ⇒ never rolled; at most one loot set per resource per turn. **Validates: Requirements 6.1–6.5, 6.7**
  - [x] 7.2 Implement resource spawning in `LootSystem`
    - Extend `runSpawnTurn`: roll once per Raw_Resource (steel, bronze, lead, aluminum, copper, uranium, gasoline) only when `mineCount(n, res) >= 1` (mines in `n.improvements`); spawn one claimable loot with the computed quantity; per-turn limit reset at turn start.
    - _Requirements: 6.1–6.5, 6.7_

- [x] 8. Loot claiming, expiry, and visibility
  - [x] 8.1 Write claim atomicity and expiry property tests (tests-first)
    - **Property 9: Loot claim atomicity and routing** — own-territory claim removes the loot and grants (1 key/chest to matching inventory; full quantity for resources) both-or-neither; double claim impossible; foreign/expired/missing loot rejected with map and inventory unchanged. **Validates: Requirements 5.4, 5.8, 6.8, 6.9, 7.2, 7.3, 7.4, 7.5**
    - **Property 10: 168-turn expiry** — loot spawned turn T claimable through T+167, removed with no grant at end of T+168. **Validates: Requirements 5.5, 6.6**
  - [x] 8.2 Implement `claim` and `expireLoot`
    - Grant-then-delete-then-persist ordering in a single synchronous section; ownership check (`state.territories[key].ownerId == n.id`); `expireLoot(world)` sweep at end of each Game_Turn removing `state.day − spawnTurn >= 168`.
    - Wire the `map:claimLoot {lootId}` action route; rejection reasons: "not your territory", "loot is no longer available".
    - _Requirements: 5.4, 5.5, 5.8, 6.6, 6.8, 6.9, 7.1–7.5_
    - [ ]* 8.3 Write unit tests for expiry boundary and double-claim rejection
      - Loot on turn T present through T+167, gone after T+168; claim after expiry shows the error and leaves the stockpile unchanged. **Validates: Requirements 5.5, 6.9**

- [x] 9. AI map behavior (`server/ai-manager.js`)
  - [x] 9.1 Write AI map-tick property tests (tests-first)
    - **Property 12: AI same-rules and per-turn limits** — AI claims at most 1 adjacent unclaimed territory per turn, 0 when none adjacent; buys land only when its own balance covers the price (never externally funded); claims own loot through the identical `claimLoot` code path; zone types drawn from its queue front under player mechanics. **Validates: Requirements 9.1, 9.3, 9.5, 9.7, 9.8**
    - Unit examples: buy-then-claim ordering; no-adjacent 0-claim turn; personality-weighted queue fill over the 5 types.
  - [x] 9.2 Implement `AIManager.mapTick` and queue personality fill
    - Integration points: rewrite the `develop` push (~lines 398–401, gated by `this._needsLand(n)` ~line 1554) to buy land via the existing develop quote path when `unplacedBlocks == 0 && money >= price`, and the territory-claim block (~lines 608–612) to route through `worldMap.claim` / `worldZones` / `worldLoot`.
    - `mapTick(world, id)`: buy land (100 miles per purchase, same block accounting as players) → claim at most 1 adjacent unclaimed tile → claim all own-territory loot via `worldLoot.claim`.
    - `fillQueueFromPersonality(n)`: personality weights over the 5 zone types; all mechanics identical to players (same-rules invariant); world creation seeds each AI nation with exactly 1 initial territory + the same 1 free relocation.
    - AI territories render with no visual distinction from player ownership (data parity; verified in Task 10).
    - _Requirements: 9.1–9.8_

- [ ] 10. Canvas map renderer + three zoom levels (`ui/live/map-render.js`, `ui/live/game.js`)
  - [~] 10.1 Implement the `MapRenderer` core
    - `mount(container, state)`, `setLevel('nation' | 'surrounding' | 'world')`, `syncState(serverState)`, `onTileClick`/`onLootClick`/`onNationClick`, `destroy()`.
    - Three composite canvas layers (terrain offscreen per visible extent with dirty-rect redraw; overlay for zones/ownership/loot/filters; HUD every frame).
    - Chunk-bucketed viewport culling (`floor(x/64), floor(y/64)` → key lists) so culling is O(visible chunks).
    - Camera transform + hit-testing (click → world coords → chunk → tile key; loot bounding boxes).
    - Zone palette: Industrial `#f59e0b`, Residential `#22c55e`, Commercial `#3b82f6`, Military `#ef4444`, Conservation `#10b981`.
    - _Requirements: 2.1, 2.7, 12.2 (frame budget mechanism)_
  - [~] 10.2 Implement the three Map_Levels in `mapPage()`
    - Fill the Task 1.5 shell in `ui/live/game.js` `mapPage()` (~line 2779); no `data-map-tile` DOM grid at any level (Req 2.1).
    - User Nation Level: camera fit to user's territories; own-tile click → 5-type zone picker; live share percentages updated within 1 s of any change, summing to 100% (rounded to nearest whole percent); queue editor with 5 position-numbered slots (position 1 fires next), individually editable including repeats; color-coded share thresholds (> 33 boost, < 10 penalty, 10–33 neutral).
    - Surrounding Area Level: full-extent pan/zoom; other-nation tiles open existing `window.MapModals` flows (view profile, message, declare war, propose treaty) via re-bound `mapToggleType`/`mapToggleTarget`; own-territory loot shows a claim affordance invoking `map:claimLoot`.
    - World Level: whole `mapExtent` in one view; legend identifying all element categories with per-category show/hide filters that omit filtered elements.
    - Keyboard navigation: arrows move focus between elements, `+`/`-` zoom, drag/WASD pan, `F` cycles filters, `L` toggles legend; every handler exception-guarded, logged to the Error_Monitor, renderer stays operable.
    - _Requirements: 2.1–2.6, 3.14 UI, 4.5, 4.6, 7.1, 12.6_
    - [ ]* 10.3 Write renderer unit tests
      - Zone-assignment per type and color coding; neighbor interactions invoking MapModals; legend and filter show/hide; keyboard navigation; LOD step-down when average frame time exceeds 16 ms; syncState drops stale elements and adds new ones.
      - _Requirements: 2.2–2.6, 2.8_
  - [~] 10.4 Implement LOD and performance safeguards
    - World Level (or > ~2,000 visible tiles): flat rectangles, no borders/labels/loot icons; loot icons only at Surrounding Level; zone detail only at Nation Level. Sliding-window average frame time over 16 ms steps LOD down (drop borders → drop loot icons → 1-in-N sampling) until within budget.
    - _Requirements: 2.7, 12.2_

- [ ] 11. State sync and persistence
  - [~] 11.1 Write persistence round-trip tests (tests-first)
    - **Property 4 coverage (server side)** — full save/load round trip of `state.territories`, `mapExtent`, `state.mapLoot`, `n.zoneQueue`, `n.zonePending`, `n.freeRelocation`; double migration idempotence (Property 13 re-run against the persisted artifact). **Validates: Requirements 3.4, 4.4, 11.1, 11.4**
  - [~] 11.2 Implement ViewManager publish and save/load
    - ViewManager (`server/world-view.js` / `world-core.js` refresh) publishes territories, zones, Zone_Queues, loot, extent, relocation counters; `map-render.js` reconciles within the refresh tick (< 2 s target): stale elements dropped, new added; server-side state is the sole authoritative source.
    - Serialize/restore through the existing world save mechanism; `normalizeQueue` backfills on load; updated map state reaches the client within 5 s after any Game_Turn or player map action.
    - _Requirements: 2.8, 3.4, 4.4, 11.6_

- [~] 12. Checkpoint — full system integration
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. End-to-end regression, bug sweep, and performance gate
  - [~] 13.1 Build the performance harness
    - Drive a 10,000-tile world through a 60-second scripted pan-and-zoom session: assert 95% frames < 16 ms, 100% < 100 ms, input response < 100 ms, LOD fallback engages when over budget. **Validates: Requirements 2.7, 12.2**
  - [~] 13.2 Run the full regression suite and invalid-action sweep
    - Map_Level navigation, zone assignment, loot claiming, relocation, invalid-action rejection (unowned tile, non-adjacent claim, insufficient land blocks, expired loot) — 100% pass, zero unhandled errors logged; rejection reaches the client within 2 s and displays within 2 s of receipt; server validates every map action (claim, zone change, loot claim, relocation) before applying state.
    - Startup smoke: zero runtime errors, zero uncaught module-resolution failures, zero console warnings referencing legacy modules, over one full map page load.
    - _Requirements: 10.4, 12.1, 12.3, 12.4, 12.5_
  - [~] 13.3 Final bug sweep
    - 0-territory nation (all shares 0%, queue editable, no errors); luck 0 (no key/chest spawns); mineCount 0 (no resource roll); relocation onto a just-claimed target; double claim of the same loot; save migration of unmigratable rows (no crash, report marked, non-map data intact).
    - _Requirements: 4.7, 5.7, 6.7, 8.6, 10.6_

- [~] 14. Final checkpoint — all tests and performance bars green
  - Ensure all tests pass (property, unit, integration, performance, regression) with zero unhandled errors, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test sub-tasks and can be skipped for a faster MVP; all core implementation sub-tasks are required.
- Phases 1 (1.1–1.6) must land as one unit: `server/world-claim.js` deletion and the new `world-map.js` claim path ship together so the server boots at checkpoint 2.
- Each sub-task references specific requirements for traceability; property tests reference the design's Correctness Properties 1–14 by number.
- The implementation language is JavaScript (Node server modules, browser client), matching the design's concrete module layout.
- Checkpoints 2, 12, and 14 are user-interactive breaks; treat them as gating, not optional.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4", "1.5"] },
    { "id": 3, "tasks": ["1.6", "3.1"] },
    { "id": 4, "tasks": ["3.2", "5.1"] },
    { "id": 5, "tasks": ["4.1", "5.2", "6.1"] },
    { "id": 6, "tasks": ["4.2", "6.2", "7.1"] },
    { "id": 7, "tasks": ["7.2", "8.1", "9.1"] },
    { "id": 8, "tasks": ["8.2", "9.2"] },
    { "id": 9, "tasks": ["8.3", "10.1"] },
    { "id": 10, "tasks": ["10.2"] },
    { "id": 11, "tasks": ["10.3", "10.4", "11.1"] },
    { "id": 12, "tasks": ["11.2"] },
    { "id": 13, "tasks": ["13.1", "13.3"] },
    { "id": 14, "tasks": ["13.2"] }
  ]
}
```
