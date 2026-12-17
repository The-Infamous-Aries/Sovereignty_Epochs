# Implementation Plan: Market / Elite Tokens (market-elite-tokens)

## Overview

Implements the real-money monetization layer for Sovereignty Epochs: Stripe subscriptions (Bronze/Silver/Gold Elite tiers), token bundles with layered bonus math, 22 token-spend actions, Elite-gated cosmetics with a 7-day grace period, a Market tab, an auditable Market Transaction Database, admin grant tooling, and developer documentation. All monetary state lives on the account record; all grants flow exclusively through `world.transact()` after webhook deduplication and write-before-ack market DB logging. Implementation language: JavaScript (Node.js ≥ 24, CommonJS, no build system). Tests run via `node --test tests/*.test.js`.

## Tasks

- [x] 1. Elite status core (pure)
  - [x] 1.1 Implement `systems/Market/elite-system.js`
    - Create the `EliteSystem` class exactly per design §Components/2: statics `DAY_MS`, `GRACE_MS = 7 * DAY_MS`.
    - Methods: `isActive(elite, now)` (now < expiresAt), `inGrace(elite, now)` (expired but within 7 days), `daysRemaining(elite, now)` (Math.ceil, 0 when not active), `grantDays(elite, days, now)` returning new state with `expiresAt = max(now, expiresAt ?? 0) + days * DAY_MS` (additive extension — Property 4), `accrueTenure(elite, now)` (+1 tenure day only when active, never grace — Req 7.7), `canModifyCosmetics(elite, now)` (active only, not grace — Req 7.2), `cosmeticsFor(elite, prefs, now)` (served while active OR grace — Req 7.3/7.4), `formatTenure(days)` ("N year(s) M month(s)"; under 1 month → "0 years 0 months" — Req 7.7).
    - `cosmeticsFor` must never mutate `prefs`; prefs are preserved verbatim while inactive (Req 7.6).
    - _Requirements: 2.1, 2.4, 5.12, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [ ]* 1.2 Write unit/property tests for EliteSystem
    - File `tests/elite-system.test.js` (fast-check, ≥100 runs, tagged `Feature: market-elite-tokens`).
    - **Property 4: Elite extension branch** — for generated `(now, expiresAt)`, `grantDays(30)` yields `max(now, expiresAt) + 30d`. **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 5.12**
    - **Property 10: Cosmetics serving state machine** — over the `(now, expiresAt)` lattice: served iff active or grace; modification iff active; tenure +1/day iff active; prefs never mutated while inactive. **Validates: Requirements 7.2, 7.4, 7.5, 7.6, 7.7**
    - Fixed edge cases: expiry instant, grace day 7 + 1h boundary, tenure formatting under 1 month.

- [x] 2. Token ledger & bundle purchase math (pure)
  - [x] 2.1 Implement `systems/Market/market-system.js`
    - `BUNDLES` table (8 rows: tok1..tok20 with qty/priceUsd/freeTokens exactly per design: 1/$5/+0, 2/$10/+0, 3/$15/+0, 4/$20/+1, 8/$40/+3, 12/$60/+5, 16/$80/+7, 20/$100/+10), `BUNDLE_BASE_FREE` {tok4:1, tok8:2, tok12:3, tok16:4, tok20:5}, `BULK_BONUS` {40:1, 60:2, 80:3, 100:5}.
    - `computeBundleGrant(bundleId, lifetimeBefore)` per Algorithm 1: `total = qty + bundleFree + max(0, floor((L+qty)/4) - floor(L/4) - bundleBaseFree)`; `lifetimeAfter = L + qty` (free/bonus tokens never increment the Purchased Counter — Req 4.4/4.5). Bulk bonus only at exact $40/$60/$80/$100 single-purchase totals and already embedded in `freeTokens` (never double-granted — Req 4.1/4.2).
    - Purchased Counter is persisted by the account layer (task 3) and passed in; this module stays pure.
    - Include the 22-action catalog skeleton (`getAction`, `validateAction`, `applyAction` signature set) with the action table from design; full effects are implemented in task 4 (apply needs world/resourceSystem references) — export the catalog definition here so it is testable standalone.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 2.2 Write property tests for bundle math
    - File `tests/market-system-bundles.test.js`.
    - **Property 1: Bundle grant formula** — for generated `bundleId × L ∈ [0, 10⁶]`: totals equal the closed-form formula and counter grows by exactly `qty`. **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**
    - **Property 2: Split purchases accumulate like single purchases** — random purchase sequences with equal total qty grant the same total tokens as the single purchase (concretely 4 × tok1 ≡ 1 × tok4 from L=0: both 5). **Validates: Requirements 4.3, 4.6**
    - Fixed table (must hold exactly): tok4→5, tok8→11, tok12→17, tok16→23, tok20→30 (fresh accounts); 4th tok1 from L=0 → 2 granted; tok4 at L=3 → 6 granted, L after 7; tok1 at L=3 → 2.

- [x] 3. Account schema extension & Market Transaction Database
  - [x] 3.1 Extend `core/databases/account-database.js` with monetary fields + legacy migration
    - Add fields per design §Data Models: `tokens`, `negativeTokenBalance`, `elite` ({expiresAt, tenureDays, tier, cosmeticPrefs}), `goldStreakMonths`, `lastGoldInvoiceAt`, `lifetimeSpendUsd` (stored as integer cents internally, rendered 2dp).
    - In `load()`, a post-read lazy migration pass: `??=` each missing field to its minimum (0, null, 0, null, 0 cents); present fields byte-identical, untouched; runs before any purchase/spend/grant (Req 8.1, 8.2).
    - New accounts get the same defaults at creation.
    - _Requirements: 8.1, 8.2_

  - [x] 3.2 Implement `core/databases/market-database.js`
    - Extends the existing BaseDatabase pattern (collection `market`, file `saves/db/market.json`).
    - Single record type with `type` discriminator per design: `{ id, at (UTC ISO), accountId, type: purchase|grant|spend|reversal|manual-grant|event-claim, amountOrQty, usd?, stripeEventId? (unique-indexed), details? }`.
    - Methods: `hasEvent(eventId)`, `recordEvent(eventId, at)` (claim written BEFORE processing — write-before-ack, Req 8.4), `logGrant`, `logSpend`, `logReversal`, `logManualGrant` (adminId, targetId, grantType, amount, UTC timestamp — Req 10.7), `getAccountHistory`.
    - Every write happens before the ack to the player or to Stripe.
    - _Requirements: 8.3, 8.4, 8.5, 10.7_

  - [ ]* 3.3 Write tests for migration and persistence
    - File `tests/market-database.test.js`.
    - **Property 13: Account migration preserves present fields** — for generated partial legacy records, migration initializes exactly the missing monetary fields and leaves every present field byte-identical. **Validates: Requirements 8.1, 8.2**
    - Restart restore test: serialize/deserialize world state + market DB; all monetary fields and the full transaction history identical, no loss or duplication (Req 8.5).
    - Event-claim uniqueness test: duplicate `recordEvent` for the same stripeEventId is detected by `hasEvent`.

- [x] 4. MarketManager & the 22 token-spend actions
  - [x] 4.1 Implement `server/world-market.js` and wire into World + ActionDispatcher
    - New `MarketManager` class (constructor takes `world`, instantiates `MarketSystem` + `EliteSystem`), per design §Components/3.
    - `tokenSpend(r, data, requestId)`: receipt idempotency (recorded receipt → return stored result, Req 5.14); validate `actionId ∈ 1..22`; `validateAction` throws before transact for bad resource/choice/names (Req 5.15); inside `world.transact()`: balance check ≥ 1 (Req 5.2), `account.tokens -= 1` (Req 5.1), `applyAction` effects, `world.refresh(r)`, `marketDb.logSpend(...)` write-before-ack, store receipt. Any throw → full rollback (Req 5.16, 8.6, 8.7).
    - Fill the 22-action `apply` implementations per design catalog table:
      - 1–2: zero `governmentChangedDay`/`religionChangedDay`, demandTimer state, and the Wonder build cooldown field (Req 5.3, 5.4).
      - 3: `n.money += 50_000_000` (Req 5.5); 4–6: `land += 100`, `infra += 250`, `tech += 100` (Req 5.6).
      - 7: `resourceSystem.addResource(nation, `${m}-manufactured`, 250)`; 8: `${m}-raw`, 4000; validate `data.resource ∈ [steel,bronze,lead,aluminum,copper,uranium,gasoline]` (Req 5.7, 5.8).
      - 9–12: `militaryUnits.soldiers += 50_000`, `tanks += 10_000`, `aircraft += 2_500`, `ships += 500` (Req 5.9).
      - 13–20: `equipment.keys[key1..key4] += 10/7/5/2`, `equipment.chests[chest1..chest4] += 10/7/5/2` (Req 5.10).
      - 21: delegate to `changeName` (task 5). 22: `EliteSystem.grantDays(elite, 30, now)` additive with subscription time (Req 5.12).
    - `world.js`: instantiate `this.marketMgr = new MarketManager(this)` in the constructor (before restore/advance), register in `restore()`, daily-turn hook calls `this.marketMgr.processEliteDay()` (tenure accrual + grace expiry eval, Algorithm 7).
    - `server/world-actions.js`: register `tokenSpend`, `changeName`, `setCosmetics` actions routed to MarketManager.
    - `getMarketView(accountId)` returning tokens, tier, days, tenure, spend, counter progress (used by task 9).
    - _Requirements: 5.1–5.16, 8.6, 8.7, 7.5 (grace expiry)_

  - [ ]* 4.2 Write tests for token-spend atomicity and exact deltas
    - File `tests/market-token-spend.test.js`.
    - **Property 8: Token spend atomicity and exact deltas** — for each of the 22 actions against deep-cloned nation fixtures: successful spend decreases tokens by exactly 1 and produces exactly the catalog's state delta with all other nation state unchanged; invalid choice (7/8/21) or insufficient balance → zero state change. **Validates: Requirements 5.1–5.16, 8.6, 8.7**
    - **Property 9: Receipt idempotency** — duplicate receipt returns the first result, deducts nothing, applies no effects. **Validates: Requirements 5.13, 5.14**
    - Fixed cases: action 21 with duplicate nation name (rejected, no deduct), action 22 extends expiry additively over active elite.

- [x] 5. Name change locking
  - [x] 5.1 Lock names in `setIdentity`; add token-costed `changeName`
    - `server/world-nation.js` `setIdentity`: remove the `data.name` / `data.leader` handling entirely — capital + motto remain accepted; any name/leader fields supplied in the same request are ignored and never persisted (Req 6.1, 6.2).
    - `MarketManager.changeName(r, data, requestId)` (token action 21): validate both names 3–60 chars and nation-name uniqueness (case-insensitive, same rule as `world.register`), error distinguishes length violation from uniqueness conflict (Req 6.3, 6.4); on success deduct 1 token and persist both names atomically within `world.transact()`, log to market DB (Req 6.5); no extra cooldown beyond the token cost (Req 6.6).
    - Update the Nation tab identity path (`ui/live/game.js` `editNationName` / `editRulerName` click handlers and the edit-nation modal) to stop sending name fields via `identity` and instead route name edits to the token-spend flow (name-change modal arrives in task 8; minimally, remove the free-rename prompt path here).
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ]* 5.2 Write tests for name immutability and change validation
    - File `tests/market-name-change.test.js`.
    - **Property 11: setIdentity name immutability** — identity requests containing ruler/nation name fields leave name and leader unchanged while applying capital/motto. **Validates: Requirements 6.1, 6.2**
    - **Property 12: Name change validation** — generated strings (whitespace, 2-char, 61-char, duplicates): acceptance requires both trimmed lengths 3–60 + globally unique nation name; rejection deducts no token with a distinguishing error; success deducts exactly 1 token and persists both names. **Validates: Requirements 6.3, 6.4, 6.5, 6.6**

- [x] 6. Stripe payments
  - [x] 6.1 Implement `server/payments/stripe-api.js`
    - Minimal REST client using Node native `fetch` only (no stripe-sdk). `_request(method, path, form)`: `application/x-www-form-urlencoded`, `AbortController` 10s timeout, retry on network/5xx/429 up to 3 attempts (Req 1.1, 1.12).
    - `createCheckoutSession({ mode, lineItems, successUrl, cancelUrl, customerId, metadata })`, `retrieveSession`, `cancelSubscription`.
    - `verifyWebhookSignature(rawBody, signatureHeader, webhookSecret)` — HMAC-SHA256 over `${t}.${rawBody}`, timing-safe compare against v1 components (Req 1.2, 1.3).
    - `requireConfig(priceKeys)` — throws listing missing env key NAMES (never values) (Req 1.10, 1.11).
    - _Requirements: 1.1, 1.2, 1.3, 1.10, 1.11, 1.12_

  - [x] 6.2 Implement `server/payments/stripe-webhooks.js`
    - Handle exactly: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted`, `charge.refunded`. Any other type → 200 ack + log `unhandled:<type>` (Req 1.5).
    - Flow per Algorithm 5: verify signature (fail → 200, log rejection reason, zero state change, no secret values logged — Req 1.3); `hasEvent(event.id)` → 200 (idempotent replay, Req 1.4); `recordEvent` claim BEFORE dispatch; dispatch inside `world.transact()` via MarketManager `grantPurchase`.
    - `checkout.session.completed` (metadata `{accountId, kind: bundle|sub, tier|bundleId}`): bundle → `computeBundleGrant` + add tokens (counter grows by qty only) + `lifetimeSpendUsd` += exact paid cents (Req 1.6, 4.x); sub first payment → tier grant (Algorithm 3: 30d elite extension `max(now, expiry)+30d`; silver +1 token, gold → task 7 grants; bronze nothing extra — Req 2.1–2.4). Duplicate billing-period payment events → event-id idempotency (Req 2.8). Tier change: new grants from that payment on, no retro-adjust (Req 2.9).
    - `invoice.payment_failed`: log only; after Stripe's final retry `customer.subscription.deleted` follows (Req 2.7: notify player with expiry date, elite stands until paid-for expiry).
    - `customer.subscription.deleted`: cancel path — no expiry change, perks until expiry (Req 2.5).
    - `charge.refunded`: Algorithm 4 reversal — full: reverse `min(grant.tokens, account.tokens)`, shortfall to `negativeTokenBalance`, notify player (Req 1.9); partial: proportional floor share (Req 1.8); `lifetimeSpendUsd` decreases by refunded amount; log reversal + shortfall.
    - Failed purchase payment (non-webhook path / failed event): no grant, no counter increment, failed transaction logged, player notified once, no auto-retry (Req 1.7).
    - _Requirements: 1.3–1.9, 2.1–2.9_

  - [x] 6.3 Implement `scripts/stripe-setup.js`
    - Interactive CLI: creates 3 recurring monthly prices (Elite Bronze $5, Silver $10, Gold $20) and 8 one-time bundle prices (tok1–tok20); confirm prompts; prints the copy-paste env block naming every `STRIPE_PRICE_*` variable (Req 11.2). Flags `--live` (requires `--live --confirm`, warning) and `--dry-run`.
    - _Requirements: 11.2, 11.3_

  - [x] 6.4 Add server routes and environment config
    - `server.js`: `POST /api/market/checkout` (session-auth; verifies required `STRIPE_PRICE_*` present first, in-flight purchase per account rejected — Req 1.11, 4.9), `GET /api/market/status`, `GET /api/market/return` (reads state only, never grants), `POST /api/payments/webhook` mounted with `express.raw({ type: 'application/json' })` BEFORE session/body-parsing middleware so the signature covers exact bytes, responds ≤10s (Req 1.2), `POST /api/market/cosmetics` (403-style within 2s when not Elite-active — Req 7.2).
    - `.env` additions: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_BRONZE|SILVER|GOLD`, `STRIPE_PRICE_TOK1..TOK20`, `MARKET_UPLOAD_DIR` (optional, default `saves/uploads`). `.gitignore`: add `saves/uploads/`. No secrets in source (Req 1.10).
    - _Requirements: 1.1, 1.2, 1.10, 1.11, 4.9, 7.2, 9.9 (server side)_

  - [ ]* 6.5 Write tests for signature verification and webhook idempotency
    - File `tests/market-stripe.test.js`.
    - **Property 6: Webhook signature verification** — canonical-scheme signatures verify; any single-byte mutation of body/signature/secret fails; failed verification causes zero state change. **Validates: Requirements 1.2, 1.3**
    - **Property 7: Event idempotency** — replaying an event k times on a stubbed state applies the grant/charge/reversal exactly once; every replay returns the same success indication. **Validates: Requirements 1.4, 2.8**
    - **Property 5: Bundle purchase round-trip on account state** — grant then full refund reversal returns token balance to `max(0, tokensBefore)` with shortfall recorded in `negativeTokenBalance`; `lifetimeSpendUsd` decreases by exactly the refunded amount; partial refunds reverse the proportional floor share. **Validates: Requirements 1.6, 1.8, 1.9**
    - Integration (fetch-intercepted mock Stripe): checkout session creation, duplicate webhook, refund flow.
    - `requireConfig` test: missing key error names the key, never the value.

- [x] 7. Gold streak mechanics
  - [x] 7.1 Implement streak advance on Gold `invoice.paid`
    - `MarketSystem.computeGoldGrants(goldStreak, lastGoldInvoiceAt, now)` per Algorithm 2: gap > 31d → reset to 0 before increment (new payment = streak 1); gap ≤ 31d → increment; `n = min(streak, 24)`; grants = n × each of key1–4 and chest1–4, plus 6 tokens and 30 elite days; streak/`lastGoldInvoiceAt` persisted; reset timestamp recorded (Req 3.1–3.7). Cap: streak ≥ 24 grants 24 of each on every subsequent consecutive month (Req 3.3, 3.4). Sub tokens/keys/chests never increment the Purchased Counter (Req 2.6).
    - Wire into the `invoice.paid` webhook branch (task 6.2's dispatch calls this for Gold-tier renewals; update `lastGoldInvoiceAt = now`).
    - _Requirements: 2.6, 3.1–3.7_

  - [ ]* 7.2 Write property tests for Gold streak
    - File `tests/market-gold-streak.test.js`.
    - **Property 3: Gold streak boundary and cap** — for generated `(streak ∈ [0,40], gap ∈ [0d, 60d])`: gap ≤ 31d → increment; > 31d → streak 1; per-type grant count always `min(resultingStreak, 24)` for all 8 key/chest types, plus exactly 6 tokens and exactly 30 elite days. **Validates: Requirements 3.1–3.7**
    - Fixed edges: gap exactly 31d (continue), 31d+1ms (reset), streak 24 → grants 24, streak 40 → grants 24.

- [x] 8. Market tab UI
  - [x] 8.1 Implement market tab, modals, and wiring
    - New `ui/components/tabs/market-tab.js` + `market-tab.css` (5 sub-tabs: Elite | Subscriptions | Tokens | Spend | Cosmetics).
      - Elite panel: tier (or "Not Elite"), integer days remaining (0 when expired), tenure badge (or "No tenure badge"), lifetime personal spend USD — all from `state.market` within 2s (Req 9.2).
      - Subscriptions: exactly 3 cards (Bronze/Silver/Gold) with price; cancel action in place of subscribe when that tier active (Req 9.3).
      - Tokens: exactly 7 bundle cards (4/8/12/16/20 plus 1/2/3 tokens) showing qty, price, free bonus count (0 if none), and cumulative progress `(purchasedCounter % 4)/4` as 0–100% toward the next free token, refreshed within 5s of purchase via SSE (Req 9.4, 4.7).
      - Spend: 22-action grid; click opens confirmation modal stating cost and resulting balance; dispatch `POST /api/action {action:'tokenSpend', data:{actionId, choice}}` only after confirm; cancel → no request (Req 9.5).
      - Cosmetics: font dropdown, name-color picker, upload controls (7 unit icons, ruler image, flag) with previews and 5MB PNG/JPG/GIF client validation, Elite theme picker; non-Elite: controls visible but disabled with "Elite status required" notice, sub-tab openable (Req 9.7, 9.8).
    - New `ui/components/modals/market-modals.js`: `confirmSpend(action, balance)`; `nameChange()` — exactly two fields (ruler, nation), maxlength 64, visible character counters, per-field empty/over-length blocking, cancel discards values (Req 9.6).
    - `ui/live/game.js`: add `["market", "💎", "Market"]` to the `tabs` array (visible for every player regardless of state — Req 9.1); add `pages.market` → `MarketTab.render`; market sub-tab state variable.
    - Checkout flow: on `POST /api/market/checkout` response `{url}`, `window.open(url, '_blank')` and navigate the original tab to the return URL; on return show completed/not-completed notice (Req 9.9). Request failures/timeouts (15s) → error notice, prior state unchanged, retry allowed (Req 9.10).
    - `index.html`: `<script>`/`<link>` includes for market-tab.js, market-modals.js, market-tab.css.
    - _Requirements: 9.1–9.10, 4.7_

  - [ ]* 8.2 Write tests where feasible for Market UI
    - File `tests/market-ui.test.js` (jsdom if available; otherwise thin render-function tests on the exported HTML builders + manual smoke checklist documented in the task notes).
    - Verify: 7 bundle cards / 3 sub cards rendered from state fixtures; progress percentage math; modal cancel dispatches no request (spy on fetch); name modal blocks empty/65-char input; non-Elite disables cosmetic controls while keeping them visible.
    - _Requirements: 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8_

- [x] 9. Elite cosmetics in view payloads & rendering
  - [x] 9.1 Extend `server/world-view.js` and `server/rankings.js` payloads
    - Own-state slice: `state.market = { tokens, eliteTier, eliteDaysRemaining, tenure: {years,months,formatted}, lifetimeSpendUsd, purchasedCounter, progressToNextFree (0–1) }`.
    - Per-nation: `state.nations[i].elite = { cosmetics: {...}|null, tenureFormatted }` — cosmetics populated only while active or grace (server decides; never raw prefs or spend) (Req 7.3, 7.4).
    - `lifetimeSpendUsd` present only in self and admin payloads; stripped server-side for all others (Req 10.2, 10.3).
    - `rankings.js`: carry elite cosmetics + tenure fields per ranked nation (Req 7.7 public tenure).
    - _Requirements: 7.3, 7.4, 7.7, 10.2, 10.3_

  - [x] 9.2 Implement `renderEliteName` and cosmetic serving
    - In `market-tab.js`, export `renderEliteName(name, cosmetics)` on `window.MarketUI`: applies inline `font-family`/`color` from the other player's served `eliteCosmetics` entry; default styling otherwise.
    - Route chat, forum, rankings, war rosters, alliance member lists, and map tooltips through the shared helper (Req 7.3).
    - Grace expiry: client renders default styling within 1h of grace end (state push) (Req 7.5); on re-subscription saved cosmetics reactivate within one state refresh < 5 min (Req 7.6).
    - Cosmetic modification path: `setCosmetics` action (MarketManager, elite-gated, color 3–6 hex, font from predefined list, theme from Elite list) (Req 7.1, 7.2).
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [ ]* 9.3 Write tests for visibility and serving rules
    - File `tests/market-cosmetics.test.js`.
    - **Property 14: Spend-visibility of lifetime spend** — example-based: self view, admin view, other-player view; field present only for owner/admin; absent from the delivered payload otherwise. **Validates: Requirements 10.1, 10.2, 10.3**
    - Serving test over the `(now, expiresAt)` lattice: cosmetics in the nations payload iff active or grace (Property 10 server side). Tenure format cases.
    - _Requirements: 7.3, 7.4, 7.7, 10.1–10.3_

- [x] 10. Icon uploads & Elite themes
  - [x] 10.1 Implement `POST /api/market/upload` + static serving
    - Route (session-auth, elite-gated): multipart upload, server-side re-validation of MIME + magic bytes + 5MB cap (PNG/JPG/GIF), filenames sanitized to uuid, stored under `saves/uploads/<accountId>/` (per-account directory, `MARKET_UPLOAD_DIR`), returns URL; served with fixed `Content-Type` and `X-Content-Type-Options: nosniff` via the static file path (server/static.js or equivalent).
    - Reject oversized/unsupported-format uploads with an error naming the reason, current cosmetic unchanged (Req 9.7 server side, design Security).
    - _Requirements: 7.1, 9.7, 9.10_

  - [x] 10.2 Implement military icon / ruler image / flag display + Elite themes
    - Client: display the uploaded military unit icons (soldier, tank, aircraft, ships, spies, missiles, nukes — up to 7), ruler image, and flag in place of defaults wherever those assets render, from the owner's served cosmetics.
    - New theme CSS files (e.g. `ui/css/themes/obsidian.css`, `aurum.css`, plus further Elite themes to 2–4 total), theme picker in the Cosmetics sub-tab gated on active Elite; theme applied via the existing `document.documentElement.dataset.theme` mechanism.
    - _Requirements: 7.1, 7.3, 7.6_

  - [ ]* 10.3 Write tests for upload validation
    - File `tests/market-upload.test.js`.
    - Fixed cases: >5MB rejected, non-image rejected, valid PNG/JPG/GIF accepted and stored under the account directory with uuid name; non-Elite request rejected with Elite-required error; uploaded file served with nosniff header.
    - _Requirements: 7.1, 7.2, 9.7_

- [x] 11. Admin market dashboard
  - [x] 11.1 Implement admin routes and UI section
    - `server.js`: `POST /api/admin/market/grant` (range 1–1,000,000 tokens / 1–3,650 elite days, invalid target/amount/type → reject with error, target untouched — Req 10.5, 10.6; grant within 5s; log adminId+targetId+type+amount+UTC — Req 10.7), `GET /api/admin/market/log`, `GET /api/admin/market/accounts`. All `/api/admin/*` gated by `isAdmin` middleware: non-admin → error "insufficient permissions", operation not executed (Req 10.4).
    - `ui/components/tabs/admin-tab.js`: Market section — per-account table (spend, tokens, tier, streak), grant form (target account, type tokens|eliteDays, amount), purchase log (Req 10.1, 10.5–10.7).
    - _Requirements: 10.1, 10.4, 10.5, 10.6, 10.7_

  - [ ]* 11.2 Write tests for admin grants and gating
    - File `tests/market-admin.test.js`.
    - Fixed cases: grant at bounds (1 / 1,000,000 tokens; 1 / 3,650 days) succeed and log; out-of-range and missing grantType rejected with target untouched; non-admin request rejected and operation not executed; manual grant DB entry contains adminId, targetId, type, amount, UTC timestamp.
    - _Requirements: 10.4, 10.5, 10.6, 10.7_

- [ ] 12. Documentation & end-to-end validation
  - [ ] 12.1 Write `docs/DEV/PAYMENTS-SETUP.md`
    - Full 11-section structure per design Appendix A: (1) prerequisites; (2) test vs live keys (sk_test_/whsec_ vs sk_live_ prefixes, never commit live keys); (3) .env configuration with the full variable list; (4) running `scripts/stripe-setup.js` with the exact command and copying price IDs to STRIPE_PRICE_*; (5) webhook endpoint config with the minimum event set (checkout completed, subscription created, subscription deleted, invoice paid, payment failed), STRIPE_WEBHOOK_SECRET, and the ngrok section (command, localhost port, local URL to register); (6) test cards (4242 4242 4242 4242 succeed, 4000 0000 0000 0002 decline, 4000 0025 0000 3155 3D Secure); (7) subscription lifecycle events handled; (8) failure & refund handling (purchase-time failure, webhook delivery failure, lapse after 3 retries, refund flow incl. elite/token revocation); (9) manual token/Elite grant procedure (admin UI path, inputs, effect, verification); (10) go-live checklist (live keys, live price IDs, production webhook endpoint, end-to-end live purchase verification); (11) troubleshooting.
    - Every referenced env var, command, file path, and Dashboard location must resolve exactly as in the repo (Req 11.1–11.9).
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9_

  - [ ] 12.2 End-to-end validation
    - Run `node --test tests/*.test.js` — all tests pass (checkpoint).
    - Test-mode Stripe end-to-end per PAYMENTS-SETUP.md: bundle purchase → webhook → grant with correct free tokens + counter; Gold subscription → 30d elite + 6 tokens + keys/chests; token spend (each action category once); name change; refund reversal; grace-period expiry of cosmetics after 7 days (simulated clock); duplicate webhook no double-grant.
    - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Final checkpoint
  - Ensure all tests pass (`node --test tests/*.test.js`), ask the user if questions arise.
  - Verify no secrets in source or logs; `saves/uploads/` git-ignored.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP — but 2.2, 4.2, and 6.5 encode the core money-math correctness properties and are strongly recommended.
- Each task references specific requirements for traceability.
- Checkpoints ensure incremental validation.
- Property tests validate universal correctness properties from the design's Correctness Properties section; unit/integration tests cover I/O and UI.
- Dependencies: 4 depends on 1–3; 5 depends on 4; 6 depends on 2–3 (grant math + event log); 7 depends on 6; 8 depends on 4, 6; 9 depends on 1, 4; 10 depends on 9; 11 depends on 3, 9; 12 last.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1", "3.2"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.3", "4.1", "5.1", "6.1", "7.1", "9.1"] },
    { "id": 2, "tasks": ["4.2", "5.2", "6.2", "6.3", "6.4", "7.2", "9.2", "10.1", "10.2"] },
    { "id": 3, "tasks": ["6.5", "8.1", "9.3", "10.3", "11.1"] },
    { "id": 4, "tasks": ["8.2", "11.2", "12.1"] },
    { "id": 5, "tasks": ["12.2"] }
  ]
}
```

### Dependency diagram (mermaid)

```mermaid
graph TD
  1.1 --> 1.2
  1.1 --> 4.1
  1.1 --> 9.1
  2.1 --> 2.2
  2.1 --> 6.2
  3.1 --> 3.3
  3.1 --> 4.1
  3.2 --> 3.3
  3.2 --> 6.2
  3.2 --> 11.1
  4.1 --> 4.2
  4.1 --> 5.1
  4.1 --> 8.1
  5.1 --> 5.2
  6.1 --> 6.2
  6.2 --> 6.5
  6.2 --> 7.1
  6.3 --> 12.1
  6.4 --> 6.5
  7.1 --> 7.2
  8.1 --> 8.2
  8.1 --> 12.2
  9.1 --> 9.2
  9.2 --> 9.3
  9.2 --> 10.1
  10.1 --> 10.3
  10.2 --> 10.3
  11.1 --> 11.2
  11.1 --> 12.1
  12.1 --> 12.2
  6.5 --> 12.2
  4.2 --> 12.2
  9.3 --> 12.2
  10.3 --> 12.2
  11.2 --> 12.2
  7.2 --> 12.2
  5.2 --> 12.2
  8.2 --> 12.2
  2.2 --> 12.2
  1.2 --> 12.2
  3.3 --> 12.2
```
