# Requirements Document

## Introduction

Sovereignty Epochs is a Node.js multiplayer nation simulation game. This feature adds a real-money monetization layer: a Market/Donation tab, three auto-renewing Elite Status subscription tiers (Bronze/Silver/Gold) processed via Stripe, a purchasable in-game Token currency with bundle bonuses and a cumulative free-token rule, twenty-two token-spend actions, Elite-gated cosmetic privileges (custom fonts/colors, icon uploads, themes), and a market transaction audit database. All monetary state (token balance, Elite status, tenure, Gold streak, lifetime spend) lives on the account record; all purchases are logged for audit and idempotency.

## Glossary

- **Market System**: The server-side subsystem handling Stripe payments, subscriptions, token purchases, token spending, and Elite status.
- **Account**: A registered player record in world.state.accounts, persisted via the accounts database.
- **Stripe**: The third-party payment processor integrated via REST API and webhooks.
- **Elite Status**: A paid account state granting cosmetic privileges, granted in 30-day increments from subscriptions or token redemption.
- **Elite Tenure**: Accumulated active Elite days, displayed in years/months.
- **Token**: An in-game spendable currency purchased with real money; 1 token = 1 spend action.
- **Purchased Counter**: The lifetime count of tokens bought with real money (subscription-granted and free tokens excluded).
- **Gold Streak**: The count of consecutive Gold subscription months; governs monthly key/chest grants.
- **Key**: An equipment key item (key1–key4) stored on nation.equipment.keys.
- **Chest**: An equipment chest item (chest1–chest4) stored on nation.equipment.chests.
- **Raw Resource**: A mineral at the raw stage (steel/bronze/lead/aluminum/copper/uranium/gasoline).
- **Manufactured Resource**: A mineral at the manufactured stage (1 manufactured = 16 raw in the 2:1 four-stage chain).
- **Market Transaction Database**: The JSON database at saves/db/market.json logging all purchases, grants, and Stripe event IDs.
- **Grace Period**: The 7 days after Elite expiry during which other players still see the owner's Elite cosmetics.
- **Lifetime Spend**: The total USD amount a account has paid, visible only to the owner and admins.

## Requirements

### Requirement 1: Payment Processing (Stripe Integration)

**User Story:** As a player, I want to purchase subscriptions and tokens with a credit card, so that I can support the game and gain Elite privileges.

#### Acceptance Criteria

1. WHEN a player submits a payment request with a product selection and payment method, THE Market System SHALL create and process it via the Stripe REST API using Node native fetch with the STRIPE_SECRET_KEY from .env, completing each Stripe API call within 10 seconds or aborting that call and reporting a payment error to the player after at most 3 attempts per request.
2. WHEN Stripe sends a webhook to the game's endpoint, THE Market System SHALL verify the webhook signature using STRIPE_WEBHOOK_SECRET before processing the event, and SHALL respond to the webhook request within 10 seconds of receipt.
3. WHEN a webhook signature verification fails, THEN THE Market System SHALL reject the event, log the rejection with the rejection reason, and make no changes to account, token, or Elite subscription state.
4. WHEN a Stripe event is received more than once, THE Market System SHALL process it exactly once, using the Stripe event ID recorded in the Market Transaction Database for idempotency, and SHALL return the same success indication for the duplicate as for the original processing without applying the grant, charge, or reversal a second time.
5. WHEN a webhook event type is not one of the payment or refund event types the Market System handles, THEN THE Market System SHALL acknowledge receipt of the event without changing any account state and log the unhandled event type.
6. WHEN a payment succeeds, THE Market System SHALL update lifetimeSpendUsd on the account by the exact paid USD amount from the Stripe payment record, and SHALL notify the player of the updated lifetime spend total within 30 seconds of the webhook confirming the payment.
7. IF a payment fails, THEN THE Market System SHALL not grant tokens or Elite time, SHALL record the failed transaction in the Market Transaction Database, and SHALL notify the player that the payment failed without retrying automatically.
8. IF a payment is fully refunded, THEN THE Market System SHALL reverse the associated grant (token amount or full remaining Elite time) and record the reversal in the Market Transaction Database; IF a payment is partially refunded, THEN THE Market System SHALL reverse the proportional share of the granted tokens and record the reversal in the Market Transaction Database.
9. IF a reversal cannot be applied because the grant is no longer fully available (for example, tokens already spent), THEN THE Market System SHALL reverse the maximum available portion, record the shortfall amount in the Market Transaction Database, and notify the player that the account carries a negative token balance for the shortfall.
10. THE Market System SHALL read all Stripe configuration (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_* price IDs) exclusively from .env, with no secrets in source code.
11. IF any required Stripe configuration key (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, or a STRIPE_PRICE_* key needed for a requested product) is missing or empty in .env, THEN THE Market System SHALL refuse to start the affected payment or webhook processing, log an error indicating which key is missing, and expose no secret values in the log.
12. IF the Stripe API is unreachable (connection error or timeout) during payment creation, THEN THE Market System SHALL report a service-unavailable error to the player within 15 seconds, keep the player's account and balance unchanged, and allow the player to retry the payment manually.

### Requirement 2: Subscription Tiers and Auto-Renewal

**User Story:** As a player, I want to subscribe to an Elite tier that renews monthly, so that my Elite Status and perks continue without manual repurchase.

#### Acceptance Criteria

1. WHEN a player completes payment for a Bronze subscription ($5/month), THE Market System SHALL grant exactly 30 days (2,592,000 seconds) of Elite Status, added to the current expiry date per criterion 4.
2. WHEN a player completes payment for a Silver subscription ($10/month), THE Market System SHALL grant exactly 30 days of Elite Status plus exactly 1 Token, added per criterion 4, and SHALL NOT increment the Purchased Counter for the Token.
3. WHEN a player completes payment for a Gold subscription ($20/month), THE Market System SHALL grant exactly 30 days of Elite Status, exactly 3 Tokens, and key and chest grants governed by the Gold Streak rules in Requirement 3 (N of each key type and N of each chest type, capped at 24), and SHALL NOT increment the Purchased Counter for the Tokens, keys, or chests.
4. WHEN a subscription payment is processed, THE Market System SHALL set the new Elite expiry to (a) the current expiry date plus 30 days per paid month if Elite Status is active at payment time, or (b) the payment processing date plus 30 days per paid month if Elite Status is already expired or the player has no Elite Status, and THE Market System SHALL record the new expiry within 60 seconds of payment confirmation.
5. WHEN a player cancels a subscription, THE Market System SHALL (a) make no change to the current Elite expiry date, (b) keep all perks active until that expiry date, and (c) take no removal action before the expiry date passes; upon the expiry date passing, THE Market System SHALL remove Elite Status and its perks at the first status evaluation following expiry.
6. WHEN Silver or Gold subscription Tokens, keys, or chests are granted, THE Market System SHALL NOT increment the Purchased Counter.
7. IF a subscription renewal payment fails, THEN THE Market System SHALL follow Stripe's retry schedule (up to 3 retries), and if the payment is still unsuccessful after the final retry, THE Market System SHALL cancel the subscription, leave Elite Status active until the existing paid-for expiry date, and notify the player with a message indicating the failed payment and the resulting expiry date.
8. IF the Market System receives more than one successful subscription payment event for the same player and the same billing period, THEN THE Market System SHALL apply the Elite extension and tier grants exactly once per successful payment and SHALL NOT apply duplicate grants for a single processed charge.
9. WHEN a player changes subscription tier (e.g., Bronze to Gold) and completes the first payment at the new tier, THE Market System SHALL apply the new tier's grant amounts from that payment onward and SHALL NOT retroactively adjust grants from previously completed payments at the prior tier.

### Requirement 3: Gold Streak Mechanics

**User Story:** As a Gold subscriber, I want my consecutive months to increase my monthly key and chest grants, so that loyalty is rewarded.

#### Acceptance Criteria

1. WHEN a Gold month is paid, THE Market System SHALL increment the Gold Streak by 1 before computing that month's grants, and the Gold Streak for that month shall equal the count of consecutive paid Gold months since the last reset.
2. WHEN the Gold Streak for a paid month is N (where N is between 1 and 24 inclusive), THE Market System SHALL grant exactly N of each key type (key1, key2, key3, key4) and exactly N of each chest type (chest1, chest2, chest3, chest4) for that month.
3. WHEN the Gold Streak for a paid month is N where N is greater than 24, THE Market System SHALL grant exactly 24 of each key type and exactly 24 of each chest type for that month.
4. WHEN the Gold Streak has reached 24, THE Market System SHALL grant exactly 24 of each key type and 24 of each chest type for every subsequent consecutive paid Gold month, provided no gap greater than 31 days occurs between Gold invoices.
5. WHEN more than 31 consecutive days have elapsed since the most recent paid Gold invoice and a new Gold invoice is paid, THE Market System SHALL reset the Gold Streak to 0 before processing the new payment, so the new payment starts the streak at 1.
6. WHEN a gap of 31 days or fewer has elapsed since the most recent paid Gold invoice and a new Gold invoice is paid, THE Market System SHALL continue the Gold Streak without reset, incrementing it by 1 for the new month.
7. WHEN the Gold Streak is reset due to a payment gap, THE Market System SHALL record the reset timestamp and use it to determine that the next paid Gold month has a Gold Streak of 1 and grants of exactly 1 of each key type and 1 of each chest type.

### Requirement 4: Token Purchases and Bonus Math

**User Story:** As a player, I want to buy tokens in bundles with free bonuses, so that larger purchases give better value.

#### Acceptance Criteria

1. WHEN a player buys the 1-token/$5, 2-token/$10, 3-token/$15, 4-token/$20, 8-token/$40, 12-token/$60, 16-token/$80, or 20-token/$100 bundle, THE Market System SHALL grant the purchased token count plus the bundle's free tokens, where free counts are: 1/$5 = +0, 2/$10 = +0, 3/$15 = +0, 4/$20 = +1 (5 total), 8/$40 = +3 (11 total), 12/$60 = +5 (17 total), 16/$80 = +7 (23 total), 20/$100 = +10 (30 total). These bundle free counts already include both the multiple-of-4 base free tokens for the purchased count and the bulk bonus for that price point, and SHALL NOT be granted a second time.
2. WHEN a single purchase totals exactly $40, $60, $80, or $100, THE Market System SHALL grant the corresponding bulk bonus of +1, +2, +3, or +5 tokens respectively, in addition to the bundle's free tokens; IF a single purchase total is any amount not equal to $40, $60, $80, or $100, THEN THE Market System SHALL grant no bulk bonus.
3. WHEN a purchase causes the lifetime Purchased Counter to cross one or more multiples of 4, THE Market System SHALL grant +1 free token per multiple crossed, immediately upon completion of that purchase. Example: a lifetime Purchased Counter of 3 followed by a 1-token purchase grants 2 tokens total (1 purchased + 1 bonus); a 4-token purchase from a lifetime counter of 1 grants 6 tokens (4 purchased + 2 bonuses for crossing 4 and 8).
4. WHEN free tokens, bulk-bonus tokens, or multiple-of-4 bonus tokens are awarded, THE Market System SHALL increment only the player's token balance and SHALL NOT increment the Purchased Counter.
5. WHEN tokens are granted by a subscription, THE Market System SHALL increment only the player's token balance and SHALL NOT increment the Purchased Counter.
6. THE Market System SHALL persist the Purchased Counter on the player's account across all purchases, across sessions, and regardless of time elapsed between purchases, such that split purchases accumulate identically to a single purchase of the same total (e.g., four separate 1-token purchases trigger the 4th-count multiple-of-4 bonus exactly at the fourth purchase).
7. WHEN the Market UI displays bundle cards, THE Market System SHALL show the current Purchased Counter value, the tokens remaining until the next multiple-of-4 bonus (0-3), and update this display within 5 seconds after a completed purchase.
8. IF a purchase payment fails or is rejected, THEN THE Market System SHALL grant no tokens, increment no counters, and display an error message indicating the payment failure, leaving the Purchased Counter and token balance unchanged.
9. IF a player attempts a purchase while a previous purchase for the same account is still processing, THEN THE Market System SHALL reject the second attempt with an error message indicating a purchase is already in progress and SHALL NOT double-grant tokens or double-increment the Purchased Counter.

### Requirement 5: Token Spend Actions

**User Story:** As a player, I want to spend tokens on powerful in-game actions, so that tokens have meaningful in-game value.

#### Acceptance Criteria

1. WHEN a player spends 1 token on any action numbered 1 through 22, THE Market System SHALL validate server-side that the account token balance is at least 1 and deduct exactly 1 token atomically within world.transact() under a unique transaction receipt.
2. IF the account token balance is below 1, THEN THE Market System SHALL reject the spend action with an error message indicating insufficient tokens, deduct nothing, and apply no action effects.
3. WHEN a player spends 1 token on action 1, THE Market System SHALL reset the Government change cooldown timer and the Religion change cooldown timer for that nation to zero, so that a Government or Religion change may be issued immediately, and SHALL change no other nation state.
4. WHEN a player spends 1 token on action 2, THE Market System SHALL reset the Wonder cooldown timer for that nation to zero, so that a Wonder may be started immediately, and SHALL change no other nation state.
5. WHEN a player spends 1 token on action 3, THE Market System SHALL add exactly $50,000,000 in-game currency to the nation's funds.
6. WHEN a player spends 1 token on action 4, 5, or 6, THE Market System SHALL add exactly 100 Land, 250 Infra, or 100 Tech respectively to the nation's current totals.
7. WHEN a player spends 1 token on action 7 and specifies one Manufactured Resource chosen from steel, bronze, lead, aluminum, copper, uranium, or gasoline, THE Market System SHALL add exactly 250 units of the chosen Manufactured Resource to the nation's resource stockpile.
8. WHEN a player spends 1 token on action 8 and specifies one Raw Resource (the raw-stage equivalent of any Manufactured Resource listed in criterion 7), THE Market System SHALL add exactly 4,000 units of the chosen Raw Resource to the nation's resource stockpile, consistent with the conversion of 250 manufactured to 4,000 raw at the 16:1 ratio.
9. WHEN a player spends 1 token on action 9, 10, 11, or 12, THE Market System SHALL add exactly 50,000 Soldiers, 10,000 Tanks, 2,500 Aircraft, or 500 Ships respectively to the nation's militaryUnits.
10. WHEN a player spends 1 token on actions 13 through 20, THE Market System SHALL add exactly 10 Key1, 7 Key2, 5 Key3, 2 Key4, 10 Chest1, 7 Chest2, 5 Chest3, or 2 Chest4 respectively to the corresponding count in nation.equipment.keys or nation.equipment.chests.
11. WHEN a player spends 1 token on action 21 and submits a new Ruler Name and Nation Name, THE Market System SHALL apply both name changes, provided the Nation Name passes the existing nation-name uniqueness checks and both names pass the existing name validation rules.
12. WHEN a player spends 1 token on action 22, THE Market System SHALL grant 30 days of Elite Status, adding 30 days to the account's current Elite remaining time (additive with any subscription time).
13. WHEN a token spend action completes, THE Market System SHALL record in the Market Transaction Database the player, the action number, the transaction receipt, and a timestamp.
14. WHEN a token spend action is dispatched with a transaction receipt that is already recorded, THE Market System SHALL return the previously recorded result and SHALL neither deduct a token nor re-apply any action effects.
15. IF a token spend action on 7, 8, or 21 is submitted with a missing or invalid resource or name choice, THEN THE Market System SHALL reject the action with an error message indicating the invalid choice, deduct no token, and apply no effects.
16. IF world.transact() fails partway through a token spend action, THEN THE Market System SHALL roll back all partial state changes for that spend, leaving token balance, resources, military units, equipment, cooldowns, and names unchanged.

### Requirement 6: Name Change Locking

**User Story:** As a player, I want ruler and nation names locked after creation, so that identity is stable and only changeable through a deliberate paid choice.

#### Acceptance Criteria

1. WHEN a player attempts to change Ruler Name or Nation Name outside the token spend action, THE NationManager (server/world-nation.js setIdentity) SHALL reject the change with an error indicating that name changes require the token spend action, while still accepting updates to capital and motto through the same path.
2. WHILE the setIdentity path is used for capital or motto updates, THE NationManager SHALL ignore and never persist any Ruler Name or Nation Name fields supplied in the same request, so that name fields cannot be modified as a side effect of a capital/motto edit.
3. WHEN a player changes names via the token action, THE Market System SHALL enforce the same text validation rules (nation name 3-60 characters, ruler name 3-60 characters) and nation-name uniqueness as the existing setIdentity path.
4. IF a submitted name fails the 3-60 character rule or the nation-name uniqueness check, THEN THE Market System SHALL reject the change, deduct no token, and return an error indicating whether the failure was a length violation or a uniqueness conflict.
5. WHEN a name change is accepted, THE Market System SHALL deduct 1 token and persist both the new Ruler Name and Nation Name atomically within world.transact(), recording the change in the Market Transaction Database.
6. WHEN a name change token is spent, THE Market System SHALL impose no additional cooldown, rate limit, or waiting period beyond the cost of spending another token, and the next name change SHALL be available immediately after another token is spent.

### Requirement 7: Elite Status Gating and Cosmetics

**User Story:** As an Elite subscriber, I want exclusive cosmetic customization visible to other players, so that Elite status is visibly prestigious.

#### Acceptance Criteria

1. WHEN an account has active Elite Status, THE Market System SHALL permit setting and storing a custom font (selection from a predefined font list) and a color (single color value, 3 to 6 hexadecimal characters) for ruler name and nation name, one custom icon per Military Unit type (soldier, tank, aircraft, ships, spies, missiles, nukes; up to 7 icons total), one Ruler Image (maximum file size 5 MB, image formats only), one custom Flag (maximum file size 5 MB, image formats only), one Elite-only game theme (selection from the Elite theme list), and one chat/forum name color (single color value, 3 to 6 hexadecimal characters).
2. WHEN an account without active Elite Status (including during the Grace Period) submits any cosmetic change, THE Market System SHALL refuse to store the cosmetic, and SHALL return to the submitting client an error message indicating that Elite Status is required, within 2 seconds of the submission.
3. WHEN rendering ruler or nation names in the top bar, chat, forum, rankings, war rosters, alliance member lists, or map tooltips, THE client SHALL display the saved Elite font and color for accounts whose cosmetics are currently served (active Elite Status or Grace Period), and SHALL render default styling for all other accounts.
4. WHEN Elite Status expires, THE Market System SHALL continue serving the account's saved cosmetics to other players via the view payload and rankings for exactly 7 days (168 consecutive hours, the Grace Period), starting from the moment of expiry.
5. WHEN the Grace Period ends, THE client SHALL render the account's ruler and nation names without Elite cosmetics (default font, default color, default icons, default flag, and default theme) within 1 hour of Grace Period expiry, and the account SHALL appear in rankings without Elite cosmetic styling.
6. WHILE an account is outside active Elite Status, THE Market System SHALL refuse all cosmetic modifications and SHALL preserve the account's previously saved cosmetic preferences unmodified, so that within 5 minutes of re-subscription all saved cosmetics are active and visible to other players again.
7. THE Market System SHALL track Elite Tenure as the accumulated count of active Elite days (excluding Grace Period days and non-subscribed days) on the account, and SHALL expose it publicly in the rankings and profile views, displayed in whole years followed by whole months (for example, "1 year 2 months"; totals under 1 month display as "0 years 0 months").

### Requirement 8: Data and Persistence

**User Story:** As the game operator, I want all monetary state persisted and auditable, so that purchases are reliable and disputes can be resolved.

#### Acceptance Criteria

1. THE AccountDatabase (core/databases/account-database.js) SHALL store, on each account record, the monetary fields: token balance (integer, minimum 0), Elite status (boolean), Elite expiry (date), Elite tenure in days (integer, minimum 0), Gold Streak (integer, minimum 0), lifetimeSpendUsd (decimal with 2 fractional digits, minimum 0.00), and the Purchased Counter (integer, minimum 0).
2. WHEN an account record created before this feature is loaded and lacks any monetary field listed in criterion 1, THEN THE AccountDatabase SHALL initialize the missing fields to their minimum values (0, false, or no expiry) without overwriting any fields that are present, before any purchase, spend, or grant is processed for that account.
3. WHEN any purchase, grant, token spend, reversal, or Stripe event is processed, THE Market Transaction Database (saves/db/market.json) SHALL log one entry containing the timestamp, account ID, action type, and quantity or USD amount, and SHALL include the Stripe event ID when the action originates from a Stripe event.
4. WHEN a transaction log entry is written, THE Market System SHALL write the entry to the Market Transaction Database before acknowledging the purchase, grant, or spend as complete to the player or to Stripe.
5. WHEN the server restarts, THE Market System SHALL restore every account's monetary state and the full market transaction history from the databases such that all fields listed in criterion 1 and all logged transactions are identical to their values before shutdown, with no loss or duplication of transactions.
6. WHEN in-game grants (resources, units, keys, chests, money) are made by token spend, THE Market System SHALL apply the grant and the token deduction together within a single world.transact() call, so that either both are applied or neither is.
7. IF a world.transact() call for a token spend fails, THEN THE Market System SHALL leave the account's token balance, the Purchased Counter, and all nation state (resources, units, keys, chests, money) unchanged and SHALL reject the spend with an error indicating the failure.

### Requirement 9: Market/Donation UI

**User Story:** As a player, I want a Market tab in the bottom navigation, so that I can manage subscriptions, buy tokens, and customize Elite cosmetics in one place.

#### Acceptance Criteria

1. THE client SHALL render a "Market" entry in the bottom navigation tabs array (ui/live/game.js) for every player, including non-subscribers, non-Elite players, and new accounts, and the Market tab SHALL remain visible at all times regardless of player state.
2. WHEN a player opens the Market tab, THE UI SHALL display an Elite status panel that shows: current Elite tier (or an explicit "Not Elite" state), integer days remaining (0 when expired), tenure badge (or an explicit "No tenure badge" state), and lifetime personal spend in USD, with each field present within 2 seconds of the tab opening.
3. WHEN a player opens the Market tab, THE UI SHALL display exactly 3 subscription cards (Bronze, Silver, Gold), each showing its price, its subscription action, and, where a subscription of that tier is active, a cancel action in place of the subscribe action.
4. WHEN a player opens the Market tab, THE UI SHALL display exactly 7 token bundle cards (4, 8, 12, 16, 20 tokens plus 1, 2, and 3 tokens); each card SHALL show the token quantity, the price, any free bonus token count (0 if none), and a cumulative progress indicator (as a percentage from 0% to 100%) toward the next free token award.
5. WHEN a player selects a token spend action, THE UI SHALL open a confirmation modal stating the token cost and the resulting token balance before dispatch; THE UI SHALL dispatch the /api/action request only after the player confirms, and IF the player cancels the modal, THEN THE UI SHALL close the modal and dispatch no request.
6. WHEN a player selects the name-change action, THE UI SHALL present a name-change modal containing exactly two text fields (ruler name, nation name), each with a maximum input length of 64 characters and a visible character counter; IF either field is empty or exceeds 64 characters, THEN THE modal SHALL block submission and indicate which field is invalid; IF the player cancels, THEN THE UI SHALL close the modal and discard all entered values.
7. WHEN an Elite player opens the cosmetics sub-tab, THE UI SHALL present pickers for name font and name color, image upload controls for military unit icons, ruler image, and flag, and an Elite-only theme picker; each image upload SHALL accept files up to 5 MB in the PNG, JPG, or GIF formats, and IF a selected file exceeds 5 MB or is an unsupported format, THEN THE UI SHALL reject the upload and display an error indicating the reason without altering the currently stored cosmetic.
8. IF a player is not Elite, THEN THE UI SHALL disable (greyed out, non-interactive) all cosmetic editing controls in the cosmetics sub-tab and display an indication that Elite status is required, while leaving the controls visible; the sub-tab SHALL remain openable by non-Elite players.
9. WHEN a subscription or token purchase action is dispatched and the Stripe Checkout session is created, THE client SHALL open the checkout page in a new browser tab and navigate the original tab to the configured return_url; IF checkout is cancelled or fails, THEN THE UI SHALL return the player to the Market tab with the purchase not applied and an indication that the purchase did not complete.
10. IF a cosmetic edit or subscription/token action request fails or times out (no response within 15 seconds), THEN THE UI SHALL display an error message indicating the failure, keep the player's prior state unchanged, and allow the player to retry the action.

### Requirement 10: Admin and Visibility Rules

**User Story:** As an admin, I want visibility into player spend and the ability to grant manually, so that I can support players and handle edge cases.

#### Acceptance Criteria

1. WHEN a user with account.isAdmin set to true views an account through the admin tab, THE admin UI SHALL display that account's lifetimeSpendUsd as a USD amount with two decimal places.
2. WHEN a non-admin player who is not the account owner views another account, THE client SHALL NOT display that account's lifetimeSpendUsd, and the account data delivered to that client SHALL NOT include the lifetimeSpendUsd field.
3. WHEN the account owner views their own profile, THE client SHALL display their own lifetimeSpendUsd as a USD amount with two decimal places.
4. WHEN a user without account.isAdmin set to true requests an /api/admin/ route, THEN the server SHALL reject the request with an error indicating insufficient permissions and SHALL NOT execute the requested admin operation.
5. WHEN an admin uses the manual grant procedure (documented in PAYMENTS-SETUP.md) with a valid target account and a grant amount of 1 to 1,000,000 tokens or 1 to 3,650 Elite days, THE Market System SHALL apply the grant within 5 seconds and record the manual grant in the Market Transaction Database.
6. IF an admin submits a manual grant with an invalid target account, a grant amount outside the allowed range, or a missing grant type, THEN THE Market System SHALL reject the grant, display an error message indicating the invalid input, and SHALL NOT modify the target account's token balance or Elite status.
7. WHEN a manual grant is recorded, THE Market Transaction Database entry SHALL include the admin's account ID, the target account ID, the grant type (tokens or Elite days), the grant amount, and the UTC timestamp of the grant.

### Requirement 11: Developer Documentation

**User Story:** As a developer, I want complete payment setup documentation, so that I can configure Stripe correctly and go live safely.

#### Acceptance Criteria

1. THE docs/DEV/PAYMENTS-SETUP.md document SHALL explain Stripe account creation and state, in one table or list, the differences between test-mode keys and live-mode keys, including that test keys are prefixed "sk_test_" / "whsec_" (test) and live keys are prefixed "sk_live_", and that live keys must never be committed to the repository.
2. THE docs/DEV/PAYMENTS-SETUP.md document SHALL include a step-by-step procedure (numbered steps, each with the exact command) for running scripts/stripe-setup.js to create products and prices, SHALL name every STRIPE_PRICE_* environment variable the script outputs, and SHALL state that each resulting price ID is copied into the matching STRIPE_PRICE_* variable in .env.
3. WHEN a developer follows the document from a fresh clone with no prior Stripe configuration, THEN the document SHALL enable that developer, using only the document and the repository, to reach a working test-mode payment configuration in a single pass, with every required .env variable (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, and all STRIPE_PRICE_* variables) assigned a value.
4. THE docs/DEV/PAYMENTS-SETUP.md document SHALL explain configuring the webhook endpoint and signing secret, SHALL state the minimum set of webhook events that must be selected for the endpoint (checkout completed, subscription created, subscription deleted, invoice paid, and payment failed), SHALL identify STRIPE_WEBHOOK_SECRET as the variable holding the signing secret, and SHALL include an ngrok setup section for local testing that specifies the ngrok command, the localhost port it must forward, and the local URL to register as the webhook endpoint.
5. THE docs/DEV/PAYMENTS-SETUP.md document SHALL list at least 3 Stripe test card numbers (including a succeeding card, a declining card, and a card that triggers 3D Secure authentication) and SHALL enumerate the subscription lifecycle events the game must handle, naming each event the system responds to.
6. THE docs/DEV/PAYMENTS-SETUP.md document SHALL document failure and refund handling, covering each of: payment failure at purchase time, webhook delivery failure, subscription lapse due to repeated payment failure (including the number of retries before lapse), and the refund flow including how Elite status or tokens are revoked on refund.
7. THE docs/DEV/PAYMENTS-SETUP.md document SHALL document a manual token/Elite grant procedure that specifies the exact admin command or operation, the input it requires, the effect on the target user's balance and Elite status, and how to verify the grant succeeded.
8. THE docs/DEV/PAYMENTS-SETUP.md document SHALL include a go-live checklist containing at least: switching STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to live keys, setting all STRIPE_PRICE_* variables to live price IDs, registering the production webhook endpoint, and a verification step to confirm a live-mode purchase completes end to end.
9. IF any step in the document references an environment variable, command, file path, or Stripe Dashboard location, THEN the document SHALL state that reference exactly as it appears in the repository or Stripe Dashboard, so that a developer following the step does not encounter an undefined variable, missing file, or non-existent menu item.
