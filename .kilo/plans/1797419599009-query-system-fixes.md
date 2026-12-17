# Query System Fixes Plan

## Overview
This plan addresses all issues, bugs, and missing functionality in the query system (`core/query-system.js`, `server/query-routes.js`) and adds user-facing API key management with proper documentation.

---

## Issues Found

### 1. Missing `relics` Domain in FIELD_PERMISSIONS
**Location:** `core/query-system.js` lines 36-249
**Problem:** The relics database exists (`core/databases/relics-database.js`, initialized in `database-manager.js:75`) but there's no `relics` domain in `FIELD_PERMISSIONS`. Users cannot query:
- Active relics (holder nation, relicId, acquiredAtDay, expiresAt, weeksRemaining, weeksTotal)
- Spawn schedule (nextSpawn1At, nextSpawn2At, cycleStartedAt, spawn1Fired, spawn2Fired)
- Last spawned relic ID
- All 31 relic definitions (boosts, categories, icons)

### 2. Missing Fields in Existing Domains

#### Nations Domain (lines 37-75)
Missing:
- `relics` — array of held relics `{ relicId, acquiredAtDay, expiresAt, weeksTotal, weeksRemaining }` → permission: `game_data`
- `relicBoosts` — computed boost flags object → permission: `game_data`
- `military` — detailed military object (beyond `militaryUnits`) → permission: `public`
- `statistics` — detailed statistics object → permission: `game_data`
- `governmentType` — full object → permission: `public`
- `wonderEffects` → permission: `public`
- `resourceWonderEffects` → permission: `game_data`
- `activeResourceBonuses` → permission: `game_data`

#### Alliances Domain (lines 76-121)
Missing:
- `skills` — alliance skills object → permission: `game_data`
- `statistics` — alliance statistics → permission: `game_data`
- `color` — alliance color → permission: `public`
- `acronym` — alliance acronym (already have but need to ensure) → permission: `public`
- `protects` — protected alliance IDs → permission: `game_data`
- `isExtensionOf` — parent alliance IDs → permission: `game_data`
- `treasury` — already marked as `none` (correct)

#### World Domain (lines 212-225)
Missing:
- `nextSpawn1At` — next relic spawn 1 timestamp → permission: `public`
- `nextSpawn2At` — next relic spawn 2 timestamp → permission: `public`
- `cycleStartedAt` — current spawn cycle start → permission: `public`
- `spawn1Fired` — whether spawn 1 fired → permission: `public`
- `spawn2Fired` — whether spawn 2 fired → permission: `public`
- `lastSpawnedRelicId` — ID of last spawned relic → permission: `public`

#### Treaties Domain
Missing nested `parties` fields for full treaty party details.

### 3. Query Parser Bug - Where/Limit/Offset Only Applied to First Domain
**Location:** `core/query-system.js` lines 468-469
```javascript
if (result.domains.length > 0) {
    result.domains[0].filters = filters;  // BUG: Only first domain!
}
```
Same issue for `limit` and `offset` (lines 476-484). Each domain should have its own where/limit/offset.

### 4. getSchema() Bug - Incorrect Field Type Detection
**Location:** `core/query-system.js` line 963
```javascript
type: typeof field === 'string' ? 'string' : 'mixed',  // BUG: 'field' is always the key name (string)
```
Should detect actual type from database schema or field value.

### 5. No User-Facing API Key Management
**Location:** `core/data-integration.js` lines 276-292 has `createApiKey()` but it's not exposed to users.
**Problem:** Users cannot create, view, or revoke API keys in the UI. The Settings tab has no API section.

### 6. No API Documentation in Settings Tab
Users don't know:
- The query API exists
- What they can query (schema)
- That it's **read-only** (cannot mutate game state)
- How to authenticate (API key)
- Rate limits

### 7. Missing Documentation File
No `docs/Query.md` explaining the query system.

---

## Implementation Plan

### Phase 1: Core Query System Fixes

#### Task 1.1: Add `relics` Domain to FIELD_PERMISSIONS
**File:** `core/query-system.js`
Add new domain entry with fields:
```javascript
relics: {
    // Relic definitions (static, all public)
    id: 'public',
    name: 'public',
    category: 'public',
    icon: 'public',
    boost: 'public',
    description: 'public',
    // Active relics
    holderNationId: 'public',
    acquiredAtDay: 'public',
    expiresAt: 'public',
    weeksTotal: 'public',
    weeksRemaining: 'public',
    // Spawn schedule
    nextSpawn1At: 'public',
    nextSpawn2At: 'public',
    cycleStartedAt: 'public',
    spawn1Fired: 'public',
    spawn2Fired: 'public',
    lastSpawnedRelicId: 'public',
    lastSpawnAt: 'public',
},
```

#### Task 1.2: Add Missing Fields to Existing Domains
**File:** `core/query-system.js`
Add fields to `nations`, `alliances`, `world` domains as listed above.

#### Task 1.3: Fix Query Parser - Per-Domain Where/Limit/Offset
**File:** `core/query-system.js` lines 450-484
Modify `parseFull()` to parse where/limit/offset **per domain** instead of globally.
New syntax: `{ nations { ... } where: { ... } limit: 25, alliances { ... } where: { ... } limit: 10 }`

#### Task 1.4: Fix getSchema() Field Type Detection
**File:** `core/query-system.js` line 963
Use database schema from `DatabaseManager_Instance` to get actual field types, or infer from `FIELD_PERMISSIONS` structure.

#### Task 1.5: Add Nested Domain Mapping for Relics
**File:** `core/query-system.js` function `getNestedDomain()` (lines 762-785)
Add mapping for relics if needed for nested queries.

---

### Phase 2: User-Facing API Key Management

#### Task 2.1: Add API Key Management to Settings Tab
**File:** `ui/components/tabs/settings-tab.js`
Add new sub-tab "API Access" (or add to existing "Privacy & Session" sub-tab) with:
- **Disclaimer banner** (prominent): "⚠️ READ-ONLY ACCESS — The Query API only allows READING game data. You CANNOT mutate, modify, or change ANY game state through the API. All queries are logged and audited."
- List of user's API keys (prefix, permissions, description, created date, last used)
- Button to "Create New API Key" → modal with:
  - Description field
  - Permission checkboxes: `public`, `game_data`, `military_data`, `econ`, `player_data`, `analytics` (admin only)
- Button to "Revoke" each key
- Link to schema endpoint: `/api/query/schema`
- Link to documentation: `docs/Query.md`

#### Task 2.2: Add Command Handler for API Key Operations
**File:** `server/world-commands.js` or similar
Add command handlers:
- `createApiKey` — create new API key with permissions
- `listApiKeys` — list user's API keys
- `revokeApiKey` — revoke an API key

#### Task 2.3: Wire Up Settings Tab Actions
**File:** `ui/live/game/handlers/settings-market.js` or new handler
Handle `settings` command for API key management.

---

### Phase 3: Documentation

#### Task 3.1: Create docs/Query.md
**File:** `docs/Query.md` (new)
Complete documentation including:
- Overview & read-only disclaimer
- Authentication (API key in header/body)
- Query syntax (GraphQL-like)
- Schema endpoint (`GET /api/query/schema`)
- All domains and fields with permissions
- Example queries
- Rate limits
- Error codes
- Audit log endpoint (admin)

---

## Validation Steps

1. **Unit Tests** - Verify query parser handles per-domain where/limit/offset
2. **Integration Test** - Execute query with relics domain
3. **Schema Test** - Verify `/api/query/schema` returns correct types
4. **UI Test** - Create API key in Settings, use it to query
5. **Permission Test** - Verify permission filtering works for all new fields
6. **Disclaimer Test** - Verify disclaimer appears in Settings tab

---

## Files to Modify

1. `core/query-system.js` — Core fixes (Tasks 1.1-1.5)
2. `server/query-routes.js` — May need updates for per-domain where/limit/offset
3. `ui/components/tabs/settings-tab.js` — Add API sub-tab (Task 2.1)
4. `server/world-commands.js` — Add API key command handlers (Task 2.2)
5. `ui/live/game/handlers/settings-market.js` — Wire up actions (Task 2.3)
6. `docs/Query.md` — New documentation file (Task 3.1)

---

## Priority Order

1. **Critical**: Tasks 1.1, 1.2, 1.3, 1.4 (core functionality)
2. **High**: Tasks 2.1, 2.2, 2.3 (user access)
3. **Medium**: Task 3.1 (documentation)

---

## Notes

- The query system uses a custom GraphQL-like syntax, not standard GraphQL
- All queries are read-only by design (enforced in `api-system.js` and `query-routes.js`)
- API keys are stored in `DatabaseManager_Instance.apiKeys` Map
- Permissions hierarchy: `public` < `game_data`/`military_data`/`econ` < `player_data` < `analytics` < `admin`
- Alliance relationships (protection, extension) affect `game_data` visibility