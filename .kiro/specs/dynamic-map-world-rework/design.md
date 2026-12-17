# Design Document â€” Dynamic Map World Rework

## Overview

This rework replaces the fixed 51Ã—51 DOM-button map with a server-authoritative, sparse, unbounded world map rendered on a 2D canvas at three zoom levels. It introduces a five-type zone system with a persisted five-slot zone queue and threshold-based zone modifiers, per-turn map loot (keys, chests, raw resources), nation relocation, AI map behavior under identical rules, complete removal of the legacy `map/` system, and migration of legacy saves into the new state.

All gameplay-affecting state lives on the server. The client (`ui/live/map-render.js`) is a pure renderer of server state plus an input surface; every action (claim, zone change, queue edit, loot claim, relocation) is validated and applied server-side and synced back through the existing ViewManager/refresh pipeline.

## Goals / Non-Goals

**Goals**

- Unbounded sparse world map with the Empty_Claimable_Floor invariant (claimable â‰¥ max(10,000, 5 Ã— claimed)) maintained at every observable state transition.
- Canvas renderer at three Map_Levels meeting the frame-budget bar (95% frames < 16 ms at 10,000+ tiles).
- Five zone types with a five-slot Zone_Queue, live share percentages, and post-calculation boost/penalty modifiers (> 33% / < 10%).
- Per-turn map loot spawning exactly per the specified formulas, 168-turn expiry, atomic claiming.
- Relocation: 1 free after initial claim, then exactly 1 Move_Token; full land-block refund; target-anywhere.
- AI nations buying land and claiming adjacent tiles under the same rules as players, seeded with one initial territory.
- Deletion of `map/`, `server/world-claim.js`, and all references; migration of legacy 51Ã—51 saves with zero nation/territory loss.

**Non-Goals**

- Changing the land-block economy beyond map placement (1 block per 100 land stays).
- Changing World Bank mechanics unrelated to territory (currency rates, loans, resource buy/sell stay).
- New nation/alliance interaction modals â€” the existing `window.MapModals` flows are reused.
- Fog-of-war or per-player map visibility; all territories are visible to all viewers (existing behavior).

## Architecture

```mermaid
graph TD
  subgraph Server
    W[server/world.js<br/>World, day loop, processTurn]
    WM[server/world-map.js<br/>sparse territories, expansion,<br/>claim/abandon, migration]
    WZ[server/world-zones.js<br/>zone assignment, queue,<br/>share %, modifiers]
    WL[server/world-map-loot.js<br/>spawn rolls, expiry, claim]
    WO[server/world-move.js<br/>relocation, free move,<br/>Move_Token]
    AIM[server/ai-manager.js<br/>land purchase, adjacent claim,<br/>loot claim, queue fill]
    WB[server/world-building.js<br/>land purchase action<br/>develop]
    WV[server/world-view.js / world-core.js<br/>refresh, ViewManager sync]
  end
  subgraph Client
    G[ui/live/game.js<br/>mapPage shell, actions,<br/>MapModals]
    MR[ui/live/map-render.js<br/>Canvas_Renderer,<br/>3 levels, LOD, filters]
  end
  W --> WM & WZ & WL & WO & AIM
  AIM --> WM & WL & WZ
  WB --> WM
  WV --> MR
  G <-->|map actions / server state| W
```

**Module responsibilities**

| Module | Owns |
|---|---|
| `server/world-map.js` | `state.territories` sparse map, `state.mapExtent`, claim/abandon/adjacency, expansion generation, legacy migration entry point |
| `server/world-zones.js` | `n.zoneQueue`, `n.zonePending`, zone assignment validation, share computation, modifier computation, turn-start staging application |
| `server/world-map-loot.js` | `state.mapLoot`, per-turn spawn rolls, 168-turn expiry sweep, claim (atomic grant routing) |
| `server/world-move.js` | free-relocation counter, Move_Token consumption, relocation transaction |
| `server/ai-manager.js` (extended) | AI land purchase, adjacent claim, loot claim, personality-weighted queue fill |
| `ui/live/map-render.js` | canvas rendering, viewport culling, LOD, hit-testing, filters, legend, keyboard nav |

**Integration points in existing code**

- `server/world.js` â€” day-advance loop (around line 1100): after each nation's `processTurn(r)` (around line 1170) and after the AI tick, call `worldZones.applyStagedModifiers(r)`, `worldLoot.runSpawnTurn(world, r, n)`, `worldLoot.expireLoot(world)`. The zone modifiers are applied **after** all other stat calculations within `processTurn` (see Zone Modifier Pipeline).
- `server/world-claim.js` is deleted; `server/world.js`'s import of it is replaced by `require('./world-map')`. The claim action route (currently in the legacy claim module) moves to `world-map.js` as `MapSystem.claim(world, r, x, y)`.
- `server/ai-manager.js` â€” the existing `develop` push (line ~398â€“401, gated by `this._needsLand(n)`, line ~1554) and the territory-claim block (line ~608â€“612) are rewritten to route through `world-map.js`/`world-zones.js`/`world-map-loot.js`.
- `ui/live/game.js` â€” `mapPage()` (line ~2779) is reduced to a shell that mounts `map-render.js`'s canvas; the `data-map-tile` DOM grid, the 51Ã—51 `Array.from({length: 51*51})` loop (line ~2807), `mapZoom` 16â€“40 px state, and the `data-map-tile` click handler (line ~3747) are removed. `mapToggleType`/`mapToggleTarget` and `window.MapModals` flows are preserved and re-bound to canvas hit-testing.
- Land purchase stays in `server/world-building.js`/nation develop action; `world-map.js` enforces `n.territories.length < n.mapBlocks` on claim (same rule as legacy `world-claim.js` line 28).

## Components and Interfaces

### world-map.js (MapSystem)

```js
class MapSystem {
  claim(world, r, x, y)              // validated, expansion-safe claim
  abandon(world, r, x, y)            // release to claimable
  isGenerated(state, x, y)
  ensureFloor(state, claimedDelta)   // ring expansion, throws MapGenerationError
  claimableCount(state)              // derived: generatedCount - owned
  migrateLegacySave(world, state)    // returns migration report
  serializeState(state) / restoreState(saved)
}
```

### world-zones.js (ZoneSystem)

```js
class ZoneSystem {
  setZone(world, r, x, y, zone)      // validates 5 types, stages in n.zonePending
  editQueue(world, r, slots[5])      // any valid combination
  consumeQueueHead(n)                // shift + Conservation refill, length 5
  normalizeQueue(n)                  // backfill to 5 slots on load
  share(n, type)                     // trunc2 percentage
  zoneModifier(n, type)              // boost / penalty / neutral per thresholds
  applyStagedModifiers(world, r)     // end-of-turn application, after all stat calcs
  nationPopulation(n)                // Residential-only sum
}
```

### world-map-loot.js (LootSystem)

```js
class LootSystem {
  runSpawnTurn(world, r, n)          // key/chest + raw resource rolls
  expireLoot(world)                  // 168-turn sweep, end of turn
  claim(world, r, lootId)            // atomic grant routing
  lootOn(key, ownerId)               // lookup for relocation cleanup
}
```

### world-move.js (MoveSystem)

```js
class MoveSystem {
  relocate(world, r, x, y)           // free-move / token / reject
  consumeMoveToken(n, count)         // integrates market-elite-tokens balance
}
```

### ai-manager.js extensions

```js
AIManager.mapTick(world, id)          // buy-land (develop quote), adjacent claim, loot claim
AIManager.fillQueueFromPersonality(n) // weights over 5 zone types
```

### ui/live/map-render.js (Canvas_Renderer)

```js
MapRenderer.mount(container, state)    // canvas layers
MapRenderer.setLevel(level)            // 'nation' | 'surrounding' | 'world'
MapRenderer.syncState(serverState)     // reconcile, < 2s target
MapRenderer.onTileClick(cb) / onLootClick(cb) / onNationClick(cb)
MapRenderer.destroy()
```

Interfaces between components: `world.js` owns construction order (MapSystem â†’ ZoneSystem â†’ LootSystem â†’ MoveSystem â†’ AIManager) and calls the turn hooks; UI reads server state via the existing ViewManager refresh and dispatches the `map:*` actions through the existing form-action route; all modules mutate only `world.state`/nation fields listed in Data Models, never client state.

## Data Models

### Server state shape

```js
world.state = {
  // Sparse territory map: key "x,y" -> territory record. Absent key = not generated.
  // A generated, unclaimed tile is represented by the key's presence in
  // state.generatedBounds? No â€” generated-ness is derived from mapExtent (below).
  territories: {
    // only OWNED territories have entries; a key present = owned
    // (claimable tiles are derived: generated && !owned)
  },
  mapExtent: {
    // generated-bounds of the world: the axis-aligned rectangle of generated tiles
    minX, minY, maxX, maxY,   // integers, grow outward only
    generatedCount,            // number of generated tiles (owned + claimable)
  },
  mapLoot: {
    // key "x,y" or "x,y|type" -> loot record; multiple loots on one tile allowed
    "<x>,<y>#<lootId>": {
      lootId,        // unique per spawn
      type,          // 'key1'..'key4' | 'chest1'..'chest4' | raw resource name
      category,      // 'key' | 'chest' | 'resource'
      resource,      // raw resource name or null
      quantity,      // 1 for key/chest; spawned amount for resources
      ownerId,       // nation that owns the underlying territory at spawn
      x, y,
      spawnTurn,     // world.state.day at spawn
    },
  },
  mapMigration: { version, report: [...], appliedAt },
  // nations gain:
  // n.zoneQueue:  ['Conservation','Conservation',...]  // exactly 5 strings
  // n.zonePending: { "x,y": zoneType, ... }            // staged zone changes awaiting next turn
  // n.zoneShares:  { Industrial: 12.5, ... }            // computed cache, not authoritative
  // n.freeRelocation: 0 | 1
  // n.moveTokens consumed via existing token balance (market-elite-tokens system)
  // n.territories: string[] of "x,y" (kept for compatibility with block accounting)
  // n.mapBlocks: number (unchanged meaning)
}
```

**Claimable count** is derived: `claimable = mapExtent.generatedCount âˆ’ Object.keys(state.territories).length`. This makes the Empty_Claimable_Floor a checkable derived invariant.

### Persistence

- Saved through the existing world save mechanism (`saveWorldBank`-style serialization of `world.state`). New fields serialize naturally as plain objects.
- `n.zoneQueue` and `n.zonePending` persist on the nation record (existing `saveNation` in `core/data-persistence.js`); on load, `world-zones.js` `normalizeQueue(n)` appends `Conservation` until length 5 (Requirement 4.2).
- `state.mapLoot` entries are small; a JSON dump of the sparse map is proportional to loot count, not world size.

### Migration mapping (legacy â†’ new)

| Legacy | New |
|---|---|
| `state.territories["x,y"] = nationId` over 51Ã—51 grid | same key/value into sparse `state.territories`, plus `mapExtent` set to cover legacy bounds and expanded until floor holds |
| per-tile terrain data (deleted) | dropped; Conservation zone assigned to every migrated territory |
| none | `n.zoneQueue = ['Conservation' Ã— 5]`, `n.zonePending = {}` |
| none | `n.freeRelocation = 0` for migrated nations (Requirement 11.3) |
| land block counts | carried over unchanged; unplaced = `mapBlocks âˆ’ territories.length` (Requirement 10.5b) |

Migration is idempotent: keyed by `state.mapMigration.version`; a second run on an already-migrated save is a no-op returning the same state (Requirement 11.4).

## Expansion Algorithm (world-map.js)

Generation is chunked ring expansion around the current `mapExtent` bounds:

```
function ensureFloor(state, claimedDelta = 0):
  claimed = countOwned(state)
  floor   = max(10000, 5 * (claimed + claimedDelta))
  while (state.mapExtent.generatedCount - claimed - claimedDelta < floor):
    growRing(state, CHUNK)        // e.g. CHUNK = 256 tiles per batch
  if generatedCount still short:  // generation failure guard
    throw MapGenerationError     // caller rejects claim, state unchanged

function growRing(state, chunk):
  // Expand the axis-aligned generated rectangle by one tile of "thickness"
  // on one side (round-robin N/E/S/W), creating entries for all tiles on
  // the new edge that fall inside the new bounds. Contiguity is guaranteed
  // because every new tile shares an edge with a previously generated tile.
  // Coordinate magnitudes bounded only by Number.MAX_SAFE_INTEGER;
  // storage stays O(generated tiles), never O(extent area).
  side = state.mapExtent.nextSide
  emit tiles on that side up to chunk budget
  update mapExtent.min/max, generatedCount, nextSide = rotate(side)
```

Claim path (atomic, in a single synchronous section guarded by the existing `server/lock.js` where available):

```
function claim(world, r, x, y):
  key = "x,y"
  if !isGenerated(state, x, y): markGenerationPending; ensureFloor(state, +1) covers it
  if state.territories[key]: reject "already claimed"
  if r.nation.territories.length >= r.nation.mapBlocks: reject "insufficient land blocks"
  if n.territories.length and no owned neighbor: reject "must touch your nation"
  try:
    stateBefore = snapshot(mapExtent, territories, mapBlocks, mapLoot-relevant fields)
    ensureFloor(state, +1)          // MUST run BEFORE completing claim (Req 1.3)
  catch MapGenerationError:
    restore(stateBefore); reject "claim could not be completed"   // Req 1.4
  zone = worldZones.consumeQueueHead(n)           // Req 3.3
  state.territories[key] = { ownerId: n.id, zone, claimedTurn: state.day }
  n.territories.push(key)
  if n.territories.length == 1 and !n.freeRelocationGranted:
    n.freeRelocation = 1                          // Req 8.1 (exactly once, ever)
  refresh(r)
```

World creation: `ensureFloor(state)` from an empty extent generates the initial 10,000+ claimable tiles centered at (0,0) before any player action (Requirement 1.2).

## API / Action Surface

All actions ride the existing action-dispatch route used by `ui/live/game.js` (`data-*` form posts handled server-side), each validated server-side first (Requirement 12.3):

| Action | Handler | Notes |
|---|---|---|
| `map:claim` `{x, y}` | `worldMap.claim` | adjacency + block + floor expansion |
| `map:setZone` `{x, y, zone}` | `worldZones.setZone` | validates 5 types; stages via `zonePending`; never consumes queue (Req 3.14, 3.15) |
| `map:editZoneQueue` `{slots: [z1..z5]}` | `worldZones.editQueue` | any of 5^5 combos valid (Req 4.1) |
| `map:claimLoot` `{lootId}` | `worldLoot.claim` | ownership + existence + expiry check; atomic grant (Req 7.3) |
| `map:moveNation` `{x, y}` | `worldMove.relocate` | target unclaimed; free-move or token |
| `map:buyLand` | existing develop action | unchanged; feeds `mapBlocks` |
| (internal) turn hooks | `worldZones.applyStaged`, `worldLoot.runSpawnTurn`, `worldLoot.expireLoot`, `aiManager.mapTick` | called from `world.js` day loop |

AI hooks (Requirement 9): `aiManager.mapTick(world, id)` called in the AI turn slot â€” buys land via the existing `develop` quote path when `unplacedBlocks == 0 && money >= price` (Req 9.2), then claims at most 1 adjacent unclaimed tile (Req 9.3), claims own loot (Req 9.5), fills queue slots by personality weights (Req 9.8). All land and claims go through the same `worldMap.claim` code path as players (same-rules invariant).

## Zone Queue and Modifier Pipeline (world-zones.js)

**Queue shift** (Requirements 3.3, 4.3):

```
function consumeQueueHead(n):
  zone = n.zoneQueue.shift()          // front fires on next claim (position 1)
  n.zoneQueue.push('Conservation')     // length invariant: always exactly 5
  return zone
```

**Zone share** (Req 3.5): `share(n, type) = trunc2((count(n, type) / total(n)) * 100)`, only for `total >= 1`.

**Modifier pipeline** (Req 3.6â€“3.8, 3.14): in `world.js processTurn(r)`, after `r.resourceSystem.processTurn`, disease, crime, happiness, income, tax, military-efficiency, and pollution calculations complete (i.e., after all other efficiency/effect math):

```
function applyZoneModifiers(r, n):
  // staged changes take effect at the START of this turn's application
  for [key, zone] of n.zonePending: territory(key).zone = zone
  n.zonePending = {}
  for type of ZONE_TYPES:
    s = share(n, type)
    if s > 33:      mod = BOOST[type]     // e.g. +15% on affected stats
    elif s < 10:    mod = PENALTY[type]   // e.g. âˆ’10% on affected stats
    else:           mod = 1.0             // neutral [10, 33] inclusive
    applyMultiplier(n, type, mod)  // multiplies the already-computed stat
```

Affected stats per type: Industrial â†’ raw resource production, manufactured stage transitions, pollution (Req 3.9); Residential â†’ population density, happiness, crime, disease; citizens reside only in Residential territories (Req 3.10, 3.16); Commercial â†’ citizen income and tax rates (Req 3.11); Military â†’ military unit efficiency (Req 3.12); Conservation â†’ environment, happiness, pollution (Req 3.13). A player-initiated `setZone` during turn T writes to `n.zonePending`; the write applies after turn T+1's stat calculations complete, so effects start turn T+2's basis (deferral, Req 3.14).

**Population rule** (Req 3.16): `nationPopulation(n) = sum(population of Residential territories)`; a pure function over `state.territories` zone fields, replacing any legacy per-tile growth path.

## Loot Lifecycle (world-map-loot.js)

**Spawn (per Game_Turn, per nation)** â€” keys/chests (Req 5):

```
terrLevel = floor(n.territories.length / 5)
luck      = r.player.getSkillValue('luck') + equipmentLuckBonus(n)
for type of [key1..key4, chest1..chest4]:
  chance = clamp(terrLevel * luck / DIVISOR[type], 0, 100)   // %, DIVISOR:
  // Key1=10, Key2=250, Key3=500, Key4=1000,
  // Chest1=50, Chest2=250, Chest3=1250, Chest4=6250
  if terrLevel == 0 or luck == 0: chance = 0                  // Req 5.7
  if random(100) < chance:                                     // strict <
    tile = randomChoice(n.territories)
    spawnLoot(tile, type, quantity: 1)                        // max 1 per type/turn (Req 5.2, 5.3)
```

Raw resources (Req 6), rolled only for minerals with `mineCount >= 1` (mines live in `n.improvements`):

```
for res of [steel, bronze, lead, aluminum, copper, uranium, gasoline]:
  mc = mineCount(n, res); if mc == 0: continue                 // Req 6.1, 6.7
  mineStack = mc == 1 ? 10 : 10 * mc + 10                      // mc=5 -> 60 (Req 6.2)
  chance    = clamp((mineStack + luck * terrLevel) / 100, 0, 100)  // % (Req 6.3)
  if random(100) < chance:
    qty = luck + mineStack * terrLevel * randInt(1, 5)         // Req 6.4
    spawnLoot(randomChoice(n.territories), res, quantity: qty, category: 'resource')
```

**Expiry sweep** (Req 5.5, 6.6): at end of each Game_Turn, remove every loot record where `state.day âˆ’ spawnTurn >= 168`; no grant is made. The boundary is checked as `>` 167 subsequent turns, i.e. removed at the end of the 168th subsequent turn.

**Claim** (Req 5.4, 7.3, 7.4):

```
function claimLoot(world, r, lootId):
  loot = findLoot(lootId)
  if !loot or loot.expired: reject "loot no longer available"       // Req 6.9
  if state.territories[loot.key].ownerId != n.id: reject "not your territory"  // Req 5.8, 7.2, 7.5
  // atomic section:
  delete state.mapLoot[lootId]
  if loot.category == 'key':    n.equipment.keys[loot.type] += 1
  elif loot.category == 'chest': n.equipment.chests[loot.type] += 1
  else:                          n.stockpile[loot.resource] += loot.quantity
  // both-or-neither by construction (single synchronous section); a crash between
  // delete and grant is prevented by applying grant first in-memory, then delete,
  // then persisting once â€” order chosen so a failed persist rolls both back.
  refresh(r)
```

AI nations claim loot through the same `claimLoot` (Req 7.6, 9.5).

## Relocation (world-move.js)

```
function relocate(world, r, x, y):
  key = "x,y"
  if !isGeneratedOrGeneratable: ensureFloor covers target
  if state.territories[key]: reject "target claimed by another nation"   // Req 8.6
  if n.freeRelocation == 1:
    n.freeRelocation = 0; tokenCost = 0                                   // Req 8.2
  else if tokenBalance(n) >= 1:
    tokenCost = 1; consumeMoveToken(n, 1)                                 // Req 8.3
  else:
    reject "insufficient Move_Tokens"; no state change                    // Req 8.4
  // transaction:
  for tKey of n.territories:                                              // Req 8.5
    delete state.territories[tKey]        // -> claimable again
    removeLootOn(tKey, ownerId: n.id)     // Req 8.8
  placed = n.territories.length
  n.territories = []
  zone = worldZones.consumeQueueHead(n)                                   // Req 8.7
  state.territories[key] = { ownerId: n.id, zone, claimedTurn: state.day }
  n.territories.push(key)
  // refund identity: unplaced = mapBlocks âˆ’ 1 (owns exactly 1 territory)
  assert n.territories.length == 1
  assert n.mapBlocks - 1 == unplaced(n)
  refresh(r)
```

Free-relocation grant happens exactly once per nation, at the first claim (Req 8.1, 11.3); migrated nations start with 0.

## Rendering Design (ui/live/map-render.js)

**Canvas layers** (one `<canvas>` per layer, composited):

1. `terrain` â€” pre-rendered claimable/owned tile fill to an offscreen canvas per visible extent; redrawn only when ownership/zone changes (dirty-rect).
2. `overlay` â€” zone colors, ownership borders, loot icons, selected-tile highlight, filters applied here.
3. `hud` â€” legend, percentage readouts, coordinates, tooltips; re-drawn every frame, cheap.

**Viewport culling**: only tiles intersecting the current camera rectangle are drawn; the sparse map is bucketed by a chunk index (`floor(x/64), floor(y/64)` â†’ key lists) so culling is O(visible chunks).

**Level-of-detail**: at World Level (or when visible tile count > ~2,000), tiles render as flat colored rectangles without borders, labels, or loot icons; loot icons render at Surrounding Level; zone detail (borders, labels) at User Nation Level. If average frame time over a sliding window exceeds 16 ms, LOD steps down (drop borders â†’ drop loot icons â†’ drop to 1-in-N sampling for out-of-focus tiles) until within budget (Req 2.7, 12.2).

**Map_Levels**:

- *User Nation Level* â€” camera fit to user's owned territories; closest zoom; click own tile â†’ zone-type picker (5 types); live zone-share percentages recomputed from the queue/state and updated on any assignment change (< 1 s, Req 2.3); queue editor with 5 position-numbered slots (Req 4.5, 4.6).
- *Surrounding Area Level* â€” pannable/zoomable across full `mapExtent`; clicking other-nation tiles opens the existing `window.MapModals` interactions (view profile, message, declare war, propose treaty, preserved from `mapToggleType`/`mapToggleTarget` flows); own-tile loot shows a claim affordance invoking `map:claimLoot` (Req 2.4).
- *World Level* â€” whole `mapExtent` in one view; legend with per-category show/hide filters (Req 2.5).

**Zone colors**: Industrial `#f59e0b`, Residential `#22c55e`, Commercial `#3b82f6`, Military `#ef4444`, Conservation `#10b981`.

**Hit-testing**: click coordinates â†’ world coordinates via camera transform â†’ chunk lookup â†’ tile key; loot hit-testing uses the same transform against visible loot icon bounding boxes.

**Keyboard navigation**: arrow keys move focus between map elements (tiles/loot in reading order by chunk), `+`/`-` zoom, drag/WASD pan, `F` cycles filters, `L` toggles legend (Req 2.6). All handlers wrapped in try/catch that logs to the Error_Monitor and keeps the renderer operable (Req 12.6).

**State sync**: ViewManager pushes server state diffs; `map-render.js` reconciles within the existing refresh tick (target < 2 s, Req 2.8): stale elements (ownership removed, loot gone) are dropped; new elements added.

## Error Handling

- Every action handler validates before mutating; on rejection it returns `{ok: false, reason, actionType}` identifying the tile/resource deficiency (Req 12.4) and leaves `state.territories`, `n.zoneQueue`, `n.zonePending`, `state.mapLoot`, relocation counters byte-identical (no partial writes; mutations happen only after all checks in the synchronous section).
- Expansion failure (`MapGenerationError`) aborts the claim and restores the pre-attempt snapshot (Req 1.4).
- Migration failure: abort load, no partial `World_Map` write, original save untouched (Req 1.7, 11.5); unmigratable territory rows are marked in the migration report while non-map data loads unchanged (Req 10.6).
- Client: every render/input path is exception-guarded; on error the canvas keeps the last good frame and HUD shows an inline error; the Error_Monitor records timestamp + triggering interaction.
- Expired/double-claimed loot returns "loot is no longer available" without inventory change (Req 6.9, 7.5).

## Legacy Removal Plan

1. Create `server/world-map.js` with claim/abandon/migration; switch `server/world.js` import from `./world-claim` to `./world-map`; delete `server/world-claim.js`.
2. Delete the `map/` directory (`map-data.js`, `territory-manager.js`, `map-interaction.js`, `enhanced-map-renderer.js`, `map-renderer.js`, `map-integration.js`, `map-ui-collapsible.js`, `map-ui-styles.css`, `Filters/`).
3. Remove all references: `index.html` script tags for map files; requires/globals in `server.js`, `core/game-engine.js`, `ui/live/game.js`; symbol sweep for `MapIntegration`, `EnhancedMapRenderer`, `MapRenderer`, `GridMap`, `TerritoryManager`, `generateTileResources`, `calculateTerritoryPurchaseCost`, `recordTerritoryPurchase` (Req 10.1â€“10.3).
4. Preserve World Bank currency rates, loans, resource buy/sell in `world-currency.js`/`world-market.js` (untouched except removing territory-tax hooks).
5. Migration runs on first load of a legacy save (see Data Models); report produced per Req 10.5c.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a systemâ€”essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Empty_Claimable_Floor invariant
*For any* sequence of world state transitions (creation, claim, abandon, relocation, save/load), the claimable tile count is â‰¥ max(10,000, 5 Ã— claimed) at every observable state, and a claim that would break the floor completes only after expansion restores it.
**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Sparse storage proportionality
*For any* world with T territories (owned + generated), total map storage is proportional to T regardless of coordinate magnitudes (entries exist only for generated tiles; absent coordinates cost nothing).
**Validates: Requirements 1.5**

### Property 3: Queue-shift identity
*For any* nation and zone queue q of exactly 5 valid zone types, claiming a territory consumes q's head, appends Conservation, and leaves length exactly 5; consuming 5 claims returns the queue to a state where all remaining original slots have shifted forward by one and the tail is Conservation-filled.
**Validates: Requirements 3.3, 4.3**

### Property 4: Queue persistence round trip
*For any* zone queue state, serialize â†’ deserialize (restart) yields the identical 5-slot order and contents, and backfill of short queues appends only Conservation slots.
**Validates: Requirements 3.4, 4.2, 4.4**

### Property 5: Zone share and threshold mapping
*For any* nation with â‰¥ 1 territory, each zone share equals trunc2(count/total Ã— 100), the five shares sum to 100% (Â± rounding at 2dp), share 0% for all types when the nation owns 0 territories, and the modifier is boost iff share > 33, penalty iff share < 10, neutral otherwise.
**Validates: Requirements 3.5, 3.6, 3.7, 3.8, 3.16, 4.6, 4.7**

### Property 6: Zone validation and staging
*For any* zone-change request, a type outside the five valid types is rejected with the territory's assignment unchanged; a valid change is staged, does not consume the queue, and its modifier effect is not applied until after the next Game_Turn's calculations complete.
**Validates: Requirements 3.14, 3.15, 4.1**

### Property 7: Key/chest spawn chance purity
*For any* nation and turn, each key/chest spawn chance equals clamp(terrLevel Ã— luck / divisor, 0, 100) with the specified divisors, depends on no other input (identical terrLevel + luck â‡’ identical chances), and is 0% when the nation owns 0 territories or luck is 0; at most one spawn of each type per turn succeeds, all 8 may fire the same turn, each placing exactly 1 item on exactly 1 own territory.
**Validates: Requirements 5.1, 5.2, 5.3, 5.6, 5.7**

### Property 8: Raw resource spawn formula
*For any* nation, resource with mineCount mc â‰¥ 1: Mine_Stack = 10 if mc = 1 else 10Â·mc + 10; chance = clamp((Mine_Stack + luckÂ·terrLevel)/100, 0, 100); a successful spawn grants quantity luck + Mine_StackÂ·terrLevelÂ·randInt(1,5); no roll or spawn ever occurs for mc = 0; at most one loot set per resource per turn.
**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.7**

### Property 9: Loot claim atomicity and routing
*For any* successful loot claim on an own territory, the loot is removed from the map and the grant (1 key/chest to the matching inventory; full spawned quantity for raw resources) is applied or neither is; a second claim of the same loot is impossible; claims on non-owned, expired, or missing loot are rejected with map and inventory unchanged.
**Validates: Requirements 5.4, 5.8, 6.8, 6.9, 7.2, 7.3, 7.4, 7.5**

### Property 10: 168-turn expiry
*For any* map loot spawned on turn T, it remains claimable through turn T+167 and is removed with no grant at the end of turn T+168.
**Validates: Requirements 5.5, 6.6**

### Property 11: Relocation transaction
*For any* completed relocation: the nation owns exactly 1 territory, all prior territories are claimable again, unplaced land blocks = mapBlocks âˆ’ 1, the new territory's zone came from the queue head (queue consumed per the shift identity), all the mover's loot on abandoned territories is removed, the cost is 0 tokens when the free move is available (and it becomes used) or exactly 1 Move_Token otherwise with no other deduction; a claimed target or missing token rejects with no state change; the free relocation is granted exactly once per nation, at the initial claim.
**Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8**

### Property 12: AI same-rules and per-turn limits
*For any* AI nation and turn: it claims at most 1 adjacent unclaimed territory, buys land only when its own balance covers the price (never externally funded), claims its own loot through the identical claim code path, and draws zone types from its queue front under the same mechanics as players.
**Validates: Requirements 9.1, 9.3, 9.5, 9.7, 9.8**

### Property 13: Migration preservation and idempotence
*For any* legacy save: post-migration nation set (ids, territory counts, land block totals) equals the pre-migration set, every migrated territory is Conservation with a 5-Conservation queue and 0 free relocations, and a second migration performs no changes and returns the same state.
**Validates: Requirements 1.6, 10.5, 11.1, 11.2, 11.3, 11.4**

### Property 14: Invalid-action state preservation
*For any* invalid map action (unowned tile, non-adjacent claim, insufficient land blocks, expired/foreign loot, invalid zone type, claimed relocation target), the entire map state (territories, zones, Zone_Queue, Map_Loot, relocation counters) is unchanged and a rejection identifying the action type and reason is returned.
**Validates: Requirements 1.4, 3.15, 5.8, 6.9, 7.5, 8.4, 8.6, 12.4**

## Testing Strategy

**Property-based tests** (library: `fast-check` for Node; minimum 100 iterations per property; each test tagged `**Feature: dynamic-map-world-rework, Property {number}: {property text}**`): implement Properties 1â€“14 above as fast-check properties over generators for worlds, nations, queues, luck/territory counts, mine counts, and action sequences. Pure logic (formulas, queue, share, migration mapping) is tested directly; state-transition properties run against an in-memory World instance with dice/PRNG injected for determinism.

**Unit / example tests**: UI zone-assignment per type and color coding; Surrounding-Area neighbor interactions (view/message/war/treaty via MapModals); World Level legend and filters; keyboard navigation; queue editor with repeated types; AI turn examples (buy-then-claim, no-adjacent 0-claim); world creation generates â‰¥ 10,000 claimable.

**Edge-case tests**: 0-territory nation (all shares 0%, queue editable); luck 0 (no key/chest spawns); mineCount 0 (no resource roll); migration of unmigratable rows (no crash, report marked, non-map data intact); double migration; relocation onto a just-claimed target.

**Integration tests**: full turn pipeline with zone modifiers applied after all other stat calculations (verify ordering by asserting pre-modifier stats are unchanged by the modifier stage for neutral nations); server-action validation round trips; state sync within 2 s; startup with zero errors after legacy deletion (smoke); test suite runs for the four new server modules with no test importing `map/` (Req 10.7).

**Performance tests**: canvas benchmark harness driving a 10,000-tile world through a 60-second scripted pan-and-zoom session, asserting 95% frames < 16 ms, 100% < 100 ms, input response < 100 ms, and LOD fallback engaging when over budget.

**Regression suite**: Map_Level navigation, zone assignment, loot claiming, relocation, and invalid-action rejection must pass 100% with zero unhandled errors (Req 12.5).

## Implementation Risks

- **Turn-loop ordering**: zone modifiers must run after every other stat calc; risk of a later module overwriting them. Mitigation: apply in a final, dedicated stage at the end of `processTurn` and assert in tests that no subsequent mutation touches modified stats.
- **Expansion cost at scale**: a claim near the floor triggering a 10,000-tile ring growth could stall the turn. Mitigation: chunked growth (256/batch) with budget amortization; floor is checked before claim so worst case is bounded.
- **Canvas performance at 10k tiles**: mitigated by chunked culling, layered dirty-rect rendering, and automatic LOD; the performance harness gates the bar.
- **Migration data loss**: mitigated by count-preservation property, no-partial-write abort, and idempotence test; original save never overwritten on failure.
- **Reference sweep misses**: a leftover `require('./map/...')` breaks startup; mitigated by an automated grep test in the suite (Req 10.3) and startup smoke test.
- **AI economy distortion**: AI buying land only with its own balance could starve expansion; acceptable per the same-rules invariant, tuned via personality weights only.

