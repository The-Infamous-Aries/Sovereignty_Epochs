# Stripe Payment Processing Setup Guide

Sovereignty Epochs - Market/Donation, Elite Status & Tokens
============================================================

This guide takes you from **"I have never touched Stripe"** to fully working
payments in test mode on your PC, and later to production. Do everything in
order. Every environment variable, command, file path, and Stripe Dashboard
location referenced here is exact.

> **Status note:** The server routes, webhook handler, and setup script
> referenced here are implemented by the market-elite-tokens spec tasks
> (POST /api/market/checkout, POST /api/payments/webhook,
> scripts/stripe-setup.js, etc.). This document is the operating manual for
> that system - follow sections 1-2 now, the rest once implementation lands.

---

## 1. Creating the Stripe Account

### 1.1 Sign up

1. Go to **https://dashboard.stripe.com/register**
2. Enter your email, full name, country, and a password → **Create account**
3. Verify your email when Stripe sends the confirmation link
4. For now you do **not** need to add bank details — those are only required
   for **live mode** (receiving real money). Test mode works immediately.

### 1.2 Understanding Test Mode vs Live Mode

Every Stripe account has two parallel worlds. A toggle switch sits in the
**top-right corner of the Stripe Dashboard** labeled **Test mode / Live**.

| | Test mode | Live mode |
|---|---|---|
| What it is | A sandbox with fake money | Real transactions |
| API secret key prefix | `sk_test_...` | `sk_live_...` |
| Publishable key prefix | `pk_test_...` (not used by this game) | `pk_live_...` (not used) |
| Webhook signing secret prefix | `whsec_...` | `whsec_...` (same prefix, different value) |
| Prices | `price_...` IDs created while toggled to Test | Separate `price_...` IDs created in Live |
| Bank activation | Not required | Required (account activation checklist) |
| Where the toggle is | Dashboard top-right | Dashboard top-right |

**You will spend all development time in Test mode.** Make sure the toggle
reads "Test mode" (it usually starts there) whenever you create keys, prices,
or webhook endpoints for development. Anything created in test mode is
invisible in live mode and vice versa.

> **Never commit live keys.** The `.env` file is git-ignored, but double-check
> with `git status` before every commit. A live `sk_live_...` key in source
> code gives anyone who clones the repo the ability to charge real cards on
> your Stripe account. If a live key is ever committed, roll it immediately:
> Dashboard → Developers → API keys → Roll.

### 1.3 Get your API keys

1. In the Dashboard, open **Developers → API keys**
   (direct link: `https://dashboard.stripe.com/test/apikeys`)
2. You will see:
   - **Publishable key** (`pk_test_...`) — for browsers. **We do not use it**;
     the game only talks to Stripe from the server.
   - **Secret key** (`sk_test_...`) — this is the one the game needs.
     Click **Reveal test key** (or "Reveal" on the row) and copy it.
3. Keep it secret: anyone with the secret key can create charges in your
   account. Never commit it to git (`.env` is already git-ignored), never post
   it in chat, never paste it into logs. If it leaks: **Developers → API keys ?
   Roll** the key to invalidate it.

### 1.4 Put the key in the game's `.env`

The game's configuration lives in `.env` in the project root
(`c:\Users\codyr\DiscordBots\Empire.2\.env`). A Stripe section has been added
there. Fill in the secret key:

```env
# -- Stripe (Market/Elite/Tokens payments) -------------------------
STRIPE_SECRET_KEY=sk_test_PASTE_YOUR_TEST_SECRET_KEY_HERE
```

Everything else in the Stripe block stays blank until later steps fill it.

---

## 2. What you have now / what comes next

After section 1 you have: a Stripe account, test mode active, and your secret
key in `.env`. The remaining pieces — **prices**, **webhook**, and
**return URL** — are created by the steps below, but they require the
implementation (the market routes and `scripts/stripe-setup.js`) to exist first:

| Piece | Created by | When |
|---|---|---|
| 11 product prices | `node scripts/stripe-setup.js` (section 4) | after implementation |
| Webhook endpoint + signing secret | Dashboard (section 5) | after implementation |
| Test card purchases | you (section 6) | to verify the flow |
| Live keys, live prices, prod webhook | you (section 10) | when deploying |

While waiting on implementation, you can pre-read sections 2–3 (key types and
the full `.env` variable list) so you know what each slot is for.

---

## 3. `.env` Reference — All Stripe Variables

| Variable | What it is | Where it comes from |
|---|---|---|
| `STRIPE_SECRET_KEY` | API secret key | Dashboard → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret (`whsec_...`) | Dashboard → Developers → Webhooks → endpoint → Signing secret (section 5.3) |
| `STRIPE_PRICE_BRONZE` | $5/mo subscription price ID | `scripts/stripe-setup.js` output |
| `STRIPE_PRICE_SILVER` | $10/mo subscription price ID | same |
| `STRIPE_PRICE_GOLD` | $20/mo subscription price ID | same |
| `STRIPE_PRICE_TOK1..TOK20` | 8 one-time bundle price IDs | same |
| `MARKET_UPLOAD_DIR` | Icon upload folder (default `saves/uploads`) | you (optional) |

Full example block (do not fill prices by hand — the script writes them):

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_BRONZE=price_...
STRIPE_PRICE_SILVER=price_...
STRIPE_PRICE_GOLD=price_...
STRIPE_PRICE_TOK1=price_...
STRIPE_PRICE_TOK2=price_...
STRIPE_PRICE_TOK3=price_...
STRIPE_PRICE_TOK4=price_...
STRIPE_PRICE_TOK8=price_...
STRIPE_PRICE_TOK12=price_...
STRIPE_PRICE_TOK16=price_...
STRIPE_PRICE_TOK20=price_...
MARKET_UPLOAD_DIR=saves/uploads
```

If any required key is missing or empty, the market system **refuses** the
affected payment flow and logs which key is missing (never the value). The
server still starts; only payments are disabled.

---
## 4. Creating Products & Prices — `scripts/stripe-setup.js`

The repository ships a CLI that creates every product and price in your
Stripe account and prints a ready-to-paste `.env` block. It creates:

- 3 recurring monthly subscription prices: Bronze $5, Silver $10, Gold $20
- 8 one-time token bundle prices: TOK1 $5, TOK2 $10, TOK3 $15, TOK4 $20,
  TOK8 $40, TOK12 $60, TOK16 $80, TOK20 $100

**Steps:**

1. Confirm test mode is on (dashboard top-right) and `STRIPE_SECRET_KEY` is
   set in `.env` (section 1.4).
2. From the project root, run:
   ```powershell
   node scripts/stripe-setup.js
   ```
3. The script creates the products/prices via the Stripe API, then prints:
   ```
   STRIPE_PRICE_BRONZE=price_abc123...
   STRIPE_PRICE_SILVER=price_def456...
   STRIPE_PRICE_GOLD=price_ghi789...
   STRIPE_PRICE_TOK1=price_...
   STRIPE_PRICE_TOK2=price_...
   STRIPE_PRICE_TOK3=price_...
   STRIPE_PRICE_TOK4=price_...
   STRIPE_PRICE_TOK8=price_...
   STRIPE_PRICE_TOK12=price_...
   STRIPE_PRICE_TOK16=price_...
   STRIPE_PRICE_TOK20=price_...
   ```
4. Copy that entire block into `.env`, replacing the empty values.
5. Re-run the script after switching to **live mode** later to create the live
   equivalents (section 10).

You can verify the prices in the Dashboard: **Product catalog** (test mode).

---
## 5. Webhooks

The grant of Elite days, tokens, keys, and chests happens **only** via
webhooks — never in the checkout request itself. This makes grants
trustworthy: the game only reacts to events Stripe cryptographically signs.

### 5.1 The endpoint

The game exposes `POST /api/payments/webhook` on the main server (port 3000).
It is mounted with a raw-body parser (`express.raw({ type: 'application/json' })`)
**before** session middleware, because Stripe webhooks carry no game session —
authentication is the signature.

### 5.2 Required events

When you create the endpoint in the Stripe Dashboard, select **exactly these
events**:

| Event | What the game does |
|---|---|
| `checkout.session.completed` | Completes a first purchase (bundle or first subscription month) |
| `customer.subscription.created` | Records the active subscription + tier |
| `customer.subscription.deleted` | Marks subscription cancelled; Elite stays until paid-for expiry |
| `invoice.paid` | Renewal month: +30 days Elite, tier tokens, Gold streak keys/chests |
| `invoice.payment_failed` | Renewal payment failed (Stripe retries up to 3×, then lapse) |
| `charge.refunded` | Reverses the associated grant (full/proportional) |

### 5.3 Getting the signing secret

1. Dashboard → **Developers → Webhooks → Add endpoint**
2. URL: your public HTTPS URL + `/api/payments/webhook` (see ngrok below for
   local; e.g. `https://a1b2c3d4.ngrok-free.app/api/payments/webhook`)
3. Select the events from the table above
4. After creating, click the endpoint → **Signing secret → Reveal** → copy the
   `whsec_...` value
5. Put it in `.env`:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_XXXXXXXXXXXXXXXX
   ```

### 5.4 Local testing with ngrok

Stripe cannot reach `http://localhost:3000`, so tunnel it:

1. Install ngrok: https://ngrok.com/download (free account, one static domain)
2. Forward the game's port (from the project root, in a second terminal):
   ```powershell
   ngrok http 3000
   ```
3. ngrok prints a public URL, e.g. `https://a1b2c3d4.ngrok-free.app`
4. Register the webhook endpoint in Stripe as
   `https://a1b2c3d4.ngrok-free.app/api/payments/webhook` (section 5.3)
5. Keep ngrok running while you test. If you restart ngrok with a new URL,
   update the endpoint in the dashboard (or use a reserved static domain).

**Testing webhooks without paying:** Dashboard → Developers → Webhooks → your
endpoint → **Send test webhook** — pick any of the events above to fire a
signed example event at your local server.

### 5.5 Signature verification & idempotency (what the server does)

- `stripe-webhooks.js` recomputes `HMAC-SHA256(secret, "{t}.{rawBody}")` and
  timing-safe compares against the `v1` signature in the
  `Stripe-Signature` header. Invalid → rejected, logged (reason only), no
  state change.
- Every Stripe event ID is recorded in `saves/db/market.json` **before** the
  grant is applied (write-before-ack). Duplicate deliveries are acknowledged
  with the original result and never double-granted.
- The endpoint always responds within 10 seconds.

---

## 6. Test Cards

Use these in the Stripe Checkout page while in **test mode** (any future
expiry date, any CVC, any ZIP):

| Card number | Behavior |
|---|---|
| `4242 4242 4242 4242` | Succeeds |
| `4000 0000 0000 0002` | Declined (card_declined) |
| `4000 0025 0000 3155` | Requires 3D Secure authentication |

Full list: https://docs.stripe.com/testing

Subscription failure simulation: use `4000 0000 0000 0341` (attaches
successfully, then fails on the next renewal invoice) to test the retry/lapse
path.

---

## 7. Subscription Lifecycle — What the Game Handles

| Moment | Stripe event | Game effect |
|---|---|---|
| Player subscribes | `checkout.session.completed` | First month granted: Elite +30 days, tier tokens, Gold month-1 keys/chests |
| Subscription live | `customer.subscription.created` | Tier + subscription recorded on account |
| Monthly renewal | `invoice.paid` | Another +30 days (additive), Silver/Gold tokens, Gold streak month N grants min(N, 24) of each key1-4 and chest1-4 (24 of each once capped) |
| Payment fails | `invoice.payment_failed` | No grant; Stripe retries up to 3× |
| Retries exhausted | (subscription lapses / `customer.subscription.deleted`) | Subscription cancelled; Elite remains active until the last paid-for expiry; player notified with expiry date |
| Player cancels | `customer.subscription.deleted` | No state removed; Elite runs to expiry, then 7-day visible grace, then reverts |
| Refund | `charge.refunded` | Grant reversal (section 8) |

Rules the server enforces regardless of event order:
- Elite time from **any** source is **additive** (renewal while active extends
  expiry; token-redemption stacks on subscription time).
- Cancelling never shortens paid-for time.
- Gold streak resets if > 31 days pass between Gold invoices.
- Every grant is idempotent per Stripe event ID / invoice ID.

---

## 8. Failure & Refund Handling

### 8.1 Purchase-time failure
Card declined in checkout → no grant, no counters move, the failed transaction
is logged in `saves/db/market.json`, the player sees a failure notice on
return to the Market tab. No automatic retry by the game (player retries
manually).

### 8.2 Webhook delivery failure
Stripe retries webhook delivery automatically (up to ~3 days). The game's
event-ID log makes these safe: replays are detected and skipped. If webhooks
were down long enough to matter, cross-check the Stripe Dashboard's
**Developers → Webhooks → endpoint → delivery attempts**; unprocessed
successful payments can be settled with the manual grant procedure (section 9).

### 8.3 Subscription lapse
Renewal charge fails → Stripe retries (up to 3 per its schedule) → on final
failure the subscription cancels. Elite stays until expiry. The Gold streak
will have reset by the time they return (31-day rule).

### 8.4 Refunds
Issue refunds in the Dashboard: **Payments → select the charge → Refund**
(full or partial amount).

- **Full refund:** tokens are removed up to the current balance; granted
  Elite days are removed (prorated to the remaining time); anything that
  cannot be clawed back (e.g. tokens already spent) is recorded as a shortfall
  and the account shows a negative token balance until repurchased.
- **Partial refund:** the proportional share of the granted tokens is
  reversed.
- All reversals land in `saves/db/market.json` with the Stripe event ID.
- `lifetimeSpendUsd` decreases by the refunded amount.

---

## 9. Manual Token / Elite Grant (Admin Procedure)

For support cases, comping, or settling a missed webhook.

**Via the Admin tab (in-game):**
1. Sign in with an account in `ADMIN_EMAILS` (.env) → open **Admin** ?
   **Market** section.
2. Fill the grant form:
   - **Target account**: username or account ID of the player
   - **Grant type**: `tokens` or `eliteDays`
   - **Amount**: tokens 1–1,000,000 · Elite days 1–3,650
3. Submit. The grant applies within 5 seconds and is logged (admin ID,
   target ID, type, amount, UTC timestamp) in `saves/db/market.json`.

**Verify:** the target player's Market tab shows the new token balance / days
remaining; the purchase log (Admin → Market → Purchase log) shows the manual
grant entry.

---

## 10. Go-Live Checklist

Do these in order, on the machine that runs the production server:

- [ ] **Stripe account activated for live mode** (bank details, business info)
- [ ] Switch the Stripe Dashboard to **Live mode**
- [ ] Run `node scripts/stripe-setup.js` with the live secret key → creates
      live prices; paste the printed `STRIPE_PRICE_*` values into `.env`
- [ ] Replace `STRIPE_SECRET_KEY` with the live key (`sk_live_...`)
- [ ] Deploy with a real domain + HTTPS (Stripe requires HTTPS for live webhooks)
- [ ] Create the **production** webhook endpoint
      `https://yourdomain.com/api/payments/webhook` with the events from
      section 5.2 → put its `whsec_...` into `STRIPE_WEBHOOK_SECRET`
- [ ] Confirm `.env` is not committed (`git status` shows it ignored) and
      contains **no** `sk_test_`/test price IDs left over
- [ ] Verify end-to-end with a **real card and a small amount** (e.g. TOK1
      $5): subscribe → webhook fires → Elite/tokens granted → cancel ?
      Elite persists to expiry. Refund the test charge, confirm reversal.
- [ ] Monitor the first days: Dashboard → Developers → Webhooks (delivery
      errors), server logs for `market` lines, `saves/db/market.json` entries.

---

## 11. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Market tab shows "payments unavailable" | Missing/empty `STRIPE_PRICE_*` or `STRIPE_SECRET_KEY` in `.env` | Server log names the missing key — fill it, restart server |
| Purchase completes, nothing granted | Webhook not reaching the game | ngrok down / wrong endpoint URL / wrong events selected — see 5.4; check Dashboard delivery attempts; settle via manual grant (§9) |
| Webhook 400 "invalid signature" | `STRIPE_WEBHOOK_SECRET` wrong, or body parsed before verification | Re-copy the signing secret from the endpoint page; ensure the endpoint uses the same mode (test/live) as the key |
| Grant applied twice | (Should not happen) — event-ID log in `saves/db/market.json` is the source of truth | Inspect the log, correct the account via manual grant adjustment, and file a bug |
| Test card works, live card fails | Live prices not set / live webhook missing | Redo section 10 steps |
| `invoice.paid` arrives but no Gold keys | Gold streak reset (>31-day gap) or invoice belongs to Silver/Bronze | Check `goldStreakMonths` / `lastGoldInvoiceAt` on the account (Admin → Market) |
| Icons fail to upload | File > 5 MB, non-PNG/JPG/GIF, or account not Elite-active | Resize/re-encode; confirm Elite status in Market tab |

**Where state lives:** account monetary state on the account record
(`saves/db/accounts.json`), the audit/event log in `saves/db/market.json`,
uploaded icons under `saves/uploads/<accountId>/` (git-ignored). Back up the
whole `saves/` directory regularly — it is the complete financial record.
