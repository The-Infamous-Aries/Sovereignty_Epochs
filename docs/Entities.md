# Entities

All 18 entity files in the game, scanned repo-wide on 2026-12-12. Every entity lives in [`entities/`](../entities/) — there are no entity definitions anywhere else (everything in `systems/`, `server/`, and `core/` is a *system*, *manager*, or *database* that operates on these entities; see [Not entities](#not-entities)).

**The pattern:** an entity owns *state* (plus `serialize()` / `deserialize()` for saving). Game logic lives in systems, not entities — e.g. `NationSystem` calculates on a `Nation`, `WarSystem` fights with `MilitaryUnit`s, `BlackjackSystem` runs `CasinoTable`s. Most entities are dual-loaded: exposed as a `window.*` global for the browser and via `module.exports` for Node/the server VM sandbox.

## Summary

| Entity | File | What it is | Instances |
|---|---|---|---|
| Nation | [Nation.js](../entities/Nation.js#L19) | A nation/ruler's entire state: land, infra, tech, money, resources, flag, edicts | Singleton (`window.Nation`); many via `new NationClass()` |
| Player | [Player.js](../entities/Player.js#L235) | The human/AI player behind a nation: XP, levels, 16 skills, legendary prestige | Singleton (`window.Player`); many via `new PlayerClass()` |
| GlobalWorld | [GlobalWorld.js](../entities/GlobalWorld.js#L12) | Persistent whole-world state: global averages, strikes, tallies, demographics | Exactly 1 (`window.GlobalWorld`) |
| Citizen | [Citizen.js](../entities/Citizen.js#L6) | One simulated person in a nation: age, job, health, happiness, family, death | Many per nation |
| MilitaryUnit | [MilitaryUnit.js](../entities/MilitaryUnit.js#L6) | One military formation (soldiers, tanks, aircraft, ships, spies, missiles, nukes) | Many per nation |
| Building | [Building.js](../entities/Building.js#L6) | One built thing: improvement, project, or wonder, with condition and workers | Many per nation/city |
| Technology | [Technology.js](../entities/Technology.js#L6) | One research technology plus its research state (cost, prerequisites, progress) | One per technology researched/available |
| Team | [Team.js](../entities/Team.js#L10) | A nation's sports team for one sport: roster, stadium upgrades, fans, record | One per nation per sport |
| Alliance | [Alliance.js](../entities/Alliance.js#L8) | An alliance of nations: members, government/roles, skills, XP/level | Many (one per alliance) |
| HiveMindAI | [HiveMindAI.js](../entities/HiveMindAI.js#L141) | Autonomous AI that fully runs a Hive Mind alliance (treaties, war, members, skills) | One per Hive Mind alliance |
| AwardSystem | [AwardSystem.js](../entities/AwardSystem.js#L20) | Cosmetic achievement tracking for nations and players (no gameplay bonuses) | Singleton instance (`window.AwardSystem`) |
| Casino | [Casino.js](../entities/Casino.js#L10) | One nation's casino state: wheel effects, free-unit credits, tickets, per-game stats | One per nation (`rules.casino`) |
| CasinoTable | [CasinoTable.js](../entities/CasinoTable.js#L13) | A live multiplayer blackjack table (1–6 players vs. a shared dealer) | Many in-memory tables (server) |
| CasinoSeat | [CasinoSeat.js](../entities/CasinoSeat.js#L9) | One seat at a blackjack table: hand, bet, insurance, split/double state | 6 per `CasinoTable` |
| CasinoDiceTable | [CasinoDiceTable.js](../entities/CasinoDiceTable.js#L13) | A live multiplayer craps-style dice table (1–6 players, shared roll, jackpot) | Many in-memory tables (server) |
| CasinoDiceSeat | [CasinoDiceSeat.js](../entities/CasinoDiceSeat.js#L9) | One seat at a dice table: occupant, bets this round, shooter status | 6 per `CasinoDiceTable` |
| CasinoDiceBet | [CasinoDiceBet.js](../entities/CasinoDiceBet.js#L9) | A single dice-table wager (house-banked or player-backed/P2P) | Many per seat per round |
| CasinoCardSet | [CasinoCardSet.js](../entities/CasinoCardSet.js#L16) | Card-art registry mapping card-set IDs to image paths (not a class — see below) | Static registry, no instances |

---

## Core state

### Nation — [Nation.js](../entities/Nation.js#L19) · `NationClass`
The central entity: one ruler's whole nation. Holds identity (name, leader, government, religion, flag, motto, capital), core stats (`land`, `infra`, `tech`, derived `population`, `happiness`, `stability`, `reputation`), economy (`money`, `taxRate`, taxable income/revenue, `debt`, stacked taxes/bills), plus `resources`, `equipment` inventory, `relics`, `edicts` + synergy tracking, territory/relations, national pet/food/water choices, citizen-demand timers, and the `activityLog`. Also provides flag/pet/food/water getters-setters, research-benefit application, daily/monthly/yearly handlers, and `create()` / `serialize()` / `deserialize()`. A placeholder singleton `window.Nation` is created at load and replaced when a real nation is created/loaded; AI nations use `new NationClass()`. Loaded in the browser (`index.html`) and in the server rules VM (`server/rules.js`).

### Player — [Player.js](../entities/Player.js#L235) · `PlayerClass`
The player behind a nation: identity, faction, and progression. Leveling runs 70 levels per legendary cycle (`XP_BASE_PER_LEVEL = 234`, growth ×1.025); at level 70 the player may voluntarily "Go Legendary," resetting to level 1 with `legendaryLevel` +1. Grants 3 skill points per level (+3 at icon milestones 10/20/…/70) across 16 skills defined in `SKILL_DEFS` (cost table 1+2+…+10 = 55 points to max one skill). Also tracks energy/intuition pools, statistics, achievements/titles, settings, active effects, and `applyToNation()` (skill bonuses flow onto the nation). Event-driven XP from territory/building/research/battle/alliance/treaty/spy events. Like Nation, a placeholder singleton `window.Player` is replaced on load/create; additional instances via `new PlayerClass()`. Loaded in the browser and the server rules VM.

### GlobalWorld — [GlobalWorld.js](../entities/GlobalWorld.js#L12) · `GlobalWorldClass`
Pure state holder for everything global and persistent (calculation logic lives in `systems/World/global-system.js`): world averages for the 8 nation factors, previous averages, recent nuke/missile strike history and cumulative pollution, government/religion tallies with majority/suggested values, war and military-unit stats, currency stats, population demographics, disease stats, sports global stats, the global player-skill standard, special-offer state, and tuning config. Exactly one instance, `window.GlobalWorld`. Loaded in the browser.

### Citizen — [Citizen.js](../entities/Citizen.js#L6) · `Citizen`
One simulated person inside a nation. Generates and tracks name/family, age/age-group and life stages, gender/orientation, occupation/education/literacy, health, happiness, income/wealth, social class, loyalty, political leanings/cultural values, ethnicity/religion/language, life events, achievements, and relationships (spouse/partner/parents/children, plus widowed/divorced/broken-up tracking). Ages yearly (`ageOneYear()`), can change job/retire, pays taxes, gets nation-driven happiness/health/loyalty/employment updates, and dies (`die()` notifies relationships). Contributes productivity/stats back to its nation. Many instances per nation; persisted via `core/databases/citizen-database.js`. Loaded in the browser.

---

## Things a nation owns

### MilitaryUnit — [MilitaryUnit.js](../entities/MilitaryUnit.js#L6) · `MilitaryUnit`
One military formation of a single type (`soldiers`, `tanks`, `aircraft`, `ships`, `spies`, `missiles`, `nukes`) with quantity, condition/readiness, experience, and morale. Computes base/effective strength and maintenance cost from nation/war-system data, feeds (and removes) its strength contribution to the nation's military totals, and handles deploy/recall, repair, resupply, train, combat (`calculateCombatOutcome`, `takeCasualties`), upgrades/specializations, reinforce, split/merge, and a per-unit event history. Many instances per nation; loaded in the browser and the server rules VM.

### Building — [Building.js](../entities/Building.js#L6) · `Building`
One individual building instance (`improvement`, `project`, or `wonder`) in a nation/city. Tracks level/max level, condition (0–100), efficiency, quantity, maintenance and power costs, worker capacity/assignment, and its effects/bonuses/production/consumption (pulled from the nation's building systems, with fallback data). Applies and removes its effects on the nation, upgrades, repairs, does maintenance, updates efficiency from condition/workers, and keeps an event history. Many instances per nation; loaded in the browser.

### Technology — [Technology.js](../entities/Technology.js#L6) · `Technology`
A single research technology and its research state: category, tier, cost, time, prerequisites, rarity/difficulty, effects/unlocks/bonuses, applications, and what it obsoletes — sourced from the research data files (with fallback data). Tracks `isResearched` / `isBeingResearched` / `researchProgress`, who researched it (`researchedBy`, first discoverer), collaborators and their collaborative bonus, and applies its effects to a nation on completion. Loaded in the browser.

### Team — [Team.js](../entities/Team.js#L10) · `Team`
A nation's team for one sport (`basketball`, `hockey`, `soccer`, `football`). Starts empty (no auto-roster) with 0 fans and spends nation funds directly. Holds stadium facility levels 0–10 (seating, gym, medical center, youth academy, fan experience, concessions, technology) and the resulting capacity/bonus fields, player roster (`players` map, `roster` starters by position, `subs`), revenue/expenses, season record `stats`, `fans`/`fanLoyalty`, injuries, drafts count, and contract-expiry warnings. Mostly a data holder: roster lookup helpers plus `serialize()`/`deserialize()`; matches/training/drafting live in `systems/Sports/*`. Persisted via `core/databases/sports-database.js`; loaded in the browser and read directly by `server/world-sports-wrestling.js`.

---

## Alliances, AI, and awards

### Alliance — [Alliance.js](../entities/Alliance.js#L8) · `Alliance`
One alliance of nations (player- or AI-led). Holds identity (name, acronym, description, color), a government structure (`democratic`/`custom`/…: roles map with members/permissions/requirements, custom roles, founder, current leaders), members + member history/activity and invitations, progression (level, XP, skill points, alliance `skills`), diplomatic stance/treaties/relations, war participation and military coordination, shared resources, statistics, and customization unlocks. Handles role assignment/permissions, skill upgrades and their effects, daily effects/unity bonuses/resource sharing, and color/government changes (with cooldowns). One instance per alliance; persisted via `core/databases/alliance-database.js`. Loaded in the browser.

### HiveMindAI — [HiveMindAI.js](../entities/HiveMindAI.js#L141) · `HiveMindAI`
An autonomous AI bound to a single `Alliance` instance (constructor requires a valid alliance). Gives the alliance a generated name (3×100-part name generator) and a personality (weighted traits that evolve/learn from outcomes) plus per-check memory timestamps and a decision history. Its daily `tick()` (called by `AllianceSystem.processGovernmentDaily`) evaluates and executes treaties, war declarations, membership kicks/applications/invitations, treasury spending, settings changes, skill upgrades, and role assignments — so a Hive Mind alliance runs with no human leader. Persisted per-alliance (static `deserialize(data, alliance)`); driven server-side by `server/hivemind-manager.js`. Loaded in the browser.

### AwardSystem — [AwardSystem.js](../entities/AwardSystem.js#L20) · `AwardSystem`
Achievement tracking **despite living in `entities/`** — it is really a tracker/system in entity clothing. Defines tiered, cosmetic-only awards (id, name, category, icon, threshold, counter-vs-peak type) across all game mechanics, stored per nation and per player. Its `checkNationAwards()` / `checkPlayerAwards()` read values off `nation.statistics.*`, `money`, `tech`, `population`, military counts, and `player.statistics.*`, award new tiers (removing superseded lower tiers), and emit `award_unlocked`. Definitions come from `assets/data/awards/*.js`. Exposed as a singleton **instance** (`window.AwardSystem = AwardSystemInstance` — note: the global is the instance, not the class). Loaded in the browser right after the award data files.

---

## Casino

Casino entities split into per-nation persistent state, and live server-side multiplayer tables. Table/seat/bet objects are in-memory while a game runs; serialized table snapshots are stored on the nation's `Casino` state (`blackjackTables`, `gamblerDiceTables`).

### Casino — [Casino.js](../entities/Casino.js#L10) · `CasinoClass`
One nation's casino state, attached to its rules state as `rules.casino`. Holds persistent Sovereign Wheel effects (free next project, wonder-cooldown reset, free-bills days), redeemable free-unit credits per unit type plus land/infra (redeemed at purchase time, waiving money/resource cost only), active blackjack and gambler-dice table snapshots, keno tickets, scratch-off cards, wheel state, and per-game statistics (wheel, keno, blackjack, gambler dice, scratch-off) used for XP/achievements/display. One instance per nation; logic lives in `systems/Casino/*`. Loaded server-side (`systems/Casino/casino-system.js` requires it).

### CasinoTable — [CasinoTable.js](../entities/CasinoTable.js#L13) · `CasinoTable`
A stateful live blackjack table for 1–6 real players against a shared dealer hand, persisting in memory across rounds (bet → deal → hit/stand → settle). Owns the shuffled shoe (3 decks/156 cards, penetration reshuffle target, burn card), dealer hand and hole-card reveal, 6 `CasinoSeat`s, current-seat turn tracking, and bet limits. Helpers (`getBlackjackCardValue`, `isSoftHand`, `shuffleShoe`) are exported alongside the class. Game flow lives in `systems/Casino/cards/blackjack-system.js`, which `require()`s it server-side.

### CasinoSeat — [CasinoSeat.js](../entities/CasinoSeat.js#L9) · `CasinoSeat`
One seat (0–5) at a `CasinoTable`: occupying nation/user, status (`empty/waiting/betting/playing/stood/busted/blackjack/surrendered`), hand, bet, insurance bet/decision, doubled/split state (main + split sub-hand), and a 30-second turn timer. Provides hand-value/blackjack/busted checks and split/double/surrender legality; `calculateHandValue`/`getCardValue` helpers are exported alongside. Server-side only, via `CasinoTable`/`blackjack-system.js`.

### CasinoDiceTable — [CasinoDiceTable.js](../entities/CasinoDiceTable.js#L13) · `CasinoDiceTable`
A stateful live craps-style dice table for 1–6 players betting on one shared roll (bet → roll → settle, across multiple rounds). Configurable die size (`d4`–`d20`), dice count (1–5), shooter seat, craps point state, 6 `CasinoDiceSeat`s, progressive jackpot pool with contribution %, bet limits, rake, and last-roll result. Flow lives in `systems/Casino/dice/gambler-dice-system.js`, which `require()`s it server-side.

### CasinoDiceSeat — [CasinoDiceSeat.js](../entities/CasinoDiceSeat.js#L9) · `CasinoDiceSeat`
One seat (0–5) at a `CasinoDiceTable`: occupying nation/user, status (`empty/waiting/betting/rolled/sitting_out`), this round's `CasinoDiceBet`s, shooter flag, and per-round wagered/won totals. Server-side only, via `CasinoDiceTable`/`gambler-dice-system.js`.

### CasinoDiceBet — [CasinoDiceBet.js](../entities/CasinoDiceBet.js#L9) · `CasinoDiceBet`
A single dice-table wager: seat/nation/user, bet type and target (face, range, sum, or point), amount, payout multiplier, true odds and house edge, and jackpot flag. Supports **house-banked** bets (against the World Bank pool) and **P2P backing** bets (`backedBy` seat + backer nation). Settles to `won`/`payout` after the roll. Server-side only, via `CasinoDiceSeat`/`gambler-dice-system.js`.

### CasinoCardSet — [CasinoCardSet.js](../entities/CasinoCardSet.js#L16) · *(no class)*
The one file in `entities/` that is **not** an entity class and has no `serialize()`/`deserialize()`. It is a static registry (`CARD_SET_REGISTRY`, `DEFAULT_CARD_SET`, `SUITS`, `RANKS`) mapping each blackjack card-set ID (Artistic, Classic, …) to its asset folder and a `cardPath(suit, rank)` function, plus helpers `resolveCardPath`, `resolveCardBack`, `getCardSetIds`, `getCardSetName`, `getCardSetPreviews`. Intent: the server deals logical cards (suit + rank only) and each browser renders card images from the player's selected set (`settings.ui.cardSet`). ⚠️ As of this scan, nothing in `*.js`/`*.html` outside this file references it — it appears unwired/unloaded; verify before relying on it.

---

## Not entities

A repo-wide scan for entity-style classes (`class …Entity`, `Entity` headers) found **no entity files outside `entities/`**. Look-alikes that are *not* entities:

- `systems/**` — game-logic classes (e.g. `WarSystem`, `EconomySystem`, `BlackjackSystem`) that operate on entities.
- `server/world-*.js` — server managers/dispatchers (e.g. `NationManager`, `WarManager`, `CasinoManager`); `server/world.js` (`World`) owns scheduling/persistence.
- `core/databases/*-database.js` — persistence adapters (`NationDatabase`, … extends `BaseDatabase`) that sync *from* entities via `syncFromEntity()`; the entity's `serialize()` remains the source of truth.
- `core/*-system.js`, `core/game-engine.js`, `core/data-persistence.js` — engine/infrastructure (event bus, saving/loading wrappers for plain-object records like wars, treaties, accounts, messages).

Some persisted records (wars, treaties, forum posts, accounts…) are plain objects with no entity class at all — they are saved/loaded as records through `core/data-persistence.js`, not via an `entities/` file.

## Loading summary

| Where loaded | Entities |
|---|---|
| Browser (`index.html` script tags) | Player, AwardSystem, Citizen, Nation, MilitaryUnit, Building, Technology, Alliance, Team, HiveMindAI, GlobalWorld |
| Server rules VM (`server/rules.js`) | Player, Nation, MilitaryUnit (others pulled in via `require()` by their systems) |
| Server `require()` only | Casino, CasinoTable, CasinoSeat, CasinoDiceTable, CasinoDiceSeat, CasinoDiceBet (Team also read directly by `server/world-sports-wrestling.js`) |
| Not loaded anywhere found | CasinoCardSet |
