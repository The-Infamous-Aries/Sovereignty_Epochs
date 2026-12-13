# Empire.2 - Server Documentation

This document catalogs all server files in the Empire.2 codebase, organized by category with brief descriptions and file links.

---

## Table of Contents

1. [Entry Point](#1-entry-point)
2. [World Core & Managers](#2-world-core--managers)
3. [World Game Systems](#3-world-game-systems)
4. [World Economy](#4-world-economy)
5. [World Special Features](#5-world-special-features)
6. [Admin & Utilities](#6-admin--utilities)
7. [Payments](#7-payments)

---

## 1. Entry Point

### `server.js`
**Root HTTP Server** - Entry point for the Node.js/Express server. Configures middleware (auth, CORS, sessions), mounts HTTP routes and Socket.IO handlers, and initializes the `World` game orchestrator. Binds the server port and starts listening.

---

## 2. World Core & Managers

### `server/world.js`
**World Class (Core Orchestrator)** - Central `World` class that instantiates and manages all world managers (nation, military, trade, diplomacy, forum, chat, lottery, disease, equipment, research, casino, election, map, move, loot, currency, market, view, war, sports-wrestling). Initializes game rules via `rules.js`, loads resource/trade/relic systems, boots managers, and processes game events. Exposes `world.command()`, `world.transact()`, nation lookup, and rules access.

### `server/world-core.js`
**World Core Logic** - `WorldCore` class handling nation registration, login session core logic, nation state initialization, rule creation per nation, and validation helpers (`check`, `text`, `own`). Used by login and world systems to create and validate nation records.

### `server/world-login.js`
**Login Manager** - `LoginManager` class handling player authentication flows: login, registration hand-off, session creation, token issuance, and login validation. Coordinates with `world-core.js` for nation registration.

### `server/world-actions.js`
**Action Dispatcher** - `ActionDispatcher` class that routes player actions through validation and execution. Handles tutorial progress tracking and dispatches actions to the appropriate world manager (build, move, attack, trade, etc.) within a transaction.

### `server/world-building.js`
**Building Manager** - `BuildingManager` class managing nation improvements, projects, and wonders. Handles build restrictions, timers, slot allocation (infrastructure/territory/time-based), costs, effects, and XP awards on build/demolish.

### `server/world-view.js`
**View Manager** - `ViewManager` class responsible for assembling and exposing world/nation state to clients. Builds view payloads including elite cosmetics, public nation data, and market visibility for frontend consumption.

### `server/rules.js`
**Rules VM Sandbox** - Loads game rules into a per-nation `node:vm` sandbox for player action validation. Injects shared systems (equipment, economy, war, diplomacy, research, etc.) into each sandbox. Provides `createRules()` and `clone()` helpers used by `world-core.js` and nation managers.

---

## 3. World Game Systems

### `server/world-zones.js`
**Zone Manager** - Manages game zones/regions: zone definitions, territory claims, zone ownership, and zone-based restrictions. Tracks which nations control which zones.

### `server/world-map.js`
**Map System** - `MapSystem` class for the world map: map generation, terrain, coordinates, nation positions, and map-level queries. Provides spatial data for movement and zone systems.

### `server/world-map-loot.js`
**Loot System** - `LootSystem` class handling map loot drops, chest contents, enemy drops, and loot table resolution. Distributes resources, equipment, and items found on the map.

### `server/world-move.js`
**Move System** - `MoveSystem` class handling nation/unit movement across the map: path validation, movement costs, cooldowns, territory transitions, and move execution.

### `server/world-nation.js`
**Nation Manager** - `NationManager` class managing nation records: creation, deletion, stats updates, territory management, and nation-level queries. Central CRUD for nation data.

### `server/world-war.js`
**War Manager** - `WarManager` class handling war declaration, combat resolution, battle calculations, casualties, territory capture, peace treaties, and war round processing.

### `server/world-military.js`
**Military Manager** - `MilitaryManager` class managing military units: creation, training, deployment, casualties, unit types, strength calculations, and military capacity.

### `server/world-diplomacy.js`
**Diplomacy Manager** - `DiplomacyManager` class handling diplomatic relations: treaties, alliances, ceasefires, war declarations, relation syncing, and shared technology between nations.

### `server/world-equipment.js`
**Equipment Manager** - `EquipmentManager` class managing equipment actions: opening chests (with luck/skill-based loot), equipping/unequipping items, skeleton keys, and item tier resolution. Persists nation state after chest opens via `saveNation`.

### `server/world-disease.js`
**Disease Manager** - `DiseaseManager` class simulating global and national disease outbreaks: spread mechanics, cure research, infection rates, and pandemic events.

### `server/world-elect.js`
**Election Manager** - `ElectionManager` class handling elections: candidate registration, voting, vote counting, election results, and term limits for government positions.

### `server/world-forum.js`
**Forum Manager** - `ForumManager` class for the world forum: threads, posts, motions, votes, congress elections, and world affairs discussion.

### `server/world-chat.js`
**Chat Manager** - `ChatManager` class handling world chat, alliance messages, and private messaging: message creation, read status, and chat routing.

---

## 4. World Economy

### `server/world-currency.js`
**Currency Manager** - `CurrencyManager` class managing nation currencies, balances, transactions, exchange rates, and world bank records (`worldBankRecord`).

### `server/world-market.js`
**Market Manager** - `MarketManager` class operating the player-driven market: listings, buy/sell orders, transactions, fees, search, and item/equipment/resource trading.

### `server/world-trade.js`
**Trade Manager** - `TradeManager` class managing player-to-player trades, foreign aid proposals, acceptance windows, and trade validation.

### `server/world-research.js`
**Research Manager** - `ResearchManager` class managing technology research: research points, tech levels, unlocks, research project completion, and tech tree navigation.

### `server/research.js`
**Research Data** - Research definitions and data: tech tree structure, research costs, prerequisites, and unlock conditions loaded from `assets/data/research/`.

### `server/research-effects.json`
**Research Effects Data** - JSON data file defining the effects of each research technology on nation stats, production, military, and economy.

---

## 5. World Special Features

### `server/world-casino.js`
**Casino Manager** - `CasinoManager` class coordinating casino games: Blackjack, Gambler Dice, Sovereign Wheel, Keno, and Scratch-Off. Handles table management, game routing, and casino economy.

### `server/world-lottery.js`
**Lottery Manager** - `LotteryManager` class managing the global lottery: ticket sales, drawings, jackpots, and prize distribution.

### `server/world-sports-wrestling.js`
**Sports Wrestling Manager** - `SportsWrestlingManager` class managing professional wrestling: shows, matches, storylines, championships, ratings, and wrestler management.

### `server/world-zone-modifiers.js`
**Zone Modifiers** - Zone modifier definitions and application: bonuses/penalties applied to nations based on zone control, terrain, or special zone effects.

### `server/world-claim.js`
**Claim System** - Territory claim mechanics: claiming unowned zones, dispute resolution, claim cooldowns, and territory transfer between nations.

---

## 6. Admin & Utilities

### `server/admin-system.js`
**Admin System** - User management (admins, bans, warnings), error tracking, action logging, bug reports, post moderation, and game analytics.

### `server/ai-manager.js`
**AI Manager** - `AIManager` class managing AI-controlled nations and entities: automated decision-making, AI turns, and bot behavior.

### `server/diagnostics.js`
**Diagnostics** - Ring-buffer logging with context redaction (tokens/passwords), session/nation context, and global error/unhandled-rejection hooks.

### `server/elite-view.js`
**Elite View Payload Builders** - Builds public per-nation elite entries (`eliteEntry`) and owner-only market slices (`marketSlice`) with cosmetic prefs and tenure data. Used by `world-view.js` and `rankings.js`.

### `server/lock.js`
**Lock Manager** - Distributed/process lock mechanism for preventing concurrent mutations on shared resources (nations, trades, wars) during server operations.

### `server/query-routes.js`
**Query API Routes** - Express routes exposing read-only GraphQL-like query API with permission-based field filtering, audit logging, and schema introspection for external clients.

### `server/rankings.js`
**Rankings** - Persistent bounded calendar aggregates for leaderboards: strength, wins, population, treasury, technology, research, construction, trade, and more. Serves elite cosmetics for public slices.

### `server/static.js`
**Static File Server** - Serves static assets (client JS, CSS, images, HTML) via Express. Handles asset routing and cache headers for the frontend.

### `server/hivemind-manager.js`
**HiveMind Manager** - Server-side HiveMind alliance AI manager for alliances with `governmentType === 'hiveMind'`. Manages AI state (`_hiveMindState`), traits, and automated alliance actions via `world.command()`.

---

## 7. Payments

### `server/payments/stripe-api.js`
**Stripe REST Client** - Native `fetch`-based Stripe API client (no official SDK). Handles payment intents, customer creation, subscription management, and refunds with idempotency keys.

### `server/payments/stripe-webhooks.js`
**Stripe Webhook Router** - Express route handling Stripe webhook events with HMAC signature verification. Routes `checkout.session.completed`, `invoice.payment_succeeded`, `customer.subscription.updated`, and other events to persistence handlers.

---

## Summary Statistics

| Category | File Count | Key Files |
|----------|-----------|-----------|
| Entry Point | 1 | server |
| World Core & Managers | 7 | world, world-core, world-login, world-actions, world-building, world-view, rules |
| World Game Systems | 13 | world-zones, world-map, world-map-loot, world-move, world-nation, world-war, world-military, world-diplomacy, world-equipment, world-disease, world-elect, world-forum, world-chat |
| World Economy | 5 | world-currency, world-market, world-trade, world-research, research |
| World Special Features | 5 | world-casino, world-lottery, world-sports-wrestling, world-zone-modifiers, world-claim |
| Admin & Utilities | 9 | admin-system, ai-manager, diagnostics, elite-view, lock, query-routes, rankings, static, hivemind-manager |
| Payments | 2 | stripe-api, stripe-webhooks |
| **Total** | **42+** | |

---

## Notes

- **Module Resolution**: Server files use relative `require()` paths and integrate with `core/data-persistence.js` for saving to `saves/db/<domain>.json`.
- **World Orchestration**: `server/world.js` instantiates all world managers and ties them together into a single `World` instance that processes commands and game events.
- **Rules Sandbox**: `server/rules.js` loads game rules into a per-nation VM sandbox using `node:vm`, injecting shared systems (equipment, economy, war, etc.) for player action validation.
- **Payments**: `server/payments/` uses native `fetch` against Stripe's REST API (no `@stripe/stripe-js` SDK dependency), with webhook HMAC verification for security.
- **Cross-Category References**: Server files reference `core/` (auth, databases, persistence) and `systems/` (game logic systems) modules extensively.
