# Empire.2 - Core Documentation

This document catalogs all core files in the Empire.2 codebase, organized by category with brief descriptions and file links.

---

## Table of Contents

1. [Core Engine & Game Loop](#1-core-engine--game-loop)
2. [Configuration, Colors & Themes](#2-configuration-colors--themes)
3. [Authentication & Security](#3-authentication--security)
4. [Data & Databases](#4-data--databases)
5. [Persistence & Backup](#5-persistence--backup)
6. [Systems & Utilities](#6-systems--utilities)

---

## 1. Core Engine & Game Loop

### `core/game-engine.js`
**Main Game Engine & Loop** - Central game loop, system initialization, UI updates, player authentication hand-off, and game state management. Bootstraps all game systems (economy, population, research, diplomacy, war, etc.) and exposes `window.GameEngine`.

---

## 2. Configuration, Colors & Themes

### `core/config.js`
**Game Configuration & Constants** - `GameConfig` singleton with starting nation values, formulas (population, land/infra/tech costs, tax revenue), building and military costs, government types, economic policies, aid settings, experience sources, and the `GameEvents` event enum. Exposes `window.GameConfig`.

### `core/colors.js`
**Faction Color Registry** - `GAME_COLORS` single source of truth for the 10 faction colors (hex codes and image paths). Provides lookup helpers (`getColor`, `colorHex`, `colorImage`, `colorForIndex`). Exposes `window.GAME_COLORS`.

### `core/theme-registry.js`
**UI Theme Registry** - Theme definitions (3 free + 10 elite), eligibility rules, migration aliases for legacy keys, validation for saving, and CSS path resolution (`cssPath`). Exposes `window.ThemeRegistry`.

---

## 3. Authentication & Security

### `core/auth/passport-config.js`
**Passport Auth Strategies** - Local (username/password), Google OAuth, and Discord OAuth strategies. Handles JWT generation/verification, password hashing with bcrypt, and user serialization.

### `core/auth/auth-routes.js`
**Auth API Routes** - Express routes for login, registration, Google/Discord OAuth callbacks, token verification, logout, account linking, and user profile retrieval.

### `core/auth/auth-middleware.js`
**Auth Middleware** - JWT token verification, Socket.IO authentication, rate limiting, CORS configuration, session configuration, and permission-check middleware.

---

## 4. Data & Databases

### `core/database-manager.js`
**Database Manager** - Orchestrates all 18 domain databases with file-based persistence (`saves/db/<domain>.json`), write-through saves, API key management, and query support. Exposes `window.DatabaseManager`.

### `core/databases/base-database.js`
**Base Database Class** - Common CRUD operations, indexes, filters, permission filtering, subscriptions, and file persistence shared by all domain databases.

### `core/databases/nation-database.js`
**Nations Database** - Nation records covering stats, economy, military, research, territories, relations, and wonder effects. Persisted to `saves/db/nations.json`.

### `core/databases/player-database.js`
**Players Database** - Player accounts, progression, skills, levels, XP, legendary levels, and settings. Persisted to `saves/db/players.json`.

### `core/databases/alliance-database.js`
**Alliances Database** - Alliance records, members, treaties, war participation, military coordination, and shared resources. Persisted to `saves/db/alliances.json`.

### `core/databases/war-database.js`
**Wars Database** - War records, rounds, damage, casualties, peace votes, and results. Persisted to `saves/db/wars.json`.

### `core/databases/treaty-database.js`
**Treaties Database** - Treaty records (pending, active, ended, rejected, expired) between nations. Persisted to `saves/db/treaties.json`.

### `core/databases/global-database.js`
**Global Database** - Global world state: averages, government/religion tallies, war stats, currency stats, population demographics, and pollution. Persisted to `saves/db/global.json`.

### `core/databases/sports-database.js`
**Sports Database** - Sports teams, leagues, rosters, player stats, injuries, and fan counts. Persisted to `saves/db/sports.json`.

### `core/databases/message-database.js`
**Messages Database** - World, alliance, and private messages with read status and attachments. Persisted to `saves/db/messages.json`.

### `core/databases/forum-database.js`
**Forum Database** - Articles, comments, motions, votes, tips, reports, and notifications. Persisted to `saves/db/forum.json`.

### `core/databases/worldbank-database.js`
**World Bank Database** - World bank prices, targets, inventory, loans, currency rates, and lottery state. Persisted to `saves/db/worldbank.json`.

### `core/databases/analytics-database.js`
**Analytics Database** - Analytics event logging (population changes, level-ups, etc.) with pruning and lookup by type/nation/player. Persisted to `saves/db/analytics.json`.

### `core/databases/award-database.js`
**Awards Database** - Nation and player award/achievement records with category tracking and export/import support. Persisted to `saves/db/awards.json`.

### `core/databases/account-database.js`
**Accounts Database** - User accounts with authentication, elite/subscription state, and market/monetary fields. Persisted to `saves/db/accounts.json`.

### `core/databases/session-database.js`
**Sessions Database** - User session tokens with expiration and invalidation. Persisted to `saves/db/sessions.json`.

### `core/databases/aid-database.js`
**Aid Database** - Aid transfer records between nations (sender, receiver, amount, type, status). Persisted to `saves/db/aid.json`.

### `core/databases/citizen-database.js`
**Citizens Database** - Individual citizen records with names, jobs, family ties, health, and relationships. Persisted to `saves/db/citizens.json`.

### `core/databases/market-database.js`
**Market Database** - Auditable transaction log (purchases, grants, token spends, Stripe events, reversals) with Stripe idempotency claims. Persisted to `saves/db/market.json`.

---

## 5. Persistence & Backup

### `core/persist-store.js`
**PersistStore** - Per-domain write-through JSON store backed by `saves/db/<domain>.json` with atomic writes, dirty-write coalescing, and ID generation utilities.

### `core/data-manager.js`
**Data Manager** - Client-side save/load slots, auto-save with compression, export/import, and integration with the enhanced data system. Exposes `window.DataManager_Instance`.

### `core/backup-system.js`
**Backup System** - Automatic full backups (every 10 min) and quick saves (every 1 min) to localStorage/IndexedDB with integrity verification, cleanup, and export/import.

### `core/data-integration.js`
**Data Integration System** - Wires DatabaseManager, API system, Backup system, and SyncManager together; handles auto-save on game events and full data export/import. Exposes `window.DataIntegration`.

### `core/persistence-init.js`
**Persistence Initialization** - Guarantees all data loads from `saves/db/*.json` on startup and flushes to disk on shutdown; handles graceful process exit on signals and uncaught exceptions.

### `core/query-system.js`
**Query System** - GraphQL-like read-only query API with permission-based field filtering, audit logging, and schema introspection for external clients (Discord bots, etc.).

### `core/sync-manager.js`
**Sync Manager** - Real-time data synchronization queue with conflict resolution, priority ordering, change tracking, and retry logic.

---

## 6. Systems & Utilities

### `core/admin-system.js`
**Admin System** - User management (admins, bans, warnings), error tracking, action logging, bug reports, post moderation, and game analytics. Exposes `window.AdminSystem`.

### `core/admin-init.js`
**Admin Initialization** - Wires admin event listeners, exposes the global bug-report shortcut (Ctrl+Shift+B), and the test-error shortcut (Ctrl+Shift+E).

### `core/error-system.js`
**Error System** - Comprehensive error handling with error codes, severity categorization, user-friendly messages, retry logic, emergency saves, and admin flagging. Exposes `window.ErrorSystem`.

### `core/event-system.js`
**Event System (EventBus)** - Pub/sub event system with queuing, one-time listeners, listener stats, and Diagnostics integration. Exposes `window.EventBus`.

### `core/diagnostics.js`
**Diagnostics** - Ring-buffer logging with context redaction (tokens/passwords), session/nation context, and global error/unhandled-rejection hooks. Exposes `window.Diagnostics`.

### `core/api-system.js`
**API System** - Read-only API with rate limiting, query caching, audit logging, and schema introspection. No write/mutation access is allowed for external clients.

### `core/aid-system.js`
**Aid System** - Manages aid transfers between nations with validation, cooldowns, amount limits, history tracking, and statistics.

---

## Summary Statistics

| Category | File Count | Key Files |
|----------|-----------|-----------|
| Core Engine & Game Loop | 1 | game-engine |
| Configuration, Colors & Themes | 3 | config, colors, theme-registry |
| Authentication & Security | 3 | passport-config, auth-routes, auth-middleware |
| Data & Databases | 20 | database-manager, base-database, + 18 domain databases |
| Persistence & Backup | 7 | persist-store, data-manager, backup-system, data-integration, persistence-init, query-system, sync-manager |
| Systems & Utilities | 10 | admin-system, admin-init, error-system, event-system, diagnostics, api-system, aid-system |
| **Total** | **44** | |

---

## Notes

- **Module Resolution**: All core files use dual compatibility — they attach to `window` globals for browser script tags and export via `module.exports` for Node.js/require.
- **Database Persistence**: All 18 domain databases persist to `saves/db/<domain>.json` with write-through (every mutation writes to disk immediately).
- **EventBus**: Most core systems communicate via `EventBus` (pub/sub) defined in `core/event-system.js`.
- **Diagnostics**: `core/diagnostics.js` provides ring-buffer logging used by the Error System and Event System for context capture.
- **Legacy Data Location**: Client-side localStorage saves use `dominion_wars_*` keys; server file-based databases use `saves/db/<domain>.json`.
