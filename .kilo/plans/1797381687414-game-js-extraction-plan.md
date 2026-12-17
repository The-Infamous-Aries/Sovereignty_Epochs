# Plan: Clean up and split `ui/live/game.js` (6,349 lines / 293 KB)

## Goal

1. Delete everything in `ui/live/game.js` that the game does not use today.
2. Split what remains into smaller files by job, loaded before `game.js` and called by it,
   so a broken piece is easy to find, track, and remove as a unit.
3. Shrink `game.js` itself (target: roughly 950–1,150 lines after deletions + extraction;
   re-measure after Phase 1 and adjust before Phase 2).

The tabs, style, and modal files the game uses today
(`ui/components/tabs/`, `ui/components/modals/`) are **not edited, moved, renamed, or
added to**. Same files, same loading order in `index.html`, same screens and popups shown.
Behavior for everything the player can reach today stays exactly the same. Only screens
and code that cannot be reached today are removed — nothing is kept "just in case it used
to work."

## Locked decisions

1. **Phased registry + shared state** (not ES modules, no bundler):
   - New `ui/live/game/ui-state.js` (loaded first) creates `window.GameUI` holding shared
     state `S` = every closure variable in `game.js:6-63` plus `preferences` (`64-74`)
     and `tabs` (`190-204`, minus the deleted `population` entry, see Phase 1).
   - Phase 0 mechanically renames bare closure variables in `game.js` to `S.*`
     (grep-audited). Server `state`/`catalog` become `S.state`/`S.catalog`.
   - `game.js` keeps the single body click/input/change/submit/keydown listeners and the
     `nationDialog` listeners, but as thin loops over handler lists registered by the new
     files, in today's exact branch order, generic `data-action` fallback last.
   - Handler signature: `async (event, target, G) => true|false`, `G = window.GameUI`.
     `true` stops only that listener's list (body and dialog lists stay independent, so
     today's double-fire on dialog clicks is preserved).
2. **Existing component folders are frozen.** No edits, appends, deletions, or new files
   in `ui/components/tabs/` or `ui/components/modals/`; no changes to their `<link>` /
   `<script>` tags or order in `index.html` (CSS `127-140`, scripts `171-205`); no changes
   to their exported globals (`window.renderNationTab`, `window.TeamTab`, `window.WarModals`,
   etc.). Extracted modal contents that used to live in `game.js` (skills, edit-nation) go
   to a new file under `ui/live/game/`, not into the modals folder.
3. **Delete, don't move, the unused screens** (Phase 1 list below). The old plan's
   "extract legacy pages to tabs/" step is cancelled.
4. **Move-only for everything kept.** No behavior fixes during extraction. Latent bugs
   B1, B2, B4–B7 (§9) are preserved; only the explicitly listed dead code is removed.
5. **Placement:** all new files under `ui/live/game/`, loaded with `<script defer>` before
   `ui/live/game.js` (`index.html:209`). `FlagDisplay.js` / `MessagingBubble.js` stay after
   `game.js`. No `server.js` change needed (static whitelist already allows `ui/live/**`,
   `server.js:1778-1794`).
6. **Incremental phases**, each ending with the §7 gate. Do not start a phase while the
   previous one is failing.

## Why those screens are unused (evidence)

`render()` (`game.js:1465,1476-1482`) resets `currentTab` to `"nation"` when it is not in
`visibleTabs`, and only renders `pages[currentTab]` when a `#panel-<key>` element exists.
Sidebar buttons and panels exist only for: ruler, settings, nation, alliance, news, map,
world, units, wars, team, promotion, fortune, buildings, admin, market — 15 tabs
(`index.html:311-325,341-355`). `visibleTabs` (`game.js:1447-1463`) has no `map` entry.

## Phase 1 deletion list (game.js only)

Delete these `pages{}` entries and their functions. Each function is referenced only from
`pages{}` (verified by grep across `ui/`), and `pages{}` is only read by `render()`:

| Entry | Function(s) to delete | Why it is unreachable today |
|---|---|---|
| `build` (`:3273`) | `buildPage` (`:2504-2516`) | No button, no panel, not in `visibleTabs` |
| `military` (`:3274`) | `militaryPage` (`:2529-2650`), `battleIcon` (`:2517-2528`), `treatyCalls` (`:2704-2707`), `warCounterPanel`/`warControls` (`:2708-2739`) | Same |
| `research` (`:3275`) | `researchPage` (`:2740-2751`), `researchSummary` (`:2692-2703`) | Same |
| `diplomacy` (`:3276`) | `diplomacyPage` (`:2834-2839`) | Same |
| `messages` (`:3277`) | `messagesPage` (`:3098-3110`) | Same |
| `leaderboard` (`:3279`) | `leaderboardPage` (`:3196-3231`) | Same |
| `help` (`:3280`) | `helpPage` (`:3232-3244`), `filterHelp` (`:3245-3257`) + its calls (`render:1526`, input `:5501`) | Same; `filterHelp` only ever found `#help-search`, which only `helpPage` emitted. `ui/live/help.js` (`EmpiresHelp`) is not loaded by `index.html` at all. |
| `population` (`:3272`) | `tabs[]` entry (`:201`), `visibleTabs` entry (`:1458`), the `openPopDetailedModal` handler branch (`:4790-4794`) | No button, no `#panel-population`, `window.renderPopulationTab` is defined nowhere, and no file emits `openPopDetailedModal`. Today `#population` in the URL just blanks the panels; after deletion it falls back to Nation like any unknown hash. |
| `map` (`:3278`) | `mapPage` (`:3111-3195`) | `visibleTabs` has no `map`, so `render()` resets to Nation before `pages.map` is ever looked up; the `mapToggleType` branches (`:1491-1497`) are unreachable for the same reason. `window.MapRenderer` is also undefined (`map-render.js` is not loaded). The Map button, `#panel-map`, and all external map code stay untouched. Do **not** add `map` to `visibleTabs`. |
| `wars` fallback (`:3265`) | `warsPage` (`:1989-2015`) | `wars-tab.js` loads before `game.js` and always sets `window.renderWarsTab`, so the fallback is never selected. Replace with the loading-empty string used by other tabs. |
| `alliance` fallback (`:3262`) | `alliancePage` (`:2840-2867`) | Same — `alliance-tab.js` always sets `window.renderAllianceTab` first. Replace with the loading-empty string. |

Also delete (already dead, not in `pages{}`):
- `renderGoals` (`:2022-2050`; the live goals screen is ruler-tab's own `renderGoals`),
  `teamPage` (`:2752-2802`), `tradePage`/`worldBankPanel` (`:2803-2833`, calls undefined
  `listedTradesPanel`).
- The `data-tab-switch` handler branch (`:4100-4104`) — nothing in the repo emits it.
- The dead `build`/`research`/`map` special cases inside `enhancePage`
  (`:3447-3501,3567`) — only if the implementer confirms from `render()` call order
  (`:1465` reset runs before `enhancePage()` at `:1525`) that these can never trigger.

**Keep, even though they sat next to dead pages:**
- `updateUnitButtons` (`:2651-2691`) — called on every render (`:1524`) and from the input
  listener (`:5502`); used by the live Units/Wars tabs (see comment in `units-tab.js:198`).
- `motionFields`, `filterCatalog` — used by `enhancePage` for live tabs.
- All button handlers for live tabs/modals (wars, alliance, buildings, market, fortune…).
  Some buttons exist in both a dead page and a live tab/modal; those handlers stay.
  Phase 2 does a per-action emitter check (below) before moving or deleting each branch.

**Known leftovers inside the frozen folders (out of scope, do not touch):**
two unused popups in `nation-modals.js` (`statsModalContent:698`,
`populationDetailedModalContent:788`), `nationToggleContent`/`allianceToggleContent` in
`map-modals.js:91,193` (only caller was the deleted `mapPage`), `renderCitizenPreview` in
`nation-tab.js:328`, the `WarsTab` setter object in `wars-tab.js:530`, and the
`.population-tabs` rule in `nation-tab.css:976`. Every file in the tabs/modals folders is
otherwise loaded and used.

## What stays (live wiring, frozen)

- `pages{}` entries for the 14 delegating tabs keep today's exact expressions, including
  direct capture for nation/alliance/wars (`:3259,3262,3265` minus the deleted fallbacks):
  `nation, buildings, units, alliance, news, world, wars, team, promotion, ruler,
  settings, fortune, market, admin`, plus the wrappers `newsPage` (`:3095`),
  `worldTabPage` (`:2868`), `renderFortuneTab` (`:2872`).
- The modal dispatcher `openModal/closeModal/renderModal` (`:2317-2430`) stays in core;
  skill/edit-nation branches delegate to the new extracted file (fallback
  `Modal loading.`), all other branches keep calling the existing modals exactly as today.
- `window.UIHelpers` (9 keys, `:470`), `window.renderEliteName`, `window.command`,
  `window.currentTab` sync, `window.receiveGameState` — all preserved.

## Execution phases (each ends with the §7 gate)

### Phase 0 — Shared state + handler registry skeleton, zero moves
1. Snapshot the data-action inventory from **live emitters only**: every
   `data-action="…"` / `dataset.action ===` string emitted by `index.html`,
   `ui/components/tabs/*.js`, `ui/components/modals/*.js`, and the remaining `game.js`
   emits. This is the baseline for later diffs; dead-page-only actions are listed
   separately (they are expected to disappear in Phase 1/2, with the list as proof).
2. Create `ui/live/game/ui-state.js`; add its tag first in the game script block.
3. In `game.js`: replace the closure-var block (`6-63`) with `var S = window.GameUI.S;`
   (keep aliases `app`, `Assets`, `UI`); mechanically rename bare uses to `S.*`;
   attach `G.fn.*` core functions at IIFE start; replace body/dialog/input/change/submit/
   keydown listener bodies with registry loops + today's generic fallbacks
   (click generic after `clickHandlers`, dialog generic after `dialogHandlers`,
   submit generic last). Grep-audit that no bare closure names remain.

### Phase 1 — Delete the unused (list above)
Delete per the Phase 1 list, in `game.js` only. Re-measure file size; adjust the Phase 2
target if needed. Gate must include: all 15 sidebar tabs open and render, Map button
still shows the external map, `#population`/unknown hashes fall back to Nation.

### Phase 2 — Pure renders & shell pieces (no handler moves)
In order, each cut from `game.js` into `ui/live/game/` as one removable file
(IIFE assigning one `window.GameUI` namespace — new files must not copy the existing
implicit-global pattern, and must use `S.*`/`G.fn.*`, never bare closure names):
`ui-helpers.js` (helpers `205-499`, `renderEliteName`, icons, team-icon rotation) →
`theme-settings.js` (`91-121`, `applyPlayerSettings`, `SETTINGS_NAME_FONTS`) →
`notices-confirm.js` (`500-632`) → `topbar.js` (`1550-1827`) → `sidebar-tabs.js`
(`126-188,1837-1961`, Ctrl+[ branch) → `clock-title.js` (`2056-2134`, goal countdown) →
`music-control.js` (`287-339`, resume listeners) → `charts.js` (pie charts `2876-3093`,
duplication preserved per B6) → `skills-editnation-modals.js` (`SKILL_COST_TABLE`,
`skillModalContent`, `editNationModalContent` `2135-2316`).
Leave a `G.*` call at each old site; add the tag before `game.js`.

### Phase 3 — Handler groups, with emitter audit
Files in today's branch order under `ui/live/game/handlers-*.js`:
`navigation, map, modals, fortune, news, nation, promotion, flags, wars,
settings-market, admin, misc` (branch ranges as inventoried from the old mega-handler
`:4027-5484`, dialog handler `:5774-6146`, input/change/submit `:5496-5766`).
For **each branch**: grep all live emitters (frozen tabs/modals, `index.html`, remaining
`game.js` emits, other `ui/live` files).
- Has a live emitter → move the branch verbatim into the matching handler file.
- No live emitter (only a deleted page emitted it) → delete the branch and record it in
  the phase's removal list. This is the completion of the Phase 1 sweep for handlers.
Dialog and body lists stay separate (B4 double-fire preserved). `buyKey`/`buyChest`
stay unreachable behind the generic fallback via `postClickHandlers` (B2) if they still
have live emitters.

### Phase 4 — Remaining shell extractions
`page-enhance.js` (`motionFields`, `enhancePage`, `filterCatalog`,
`updateCharacterCounts`), `form-validation.js` (`previewForm`, `updateDynamicForms`,
`updateDeadlineButtons`, `formData`), `dev-trade.js`, `admin-actions.js`,
`citizens-sync.js`. Final grep sweep: no references anywhere in `ui/`, `core/`,
`systems/`, `tests/` to deleted symbols (`buildPage`, `militaryPage`, `researchPage`,
`diplomacyPage`, `messagesPage`, `mapPage`, `leaderboardPage`, `helpPage`, `warsPage`,
`alliancePage`, `renderGoals` (game.js), `teamPage`, `tradePage`, `filterHelp`).

## §7 Verification gate (after every phase)

1. `npm run check` and `npm test` — both green.
2. Live-emitter action inventory diff vs Phase 0 baseline: empty (Phase 1/3 removals
   must match the recorded dead-only list exactly — nothing else may disappear).
3. `S`-rename audit grep clean in `game.js` and all new files.
4. Boot test: load game, log in, confirm no console errors and every sidebar tab renders;
   repeat with each **new** file's tag removed → game still boots, only that surface shows
   its loading fallback. (Existing tabs/modals tags are never touched.)
5. Manual smoke per phase:
   - P1: top-bar updates, theme/text-size persist, sidebar expand + Ctrl+[, tab
     drag-reorder persists, clock ticks, skill + edit-nation modals open/save, confirm
     dialogs, music status; `#population` and unknown hashes land on Nation.
   - P2: all 15 tabs render (including Map's external canvas and the two
     sometimes-hidden tabs when their conditions are met); every button in the frozen
     tabs/modals still works through the moved handlers.
   - P3 by area: navigation (tabs/subtabs/accordion charts/help links that have live
     buttons), map (tile click, toggles, declare-war/treaty popups), modals (every
     opener + save), fortune (each casino game), news (create/edit/react/comment),
     nation (all save popups, unit buttons, citizen dialog, edicts/disease), flags
     (designer open/save/upload/remove), wars (attack/counter/join), settings-market
     (theme pick, checkout, uploads, inventory drag), admin actions, logout.

## §9 Latent bugs (preserve; fix only as separate follow-ups)

- **B1** `game.js:4077` map-tile branch uses undefined `n.id` — throws on tile click.
  Ported verbatim if the branch survives the emitter audit.
- **B2** Generic dispatch (`:5443`) runs before `buyKey/buyChest` (`:5449-5455`), making
  them unreachable. Preserved via `postClickHandlers`.
- **B4** Duplicate branches in body + dialog listeners both fire on bubble. Two
  independent registered lists; dialog runs first, exactly as today.
- **B5** `render()` calls `restore(saved)` twice (`:1520,1522`). Preserved.
- **B6** Scratch-off/war-units pie charts duplicate `renderVotePieChart`. `charts.js`
  ports verbatim; dedupe is a follow-up.
- **B7** `window.currentTab` dual-write (`:14,1972`). Preserved (`S.currentTab` + compat
  sync in `switchTab`).
- (Old B3/B8 are resolved by this plan: dead pages are deleted in Phase 1, and `pages{}`
  direct-capture wiring for live tabs is kept verbatim.)

## Out of scope

- Any edit inside `ui/components/tabs/` or `ui/components/modals/` (including their known
  unused leftovers listed above).
- Fixing B1/B2/B4–B7; deduping helpers copy-pasted inside existing tab files.
- Splitting `game.css`; `AccountCreation.js` / `FlagDesigner.js` / `FlagRenderer.js`;
  `ui/live/help.js` (not loaded today — deleting the file itself is optional and separate).
- ES modules, bundler, server/API changes; changing any loading/empty fallback strings
  for live tabs.

## Risks & rollback

- Missed `S.*` rename → strict-mode error, caught by §7.3/§7.4.
- Handler-order drift on overlapping predicates → mitigated by branch-order registration
  + inventory diff.
- Accidentally deleting a handler a live tab/modal still emits → mitigated by the
  Phase 3 emitter audit and the §7.5 smoke list.
- Dialog/body double-fire changes → mitigated by two independent lists (B4).
Each phase is additive files + tags + `game.js` deletions, independently revertible via
git. No data or server changes at any point.

## Implementation audit findings (2026-12-15, pre-implementation)

- This session cannot execute the plan: source `edit` is permission-denied (plan-mode,
  only plan `.md` files editable) and bash fails with EPERM spawning PowerShell.
  Implementation must run in an implementation-capable agent/mode.
- Phase 1 audit (verified by grep/read, no source edits made yet):
  - `render()` map special cases: delete only the `else if (currentTab === "map" && canvasEl && mapToggleType)` block (old ~1491-1497). The plain-map `if (currentTab === "map" && canvasEl && !mapToggleType)` block above it also looks unreachable (`map` not in `visibleTabs`), but keep-or-delete is implementer's call — both are guarded by `currentTab === "map"`.
  - `enhancePage` dead cases: array at old ~3441 `["build", "research", "news", "diplomacy"]` → remove `"build"`, `"research"`, `"diplomacy"`, keep `"news"`. Delete `currentTab === "build"` (~3461-3466) and `currentTab === "research"` (~3467-3473) status branches (keep the chain syntactically valid). Delete the `currentTab === "map"` scroll block (~3567-3578).
  - `filterHelp` calls: `render()` old :1526 (single statement); body input listener old :5501 (`if (event.target.id === "help-search") filterHelp();`). Neighbouring `updateUnitButtons` call stays.
  - Wars/alliance `pages{}` fallbacks: copy the exact loading-empty pattern from adjacent delegating entries in the `pages{}` block (old ~3259-3280) — do not invent new strings.
  - Function extents (old line numbers): `warsPage` 1989-2015, `renderGoals` (game.js-local) 2022-2050, `buildPage` 2504-2516, `battleIcon` 2517-2528, `militaryPage` 2529-2650, `researchSummary` 2692-2703, `treatyCalls` 2704-2707, `warCounterPanel` 2708-2721, `warControls` 2722-2739, `researchPage` 2740-2751, `teamPage` 2752-2802, `tradePage` 2803-2809, `worldBankPanel` 2811-2833, `diplomacyPage` 2834-2839, `alliancePage` 2840-2867, `messagesPage` 3098-3110, `mapPage` 3111-3195, `leaderboardPage` 3196-3231, `helpPage` 3232-3244, `filterHelp` 3245-3257.
- Handler structure (body click, old 4027-5484): sequential independent `if (...) { ...; return; }` branches (not else-if) keyed mostly on `target.dataset.action === "..."`, preceded by `var target = event.target.closest("button, [data-action]")` and a `!target || target.disabled` guard. Phase 3 extraction: wrap each branch as a handler returning `true` where the branch now returns, `false` otherwise; keep registration in original order.
- Phase 0 state-sharing shortcut available if full `S.*` rename proves too risky without a test runner: `ui-state.js` defines the registries/`S`, and `game.js` (in `"use strict"`) can define delegating getters/setters on `S` per closure-var name via direct `eval(name)` / `eval(name + " = v")` inside the IIFE, keeping core code unchanged while extracted files use `S.*`/`G.fn.*`. Names: all vars old 6-63 plus `preferences`, `tabs`, `catalog`, `state`.

## Implementation status (2026-12-16) — DONE

Implemented in full. `ui/live/game.js`: 6,349 → 1,424 lines. New files in
`ui/live/game/` (5,131 lines total incl. `ui-state.js`): ui-state, ui-helpers,
theme-settings, notices-confirm, music-control, topbar, sidebar-tabs,
clock-title, charts, skills-editnation-modals, handlers-navigation/-map/-modals/
-fortune/-news/-nation/-promotion/-flags/-wars/-settings-market/-admin/-misc,
citizens-sync, admin-actions, dev-trade, page-enhance, form-validation.
Frozen folders `ui/components/tabs/` + `ui/components/modals/` untouched; only
`index.html` script tags added (before `game.js`, order above).

Deviations from plan text (behavior-preserving):
- Phase 0 used the eval-delegation shortcut (above) instead of mechanically
  renaming core vars to `S.*`; core keeps bare names, extracted files use
  `S.*`/`G.fn.*`. Aliases (`var x = G.<ns>.x`) + end-of-IIFE `G.fn` bindings
  repointed per extraction.
- Extra handler lists beyond the plan's: `inputAsync`, `changeAsync`,
  `dialogChange`, `dialogSubmit` — needed because those listeners are separate
  registrations (keeps B4-style separation; merging would double-fire).
- Dispatch loops catch per-handler errors, log, and continue (original chain
  propagated). Only affects already-throwing paths.
- `game.js` core ends at 1,424 lines vs 950–1,150 target: it still holds
  render/auth/api/modal dispatcher/listeners/boot/renderModal plus the
  ~35-line alias block and ~105-line bindings block.

Phase 3 emitter audit — additional dead branches deleted (no live emitter):
body/dialog `openNationToggle`/`openAllianceToggle`; body map dataset branches
(`data-map-tile` incl. B1 `n.id`, `mapToggleClose/Currency`, `mapZoom`,
`data-map-home`, `mapLevel` — canvas map emits none of these today);
`data-recipient`; `data-preview-article`; `dataset.articleId` branch;
`data-view="rankingMetric"` branch; `editNationName`/`editRulerName`;
`adjustUnitInput`; `openFlagModal`; `data-save-featured-match`;
`data-local="map"` submit; `adminMarketGrant` submit; `data-mobile-nav`.
Kept-on-doubt (ported despite no emitter found): dialog
`openMessage`/`setRelationship`/`declareWar`/`proposeTreaty`,
`dragInventoryItem`, motion-form change, dialog `policy` submit,
`dataset.sellUnit` (postClick), `auth-form` submit.

Bugs: B2 preserved (buyKey/buyChest on postClick after generic), B4 preserved
(separate dialog list), B5 preserved (double restore untouched in render),
B6 preserved (chart duplication), B7 preserved (window.currentTab sync).
B1 deleted with its dead branch (no emitter). B3/B8 resolved as planned.

Verification: `npm run check` PASS (282 files syntax-checked).
`npm test`: 404 pass / 47 fail — every failure is a pre-existing server-side
feature test (tests/currency-*, stripe-api, persistence-bridge, world-*;
several literally named "[FAILS before task …]"); no test loads the changed
browser files. Browser manual smoke (§7.5) still recommended: load the game,
click through all 15 sidebar tabs and popups (skills, edit-nation, wars,
alliance, fortune games, market checkout, settings theme, admin if permitted).

## Independent audit (2026-12-16) — game_old.js vs new code, all phases

Full report: `C:\Users\codyr\AppData\Local\Temp\kilo\audit2-gamejs-report.md`
(scripts: audit-gamejs-extract{1..6}.js, audit-boot-smoke.js in the same folder).
Verdict: implemented fully and correctly, deviations above verified
behavior-preserving. One fix applied during audit:

- `handlers-nation.js` input handler: `.unit-form`/`#panel-units` branch returned
  `true`, skipping the core input listener's post-loop character-count update.
  game_old's branch fell through. Changed to `return false` (+ comment).

Evidence summary:
- Phase 1: all 22 dead symbols absent from new code and repo-wide (excl. game_old);
  `pages{}` = 14 delegating tabs; `visibleTabs` diff = population removal only;
  `render`/`enhancePage` token diffs contain only the planned deletions.
- Functions: 44/52 top-level identical after S./G.fn. normalization (rest are locals
  in deleted pages; `esc` verified identical manually); all named data constants
  identical. Handler branches per listener diffed condition-by-condition: body click
  84 identical, dialog 29/30, input/change/submit/keydown complete; old-only conditions
  match the Phase 1/3 deletion lists exactly (plus core guard/generic now in game.js).
  Body declareWar/proposeTreaty/openMessage/setRelationship deletions are safe: their
  only emitters live in `nationToggleContent`, whose sole caller was the deleted
  `mapPage` (grep-verified). Navigation predicate relative order preserved; sole
  dual-attribute emitter (admin subtab data-tab) behaved the same in game_old.
- B2/B4/B5/B6/B7 verified present; B1 deleted with its dead branch. S delegation covers
  all 57 names (UI/Assets/app intentionally core-local); no unbound `G.fn.*` uses; no
  bare closure-name leaks in extracted files; no load-time `G.fn.*` calls.
- Gates: `npm run check` PASS (283 files incl. game_old.js copy); `npm test` 404/47,
  identical to baseline above, no failure references ui/live/game. New jsdom boot
  smoke (28 game scripts in index order): zero load errors, all handler lists
  populated, real (non-stub) helpers, S/B7 delegation verified.
- Frozen-folder working-tree diffs (nation-tab.*, population-tab.* deletion, 2 CSS
  links) predate extraction by mtime (2026-12-15 vs 12-16) — separate population/CSS
  work, not extraction edits. Vestiges noted, left alone: empty `dialogPostClick`
  list and unreferenced `TB.UB_ICONS` stub in ui-state.js.
- Still outstanding: §7.5 manual browser click-through with a real session.

## Relocation (2026-12-16) — handlers into their own folder

All 12 handler files moved from `ui/live/game/handlers-*.js` to
`ui/live/game/handlers/*.js` (prefix dropped: navigation, map, modals, fortune,
news, nation, promotion, flags, wars, settings-market, admin, misc), so the
extraction is exactly two folders: `ui/live/game/` (ui-state + 14 non-handler
modules) and `ui/live/game/handlers/`. `ui/live/game/handlers/` chosen over
`ui/live/handlers/` because handlers are part of the game.js bundle (register
into `window.GameUI` from ui-state.js), not a top-level ui/live peer subsystem.
`index.html` tag order is unchanged — only src paths changed — preserving
registration/dispatch order. Verified: `npm run check` PASS (283 files), jsdom
boot smoke PASS with identical handler registration counts and zero errors.
`server.js` whitelist (`ui/live/**`) already covers the subfolder; no change.
