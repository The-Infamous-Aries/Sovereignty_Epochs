# Plan: Correct save/load persistence — bridge world.state to per-domain JSON databases

## Context (audit findings)

- **Split-brain:** `World.transact()` (`server/world.js:473`) snapshots and rewrites all of `saves/world.json` (2.3 MB) on every action/tick. `World.restore()` reads only that file. Domain DBs in `saves/db/*.json` are write-only mirrors, never hydrated into the world on boot.
- **Most domain files are empty** (nations, players, treaties, wars, alliances, aid, citizens, forum, messages, sports, global, analytics = 0 records) while `accounts.json` has 166 records vs 12 nations in `world.json` — orphans accumulated across `world.json` resets. `DatabaseManager.loadAll()` is a no-op report; each `BaseDatabase` loads itself at `require()` time and nothing feeds it to `World`.
- **Many domains are never saved at all:** treaties, alliances, aid, motions/votes, elections, offers, citizens, sports/wrestling, lottery/casino, map, XP goals, bug reports. Scattered fire-and-forget `saveX()` call-sites exist for some others (`.catch(console.error)` only).
- **`wireAutoSave()` is likely dead:** it listens on the Node `EventBus`, but `Nation`/`Player` emit on the VM-sandbox `EventBus` created in `server/rules.js`.
- **Schema mismatches vs live shapes:** treaty DB requires `partyA/partyB/createdBy` (server uses `from/to`); war DB requires `type` and normalizes `attacker→attackerId` (server uses `attacker/defender/sides/...`); aid DB requires `fromNationId/toNationId/createdAt` (server uses `from/to/endsAt`); query system expects `partyA/B`, `sideA/B`, domain `world` (DB is `global`).
- **`Nation.serialize()` (`entities/Nation.js:535`) loses fields:** no `id/playerId/allianceId/loans/currencyBalances/improvements/projects/wonders/nationStats/...`, and `relations` as object vs restore's `[...map]` array. `Player.serialize()` omits `currentEnergy/currentIntuition`. `rules.snapshot()` (`server/rules.js:268`) captures everything correctly.
- **Known bugs:** article delete calls `saveArticle()` before deleting (resurrects); chat reactions never persisted; three-way conflated lottery pools (`server.js:93` loads `worldbank.lotteryPool`, `worldBankRecord()` writes `lottery:{pool,...}`); `AuditLogger` constructs a new `AnalyticsDatabase` per log (instances overwrite each other's file); `BaseDatabase.saveData()` rewrites the whole file per mutation.
- **Approved:** full wipe and fresh start (current `saves/*` deleted at rollout; legacy currency keys already migrated in `rules.js`).

## Decisions

| # | Decision |
|---|---|
| Runtime model | **Bridge pattern (Option A):** `world.state` stays the in-memory working set, managers unchanged. Boot hydrates `world.state` from domain JSONs. After each successful `transact()` commit, one bridge diffs DB-current records vs records extracted from live state and flushes upserts/deletes (1 record per entity), batch-written once per touched file. Rollback = no flush on throw. |
| Canonical ID (Q1) | **Single UUID (Option A):** one `randomUUID()` minted once at account creation, used verbatim as `accounts.id = players.id/playerId = nations.id/playerId = sessions.accountId = citizens.nationId = market.accountId` and FK in treaties/wars/trades/sports/wrestling/goals/votes. Asserted at save time. |
| Filenames (Q2) | Keep `nations`, `messages`. New `wrestling.json`; per-sport files `sports-basketball.json`, `sports-hockey.json`, `sports-soccer.json`, `sports-football.json` (+ `sports-meta.json` for shared engine singletons — see Assumptions). `awards.json` dropped, awards folded onto `players`. |
| Homes (Q3) | Trades & aid → `trades.json` (supersedes `aid.json`); all map → `map.json`; XP goals → `goals.json`; election + ballots → `votes.json`; relic spawns → `relics.json` (+ `nation.relics` synced via nations record); rankings computed live, never persisted; `globalResources` + `globalWorld` → `global.json`; receipts → `market.json`. |
| Settings (Q4) | Stay in `players` (`player.settings`), as today. |
| Deletes/backlog (Q5) | Deleted: treaties on cancel/reject/expire, expired sessions, ended motions, chat/forum items deleted in-game. Kept as backlog: wars (ended stay in working set → mirror), trades/aid offers (LOG policy, below). Congress rewritten each election; `nation.statistics.timesElectedCongress` retained. |
| Casino/lottery (Q3b) | `casino.json` 1 global singleton (`lotteryPool` single source, sub-system states, live tables as today); per-nation casino only inside `nations` record. Pet lottery stays embedded as `lottery` field of the single `worldbank` record. |
| World meta (Q4b) | Slim meta-only `world.json` (`version, startedAt, day, revision, lastProcessed, worldName, migrations`), written atomically last per commit. Meta/DB presence mismatch = loud startup error. `snapshot()` remains in-memory only (rollback + internal shape). |
| Backlog policy (Q5b) | Per-domain sync policy: **MIRROR** (upsert changed + delete removed) or **LOG** (insert/update-only; explicit terminal writes; hydrate filters terminal records out of the working set). Market/log domains keep direct writes. |

## Target domain table

All files under `saves/db/` (file format per `BaseDatabase`: `{version, lastModified, record_count, data:{id:record}}`).
Record field names = **live server names** (`from/to`, `attacker/defender`, `author`, …); DB normalizers deleted. The follow-up query phase maps these to its permission schema — no renames needed here.

| File | Record id | Record shape source (builder reads live working set) | Policy | Delete / terminal rule |
|---|---|---|---|---|
| `accounts.json` | accountId (UUID) | `state.accounts[id]`: `id, username, passwordHash, email, authProvider, googleId, discordId, profilePicture, emailVerified, joinDate, lastLogin, isActive, isAdmin, adminLevel, role, nationId, tokens, purchasedCounter, negativeTokenBalance, elite, goldStreakMonths, lastGoldInvoiceAt, lifetimeSpendUsdCents, subscription, isAI, aiPersonality, aiTemplate, aiTraits, aiRelationships` | MIRROR | never deleted by bridge |
| `players.json` | playerId (= nationId) | `rules.snapshot().player` + `{id, playerId, nationId}` + `awards[]` (folded, see step 3.4); includes `settings`, `skills`, `achievements[]`, `titles[]`, `activeEffects` entries, `currentEnergy/currentIntuition` from live player | MIRROR | only with nation (n/a today) |
| `nations.json` | nationId | `rules.snapshot().nation` verbatim (incl. `relations` entries-array, `technologies` array, `improvements/projects/wonders`, `loans`, `currencyBalances`, `allianceId`, `nationStats`, `statistics`, `relics`) + `{id, playerId, casino, randomState}` | MIRROR | — |
| `citizens.json` | citizenId | `state.citizens[nationId][]`, whitelist from `Citizen.serialize()` + `nationId` stamped | MIRROR (per nation diff) | removed citizen / replaced client array contents deleted |
| `sessions.json` | `hash(token)` | `{id, accountId, tokenHash: id, expires, createdAt (carried from prior record, else now)}` | MIRROR | expired pruned in builder extract; logout delete |
| `treaties.json` | treatyId | `state.treaties[id]` verbatim: `id, from, to, type, status, compensation, duration, createdAt, expiresAt, acceptedAt, endsAt` | MIRROR | deleted on cancel/reject/expire (manager touchpoints, step 5) |
| `wars.json` | warId | `state.wars[id]` verbatim incl. `attacker, defender, sides, participants, wins, damage, counterUnits, sabotageStrikes, lossOfFaith, peace, status, round, result, endsAt` (inventory `ensure()` defaults in `server/world-war.js`) | MIRROR | ended wars retained (backlog) |
| `alliances.json` | allianceId | `state.alliances[id]` verbatim: `name, acronym, color, description, government, founder, members, applications, treasury, open, createdAt, colorChangedAt, governmentChangedAt, skills, skillPoints, statistics, treaties, log` | MIRROR | deleted when alliance disbands (already `delete state.alliances`) |
| `messages.json` | messageId | `state.messages[]`: `id, author, body, channel, target, createdAt, reactions?`; `author` = canonical nationId | MIRROR | in-game delete + 2000-cap trim (system deletion) |
| `forum.json` | articleId | `state.articles[id]` verbatim incl. embedded `comments[]` and `reactions{}` (v1: comments not separate records) | MIRROR | article/comment delete removes/updates record (bug fixed) |
| `motions.json` | motionId | `state.motions[id]` verbatim: `id, type, title, body, author, faction, scope, parameters, votes{voter:{vote,faction,at}}, status, createdAt, endsAt, threshold, effectEndsAt, support?, factionResults?` | MIRROR | deleted at fail-tally and at effect expiry (step 5); passed-permanent retained |
| `votes.json` | `election` singleton + voter nationId | election: `{id:'election', opensAt, endsAt, status, representatives}`; ballot: `{id: voterId, nationId: voterId, targets[]}` from `state.electionVotes` | MIRROR | ballots cleared at tally (existing `electionVotes={}`) → records deleted; representatives overwritten each cycle |
| `trades.json` | offer/aid/slot id | offers: `state.offers` `{id, owner, side, resource, amount, price, status, createdAt}` + terminal fields; diplomacy aid: `state.aid` `{id, from, to, type, amount, status, endsAt, createdAt}`; trade-aid slots decomposed 1-per-slot from `tradeAidSystem.slots` (inventory shape in step 1.1) | **LOG** | terminal records kept forever; hydrate loads only `open/returning` + live slots into working set |
| `market.json` | txn id / receipt id | Direct-write txn log (existing `MarketDatabase` types) + receipt records `kind:'receipt'` mirrored from `state.receipts` working set (kind-scoped: bridge never deletes txn kinds, txn writer never touches receipts) | LOG + kind-mirror | txn log append-only; receipts mirror |
| `worldbank.json` | `world_bank` singleton | `worldBankRecord(world)` fields (`prices, targets, inventory, seeded, loanRate, loans, foodWaterPurchaseHistory, currencyRates, currencyHistory, spending, currencyRates100k, investPressure, dominance`) + `lottery: state.lottery`. `globalResources` removed (lives in global) | MIRROR (singleton upsert) | — |
| `casino.json` | `casino_state` singleton | `casinoSystem.getState()` minus `nationCasinos`: `{lotteryPool, sovereignWheelSystem, kenoSystem, scratchOffSystem, blackjackSystem, gamblerDiceSystem}` incl. live tables | MIRROR (singleton upsert) | `nationCasinos` removed — rebuilt from nations records on hydrate |
| `sports-basketball/hockey/soccer/football.json` | entity id, `kind` tag | Adapter splits sports `engine.getState()`: `team` (playerIds + roster/subs/injuries as entries, no embedded player copies), `player` (global map, filtered by sport, incl. free agents), `league`, `tournament`, `match`, `bet` records | MIRROR | entity removed from engine maps → record deleted; finished matches/bets retained in engine today → backlog retained |
| `sports-meta.json` | `sports_engine` singleton | `{seasonCycle, nationSportStats, draftBoards, aiTeams}` shared across sports | MIRROR | — |
| `wrestling.json` | nationId (promotion) / wrestlerId / `wrestling_meta` | Adapter splits wrestling `getState()`: `promotion` records keyed by nationId, `wrestler` records, singleton `{massPpvCycleDay, massPpvRegistrations}` | MIRROR | promotion/wrestler removed from engine → deleted |
| `map.json` | `"x,y"` / `extent` / loot id | Tiles from `state.territories` (inventory record shape in step 1.1) + `{id:'extent', ...mapExtent}` + loot records from `state.mapLoot` | MIRROR | tile owner/variation upsert; loot claimed → deleted |
| `goals.json` | nationId / `tutorial_<nationId>` | `{id: nationId, kind:'goals', ...XPGoalsSystem.serialize()}` + tutorial records from `state.tutorialState` | MIRROR | — |
| `relics.json` | `relics_state` singleton / relic instance id | Singleton: spawn schedule fields from `relicSystem`; active: 1 record per `relicSystem.activeRelics[]` entry. `nation.relics` inside nations record syncs via nations diff in same tx | MIRROR | despawn/expire → active record deleted |
| `global.json` | `global_state` singleton | `{...state.globalWorld}` (plain-object live shape incl. averages/disease) + `globalResources: state.globalResources` | MIRROR (singleton upsert) | — |
| `analytics.json` | event/report id, `kind` tag | `bug_report` from `state.bugReports`, `debug_error` from `state.debugErrors` (mirror); `moderation` from `state.moderationHistory` (mirror, working set capped 500); `query_audit` + analytics events direct-write LOG (singleton `AnalyticsDatabase` via manager) | Mixed by kind | moderation trimmed → mirror-deleted with working set; bugs/audit append-only |
| `world.json` (meta) | — | `{version, startedAt, day, revision, lastProcessed, worldName, migrations}` | written last per commit | presence contract with DBs (step 4) |

Deleted files: `saves/db/aid.json`, `saves/db/awards.json`, `saves/db/sports.json`, `saves/db/accounts.json.bak-task31`, old `world.json` contents (replaced by slim meta). Rankings: no file (`state.rankings` persistence removed; computed live from rules).

## Implementation steps

### Phase 0 — Preparation
1. Inventory all current `saveX()` / `DatabaseManager_Instance.get()` / `world.save()` call-sites (`grep` across `server/`, `server.js`, `core/`, `systems/`) into a checklist for Phase 5 removal. Note tests stubbing `core/data-persistence` (e.g. `server/world-market.js` test stub) — those stubs must be updated to the bridge.
2. Confirm `git status` clean-ish; current saves are disposable (wipe at Phase 7, not now — tests run against temp dirs).

### Phase 1 — Field inventory, schemas, DB layer
1. **Live-shape inventory** (output: draft of `docs/persistence.md` domain table): for each domain, list every field written by its manager(s). Sources: `server/world-diplomacy.js` (treaty/aid/alliance), `server/world-war.js` + `world-military.js` `ensure()` (war), `systems/Resource/trade-aid-system.js` (slots), `server/world-map.js` (territory record, `mapLoot`), `server/world-lottery.js`, `systems/Casino/*` `getState()`, `entities/GlobalWorld.js` `serialize()` vs live `state.globalWorld`, `entities/Citizen.js` `serialize()`, `server/world-market.js` (receipts shape), `XPGoalsSystem.serialize()`, `server/admin-system.js` (bug/debug/moderation record shapes). Resolve implementation-time unknowns flagged in Risks.
2. **`core/databases/base-database.js`:** add `bulkApply(ops)` — apply insert/update/delete ops in memory (indexes maintained), validate once per record, then a single `saveData()` per call. Add DB-dir override: `process.env.EMPIRE_DB_DIR` or constructor option, default current `saves/db` (enables isolated tests; today tests pollute the real saves). Keep atomic tmp+copy write.
3. **Rewrite schemas to live shapes** per domain table. Required = record `id` + FK ids + `kind`/`status` discriminators; types from inventory. Remove now-wrong normalizers (treaty `partyA/B`, war attacker rename, message author rename) — builders emit live names.
4. **New/changed DB classes:** add `motions`, `votes`, `trades`, `map`, `goals`, `relics`, `casino`, `wrestling`; parameterize sports as `SportsDatabase(sport)` → `sports-<sport>` with kind-tagged loose schema + `sports-meta`; delete `AidDatabase`/`AwardDatabase` registrations; update `core/database-manager.js` registry (names above). `MessageDatabase` keeps name/file `messages.json`.
5. Remove `generate*Id()` fallback usage from all save paths (ids minted once by managers/`randomUUID`); methods may remain unused or be deleted — no dynamic id generation in DB layer.

### Phase 2 — Canonical ID enforcement
1. `core/databases/account-database.js`: `createAccount` id = supplied id or `crypto.randomUUID()` (delete `account_…` fallback). OAuth paths (`core/auth/passport-config.js`, `auth-routes.js`) pass no id today → now receive UUIDs; verify JWT `decoded.id` flows unchanged (`server.js` `/api/login-oauth`, `/api/player-status`, `/api/nation-create` `existingId` link already preserves it).
2. Verify AI seeding (`server/ai-manager.js`) mints UUID nation ids and creates matching account/player records through the same paths.
3. Save-time assertion (in bridge builders + DB insert guard for core domains): `accounts.id`, `players.playerId`, `nations.playerId`, and present FKs (`citizens.nationId`, `sessions.accountId`, `market.accountId`, `treaties.from/to`, `wars.attacker/defender`, `trades.owner/from/to`, `goals.id`) must match UUID format. Exemptions: sports AI-team `nationId` (`isAI` teams), wrestler free agents (`nationId/promotionId` nullable), map tile ids (`"x,y"`). Violation = thrown error naming domain/id/field (loud, traceable) — during development; flush errors are caught at commit boundary, logged structured, and counted (Phase 6) so a bad record never silently partially-saves.

### Phase 3 — Persistence bridge (`core/persistence-bridge.js`, new)
1. **Policy + adapter table** mirroring the domain table above. Each adapter: `extract(world) → Map<recordId, record>`, `hydrate(records, world) → state fragment`, `policy: 'mirror' | 'log'`, owned kinds (for mixed files).
2. **Builders** read live state (never `Nation.serialize()`/`Player.serialize()`):
   - players/nations from `rules.snapshot()` per rules entry (reuse existing snapshot shape so `createRules(day, saved)` restore works unchanged on hydrate; nations record = snapshot + explicit `id/playerId/casino/randomState`; builder asserts required subset present, e.g. `allianceId`, `improvements` keys exist).
   - awards fold: `players.awards[]` entries `{scope:'player'|'nation', awardId, category, unlockedAt}` built from player `achievements/titles` + nation award sources found in step 1.1 (inventory `entities/AwardSystem.js` usage server-side first; if a source is browser-only, record that and build from what the server owns).
   - sports/wrestling adapters split/reassemble engine `getState()`/`setState()` shapes (existing Map-entry encodings; team records store player **ids**, player records are single source; reassemble `team.players` Map from player records by id on hydrate).
   - casino singleton excludes `nationCasinos`; hydrate rebuilds `nationCasinos` from nations records before `casinoSystem.setState()`.
   - sessions builder prunes `expires <= now`; `createdAt` carried over from existing DB record when present.
3. **Flush algorithm:** for each MIRROR domain: `current = extract(world)`, `stored = db.data`; upsert ids whose JSON differs (stamp `revision` = committing tx revision on the record), delete owned ids absent from `current`; collect ops → `db.bulkApply(ops)` once per file. LOG domains: extractors return only pending terminal writes queued by managers (step 5) → insert/update, never delete. Log per file: `[persist:flush] rev=N domain=X upserts=a deletes=b`.
4. **Hydrate:** inverse of extractors; assembles the **same internal shape** `restore()` consumes today (`state.nations` snapshot-map, `state.sports`, `state.casino` blob, `goalSystemsState`, etc.) so `World.restore()` logic is untouched except its input source.

### Phase 4 — Boot / transaction wiring
1. `World.transact()`: keep snapshot→fn→rollback; replace `this.save()` with `bridge.flush(revision)` then slim-meta write. Meta written last (commit marker), same atomic tmp+rename+Windows-retry pattern as today's `save()`.
2. `World` constructor: read meta file (if present); hydrate state via bridge from DB singletons (already loaded at `require()`); presence contract — meta ∧ any-DB-nonempty = normal; both absent/empty = fresh default state (today's literal) + AI/hivemind seed; exactly one side present = throw startup error naming the side. First `advance()` transact flushes seeded state (extract vs empty DBs creates all records). `snapshot()` unchanged (rollback shape); `save()` becomes `bridge.flush()` + meta (compat for any external callers/tests).
3. `core/persistence-init.js`: `initializePersistence()` = load report (per-domain counts from loaded singletons) + bridge registration (no more `wireAutoSave`); keep shutdown `saveAll()` as safety flush.
4. **Casino instance audit (do first in this phase):** `server.js` creates its own `casinoSystem` for `/api/fortune` while `server/world.js` has a separate instance. Inventory both, decide: route fortune actions through `world` (preferred if low-risk) or flush the `server.js` instance's casino singleton explicitly after fortune actions. Remove the `loadWorldBank("world_bank")` pool IIFE and `saveWorldBank({lotteryPool})` write either way.
5. Rankings: delete `rankings.ensure/record` persistence calls and `state.rankings` from default state/snapshot; rankings computed on read from rules (verify `server/rankings.js` + view paths read live rules only).

### Phase 5 — Remove scattered saves; manager touchpoints
1. Delete all MIRROR-domain `saveX()` call-sites (accounts/nations/players/sessions/messages/articles/wars/worldbank from `server.js`, `world.js`, `world-core.js`, `world-nation.js`, `world-trade.js`, `world-equipment.js`, `world-market.js`, `world-war.js`, `world-military.js`, `world-chat.js`, `stripe-webhooks.js`, `/api/fortune`, OAuth proxy). Keep market direct LOG writes. Delete `wireAutoSave()` and its EventBus persistence wiring in `core/data-persistence.js` (file becomes bridge re-exports or is removed; update importers).
2. `world-chat.js`: fix `deleteArticle` (remove save-before-delete; mirror handles it). Chat reactions persist via messages builder (no change needed beyond builder including `reactions`).
3. `world.js advance()`: treaty expiry loop — after transitioning, `delete state.treaties[id]`; motion loop — delete failed motions after tally/stats, delete passed motions when `effectEndsAt` passes (replace `status='expired'` retention). Verify no other readers assume terminal motions/treaties remain (grep `state.motions`/`state.treaties` consumers; `nextDeadline`, `applyMotionModifiers`, views).
4. `world-diplomacy.js`: `treatyRespond` reject → delete record after XP/AI-notify (keep local copy for code below); `treatyCancel` → delete after notify. Accept path unchanged (status `active`, mirror upserts).
5. `world-trade.js`: offer accept → explicit terminal LOG write (`status:'completed'`, `acceptedBy`, `acceptedAt`, totals) then remove from working set (replaces bare `delete`); cancel-return completion (locate return processing in inventory step) → terminal `returned` write then removal; diplomacy aid terminal transitions in `advance()` → terminal LOG write then removal from `state.aid` (verify view/aid consumers filter terminal today).
6. AuditLogger (`core/query-system.js`): use the manager's singleton analytics DB; unique record ids via `randomUUID()` (LOG insert). Remove per-log `new AnalyticsDatabase()`.

### Phase 6 — Verification, logging, docs
1. Boot verification in `persistence-init`: per-domain counts; core invariant `nations.ids == players.ids` and `∀ nationId ∈ accounts.ids` — mismatch = fatal startup error listing offending ids; FK orphan scan (citizens/treaties/wars/trades-open/goals/votes referencing unknown nationId) = logged warnings with ids (sports AI teams exempt).
2. Structured logs: `[persist:load] domain=X records=N`, `[persist:flush] rev=N …`, `[persist:verify] …`.
3. `docs/persistence.md`: domain table (file, id, source builder, policy, delete rule, hydrate filter), boot contract, how to trace a record (`rev` stamp → flush log), wipe/reset procedure.

### Phase 7 — Wipe and rollout
1. Stop server. Delete `saves/world.json`, all `saves/db/*.json` (+ `.bak-task31`), stray `.tmp` files.
2. Boot fresh (`node server.js`): expect empty-load report → seed flush → all domain files created (accounts/players/nations/goals for AI nations; singletons for worldbank/casino/global/relics/votes/map extent; empty collections for the rest).
3. Smoke: register 2 nations (local + check same UUID across `accounts/players/nations/goals`), login, restart server, confirm sessions/nations intact and `[persist:verify] OK`.

### Phase 8 — Tests and validation
1. **New `tests/persistence-bridge.test.js`** (temp `EMPIRE_DB_DIR` + temp meta file; fresh `require` isolation per existing test patterns): register → 1 record each in accounts/players/nations/goals with identical UUID; restart `World` → view equality (nation name, player level/settings); treaty create → record, cancel → file entry gone; war declare/end → record retained; chat send → messages record, article delete → forum record gone; motion lifecycle → record gone after tally/expiry (injectable clock `now` option); trade accept → `completed` record in `trades.json`, absent from working set after restart; `saveCitizens` → citizen records with `nationId`; sports `teamCreate` → team+player records in correct per-sport file; wrestling promotion create → wrestling records; OAuth `createUser` id is UUID; corrupted temp DB (delete a nation record) → boot throws naming the id.
2. Update existing tests that stub `data-persistence` saves or construct `World({file})` against the real `saves/db` → point at temp DB dirs.
3. Run `npm test` and `npm run check`. Manual HTTP smoke per Phase 7.3 plus one treaty + one trade between the two test nations, restart, verify files by inspection.

## Risks / implementation-time verifications

- Dual casino instances (`server.js` vs `server/world.js`) — audit first in Phase 4; may expand scope slightly if fortune dispatch must move.
- `tradeAidSystem.slots` shape and offer return-day processing location — inventoried in Phase 1, may add touchpoints in `advance()`/`processTurn`.
- `state.receipts` shape and market receipt write sites — inventoried Phase 1; receipts stay kind-scoped mirror records.
- Map: `state.territories` value shape and who owns `nation.territories` sync — territory tile record is canonical; nation field mirrors it (verify writer in `world-map.js`/`world-core.js` refresh).
- AI-team synthetic nationIds in sports files — exempt from UUID assertion; confirm format in `ai-team-system.js`.
- Snapshot clone cost per `transact()` is unchanged from today (already paid by current `save()`); per-record JSON diff on nations/citizens is acceptable at current scale — dirty-flag optimisation explicitly out of scope.
- Tests today may implicitly depend on the real `saves/db` (e.g. market tests) — Phase 8.2 audit catches these.

## Assumptions

- `sports-meta.json` added for shared sports-engine singletons (`seasonCycle`, `nationSportStats`, `draftBoards`, `aiTeams`) so `setState()` reassembly is exact; per-sport files hold only that sport's entities.
- Forum comments remain embedded in the article record (matches `ChatManager` storage); per-comment records can be split later without changing the article id contract.
- Tutorial state lives in `goals.json` as `tutorial_<nationId>` records (per-nation progression, same lifecycle as goals).
- Session `createdAt` is carried over from the prior DB record by the bridge (working set doesn't store it).
- Out of scope: query-system fixes (permission/field mapping to these live shapes is the next phase), browser `localStorage` persistence, replacing JSON files with a real DB, multi-process support (world lock retained).
