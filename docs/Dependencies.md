# Empire.2 - Dependencies Documentation

This document catalogs all dependencies used throughout the Empire.2 codebase, organized by category and usage context.

---

## 1. NPM Dependencies (package.json)

### Production Dependencies
| Package | Version | Purpose | Used In |
|---------|---------|---------|---------|
| `bcrypt` | ^6.0.0 | Password hashing for authentication | `core/auth/passport-config.js`, `server.js` |
| `dotenv` | ^18.0.10 | Environment variable loading | `server.js` (entry point) |
| `express` | ^5.3.0 | Web framework for HTTP server & auth routes | `server.js`, `core/auth/auth-routes.js`, `core/auth/auth-middleware.js` |
| `express-rate-limit` | ^8.7.5 | Rate limiting for API endpoints | `server.js`, `core/auth/auth-middleware.js`, `core/auth/auth-routes.js` |
| `express-session` | ^1.19.0 | Session management for OAuth flow | `server.js` (buildAuthApp) |
| `jsonwebtoken` | ^9.0.3 | JWT token creation/verification for auth | `server.js`, `core/auth/passport-config.js` |
| `passport` | ^0.7.0 | Authentication middleware framework | `core/auth/passport-config.js`, `server.js` |
| `passport-discord` | ^0.1.4 | Discord OAuth2 strategy | `core/auth/passport-config.js` |
| `passport-google-oauth20` | ^2.0.0 | Google OAuth2 strategy | `core/auth/passport-config.js` |
| `passport-local` | ^1.0.0 | Local username/password strategy | `core/auth/passport-config.js` |

### Development Dependencies
| Package | Version | Purpose | Used In |
|---------|---------|---------|---------|
| `fast-check` | ^4.11.0 | Property-based testing | Test files |
| `jsdom` | ^29.1.1 | DOM simulation for testing | Test files |

---

## 2. Node.js Built-in Modules

| Module | Purpose | Primary Usage Locations |
|--------|---------|------------------------|
| `node:crypto` / `crypto` | Cryptographic operations (UUID, hashing, random bytes) | `server.js`, `server/world.js`, `server/world-war.js`, `server/world-trade.js`, `server/world-sports-wrestling.js`, `server/world-military.js`, `server/payments/stripe-api.js`, `entities/CasinoTable.js`, `entities/CasinoDiceTable.js`, `systems/Casino/*`, `systems/Equipment/equipment-loot-system.js`, `systems/Other/tarot-system.js` |
| `node:fs` / `fs` | File system operations | `server.js`, `server/world.js`, `server/world-sports-wrestling.js`, `core/persist-store.js`, `core/databases/base-database.js`, `systems/Other/tarot-system.js`, `core/backup-system.js` |
| `node:path` / `path` | Path manipulation | `server.js`, `server/world.js`, `server/world-sports-wrestling.js`, `core/persist-store.js`, `core/database-manager.js`, `core/query-system.js`, `systems/Other/tarot-system.js` |
| `node:vm` / `vm` | VM context for sandboxed code execution | `server/world.js`, `server/world-sports-wrestling.js` |
| `node:util` / `util` | Utility functions (promisify) | `server.js` |
| `node:http` / `http` | HTTP server creation | `server.js` |
| `node:https` | HTTPS support (if used) | - |
| `node:events` | Event emitter (via EventBus) | `core/event-system.js` |
| `node:url` | URL parsing | `server.js` (via `new URL()`) |
| `node:querystring` / `URLSearchParams` | Query string parsing | `server.js` |

---

## 3. Server Modules (server/ folder)

### Core World System (`server/world.js` - Main Orchestrator)
The central world instance that coordinates all subsystems.

**Direct Requires (Subsystems):**
| Module | Export | Purpose |
|--------|--------|---------|
| `./rules` | `createRules, clone` | Game rules engine & immutable data cloning |
| `./world-core` | `WorldCore` | Core world state & tick management |
| `./world-building` | `BuildingManager` | Building construction/upgrades |
| `./world-military` | `MilitaryManager` | Military unit management |
| `./world-trade` | `TradeManager` | Trade route & resource exchange |
| `./world-actions` | `ActionDispatcher, tutorialTaskProgress` | Player action processing & tutorial |
| `./world-diplomacy` | `DiplomacyManager` | Diplomatic relations, treaties |
| `./world-forum` | `ForumManager` | Forum/post system |
| `./world-chat` | `ChatManager` | Real-time chat |
| `./world-lottery` | `LotteryManager` | Lottery system |
| `./world-disease` | `DiseaseManager` | Disease outbreaks & spread |
| `./world-equipment` | `EquipmentManager` | Equipment inventory |
| `./world-login` | `LoginManager` | Player login/session handling |
| `./world-research` | `ResearchManager` | Technology research |
| `./world-casino` | `CasinoManager` | Casino games integration |
| `./world-elect` | `ElectionManager` | Government elections |
| `./world-map` | `MapSystem` | World map & territory |
| `./world-move` | `MoveSystem` | Unit/army movement |
| `./world-map-loot` | `LootSystem` | Map loot & rewards |
| `./world-nation` | `NationManager` | Nation-level operations |
| `./world-market` | `MarketManager` | Market/economy operations |
| `./world-currency` | `CurrencyManager, worldBankRecord` | Currency & world bank |
| `./world-view` | `ViewManager` | Client view generation |
| `./world-war` | `WarManager, ensure, sideOf, sidesDamage` | War mechanics |
| `./world-sports-wrestling` | `SportsWrestlingManager` | Wrestling sports league |
| `./world-zones` | `ZoneSystem` | Zone control & modifiers |
| `./research` | `research` | Research definitions |
| `./rankings` | `rankings` | Leaderboards & rankings |
| `./ai-manager` | `AIManager` | AI nation management |
| `./hivemind-manager` | `HivemindManager` | Hive mind AI coordination |
| `./admin-system` | `AdminManager, HttpError` | Admin tools & moderation |

**External System Requires:**
| Module | Export | Purpose |
|--------|--------|---------|
| `../core/data-persistence` | `saveMessage, saveWar, saveWorldBank, saveAccount, saveNation` | Data persistence layer |
| `../systems/Resource/resource-system` | `ResourceSystem` | Resource production/consumption |
| `../systems/Resource/trade-aid-system` | `TradeAidSystem` | Resource trade & aid |
| `../systems/Resource/relics-system` | `RelicSystem` | Relic artifacts |
| `../systems/Nation/edict-system` | `EdictSystem` | Government edicts |
| `../systems/Equipment/equipment-loot-system` | `EquipmentLootSystem` | Equipment drops |
| `../systems/Casino/casino-system` | `CasinoSystem` | Casino game coordinator |
| `../systems/Casino/sovereign-wheel-system` | `SovereignWheelSystem` | Wheel of fortune |
| `../systems/Casino/keno-system` | `KenoSystem` | Keno lottery |
| `../systems/Casino/scratch-off-system` | `ScratchOffSystem` | Scratch cards |
| `../systems/Casino/cards/blackjack-system` | `BlackjackSystem` | Blackjack tables |
| `../systems/Casino/dice/gambler-dice-system` | `GamblerDiceSystem` | Dice gambling |
| `../systems/XP/xp-goals-system` | `XPGoalsSystem, getNextResetInstant` | XP & daily goals |
| `../core/database-manager` | `DatabaseManager_Instance` | Database access |
| `../assets/data/equipment/chests` | `EQUIPMENT_WORLD_BANK_PRICES` | Equipment pricing data |

### World Subsystems (Individual Files)

| File | Key Dependencies | Purpose |
|------|-----------------|---------|
| `world-core.js` | `rules`, `data-persistence` | Core world state, day tick |
| `world-building.js` | `rules`, `Building` entity | Building construction |
| `world-military.js` | `world-war`, `rules`, `data-persistence` | Military units & combat |
| `world-trade.js` | `data-persistence`, `world-currency`, `chests.js` | Trade routes |
| `world-actions.js` | `rules`, various managers | Action dispatching |
| `world-diplomacy.js` | `rules`, `data-persistence` | Diplomacy & treaties |
| `world-forum.js` | `crypto`, `ForumDatabase` | Forum system |
| `world-chat.js` | `MessageDatabase` | Chat messaging |
| `world-lottery.js` | `rules`, `data-persistence` | Lottery drawings |
| `world-disease.js` | `rules`, disease data | Disease simulation |
| `world-equipment.js` | `EquipmentManager`, loot system | Equipment handling |
| `world-login.js` | `session-database`, `account-database` | Login/session |
| `world-research.js` | `research` data, `Technology` entity | Research tree |
| `world-casino.js` | Casino systems | Casino integration |
| `world-elect.js` | `rules`, `data-persistence` | Elections |
| `world-map.js` | `world-zones`, `ZoneSystem` | Map & territories |
| `world-move.js` | `world-zones`, `world-map` | Movement logic |
| `world-map-loot.js` | `rules`, loot tables | Map loot generation |
| `world-nation.js` | `data-persistence`, `Nation` entity | Nation management |
| `world-market.js` | `MarketSystem`, `EliteSystem`, `ThemeRegistry`, `data-persistence` | Market operations |
| `world-currency.js` | `data-persistence`, `worldBankRecord` | Currency & banking |
| `world-view.js` | `world-diplomacy`, `world-war`, `rankings`, `elite-view`, `relics-system`, `xp-goals-system` | Client view rendering |
| `world-war.js` | `crypto`, `data-persistence`, `rules` | War mechanics |
| `world-sports-wrestling.js` | `WrestlingSystem`, `WrestlerSystem` | Wrestling league |
| `world-claim.js` | `rules` | Territory claiming |
| `world-zone-modifiers.js` | - | Zone modifier calculations |
| `rules.js` | - | Core game rules/validation |
| `research.js` | Research data files | Research definitions |
| `rankings.js` | - | Ranking calculations |
| `query-routes.js` | `query-system`, `DatabaseManager` | GraphQL-like queries |
| `lock.js` | - | Distributed locking |
| `hivemind-manager.js` | - | Hive mind AI |
| `elite-view.js` | - | Elite tier view data |
| `diagnostics.js` | - | Server diagnostics |
| `ai-manager.js` | - | AI nation behavior |
| `admin-system.js` | `AdminManager`, `HttpError` | Admin/moderation |
| `static.js` | `fs`, `path` | Static file serving |

### Payment System (`server/payments/`)
| File | Dependencies | Purpose |
|------|-------------|---------|
| `stripe-api.js` | `crypto` | Stripe API wrapper |
| `stripe-webhooks.js` | `stripe-api`, `data-persistence`, `MarketSystem` | Stripe webhook handling |

---

## 4. Systems (systems/ folder)

### Casino Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Casino/casino-system.js` | `Casino` entity, `BlackjackSystem`, `GamblerDiceSystem` | Main casino coordinator |
| `Casino/cards/blackjack-system.js` | `crypto`, `CasinoTable`, `CasinoSeat` | Blackjack game logic |
| `Casino/dice/gambler-dice-system.js` | `crypto`, `CasinoDiceTable`, `CasinoDiceSeat`, `CasinoDiceBet` | Dice gambling |
| `Casino/sovereign-wheel-system.js` | `crypto` | Wheel of fortune |
| `Casino/keno-system.js` | `crypto` | Keno lottery |
| `Casino/scratch-off-system.js` | `crypto` | Scratch cards |

### Nation Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Nation/buildings-system.js` | `Building` entity | Building definitions/effects |
| `Nation/economy-system.js` | - | Economic calculations |
| `Nation/edict-system.js` | - | Government edicts |
| `Nation/events-system.js` | Event data files (economic, sports, disaster, miracle, population, nation, military) | Random events |
| `Nation/government-system.js` | - | Government types/effects |
| `Nation/improvements-system.js` | - | Tile improvements |
| `Nation/nation-stats-calculator.js` | - | Derived nation statistics |
| `Nation/projects-system.js` | - | National projects |
| `Nation/religion-system.js` | - | Religion mechanics |
| `Nation/research-system.js` | Research data | Technology research |
| `Nation/wonders-system.js` | - | World wonders |

### Building Systems (Alternative Organization)
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Building/buildings-system.js` | - | Building registry |
| `Building/improvements-system.js` | - | Improvements |
| `Building/projects-system.js` | - | Projects |
| `Building/wonders-system.js` | - | Wonders |

### Resource Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Resource/resource-system.js` | `chests.js` (prices), `equipment-loot-system` | Resource production/consumption |
| `Resource/trade-aid-system.js` | - | Resource trade & foreign aid |
| `Resource/relics-system.js` | - | Relic artifacts & effects |

### Equipment Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Equipment/equipment-loot-system.js` | `crypto`, rarity-tiers, sets, items, chests, loot-tables data files | Equipment generation & drops |

### Population Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Population/population-system.js` | `citizen-job-system` | Population management |
| `Population/citizen-job-system.js` | - | Job assignments |
| `Population/citizen-ties-system.js` | - | Citizen relationships |
| `Population/citizen-dialog-system.js` | - | Dialogue generation |

### Sports Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Sports/sports-system.js` | - | Sports league management |
| `Sports/wrestling-system.js` | - | Wrestling league |
| `Sports/wrestler-system.js` | Wrestling data files (names, signatures, finishers) | Wrestler generation |
| `Sports/team-player-system.js` | Sports data files (injuries, traits, names) | Team sports players |
| `Sports/draft-system.js` | - | Draft mechanics |
| `Sports/ai-team-system.js` | - | AI team management |

### War Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `War/war-system.js` | `war-terms-system` (optional) | War mechanics |
| `War/war-terms-system.js` | - | War terms/conditions |
| `War/diplomacy-system.js` | - | War diplomacy |
| `War/alliance-system.js` | - | Alliance warfare |

### Market Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Market/market-system.js` | - | Market operations |
| `Market/elite-system.js` | - | Elite tier system |

### Chat Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Chat/messaging-system.js` | - | Direct messaging |
| `Chat/forum-system.js` | - | Forum system |

### Other Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `XP/xp-goals-system.js` | - | XP & daily/weekly goals |
| `World/world-lottery-system.js` | - | World lottery |
| `World/world-forum-system.js` | - | World forum |
| `World/world-bank-system.js` | - | World bank |
| `World/motion-system.js` | - | Motion/orbit mechanics |
| `World/global-system.js` | - | Global world state |
| `World/disease-system.js` | Disease data files | Disease simulation |
| `Other/tarot-system.js` | `fs`, `path`, `crypto` | Tarot readings |
| `time-system.js` | - | Time/day management |
| `nation-system.js` | - | Nation utilities |
| `data-integration-system.js` | - | Data import/export |

### Tutorial Systems
| File | Dependencies | Purpose |
|------|-------------|---------|
| `Tutorial/tutorial-tasks.js` | - | Tutorial task definitions |
| `Tutorial/tutorial-content.js` | - | Tutorial content/text |

---

## 5. Entities (entities/ folder)

| Entity | Dependencies | Purpose |
|--------|-------------|---------|
| `Nation.js` | - | Nation state & methods |
| `Player.js` | - | Player/account data |
| `Citizen.js` | - | Individual citizen |
| `Building.js` | - | Building instance |
| `Technology.js` | - | Technology definitions |
| `Alliance.js` | - | Alliance between nations |
| `Team.js` | - | Sports team |
| `MilitaryUnit.js` | - | Military unit |
| `GlobalWorld.js` | - | World-level state |
| `HiveMindAI.js` | - | Hive mind AI entity |
| `AwardSystem.js` | - | Achievement/award tracking |
| `Casino.js` | - | Casino instance |
| `CasinoTable.js` | `crypto`, `CasinoSeat` | Casino table base |
| `CasinoSeat.js` | - | Casino seat/player |
| `CasinoCardSet.js` | - | Card deck visual sets |
| `CasinoDiceTable.js` | `crypto`, `CasinoDiceSeat` | Dice table |
| `CasinoDiceSeat.js` | - | Dice seat |
| `CasinoDiceBet.js` | - | Dice bet representation |

---

## 6. Core Modules (core/ folder)

### Database Layer
| File | Dependencies | Purpose |
|------|-------------|---------|
| `database-manager.js` | All database classes, `fs`, `BackupSystem`, `SyncManager` | Central database registry |
| `data-persistence.js` | `database-manager`, all databases, `event-system` | High-level save/load API |
| `data-integration.js` | `api-system`, `backup-system`, `sync-manager`, `database-manager`, `data-persistence` | Data import/export |
| `data-manager.js` | - | Data management utilities |
| `persist-store.js` | `path`, `fs` | File storage backend |
| `persistence-init.js` | `database-manager`, `data-persistence` | Persistence initialization |
| `sync-manager.js` | `database-manager` | Multi-process sync |
| `backup-system.js` | - | Backup/restore |
| `query-system.js` | `path`, `database-manager`, `data-persistence`, `analytics-database` | Query engine |

### Databases (core/databases/)
| Database | Base | Purpose |
|----------|------|---------|
| `account-database.js` | `BaseDatabase` | Player accounts |
| `alliance-database.js` | `BaseDatabase` | Alliances |
| `aid-database.js` | `BaseDatabase` | Foreign aid records |
| `analytics-database.js` | `BaseDatabase` | Analytics/events |
| `award-database.js` | `BaseDatabase` | Awards/achievements |
| `base-database.js` | `fs`, `path` | Base JSON file DB |
| `citizen-database.js` | `BaseDatabase` | Citizens |
| `forum-database.js` | `BaseDatabase` | Forum posts |
| `global-database.js` | `BaseDatabase` | World state |
| `market-database.js` | `BaseDatabase` | Market listings |
| `message-database.js` | `BaseDatabase` | Chat messages |
| `nation-database.js` | `BaseDatabase` | Nations |
| `player-database.js` | `BaseDatabase` | Players |
| `session-database.js` | `BaseDatabase` | Sessions |
| `sports-database.js` | `BaseDatabase` | Sports data |
| `treaty-database.js` | `BaseDatabase` | Treaties |
| `war-database.js` | `BaseDatabase` | Wars |
| `worldbank-database.js` | `BaseDatabase` | World bank |

### Auth System (core/auth/)
| File | Dependencies | Purpose |
|------|-------------|---------|
| `passport-config.js` | `passport`, `passport-local`, `passport-google-oauth20`, `passport-discord`, `bcrypt`, `jsonwebtoken` | Passport strategies |
| `auth-routes.js` | `express`, `passport`, `express-rate-limit` | Auth HTTP routes |
| `auth-middleware.js` | `express-rate-limit` | Auth middleware |

### Other Core
| File | Dependencies | Purpose |
|------|-------------|---------|
| `config.js` | - | Game configuration |
| `event-system.js` | - | Event bus (pub/sub) |
| `error-system.js` | - | Error classes |
| `diagnostics.js` | - | Diagnostics |
| `game-engine.js` | - | Game loop |
| `theme-registry.js` | - | UI theme registry |
| `colors.js` | - | Color constants |
| `api-system.js` | `query-system` | API endpoints |

---

## 7. Assets/Data Files (assets/data/)

### Equipment Data
| File | Used By |
|------|---------|
| `equipment/chests.js` | `world.js`, `world-trade.js`, `resource-system.js`, `equipment-loot-system.js` |
| `equipment/items.js` | `equipment-loot-system.js` |
| `equipment/sets.js` | `equipment-loot-system.js` |
| `equipment/rarity-tiers.js` | `equipment-loot-system.js` |
| `equipment/loot-tables.js` | `equipment-loot-system.js` |

### Research Data
| File | Used By |
|------|---------|
| `research/research-index.js` | `research.js`, `world-research.js` |
| `research/economy-research.js` | Research system |
| `research/healthcare-research.js` | Research system |
| `research/war-research.js` | Research system |

### Event Data
| File | Used By |
|------|---------|
| `events/economic-events.js` | `events-system.js` |
| `events/sports-events.js` | `events-system.js` |
| `events/disaster-events.js` | `events-system.js` |
| `events/miracle-events.js` | `events-system.js` |
| `events/population-situations.js` | `events-system.js` |
| `events/nation-situations.js` | `events-system.js` |
| `events/military-situations.js` | `events-system.js` |

### Disease Data
| File | Used By |
|------|---------|
| `diseases/national-diseases.js` | `disease-system.js`, `world-disease.js` |
| `diseases/global-diseases.js` | `disease-system.js`, `world-disease.js` |

### Sports Data
| File | Used By |
|------|---------|
| `Sports/names.js` | `wrestler-system.js`, `team-player-system.js` |
| `Sports/traits.js` | `team-player-system.js` |
| `Sports/injuries.js` | `team-player-system.js` |

### Wrestling Data
| File | Used By |
|------|---------|
| `wrestling/names.js` | `wrestler-system.js` |
| `wrestling/signatures.js` | `wrestler-system.js` |
| `wrestling/finishers.js` | `wrestler-system.js` |

### Award Data
| File | Used By |
|------|---------|
| `awards/sports-tournament.js` | Award system |
| `awards/research-tech.js` | Award system |
| `awards/population-citizen.js` | Award system |
| `awards/nation-player.js` | Award system |
| `awards/military-war.js` | Award system |
| `awards/forum-message.js` | Award system |
| `awards/diplomacy-ties.js` | Award system |

---

## 8. Frontend (Root HTML Files)

| File | Purpose |
|------|---------|
| `index.html` | Main game client entry point |
| `topbar-preview.html` | Top bar UI preview |
| `keys-preview.html` | Keybinding preview |

---

## 9. Entry Points & Scripts

| File | Purpose |
|------|---------|
| `server.js` | Main server entry point - initializes world, HTTP server, auth, casino systems, tarot, persistence |
| `start-server.bat` | Windows startup script |
| `scripts/check.js` | Syntax/type checking |
| `scripts/verify-files.js` | File verification |
| `scripts/verify-bundle.js` | Bundle verification |
| `scripts/stripe-setup.js` | Stripe configuration |
| `scripts/test-world-wiring-smoke.js` | Smoke test |
| `scripts/test-trade-aid-resources.js` | Trade/aid test |

---

## 10. Test Files (tests/)

Test files mirror the system structure and import corresponding modules for testing.

---

## Dependency Graph Summary

```
server.js (ENTRY)
├── NPM: express, passport, bcrypt, jsonwebtoken, dotenv, express-session, express-rate-limit
├── Node: http, fs, path, crypto, util
├── core/config.js
├── core/persistence-init.js → database-manager.js → all databases
├── core/auth/passport-config.js → passport strategies
├── core/auth/auth-routes.js
├── server/static.js
├── server/world.js (MAIN WORLD ORCHESTRATOR)
│   ├── 25+ world-* subsystems
│   ├── systems/Resource/*
│   ├── systems/Nation/*
│   ├── systems/Equipment/*
│   ├── systems/Casino/*
│   ├── systems/XP/*
│   ├── core/data-persistence.js
│   └── core/database-manager.js
├── systems/Other/tarot-system.js
└── systems/Casino/* (instantiated directly in server.js)
```

---

## Module Resolution Notes

1. **Relative Paths**: All internal modules use relative paths (`./`, `../`)
2. **No Bundler**: Direct Node.js ESM/CommonJS - no webpack, vite, or bundler
3. **Global State**: Some systems attach to `globalThis` (e.g., `EQUIPMENT_WORLD_BANK_PRICES`, `EquipmentLootSystemInstance`)
4. **Optional Requires**: Several `try/catch` require patterns for optional dependencies (war-terms, data files)
5. **Data Files**: JSON/JS data files in `assets/data/` are required directly by systems that need them

---

*Generated from codebase scan on 2026-12-12*