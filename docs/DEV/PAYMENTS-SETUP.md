# Stripe Payment Processing Setup Guide

Sovereignty Epochs - Market/Donation, Elite Status & Tokens
============================================================

This guide takes you from **"I have never touched Stripe"** to fully working
payments in test mode on your PC, and later to production. Do everything in
order. Do not skip steps.

Every environment variable, command, file path, and Stripe Dashboard location
referenced here is exact.

---

## What is Stripe? (Read this first if you're new)

Stripe is a company that processes credit card payments on the internet.
Instead of you building your own credit-card machine, Stripe handles it:

1. Your player clicks "Buy" or "Subscribe" in the game.
2. The game sends the player to a Stripe checkout page (hosted by Stripe, not
   by your game).
3. The player enters their credit card on Stripe's secure page.
4. Stripe tells your game server "the payment succeeded" (or "it failed").
5. Your game grants the player their tokens or Elite status.

You will run everything in **Test Mode** first. Test Mode uses fake card
numbers and fake money. **No real money moves.** Once you are confident it
works, you can switch to Live Mode (real money) later.

---

## Prerequisites

Before you start, make sure you have:

- [ ] **Node.js installed** (version 24 or newer). Check by opening a terminal
      and running: `node --version`
- [ ] **The game repository** on your computer
- [ ] **The game server starts and runs.** Try `node server.js` and make sure
      it loads without crashing.
- [ ] **A web browser** (Chrome, Firefox, Edge, etc.) to test the game.

---

## Step 1: Create a Stripe Account

1. Open your web browser and go to: **https://dashboard.stripe.com/register**
2. Enter your email address, full name, country, and create a password.
3. Click **Create account**.
4. Check your email for a confirmation message from Stripe and click the link
   in it to verify your email.
5. Log in to your Stripe Dashboard at **https://dashboard.stripe.com**

> You do **not** need to add a bank account yet. Bank details are only required
> for **Live Mode** (receiving real money). Test Mode works immediately
> without a bank.

---

## Step 2: Make Sure You Are in Test Mode

Stripe has two completely separate worlds: **Test Mode** and **Live Mode**.
They do not share anything. Nothing created in Test Mode appears in Live Mode,
and vice versa.

1. In the Stripe Dashboard, look at the **top-right corner**.
2. You will see a toggle labeled **Test mode** or **Live mode**.
3. Make sure it is set to **Test mode**. If it says "Live mode", click it to
   switch to Test Mode.

> **Always create your keys, prices, and webhooks while in Test Mode** during
> development. You will switch to Live Mode only when you are ready to accept
> real money.

---

## Step 3: Get Your Stripe Secret Key

The game server talks to Stripe using a secret key. This key is like a
password — **never share it with anyone**, and never put it in a public place
(like GitHub, Discord, or email).

1. In the Stripe Dashboard, click **Developers** in the left sidebar, then
   click **API keys**.
   - Direct link: **https://dashboard.stripe.com/test/apikeys**
2. You will see two keys:
   - **Publishable key** (starts with `pk_test_`) — The game does **not** use
     this. Ignore it.
   - **Secret key** (starts with `sk_test_`) — This is the one you need.
3. Click **Reveal test key** (or the eye icon) to see the full secret key.
4. Copy the entire key (it starts with `sk_test_` and is quite long).

---

## Step 4: Add Your Secret Key to the Game's `.env` File

The game reads its settings from a file called `.env` in the project root
folder. Open it in a text editor (Notepad, VS Code, etc.).

1. Look for this section (it should already be there):

```env
# -- Stripe (Market/Elite/Tokens payments) -------------------------
STRIPE_SECRET_KEY=sk_test_51UkQzlC2J4MyUXLQKsTeQVhyozI5RwcxBzwbjNmmJhlFKdVUSEppUZoASQy27qp0JfNmol88iGqFdKQJlLEcwneW00mjfaC0Pf
# Webhook signing secret — added later (Step 6e)
STRIPE_WEBHOOK_SECRET=
# Prices created by: node scripts/stripe-setup.js (Step 5)
STRIPE_PRICE_BRONZE=
STRIPE_PRICE_SILVER=
STRIPE_PRICE_GOLD=
STRIPE_PRICE_TOK1=
STRIPE_PRICE_TOK2=
STRIPE_PRICE_TOK3=
STRIPE_PRICE_TOK4=
STRIPE_PRICE_TOK8=
STRIPE_PRICE_TOK12=
STRIPE_PRICE_TOK16=
STRIPE_PRICE_TOK20=
# Custom icon storage for Elite uploads (default if blank: saves/uploads)
MARKET_UPLOAD_DIR=saves/uploads
```

2. The `STRIPE_SECRET_KEY` is already filled in with a test key. **Do not
   change it** unless you want to use your own Stripe account instead of the
   one already configured.
3. Leave everything else blank for now. You will fill in the price IDs and
   webhook secret in later steps.
4. Save the `.env` file.

> The `.env` file is git-ignored (it won't be uploaded to GitHub), but still
> treat your secret key like a password. Never email it, never paste it in
> Discord, never commit it to version control.

---

## Step 5: Create Stripe Products and Prices

The game needs Stripe "prices" for:

- **3 subscription tiers**: Bronze ($5/month), Silver ($10/month), Gold ($20/month)
- **8 token bundles**: 1, 2, 3, 4, 8, 12, 16, 20 tokens

The game comes with a script that creates all of these in your Stripe account
automatically.

1. Make sure Test Mode is still on in the Stripe Dashboard (top-right corner).
2. Open a terminal/command prompt in the project folder
   (`C:\Users\codyr\Code\BrowserGames\Empire.2`).
3. Run this command:

```powershell
node scripts/stripe-setup.js
```

4. The script will connect to Stripe, create the products and prices, and then
   print a block of text that looks like this:

```
========================================
Add these lines to your .env file:
========================================
STRIPE_PRICE_BRONZE=price_123abc...
STRIPE_PRICE_SILVER=price_456def...
STRIPE_PRICE_GOLD=price_789ghi...
STRIPE_PRICE_TOK1=price_...
STRIPE_PRICE_TOK2=price_...
STRIPE_PRICE_TOK3=price_...
STRIPE_PRICE_TOK4=price_...
STRIPE_PRICE_TOK8=price_...
STRIPE_PRICE_TOK12=price_...
STRIPE_PRICE_TOK16=price_...
STRIPE_PRICE_TOK20=price_...
========================================
```

5. **Copy the entire block** (from `STRIPE_PRICE_BRONZE=` through
   `STRIPE_PRICE_TOK20=`).
6. Open your `.env` file again and paste those lines, replacing the empty
   values. It should look like:

```env
STRIPE_PRICE_BRONZE=price_123abc...
STRIPE_PRICE_SILVER=price_456def...
STRIPE_PRICE_GOLD=price_789ghi...
STRIPE_PRICE_TOK1=price_...
STRIPE_PRICE_TOK2=price_...
STRIPE_PRICE_TOK3=price_...
STRIPE_PRICE_TOK4=price_...
STRIPE_PRICE_TOK8=price_...
STRIPE_PRICE_TOK12=price_...
STRIPE_PRICE_TOK16=price_...
STRIPE_PRICE_TOK20=price_...
```

7. Save the `.env` file.

> You can verify the prices were created by going to the Stripe Dashboard →
> **Product catalog** (make sure Test Mode is on).

---

## Step 6: Set Up Webhooks

Webhooks are how Stripe tells your game server "a payment happened." Without
webhooks, a player could pay Stripe but never receive their tokens or Elite
status in the game.

Because your game runs on your own computer (`http://localhost:3000`), Stripe
cannot reach it directly. You need a tool called **ngrok** to create a public
tunnel that forwards Stripe's webhooks to your local server.

### 6a. Install ngrok

1. Go to **https://ngrok.com/download** and download ngrok for Windows.
2. Create a free account at ngrok.com if prompted.
3. Install ngrok and make sure the `ngrok` command works in your terminal
   (type `ngrok version` to check).

### 6b. Start the Game Server

1. In your project folder, start the game server:

```powershell
node server.js
```

2. Make sure the server starts without errors and says it is running on port
   3000.
3. Keep this terminal window open — the server must keep running.

### 6c. Start ngrok

1. Open a **second** terminal window (do not close the first one).
2. Run this command:

```powershell
ngrok http 3000
```

3. ngrok will print a public URL, something like:
   `https://a1b2c3d4.ngrok-free.app`
4. Keep this terminal window open too.

### 6d. Register the Webhook Endpoint in Stripe

1. In the Stripe Dashboard, go to **Developers → Webhooks** (left sidebar).
2. Click **Add endpoint** (or **+ Add endpoint**).
3. In the **Endpoint URL** field, enter:

```
https://a1b2c3d4.ngrok-free.app/api/payments/webhook
```

Replace `a1b2c3d4.ngrok-free.app` with the **actual URL ngrok gave you**.

4. Under **Select events to send**, choose **exactly these events**:
   - [x] `checkout.session.completed`
   - [x] `customer.subscription.created`
   - [x] `customer.subscription.deleted`
   - [x] `invoice.paid`
   - [x] `invoice.payment_failed`
   - [x] `charge.refunded`

5. Click **Add endpoint**.

### 6e. Get the Webhook Signing Secret

1. After creating the endpoint, click on it in the list to open its details
   page.
2. Click **Signing secret** → **Reveal**.
3. Copy the value (it starts with `whsec_`).
4. Open your `.env` file and paste it:

```env
STRIPE_WEBHOOK_SECRET=whsec_XXXXXXXXXXXXXXXX
```

5. Save the `.env` file.
6. **Restart the game server** (stop it with Ctrl+C, then run
   `node server.js` again) so it picks up the new `.env` values.

---

## Step 7: Test with Stripe Test Cards

Stripe provides special fake card numbers that always work in Test Mode. Use
these to verify your game's payment flow without spending real money.

| Card number | What happens | Use it to test |
|-------------|--------------|----------------|
| `4242 4242 4242 4242` | Payment succeeds | A normal successful purchase |
| `4000 0000 0000 0002` | Card is declined | What happens when a payment fails |
| `4000 0025 0000 3155` | Requires 3D Secure | A payment that needs extra authentication |

For all test cards, use **any future expiration date** (e.g., 12/30), **any**
3-digit CVC, and **any** ZIP code.

### 7a. Buy a Token Bundle

1. Open your web browser and go to **http://localhost:3000**
2. Log in or create an account.
3. Click the **Market** tab in the bottom navigation (the diamond 💎 icon).
4. Click the **Tokens** sub-tab.
5. Click **Buy** on any bundle (e.g., "4 Tokens ($20)").
6. A Stripe Checkout page opens in a new browser tab.
7. Enter test card `4242 4242 4242 4242`, any future expiry, any CVC.
8. Complete the purchase.
9. You should be redirected back to the game's Market tab.
10. Your token balance should have increased.

### 7b. Subscribe to Elite

1. In the Market tab, click the **Subscriptions** sub-tab.
2. Click **Subscribe** on Bronze ($5/month), Silver ($10/month), or Gold
   ($20/month).
3. Complete the checkout with test card `4242 4242 4242 4242`.
4. Your Elite status should activate. Check the **Overview** sub-tab — it
   should show your tier and days remaining.

### 7c. Test a Declined Card

1. Try to buy something with card `4000 0000 0000 0002`.
2. Stripe will decline the payment.
3. The game should show an error message and **not** grant any tokens or
   Elite status.

---

## Step 8: Sandbox Testing Checklist

Use this checklist to make sure everything is wired up correctly before you
consider the payment system ready:

```
[ ] Server starts without errors
[ ] Market tab appears for all players (including new accounts)
[ ] .env has STRIPE_SECRET_KEY filled in
[ ] .env has all 11 STRIPE_PRICE_* variables filled in
[ ] .env has STRIPE_WEBHOOK_SECRET filled in
[ ] ngrok is running and forwarding port 3000
[ ] Stripe webhook endpoint is registered with all 6 required events
[ ] Buying a token bundle grants the correct number of tokens
[ ] Buying a bundle with free tokens (e.g., tok4 = 4 + 1 free) grants the bonus
[ ] Subscribing to Bronze grants 30 days Elite
[ ] Subscribing to Silver grants 30 days Elite + 2 tokens
[ ] Subscribing to Gold grants 30 days Elite + 6 tokens + keys/chests
[ ] Declined card (4000 0000 0000 0002) shows an error and grants nothing
[ ] Token spend actions deduct exactly 1 token and apply the effect
[ ] Market status API returns correct data (GET /api/market/status)
[ ] Webhook endpoint receives events (check Stripe Dashboard → Webhooks →
    delivery attempts)
[ ] Duplicate webhook delivery does not double-grant (idempotency)
[ ] lifetimeSpendUsd is visible to the account owner but NOT to other players
[ ] Admin can grant tokens and Elite days via /api/admin/market/grant
[ ] Uploaded icons are rejected if larger than 5 MB or not PNG/JPG/GIF
[ ] Non-Elite players cannot edit cosmetics (controls are disabled)
```

---

## Step 9: What Each Part Does (Plain English)

| File or Route | What It Does |
|---------------|--------------|
| `.env` | Stores your Stripe secret key, webhook secret, and price IDs. Never share this file. |
| `scripts/stripe-setup.js` | Creates Stripe products and prices, then prints the IDs to copy into `.env`. |
| `POST /api/market/checkout` | Creates a Stripe Checkout session when a player clicks Buy or Subscribe. |
| `POST /api/payments/webhook` | Receives notifications from Stripe when a payment succeeds, fails, or is refunded. Verifies the signature so only real Stripe webhooks are accepted. |
| `GET /api/market/status` | Returns the player's token balance, Elite status, days remaining, and lifetime spend. |
| `GET /api/market/return` | The page Stripe redirects to after checkout. The game refreshes state here. |
| `POST /api/market/cancel-sub` | Cancels the active subscription. Elite stays active until the paid-for expiry. |
| `POST /api/market/cosmetics` | Saves Elite cosmetic preferences (name font, colors, icons, theme). Only works when Elite is active. |
| `POST /api/market/upload` | Uploads custom military unit icons, ruler image, or flag (max 5 MB, PNG/JPG/GIF). Elite only. |
| `POST /api/admin/market/grant` | Admin tool to manually grant tokens or Elite days to any player. |
| `GET /api/admin/market/log` | Admin view of all payment transactions (audit log). |
| `GET /api/admin/market/accounts` | Admin table showing all players' token balances, Elite tiers, and lifetime spend. |
| `saves/db/market.json` | The audit database — every purchase, grant, spend, and refund is logged here. |
| `saves/uploads/` | Folder where uploaded Elite icons are stored. |

---

## Step 10: Troubleshooting

| Problem | Likely Cause | Fix |
|---------|-------------|-----|
| "payments unavailable" or checkout fails | Missing/empty `STRIPE_PRICE_*` or `STRIPE_SECRET_KEY` in `.env` | Fill in all values, restart the server |
| Purchase completes but nothing granted | Webhook not reaching the game | Check ngrok is running, check the webhook URL in Stripe Dashboard, check Stripe Dashboard → Webhooks → delivery attempts for errors |
| Webhook "invalid signature" | Wrong `STRIPE_WEBHOOK_SECRET` | Re-copy the signing secret from the Stripe webhook endpoint page, restart the server |
| Test card works but live card fails | Using test prices in live mode (or vice versa) | Make sure you're in Test Mode and using test price IDs |
| Gold subscription doesn't give keys/chests | Gold streak reset (>31-day gap) or invoice is Silver/Bronze | Check the Admin → Market page for `goldStreakMonths` and `lastGoldInvoiceAt` |
| Icons fail to upload | File > 5 MB, wrong format, or not Elite-active | Use a smaller PNG/JPG/GIF file, confirm Elite status in Market tab |
| Server won't start after editing `.env` | Syntax error in `.env` | Make sure there are no spaces around the `=` sign, no quotes needed |

---

## Step 11: Going Live (Real Money)

When you are ready to accept real money:

1. Activate your Stripe account for Live Mode (add bank details and business
   info in the Stripe Dashboard).
2. Switch the Stripe Dashboard to **Live mode** (top-right toggle).
3. Run `node scripts/stripe-setup.js` again to create live prices. Paste the
   new `STRIPE_PRICE_*` values into `.env`.
4. Replace `STRIPE_SECRET_KEY` with the live key (`sk_live_...`).
5. Deploy your game with a real domain and HTTPS (Stripe requires HTTPS for
   live webhooks).
6. Create a **production** webhook endpoint at
   `https://yourdomain.com/api/payments/webhook` with the same 6 events. Put
   its `whsec_...` into `STRIPE_WEBHOOK_SECRET`.
7. Verify `.env` is not committed to git (`git status` should show it as
   ignored).
8. Test end-to-end with a real card and a small amount (e.g., $5 for 1
   token).
9. Refund the test charge and confirm the reversal works.

---

## Where State Lives

- **Account monetary data** (tokens, Elite status, lifetime spend, etc.):
  `saves/db/accounts.json`
- **Payment audit log** (every purchase, grant, refund):
  `saves/db/market.json`
- **Uploaded Elite icons**: `saves/uploads/<accountId>/`
- Back up the entire `saves/` folder regularly — it is your complete
  financial record.

---

## If Something Is Broken

If you followed all the steps and something still doesn't work:

1. Check the server terminal for error messages.
2. Check the browser's developer console (F12 → Console tab) for frontend
   errors.
3. Check the Stripe Dashboard → Developers → Webhooks → your endpoint →
   delivery attempts to see if Stripe is successfully sending webhooks.
4. Verify all `.env` values are present and there are no typos.
