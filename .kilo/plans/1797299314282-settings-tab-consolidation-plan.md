# Settings Tab Consolidation Plan

## Problem (verified in code)

There is no single Settings surface. Five overlapping implementations exist, with divergent stores, units, and vocabularies:

1. **SettingsModal** (`ui/components/modals/settings-modal.js`, dialog mode `settings`, wired `ui/live/game.js:2432,2449`) — most complete renderer (Display/Music/Custom Images sub-tabs, theme live-preview, Keep/Discard), but reachable only via `window.openSettings()` (`game.js:2330`) whose only callers are the Ruler pointer button and the dead page below. The "account icon dropdown" in its header comment does not exist.
2. **Ruler › Settings sub-tab** (`ui/components/tabs/ruler-tab.js:691`, `SUBTABS:126`) — second implementation; theme row is a pointer ("Change in Settings", :726) opening the modal — the reported nonsense.
3. **Dead Preferences page** (`settingsPage()` `game.js:3466`, `pages.settings:3557`) — unreachable (no sidebar button; absent from `tabs[]:184` and `visibleTabs:1454`); writes music/display to localStorage `dominion-ui` only.
4. **Market › Cosmetics** (`ui/components/tabs/market-tab.js:306`; server `setCosmetics` `server/world-market.js:673`, `/api/market/upload` `server.js:1674`) — third store `account.elite.cosmeticPrefs`, served publicly via `server/elite-view.js`.
5. **Orphan duplicate** `ui/components/tabs/user-tab.js` — older copy of Ruler settings, not loaded in `index.html`.

### Persistence bugs found (fix is in scope)

- Server `"settings"` allowlist (`server/world-actions.js:587-597`) **rejects** modal fields `nameFont`, `nameColor`, `nameColorAccent`, `diceType`, `diceStyle`, `cardSet`, and `musicVolume` (modal sends 0–1 float; server requires int 0–100, :613). Keep-handler swallows errors (`game.js:2631`) and applies live, so they appear saved until reload.
- **Units war:** defaults/modal/`ui/live/music.js` use volume 0–1 float; server + Ruler use int 0–100 (Ruler label bug: `Math.round(35*100)` → "3500%", `ruler-tab.js:708`).
- **Vocabulary clashes:** modal card sets (`Classic`, `Off-White`) vs casino lowercase (`classic`, `off-white`, `white-red`, `server/world-casino.js:45`); modal dice `diceType` colors (`white/black/...`, matching `assets/images/Dice/` folders) vs casino `diceSet/diceColor ∈ {red,blue,green,gold,silver,obsidian}` + `diceStyle ∈ {numbers,dots}` (:815-816); Player default `cardSet:'white-red'`, `diceStyle:'numbers'` (`entities/Player.js:305-308`).
- `ui.reduceMotion` accepted by server, shown in Ruler, absent from modal, and **never applied from server store** (`applyPlayerSettings` `game.js:292` ignores it; only local `dominion-ui` copy works via `applyPreferences:104`).
- Dead stores: `ui.flagImage/ui.nationalFood/ui.nationalWater/ui.nationalPet` written by Ruler as URL strings — read by nobody. `customImages.militaryUnits` + culture image uploads persist but have no display consumer (`FlagDisplay.updateEliteFlag`, `ui/components/FlagDisplay.js:259`, has zero callers). `inventoryLayout.categoryOrder`: drag handler unreachable (generic `data-action` return `game.js:5651` precedes :5657) and server rejects the key.
- Zombie defaults `ui.mapZoom`, `ui.showTutorial` (actual state is ephemeral/local).
- Market cosmetics read bug: UI reads `prefs.unitIcons` (`market-tab.js:381`); upload writes `cosmeticPrefs.militaryIcons` (`server.js:1722`) — uploads never display in Market UI.
- Flag designer is **not** Elite-gated anywhere today (client `nation-tab.js:1320`, server `setFlagAction` `server/world-nation.js:270`) — gating must be added, not just preserved.
- Market tab has no sidebar button/panel in `index.html` (grep: no `panel-market`, no `data-tab="market"`) — verify reachability when linking Settings → Market; add minimal button+panel only if genuinely missing.

Things that already work and must keep working: theme registry + Elite gating (`core/theme-registry.js`); notifications consumed in `receive()` (`game.js:682-717`); privacy consumed in `server/world-view.js`, `server/rankings.js`, `server/world-chat.js` and mirrored to `nation.privacy` on save; `setFlag` uploaded-flag path; casino in-table dice picker via `casinoSetDiceSettings`.

## Decisions (user-approved)

1. **Surface:** new top-level sidebar **Settings tab**; `settings-modal.js` reworked into `ui/components/tabs/settings-tab.js` (+ sibling `settings-tab.css`, like other tabs). Modal file, `modalMode==="settings"` branch, and `wireSettingsModal` deleted. `pages.settings` slot reused.
2. **Save model:** instant-apply per control (existing `settingsToggle/settingsRange/settingsSelect` handlers in `game.js`); no pending/Keep/Discard state. Theme click applies + persists; Elite-locked theme cards upsell → Market.
3. **Elite cosmetics editing stays in Market › Cosmetics** (sole Elite editor; active-only edits, grace read-only). Settings shows status/lock card linking there.
4. **Images ruling:** **no** food/water/pet uploads or pickers in Settings — built-in culture picks stay on `nation.nationalFood/Water/Pet` via nation/pet modals. Uploads allowed only for: **Flag** (free), **Ruler image + Soldier/Tank/Aircraft/Ships/Spies/Missiles/Nukes icons** (Elite-gated, Market only). All flag upload/design stays in the flag-click modal (`FlagDesigner` via `openFlagDesigner`, `nation-tab.js:1320`); designed-flag saves become Elite-gated server-side; `nation.flag` is the single flag store.
5. **Dice canonical:** `ui.diceType` ∈ asset vocab `{white,black,blue,green,purple,red,yellow}` + `ui.diceStyle ∈ {dots,digits}`. `casinoSetDiceSettings` updated/mapped to this; verify against `assets/images/Dice/` folders in implementation.
6. **Images & Profile sub-tab is status/links only** — no editors.

## Sub-tab grouping (final)

| Sub-tab | Contents | Source |
|---|---|---|
| Display & Accessibility | Theme gallery (3 free + 10 Elite, locked→upsell), text size (4), reduce motion, **private** name font (12) / name color / accent, Inventory layout (reverse-tier toggle + drag-order note) | Modal Display + Ruler-only fields |
| Audio | Music enabled, volume (canonical int 0–100) | Modal Music |
| Notifications | battles/trade/diplomacy/research/general | Ruler |
| Privacy & Session | 10 privacy toggles + account/session info + Sign out | Ruler + dead page session card |
| Casino | Dice color (`diceType`), D6 style (dots/digits), card set (server lowercase vocab) | Modal, re-vocabbed |
| Images & Profile | Status/links only: current flag (button opens flag modal), current food/water/pet (buttons jump to Nation tab editors), Elite ruler/icon status (button → Market › Cosmetics) | New |

Out of scope (stays as-is, not Settings): ephemeral/local state — sidebar tab order (`dominion-ui.tabOrder`, drag), sidebar collapsed (`se-sidebar-expanded`), map filters/zoom (`map-render.js`), news/wars filters, tutorial seen-state. `dominion-ui` shrinks to tabOrder only.

Kept duality (label clearly in UI): Settings `ui.nameFont/nameColor/nameColorAccent` = private, self-only CSS vars. Market `cosmeticPrefs.nameFont/nameColor/chatColor` = public Elite cosmetics others see. Unify Market font select to the shared 12-key list.

## Implementation tasks (ordered)

### 1. Server settings contract (`server/world-actions.js` `case "settings"`, ~:587)
- Add to `UI_KEYS`: `nameFont`, `nameColor`, `nameColorAccent`, `diceType`, `diceStyle`, `cardSet` (keep `reduceMotion`, `theme`, `textSize`, `musicEnabled`, `musicVolume`).
- Validate enums/ranges server-side: `textSize ∈ {small,normal,large,larger}`; `musicVolume` int 0–100 (keep); hex color regex for name colors; `diceType` ∈ asset vocab; `diceStyle ∈ {dots,digits}`; `cardSet` ∈ `{artistic,classic,dark,light,off-white,white-red}`.
- Canonicalize `musicVolume` as int 0–100. Migration on read/ensure: float ≤1 → `round(v*100)`.
- Add `categoryOrder` to `INVENTORY_KEYS` with shape validation (object of category → string array).
- Remove dead keys: `ui.flagImage`, `ui.nationalFood`, `ui.nationalWater`, `ui.nationalPet`; remove `customImages` group handling (or leave accepted-but-ignored one release? — prefer remove; stored legacy data is harmless if left in saves).
- Add idempotent `ensureSettingsDefaults(player)` deep-merge (defaults from `entities/Player.js:299-315` shape) and call before the own-key check for `notifications`/`privacy` and on settings writes generally, so legacy accounts missing keys work.
- Migration mapping for legacy values when ensuring/canonicalizing: cardSet TitleCase (`Classic`, `Off-White`, `White & Red tinted`) → lowercase server keys; legacy `diceSet/diceColor` (gold/silver/obsidian) → nearest `diceType` asset color (decide map during implementation by inspecting `assets/images/Dice/`); `diceStyle:'numbers'` → `'digits'` if `diceType` present else `'dots'`… verify against gambler modal rendering before choosing.

### 2. Casino dice/card alignment (`server/world-casino.js`, `server.js`)
- `casinoSetDiceSettings` (:812): accept canonical `diceType` + `diceStyle∈{dots,digits}`; write `ui.diceType/ui.diceStyle` (stop writing `diceSet/diceColor`, or keep writing them as aliases during transition — pick one, document). Update gambler-dice modal handlers (`ui/components/modals/gambler-dice-modal.js`) accordingly.
- `casinoSetCardSet` (:42) unchanged (already server vocab); Settings select uses same keys.
- Audit both server paths (`server.js:273,362` vs `world-casino.js`) so blackjack/dice read the canonical `ui.cardSet`/`ui.diceType`.

### 3. Client apply path (`ui/live/game.js`)
- `applyPlayerSettings` (:292): add `reduceMotion` class toggle; ensure music sync uses server volume int → `/100` at `music.js` boundary (or set `EmpiresMusic` volume in 0–1 at sync site only).
- `syncMusic` (:285): prefer server `ui` values (already does); convert int→float there.
- Fix `dragInventoryItem` ordering: move handler above generic `data-action` dispatch (:5651) or exclude it there; persist via `command("settings",{group:"inventory",key:"categoryOrder",value})`.
- Remove dead `settingsPage()` (:3466) and its `pages.settings` registration replaced by new tab renderer; remove `saveMusicPreferences`/local appearance form handlers (:330, :5979 `data-local` music/appearance) — keep tabOrder persistence. Migrate remaining `dominion-ui` reads: `reduceMotion`/theme/textSize/music no longer read local (server store is source; keep local only as pre-login theme bootstrap if retained — decide: `applyPreferences` at boot may still seed theme from local before state arrives, but post-login `applyPlayerSettings` wins; document).
- `window.openSettings` → `switchTab("settings")` (keep alias until callers updated); update leaderboard text "Enable public statistics in Settings" and help topic (`ui/live/help.js:137`, `data-jump-tab="settings"` works once panel+visibleTabs exist).

### 4. New Settings tab file
- Create `ui/components/tabs/settings-tab.js`: `window.SettingsTab = { render(state, catalog, activeSubTab) }` following `ruler-tab.js`/`market-tab.js` conventions; 6 sub-tabs above; local `esc/human/icon` helpers pattern; theme gallery reuses `ThemeRegistry` + card markup from old modal `_themeGrid` (locked Elite → `showEliteUpsell`→`openEliteMarket` behavior via data-action).
- Controls use existing data-actions: `settingsToggle` (checkboxes), `settingsRange` (volume int), `settingsSelect` (text size, card set, name font), theme cards via `data-action="settingsTheme"` (new handler: `command("settings",{group:"ui",key:"theme",value})` + live `dataset.theme` update), color swatches via `data-action="settingsColor"` (nameColor/nameColorAccent/diceType), sub-tab switching via `data-settings-sub-tab` (mirror ruler subtab handling in `game.js`).
- Port/adapt styles from `ui/styles/settings.css` into `ui/components/tabs/settings-tab.css` (remove fixed-overlay `.settings-panel` rules; keep tab-pane/theme-grid/swatch styles). Update `index.html` links/scripts: add tab CSS+JS, remove `settings-modal.js` script; keep or remove `settings.css` link per final home.

### 5. Tab plumbing (`index.html`, `ui/live/game.js`)
- `index.html`: sidebar `<button class="tab-btn" data-tab="settings">` (⚙ Settings) + `<div class="tab-panel hidden" id="panel-settings">`. Do **not** copy Market's missing button/panel; verify Market reachability separately (see Risks).
- `game.js`: `tabs[]` += `["settings","⚙","Settings"]`; `visibleTabs.settings = true` (:1454); `pages.settings = (state) => window.SettingsTab?.render(state, catalog, settingsSubTab)`; add `settingsSubTab` state var + click handling mirroring ruler sub-tab switching; `switchTab`/`updateTabButtons` need no changes (generic).

### 6. Ruler cleanup (`ui/components/tabs/ruler-tab.js`)
- Remove `settings` from `SUBTABS` (:121-128), delete `renderSettings` (:691-841) and its `case "settings"`; update heading copy mentioning settings. Inventory sub-tab keeps reverse-tier consumption (`settings.inventoryLayout`) reading; drag-order hint text moves to Settings > Display.

### 7. Flag gating + single flag store
- `server/world-nation.js` `setFlagAction` (:270): `type==="designed"` requires Elite **active** (use `EliteSystemInstance.isActive` like cosmetics modify-gate; grace = read-only, cannot save new designs). `type==="uploaded"` stays free for everyone (existing data-URL ≤400KB checks kept). Existing designed flags of non-Elite users remain displayed; only saving is gated.
- Client: in flag modal (`NationModals.flagDesignerModalContent`, `ui/components/modals/nation-modals.js:110/307`) show lock/upsell for design controls when not Elite-active; upload section always available. Cover all `setFlag` entry points in `game.js` (:5123, :5141, :6195, :6206) — gate designed saves at server regardless; client lock is UX only.
- Retire parallel flag stores: remove Market Custom Flag section (`market-tab.js` flagSection), remove `'flag'` from `/api/market/upload` `ALLOWED_TYPES` (`server.js:1680`) and `setCosmetics` allowed list (`world-market.js:685`), stop serving `cosmetics.flag` in `server/elite-view.js:53` (or leave served-but-unused one release — prefer remove with market UI), delete `FlagDisplay.updateEliteFlag` if no caller remains after removal.

### 8. Market cosmetics fixes (`ui/components/tabs/market-tab.js`, `server/world-market.js`)
- Fix read: `prefs.unitIcons` → `prefs.militaryIcons` (:381) so Elite uploads display.
- Ruler + military uploads stay Elite-active-only via `/api/market/upload` (unchanged types minus `flag`).
- Font select: use shared 12-font list (keys compatible with existing 5).

### 9. Deletions
- Delete `ui/components/modals/settings-modal.js`, `wireSettingsModal` + `modalMode==="settings"` branch + theme-restore hack in `game.js` (:2432-2672 settings wiring block; keep `SETTINGS_NAME_FONTS` list reused by `applyPlayerSettings`/new tab — move single copy, no duplicates).
- Delete `ui/components/tabs/user-tab.js` (orphan, unloaded).
- Remove references: `index.html` script/link tags, README/docs mentions if trivial (optional).

## Risks / migration notes

- **Saved-data migration:** live players may have float `musicVolume`, TitleCase `cardSet`, `diceColor/diceSet`, dead `ui.*` image keys, `customImages.*`. Migration happens lazily in `ensureSettingsDefaults`/canonicalize on settings write + client tolerates both (`music.js` clamp already handles ≤1 vs >1 — make client read int-canonical and convert float defensively). Do not rewrite saves wholesale.
- **`dominion-ui` localStorage:** after this change it holds only `tabOrder`. Boot-theme from local copy (if kept) must not override server theme after login.
- **Market tab reachability:** no button/panel found in `index.html`; `switchTab("market")` from Settings link may land nowhere. Implementation must verify; if missing, add the same minimal button+panel plumbing for Market (small, but note it as a separate pre-existing bug fix bundled here).
- **Dice assets:** confirm `assets/images/Dice/<SIZE>/` color folders before finalizing `diceType` enum and legacy mapping (gold/silver/obsidian have no asset analogue).
- **Elite design gate:** non-Elite designed flags already saved stay visible; only new saves blocked. Grace-period users: treat as locked for saves (matches cosmetics read-only grace).

## Validation

- New tests (follow `tests/themes.test.js` / `tests/goals-e2e.test.js` patterns): settings command accepts canonical keys/enums and rejects invalid ones; volume int migration (0.35→35); legacy account missing `notifications`/`privacy` keys gets defaults and can toggle; `categoryOrder` persists; designed `setFlag` rejected non-Elite / allowed Elite-active, uploaded allowed for all; market upload still rejects non-Elite and `flag` type.
- Run: `node --test tests/themes.test.js tests/flag-renderer.test.js tests/world-smoke.test.js tests/goals-e2e.test.js` (plus new settings test); full suite if available via `package.json` test script.
- Manual persistence matrix (every control: change → reload → verify): theme (free + Elite lock upsell), text size ×4, reduce motion (key animation stops), name font/color/accent, music on/off + volume label % sane, all 5 notifications (notice fires/suppressed), all 10 privacy (leaderboard/profile visibility + `nation.privacy` mirror), dice color/style reflected at Gambler Dice table, card set reflected at Blackjack, reverse-tier + inventory drag order after reload.
- Regression: Ruler tab no longer shows Settings sub-tab; leaderboard/help "Settings" links land on Settings tab; flag-click modal: upload works non-Elite, design locked non-Elite with upsell, both save for Elite; Market cosmetics: military/ruler upload previews show after save.
