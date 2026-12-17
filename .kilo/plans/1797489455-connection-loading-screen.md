# Plan: Connection loading screen with loading bar + funny messages

## Goal
Add a client-side connection loading screen that shows whenever the game client is connecting to or reconnecting with the server. The screen shows a loading bar plus rotating funny game-related messages (e.g. "Polishing Nukes", "Mass Printing Treaties", "Rigging Wrestling Events", "Finding Sports Players to Injure", "Stamping Currency Coins"). All gameplay interaction remains blocked until the SSE stream is confirmed connected.

## Why (from codebase scan)
- `ui/live/game.js` `boot()` sets `online = true` at line 1104 **before** the SSE `/api/events` stream actually connects (line 369).
- `stream.onerror` (line 411) only sets `online = false` and re-renders — no reconnect logic exists; a dropped SSE connection stays dead until refresh.
- `command()` silently drops actions when `!online` (lines 439, 447), but there is no visible "connecting/reconnecting" state, so user clicks do nothing with no feedback.
- No loading/connection overlay exists — `render()` goes straight to game UI or auth shell.
- Existing reusable assets: `.loading-screen` CSS (main.css:52) full-screen overlay with spinner at `--z-top` (9999); `notice()` and `messages` object in `notices-confirm.js:6`.

## Scope
**In scope:**
- Show loading overlay on initial boot and SSE reconnect.
- Loading bar (`<progress>`) that advances while connecting.
- ~100 funny game-related messages that cycle randomly (no repetition until list exhausted).
- Gate `online` so it only becomes `true` after the SSE `state`/`clock` event fires (fix premature `online = true` in `boot()`).
- Block `command()` until `online` is confirmed (already gated; just make it meaningful).
- SSE reconnect on `stream.onerror` with exponential backoff; show "Reconnecting…" overlay during retries.
- After N failed reconnect attempts, show "Game server unavailable" + "Try again" button that re-runs `boot()`.
- Store funny messages in a new client data file (array of ~100 strings), loaded via `<script defer>` in `index.html`.

**Out of scope:**
- Server-side changes (purely client connection UX).
- Editing the message list after approval (content trivially editable later).
- Styling beyond reusing `.loading-screen` and adding `.loading-bar`/`.loading-message` CSS.

## Files to touch
- `ui/live/game.js` — connection gating, overlay show/hide, reconnect logic.
- `ui/live/game/loading-messages.js` — NEW: array of ~100 funny game-related strings.
- `index.html` — add `<script defer src="ui/live/game/loading-messages.js">` before `game.js`.
- `ui/styles/main.css` — `.loading-bar`, `.loading-message` CSS (reuse `.loading-screen`).

## Design decisions (locked)
- **Overlay placement:** rendered into `#app` as a full-screen fixed overlay (reuse `.loading-screen`), shown above the game UI while `online === false` and no `state` yet.
- **Message source:** new JS data file exporting `LOADING_MESSAGES` array; loading screen picks random, removes used, reshuffles when exhausted.
- **Progress bar:** `<progress>` element; advances from 0 to ~90% while connecting, jumps to 100% once SSE `state`/`clock` event confirms connection, then overlay fades out.
- **Reconnect backoff:** start ~1s, double each failure, cap ~30s; after 5 failures show "server unavailable" + retry button.
- **No new dependencies:** plain DOM/CSS, reuse existing `notice()` helper.

## Ordered tasks
1. Create `ui/live/game/loading-messages.js` exporting `LOADING_MESSAGES` (~100 funny game-related strings).
2. Add `<script defer src="ui/live/game/loading-messages.js">` to `index.html` before `ui/live/game.js`.
3. Add `.loading-bar` and `.loading-message` CSS to `ui/styles/main.css` (reuse `.loading-screen` variables/keyframes).
4. In `game.js`, add overlay show/hide helpers that inject a `<progress>` bar and message element into `.loading-content`.
5. Modify `connect()` so `online` only becomes `true` after the SSE `state`/`clock` event fires; show overlay while `online === false`.
6. Modify `stream.onerror` to show "Reconnecting…" overlay and retry `EventSource` with exponential backoff (cap ~30s).
7. After N (5) failed reconnect attempts, show "Game server unavailable" + "Try again" button re-running `boot()`; hide on successful reconnect.
8. Ensure `command()` remains blocked while `!online` (already gated; verify no path bypasses it).
9. Verify initial boot path: `boot()` → `/api/catalog` → `/api/state` → overlay shown → `connect()` → SSE event → overlay hidden → `render()`.
10. Validate: manual page load shows overlay then game; kill/restart server shows reconnect overlay then recovers; offline state blocks commands and shows unavailable screen after retries.

## Validation
- Open the game in a browser with server running: loading overlay appears with bar + message, then game UI appears once connected.
- Stop the server: overlay shows "Reconnecting…"; restart server: overlay clears and game resumes.
- With server down and 5 failed attempts: "Game server unavailable" screen with working "Try again" button.
- Confirm no game action can be sent while `online === false` (buttons disabled / command returns early).
- Run `npm test` and `npm run check` (or `node --test tests/*.test.js` and `node scripts/check.js`) to confirm no client breakage introduced.

## Risks / open questions
- `--z-top` (9999) must paint above the map canvas and user bar; confirmed existing `.loading-screen` already uses it.
- The loading bar is cosmetic (no real progress endpoint); it represents connection state, not byte progress. This is acceptable and intentional.
- If `index.html` script ordering changes, `loading-messages.js` must load before `game.js`.

## Out of scope / deferred
- Persisting the loading message across page reloads (not needed).
- Server-sent "maintenance mode" banner (could reuse the overlay later).
