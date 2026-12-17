# Design Document — Admin, Moderation & Bug Reporting System

## Overview

This design implements a 5-level admin hierarchy (L1 Owner → L5 Karen), a 6-tier point-based
moderation engine with time decay, an auditable grant system, an Exterminator read-only sandbox,
IP-based multi-account flagging, Karen cosmetic badges, admin notifications, and the bug report
icon in the top user bar. It also repairs four critical bugs that currently prevent the admin tab
from rendering at all: the missing `#panel-admin` div, the missing `visibleTabs.admin` key, the
broken `adminLevel` data flow from account to client, and the broken `core/admin-init.js` API
references.

The design follows the codebase's existing architecture: server-authoritative state in
`world.state` / live `world.rules`, all mutations inside `world.transact()`, client state pushed
via `world.viewMgr.view(id)` over SSE, and a single game.js client IIFE dispatching tabs and
modals. New server logic is centralized in a new module `server/admin-system.js` (class
`AdminManager`) so server.js only wires HTTP routes; all permission math, tier tables, decay
computation, IP logging, and flag scanning are unit-testable pure or near-pure methods on
AdminManager.

### Key Design Decisions

1. **New module instead of growing server.js.** server.js already exceeds 1600 lines of route
   handling. All admin logic moves to `server/admin-system.js`; server.js routes become thin
   wrappers: parse → `adminMgr.method(...)` → respond.
2. **adminLevel stored on both account and live nation.** The client only sees `r.snapshot().nation`
   fields. `account.adminLevel` is the source of truth; it is mirrored to `r.nation.adminLevel`
   at assignment time and backfilled in `world-view.js` when the nation object lacks it. This is
   the same pattern the existing `grantAdminByEmail` helper uses for `isAdmin`/`role`.
3. **Moderation state on the live rules entry.** `mutedChat`, `mutedForum`, `suspended`,
   `suspendedUntil`, `banned` are set on `r.nation` (live), never on `world.state.nations`
   snapshots (persistence-only). Enforcement reads the same live fields at the top of
   `ChatManager.sendMessage/createArticle/addComment` and in the three login paths.
4. **Violation records + grant log in world.state**, capped and decayed by explicit computation —
   no background timers. Active_Points are recomputed on demand ("lazy decay") at every
   moderation/history read, which keeps the system crash-safe and unit-testable.
5. **Karen badge is account-only.** `account.karenBadge` is never mirrored to the owner's own
   nation snapshot, but `world-view.js` adds it to the public `nations[]` entries so other
   players' clients can render the badge.
6. **Sandbox is read-only and traversal-safe.** Path resolution uses `path.resolve` + prefix
   check against the whitelist roots (`server/`, `systems/`, `core/`, `ui/`); the patch preview is
   computed on an in-memory string; nothing is written to disk or live state. The unified-diff
   preview itself runs client-side against a deep-cloned state with `new Function` sandboxing.
7. **Notifications are per-admin counters on accounts.** `account.pendingAdminNotifs` is
   incremented inside the same transact that appends the bug report / violation record, for every
   L1–L3 admin regardless of SSE connection state; the SSE view payload exposes
   `adminNotificationCount` so the client just diffs consecutive payloads.
8. **IP log is memory-only**, capped at 10,000 entries per IP, separate from world_state; flags
   (derived, capped, hashed-IP keyed) live in `world.state.multiAccountFlags` inside a transact.

## Architecture

```mermaid
flowchart TB
    subgraph Client
        UI[game.js IIFE] --> AT[ui/live/admin-tab.js]
        UI --> BM[Bug icon → openModal bugReport]
        AT --> HAA[handleAdminAction fetches]
        HAA --> API[HTTP /api/admin/*]
        UI <-->|SSE state| SV[server.js SSE]
    end
    subgraph Server
        API --> AM[AdminManager<br/>server/admin-system.js]
        AM --> WS[world.state<br/>grantLog, multiAccountFlags,<br/>moderationHistory, bugReports]
        AM --> RN[live r.nation<br/>mutedChat, suspended, banned, adminLevel]
        CM[ChatManager sendMessage/createArticle/addComment] --> AM
        LOGIN[login / register / OAuth callback] --> AM
        AM --> LOG[IP log - memory only]
        V[world.viewMgr.view id] -->|adminLevel backfill,<br/>adminNotificationCount, karenBadge public| SV
    end
    AM -.->|all mutations| TR[world.transact]
    AM -.-> TR
    AM -.-> TR
```

**Request flow for a moderation action:** game.js admin-tab form → `handleAdminAction("adminModerate", …)`
→ `POST /api/admin/moderate` → server.js wrapper authenticates session, extracts `auth.id` →
`adminMgr.moderate({adminId, targetId, tier, durationDays, reason})` → level check against tier
table → `world.transact(...)` appends Violation_Record, sets live nation fields, increments
L1–L3 notification counters → 200 response → SSE pushes updated views → admin clients see the
new record; the target's next chat send throws before persisting.

## Components and Interfaces

### server/admin-system.js — AdminManager (new)

Constructed once in server.js after `world` is created: `const adminMgr = new AdminManager(world, { root })`.

**Pure/near-pure logic (unit-testable, no world needed where possible):**

```js
class AdminManager {
  static LEVELS = { 1:"Owner", 2:"Watcher", 3:"Exterminator", 4:"Proof_Reader", 5:"Karen" };
  static VIOLATIONS = {
    warn_minor:    { points: 1,  decayMs: 30*86400000, allowed: [1,2,3,4], needsDuration: false },
    warn_major:    { points: 2,  decayMs: 60*86400000, allowed: [1,2,3,4], needsDuration: false },
    chat_mute:     { points: 3,  decayMs: 60*86400000, allowed: [1,2,3,4], needsDuration: true  },
    game_restrict: { points: 4,  decayMs: 90*86400000, allowed: [1,2],     needsDuration: true  },
    suspend:       { points: 5,  decayMs: 90*86400000, allowed: [1,2],     needsDuration: true  },
    ban:           { points: 99, decayMs: null,         allowed: [1,2],     needsDuration: false },
  };

  getAdminLevel(id)                 // account.adminLevel ?? 0, clamped 0–5
  static activePoints(records, now) // sum per Req 6.3: decayed + non-decaying records
  static derivedTier(points)        // 0:"none", 1-2:"warned", 3-5:"restricted", 6-98:"suspended", 99:"banned"
  static canAssign(assignerLevel, targetLevel)  // Req 3.3–3.8 rules
  static canModerate(level, tier)   // VIOLATIONS[tier].allowed includes level
  static validateGrant(body)        // Req 9.2/9.3 → {ok, error}
  static hashIp(ip)                 // sha256 hex
  static resolveWhitelisted(root, relPath) // null if traversal/outside server|systems|core|ui
}
```

**Stateful methods (all mutations wrapped in world.transact):**

- `setRole({adminId, targetId, level})` — level-gated; sets `account.adminLevel`, mirrors to
  `r.nation.adminLevel`, mirrors `karenBadge` when level 5 is assigned (`account.karenBadge = true`
  only via the Karen endpoint; role L5 itself is the privilege tier, the badge is cosmetic and
  separate). Returns the assigned level or throws `HttpError(code, message)`.
- `moderate({adminId, targetId, tier, durationDays, reason})` — validates via `canModerate`,
  lazily clears expired suspension, appends Violation_Record, applies live effects
  (`mutedChat`, `mutedForum` for game_restrict, `suspended/suspendedUntil`, `banned`),
  auto-suspends if Active_Points ≥ 99, increments L1–L3 notif counters.
- `grant({adminId, targetId, grantType, itemKey, amount, reason})` — validates, applies to live
  `r.nation` via the appropriate system method, appends Grant_Log, trims log to 10,000.
- `grantLog(adminId)` — L1/L2 only, newest 1,000.
- `recordIp(accountId, ip, eventType)` — memory-only ring buffer per IP (10,000 cap).
- `scanMultiAccounts(ip)` — after each recordIp, if ≥2 distinct account IDs, upsert the
  Multi_Account_Flag for `hashIp(ip)` inside a transact (dedupes account IDs, max 100,
  refreshes detection timestamp; a dismissed-and-recreated entry is fresh because dismissal
  removes it entirely, so any later multi-account observation recreates it — Req 8.8).
- `listFlags(adminId)` / `dismissFlag({adminId, flagId})` — L1/L2 only.
- `bugStatusUpdate({adminId, reportId, status})` — Req 13 (L1–L3, status whitelist,
  resolvedBy/resolvedAt handling).
- `karenSet({adminId, targetId, on})` — L1/L2; sets `account.karenBadge`; idempotent success.
- `userModerationHistory({adminId, targetId})` — Req 15.
- `fileList(adminId)` / `readFile({adminId, relPath})` — L1/L2/L3; whitelist + size + type checks.
- `markNotificationsRead(adminId)` — L1–L3; sets counter to 0.
- `noteAdmins(cb)` — iterates `world.state.accounts` for adminLevel 1–3 (used to increment
  counters).
- `enforceChat(r, kind)` — called at the top of `ChatManager.sendMessage` (kind `"chat"`),
  `createArticle` and `addComment` (kind `"forum"`): throws `Error` with the until-timestamp
  message when muted; lazily clears expired suspension (Req 6.11) before checks.
- `checkLoginAllowed(r)` — called in all three login paths: returns null (allowed) or
  `{status:403, message}` for banned / actively suspended; expired suspension treated as
  allowed (Req 7.6) without requiring prior flag clearing.

**HttpError convention:** `class HttpError extends Error { constructor(status, message) }`.
server.js wrappers catch it and `json(res, err.status, {error: err.message})`; non-HttpError → 500.

### server.js route wiring (13 routes)

| Route | Method | Levels | Handler |
|---|---|---|---|
| `/api/admin/roles` | POST | L1–L2 (level-gated) | `adminMgr.setRole` |
| `/api/admin/moderate` | POST | L1–L4 by tier | `adminMgr.moderate` (replaces flat route) |
| `/api/admin/moderation/user/:id` | GET | L1–L4 | `adminMgr.userModerationHistory` |
| `/api/admin/grant` | POST | L1–L2 | `adminMgr.grant` |
| `/api/admin/grant-log` | GET | L1–L2 | `adminMgr.grantLog` |
| `/api/admin/multi-account-flags` | GET | L1–L2 | `adminMgr.listFlags` |
| `/api/admin/multi-account-flags/:id/dismiss` | POST | L1–L2 | `adminMgr.dismissFlag` |
| `/api/admin/bug-reports/:id` | PATCH | L1–L3 | `adminMgr.bugStatusUpdate` |
| `/api/admin/karen` | POST | L1–L2 | `adminMgr.karenSet({on:true})` |
| `/api/admin/karen/:id` | DELETE | L1–L2 | `adminMgr.karenSet({on:false, targetId:id})` |
| `/api/admin/file-list` | GET | L1–L3 | `adminMgr.fileList` |
| `/api/admin/read-file` | GET | L1–L3 | `adminMgr.readFile` |
| `/api/admin/notifications/read` | POST | L1–L3 | `adminMgr.markNotificationsRead` |

Every wrapper: authenticate session (`auth`), resolve level via `adminMgr.getAdminLevel(auth.id)`,
403 before touching state when level 0. `POST /api/admin/roles` additionally validates
`canAssign(level, targetLevel)`.

**Login wiring:** the existing OAuth callback, register, and login paths each call
`adminMgr.checkLoginAllowed(r)` before `saveSession`, then `adminMgr.recordIp(accountId, req.socket.remoteAddress, eventType)`.
The owner email seeding (`ADMIN_EMAILS` set, `grantAdminByEmail`) gains a parallel
`adminLevel = 1` assignment (account + `r.nation.adminLevel`) for `cody.ray.inc@gmail.com` when
its nation is created (Req 3.2).

### ChatManager enforcement (server/world-chat.js)

At the top of `sendMessage`, `createArticle`, `addComment`:

```js
adminMgr.enforceChat(r, "chat");   // or "forum"
```

`enforceChat` throws (world.check-style) *before* any `world.state.messages` / `articles`
mutation or `saveMessage`/`saveArticle` call, satisfying "leave persisted data unchanged".

### world-view.js changes

1. After `const snapshot = r.snapshot()`:
   `if (snapshot.nation.adminLevel === undefined) snapshot.nation.adminLevel = world.state.accounts?.[id]?.adminLevel ?? 0;`
2. View payload addition: `adminNotificationCount: (world.state.accounts?.[id]?.pendingAdminNotifs) || 0,`
3. Public `nations[]` entries gain `karenBadge: world.state.accounts?.[other.nation.id]?.karenBadge === true`
   — never added to the owner's own `snapshot.nation`.

### world.js state init/restore

- `init()` defaults add `grantLog: []`, `multiAccountFlags: []`, `moderationHistory: []` (already
  referenced by the requirements; initialize alongside the others).
- `restore()` after deserialization: `this.state.grantLog ??= []` etc. for all three fields.
- Guard accessor `requireState()` used by AdminManager: throws an explicit
  `"admin state not restored"` initialization-order error if `world.state` is missing (Req 4.5).

### index.html changes

1. `<div class="tab-panel hidden" id="panel-admin"></div>` inside `#tab-panels` (bug fix #1).
2. Bug icon as the last child of `#user-bar`:
   `<button id="bug-report-btn" class="user-bar-btn" title="Report a bug" aria-label="Report a bug">🐛</button>`
   The whole `#user-bar` is already hidden when logged out, which satisfies Req 1.5.

### game.js changes

1. `visibleTabs` gains `admin: true` (bug fix #2).
2. Bug icon handler (delegated on `#user-bar` or direct listener on `#bug-report-btn`):
   `window.currentTab` captured at click; `window.openBugReport = () => openModal("bugReport")`
   exposed; inside the bugReport render path, the auto-captured tab field defaults to
   `window.currentTab || "unknown"` (Req 1.3/1.6). Failure fallback: if `openModal` throws, catch,
   restore button state, show a toast error (3-second budget is enforced by try/catch —
   `openModal` is synchronous, so the only failure mode is an exception).
3. New state variable `adminSubTab = "overview"` alongside `promotionSubTab` etc.
4. `pages.admin` calls `window.AdminTab.render(state)`; a `switchAdminSubTab(key)` helper sets
   `adminSubTab` (guarding against levels that lose access → resets to `"overview"`, Req 11.7/11.8)
   and re-renders.
5. `handleAdminAction` gains the new cases: `adminResolveBug`, `adminSubTab` (no fetch; local),
   `adminGrantSubmit`, `adminDismissFlag`, `adminSetRole`, `adminKarenTag`, `adminLoadUserHistory`,
   `adminLoadFileList`, `adminReadFile`, `adminSandboxPreview`, `adminNotifRead`. Each posts to
   its route with `credentials: "same-origin"` and renders results into the admin tab.
6. Notification toast: track `lastNotifCount`; on each SSE state, if
   `state.adminNotificationCount > 0 && state.adminNotificationCount > lastNotifCount`, show a
   ≥5s toast "You have N unread admin notifications"; update `lastNotifCount`. Toast suppressed
   when count is 0 or unchanged (Req 12.3/12.6).
7. `adminNotifRead` fires when an admin opens the Moderation or Bugs sub-tab.

### ui/live/admin-tab.js — full rewrite

Structure: `window.AdminTab = { render(state) }`. `render`:

- Reads `state.nation.adminLevel`. If not 1–4, returns `""` (Req 11.5, and Req 2.3 non-admin).
- Otherwise renders the sub-tab bar + content pane. Sub-tab visibility map:

| Sub-tab | L1/L2 | L3 | L4 |
|---|---|---|---|
| Overview | ✓ | ✓ | ✓ |
| Bugs | ✓ | ✓ | ✗ |
| Errors | ✓ | ✓ | ✗ |
| Moderation | ✓ | ✓ | ✓ |
| Grants | ✓ | ✗ | ✗ |
| Users | ✓ | ✗ | ✗ |
| Multi-Account Flags | ✓ | ✗ | ✗ |
| Sandbox | ✓ | ✓ | ✗ |

- Each sub-tab is a `renderX(state)` function producing HTML, with data-loaded lists stored on a
  module-local `adminData` cache refreshed via `handleAdminAction`. `renderModeration` exposes the
  tier dropdown (filtered by level), duration input (1–365 days, shown only for
  `needsDuration` tiers), and reason field. `renderBugs` renders the Req 13.4 report list with
  status `<select>` wired to `adminResolveBug`. `renderSandbox` contains the file tree, file
  viewer, and a diff-paste textarea; preview runs client-side.

### Client-side sandbox patch preview

`adminSandboxPreview` (pure client): parse the pasted unified diff (unified diff parser ~60
lines: `---`/`+++` headers, `@@ -a,b +c,d @@` hunks, `+`/`-`/context lines), apply hunks to the
in-memory file text, and render a side-by-side/highlighted view (added green, removed red,
context gray). The optional state-effect preview executes the resulting file's exported logic
against a deep clone (`structuredClone(state)`) inside `new Function("state", body)` — never the
live `state` object. Malformed/unappliable diffs show an inline error; nothing is sent to the
server and nothing is written (Req 10.5–10.7). The file content itself comes from
`adminReadFile` (`GET /api/admin/read-file?path=...`).

### core/admin-init.js cleanup

1. Delete `window.openAdminPanel` and the Ctrl+Shift+A handler entirely (Req 5.4).
2. `window.reportBug` now calls the same path as the account menu: it dispatches a click on the
   `#bug-report-btn` (or calls `window.openBugReport()` if game.js has initialized) — NOT
   `BugReportModal.open()`, which does not exist (Req 5.2).
3. Ctrl+Shift+B handler: if `window.openBugReport` or the bugReport modal path is unavailable,
   return silently (no throw); a later press after load opens the modal (Req 5.5).
4. Remove `window.AdminSystem.addAdmin` client-side auto-promotion (admin levels are
   server-authoritative now; the existing client-side "add current player as super admin" is a
   security hole and is deleted).
5. Retry loop bounded: 30 attempts × 1s, then a single console message (Req 5.7). Debug test-data
   injection stays behind explicit debug mode.
6. Zero references to `window.AdminPanel` / `window.Panel` remain.

## Data Models

### world.state additions

```js
world.state.grantLog = [ /* ≤ 10,000 entries */
  { adminId, targetId, grantType, itemKey, amount, reason, timestamp } ];

world.state.multiAccountFlags = [ /* keyed by hashedIp, unbounded count */
  { id: "flag_<uuid>", hashedIp, accountIds: [/* ≤ 100 distinct */], detectedAt } ];

world.state.moderationHistory = [ /* unbounded; each entry: */
  { targetId, adminId, tier, points, reason, durationMs, timestamp, decayAfterMs } ];
// durationMs/decayAfterMs are null for tier "ban"
```

### world.state.accounts[id] additions

```js
{
  adminLevel: 0–5,          // source of truth for privilege tier
  pendingAdminNotifs: 0,    // L1–L3 notification counter (Req 12)
  karenBadge: true|false,   // cosmetic, omitted from own view (Req 14.3)
  lastIp: "…",              // last seen client IP (cleartext, server-only)
  knownIps: [ /* ≤ 10 hashed IPs */ ]
}
```

### r.nation additions (live rules entry, flows to client via snapshot)

```js
{
  adminLevel: 0–5,   // mirrored from account (Req 3.9/3.10)
  mutedChat: <ms timestamp>,      // chat_mute effect
  mutedForum: <ms timestamp>,     // game_restrict effect
  suspended: true|false,
  suspendedUntil: <ms timestamp>,
  banned: true|false
}
```

### IP log (memory-only, per AdminManager instance)

```js
Map<ip, Array<{ accountId, eventType: "login"|"registration", at: utcMs }>>  // tail-capped at 10,000
```

### SSE view payload additions

```js
state.nation.adminLevel;                    // backfilled in world-view.js
state.adminNotificationCount;               // per-admin counter
state.nations[i].karenBadge;                // public profile only (Req 14.4)
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

PBT applies to this feature: the moderation tiers, Active_Points decay, permission matrices,
validation, grant log trimming, path resolution, diff application, and level gating are pure or
mockable functions in `server/admin-system.js` and the client `AdminTab`/sandbox modules. The
properties below are consolidated per the prework reflection (overlapping criteria merged into
single comprehensive properties).

### Property 1: Permission matrix over admin levels

*For any* admin level L in 0–5 and any admin action A in
{assignRole, moderate(tier), grant, grantLog, flags, dismissFlag, bugStatus, karen, fileList,
readFile, notifRead, history}, access is granted iff (L, A) is in the design's permission table:
L1/L2 all; L3 moderate-all-but-ban, bugStatus, file APIs, notifRead; L4 moderate
warn_minor/warn_major/chat_mute and history only; L5 and 0 nothing.
**Validates: Requirements 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 6.5, 6.6, 6.7, 6.12, 8.6, 9.7, 10.8, 12.5, 13.3, 14.6, 15.5**

### Property 2: Role assignment rules

*For any* assigner level A and requested target level T (both integers), the assignment is
accepted iff A=1 and 2≤T≤5, or A=2 and 3≤T≤5; rejected with 403 otherwise; and rejected with 400
when T is outside 1–5. After any accepted assignment, `account.adminLevel === r.nation.adminLevel
=== T`.
**Validates: Requirements 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**

### Property 3: adminLevel mirror and snapshot backfill

*For any* account, whenever `account.adminLevel` is set, `r.nation.adminLevel` holds the
identical value, and any nation snapshot constructed with `r.nation.adminLevel` undefined is
populated from `account.adminLevel`.
**Validates: Requirements 3.9, 3.10**

### Property 4: State restore defaults

*For any* persisted world state (including states predating the feature, with `grantLog` /
`multiAccountFlags` / `moderationHistory` null, undefined, or absent), after `restore()` all
three fields are arrays, and no later read or write of them throws.
**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.6**

### Property 5: Active_Points computation and derived tier

*For any* list of Violation_Records for a user and any "now" timestamp, Active_Points equals the
sum of `points` of records where `decayAfterMs` is non-null and `timestamp + decayAfterMs > now`,
plus `points` of records where `decayAfterMs` is null; the derived tier is the tier-table entry
for that sum; and Active_Points ≥ 99 always yields the banned tier.
**Validates: Requirements 6.3, 6.4, 15.1, 15.4**

### Property 6: Violation record well-formedness

*For any* valid moderation request (permitted level, valid tier, valid duration when required,
non-empty reason), the appended record contains `targetId`, `adminId`, `tier`, `points` from the
tier table, `reason`, `durationMs` (null only for ban), `timestamp`, and `decayAfterMs` from the
tier table (null for ban), and no other state is mutated by the record append itself.
**Validates: Requirements 6.1, 6.2**

### Property 7: Moderation duration arithmetic

*For any* duration X in 1–365 days: `chat_mute` sets `r.nation.mutedChat = now + X*86400000`;
`suspend` sets `suspended = true` and `suspendedUntil = now + X*86400000`; `ban` sets
`banned = true`; and X outside 1–365 is rejected with no state change.
**Validates: Requirements 6.8, 6.9, 6.10**

### Property 8: Lazy suspension clearing

*For any* nation with `suspended = true` and `suspendedUntil < now`, the next moderation command
or history read for that user observes `suspended = false` with `suspendedUntil` cleared, without
requiring any prior background process.
**Validates: Requirements 6.11, 15.2**

### Property 9: Mute enforcement preserves persisted data

*For any* nation and timestamp: when `mutedChat > now`, `ChatManager.sendMessage` throws before
mutating `world.state.messages`; when `mutedChat ≤ now` or unset, the message persists.
Analogously for `mutedForum` with `createArticle`/`addComment` and `world.state.articles`.
**Validates: Requirements 7.1, 7.2, 7.3, 7.7**

### Property 10: Login gating

*For any* (banned, suspended, suspendedUntil, now) combination: banned → 403 and no session;
suspended with suspendedUntil > now → 403 and no session; suspended with suspendedUntil ≤ now →
login proceeds as if not suspended; otherwise login proceeds.
**Validates: Requirements 7.4, 7.5, 7.6**

### Property 11: Multi-account flag upsert

*For any* sequence of (ip, accountId, timestamp) login/registration events, the flag list
contains at most one entry per hashed IP; each entry's `accountIds` is exactly the set of distinct
account IDs observed for that IP (capped at 100); re-observation refreshes `detectedAt`; and no
moderation action is ever applied as a side effect.
**Validates: Requirements 8.2, 8.3, 8.8**

### Property 12: Grant validation, application, and logging

*For any* grant request body: invalid (missing/short reason, amount not in 1..1,000,000,000,
missing itemKey for resource/military, unknown grantType, unknown targetId) → HTTP 4xx and the
target nation and grant log unchanged; valid → the effect is applied exactly once to the live
`r.nation`, a log entry with all seven fields is appended, and trimming keeps at most the 10,000
most recent entries.
**Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9**

### Property 13: Whitelist path resolution

*For any* relative path P, `resolveWhitelisted` returns a real path under `server/`, `systems/`,
`core/`, or `ui/` within the workspace root iff P contains no `../` traversal and resolves inside
one of those roots; otherwise it returns null and the API responds 400 with "Path traversal not
permitted"; missing files → 404; >1 MB → 413.
**Validates: Requirements 10.1, 10.2, 10.3, 10.4**

### Property 14: Diff application round-trip

*For any* file text T and any valid unified diff D generated from T, applying D to T produces the
patched text; for any malformed or non-applicable D, the operation returns an error and T is
unchanged; and no application ever writes to disk or live state.
**Validates: Requirements 10.5, 10.6, 10.7**

### Property 15: Sub-tab and admin tab level gating

*For any* `adminLevel` value: levels 1–2 see all 8 sub-tabs; 3 sees Overview/Bugs/Errors/
Moderation/Sandbox; 4 sees Overview/Moderation; anything else renders an empty admin panel; and
whenever the current `adminSubTab` is not in the level's allowed set, the displayed content is
Overview.
**Validates: Requirements 2.3, 2.4, 2.5, 2.6, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8**

### Property 16: Bug status transition round-trip

*For any* bug report, updating status to `resolved`/`wont_fix` sets `resolvedBy` and
`resolvedAt`; a subsequent update to `open`/`in_progress` clears both; invalid status values are
rejected with 400 and leave the entry unchanged; and resolve→reopen→resolve leaves the entry in
the same shape as a single resolve.
**Validates: Requirements 13.1, 13.2**

### Property 17: Karen badge idempotence and view isolation

*For any* target account, assigning the Karen badge when already badged (or removing when not)
succeeds and leaves the state unchanged; the owner's own view payload never contains
`karenBadge`; other nations' public entries contain it exactly when the account is badged; and
the badge grants no permissions (effective permission set equals an unbadged account).
**Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.9**

### Property 18: Bug tab capture default

*For any* value of `window.currentTab` (including null/undefined), the bug report modal's
auto-captured tab field equals the current tab, or "unknown" when null/undefined.
**Validates: Requirements 1.3, 1.6**

## Error Handling

- **HttpError pattern**: AdminManager throws `HttpError(status, message)`; server.js wrappers
  catch and map to JSON responses. Validation failures → 400 (with field name), missing
  target/report/flag → 404, privilege failures → 403, oversized files → 413, non-text → 415.
- **Initialization order**: AdminManager methods call `requireState()` first; if `world.state`
  or its admin fields are absent pre-restore, a clear initialization-order error is thrown
  instead of a `TypeError` (Req 4.5).
- **Chat enforcement errors** are ordinary thrown `Error`s (the `world.check` convention);
  because the checks run before any mutation, `world.transact` restores the pre-call snapshot,
  leaving persisted chat/forum data unchanged (Req 7.1–7.3).
- **Login gating**: `checkLoginAllowed` returns a `{status:403, message}` before any
  `saveSession` call in all three login paths; rejected logins create no session record.
- **Sandbox**: path resolution failure → 400 "Path traversal not permitted"; missing → 404;
  >1 MB → 413; non-plain-text → 415; diff errors are client-side inline messages; the server
  never writes during any sandbox operation.
- **Grant atomicity**: validation (target existence, fields) completes before the transact
  begins, so a rejected grant never partially applies.
- **admin-init resilience**: bounded retry (30×1s), silent-return on missing modal dependencies,
  removal of the dead `openAdminPanel` path so Ctrl+Shift+A is a no-op (Req 5.4–5.7).
- **Bug icon fallback**: `openModal("bugReport")` wrapped in try/catch; on throw the button
  restores to default state and an error toast is shown (Req 1.7).
- **Notification counter**: increments happen inside the same transact as the triggering event,
  so a failed moderation/bug-report transact cannot leave counters incremented.

## Testing Strategy

**PBT library:** `fast-check` (Node). Property tests live in `tests/admin-system.test.js`,
targeting the static/pure methods of AdminManager plus a mock-world harness
(`{ state: {...}, rules: Map, clock: () => fixedNow, transact(fn){ return fn(); } }`) for the
stateful properties. Each property test runs **minimum 100 iterations** (`fc.assert(prop, {numRuns: 100})`)
and carries the tag comment
`// Feature: admin-moderation-system, Property N: <text>` referencing the design property.

- **Property tests** (one per design property): permission matrix (generate level×action pairs),
  `canAssign`, `activePoints(records, now)` with generated record lists, `derivedTier`
  thresholds, duration arithmetic (X in 1..365 + boundary 0/366), lazy suspension clearing with
  injected clock, mute enforcement on mock ChatManager (assert messages array identity on
  rejection), login gating truth table, flag upsert over generated event sequences, grant
  validation over generated bodies, whitelist resolution over generated paths (including `../`
  chains), diff apply round-trip (generate edits → build diff → apply → compare), level gating
  map, bug status transition round-trip, karen idempotence, capture-default mapping.
- **Unit/example tests**: tier table exact values (Req 6.1), owner email seeding (Req 3.2),
  endpoint permission spot-checks (403 bodies), flag dismissal not-found, targetId validation
  400/404, file size/type limits (413/415 examples), grant log retrieval ordering/limit.
- **Integration tests** (no browser): `node --test` suites that boot the server on a temp port
  with a seeded world, drive HTTP with fetch: login (banned/suspended/normal), moderation flow
  (mute → chat send rejected), grant flow, flag creation after two logins from one IP,
  notifications read. SSE notification behavior verified by asserting the view payload's
  `adminNotificationCount` after events (Req 12.1/12.4), not by rendering.
- **Client tests**: admin-tab gating map and sandbox diff parser are extracted as pure modules
  (`ui/admin/gating.js`, `ui/admin/diff.js`) so they can be property-tested under Node without a
  browser; DOM-level behavior (panel div, bug icon click, toast) is covered by a small jsdom
  harness with example tests.
- **Run commands**: `npx vitest --run tests/admin-system.test.js` (or
  `node --test tests/`); watch modes are never used in CI.
