# Empire Wars Query API Documentation

## ⚠️ IMPORTANT: READ-ONLY ACCESS

**The Query API is READ-ONLY.** You can only **read** game data. You **CANNOT** mutate, modify, delete, or change ANY game state through the API. This includes but is not limited to:

- Cannot create, update, or delete nations, alliances, treaties, wars, or any entities
- Cannot execute game commands (build, research, attack, trade, etc.)
- Cannot modify player settings, account data, or market data
- Cannot transfer resources, units, or relics

**All queries are logged and audited.** API keys can be revoked at any time.

---

## Overview

The Query API provides a GraphQL-like read-only interface for external clients (Discord bots, custom dashboards, analytics tools) to query game data. The API uses a custom query syntax that supports filtering, pagination, and nested field selection.

### Base URL
```
/api/query
```

### Authentication

Every account has exactly **one API key**, auto-generated when the account is created. You cannot create, revoke, or rotate API keys yourself.

Include your API key in one of:
- Header: `X-API-Key: your_api_key_here`
- Query parameter: `?api_key=your_api_key_here`
- Request body (POST): `{ "query": "...", "apiKey": "your_api_key_here" }`

Your API key is shown once in **Settings → API Access** when your account is first created. Use the "Reveal Full Key" button to display it again. If you lose it, contact an admin.

### API Key Blocking (Admin)

Admins (levels 1-3) can block or unblock API keys for abused accounts:

```
POST /api/query/admin/block   { "targetNationId": "nation_123" }
POST /api/query/admin/unblock { "targetNationId": "nation_123" }
```

When a key is blocked, all queries using it return `403 Forbidden`.

### Rate Limits
- Default: 100 requests/minute
- Authenticated: 1,000 requests/minute
- Admin: 10,000 requests/minute

---

## Endpoints

### POST /api/query - Execute Query
Execute a GraphQL-like query against game data.

**Request:**
```json
{
  "query": "{ nations { id name population } where: { id: \"nation_123\" } limit: 10 }",
  "apiKey": "your_api_key_here"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "nations": [
      { "id": "nation_123", "name": "My Nation", "population": 1500000 }
    ]
  },
  "metadata": {
    "timestamp": 1699999999999,
    "domains": ["nations"]
  }
}
```

### GET /api/query/schema - Get Schema
Returns the full schema with all queryable domains, fields, types, and required permissions.

**Response:**
```json
{
  "domains": {
    "nations": {
      "fields": {
        "id": { "type": "string", "permission": "public", "restricted": false },
        "name": { "type": "string", "permission": "public", "restricted": false },
        "population": { "type": "number", "permission": "game_data", "restricted": false }
      }
    }
  }
}
```

### GET /api/query/audit - Audit Log (Admin Only)
View the query audit log. Requires admin permission.

**Query Parameters:**
- `limit` (default: 50)
- `offset` (default: 0)

---

## Query Syntax

The query syntax is GraphQL-inspired but simplified:

```
{ 
  domainName { field1 field2 nestedField { subField1 subField2 } } 
  where: { field: value, field: { $operator: value } } 
  limit: N 
  offset: N 
}
```

### Multiple Domains
Query multiple domains in one request:
```
{ 
  nations { id name } where: { allianceId: "alliance_1" } limit: 25,
  alliances { id name memberCount } limit: 10
}
```

### Field Selection
- Simple fields: `id name population`
- Nested objects: `militaryUnits { soldiers tanks aircraft }`
- All fields: Use `{ }` with no fields to get all permitted fields (not recommended)

### Filtering (where clause)
```json
where: { 
  "id": "nation_123",
  "allianceId": "alliance_1",
  "population": { "$gt": 1000000 },
  "score": { "$gte": 5000 },
  "isActive": true
}
```

**Supported Operators:**
- `$eq` - Equal (default if no operator)
- `$ne` - Not equal
- `$gt` - Greater than
- `$gte` - Greater than or equal
- `$lt` - Less than
- `$lte` - Less than or equal
- `$in` - In array: `{ "$in": ["val1", "val2"] }`
- `$nin` - Not in array

### Pagination
- `limit: N` - Maximum results (default: 50, max: 500)
- `offset: N` - Skip results (default: 0)

---

## Permissions System

Each field requires a specific permission level. Your API key's permissions determine what data you can access.

### Permission Levels (Hierarchy)
1. **public** - Basic public data (always included)
2. **game_data** - Nation statistics (population, happiness, crime, etc.)
3. **military_data** - Detailed military breakdowns
4. **econ** - Economic data
5. **player_data** - Player-level data (skills, achievements) - owner or alliance government only
6. **analytics** - Analytics data - admin only
7. **admin** - Full access to all data

### Alliance Relationships
If your nation is in an alliance, you get `game_data`, `military_data`, and `econ` access to:
- Nations in your own alliance
- Nations in alliances your alliance **protects**
- Nations in alliances your alliance **is an extension of** (parent alliance)

---

## Domains & Fields

### nations
**Description:** Nation data including stats, military, economy, diplomacy, and relics.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Nation UUID |
| name | string | public | Nation name |
| ruler | string | public | Ruler name |
| allianceId | string | public | Alliance UUID |
| allianceRole | string | public | Role in alliance |
| population | number | game_data | Population count |
| happiness | number | game_data | Happiness (0-100) |
| crime | number | game_data | Crime level |
| disease | number | game_data | Disease level |
| pollution | number | game_data | Pollution level |
| literacyRate | number | game_data | Literacy rate |
| land | number | public | Land area |
| infra | number | public | Infrastructure |
| tech | number | public | Technology level |
| money | number | public | Treasury money |
| gdp | number | public | GDP |
| score | number | public | Nation score |
| militaryUnits | object | public | { soldiers, tanks, aircraft, ships, spies, missiles, nukes } |
| relics | array | game_data | Held relics with weeksRemaining |
| relicBoosts | object | game_data | Computed relic boost flags |
| resources | object | game_data | Staged resource system data |
| improvements | object | public | Built improvements |
| projects | object | public | Built projects |
| wonders | object | public | Built wonders |
| territories | array | public | Territory IDs |
| cities | array | public | City data |
| treaties | array | public | Treaty IDs |
| friends | array | public | Friendly nation IDs |
| foes | array | public | Enemy nation IDs |
| lastActive | number | public | Last activity timestamp |
| isActive | boolean | public | Whether nation is active |
| isCongress | boolean | public | Whether nation holds a congress seat |

### alliances
**Description:** Alliance data including members, skills, and statistics.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Alliance UUID |
| name | string | public | Alliance name |
| acronym | string | public | Short acronym |
| description | string | public | Alliance description |
| memberCount | number | public | Number of members |
| governmentType | string | public | Government type |
| diplomaticStance | string | public | Diplomatic stance |
| color | string | public | Alliance color (hex) |
| skills | object | game_data | Alliance skills |
| statistics | object | game_data | Alliance statistics |
| protects | array | game_data | Protected alliance IDs |
| isExtensionOf | array | game_data | Parent alliance IDs |
| treasury | - | none | Never exposed |
| nations | array | public | Member nations (with nested fields) |

### relics
**Description:** Relic definitions, active relics, and spawn schedule.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Relic ID |
| name | string | public | Relic name |
| category | string | public | Category (economic, combat, happiness, etc.) |
| icon | string | public | Icon URL |
| boost | string | public | Boost description |
| description | string | public | Full description |
| holderNationId | string | public | Nation holding this relic |
| acquiredAtDay | number | public | Game day acquired |
| expiresAt | number | public | Expiration timestamp (ms) |
| weeksTotal | number | public | Total weeks duration |
| weeksRemaining | number | public | Weeks remaining |
| nextSpawn1At | number | public | Next spawn 1 timestamp |
| nextSpawn2At | number | public | Next spawn 2 timestamp |
| cycleStartedAt | number | public | Current cycle start timestamp |
| spawn1Fired | boolean | public | Whether spawn 1 fired |
| spawn2Fired | boolean | public | Whether spawn 2 fired |
| lastSpawnedRelicId | string | public | Last spawned relic ID |
| lastSpawnAt | number | public | Last spawn timestamp |

### wrestling
**Description:** Wrestling promotions, wrestlers, and statistics. Records are distinguished by `kind` (`promotion` or `wrestler`).

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Record UUID |
| kind | string | public | Record kind: 'promotion' or 'wrestler' |
| name | string | public | Promotion name or wrestler name |
| fans | number | public | Promotion fans or wrestler personal fans |
| maxFansEver | number | public | Peak fans ever |
| isActive | boolean | public | Whether promotion is active |
| airingDay | number | public | Day of week promotion airs |
| foundedDay | number | public | Day promotion was founded |
| ticketPrice | object | public | { weekly, monthlyPPV } |
| arena | object | public | { seating, gym, medicalCenter, youthAcademy, fanExperience, concessions, technologyCenter } |
| championships | object | public | Championship titles and status |
| statistics | object | public | { showsHeld, totalMatches, titleChanges, fansGainedTotal, injuriesTotal, massPpvWins, massPpvLosses, totalRevenue, totalTicketRevenue, totalMerchRevenue } |
| lastShowDay | number | public | Last show day |
| lastMonthlyPpvDay | number | public | Last monthly PPV day |
| airingDayChangedDay | number | public | Day airing day was last changed |
| wrestlerId | string | public | Wrestler UUID |
| gender | string | public | Wrestler gender |
| wrestlerType | string | public | brawler, highflyer, tank, showboat, or icon |
| strength | number | public | Strength stat |
| agility | number | public | Agility stat |
| endurance | number | public | Endurance stat |
| charisma | number | public | Charisma stat |
| level | number | public | Wrestler level |
| xp | number | public | Wrestler XP |
| potential | number | public | Potential rating |
| morale | number | public | Morale (0-100) |
| happiness | number | public | Happiness (0-100) |
| matchesWrestled | number | public | Total matches wrestled |
| wins | number | public | Total wins |
| losses | number | public | Total losses |
| fansGainedTotal | number | public | Total fans gained |
| personalFans | number | public | Current personal fans |
| contractWeeksRemaining | number | public | Weeks left on contract |
| salary | number | public | Weekly salary |
| alignment | string | public | face or heel |
| gimmick | string | public | Wrestler gimmick |
| crowdReaction | number | public | Crowd reaction (-20 to +20) |
| isInjured | boolean | public | Whether wrestler is injured |
| injuryWeeksLeft | number | public | Weeks of injury remaining |
| injuryType | string | public | Type of injury |
| isRetired | boolean | public | Whether wrestler is retired |
| isDrafted | boolean | public | Whether wrestler is drafted |
| tagTeamId | string | public | Tag team UUID if in a tag team |
| signatureMove | object | public | Signature move details |
| finisherMove | object | public | Finisher move details |
| moveSet | object | public | Move set details |
| massPpvCycleDay | number | public | Current mass PPV cycle day |

### world
**Description:** Global game state.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| gameDay | number | public | Current game day |
| globalHappiness | number | public | Global average happiness |
| globalCrime | number | public | Global average crime |
| globalDisease | number | public | Global average disease |
| globalPollution | number | public | Global average pollution |
| globalLiteracyRate | number | public | Global average literacy |
| totalNations | number | public | Total active nations |
| nationsAtWar | number | public | Nations at war |
| nationsAtPeace | number | public | Nations at peace |
| nextSpawn1At | number | public | Next relic spawn 1 |
| nextSpawn2At | number | public | Next relic spawn 2 |
| cycleStartedAt | number | public | Current relic cycle start |
| spawn1Fired | boolean | public | Spawn 1 fired status |
| spawn2Fired | boolean | public | Spawn 2 fired status |
| lastSpawnedRelicId | string | public | Last spawned relic ID |
| lastSpawnAt | number | public | Last relic spawn time |

### wars
**Description:** Active and historical wars.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | War UUID |
| type | string | public | War type |
| status | string | public | War status |
| reason | string | public | Casus belli |
| declared | number | public | Declaration timestamp |
| turns | number | public | Number of turns |
| sideA | object | public | Side A data |
| 'sideA.unitsLost' | object | public | Units lost by side A (keyed by unit type) |
| 'sideA.unitsKilled' | object | public | Units killed by side A (keyed by unit type) |
| sideB | object | public | Side B data |
| 'sideB.unitsLost' | object | public | Units lost by side B (keyed by unit type) |
| 'sideB.unitsKilled' | object | public | Units killed by side B (keyed by unit type) |
| peaceTerms | string | public | Peace terms |
| endedAt | number | public | End timestamp |

### treaties
**Description:** Treaties between nations.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Treaty UUID |
| type | string | public | Treaty type |
| partyA | string | public | Party A nation ID |
| partyB | string | public | Party B nation ID |
| status | string | public | Treaty status |
| createdAt | number | public | Creation timestamp |
| acceptedAt | number | public | Acceptance timestamp |
| endsAt | number | public | Expiration timestamp |
| terms | string | public | Treaty terms |
| parties | object | public | Detailed party info |

### sports
**Description:** Sports teams and leagues.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Team UUID |
| teamName | string | public | Team name |
| sport | string | public | Sport type (basketball, hockey, soccer, football) |
| nationId | string | public | Owner nation ID |
| leagueId | string | public | League UUID |
| stadium | object | public | Stadium data |
| 'stadium.seating' | number | public | Stadium seating capacity |
| 'stadium.gym' | number | public | Gym level |
| 'stadium.medicalCenter' | number | public | Medical center level |
| 'stadium.youthAcademy' | number | public | Youth academy level |
| 'stadium.fanExperience' | number | public | Fan experience level |
| 'stadium.concessions' | number | public | Concessions level |
| 'stadium.technologyCenter' | number | public | Technology center level |
| 'stats.wins' | number | public | Team wins |
| 'stats.losses' | number | public | Team losses |
| 'stats.draws' | number | public | Team draws |
| 'stats.championships' | number | public | Championships won |
| 'stats.tournamentsEntered' | number | public | Tournaments entered |
| 'stats.tournamentsWon' | number | public | Tournaments won |
| 'stats.worldTournamentsEntered' | number | public | World tournaments entered |
| 'stats.worldTournamentsWon' | number | public | World tournaments won |
| 'players.id' | string | public | Sports player UUID |
| 'players.name' | string | public | Sports player name |
| 'players.age' | number | public | Sports player age |
| 'players.position' | string | public | Sports player position |
| 'players.sport' | string | public | Sports player sport |
| 'players.level' | number | public | Sports player level |
| 'players.xp' | number | public | Sports player XP |
| 'players.potential' | number | public | Sports player potential |
| 'players.gamesPlayed' | number | public | Games played |
| 'players.gamesStarted' | number | public | Games started |
| 'players.careerStats' | object | public | Career statistics (sport-specific) |
| 'players.attributes' | object | public | Player attributes (sport-specific) |
| 'players.salary' | number | public | Player salary |
| 'players.morale' | number | public | Player morale (0-100) |
| 'players.isInjured' | boolean | public | Whether player is injured |
| 'players.injuryDaysLeft' | number | public | Days of injury remaining |
| 'players.injuryType' | string | public | Type of injury |
| 'players.isRetired' | boolean | public | Whether player is retired |
| 'players.isDrafted' | boolean | public | Whether player is drafted |
| 'players.joinedDate' | number | public | Date joined team |
| players | array | public | Player roster |
| roster | object | public | Position-to-player mapping |
| subs | object | public | Substitutes |
| revenue | number | public | Revenue |
| expenses | number | public | Expenses |
| fans | number | public | Fan count |
| fanLoyalty | number | public | Fan loyalty |
| stats | object | public | Team statistics |
| injuries | object | public | Team injuries |
| nation | object | public | Owner nation |
| 'nation.id' | string | public | Owner nation UUID |
| 'nation.name' | string | public | Owner nation name |

### users
**Description:** User account data (requires player_data permission).

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | player_data | User UUID |
| username | string | player_data | Username |
| level | number | player_data | User level |
| experience | number | player_data | Total XP |
| legendaryLevel | number | player_data | Legendary level |
| totalLegendaryLevels | number | player_data | Total legendary levels |
| skills | object | player_data | Skill levels |
| 'skills.*' | player_data | player_data | Individual skill values |
| legendarySkills | object | player_data | Legendary skill levels |
| factionKey | string | player_data | Faction key |
| factionColor | string | player_data | Faction color |
| factionRank | string | player_data | Faction rank |
| unallocatedSkillPoints | number | player_data | Unallocated skill points |
| unallocatedLegendarySkillPoints | number | player_data | Unallocated legendary skill points |
| achievements | array | player_data | Achievements |
| titles | array | player_data | Titles |
| currentTitle | string | player_data | Current title |
| settings | object | player_data | User settings |
| activeEffects | object | player_data | Active effects |
| email | - | none | Never exposed |
| passwordHash | - | none | Never exposed |

### worldbank
**Description:** World Bank data.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| currencyType | string | public | Base currency |
| currencyValues | object | public | Exchange rates |
| usersOnCurrency | object | public | Currency usage |
| interestRates | object | public | Interest rates |
| loanRates | object | public | Loan rates |
| lotteryBalance | number | public | Lottery pool |
| lotteryWinners | object | public | Winners by tier |
| lastLotteryDraw | number | public | Last draw timestamp |

### aid
**Description:** Foreign aid transactions.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Aid UUID |
| fromNationId | string | public | Sender nation |
| toNationId | string | public | Recipient nation |
| amount | number | public | Amount |
| type | string | public | Aid type |
| createdAt | number | public | Creation timestamp |
| status | string | public | Status |

### motions
**Description:** Congress motions and voting records. Use `kind` to filter by motion type. The `votes` field is an object keyed by nation ID with `{ vote, faction, at }` entries — aggregate client-side for For/Against/Abstain percentages.

| Field | Type | Permission | Description |
|-------|------|------------|-------------|
| id | string | public | Motion UUID |
| kind | string | public | Motion type key |
| status | string | public | Motion status (e.g., 'faction_voting', 'passed', 'failed') |
| type | string | public | Motion type |
| title | string | public | Motion title |
| body | string | public | Motion description |
| author | string | public | Nation ID of proposer |
| faction | string | public | Proposer's faction |
| scope | string | public | 'world' or 'color' |
| parameters | object | public | Motion-specific parameters |
| votes | object | public | { [nationId]: { vote, faction, at } } — per-nation vote records |
| createdAt | number | public | Creation timestamp |
| endsAt | number | public | Voting end timestamp |
| threshold | number | public | Minimum support required |
| effectEndsAt | number | public | When motion effect expires |

---

## Example Queries

### Get basic nation info
```
{ nations { id name ruler score lastActive } }
```

### Get nation with population (requires game_data)
```
{ nations { id name population happiness crime disease } where: { id: "nation_123" } }
```

### Get military details (requires military_data)
```
{ nations { id name militaryUnits { soldiers tanks aircraft ships } } where: { allianceId: "alliance_1" } limit: 50 }
```

### Get all active relics
```
{ relics { holderNationId relicId name weeksRemaining expiresAt } }
```

### Get next relic spawn times
```
{ world { nextSpawn1At nextSpawn2At lastSpawnedRelicId } }
```

### Get alliance with member nations
```
{ alliances { id name memberCount nations { id name score } } where: { id: "alliance_1" } }
```

### Get war details
```
{ wars { id type status reason declared turns sideA { nations { id name } unitsLost unitsKilled } sideB { nations { id name } unitsLost unitsKilled } } where: { status: "active" } }
```

### Get wrestling promotion for a nation
```
{ wrestling { id kind name fans isActive statistics { showsHeld totalMatches titleChanges } } where: { kind: "promotion" } }
```

### Get active wrestling matches/motions
```
{ motions { id type title body author faction scope status votes createdAt endsAt threshold } where: { status: "faction_voting" } }
```

### Get sports team with tournament wins
```
{ sports { id teamName sport fans stats { wins losses draws championships tournamentsWon worldTournamentsWon } players { name position level gamesPlayed } } where: { nationId: "nation_123" } }
```

### Get nations with congress seats
```
{ nations { id name isCongress factionKey } where: { isCongress: true } }
```

### Get user account data (requires player_data)
```
{ users { id username level experience factionKey factionRank } where: { id: "user_123" } }
```

### Multiple domains with per-domain filters
```
{ 
  nations { id name population } where: { allianceId: "alliance_1" } limit: 25,
  alliances { id name memberCount } limit: 10,
  relics { holderNationId relicId weeksRemaining } where: { holderNationId: "nation_123" }
}
```

---

## Error Responses

```json
{
  "success": false,
  "error": "Error message"
}
```

**Common HTTP Status Codes:**
- `400` - Bad Request (invalid query syntax)
- `401` - Unauthorized (invalid/missing API key)
- `403` - Forbidden (insufficient permissions)
- `429` - Rate Limited
- `500` - Internal Server Error

---

## Query Privacy Grid

Users control what other API clients can query for their nation via the **Query Privacy Grid** in **Settings → API Access**. Privacy toggles apply only to **nations, sports teams, and wrestling** — all other domains (alliances, wars, treaties, motions, world, aid, relics) are globally accessible.

| Category | Fields | Reciprocal? |
|----------|--------|-------------|
| Nation — Basic Info | id, name, ruler, score, lastActive | No (always visible) |
| Nation — Statistics | population, happiness, crime, disease, pollution, literacyRate | Yes |
| Nation — Resources & Land | resources, land, infra, tech | Yes |
| Nation — Military Units | soldiers, tanks, aircraft, ships, spies, missiles, nukes | Yes |
| Nation — Economy | gdp, money, taxRate, taxRevenue, budget, debt | Yes |
| Nation — Relics | relics, relicBoosts | Yes |
| Nation — Alliance | allianceId, allianceRole, alliances, wars, treaties, friends, foes | Yes |
| Nation — Player Data | playerId, lastLogin, equipment | Yes |
| Sports Teams — Stats | wins, losses, draws, fans, fanLoyalty | Yes |
| Sports Teams — Tournaments | championships, tournamentsWon, worldTournamentsWon, tournamentsEntered, worldTournamentsEntered | Yes |
| Sports Teams — Players | name, position, level, xp, potential, gamesPlayed, careerStats, attributes, salary, morale, isInjured, isRetired, isDrafted | Yes |
| Sports Teams — Economy | revenue, expenses | Yes |
| Wrestling — Promotion Stats | fans, maxFansEver, championships, statistics | Yes |
| Wrestling — Wrestler Details | gender, wrestlerType, strength, agility, endurance, charisma, level, xp, potential, morale, happiness, matchesWrestled, wins, losses, fansGainedTotal, personalFans, contractWeeksRemaining, salary, alignment, gimmick, isInjured, isRetired, isDrafted | Yes |

### Globally Accessible Domains (No Privacy Toggle)

The following domains are **always publicly accessible** and cannot be hidden:
- **alliances** — alliance names, acronyms, members, skills, statistics
- **wars** — war status, participants, damages, losses
- **treaties** — treaty types, parties, status, terms
- **motions** — congress motions, vote records
- **world** — game day, global stats, relic spawn schedule
- **aid** — foreign aid transactions
- **relics** — relic definitions, holders, spawn times (holderNationId is always public)

### How Privacy Works with Globally Accessible Domains

- **Relics**: You can always query `{ relics { holderNationId name weeksRemaining } }` to see who holds relics. However, querying `{ nations { id name relics } }` for a specific nation is subject to that nation's "Nation — Relics" privacy setting.
- **Alliances/Wars/Treaties**: You can always query these domains directly. However, querying `{ nations { id name allianceId wars treaties } }` for a specific nation is subject that nation's "Nation — Alliance" privacy setting.

### Reciprocal Privacy

If you toggle off a category for yourself (e.g., "Military Units"), you also **cannot query** that category for other nations. This prevents players from hiding their own data while spying on others.

Basic info (name, score, etc.) is always visible and cannot be hidden.

---

## Managing Your API Key

Your API key is auto-generated when your account is created. It is shown once in **Settings → API Access**. Use the "Reveal Full Key" button to display it again. The key cannot be recreated or revoked by you — only admins can block it.

**Your key's permissions** are determined by your nation's alliance status:
- Nations in an alliance get `game_data`, `military_data`, and `econ` access to allied/protected nations
- `player_data` is owner/alliance-government only
- `public` is always included

---

## Creating API Keys (Deprecated)

The old multi-key system (create/revoke/list) has been removed. Every account now has exactly one auto-generated API key.

---

## Schema Introspection

Get the complete schema programmatically:
```
GET /api/query/schema
```

Returns all domains, fields, types, and required permissions. Use this to build dynamic query builders or validate queries client-side.

---

## Audit Log (Admin)

Admins can view all query activity:
```
GET /api/query/audit?limit=100&offset=0
```

Returns:
- API key prefix
- Nation ID
- Domain queried
- Query type
- Target ID (if filtered)
- Success/failure
- Failure reason
- Timestamp

---

## Best Practices

1. **Request only needed fields** - Reduces response size and improves performance
2. **Use filters** - Use `where` clauses instead of fetching all data
3. **Cache schema** - The schema rarely changes; cache it client-side
4. **Handle rate limits** - Implement exponential backoff on 429 responses
5. **Store keys securely** - Treat API keys like passwords
6. **Use descriptive names** - Label keys by purpose (e.g., "Production Dashboard", "Discord Bot #2")

---

## Changelog

- **2026-12-16**: Full domain support including relics, per-domain where/limit/offset
- **2026-12-16**: Single auto-generated API key per account (replaces multi-key system)
- **2026-12-16**: Query privacy grid with reciprocal privacy enforcement
- **2026-12-16**: Admin block/unblock endpoints for API keys
- **2026-12-16**: New wrestling domain (promotions, wrestlers, statistics)
- **2026-12-16**: New motions domain (congress motions with vote records)
- **2026-12-16**: War unit-loss fields (sideA/sideB unitsLost, unitsKilled)
- **2026-12-16**: Sports tournament fields (tournamentsWon, worldTournamentsWon, championships, wins, losses, draws) and sports player sub-fields
- **2026-12-16**: Renamed `players` domain to `users` (account data: id, username, level, etc.)
- **2026-12-16**: Added `isCongress` field to nations domain
- **2026-12-16**: Reworked privacy grid — only nations/sports/wrestling are privacy-togglable; alliances/wars/treaties/motions/world/aid/relics are globally accessible