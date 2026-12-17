# Tutorial `?` button replacing Help + auto-popups — implementation plan

## Goal

Remove the Help system and tab-click tutorial auto-popups. A single `?` button at the
far right of the top bar (order: `{?/Tutorial}{Bug Report}`) opens a paginated tutorial
modal showing **only the current tab's** tutorial content: one page per content entry
(tab overview, then each section in authored order), bottom button `Next` on every page
except the last, `Ok` on the last page (closes and records the read). No tutorial ever
appears merely because a tab/sub-tab was clicked.

## Current state (evidence)

- Auto-popup source: `ui/live/tutorial.js:145-159` — document click on any `[data-tab]`
  calls `showTabPopups(tab)` after 60ms, plus a load-time popup for the active tab.
  `showPopup` (`:42-73`) stacks one overlay per entry and marks `state.seen[id]=true`
  **and fires `tutorialRead` on display**, not on Ok.
- Content model: `systems/Tutorial/tutorial-content.js` — per tab, one entry without
  `section` (tab overview) + entries with `section` (sub-tab/stack sections).
  `entriesByTab()` in `tutorial.js:8-17`, recomputed on every call.
- Read tracking: client `localStorage empireTutorial` + server `tutorialState.seen`
  via action `tutorialRead {entryId}` (`server/world-actions.js:799-805`, accepts any
  string id). Synced back in state views (`server/world-view.js:285-295` →
  `EmpiresTutorial.setTutorialState`, `game.js:277-279`).
- Reading-task completion (client `tutorial.js:88-94`, server `world-actions.js:816-818`):
  requires **section ids only** — so `task_read_news` is unclaimable (News has a tab
  entry, zero sections; server requires `secs.length > 0`, client falls back to
  `state.seen[task.id]`, never set).
- Help remnants: `ui/live/help.js` (`EmpiresHelp`) is **not loaded** by `index.html`
  and has no other references. Live broken remnants: `heading()` emits
  `data-help-topic` buttons (`ui/live/game/ui-helpers.js:107`), hardcoded buttons in
  `ui/components/tabs/world-tab.js:340`, `wars-tab.js:320`, `news-tab.js:182`;
  `ui/live/game/handlers/navigation.js:16-31` routes them to `[data-tab="help"]`,
  which does not exist (throws, caught by dispatcher in `game.js`). `helpQuery`
  state (`game.js:58,92`) feeds only that handler. Dead CSS: `.help-tips`/`.help-topic`
  (`ui/live/game.css:1539-1551`). **Do not touch** the unrelated `.help` class
  (inline helper text used across dozens of files).
- Top bar: bug button is the last `.ub-slots` child (`index.html:371`,
  `data-action="openBugReport"` → `handlers/modals.js:20-23` → `openModal("bugReport")`
  → `game.js:764-767` renders `window.BugReportModal` into `#nation-dialog`).
  `.ub-slots` is a plain flex row (`game.css:2084-2091`) — nothing is pushed right yet.
- Content gaps/orphans: Market has **no entries**; Settings is its own tab
  (`settingsSubTab` in `game.js:28,878`) but its only content is
  `section_ruler_settings` filed under `tab:"ruler"` (Ruler no longer has a Settings
  sub-tab, `ruler-tab.js:122-128`); Population entries + `task_read_population` exist
  but there is no Population tab/panel/button anywhere (unreachable); Admin has a tab
  entry only. `unlock` fields (broadcasting/sports/promotion) are ignored today.
- Project layout (must be respected, nothing crammed into `game.js`):
  `ui/live/game/ui-state.js` registers `G.<ns>` namespaces with fallback stubs;
  extracted modules live in `ui/live/game/*.js` and assign onto their namespace;
  actions live in `ui/live/game/handlers/*.js` via `G.on("click"|"dialog", …)`;
  `game.js` keeps only core glue (`renderModal` branch per mode is the established
  Bug Report precedent, `game.js:764-767`).
- Baseline tests: `npm test` = 451 tests, **404 pass / 47 fail pre-existing**.
  Validation is "no new failures vs this baseline", not all-green.
  `systems/Tutorial/tutorial-content.js` is shared: loaded in browser
  (`index.html:136`) and `require`d by the server (`world-actions.js:3-4`).

## Decisions locked

1. **Scope**: sequence for the open tab = `[tab entry] + [all section entries for that
   tab, authored order]`. Active sub-tab is ignored (section keys frequently don't
   match real sub-tabs: Nation/Wars/Fortune/Map sections are stacked content).
   Sequence/tab is **snapshotted at open**; only that tab's content can ever show.
2. **Read marking**: `Next` marks the page being left as seen; `Ok` on the last page
   marks it and closes. Marking = localStorage `seen[id]=true` + one
   `tutorialRead {entryId}` command, idempotent per entry (never fired twice).
   X / Esc / backdrop dismiss closes without marking the current page; pages already
   passed via `Next` stay read. `Back` never un-marks. `seen` never blocks display:
   re-opening always works and restarts at page 1.
3. **Controls**: footer `Back` (disabled on page 1) left, `Next`/`Ok` right,
   `Page X of Y` indicator, existing X close. Single-page sequences show `Ok` directly.
   Modal is modal (native `<dialog>`), so "toggle" = open via `?`, close via
   X/Esc/Ok; the `?` button is unreachable while open.
4. **Container**: reuse `<dialog id="nation-dialog">` with new `modalMode="tutorial"`,
   mirroring Bug Report. Pagination session owned by a **new module**, not `game.js`.
5. **Help removal** (cleanest-structure option): delete `ui/live/help.js`, remove all
   in-page "Help with this page" buttons (top-bar `?` is the sole entry point), delete
   the helpTopic handler, `helpQuery`, and dead help CSS. Keep `.help` everywhere.
6. **Missing/orphan content**: tabs with an empty sequence (Market) show a one-page
   "No tutorial for this tab yet" modal with `Ok`, firing **no** `tutorialRead`.
   Remap `section_ruler_settings` (`tab:"ruler"` → `tab:"settings"`, keep the same
   entry `id` so existing `seen` keys survive). Delete unreachable Population entries
   and `task_read_population`. Do **not** author new Market/Settings-sub-tab content
   in this change (follow-up). `unlock` gating stays ignored (tab visibility gates).
7. **Reading-task rule** (client and server identically): required ids =
   `[tabEntry.id if present, ...section ids]`; complete iff required non-empty and
   every id is `seen`. Fixes News; Settings (section-only after remap) completable.

## Implementation steps (by file, in order)

### 1. `index.html`
- In `#user-bar`, wrap the tutorial + bug buttons in
  `<span class="ub-actions">…</span>` as the last `.ub-slots` child, tutorial first:
  `<button class="ub-slot ub-tutorial-btn" id="ub-tutorial-btn" data-action="openTutorial" aria-label="Tutorial for this tab" title="Tutorial for this tab">?</button>`
  followed by the existing `#ub-bug-btn` (`index.html:371`, unchanged attributes).
  Keep the preceding `.ub-div`.
- Add `<script defer src="ui/live/game/tutorial-modal.js"></script>` in the
  "Game bundle — modules" group (after `topbar.js`/`sidebar-tabs.js`, before handlers;
  registration order = dispatch order must not be disturbed).

### 2. `ui/live/game/ui-state.js`
- Register stub namespace following existing pattern: `var TM = (G.tutorialModal =
  G.tutorialModal || {});` with no-op stubs (`openForTab`, `renderPageHtml` → "",
  `next/back/finish/dismiss/resetSession`, `isOpen` → false) so the game still boots
  if the module fails to load.

### 3. NEW `ui/live/game/tutorial-modal.js` (`G.tutorialModal`, IIFE like `topbar.js`)
Owns the dialog session only; data/seen/task logic stays in `ui/live/tutorial.js`.
- Session state: `{tab, sequence, index} | null`. `sequence` entries are the raw
  content objects (`{id, tab, section?, popup:{title,bullets,tryThis}}`) from
  `EmpiresTutorial.buildSequence(tab)`; empty array = empty-state page.
- `openForTab(tab)`: snapshot `tab` + sequence, `index=0`. Rendering is driven by
  `game.js` `renderModal` (step 6) — this module exposes `renderPageHtml()`.
- `renderPageHtml()`: eyebrow `Tutorial · <Tab name>`, `Page X of Y` (or
  `No tutorial yet` for empty), `<h2>` popup title, bullets list, `Try this:` line
  (reuse existing `.tutorial-title/.tutorial-bullets/.tutorial-try` classes,
  HTML-escaped via `G.helpers.esc`), footer: `Back` button
  (`data-action="tutorialBack"`, `disabled` at index 0), primary
  `data-action="tutorialNext"` labelled `Next`, or `data-action="tutorialOk"`
  labelled `Ok` on the last page; X button `data-action="tutorialClose"`.
  Empty sequence: "No tutorial for this tab yet." + `Ok` (`tutorialOk`) only.
  All buttons `type="button"` (never submit; dialog `close` listener keys on
  `returnValue === ""`).
- `next()`: `EmpiresTutorial.markSeen(sequence[index].id)` (real entries only),
  `index++`, re-render via `G.fn.renderModal()`… but see step 6 guard: when the
  dialog is already open `renderModal` early-returns for tutorial mode, so
  `next/back` must update `dialog.innerHTML = renderPageHtml()` directly and then
  focus the footer primary button. Encapsulate that in a module-local
  `paintPage()` (sets innerHTML + focus). `openForTab` path uses `paintPage()` too
  if dialog already open, else relies on `openModal`→`renderModal`.
- `back()`: `index--` if >0, `paintPage()` (no un-marking, no commands).
- `finish()` (Ok): `markSeen(current)` if real entry, then `G.fn.closeModal()`.
- `dismiss()` (X): no marking, then `G.fn.closeModal()`.
- `resetSession()`: clears session; called by `closeModal` glue (step 6) and by a
  module-owned `close` listener on `#nation-dialog` (covers Esc/backdrop, where
  `closeModal` is never invoked) — guard so it only resets when a tutorial session
  is active, and never interferes with other modal modes.
- `isOpen()` helper for handlers/tests.

### 4. `ui/live/tutorial.js` (rewrite of popup layer only; keep task API)
- Cache `entriesByTab()` result (compute once).
- Add primitives: `buildSequence(tab)` → `[tabEntry?, ...sections]` in authored
  order (all-sections rule, decision 1); `markSeen(entryId)` — sets
  `state.seen`, `saveState`, fires `root.command("tutorialRead",{entryId})` exactly
  once (guard on already-seen), no-op for falsy/empty-state; `hasSeen(entryId)`.
- Delete `showPopup`, `showTabPopups`, and the whole `init()` auto-popup block
  (tab-click listener + load-time active-tab popup). Remove `showTabPopups` from the
  public API (grep confirms no other callers; `ruler-tab.js` uses only
  `allTasksComplete/allTasksFinished/taskCurrentProgress/taskIsClaimed`).
- Update `taskCurrentProgress` readTab rule to decision 7 (tab entry + all sections;
  drop the `seen[task.id]` fallback).
- Keep unchanged: `trigger`, `setTasksData`, `setTutorialState`, `tasks`,
  `taskIsComplete/Claimed`, `allTasksComplete/Finished`, `state`, load/save.

### 5. `ui/live/game/handlers/modals.js` (existing modal-actions home)
- Body-click handler (beside `openBugReport`, `:20-23`):
  `data-action="openTutorial"` → `G.tutorialModal.openForTab(S.currentTab)`;
  `G.fn.openModal("tutorial")`; return true.
- Dialog-click handler (`G.on("dialog",…)`, beside `closeModal` handling):
  `tutorialNext` → `G.tutorialModal.next()`, `tutorialBack` → `.back()`,
  `tutorialOk` → `.finish()`, `tutorialClose` → `.dismiss()`; return true.
  (Existing `target.value==="close"|"cancel"` → `closeModal()` path stays; the
  module's dialog-close listener resets the session.)
- No new handlers file — `modals.js` is the established home for modal actions.

### 6. `ui/live/game.js` (minimal glue only — same pattern as Bug Report, no logic)
- `renderModal()`: add branch
  `else if (modalMode === "tutorial") dialog.innerHTML = G.tutorialModal.renderPageHtml();`
  (fallback `'<div class="empty">Tutorial loading.</div>'` if module absent, like
  other branches). Extend the existing open-dialog early return
  (`dialog.open && modalMode === "editNation"`, `:709`) to also cover `"tutorial"`
  so SSE-driven `render()` calls never clobber the page or steal focus mid-read;
  page changes repaint from `tutorial-modal.js` itself.
- Next to `window.openBugReport` (`:681`): add
  `window.openTutorial = function(){ G.tutorialModal.openForTab(window.currentTab || S.currentTab); openModal("tutorial"); };`
  (programmatic parity with `openBugReport`; top-bar button goes through step 5).
- `closeModal()`: call `G.tutorialModal.resetSession()` (no-op when no session)
  before clearing `modalMode`.
- Delete `helpQuery` declaration (`:58`) and its entry in the `S` delegation list
  (`:92`). Nothing else in `game.js` changes.

### 7. `ui/live/game/topbar.js`
- In `updateUserBar()`, set `#ub-tutorial-btn` `aria-label`/`title` to
  `Tutorial: <Human tab name>` using existing `human()` helper (already imported,
  `:6`). Optional but cheap; keeps the button self-describing per tab.

### 8. CSS
- `ui/live/game.css`: `.ub-actions{display:flex;align-items:center;gap:5px;margin-left:auto}`
  (pushes `{?}{Bug}` to the far right at all widths; verify existing
  ≤900px/≤600px media queries still fit — slots already shrink/hide labels there).
  `.ub-tutorial-btn` reuses `.ub-slot` pill sizing (height 30px); ensure the global
  `button{min-height:38px}` (`game.css:1071`) doesn't make it taller than the bug
  button — align both (bug button has no dedicated rule today; add shared sizing
  for `.ub-actions button` if needed). Delete `.help-tips`/`.help-topic` (`:1539-1551`).
- `ui/styles/components.css`: repurpose `.tutorial-popup*` rules (`:937-1064`) for
  dialog content — keep `.tutorial-title/.tutorial-bullets/.tutorial-try`; delete
  overlay-only `.tutorial-popup-overlay` and now-unused `.tutorial-popup`,
  `.tutorial-close` positioning, `.tutorial-reward`, `.tutorial-footer` if superseded;
  add `.tutorial-page-counter`, footer row (Back left / Next·Ok right, reuse
  `.dialog-actions` flex-end + a `margin-right:auto` Back). **Keep**
  `.tutorial-claim`/`.tutorial-toast` (used by `ruler-tab.js` task buttons).

### 9. Help-removal sweep
- Delete file `ui/live/help.js`.
- `ui/live/game/ui-helpers.js:107`: `heading()` — drop the `data-help-topic`
  button / `S.currentTab !== "help"` branch entirely (header text only; signature
  unchanged, all tab callers unaffected).
- Remove hardcoded help buttons: `world-tab.js:340`, `wars-tab.js:320`,
  `news-tab.js:182` (masthead button).
- Delete helpTopic handler block `handlers/navigation.js:16-31`.
- Final grep gate (step "Validation"): `data-help-topic`, `EmpiresHelp`,
  `helpQuery`, `panel-help`, `help.js` → zero hits in `ui/`, `server/`, `systems/`,
  `core/`, `tests/` (excluding `.kilo/plans` and the `.help` CSS class).

### 10. Content + server task rule
- `systems/Tutorial/tutorial-content.js`: change `section_ruler_settings`
  `tab:"ruler"` → `tab:"settings"` (same `id`); delete Population block
  (`tab_population` + 6 sections, `:73-80`).
- `systems/Tutorial/tutorial-tasks.js`: delete `task_read_population` (`:45`).
  Note: `tutorialAllTasksClaimed` (`world-actions.js:68-71`) checks every remaining
  task — a player who already claimed everything is unaffected (completion is only
  re-evaluated on a new claim; flag check prevents double-grant). Optionally update
  the task count in `README.md:243`.
- `server/world-actions.js:816-818`: replace sections-only check with decision 7 —
  `ids = tutorialContent.filter(e=>e.tab===task.tab).map(e=>e.id)`;
  `complete = ids.length>0 && ids.every(id=>!!ts.seen[id])`. Keep client (step 4)
  and server rules byte-identical in intent. `tutorialRead` action unchanged.

## Behavior spec (acceptance checklist)

- Clicking any sidebar tab or sub-tab (ruler/settings/promotion/market/alliance/
  admin sub-tabs, `data-view` switches) shows **no** tutorial popup, ever.
- `?` opens `#nation-dialog` via `openModal("tutorial")` at page 1 of the
  snapshotted current tab only. Switching tabs afterwards is impossible while the
  modal is open (dialog backdrop); reopening after a tab switch shows the new tab.
- Footer: `Back`(disabled p1) · `Page X of Y` · `Next` … last page `Ok`.
  `Next`→mark current→advance; `Ok`→mark current→close; `Back`→previous, no commands;
  X/Esc/backdrop→close, current page unmarked, Next-passed pages remain seen.
- Re-open after completion replays from page 1; no duplicate `tutorialRead` fired.
- Single-entry tabs (News, Admin, Settings-after-remap): `Ok` directly.
  Empty-sequence tabs (Market): "No tutorial for this tab yet." + `Ok`, no commands.
- Bug button unchanged: far-right, opens Bug Report (`openBugReport` path intact);
  tutorial dialog open does not break other `modalMode`s (skills/fortune/etc.).
- SSE `receive()`→`render()` while tutorial open: page index, content, scroll and
  focus are preserved (early-return guard); focus returns sensibly on page change
  (footer primary button) and on close the session is reset.

## Risks / edge cases

- `renderModal` early-return extension must not break `editNation`'s existing guard.
- Dialog `close` listener in `game.js:1052` nulls `modalMode` on Esc — module's own
  close listener must only reset tutorial session state, never touch `modalMode`.
- `window.command` (`tutorial.js` `markSeen` → `root.command`) goes through the
  confirm/pending pipeline in `game.js:405+`; fire-and-forget with `.catch()` as
  today, and rely on localStorage + later server sync (`setTutorialState` merge
  `{...local, ...server}`) if offline.
- Removing `task_read_population` changes the completion set (see step 10 note).
- Mobile top bar (≤600px) is crowded: `.ub-actions` must stay visible; test widths.
- `topbar-preview.html` is a static preview — update only if trivial, else ignore.

## Validation

1. `npm test` — compare against baseline 451 tests / 404 pass / 47 fail: **no new
   failures**, and specifically no failures in persistence/tutorial-adjacent tests
   (`tests/persistence-*.test.js`). Also run `npm run check`.
2. Grep gates: `data-help-topic|EmpiresHelp|helpQuery|showTabPopups|showPopup|
   tutorial-popup-overlay` → 0 hits in source (plans/docs excluded);
   `data-tab="help"` → 0.
3. Manual matrix (logged-in session):
   - Every sidebar tab + every sub-tab click: no popup appears.
   - Nation `?`: 10 pages (1 tab + 9 sections), `Next`×9 → last page `Ok`; refresh →
     all Nation ids `seen` server-side; Ruler › Tutorial Tasks shows Read Nation
     claimable; claim succeeds (200) only after tab+all sections seen.
   - Mid-sequence X/Esc: pages passed via `Next` remain seen after refresh; current
     page does not. `Back` from page 3 → page 2 shows, nothing un-marked, no extra
     `tutorialRead` (check network/console).
   - News `?`: single `Ok` page; `task_read_news` becomes claimable (regression fix).
   - Settings `?`: single section page (remapped entry); Market `?`: empty-state
     page, zero `tutorialRead`/action calls in flight.
   - Tab switch then `?`: only new tab's pages (e.g. Buildings after Nation shows
     Buildings 4 pages, no Nation content).
   - Bug button still opens/submits Bug Report; another modal (e.g. Skills) still
     opens/closes normally after a tutorial session.
   - Headings on Nation/World/Wars/News render with no help button and no console
     errors.
4. Narrow-viewport check of the far-right `{?}{Bug}` group (≤900px, ≤600px).

## Out of scope

- Authoring new tutorial content (Market, Settings sub-tabs, Admin sections).
- Reviving any `EmpiresHelp` topic text (content already migrated into
  `tutorial-content.js`; discrepancies are not reconciled here).
- Server-side validation of `tutorialRead` entryIds against known content (ids are
  only ever sent by `markSeen` for real sequence entries).
- The 47 pre-existing test failures.

## Implementation notes (verified against current code before handoff)

- Baseline re-confirmed 2026-12-16: `npm test` = 451 tests / **404 pass / 47 fail**,
  matching this plan. Compare post-change failures by test name, not just counts.
- `renderModal` guard refinement (step 6): an unconditional
  `dialog.open && modalMode === "tutorial"` early return would strand tutorial
  content if `openModal("tutorial")` is called while another modal is already open
  (e.g. programmatic `window.openTutorial` over Skills). Guard instead on
  `dialog.open && modalMode === "tutorial" && G.tutorialModal.isOpen() &&
  G.tutorialModal.hasPainted()`, where `openForTab` clears the painted flag and
  `renderPageHtml`/`paintPage` set it. SSE re-renders then skip; mode switches
  still render.
- Stub detection (steps 2/6): `ui-state.js` stub sets `G.tutorialModal._stub = true`
  and `renderPageHtml` returns `""`; the real module sets `_stub = false`. The
  `game.js` tutorial branch renders only when `!_stub`, else fallback HTML
  containing a working `data-action="closeModal"` button (never a `tutorial*`
  action, so a failed module load can't trap the user; Esc also works).
- Focus (step 3): expose `focusPrimary()` in stub + real module; call it after
  `openModal("tutorial")` in the `modals.js` body handler and in
  `window.openTutorial`, and at the end of `paintPage()`. It focuses
  `[data-action="tutorialOk"], [data-action="tutorialNext"]`, falling back to
  enabled Back, then the X close button.
- Backdrop dismiss (step 3): native `<dialog>` does not close on backdrop click,
  so `tutorial-modal.js` registers its own `click` listener on `#nation-dialog`:
  `if (session && event.target === dlgEl) dismiss()`. Registered at module load
  (dialog exists in DOM; scripts are deferred). Safe vs the `game.js` dialog
  click listener (non-button target returns early there).
- Dialog handlers (step 5): put the `tutorialNext/Back/Ok/Close` checks before
  the existing `value === "close"|"cancel"` check in the `dialog` handler.
  Tutorial buttons are `type="button"` with no `value`, so they never collide —
  ordering first is belt-and-braces. All four must `return true`, otherwise
  `game.js` falls through to `command(target.dataset.action, …)`.
- `.tutorial-claim` CSS (step 8): the only live user is `ruler-tab.js:739`
  (`.tutorial-tasks` section, **not** inside `.tutorial-popup`), and
  `ruler-tab.css` defines no tutorial styles — so the current
  `.tutorial-popup .tutorial-claim` rules never apply anywhere. De-scope to plain
  `.tutorial-claim` / `:hover:not(:disabled)` / `:disabled` (same declarations)
  so the kept styles actually work; disabled covers both claimed and
  in-progress (`btnDisabled` sets the attribute in both cases).
- Top-bar sizing (step 8): global `button { min-height: 38px }`
  (`game.css:1071`) beats `.ub-slot { height: 30px }`, so today the bug button
  renders 38px tall. Add `.ub-actions button { min-height: 30px; }` (specificity
  wins) to align `?` and bug at 30px, and `flex-shrink: 0` on `.ub-actions` so
  the group stays visible at ≤900px/≤600px (those media queries only hide
  `.ub-label`/`.ub-chevron`).
- `topbar.js` label (step 7): `human()` there is the `ui-helpers.js` version
  (loaded before `topbar.js`), so `human("nation") === "Nation"`. Set
  aria-label/title in `updateUserBar()` near the end; `S.currentTab` is kept in
  sync by `sidebar-tabs.js:193-194`.
- `README.md:243` task count: currently says "26 tasks", already stale (41 tasks
  today: 28 action + 13 reading). After deleting `task_read_population` the
  correct count is 40 — update the number while doing step 10 (verify with
  `node -e` requiring `systems/Tutorial/tutorial-tasks.js`).
- `markSeen` (step 4): wrap the command call defensively —
  `var p = root.command(...); if (p && typeof p.catch === "function") p.catch(...)`
  — fire-and-forget, idempotent via the `state.seen` guard. Entry-id check
  order: guard falsy/empty-string ids before the seen check.
- `tutorial-modal.js` must not destructure `G.fn.*` at load time (bound later by
  `game.js`); resolve `G.fn.closeModal()` at call time, with a direct
  `dialog.close()` fallback. Same for `window.EmpiresTutorial` (resolve at call
  time; missing ⇒ empty sequence). `G.helpers.esc/human` are safe to capture at
  load (ui-helpers loads first) but call-time lookup via `G.helpers` is equally
  fine.
- `renderPageHtml()` with no active session (openModal without openForTab)
  renders the empty-state page for `S.currentTab`; `next/back/finish` no-op
  safely on a null session.
