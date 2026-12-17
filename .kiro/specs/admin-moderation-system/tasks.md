# Implementation Plan: Admin, Moderation & Bug Reporting System

## Overview

Implement the 5-level admin hierarchy, 6-tier point-based moderation engine, grant system, multi-account flagging, Karen badges, Exterminator sandbox, admin notifications, and the bug report icon for Sovereignty Epochs, plus the four render-blocking bug fixes. All server mutations go through `world.transact`; new logic is centralized in `server/admin-system.js` (class `AdminManager`); the client admin tab is a full rewrite of `ui/live/admin-tab.js` with pure gating/diff modules extracted for testability. Tests use `fast-check` for property-based tests and the Node test runner (`node --test`) for unit/integration tests.

## Tasks

- [x] 1. Phase 1 — Server foundations: AdminManager pure logic and state guards
  - [x] 1.1 Create `server/admin-system.js` with AdminManager skeleton, HttpError, and pure logic
    - Create `server/admin-system.js` exporting `AdminManager` and `HttpError` (`class HttpError extends Error { constructor(status, message) }`).
    - Implement the static `LEVELS` map (1 Owner, 2 Watcher, 3 Exterminator, 4 Proof_Reader, 5 Karen) and the static `VIOLATIONS` table exactly per design: `warn_minor` (1 pt, 30-day decay, allowed L1–L4), `warn_major` (2 pt, 60-day, L1–L4), `chat_mute` (3 pt, 60-day, L1–L4, needsDuration), `game_restrict` (4 pt, 90-day, L1–L2, needsDuration), `suspend` (5 pt, 90-day, L1–L2, needsDuration), `ban` (99 pt, decay null, L1–L2).
    - Implement pure statics: `activePoints(records, now)` (sum of decayed-non-expired + non-decaying per Req 6.3), `derivedTier(points)` (0 none, 1–2 warned, 3–5 restricted, 6–98 suspended, 99 banned), `canAssign(assignerLevel, targetLevel)` (Req 3.3–3.8: L1 assigns 2–5, L2 assigns 3–5, others reject; target outside 1–5 invalid), `canModerate(level, tier)` (VIOLATIONS[tier].allowed), `validateGrant(body)` (Req 9.2/9.3: reason ≥ 5 chars, amount integer 1..1e9, itemKey required for resource/military, grantType whitelist), `hashIp(ip)` (sha256 hex), `resolveWhitelisted(root, relPath)` (path.resolve + prefix check against `server/`, `systems/`, `core/`, `ui/`; null on traversal or outside whitelist).
    - Constructor `AdminManager(world, { root })`; `getAdminLevel(id)` reads `world.state.accounts[id].adminLevel ?? 0` clamped 0–5.
    - _Requirements: 3.1, 3.3–3.8, 6.1, 6.3, 6.4, 9.2, 9.3, 10.1–10.3, 15.4_

  - [ ]* 1.2 Write fast-check property tests for AdminManager pure logic
    - Create `tests/admin-system.test.js` (Node test runner + `fast-check`, `numRuns: 100`, tag comment `// Feature: admin-moderation-system, Property N: …`).
    - **Property 1: Permission matrix over admin levels** — generate level × action pairs, assert allowed/denied per the design table. **Validates: Requirements 3.3–3.8, 6.5–6.7, 6.12, 8.6, 9.7, 10.8, 12.5, 13.3, 14.6, 15.5**
    - **Property 2: Role assignment rules** — `canAssign` truth table; mirror assertion deferred to task 3.2 stateful test. **Validates: Requirements 3.3–3.9**
    - **Property 5: Active_Points computation and derived tier** — generated record lists × generated `now`. **Validates: Requirements 6.3, 6.4, 15.1, 15.4**
    - **Property 12 (validation half): Grant validation** — generated grant bodies accepted iff valid. **Validates: Requirements 9.2, 9.3**
    - **Property 13: Whitelist path resolution** — generated paths including `../` chains and absolute escapes. **Validates: Requirements 10.1–10.3**
    - Verify: `node --test tests/admin-system.test.js` passes (pure statics need no world).

  - [x] 1.3 Add world-state init/restore guards
    - Modify `server/world.js` (or the module containing `init()`/`restore()`, verify by grep for `restore(`): `init()` defaults add `grantLog: []`, `multiAccountFlags: []`, `moderationHistory: []`; `restore()` applies `this.state.grantLog ??= []` (and the other two) after deserialization, before any read/write.
    - Add a `requireState()` guard used by AdminManager: throws an explicit `"admin state not restored"` initialization-order error when `world.state` or the admin fields are absent pre-restore (Req 4.5), not a TypeError.
    - _Requirements: 4.1–4.6_

  - [ ]* 1.4 Write unit tests for state init/restore and HttpError
    - **Property 4: State restore defaults** — mock-world with persisted states predating the feature (fields null/undefined/absent); assert all three become arrays and reads/writes don't throw. **Validates: Requirements 4.1–4.4, 4.6**
    - Unit-check: `HttpError` carries `.status` and `.message`; `requireState()` error message text.
    - _Requirements: 4.5, Error Handling section_

- [x] 2. Phase 2 — Server routes: stateful AdminManager methods and server.js wiring
  - [x] 2.1 Implement `setRole` and `moderate` stateful methods
    - In `server/admin-system.js`: `setRole({adminId, targetId, level})` — level-gated via `canAssign` (403), target level 1–5 (400), missing account (404); sets `account.adminLevel`, mirrors to `r.nation.adminLevel` inside `world.transact` (Req 3.9).
    - `moderate({adminId, targetId, tier, durationDays, reason})` — `canModerate` check (403), tier valid (400), duration 1–365 when `needsDuration` (400), non-empty reason (400); lazily clears expired suspension before computing Active_Points (Req 6.11); appends Violation_Record with all eight fields (durationMs/decayAfterMs null for ban) to `world.state.moderationHistory`; applies live effects (`mutedChat` for chat_mute, `mutedForum` for game_restrict, `suspended/suspendedUntil` for suspend, `banned` for ban) on `r.nation` only; auto-ban at Active_Points ≥ 99; increments `pendingAdminNotifs` for all L1–L3 accounts in the same transact.
    - _Requirements: 3.3–3.10, 6.1–6.12, 12.2_

  - [x] 2.2 Implement grant, grantLog, and moderation history methods
    - `grant({adminId, targetId, grantType, itemKey, amount, reason})` — L1/L2 only (403); `validateGrant` (400 with failing field name); missing target nation (404, no changes); applies effect to live `r.nation` via the appropriate system method exactly once per request; appends Grant_Log entry with all seven fields; trims `grantLog` to 10,000 most recent.
    - `grantLog(adminId)` — L1/L2 only; newest 1,000 sorted timestamp descending.
    - `userModerationHistory({adminId, targetId})` — L1–L4 (L5/0 → 403); 404 on unknown account; returns records (sorted desc), computed Active_Points, derived tier; empty list + 0 points + none tier when no records.
    - _Requirements: 9.1–9.9, 15.1–15.6_

  - [x] 2.3 Implement IP logging, multi-account flags, bug status, karen, and notification methods
    - `recordIp(accountId, ip, eventType)` — memory-only per-IP ring buffer capped at 10,000 entries; then `scanMultiAccounts(ip)` upserts the Multi_Account_Flag keyed by `hashIp(ip)` in a transact: dedupes account IDs (max 100), refreshes `detectedAt`, no moderation side effects.
    - `listFlags(adminId)` (L1/L2) and `dismissFlag({adminId, flagId})` (L1/L2; removes flag, success response; unknown flag → not-found error, no changes).
    - `bugStatusUpdate({adminId, reportId, status})` — L1–L3 (else 403, no modification); status whitelist `open|in_progress|resolved|wont_fix` (else 400, no modification); unknown report → 404; `resolved`/`wont_fix` set `resolvedBy`/`resolvedAt`, `open`/`in_progress` clear both; increments L1–L3 notif counters on new bug report (in the bug-report POST path).
    - `karenSet({adminId, targetId, on})` — L1/L2 (else 403); targetId numeric validation (400), missing account (404); sets `account.karenBadge`; idempotent success reflecting current state.
    - `markNotificationsRead(adminId)` — L1–L3 (else 403); sets counter to 0.
    - `noteAdmins(cb)` — iterate `world.state.accounts` for adminLevel 1–3.
    - _Requirements: 8.1–8.8, 12.1, 12.4, 12.5, 13.1–13.3, 14.1, 14.2, 14.6–14.9_

  - [x] 2.4 Implement sandbox file APIs
    - `fileList(adminId)` — L1/L2/L3 (else 403); returns relative paths under `server/`, `systems/`, `core/`, `ui/` only, capped at 5,000 entries.
    - `readFile({adminId, relPath})` — L1/L2/L3; `resolveWhitelisted` (traversal/outside → HttpError 400 "Path traversal not permitted"); missing → 404; >1 MB → 413; non-plain-text → 415; returns plain text, never writes.
    - _Requirements: 10.1–10.8_

  - [x] 2.5 Wire all admin routes in server.js
    - Modify `server.js`: instantiate `const adminMgr = new AdminManager(world, { root })` after world creation; add the 13 routes per the design table (`/api/admin/roles`, `/api/admin/moderate` (replace flat route), `/api/admin/moderation/user/:id`, `/api/admin/grant`, `/api/admin/grant-log`, `/api/admin/multi-account-flags` GET, `/api/admin/multi-account-flags/:id/dismiss`, `/api/admin/bug-reports/:id` PATCH, `/api/admin/karen` POST, `/api/admin/karen/:id` DELETE, `/api/admin/file-list`, `/api/admin/read-file`, `/api/admin/notifications/read`). Each wrapper: authenticate session, resolve `adminMgr.getAdminLevel(auth.id)`, 403 before touching state when level 0, catch `HttpError` → `json(res, err.status, {error: err.message})`, other errors → 500.
    - Owner email seeding: `ADMIN_EMAILS` / `grantAdminByEmail` path gains `adminLevel = 1` assignment (account + `r.nation.adminLevel`) for `cody.ray.inc@gmail.com` at nation creation.
    - _Requirements: 3.2, all route-level criteria in 8, 9, 10, 12, 13, 14, 15_

  - [ ]* 2.6 Write fast-check + unit tests for stateful methods (mock-world harness)
    - Mock-world harness: `{ state, rules: Map, clock: () => fixedNow, transact(fn){ return fn(); } }`.
    - **Property 6: Violation record well-formedness** — generated valid moderation requests → appended record shape, no other mutation. **Validates: Requirements 6.1, 6.2**
    - **Property 7: Moderation duration arithmetic** — X in 1..365 (+ boundaries 0/366 rejected, no state change). **Validates: Requirements 6.8, 6.9, 6.10**
    - **Property 8: Lazy suspension clearing** — injected clock. **Validates: Requirements 6.11, 15.2**
    - **Property 11: Multi-account flag upsert** — generated event sequences. **Validates: Requirements 8.2, 8.3, 8.8**
    - **Property 12 (application half): Grant application and logging** — valid grants applied exactly once, log entry fields, 10,000 trim. **Validates: Requirements 9.1, 9.4–9.9**
    - **Property 16: Bug status transition round-trip**. **Validates: Requirements 13.1, 13.2**
    - **Property 17: Karen badge idempotence** (view-isolation half lands in Phase 3 tests). **Validates: Requirements 14.9**
    - **Property 2 (mirror half): adminLevel mirror** — after accepted assignment `account.adminLevel === r.nation.adminLevel`. **Validates: Requirements 3.9**
    - Unit tests: tier table exact values (Req 6.1), owner email seeding (Req 3.2), flag dismissal not-found, targetId 400/404, grant log ordering/limit.
    - _Requirements: 3.2, 6.1, 6.2, 6.8–6.11, 8.2, 8.3, 8.8, 9.4–9.9, 13.1, 13.2, 14.9, 15.2_

- [x] 3. Checkpoint — Phase 1–2 verification
  - Ensure all tests pass (`node --test tests/`), ask the user if questions arise.

- [x] 4. Phase 3 — Server integration: login paths, chat enforcement, view payload
  - [x] 4.1 Add login gating and IP logging to all three login paths
    - Modify `server.js` OAuth callback, register, and login paths: call `adminMgr.checkLoginAllowed(r)` before `saveSession` — returns `null` (allowed) or `{status:403, message}`; banned → 403 "banned"; suspended with `suspendedUntil > now` → 403 with end time; expired suspension → allowed as if not suspended; rejected logins create no session record. Then `adminMgr.recordIp(accountId, req.socket.remoteAddress, eventType)`.
    - _Requirements: 7.4, 7.5, 7.6, 8.1, 8.2_

  - [x] 4.2 Add mute/suspension enforcement to ChatManager
    - Modify `server/world-chat.js`: at the top of `sendMessage`, `createArticle`, `addComment` call `adminMgr.enforceChat(r, "chat" | "forum")`. `enforceChat` lazily clears expired suspension then throws a world.check-style Error with the until-timestamp when `mutedChat`/`mutedForum > Date.now()`, before any `world.state.messages`/`articles` mutation or `saveMessage`/`saveArticle` call, so rejected calls leave persisted data unchanged and complete within 1 second.
    - _Requirements: 7.1, 7.2, 7.3, 7.7, 7.8, 6.11_

  - [x] 4.3 Extend world-view.js payload (adminLevel backfill, notifications, karenBadge)
    - Modify `server/world-view.js`: (1) after `const snapshot = r.snapshot()`, backfill `snapshot.nation.adminLevel = world.state.accounts?.[id]?.adminLevel ?? 0` when undefined; (2) add `adminNotificationCount: world.state.accounts?.[id]?.pendingAdminNotifs || 0` to the view payload; (3) add `karenBadge: world.state.accounts?.[other.nation.id]?.karenBadge === true` to public `nations[]` entries only — never to the owner's own `snapshot.nation`. Ensure SSE broadcast of `world.viewMgr.view(id)` carries these fields.
    - _Requirements: 3.10, 12.1, 12.2, 12.4, 14.3, 14.4_

  - [ ]* 4.4 Write fast-check + integration tests for enforcement and login gating
    - **Property 9: Mute enforcement preserves persisted data** — mock ChatManager; assert messages/articles array identity on rejection. **Validates: Requirements 7.1, 7.2, 7.3, 7.7**
    - **Property 10: Login gating** — truth table over (banned, suspended, suspendedUntil, now). **Validates: Requirements 7.4, 7.5, 7.6**
    - **Property 3: adminLevel snapshot backfill** — snapshots with undefined nation adminLevel populated from account. **Validates: Requirements 3.10**
    - **Property 17 (view half): Karen view isolation** — own payload lacks `karenBadge`; public entries contain it iff badged; no permissions. **Validates: Requirements 14.3, 14.4, 14.5**
    - _Requirements: 7.1–7.8, 3.10, 14.3–14.5_

- [x] 5. Checkpoint — Phase 3 verification
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Phase 4 — Client foundations: panel, bug icon, admin-init cleanup
  - [x] 6.1 Add panel-admin div and bug icon to index.html
    - Modify `index.html`: add `<div class="tab-panel hidden" id="panel-admin"></div>` inside `#tab-panels` (bug fix #1); add as last child of `#user-bar`: `<button id="bug-report-btn" class="user-bar-btn" title="Report a bug" aria-label="Report a bug">🐛</button>` (Req 1.1, 1.5 — bar already hidden when logged out).
    - Verify: DOM inspection shows the panel div and button in correct positions; button is rightmost slot.
    - _Requirements: 1.1, 1.5, 2.1_

  - [x] 6.2 Fix game.js tab guard and add bug-icon/openBugReport wiring
    - Modify `game.js`: add `admin: true` to `visibleTabs` (bug fix #2); add `adminSubTab = "overview"` state; expose `window.openBugReport = () => openModal("bugReport")`; bug icon click handler on `#bug-report-btn` captures `window.currentTab` at click and opens the modal; bugReport render path populates the auto-captured tab field with `window.currentTab || "unknown"`; `openModal` wrapped in try/catch — on throw, restore button state and show an error toast (3-second budget). Add `switchAdminSubTab(key)` that guards level access (resets to `"overview"` when the level loses access) and re-renders.
    - _Requirements: 1.2, 1.3, 1.4, 1.6, 1.7, 2.2, 11.6, 11.7, 11.8_

  - [x] 6.3 Clean up core/admin-init.js
    - Modify `core/admin-init.js`: delete `window.openAdminPanel` and the Ctrl+Shift+A handler entirely; `window.reportBug` clicks `#bug-report-btn` / calls `window.openBugReport()` (the account-menu path), never `BugReportModal.open()`; Ctrl+Shift+B returns silently (no throw) when the modal path is unavailable, opens on later press; remove client-side auto-promotion (`AdminSystem.addAdmin` on the current player); bounded retry 30 × 1s then one console message; zero references to `window.AdminPanel`/`window.Panel`; Ctrl+Shift+B dialog shows nation name, in-game date/turn, active tab.
    - _Requirements: 5.1–5.7_

  - [ ]* 6.4 Write client foundation tests (jsdom example tests)
    - **Property 18: Bug tab capture default** — for any `window.currentTab` value including null/undefined, captured field equals the tab or `"unknown"`. **Validates: Requirements 1.3, 1.6**
    - jsdom examples: `#panel-admin` exists and `visibleTabs.admin` truthy (Req 2.1, 2.2); non-admin render → empty panel, admin render → non-empty (Req 2.3, 2.4); admin tab button `display:none` for adminLevel outside 1–4, visible inside (Req 2.5, 2.6); admin-init loads with zero console errors and no Ctrl+Shift+A effect (Req 5.4, 5.6).
    - _Requirements: 1.3, 1.6, 2.1–2.6, 5.4, 5.6_

- [x] 7. Checkpoint — Phase 4 verification
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Phase 5 — Admin tab UI
  - [x] 8.1 Create ui/admin/gating.js pure module
    - Create `ui/admin/gating.js`: export the sub-tab visibility map (L1/L2: all 8; L3: Overview/Bugs/Errors/Moderation/Sandbox; L4: Overview/Moderation; else none) and `allowedSubTabs(level)` / `isSubTabAllowed(level, key)` / `fallbackSubTab(level, current)` (returns `"overview"` when current is not allowed).
    - _Requirements: 11.1–11.5, 11.7, 11.8_

  - [x] 8.2 Rewrite ui/live/admin-tab.js
    - Full rewrite: `window.AdminTab = { render(state) }`; returns `""` when `state.nation.adminLevel` not 1–4 (Req 2.3, 11.5); renders sub-tab bar + content pane gated via `ui/admin/gating.js`; each sub-tab is a `renderX(state)` function with a module-local `adminData` cache; Moderation sub-tab exposes tier dropdown (filtered by level), duration input (1–365, shown for `needsDuration` tiers), reason field; Users sub-tab includes role assignment and Karen tag controls; Grants sub-tab includes the grant form (grantType, itemKey, amount, reason); Multi-Account Flags sub-tab lists flags with dismiss buttons; Bugs sub-tab renders status, timestamp, reporter, type, title, ≤200-char description, empty-state message (Req 13.4), status `<select>` wired to `adminResolveBug`.
    - Extend `ui/live/admin-tab.css` (or the existing admin stylesheet — verify by grep) for the sub-tab bar, content panes, badge and flag list styles.
    - _Requirements: 2.3, 2.4, 11.1–11.8, 13.4_

  - [x] 8.3 Add handleAdminAction cases in game.js
    - Modify `game.js` `pages.admin` → `window.AdminTab.render(state)`; add `handleAdminAction` cases: `adminResolveBug`, `adminSubTab` (local, no fetch), `adminGrantSubmit`, `adminDismissFlag`, `adminSetRole`, `adminKarenTag`, `adminLoadUserHistory`, `adminLoadFileList`, `adminReadFile`, `adminSandboxPreview`, `adminNotifRead` — each posting to its route with `credentials: "same-origin"`, rendering results into the admin tab; `adminNotifRead` fires when an admin opens the Moderation or Bugs sub-tab.
    - _Requirements: all UI-facing criteria in 8–13, 15_

  - [ ]* 8.4 Write fast-check tests for gating module
    - **Property 15: Sub-tab and admin tab level gating** — for any adminLevel, sub-tab sets match the table; disallowed `adminSubTab` displays Overview; non-1–4 renders empty. **Validates: Requirements 2.3–2.6, 11.1–11.8**
    - jsdom example tests for `AdminTab.render` per level.
    - _Requirements: 2.3–2.6, 11.1–11.8_

- [x] 9. Phase 6 — Sandbox
  - [x] 9.1 Create ui/admin/diff.js unified diff parser
    - Create `ui/admin/diff.js`: pure functions to parse a pasted unified diff (`---`/`+++` headers, `@@ -a,b +c,d @@` hunks, `+`/`-`/context lines, ~60 lines), apply hunks to in-memory file text (returns `{ok, text}` or `{ok:false, error}` for malformed/non-applicable), and produce line classifications (added/removed/context) for rendering. Never touches disk or live state.
    - _Requirements: 10.5, 10.6, 10.7_

  - [x] 9.2 Build the Sandbox sub-tab and preview handler
    - In `ui/live/admin-tab.js` renderSandbox: file tree (from `adminLoadFileList`), file viewer (`adminReadFile`), diff-paste textarea; `adminSandboxPreview` handler in `game.js` uses `ui/admin/diff.js` to apply the diff to the in-memory file text, renders added-green/removed-red/context-gray preview, and optionally executes the resulting file's exported logic against `structuredClone(state)` inside `new Function("state", body)`; malformed diffs show an inline error, nothing is sent to the server.
    - _Requirements: 10.5, 10.6, 10.7_

  - [ ]* 9.3 Write fast-check tests for diff application
    - **Property 14: Diff application round-trip** — generate edits → build diff → apply → compare to patched text; malformed diffs leave text unchanged; no disk/live-state writes. **Validates: Requirements 10.5, 10.6, 10.7**
    - _Requirements: 10.5–10.7_

- [x] 10. Phase 7 — Notifications
  - [x] 10.1 Add admin notification toast logic in game.js
    - Modify `game.js`: track `lastNotifCount`; on each SSE state, if `state.adminNotificationCount > 0 && state.adminNotificationCount > lastNotifCount`, show a ≥5-second toast "You have N unread admin notifications" and update `lastNotifCount`; no toast when count is 0 or unchanged. `adminNotifRead` (POST `/api/admin/notifications/read`) resets the server counter.
    - _Requirements: 12.1–12.6_

  - [ ]* 10.2 Write notification integration tests
    - Boot server on a temp port with seeded world; after a bug-report POST and a moderation POST, assert the L1–L3 admin view payload's `adminNotificationCount` increments; after `notifications/read` the next payload carries 0.
    - _Requirements: 12.1, 12.2, 12.4, 12.6_

- [x] 11. Checkpoint — Phases 5–7 verification
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Phase 8 — Full integration test suite
  - [x] 12.1 Write Node HTTP integration tests
    - Create `tests/admin-integration.test.js` (plain Node test runner, no watch mode): boot the server on a temp port with a seeded world; drive HTTP with fetch: login (banned/suspended/normal), moderation flow (mute → chat send rejected, persisted data unchanged), grant flow, multi-account flag creation after two logins from one IP, flag dismissal, notifications read, sandbox file-list/read-file (403 for L4/L5, 400 traversal, 404/413/415 examples), bug report status flow, karen assign/remove, role assignment level gating.
    - _Requirements: 3, 6, 7, 8, 9, 10, 12, 13, 14, 15 (route-level criteria)_

  - [x] 12.2 Final full-suite run and coverage check
    - Run `node --test tests/` (and `npx vitest --run tests/admin-system.test.js` if using vitest); ensure all 18 design properties have a corresponding passing property test and every requirement has at least one test; fix gaps.
    - _Requirements: all_

## Notes

- Tasks marked with `*` are optional test tasks and can be skipped for a faster MVP (implementation tasks must not be skipped).
- Property test tags: `// Feature: admin-moderation-system, Property N: <text>` — PBT via fast-check with `numRuns: 100`; unit/integration via plain Node test runner (`node --test`), never watch mode.
- Each task references specific requirements for traceability; the design document (`design.md`) holds implementation detail, files, and method signatures.
- Checkpoints ensure incremental validation before proceeding.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3"] },
    { "id": 1, "tasks": ["1.2", "1.4", "2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "6.1", "8.1", "9.1"] },
    { "id": 3, "tasks": ["2.5", "2.6", "4.1", "4.2", "6.3", "6.2", "9.2"] },
    { "id": 4, "tasks": ["4.3", "6.4", "4.4", "8.2", "8.3", "9.3", "10.1"] },
    { "id": 5, "tasks": ["8.4", "10.2", "12.1"] },
    { "id": 6, "tasks": ["12.2"] }
  ]
}
```
