# Persistence: save/load bridge

`world.state` (+ rules VMs, sports/casino/relic/trade-aid singletons) is the
in-memory working set. The bridge in `core/persistence-bridge.js` mirrors it
to per-domain JSON files in `saves/db/` after every successful
`World.transact()` commit, and hydrates it back at boot. There is no other
write path for mirror domains (scattered `saveX()` call-sites were removed;
market/analytics LOG writers write directly).

## Boot contract (presence contract)

- `saves/world.json` is now a **slim meta** file only:
  `{version, startedAt, day, revision, lastProcessed, worldName, migrations}`.
  It is written atomically **last** on each commit (commit marker).
- Meta present + any core domain DB non-empty -> hydrate working set from DBs,
  then run invariants (`nations.ids == players.ids`, else throw naming ids;
  FK orphans are warnings).
- Both absent/empty -> fresh default world + AI seed, flushed on construction.
- Exactly one side present -> startup throws (split-brain guard).

`World.snapshot()`/`restore()` still operate on the full in-memory shape —
they are the rollback mechanism, not persistence.

## DB directory resolution

`EMPIRE_DB_DIR` env > `new World({dbDir})` > `<meta file dir>/db`
(production: `saves/world.json` -> `saves/db/`; tests with temp meta files
pass temp dirs). One `DatabaseManager` per resolved directory (registry in
`core/database-manager.js`) is shared by the bridge and direct LOG writers.

## Domain table

File format per `BaseDatabase`: `{version, lastModified, record_count, data}`.
Records use live server field names and carry `_rev` (committing revision;
ignored by diffs).

| File | Record id | Builder source | Policy | Delete/terminal rule |
|---|---|---|---|---|
| `accounts.json` | account UUID | `state.accounts` verbatim (incl. `passwordHash`) | MIRROR upsert-only | never deleted by bridge (DB-only OAuth accounts survive) |
| `players.json` | playerId (= nationId) | `rules.snapshot().player` + `{id, playerId, nationId, awards[]}` | MIRROR | with nation |
| `nations.json` | nationId | `rules.snapshot().nation` verbatim + `{id, playerId, casino, randomState}` | MIRROR | — |
| `citizens.json` | citizen id (synthetic `<nationId>#<i>` if client sends none) | `state.citizens[nationId][]` + `nationId` | MIRROR | removed citizens deleted |
| `sessions.json` | `sha256(token)` | `state.sessions` (expired pruned; `createdAt` carried from prior record) | MIRROR | expired/logout deleted |
| `treaties.json` | treatyId | `state.treaties` verbatim (`from/to/...`) | MIRROR | deleted on reject/cancel/expire |
| `wars.json` | warId | `state.wars` verbatim (`attacker/defender/...`) | MIRROR | ended wars retained (backlog) |
| `alliances.json` | allianceId | `state.alliances` verbatim | MIRROR | deleted on disband |
| `messages.json` | messageId | `state.messages[]` (+ `reactions`) | MIRROR | in-game delete + 2000-cap trim |
| `forum.json` | articleId | `state.articles` verbatim (+ `kind/type/authorId` tags) | MIRROR | article delete removes record |
| `motions.json` | motionId | `state.motions` verbatim | MIRROR | deleted at fail-tally and effect expiry; passed-permanent retained |
| `votes.json` | `election` singleton + voter nationId ballots | `state.election`, `state.electionVotes` | MIRROR | ballots deleted at tally |
| `trades.json` | offer/aid/slot id | `state.offers`, `state.aid`, trade-aid slots (`kind` tagged) | offers/aid LOG, slots MIRROR | terminal offers/aid written via `queueTerminalWrite`, kept forever; hydrate loads open/returning only |
| `market.json` | txn id / receipt id | direct txn LOG (unchanged) + receipts mirror (`kind:'receipt'`) | LOG + kind-mirror | bridge never deletes txn kinds |
| `worldbank.json` | `world_bank` singleton | `state.worldBank` (minus `globalResources`) + `lottery: state.lottery` | MIRROR | — |
| `casino.json` | `casino_state` singleton | `casinoSystem.getState()` minus `nationCasinos` | MIRROR | `nationCasinos` rebuilt from nations on hydrate |
| `sports-<sport>.json` | entity id + `kind` (`team/player/league/tournament/match/bet`) | sports engine `getState()` split by sport; team `players` stored as id lists | MIRROR | removed entities deleted |
| `sports-meta.json` | `sports_engine` singleton | `{randomState, seasonCycle, nationSportStats, draftBoards, aiTeams}` | MIRROR | — |
| `wrestling.json` | promotion nationId / wrestlerId / `wrestling_meta` | wrestling `getState()` split by kind | MIRROR | removed promotion/wrestler deleted |
| `map.json` | `"x,y"` tile / `extent` / loot id | `state.territories`, `state.mapExtent`, `state.mapLoot` | MIRROR | claimed loot deleted |
| `goals.json` | nationId / `tutorial_<nationId>` | `XPGoalsSystem.serialize()`, `state.tutorialState` | MIRROR | — |
| `relics.json` | `relics_state` singleton / relic id | relic schedule + active relics | MIRROR | despawned relic deleted |
| `global.json` | `global_state` singleton | `{...state.globalWorld, globalResources}` | MIRROR | — |
| `analytics.json` | event id + `kind` | bug/debug/moderation mirror; `query_audit` direct LOG via shared singleton | mixed by kind | moderation mirror-deleted with working set |

Deleted domains: `aid.json` (folded into `trades.json`), `awards.json`
(folded onto `players.awards[]`), `sports.json` (per-sport files).
Rankings are computed live in memory (`server/rankings.js`) and are **not**
persisted; period aggregates restart from current values after a restart.

## Identity

One `randomUUID()` minted at account creation is used verbatim as
`accounts.id = players.id/playerId = nations.id/playerId = sessions.accountId
= citizens.nationId` and FKs in treaties/wars/trades/goals/votes. The bridge
asserts UUID format at save time (loud throw -> transact rollback, nothing
written). Exemptions: sports AI-team nationIds, wrestler free agents, map
tile ids.

## Flush / rollback

`transact()`: snapshot -> fn -> `bridge.flush(revision)` -> slim meta.
Flush validates **all** candidate records before writing any file, diffs
against DB-current records (deep-equal ignoring `_rev`), then one
`bulkApply` (single atomic file write) per touched domain. On any error the
transaction rolls back in memory and nothing is written. Logs:
`[persist:flush] rev=N domain=X upserts=a deletes=b` (never record bodies
or secrets).

## Tracing a record

Find the record's `_rev`, then search server logs for
`[persist:flush] rev=<N>`. Boot logs `[persist:load] domain=X records=N` and
`[persist:verify] OK`.

## Reset / wipe

Stop the server, delete `saves/world.json` and all `saves/db/*.json`
(keep/back up the directory if desired). Boot fresh: empty-load -> seed ->
all domain files created by the construction flush.
