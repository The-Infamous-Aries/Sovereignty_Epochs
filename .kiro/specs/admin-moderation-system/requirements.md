# Requirements Document

## Introduction

This document specifies the admin, moderation, and bug reporting system for Sovereignty Epochs â€” a browser-based nation-building game. The feature introduces a 5-level admin hierarchy, a 6-tier point-based moderation system, a bug report icon in the top user bar, a fully sub-tabbed admin panel gated by admin level, an admin grant system with mandatory audit logging, an Exterminator sandbox for safe code review, IP-based multi-account flagging, and cosmetic Karen badges. It also repairs four critical bugs discovered during the codebase audit that currently prevent the admin tab from rendering at all.

## Glossary

- **Admin_System**: The server-side logic and client-side UI that manages admin roles, permissions, grants, moderation, and the sandbox.
- **Admin_Tab**: The browser UI panel rendered for authenticated administrators at `/panel-admin`.
- **Bug_Report_Modal**: The existing `<dialog id="nation-dialog">` modal rendered by `BugReportModal.render(state)` and opened via `openModal("bugReport")`.
- **Bug_Icon**: The ðŸ› button added to the right end of the top user bar (`#user-bar`) that opens the Bug_Report_Modal.
- **Admin_Level**: An integer 1â€“5 stored on both `account.adminLevel` and `r.nation.adminLevel` representing the admin's privilege tier.
- **Owner**: Admin Level 1 â€” full permissions; only account is linked to `cody.ray.inc@gmail.com`.
- **Watcher**: Admin Level 2 â€” all permissions except managing L1/L2 accounts; can grant up to L3.
- **Exterminator**: Admin Level 3 â€” bug tester; sandbox access; can mute, restrict, and suspend but cannot ban.
- **Proof_Reader**: Admin Level 4 â€” forum and chat moderation only; can warn and mute 1â€“90 days.
- **Karen**: Admin Level 5 â€” cosmetic badge only; no admin tab access; no game permissions.
- **Moderation_Engine**: The server-side subsystem that applies, records, decays, and enforces violation tiers.
- **Violation_Record**: A persisted entry in `world.state.moderationHistory` containing tier, points, reason, timestamp, decayAfterMs, and adminId.
- **Active_Points**: The sum of points from Violation_Records where `timestamp + decayAfterMs > now`.
- **Grant_Log**: The array `world.state.grantLog` recording every admin grant action with adminId, targetId, type, amount, reason, and timestamp.
- **Multi_Account_Flag**: An entry in `world.state.multiAccountFlags` created when two or more accounts share the same IP address.
- **Sandbox**: A read-only code review tab visible to L3 (and readable by L1â€“L2) that previews file content and patch diffs without writing to disk or modifying live state.
- **Karen_Badge**: A cosmetic snitch-star label stored in `account.karenBadge`; never sent to the tagged user's own client view.
- **SSE**: Server-sent events stream that broadcasts the result of `world.viewMgr.view(id)` to each connected client.
- **world_state**: The canonical server-side game state object (`world.state`) persisted to disk.
- **r_nation**: The live nation object in `world.rules.get(id).nation`; the authoritative runtime source for a player's nation data.

---

## Requirements

### Requirement 1: Bug Report Icon in Top User Bar

**User Story:** As a player, I want a persistent bug report button in the top bar so that I can report bugs from any page without navigating away.

#### Acceptance Criteria

1. THE Bug_Icon SHALL be rendered as a `<button>` element containing the 🐛 emoji in the rightmost slot of `#user-bar`, visible on every game page when the user is logged in.
2. WHEN a player clicks the Bug_Icon, THE Bug_Report_Modal SHALL open by calling `openModal("bugReport")` with the current game `state` object passed as an argument.
3. WHEN the Bug_Report_Modal opens via the Bug_Icon, THE Bug_Report_Modal SHALL capture the value of `window.currentTab` at the moment of the click and populate the auto-captured tab field with that value before the modal is displayed to the player.
4. THE Bug_Icon SHALL remain visible and interactive regardless of which tab panel is currently active.
5. IF the player is not logged in, THEN THE Bug_Icon SHALL be hidden alongside the rest of `#user-bar`, with no button element accessible in the DOM.
6. IF `window.currentTab` is undefined or null at the moment of the click, THEN THE Bug_Report_Modal SHALL populate the auto-captured tab field with a value of `"unknown"` and proceed to open normally.
7. IF `openModal("bugReport")` fails to open the Bug_Report_Modal within 3 seconds of the click, THEN THE Bug_Icon SHALL restore to its default interactive state and display an error indication to the player.

---

### Requirement 2: Admin Tab Panel Registration Fix

**User Story:** As an admin, I want the admin tab to render correctly so that the admin panel is actually accessible after login.

#### Acceptance Criteria

1. THE index.html SHALL contain a `<div class="tab-panel hidden" id="panel-admin"></div>` element in the `#tab-panels` container.
2. THE game.js `visibleTabs` object SHALL include an `admin` key so that the tab guard does not reset `currentTab` to `"nation"` when the admin tab is active.
3. WHEN the admin tab button is clicked by a non-admin user, THE Admin_Tab SHALL render an empty string and THE `#panel-admin` element SHALL contain no child elements and no text content.
4. WHEN the admin tab button is clicked by an admin user, THE Admin_Tab SHALL render HTML into `#panel-admin` such that `#panel-admin` contains at least one child element and is not empty.
5. IF `state.nation.adminLevel` is an integer between 1 and 4 inclusive, THEN THE System SHALL remove the `display:none` style from the admin tab button in `#left-sidebar`.
6. IF `state.nation.adminLevel` is 0, is absent, or is outside the range 1–4, THEN THE System SHALL ensure the admin tab button in `#left-sidebar` has `display:none` applied.

---

### Requirement 3: Admin Hierarchy and Role Assignment

**User Story:** As the game owner, I want a 5-level admin hierarchy so that I can delegate moderation authority at appropriate trust levels.

#### Acceptance Criteria

1. THE Admin_System SHALL recognize exactly five admin levels: L1 (Owner), L2 (Watcher), L3 (Exterminator), L4 (Proof_Reader), and L5 (Karen).
2. WHEN a nation is created for the email address `cody.ray.inc@gmail.com`, THE Admin_System SHALL assign `adminLevel = 1` to both `account.adminLevel` and `r.nation.adminLevel`.
3. IF a role assignment request is submitted and the requesting admin's `adminLevel` is greater than or equal to the target level being assigned, THEN THE Admin_System SHALL reject the request with an HTTP 403 response.
4. WHEN an L1 admin assigns a role, THE Admin_System SHALL allow assignment of any level from 2 to 5.
5. WHEN an L2 admin assigns a role, THE Admin_System SHALL allow assignment of levels 3 to 5 only.
6. IF a role assignment request is submitted by an account with `adminLevel` of 3, 4, or 5, THEN THE Admin_System SHALL reject the request with an HTTP 403 response.
7. IF a role assignment request is submitted by an account with no `adminLevel` set or with `adminLevel` of 0, THEN THE Admin_System SHALL reject the request with an HTTP 403 response.
8. IF a role assignment request specifies a target level outside the range 1 to 5, THEN THE Admin_System SHALL reject the request with an HTTP 400 response indicating the level is invalid.
9. WHEN `adminLevel` is set on an account, THE Admin_System SHALL set the identical value on `r.nation.adminLevel` for the same account before the role assignment response is returned to the caller.
10. WHEN a nation snapshot is constructed for an account whose `r.nation.adminLevel` is undefined, THE Admin_System SHALL populate `adminLevel` in that snapshot from `account.adminLevel` for the same account ID.
11. THE Karen badge SHALL be stored as `account.karenBadge = true` and SHALL be omitted from the view payload sent to that account's own session, such that the field is absent rather than set to false or null.

---

### Requirement 4: State Initialization Safety

**User Story:** As a developer, I want new admin state fields properly initialized so that the server never crashes on first use of any admin feature.

#### Acceptance Criteria

1. THE world_state `init()` function SHALL include `grantLog: []` as a default field in the initial state object returned when no prior state exists.
2. THE world_state `init()` function SHALL include `multiAccountFlags: []` as a default field in the initial state object returned when no prior state exists.
3. WHEN the world_state `restore()` function executes, THE world_state SHALL assign `grantLog` to an empty array if `this.state.grantLog` is `null`, `undefined`, or absent, before any read or write access to `grantLog`.
4. WHEN the world_state `restore()` function executes, THE world_state SHALL assign `multiAccountFlags` to an empty array if `this.state.multiAccountFlags` is `null`, `undefined`, or absent, before any read or write access to `multiAccountFlags`.
5. IF `world.state.grantLog` or `world.state.multiAccountFlags` is accessed before `restore()` completes, THEN THE Admin_System SHALL throw an initialization-order error indicating the state has not yet been restored, rather than a TypeError on the missing property.
6. WHEN the server starts and `restore()` completes, THE Admin_System SHALL read and write `world.state.grantLog` and `world.state.multiAccountFlags` without throwing a TypeError, regardless of whether the persisted state predates the addition of these fields.

---

### Requirement 5: Admin Init Cleanup

**User Story:** As a developer, I want `core/admin-init.js` to reference only APIs that actually exist so that it does not throw on load.

#### Acceptance Criteria

1. THE `core/admin-init.js` file SHALL reference only APIs that exist in the codebase (`window.AdminSystem`, `window.ErrorSystem`, `window.BugReportModal`, `EventBus`, `window.Player`), and SHALL contain zero references to `window.AdminPanel` or `window.Panel`, either directly or inside any conditional branch.
2. THE `core/admin-init.js` `window.reportBug` function SHALL open the bug report dialog using the same trigger path as the account menu's "openBugReport" action (the dialog game.js renders for modal mode `"bugReport"`), not by calling `window.BugReportModal.open()`; `window.BugReportModal` is a render-module object without an `open()` method.
3. WHEN `window.reportBug()` is invoked, whether directly or via the Ctrl+Shift+B keyboard shortcut, THE bug report dialog (modal mode `"bugReport"` in game.js) SHALL become visible and SHALL display, populated from the live game state: the player's nation name, the current in-game date or turn, and the currently active tab.
4. THE `core/admin-init.js` `window.openAdminPanel` function and the Ctrl+Shift+A keyboard shortcut handler SHALL be removed entirely, because no global tab-switching API is exposed to `admin-init.js`; after removal, pressing Ctrl+Shift+A SHALL produce no error and no visible UI change.
5. IF a dependency required by the Ctrl+Shift+B shortcut (the bug report dialog or `window.BugReportModal`) is not yet available when the shortcut fires, THEN THE admin-init keyboard handler SHALL return without throwing and without opening any dialog, and a subsequent Ctrl+Shift+B press after the dependency loads SHALL open the bug report dialog.
6. WHEN the game page loads with `core/admin-init.js` included, THEN the browser console SHALL record zero JavaScript errors attributable to `admin-init.js`, and each remaining shortcut (Ctrl+Shift+B for all users, Ctrl+Shift+E for admins) SHALL execute without throwing.
7. IF `window.AdminSystem` or `window.ErrorSystem` is unavailable at initialization, THEN `core/admin-init.js` SHALL retry at 1-second intervals for at most 30 attempts (30 seconds), after which it SHALL stop retrying and log a single message indicating the admin system did not initialize.

---

### Requirement 6: Six-Tier Moderation System

**User Story:** As an admin, I want a tiered point-based moderation system so that I can apply proportional consequences that automatically decay over time.

#### Acceptance Criteria

1. THE Moderation_Engine SHALL support exactly six moderation tiers: `warn_minor` (1 pt, 30-day decay), `warn_major` (2 pt, 60-day decay), `chat_mute` (3 pt, 60-day decay), `game_restrict` (4 pt, 90-day decay), `suspend` (5 pt, 90-day decay), and `ban` (99 pt, no decay).
2. WHEN a moderation action is applied, THE Moderation_Engine SHALL append a Violation_Record to `world.state.moderationHistory` containing: `targetId`, `adminId`, `tier`, `points`, `reason`, `durationMs` (set to `null` for `ban`), `timestamp`, and `decayAfterMs` (set to `null` for `ban`).
3. WHEN a moderation command is executed for a target user, THE Moderation_Engine SHALL compute Active_Points as the sum of `points` from all Violation_Records in `world.state.moderationHistory` for that user where `record.decayAfterMs` is not `null` and `record.timestamp + record.decayAfterMs > Date.now()`, plus the `points` of any records where `record.decayAfterMs` is `null`.
4. WHEN Active_Points reach 99, THE Moderation_Engine SHALL treat the user as permanently banned regardless of individual record timestamps.
5. WHEN an Exterminator (L3) submits a moderation request for `ban`, THE Admin_System SHALL reject with HTTP 403.
6. WHEN a Proof_Reader (L4) submits a moderation request for any tier other than `warn_minor`, `warn_major`, or `chat_mute`, THE Admin_System SHALL reject with HTTP 403.
7. WHEN a Karen (L5) submits any moderation request, THE Admin_System SHALL reject with HTTP 403.
8. WHEN a `chat_mute` action is applied for a duration of X days (where X is a positive integer between 1 and 365 inclusive), THE Moderation_Engine SHALL set `r.nation.mutedChat` to a Unix timestamp in milliseconds equal to `Date.now() + X * 86400000`.
9. WHEN a `suspend` action is applied for a duration of X days (where X is a positive integer between 1 and 365 inclusive), THE Moderation_Engine SHALL set `r.nation.suspended = true` and `r.nation.suspendedUntil` to a Unix timestamp in milliseconds equal to `Date.now() + X * 86400000`.
10. WHEN a `ban` action is applied, THE Moderation_Engine SHALL set `r.nation.banned = true`.
11. WHEN a moderation command is executed for a target user and `r.nation.suspended = true` and `r.nation.suspendedUntil < Date.now()`, THE Moderation_Engine SHALL set `r.nation.suspended = false` and clear `r.nation.suspendedUntil` before computing Active_Points.
12. WHEN a moderation request is submitted by an Administrator (L1) or Moderator (L2), THE Admin_System SHALL permit all six moderation tiers without restriction.

---

### Requirement 7: Moderation Enforcement at Send and Login

**User Story:** As an admin, I want mutes and suspensions enforced at the point of action so that restricted users cannot bypass moderation.

#### Acceptance Criteria

1. WHEN `ChatManager.sendMessage()` is called for a nation whose `r.nation.mutedChat` timestamp is greater than `Date.now()`, THE Moderation_Engine SHALL reject the call before persisting the message, by throwing an error indicating the nation is chat-muted until the `mutedChat` timestamp, and THE system SHALL leave all persisted chat data unchanged after the rejection.
2. WHEN `ChatManager.createArticle()` is called for a nation whose `r.nation.mutedForum` timestamp is greater than `Date.now()`, THE Moderation_Engine SHALL reject the call before persisting the article, by throwing an error indicating the nation is forum-muted until the `mutedForum` timestamp, and THE system SHALL leave all persisted forum data unchanged after the rejection.
3. WHEN `ChatManager.addComment()` is called for a nation whose `r.nation.mutedForum` timestamp is greater than `Date.now()`, THE Moderation_Engine SHALL reject the call before persisting the comment, by throwing an error indicating the nation is forum-muted until the `mutedForum` timestamp, and THE system SHALL leave all persisted forum data unchanged after the rejection.
4. WHEN a login request is processed for a session that maps to a nation with `r.nation.suspended = true` and `r.nation.suspendedUntil > Date.now()`, THE Admin_System SHALL return HTTP 403 with an error message indicating the suspension end time, before issuing a session cookie, and THE system SHALL not create a session record for the rejected login.
5. WHEN a login request is processed for a nation with `r.nation.banned = true`, THE Admin_System SHALL return HTTP 403 with an error message indicating the nation is banned, before issuing a session cookie, and THE system SHALL not create a session record for the rejected login.
6. WHEN a login request is processed for a nation whose `r.nation.suspended = true` but whose `r.nation.suspendedUntil` is less than or equal to `Date.now()`, THE Admin_System SHALL process the login as if the nation were not suspended, without requiring any prior state change to the `suspended` flag.
7. WHEN `ChatManager.sendMessage()` is called for a nation whose `r.nation.mutedChat` timestamp is less than or equal to `Date.now()`, or when `r.nation.mutedChat` is not set, THE Moderation_Engine SHALL permit the message to persist.
8. WHEN a message send, article creation, or comment addition is rejected by the Moderation_Engine, THE Moderation_Engine SHALL complete the rejection within 1 second of the call being made.

---

### Requirement 8: IP Logging and Multi-Account Flagging

**User Story:** As an admin, I want to see when multiple accounts share an IP address so that I can investigate potential multi-accounting without auto-banning innocent users.

#### Acceptance Criteria

1. WHEN a login or registration request is received, THE Admin_System SHALL record the account ID, client IP address, event type (login or registration), and UTC timestamp in a server-side IP log (not persisted to world_state), retaining no more than the 10,000 most recent entries per IP address.
2. WHEN two or more distinct account IDs are associated with the same IP address, THE Admin_System SHALL create a Multi_Account_Flag entry in `world.state.multiAccountFlags` containing: the IP address hashed with SHA-256, the list of distinct account IDs (maximum 100), and a detection timestamp in UTC; IF a Multi_Account_Flag for that hashed IP already exists, THEN THE Admin_System SHALL update that entry by appending any new distinct account IDs and refreshing the detection timestamp, without creating a duplicate entry.
3. THE Admin_System SHALL NOT automatically apply any moderation action as a result of a Multi_Account_Flag.
4. WHEN an L1 or L2 admin requests `GET /api/admin/multi-account-flags`, THE Admin_System SHALL return the full list of active Multi_Account_Flag entries ordered by detection timestamp (most recent first) within 2 seconds, including for each entry the hashed IP, account ID list, and detection timestamp.
5. WHEN an L1 or L2 admin submits `POST /api/admin/multi-account-flags/:id/dismiss` for an existing flag, THE Admin_System SHALL remove that flag from `world.state.multiAccountFlags` and return a success response indicating the flag was dismissed.
6. WHEN an L3, L4, or L5 user requests either multi-account endpoint, THE Admin_System SHALL return HTTP 403; WHEN a request to either multi-account endpoint is received from a user with no admin role, THE Admin_System SHALL return HTTP 403.
7. IF an L1 or L2 admin submits `POST /api/admin/multi-account-flags/:id/dismiss` with a flag ID that does not exist in `world.state.multiAccountFlags`, THEN THE Admin_System SHALL return an error response indicating the flag was not found, without modifying any existing flag entries.
8. IF an IP address associated with a dismissed Multi_Account_Flag is subsequently associated with a new login from a distinct account ID, THEN THE Admin_System SHALL create a new Multi_Account_Flag entry for that hashed IP.

---

### Requirement 9: Admin Grant System

**User Story:** As an L1 or L2 admin, I want to grant currency, resources, military units, or tokens to any nation with a mandatory reason so that all grants are fully auditable.

#### Acceptance Criteria

1. THE Admin_System SHALL accept `POST /api/admin/grant` with fields: `targetId`, `grantType` (one of `currency`, `resource`, `military`, `tokens`, `eliteDays`), `amount`, `itemKey` (required when `grantType` is `resource` or `military`), and `reason`.
2. WHEN a grant request is submitted without a `reason` field, with a `reason` of fewer than 5 characters, with an `amount` that is not a positive integer between 1 and 1,000,000,000, or with a missing `itemKey` when `grantType` is `resource` or `military`, THE Admin_System SHALL reject with HTTP 400 and an error message indicating which field failed validation, and no changes shall be applied to the target nation.
3. WHEN a grant request is submitted with a `grantType` outside the set `currency`, `resource`, `military`, `tokens`, `eliteDays`, THEN THE Admin_System SHALL reject with HTTP 400 and an error message indicating the grant type is invalid, and no changes shall be applied.
4. WHEN a grant request is submitted with a `targetId` that does not correspond to an existing nation, THEN THE Admin_System SHALL reject with HTTP 404 and an error message indicating the target nation was not found, and no changes shall be applied.
5. WHEN a valid grant is processed, THE Admin_System SHALL apply the effect to the live `r.nation` object via the appropriate system method, never to `world.state.nations` snapshot directly, and SHALL apply the effect exactly once per request.
6. WHEN a valid grant is processed, THE Admin_System SHALL append a Grant_Log entry to `world.state.grantLog` containing: `adminId`, `targetId`, `grantType`, `itemKey`, `amount`, `reason`, and `timestamp` (Unix epoch milliseconds).
7. WHEN an L3, L4, or L5 user submits a grant request to `POST /api/admin/grant` or a request to `GET /api/admin/grant-log`, THE Admin_System SHALL reject with HTTP 403.
8. WHEN an L1 or L2 admin requests `GET /api/admin/grant-log`, THE Admin_System SHALL return the full `world.state.grantLog` array sorted by timestamp descending, limited to the most recent 1,000 entries.
9. WHILE `world.state.grantLog` exceeds 10,000 entries, THE Admin_System SHALL remove the oldest entries so the log retains at most the 10,000 most recent entries.

---

### Requirement 10: Exterminator Sandbox

**User Story:** As an L3 Exterminator, I want a read-only file viewer with patch preview so that I can inspect and test code without risking the live game state.

#### Acceptance Criteria

1. THE Admin_System SHALL accept `GET /api/admin/file-list` from L1, L2, or L3 admins and SHALL return, as a list of relative file paths, only files within the server-defined whitelist of paths, which consists exclusively of the `server/`, `systems/`, `core/`, and `ui/` directories; the returned list SHALL NOT exceed 5,000 entries.
2. THE Admin_System SHALL accept `GET /api/admin/read-file?path=<encoded_path>` from L1, L2, or L3 admins, SHALL validate that the resolved path is within the whitelist and does not escape the workspace root (no `../` traversal), and SHALL return the file contents as plain text for files up to 1 MB in size.
3. IF the requested file path resolves outside the workspace root or outside the whitelist, THEN THE Admin_System SHALL return HTTP 400 with error `"Path traversal not permitted"`.
4. IF the requested file does not exist, exceeds 1 MB, or is not plain text, THEN THE Admin_System SHALL return an HTTP error status (404 for missing files, 413 for files exceeding the size limit, 415 for non-plain-text files) with an error message indicating the reason, and no file contents SHALL be returned.
5. WHERE the Sandbox tab is displayed to an L3, L2, or L1 admin, THE Admin_System SHALL allow the admin to paste a unified diff and SHALL display a preview marking each target file line as added, removed, or unchanged context, without writing any file to disk.
6. WHEN a sandbox patch preview is submitted, THE Admin_System SHALL apply the diff to an in-memory clone of the target file content and return the resulting text to the client, without modifying any file on disk or any live server state.
7. IF a submitted sandbox diff is malformed or cannot be applied to the current target file content, THEN THE Admin_System SHALL return an error response indicating the diff cannot be applied and SHALL NOT modify any file on disk or any live server state.
8. WHEN an L4 or L5 user, or an unauthenticated user, requests either file API endpoint, THE Admin_System SHALL return HTTP 403.

---

### Requirement 11: Admin Tab Sub-Tab Layout and Level Gating

**User Story:** As an admin, I want the admin panel to show only the sub-tabs relevant to my permission level so that the UI is not cluttered with controls I cannot use.

#### Acceptance Criteria

1. THE Admin_Tab SHALL render the following sub-tabs: Overview, Bugs, Errors, Moderation, Grants, Users, Multi-Account Flags, and Sandbox.
2. WHEN `state.nation.adminLevel` is 1 or 2, THE Admin_Tab SHALL show all sub-tabs.
3. WHEN `state.nation.adminLevel` is 3, THE Admin_Tab SHALL show Overview, Bugs, Errors, Moderation, and Sandbox only.
4. WHEN `state.nation.adminLevel` is 4, THE Admin_Tab SHALL show Overview and Moderation only.
5. WHEN `state.nation.adminLevel` is 5, is undefined, or is any value other than 1, 2, 3, or 4, THE Admin_Tab SHALL render an empty string, displaying no sub-tabs and no sub-tab content.
6. THE Admin_Tab SHALL maintain an `adminSubTab` state variable in `game.js` tracking the currently selected sub-tab, defaulting to `"overview"`, and WHEN a sub-tab is selected, THE Admin_Tab SHALL display that sub-tab's content.
7. IF the `adminSubTab` state variable is set to a sub-tab the admin's `adminLevel` does not grant access to, THEN THE Admin_Tab SHALL display the Overview sub-tab content instead, without displaying the restricted sub-tab's content.
8. WHEN `state.nation.adminLevel` changes to a level that does not include the currently selected sub-tab, THE Admin_Tab SHALL reset the displayed content to the Overview sub-tab.

---

### Requirement 12: Admin Notifications

**User Story:** As an admin, I want to be notified of new bug reports and moderation events so that I can respond promptly.

#### Acceptance Criteria

1. WHEN a new bug report is submitted via `POST /api/bug-report`, THE Admin_System SHALL increment by 1 a per-admin pending notification counter stored for every L1–L3 admin, regardless of SSE connection state, and SHALL include the updated counter in the SSE view payload of each L1–L3 admin currently connected via SSE.
2. WHEN a new Violation_Record is appended to `world.state.moderationHistory` as a result of a moderation action, THE Admin_System SHALL increment by 1 the per-admin pending notification counter for every L1–L3 admin, regardless of SSE connection state, and SHALL include the updated counter in the SSE view payload of each L1–L3 admin currently connected via SSE.
3. WHEN an admin's SSE view payload contains a pending notification counter greater than 0 and that counter has increased since the previously received SSE view payload, THE game.js client SHALL display a toast notification for at least 5 seconds showing the counter value in a message indicating the number of unread admin notifications.
4. WHEN an L1, L2, or L3 admin submits `POST /api/admin/notifications/read`, THE Admin_System SHALL set that admin's per-admin pending notification counter to 0 and SHALL include the counter value 0 in the admin's next SSE view payload.
5. IF an L4 admin, an L5 user, or a non-admin user submits `POST /api/admin/notifications/read`, THEN THE Admin_System SHALL reject the request with HTTP 403.
6. WHEN an admin's SSE view payload contains a pending notification counter of 0, or a counter that has not increased since the previously received SSE view payload, THE game.js client SHALL not display an admin notification toast.

---

### Requirement 13: Bug Report API and Admin Resolution

**User Story:** As an admin, I want to update the status of submitted bug reports so that players can see their reports are being actioned.

#### Acceptance Criteria

1. WHERE the requester is an admin at permission level L1, L2, or L3, THE Admin_System SHALL accept `PATCH /api/admin/bug-reports/:id` with a `status` field of one of: `open`, `in_progress`, `resolved`, `wont_fix`, and IF the `status` field value is not one of these four values, THEN THE Admin_System SHALL reject the request with HTTP 400 and an error message indicating the invalid status value, without modifying the bug report entry in `world.state.bugReports`.
2. WHEN a valid status update is submitted for an existing bug report, THE Admin_System SHALL update the corresponding bug report entry in `world.state.bugReports` within 1 second of receiving the request, and WHEN the new status is `resolved` or `wont_fix`, THE Admin_System SHALL record the `resolvedBy` admin ID and `resolvedAt` timestamp on that entry, and WHEN the new status is `open` or `in_progress`, THE Admin_System SHALL clear any previously recorded `resolvedBy` and `resolvedAt` values on that entry.
3. WHEN the requester is an admin at permission level L4 or L5, or a non-admin user, THEN THE Admin_System SHALL return HTTP 403 without modifying the bug report entry, and WHEN the request references a bug report ID that does not exist in `world.state.bugReports`, THEN THE Admin_System SHALL return HTTP 404 without modifying any bug report entry.
4. WHEN an admin requests the Bugs sub-tab, THE Admin_Tab SHALL display each bug report with its current status, submission timestamp, reporter username, report type, title, and up to the first 200 characters of the description (or the full description if it is shorter than 200 characters), and IF `world.state.bugReports` contains no entries, THEN THE Admin_Tab SHALL display a message indicating that no bug reports have been submitted.

---

### Requirement 14: Karen Badge

**User Story:** As an L1 or L2 admin, I want to assign a cosmetic Karen badge to disruptive users so that the community sees a visible social indicator without requiring a game restriction.

#### Acceptance Criteria

1. THE Admin_System SHALL accept `POST /api/admin/karen` from L1 or L2 admins with a `targetId` field, SHALL set `account.karenBadge = true` for that account, and SHALL return a success response identifying the target account and its current `karenBadge` state.
2. THE Admin_System SHALL accept `DELETE /api/admin/karen/:id` from L1 or L2 admins and SHALL set `account.karenBadge = false` for that account, and SHALL return a success response identifying the target account and its current `karenBadge` state.
3. WHEN `world.viewMgr.view(id)` constructs the view payload for a session, THE Admin_System SHALL omit `karenBadge` from the nation snapshot sent to that session's own client.
4. WHEN `world.viewMgr.view(otherId)` constructs the view payload for another nation's public profile, THE Admin_System SHALL include `karenBadge` from the target account so that other players can see the badge.
5. WHEN an account has `karenBadge = true`, THEN THE Admin_System SHALL grant that account no game permissions, no access to the Admin_Tab, and no moderation actions, such that the account's effective permission set is identical to an account with `karenBadge = false`.
6. WHEN an L3, L4, or L5 user submits a Karen assignment request, THE Admin_System SHALL return HTTP 403.
7. IF a Karen assignment or removal request contains a missing, empty, or non-numeric `targetId`, THEN THE Admin_System SHALL reject the request with HTTP 400, an error message indicating an invalid target identifier, and SHALL not modify any account.
8. IF a Karen assignment or removal request names a `targetId` that does not correspond to an existing account, THEN THE Admin_System SHALL reject the request with HTTP 404, an error message indicating the target account was not found, and SHALL not modify any account.
9. WHEN an L1 or L2 admin submits a Karen assignment request for an account that already has `karenBadge = true`, or a removal request for an account that already has `karenBadge = false`, THEN THE Admin_System SHALL process the request as successful, leave the account's `karenBadge` state unchanged, and return a success response reflecting the current state.

---

### Requirement 15: Moderation History Retrieval

**User Story:** As an admin, I want to view a user's full moderation history so that I can make informed decisions before applying further actions.

#### Acceptance Criteria

1. WHEN an L1–L4 admin calls `GET /api/admin/moderation/user/:id` with an `:id` matching an existing account, THE Admin_System SHALL return HTTP 200 with a response containing: the complete list of Violation_Records for that account, the computed Active_Points as an integer ≥ 0, and the current derived moderation tier.
2. WHEN the endpoint is called by an authorized admin, THE Admin_System SHALL return all Violation_Records from `world.state.moderationHistory` where `targetId` matches `:id`, sorted by timestamp descending, with each record containing `targetId`, `adminId`, `tier`, `points`, `reason`, `durationMs`, `timestamp`, and `decayAfterMs`.
3. WHEN the target account has no matching Violation_Records in `world.state.moderationHistory`, THE Admin_System SHALL return HTTP 200 with an empty record list, Active_Points of 0, and the default (no-tier) derived tier.
4. WHEN computing the response, THE Admin_System SHALL calculate Active_Points as the sum of `points` from all returned Violation_Records where `record.timestamp + record.decayAfterMs > Date.now()` at request time, and SHALL derive the current tier from the Moderation_Engine tier table using those Active_Points.
5. WHEN an L5 or non-admin user requests moderation history, THE Admin_System SHALL return HTTP 403 and SHALL not include any Violation_Records, Active_Points, or tier information in the response body.
6. IF `:id` does not match an existing account, THEN THE Admin_System SHALL return HTTP 404 with an error message indicating the user was not found, and SHALL not return any records or moderation data.