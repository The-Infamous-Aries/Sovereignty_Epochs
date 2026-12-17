# Design Document: Market / Elite Tokens (market-elite-tokens)

## Overview

Sovereignty Epochs is a Node.js (≥24) multiplayer nation simulation with no HTTP framework for the main routes (express-session only for auth). All game state lives in `server/world.js` (World singleton, `world.state.accounts` / `state.nations`, `world.transact()` snapshot-rollback transactions) and persists via `core/databases/*` (BaseDatabase JSON stores under `saves/db/`). The UI is a vanilla-JS tabbed SPA (`ui/live/game.js`) with a bottom tab bar and `pages` map, fed by `/api/state` and SSE.

This feature adds the entire real-money layer: Stripe subscriptions (Bronze/Silver/Gold Elite tiers), token bundles with layered bonus math, 22 token-spend actions, Elite-gated cosmetics with a 7-day grace period, a Market tab, an auditable Market Transaction Database, and developer documentation.

## Goals / Non-Goals

**Goals**
- Complete Stripe integration using Node native `fetch` only (no stripe-sdk dependency), with webhook signature verification, idempotency, and refund reversals.
- All monetary state persisted on the account record with lazy migration for legacy accounts.
- Pure, testable core logic (bundle math, Gold Streak, Elite state machine, action catalog) separated from I/O.
- Market UI tab for every player, admin grant tooling, and `docs/DEV/PAYMENTS-SETUP.md`.

**Non-Goals**
- No in-game token trading between players.
- No changes to existing gameplay balance outside the 22 specified spend actions.
- No non-Stripe payment providers.
- No retroactive grant adjustment on tier change (per Requirement 2.9).

---

## Architecture

New modules follow the existing split: pure `systems/*` logic, `server/world-*.js` managers wired into the World, `core/databases/*` persistence, `ui/components/*` UI.

### Module layout (new files)

| File | Responsibility |
|---|---|
| `systems/Market/market-system.js` | Pure logic: 22-action catalog, BUNDLES table, bundle/multiple-of-4/bulk bonus math, Purchased Counter, Gold Streak. |
| `systems/Market/elite-system.js` | Pure logic: Elite expiry/grace/tenure state machine, cosmetic gating. |
| `server/world-market.js` | `MarketManager` wired into World (like `world-nation.js`); exposes tokenSpend/changeName/cosmetics actions via ActionDispatcher; calls MarketSystem/EliteSystem. |
| `server/payments/stripe-api.js` | Minimal Stripe REST client (native fetch, 10s timeout, ≤3 retries, HMAC webhook verify). |
| `server/payments/stripe-webhooks.js` | Webhook router with Stripe-event-id idempotency via MarketDatabase. |
| `core/databases/market-database.js` | Market Transaction Database at `saves/db/market.json`. |
| `scripts/stripe-setup.js` | CLI: creates 3 subscription + 8 one-time token prices, prints STRIPE_PRICE_* env assignments. |
| `ui/components/tabs/market-tab.js` + `.css` | Market tab (5 sub-tabs) wired into `game.js`. |
| `ui/components/modals/market-modals.js` | Token-spend confirmation modal, name-change modal. |
| `docs/DEV/PAYMENTS-SETUP.md` | Developer payment guide (structure in Appendix A). |
| `ui/css/themes/obsidian.css`, `aurum.css` | Elite-only themes. |

### Modified files (exact touchpoints)

| File | Change |
|---|---|
| `server.js` | New routes: `POST /api/market/checkout`, `GET /api/market/status`, `POST /api/payments/webhook` (raw body, no session auth), `GET /api/market/return`, `POST /api/market/cosmetics`, `POST /api/market/upload`, `POST /api/admin/market/grant`, `GET /api/admin/market/log`, `GET /api/admin/market/accounts`. Mount StripeWebhooks with `express.raw({ type: 'application/json' })` before session middleware for the webhook route only. |
| `server/world.js` | Instantiate `MarketManager` in constructor (`this.marketMgr = new MarketManager(this)`); register in `restore()`; daily-turn hook calls `this.marketMgr.processEliteDay()`. |
| `server/world-view.js` | Own state gains `market` slice (tokens, elite status, tenure, tier, days remaining, personal spend, purchasedCounter progress) and `eliteCosmetics` map + tenure for other nations. Strip `lifetimeSpendUsd` from all non-self, non-admin payloads. |
| `server/rankings.js` | Carry elite cosmetics + tenure fields per ranked nation. |
| `server/world-nation.js` | `setIdentity` drops `name`/`leader` handling (capital+motto remain; name fields ignored, never persisted); new `changeName` token-costed action. |
| `server/world-actions.js` (ActionDispatcher) | Register `tokenSpend`, `changeName`, `setCosmetics` actions routed to MarketManager. |
| `core/databases/account-database.js` | Schema extension: `tokens`, `elite` object, `goldStreakMonths`, `lastGoldInvoiceAt`, `lifetimeSpendUsd`, `purchasedCounter`, `negativeTokenBalance`; legacy lazy init in `load()`. |
| `ui/live/game.js` | `tabs` array entry `["market", "💎", "Market"]`; `pages.market` → `MarketTab.render`; chat/forum/ranking/roster name rendering through shared `renderEliteName`; market sub-tab state var. |
| `ui/components/tabs/admin-tab.js` | Market dashboard section (spend table, grant form, purchase log). |
| `index.html` | `<script>`/`<link>` tags for market-tab.js, market-modals.js, market-tab.css, theme CSS files. |
| `.env` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_BRONZE|SILVER|GOLD`, `STRIPE_PRICE_TOK1|TOK2|TOK3|TOK4|TOK8|TOK12|TOK16|TOK20`, `MARKET_UPLOAD_DIR` (optional, default `saves/uploads`). |
| `.gitignore` | Add `saves/uploads/`. |

### Data flow

```mermaid
flowchart LR
  subgraph Client
    MT[Market tab] --> CK[POST /api/market/checkout]
    WB[Stripe hosted checkout] --> RT[GET /api/market/return]
  end
  subgraph Server
    SRV[server.js routes] --> SA[stripe-api.js]
    SRV --> WH[stripe-webhooks.js]
    SA --> ST[Stripe REST API]
    ST -->|webhook| WH
    WH -->|verify + idempotency| MDB[(market-database.js)]
    WH --> MM[MarketManager world-market.js]
    MM --> MS[market-system.js pure]
    MM --> ES[elite-system.js pure]
    MM --> W[world.transact]
    W --> ADB[(account-database.js)]
    W --> SAVE[(saves/world.json)]
  end
```

Webhook → grant flow is the single source of truth for purchases: the client's return route only reads state; it never grants. Tokens/Elite are granted exclusively inside `world.transact()` after the webhook has been deduplicated and the market DB write (write-before-ack) has succeeded.

---

## Components and Interfaces

### 1. `systems/Market/market-system.js` (pure)

```js
class MarketSystem {
  constructor() {
    // 8 bundles. freeTokens INCLUDES base(multiple-of-4) + bulk components.
    this.BUNDLES = [
      { id: 'tok1',  qty: 1,  priceUsd: 5,   freeTokens: 0 },
      { id: 'tok2',  qty: 2,  priceUsd: 10,  freeTokens: 0 },
      { id: 'tok3',  qty: 3,  priceUsd: 15,  freeTokens: 0 },
      { id: 'tok4',  qty: 4,  priceUsd: 20,  freeTokens: 1 },
      { id: 'tok8',  qty: 8,  priceUsd: 40,  freeTokens: 3 },
      { id: 'tok12', qty: 12, priceUsd: 60,  freeTokens: 5 },
      { id: 'tok16', qty: 16, priceUsd: 80,  freeTokens: 7 },
      { id: 'tok20', qty: 20, priceUsd: 100, freeTokens: 10 },
    ];
    // multiple-of-4 base component embedded in freeTokens
    this.BUNDLE_BASE_FREE = { tok4: 1, tok8: 2, tok12: 3, tok16: 4, tok20: 5 };
    this.BULK_BONUS = { 40: 1, 60: 2, 80: 3, 100: 5 }; // USD → extra tokens
  }

  /** Total tokens granted for a bundle purchase (Algorithm 1). */
  computeBundleGrant(bundleId, lifetimeBefore) {
    const b = this.getBundle(bundleId);
    const baseFree = this.BUNDLE_BASE_FREE[bundleId] || 0;
    const crossed = Math.floor((lifetimeBefore + b.qty) / 4) - Math.floor(lifetimeBefore / 4);
    const extraMultipleOfFour = Math.max(0, crossed - baseFree);
    return {
      purchased: b.qty,
      bundleFree: b.freeTokens,
      bonusMultipleOfFour: extraMultipleOfFour,
      total: b.qty + b.freeTokens + extraMultipleOfFour,
      lifetimeAfter: lifetimeBefore + b.qty, // counter grows by purchased only
    };
  }

  /** Gold streak advance (Algorithm 2). Returns streak and grant amounts. */
  computeGoldGrants(goldStreak, lastGoldInvoiceAt, now) {
    const GAP_MS = 31 * 24 * 3600 * 1000;
    const reset = lastGoldInvoiceAt !== null && (now - lastGoldInvoiceAt) > GAP_MS;
    const streak = (reset ? 0 : goldStreak) + 1;
    const n = Math.min(streak, 24);
    return {
      streak, reset, resetAt: reset ? now : null,
      keys:   { key1: n, key2: n, key3: n, key4: n },
      chests: { chest1: n, chest2: n, chest3: n, chest4: n },
      tokens: 3, eliteDays: 30,
    };
  }

  /** Token spend action catalog (see Data Models for entry shape). */
  getAction(actionId) { /* 22 entries */ }
  validateAction(actionId, r, data) { /* throws on invalid */ }
  applyAction(actionId, r, data) { /* mutates r.nation / r.player */ }
}
```

**22-action catalog** (each: `{ id, label, requiresChoice?: 'manufactured'|'raw'|'names', validate(r, data), apply(r, data) }`):

| # | id | effect | # | id | effect |
|---|---|---|---|---|---|
| 1 | resetGovRel | Gov + Religion cooldown timers → 0 | 12 | ships500 | +500 Ships |
| 2 | resetWonder | Wonder cooldown → 0 | 13 | key1x10 | +10 Key1 |
| 3 | money50m | +$50,000,000 funds | 14 | key2x7 | +7 Key2 |
| 4 | land100 | +100 Land | 15 | key3x5 | +5 Key3 |
| 5 | infra250 | +250 Infra | 16 | key4x2 | +2 Key4 |
| 6 | tech100 | +100 Tech | 17 | chest1x10 | +10 Chest1 |
| 7 | manu250 | +250 chosen Manufactured | 18 | chest2x7 | +7 Chest2 |
| 8 | raw4000 | +4,000 chosen Raw | 19 | chest3x5 | +5 Chest3 |
| 9 | soldiers50k | +50,000 Soldiers | 20 | chest4x2 | +2 Chest4 |
| 10 | tanks10k | +10,000 Tanks | 21 | changeNames | ruler+nation name change |
| 11 | aircraft2500 | +2,500 Aircraft | 22 | elite30 | +30 days Elite |

Actions 1–2 clear `n.governmentChangedDay`/`n.religionChangedDay` (and demandTimer state) and the Wonder build cooldown field; 3–6 use `world.refresh()` after mutation so derived stats recompute; 7–8 validate `data.resource` against `['steel','bronze','lead','aluminum','copper','uranium','gasoline']` and use `resourceSystem.addResource(nation, `${m}-manufactured`|`${m}-raw`, 250|4000)`; 9–12 increment `n.militaryUnits[type]`; 13–20 increment `n.equipment.keys[key]` / `n.equipment.chests[chest]`; 21 delegates to name validation; 22 calls `EliteSystem.grantDays`.

### 2. `systems/Market/elite-system.js` (pure)

```js
class EliteSystem {
  static DAY_MS = 86_400_000;
  static GRACE_MS = 7 * 86_400_000;

  isActive(elite, now)         { return !!elite && now < elite.expiresAt; }
  inGrace(elite, now)          { return !!elite && elite.expiresAt <= now
                                       && now < elite.expiresAt + this.GRACE_MS; }
  daysRemaining(elite, now)   { return this.isActive(elite, now)
      ? Math.ceil((elite.expiresAt - now) / DAY_MS) : 0; }

  /** Additive grant: new expiry = max(now, current) + days. */
  grantDays(elite, days, now) {
    const base = Math.max(now, elite?.expiresAt ?? 0);
    return { expiresAt: base + days * DAY_MS, tenureDays: elite?.tenureDays ?? 0, tier: elite?.tier ?? null };
  }

  /** Daily tick: +1 tenure day only if ACTIVE (never grace, never inactive). */
  accrueTenure(elite, now) {
    if (this.isActive(elite, now)) elite.tenureDays += 1;
    return elite;
  }

  /** Cosmetics are SERVED (visible to others) while active OR in grace. */
  cosmeticsFor(elite, prefs, now) {
    return (this.isActive(elite, now) || this.inGrace(elite, now)) ? prefs : null;
  }

  /** Modifications allowed ONLY while active (not during grace). */
  canModifyCosmetics(elite, now) { return this.isActive(elite, now); }

  /** "1 year 2 months" — whole years then whole months; <1 month → "0 years 0 months". */
  formatTenure(days) {
    const years = Math.floor(days / 365), months = Math.floor((days % 365) / 30);
    return `${years} year${...} ${months} month${...}`; // e.g. "1 year 2 months"
  }
}
```

### 3. `server/world-market.js` — `MarketManager`

```js
class MarketManager {
  constructor(world) { this.world = world; this.market = new MarketSystem(); this.elite = new EliteSystem(); }

  // Dispatcher actions (all inside world.transact):
  tokenSpend(r, data, requestId)      // { actionId, choice?, names? } — see Algorithm 6
  changeName(r, data, requestId)      // token action 21 wrapper
  setCosmetics(r, data)                // elite-gated; validates color 3-6 hex, font from list
  processEliteDay(now)                 // called from world daily hook: tenure accrual + grace expiry eval
  grantPurchase(accountId, grant)      // called by webhook handler inside world.transact
  applyReversal(accountId, refund)     // Algorithm 4
  getMarketView(accountId)             // tokens, tier, days, tenure, spend, counter progress
}
```

`tokenSpend` core (Algorithm 6):

```
tokenSpend(r, data, requestId):
  if receipts[requestId] recorded → return stored result (idempotency, Req 5.14)
  validate actionId ∈ 1..22, else throw
  marketSystem.validateAction(actionId, r, data)   // throws for bad resource/names
  return world.transact(() => {
    account = world.state.accounts[r.nation.id]
    check(account.tokens >= 1, "Insufficient tokens")
    account.tokens -= 1
    marketSystem.applyAction(actionId, r, data)    // may throw → whole transact rolls back
    world.refresh(r)
    marketDb.logSpend({ accountId, actionId, receipt: requestId, at: Date.now() })  // write-before-ack
    receipts[requestId] = { ok: true, actionId }
    return { ok: true, tokens: account.tokens }
  })
```

### 4. `server/payments/stripe-api.js`

```js
class StripeApi {
  constructor(secret, timeoutMs = 10_000, maxRetries = 3)
  async _request(method, path, form)  // native fetch, application/x-www-form-urlencoded,
                                      // AbortController timeout, retry on network/5xx/429 up to 3
  async createCheckoutSession({ mode, lineItems, successUrl, cancelUrl, customerId, metadata })
  async retrieveSession(sessionId)
  async cancelSubscription(subscriptionId)
  static verifyWebhookSignature(rawBody, signatureHeader, webhookSecret)
  // → HMAC-SHA256 over `${t}.${rawBody}` using whsec; timing-safe compare against v1
  //    signature components; rejects missing/malformed signatures
  requireConfig(priceKeys) // throws listing missing env keys without logging values
}
```

### 5. `server/payments/stripe-webhooks.js`

Handles: `checkout.session.completed`, `invoice.paid` (renewals), `invoice.payment_failed`, `customer.subscription.deleted`, `charge.refunded`. Any other event type → acknowledge 200 and log `unhandled:<type>` (Req 1.5).

```
handle(rawBody, signatureHeader):
  if !verifyWebhookSignature(rawBody, signatureHeader, secret):
      log rejection reason; return 200 (no state change)           // Req 1.3
  event = JSON.parse(rawBody)
  if await marketDb.hasEvent(event.id): return 200                 // idempotency Req 1.4
  await marketDb.recordEvent(event.id)                             // claim BEFORE processing
  result = await dispatch(event)   // inside world.transact; grant + marketDb.logGrant
  return 200
```

Dispatch behavior per event:
- `checkout.session.completed`: metadata carries `{ accountId, kind: 'bundle'|'sub', tier?|bundleId? }`. Bundle → `computeBundleGrant`, add tokens (not counter for free tokens — counter grows by qty only), add `lifetimeSpendUsd` (exact paid amount, integer cents), log. Sub first payment → tier grant (Algorithm 3).
- `invoice.paid` (Gold only triggers streak): compute grants, extend elite, add 6 tokens, add keys/chests, update `lastGoldInvoiceAt`.
- `invoice.payment_failed`: after Stripe's final retry (`subscription.deleted` follows) → notify player; elite stays until expiry (Req 2.7). Failure itself only logs.
- `customer.subscription.deleted`: cancel path — no expiry change (already paid-for time stands).
- `charge.refunded`: Algorithm 4 reversal; update `lifetimeSpendUsd` by refunded amount.

### 6. `core/databases/market-database.js`

Extends `BaseDatabase` (collection `market`, file `saves/db/market.json`).

```js
class MarketDatabase {
  async hasEvent(eventId) → boolean          // index: stripeEventId
  async recordEvent(eventId, at)             // claim; write-ahead-before-ack
  async logGrant({ accountId, kind, tokens?, eliteDays?, keys?, chests?, amountUsd?, stripeEventId?, at })
  async logSpend({ accountId, actionId, receipt, at })
  async logReversal({ accountId, kind, amount, shortfall, at })
  async logManualGrant({ adminId, targetId, grantType, amount, at })
  async getAccountHistory(accountId, limit?)
}
```

Schema (single record type, `type` discriminator): `{ id, at (UTC ISO), accountId, type: 'purchase'|'grant'|'spend'|'reversal'|'manual-grant'|'event-claim', amountOrQty, usd?, stripeEventId? (unique-indexed), details? }`. Every write happens **before** the ack to the player or to Stripe (Req 8.4).

### 7. `scripts/stripe-setup.js`

Interactive CLI (confirm prompts before creating). Creates:
- 3 recurring monthly prices: `Elite Bronze $5`, `Elite Silver $10`, `Elite Gold $20`.
- 8 one-time prices: token bundles tok1/tok2/tok3/tok4/tok8/tok12/tok16/tok20.
Prints a copy-paste block:
```
STRIPE_PRICE_BRONZE=price_...
STRIPE_PRICE_SILVER=price_...
STRIPE_PRICE_GOLD=price_...
STRIPE_PRICE_TOK1=price_...
... TOK2 TOK3 TOK4 TOK8 TOK12 TOK16 TOK20
```
Flags: `--live` (warn + require `--live --confirm`), `--dry-run`.

### 8. UI — `ui/components/tabs/market-tab.js`

`MarketTab.render(state, subTab, catalog)` with sub-tabs `Elite | Subscriptions | Tokens | Spend | Cosmetics`:

- **Elite** panel: tier (or "Not Elite"), integer days remaining, tenure badge (or "No tenure badge"), lifetime personal spend USD (Req 9.2). All fields populated from `state.market` within 2s (they ship with the state payload).
- **Subscriptions**: exactly 3 cards (Bronze/Silver/Gold) with price, subscribe action, or cancel when that tier active (Req 9.3).
- **Tokens**: exactly 7 bundle cards (1,2,3,4,8,12,16,20 minus one — the 7 cards are 4/8/12/16/20 plus 1/2/3) each showing qty, price, free bonus count (0 if none), and a cumulative progress bar `(purchasedCounter % 4)/4` shown as 0–100% "X/4 toward next free token" (Req 9.4), refreshed within 5s of purchase via SSE state push.
- **Spend**: grid of 22 actions; clicking opens `MarketModals.confirmSpend(action, currentBalance)` stating cost and resulting balance; dispatch `POST /api/action {action:'tokenSpend', data:{actionId, choice}}` only after confirm; cancel → no request (Req 9.5).
- **Cosmetics**: font dropdown (predefined list), name-color picker, upload buttons (icons ×7, ruler image, flag) with previews and 5MB PNG/JPG/GIF client validation, Elite theme picker. Non-Elite: controls rendered but disabled with "Elite status required" notice; sub-tab remains openable (Req 9.7/9.8).

`MarketModals.nameChange()` — exactly two fields (ruler, nation), maxlength 64, visible character counters, blocks empty/over-length with per-field indication, cancel discards values (Req 9.6).

Checkout (Req 9.9): server returns `{ url }`; client `window.open(url, '_blank')` and navigates the original tab to the configured return URL; on return, Market tab refreshes and shows completion/not-completed notice. Failures/timeouts (15s) → error notice, prior state unchanged, retry allowed (Req 9.10).

`renderEliteName(name, cosmetics)` — shared helper in `ui/components/tabs/market-tab.js` exported on `window.MarketUI`, used by chat, forum, rankings, war rosters, alliance member lists, map tooltips: applies inline `font-family`/`color` from the *other player's* `eliteCosmetics` entry (served while active or grace); default styling otherwise. Name-change modal reached from Spend tab.

Admin (`admin-tab.js`): Market section — per-account table (spend, tokens, tier, streak), grant form (target account, type tokens|eliteDays, amount with range checks), purchase log (Req 10.1, 10.5–10.7).

---

## API Specification

| Route | Auth | Body / Notes |
|---|---|---|
| `POST /api/market/checkout` | session | `{ kind: 'bundle'|'sub', tier?|bundleId? }` → `{ url, sessionId }`. Verifies required `STRIPE_PRICE_*` present first (Req 1.11); in-flight purchase per account rejected (Req 4.9). |
| `GET /api/market/status` | session | `{ tokens, elite: {tier, daysRemaining, tenure}, lifetimeSpendUsd, purchasedCounter, progress }` |
| `POST /api/payments/webhook` | none (signature) | Raw body via `express.raw`. Responds ≤10s. Signature + event-id idempotency (Req 1.2–1.4). |
| `GET /api/market/return` | session | Stripe redirect target; refreshes state; renders notice. |
| `POST /api/market/cosmetics` | session | `{ prefs }` — 403-within-2s error when not Elite-active (Req 7.2). |
| `POST /api/market/upload` | session | multipart icon upload; elite-gated; PNG/JPG/GIF ≤5MB; stored `saves/uploads/<accountId>/`; returns URL. |
| `POST /api/admin/market/grant` | admin | `{ targetId, grantType: 'tokens'|'eliteDays', amount }`; range 1–1,000,000 tokens / 1–3,650 days; logs adminId+targetId+type+amount+UTC (Req 10.5–10.7). |
| `GET /api/admin/market/log` | admin | Recent market transactions. |
| `GET /api/admin/market/accounts` | admin | Spend/balance/tier table. |
| `POST /api/action` (existing) | session | new `action: 'tokenSpend'` / `'changeName'` / `'setCosmetics'` with existing `requestId` idempotency. |

Non-admin calling `/api/admin/*` → 403 "insufficient permissions", operation not executed (Req 10.4). `lifetimeSpendUsd` appears only in self and admin payloads (Req 10.2/10.3) — `world-view.js` strips it.

---

## Data Models

### Account record extension (`core/databases/account-database.js`)

```jsonc
{
  // existing fields unchanged ...
  "tokens": 0,                       // integer ≥ 0 (may render negative? No — balance floor 0; shortfall separate)
  "negativeTokenBalance": 0,         // integer ≥ 0, shortfall from partial reversals (Req 1.9)
  "elite": {                         // null/absent = never elite
    "expiresAt": 0,                  // epoch ms
    "tenureDays": 0,                 // integer ≥ 0, active days only
    "tier": null,                    // 'bronze'|'silver'|'gold' (highest current sub tier)
    "cosmeticPrefs": {               // preserved verbatim while inactive (Req 7.6)
      "nameFont": null, "nameColor": null, "chatColor": null,
      "theme": null,                 // 'obsidian'|'aurum'|...
      "militaryIcons": {},           // { soldiers: '/uploads/<id>/soldiers.png', ... } ≤ 7
      "rulerImage": null, "flag": null
    }
  },
  "goldStreakMonths": 0,             // integer ≥ 0
  "lastGoldInvoiceAt": null,         // epoch ms of last paid Gold invoice
  "lifetimeSpendUsd": 0              // stored as integer CENTS internally, rendered 2dp
}
```

**Migration (Req 8.2):** `AccountDatabase.load()` post-read pass — for every account, `tokens ??= 0`, `negativeTokenBalance ??= 0`, `elite ??= null`, `goldStreakMonths ??= 0`, `lastGoldInvoiceAt ??= null`, `lifetimeSpendUsdCents ??= 0`. Missing fields → minimums; present fields untouched; runs before any purchase/spend/grant.

### Market DB record

```jsonc
{ "id": "txn_...", "at": "2026-02-12T10:00:00.000Z", "accountId": "uuid",
  "type": "purchase|grant|spend|reversal|manual-grant|event-claim",
  "amountOrQty": 5, "usdCents": 500, "stripeEventId": "evt_..." /* unique index */,
  "details": { "bundleId": "tok4", "actionId": 7, "receipt": "...", "shortfall": 2 } }
```

### View payload additions (`world-view.js`)

- Own state: `state.market = { tokens, eliteTier, eliteDaysRemaining, tenure: {years,months,formatted}, lifetimeSpendUsd, purchasedCounter, progressToNextFree (0–1) }`.
- `state.nations[i].elite = { cosmetics: {...}|null, tenureFormatted }` — cosmetics populated only when active or grace (server decides, Req 7.3/7.4), never the raw prefs or spend.

---

## Algorithms

### Algorithm 1 — Bundle grant (verification table included per requirement)

```
grantTotal = qty + bundleFree + max(0, floor((L + qty)/4) - floor(L/4) - bundleBaseFree)
where L = lifetimeBefore (purchased counter), bundleFree = table value (base + bulk),
      bundleBaseFree = floor(qty/4) (the multiple-of-4 component),
      bulk bonus = bundleFree - bundleBaseFree (tok8→1, tok12→2, tok16→3, tok20→5).
counterAfter = L + qty (free/bonus tokens NEVER increment the counter — Req 4.4/4.5).
```

**Verification table (must hold in tests):**

| Scenario | L before | Purchase | base free | bulk | extra M4 | Total granted | L after |
|---|---|---|---|---|---|---|---|
| tok4 fresh | 0 | 4 | 1 | 0 | 0 | **5** | 4 |
| tok8 fresh | 0 | 8 | 2 | 1 | 0 | **11** | 8 |
| tok12 fresh | 0 | 12 | 3 | 2 | 0 | **17** | 12 |
| tok16 fresh | 0 | 16 | 4 | 3 | 0 | **23** | 16 |
| tok20 fresh | 0 | 20 | 5 | 5 | 0 | **30** | 20 |
| split 4×tok1 | 0→3 | 1 (4th) | 0 | 0 | 1 (crosses 4) | **2** (1+1) | 4 |
| tok1 at L=3 | 3 | 1 | 0 | 0 | 1 | **2** | 4 |
| tok4 at L=3 | 3 | 4 | 1 | 0 | 1 (crosses 4 only; L 3→7) | **5** | 7 |

Split-accumulation invariant: four separate tok1 purchases grant exactly as many total tokens as one tok4 (5 total each: 1+1+1+2 vs 4+1). Bulk bonus applies only at exact totals $40/$60/$80/$100 (single purchase; non-matching totals get none — Req 4.2), and is already inside `bundleFree` so never granted twice (Req 4.1).

### Algorithm 2 — Gold streak

On Gold `invoice.paid` at time `now`:
```
if lastGoldInvoiceAt !== null and (now - lastGoldInvoiceAt) > 31d: streak = 0  // reset
streak = streak + 1
n = min(streak, 24)
grant: 6 tokens, 30 elite days, n × each of key1-4, n × each of chest1-4
goldStreakMonths = streak; lastGoldInvoiceAt = now
if reset: record resetAt timestamp (Req 3.7)
```
Boundary: gap ≤ 31 days → continue (increment); gap > 31 days → reset so new month = streak 1, grants 1 of each (Req 3.5/3.6).

### Algorithm 3 — Subscription grant

```
onPayment(tier, account, now):
  elite = account.elite ?? {}
  base = max(now, elite.expiresAt ?? 0)          // active → extend; expired/none → now
  elite.expiresAt = base + 30 * DAY_MS
  account.elite = elite
  tier grants: bronze → {} ; silver → +1 token ; gold → Algorithm 2
  lifetimeSpendCents += paidAmountCents          // exact paid USD (Req 1.6)
  purchasedCounter unchanged for sub tokens (Req 2.6)
```
Cancel (`customer.subscription.deleted`): no expiry change; perks until expiry (Req 2.5). Duplicate payment events: event-id idempotency (Req 2.8). Tier change: new grants from that payment on, no retro-adjust (Req 2.9).

### Algorithm 4 — Refund reversal

```
fullRefund(grant):
  tokens: reverse = min(grant.tokens, account.tokens)     // available only
          account.tokens -= reverse; shortfall = grant.tokens - reverse
          account.negativeTokenBalance += shortfall        // notify player (Req 1.9)
  elite:  remove remaining full days: newExpiry = max(now, expiry - grantedDays*DAY)
  log reversal (+shortfall)
partialRefund(grant, fraction):
  reverseTokens = floor(grant.tokens * fraction); same min/shortfall handling
  log reversal (Req 1.8)
```

### Algorithm 5 — Webhook idempotency

Stripe event ID is recorded in `saves/db/market.json` (unique index) **before** processing; replays short-circuit with the same 200 success and no re-grant (Req 1.4). Grant application happens inside `world.transact()` (snapshot/rollback) so a mid-grant crash cannot leave half-applied state; the event claim is released only if processing throws, or retained (at-least-once with claim dedupe) — claim is written first, and on success the grant log carries the same event ID, making audit reconstructable.

### Algorithm 6 — Token spend (atomic + receipt idempotent)

See `MarketManager.tokenSpend` pseudocode in Components. Key invariants: balance check and deduction and effect all inside one `world.transact` (Req 8.6); error anywhere → full rollback (Req 5.16); duplicate receipt → prior result, no re-deduct (Req 5.14); invalid choice → throw before transact, no deduct (Req 5.15).

### Algorithm 7 — Grace period & tenure

```
processEliteDay(now):        // daily tick (real-time day boundary)
  for each account with elite:
    if now >= elite.expiresAt + 7d: mark graceExpired (cosmetics stop being served; ≤1h via state push)
    eliteSystem.accrueTenure(elite, now)   // +1 only when now < expiresAt
```
Cosmetics served to others while `active || inGrace` (Req 7.3/7.4); modifications only while `active` (Req 7.2); prefs preserved untouched while inactive so re-subscription reactivates within one state refresh (< 5 min) (Req 7.6).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

PBT is applicable to the pure logic layer (`market-system.js`, `elite-system.js`, signature verification, account migration). Stripe I/O, webhooks, and UI are covered by integration/example tests (see Testing Strategy).

### Property 1: Bundle grant formula

*For any* bundle `b` and any non-negative integer lifetime `L`, `computeBundleGrant(b, L).total == b.qty + b.freeTokens + max(0, floor((L+b.qty)/4) - floor(L/4) - floor(b.qty/4))`, and `lifetimeAfter == L + b.qty`, and the purchased counter increments by exactly `b.qty` (never by free or bonus tokens).

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**

### Property 2: Split purchases accumulate like single purchases

*For any* sequence of token purchases whose purchased quantities sum to the same total, the total tokens granted (including all multiple-of-4 bonuses) is identical to the single-purchase case at the resulting lifetime counter. (Concretely: 4 × tok1 from L=0 grants the same total as 1 × tok4 from L=0.)

**Validates: Requirements 4.3, 4.6**

### Property 3: Gold streak boundary and cap

*For any* Gold account state `(streak, lastInvoiceAt)` and payment time `now`: if `now - lastInvoiceAt ≤ 31d` the streak increments by 1 (continuing), if `> 31d` the streak resets to 1; and the per-type grant count always equals `min(resultingStreak, 24)` for every one of the 8 key/chest types, plus exactly 6 tokens and exactly 30 Elite days.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**

### Property 4: Elite extension branch

*For any* account elite state and payment time `now`, a 30-day grant produces `expiresAt' = max(now, expiresAt) + 30d` — extending active subscriptions from their current expiry and starting expired/absent status from `now`.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 5.12**

### Property 5: Bundle purchase round-trip on account state

*For any* account state and bundle purchase, applying the grant then a full refund reversal returns the token balance to `max(0, tokensBefore)` (with any shortfall recorded in `negativeTokenBalance` equal to tokens spent in between), and `lifetimeSpendUsd` decreases by exactly the refunded amount; partial refunds reverse the proportional floor share.

**Validates: Requirements 1.6, 1.8, 1.9**

### Property 6: Webhook signature verification

*For any* raw body and secret, a signature computed by the canonical Stripe scheme verifies, and any single-byte mutation of the body, signature, or use of a different secret fails verification; and a failed verification causes zero state change.

**Validates: Requirements 1.2, 1.3**

### Property 7: Event idempotency

*For any* Stripe event and any number of replays, the grant/charge/reversal is applied exactly once and every replay returns the same success indication.

**Validates: Requirements 1.4, 2.8**

### Property 8: Token spend atomicity and exact deltas

*For any* nation state and action id in 1–22 with valid choice data, a successful spend decreases the token balance by exactly 1 and produces exactly the action's specified state delta (per the catalog table) with all other nation state unchanged; and for any invalid choice or insufficient balance, no state changes at all.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13, 5.14, 5.15, 5.16, 8.6, 8.7**

### Property 9: Receipt idempotency

*For any* token spend dispatched twice with the same receipt, the second dispatch returns the first's result, deducts no additional token, and applies no additional effects.

**Validates: Requirements 5.13, 5.14**

### Property 10: Elite cosmetics serving state machine

*For any* `(now, expiresAt)`: cosmetics are served iff `now < expiresAt` or `expiresAt ≤ now < expiresAt + 7d`; modifications are permitted iff `now < expiresAt`; tenure accrues by 1 per day iff `now < expiresAt`; and cosmetic preferences are never mutated while not active.

**Validates: Requirements 7.2, 7.4, 7.5, 7.6, 7.7**

### Property 11: setIdentity name immutability

*For any* identity request containing ruler/nation name fields, processing it leaves the nation's name and leader unchanged while applying capital/motto updates.

**Validates: Requirements 6.1, 6.2**

### Property 12: Name change validation

*For any* submitted pair (ruler, nation): acceptance requires both trimmed lengths in 3–60 and a globally unique (case-insensitive) nation name; rejection deducts no token and the error distinguishes length violation from uniqueness conflict; a successful change deducts exactly 1 token and persists both names.

**Validates: Requirements 6.3, 6.4, 6.5, 6.6**

### Property 13: Account migration preserves present fields

*For any* legacy account record, migration initializes exactly the missing monetary fields to their minimums and leaves every present field byte-identical.

**Validates: Requirements 8.1, 8.2**

### Property 14: Spend-visibility of lifetime spend

*For any* account view request, `lifetimeSpendUsd` is present in the payload only when the requester is the owner or an admin, and is absent otherwise.

**Validates: Requirements 10.1, 10.2, 10.3**

---

## Error Handling

| Failure | Handling |
|---|---|
| Stripe timeout / unreachable (Req 1.1/1.12) | Abort after 10s, ≤3 attempts; service-unavailable error to player within 15s; account/balance untouched; manual retry allowed. |
| Webhook signature invalid (Req 1.3) | 200 ack, log rejection reason, no state change, no secret values logged. |
| Missing STRIPE_PRICE_* / config (Req 1.11) | Payment/webhook processing refused; error names the missing key; no secret values in logs. |
| Payment failed (Req 1.7) | No grant, no counter increment, failed transaction logged, player notified once, no auto-retry. |
| Renewal failure ×3 (Req 2.7) | Subscription cancelled via Stripe retry schedule; Elite remains until paid-for expiry; notification includes expiry date. |
| Full refund, tokens spent (Req 1.9) | Reverse max available; shortfall recorded as `negativeTokenBalance`; player notified. |
| Insufficient tokens (Req 5.2) | Reject with message; no deduct, no effects. |
| Invalid resource/name choice (Req 5.15/6.4) | Reject before transact; no deduct; error indicates invalid choice / length vs uniqueness. |
| transact mid-spend failure (Req 5.16) | `world.transact` snapshot/rollback; token balance, resources, units, equipment, cooldowns, names all unchanged. |
| Cosmetic edit while non-Elite (Req 7.2) | 403-style error within 2s; stored prefs untouched. |
| Upload >5MB / bad format (Req 9.7) | Client + server reject; current cosmetic unchanged. |
| UI request timeout 15s (Req 9.10) | Error notice; prior state kept; retry enabled. |
| Admin grant invalid input (Req 10.6) | Reject with error; target untouched. |
| Server restart mid-purchase | Event claim in market DB + world save atomicity restore identical state; no duplicated grants (Req 8.5). |

## Security Considerations

- Secrets only in `.env` (Req 1.10); never logged; `requireConfig` errors name keys, not values.
- Webhook: raw-body signature verification (timing-safe HMAC compare) before any processing; endpoint requires no session.
- Webhook route mounted with `express.raw` **before** body-parsing/session middleware so the signature covers the exact bytes.
- Uploads: server-side re-validation of MIME + magic bytes + 5MB cap; per-account directory; filenames sanitized (uuid); served with `Content-Type` fixed, `X-Content-Type-Options: nosniff`.
- Admin routes gated by `isAdmin` middleware (existing pattern); grants range-checked and fully logged.
- `lifetimeSpendUsd` privacy: stripped server-side in view payloads (not merely hidden in UI).
- All money stored as integer cents to avoid float drift; 2dp only at render.
- Idempotency receipts prevent double-spend from retried client requests.

## Testing Strategy

**Dual approach.** The pure layer (`market-system.js`, `elite-system.js`, `StripeApi.verifyWebhookSignature`, migration) is property-tested; I/O and UI are covered by example/unit and integration tests.

**Property tests** (library: `fast-check`; ≥100 runs per property; each test tagged `Feature: market-elite-tokens, Property N: <text>`):
- P1 bundle formula: generator `bundleId × L ∈ [0, 10⁶]`, assert totals and counter math; separately assert the 8-row verification table as fixed examples (edge coverage: L=3, L=7, crossings of 4 and 8).
- P2 split vs single: random purchase sequences vs single purchase with equal total qty.
- P3 streak: generator `(streak ∈ [0, 40], gap ∈ [0d, 60d])` asserting branch at 31d and cap at 24; fixed edge cases at exactly 31d.
- P4 extension: generator `(now, expiresAt ∈ [0, 10y])`.
- P5 reversal round-trip: generator `(tokensBefore, granted, spentSince)` with shortfall invariant.
- P6 signature: byte-level mutation generator over random bodies/secrets.
- P7 idempotency: replay an event k times on a stubbed state; assert single application.
- P8 exact deltas: run each of the 22 actions against deep-cloned random-ish nation fixtures, diff full nation state against expected delta map; invalid-choice generator for actions 7/8/21.
- P9 duplicate receipt dispatch.
- P10 elite state machine: generator over `(now, expiresAt)` lattice.
- P11/P12 name validation: generator of strings incl. whitespace/2-char/61-char/duplicate names.
- P13 migration: generator of partial legacy records.
- P14 visibility: unit examples (self/admin/other) — example-based.

**Unit/example tests**: bundle verification table rows; grace-boundary day 7 + 1h; admin grant range bounds (1, 1,000,000, 1, 3,650, out-of-range); upload format/size rejections; UI modal behavior (jsdom if available, otherwise manual smoke).

**Integration tests** (mocked Stripe via fetch interception): checkout session creation; webhook signature accept/reject; duplicate webhook; refund flow reversing grants; restart persistence (serialize/deserialize world + market DB, compare). Live Stripe test-mode only in manual end-to-end per PAYMENTS-SETUP.md (4242…, 4000…0002, 4000 0025 0000 3155 cards).

**Docs**: PAYMENTS-SETUP.md reviewed against Requirement 11 checklist (each env var/command/path must resolve in-repo).

---

## Appendix A — docs/DEV/PAYMENTS-SETUP.md planned structure

1. Prerequisites (Stripe account, Node ≥ 24)
2. Test vs live keys (sk_test_/sk_live_ prefixes, whsec_; never commit live keys)
3. .env configuration (full variable list + example block)
4. Running `scripts/stripe-setup.js` (exact command, outputs, copying price IDs to STRIPE_PRICE_*)
5. Webhooks (endpoint config, required events: checkout completed, subscription created, subscription deleted, invoice paid, payment failed; STRIPE_WEBHOOK_SECRET; ngrok command + localhost port + local URL to register)
6. Test cards (4242 4242 4242 4242 succeed; 4000 0000 0000 0002 decline; 4000 0025 0000 3155 3D Secure)
7. Subscription lifecycle events handled
8. Failure & refund handling (purchase-time failure, webhook delivery failure, lapse after retries (3), refund flow incl. elite/token revocation)
9. Manual token/Elite grant procedure (admin UI path, inputs, effect, verification)
10. Go-live checklist (live keys, live price IDs, production webhook endpoint, end-to-end live purchase verification)
11. Troubleshooting
