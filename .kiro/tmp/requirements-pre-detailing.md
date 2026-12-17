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

1. WHEN a player submits a payment request, THE Market System SHALL create and process it via the Stripe REST API using Node native fetch with the STRIPE_SECRET_KEY from .env.
2. WHEN Stripe sends a webhook to the game's endpoint, THE Market System SHALL verify the webhook signature using STRIPE_WEBHOOK_SECRET before processing the event.
3. WHEN a webhook signature verification fails, THEN THE Market System SHALL reject the event and log the rejection.
4. WHEN a Stripe event is received more than once, THE Market System SHALL process it exactly once, using the Stripe event ID recorded in the Market Transaction Database for idempotency.
5. WHEN a payment succeeds, THE Market System SHALL update lifetimeSpendUsd on the account by the paid USD amount.
6. IF a payment fails or is refunded, THEN THE Market System SHALL reverse the associated grant (token or Elite time) and record the reversal in the Market Transaction Database.
7. THE Market System SHALL read all Stripe configuration (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_* price IDs) exclusively from .env, with no secrets in source code.

### Requirement 2: Subscription Tiers and Auto-Renewal

**User Story:** As a player, I want to subscribe to an Elite tier that renews monthly, so that my Elite Status and perks continue without manual repurchase.

#### Acceptance Criteria

1. WHEN a player subscribes to Bronze ($5/month), THE Market System SHALL grant 30 days of Elite Status per paid month.
2. WHEN a player subscribes to Silver ($10/month), THE Market System SHALL grant 30 days of Elite Status plus 1 Token per paid month.
3. WHEN a player subscribes to Gold ($20/month), THE Market System SHALL grant 30 days of Elite Status plus 3 Tokens, 1 of each key type (key1, key2, key3, key4), and 1 of each chest type (chest1, chest2, chest3, chest4) per paid month, scaled by the Gold Streak rules in Requirement 3.
4. WHEN a subscription payment is processed, THE Market System SHALL extend Elite expiry additively (buying while active extends the existing expiry rather than replacing it).
5. WHEN a player cancels a subscription, THE Market System SHALL keep Elite Status active until the already-paid-for time expires.
6. WHEN Silver or Gold subscription tokens are granted, THE Market System SHALL NOT increment the Purchased Counter.

### Requirement 3: Gold Streak Mechanics

**User Story:** As a Gold subscriber, I want my consecutive months to increase my monthly key and chest grants, so that loyalty is rewarded.

#### Acceptance Criteria

1. WHEN the Gold Streak for a paid month is N, THE Market System SHALL grant N of each key type and N of each chest type, capped at 24.
2. WHEN the Gold Streak reaches the 24 cap, THE Market System SHALL grant exactly 24 of each key and chest type for every subsequent consecutive Gold month.
3. WHEN more than 31 days pass since the last Gold invoice, THE Market System SHALL reset the Gold Streak to 0.
4. WHEN a Gold payment arrives after a streak reset, THE Market System SHALL restart the streak at 1.
5. WHEN a Gold month is paid, THE Market System SHALL increment the Gold Streak by 1 before computing that month's grants.

### Requirement 4: Token Purchases and Bonus Math

**User Story:** As a player, I want to buy tokens in bundles with free bonuses, so that larger purchases give better value.

#### Acceptance Criteria

1. WHEN a player buys the 1/$5, 2/$10, 3/$15, or 4/$20 bundle, THE Market System SHALL grant the purchased token count plus the bundle's free tokens (4/$20 = +1 free, 8/$40 = +3 free, 12/$60 = +5 free, 16/$80 = +7 free, 20/$100 = +10 free).
2. WHEN a single purchase totals $40, $60, $80, or $100, THE Market System SHALL grant an additional bulk bonus of +1, +2, +3, or +5 tokens respectively (stacked with the bundle's free tokens).
3. WHEN a purchase causes the Purchased Counter to cross a multiple of 4, THE Market System SHALL immediately grant +1 free token for each multiple crossed in that purchase.
4. WHEN free or granted tokens are awarded, THE Market System SHALL NOT count them toward the Purchased Counter.
5. WHEN tokens are granted by a subscription, THE Market System SHALL NOT count them toward the Purchased Counter.
6. THE Market System SHALL persist the Purchased Counter on the account across all purchases regardless of timing.
7. WHEN the Market UI displays bundle cards, THE Market System SHALL show the cumulative progress toward the next free token.

### Requirement 5: Token Spend Actions

**User Story:** As a player, I want to spend tokens on powerful in-game actions, so that tokens have meaningful in-game value.

#### Acceptance Criteria

1. WHEN a player spends 1 token, THE Market System SHALL validate a token balance of at least 1 server-side and deduct atomically within world.transact().
2. IF the account token balance is below 1, THEN THE Market System SHALL reject the spend action with a clear error and deduct nothing.
3. WHEN a player spends 1 token on action 1, THE Market System SHALL remove the Government and Religion change cooldowns for that nation.
4. WHEN a player spends 1 token on action 2, THE Market System SHALL remove the Wonder cooldown for that nation.
5. WHEN a player spends 1 token on action 3, THE Market System SHALL grant $50,000,000 in-game currency to the nation.
6. WHEN a player spends 1 token on action 4, 5, or 6, THE Market System SHALL grant 100 Land, 250 Infra, or 100 Tech respectively.
7. WHEN a player spends 1 token on action 7, THE Market System SHALL grant 250 of one chosen Manufactured Resource (steel, bronze, lead, aluminum, copper, uranium, or gasoline).
8. WHEN a player spends 1 token on action 8, THE Market System SHALL grant 4,000 of one chosen Raw Resource (the raw equivalent of 250 manufactured).
9. WHEN a player spends 1 token on actions 9 through 12, THE Market System SHALL grant 50,000 Soldiers, 10,000 Tanks, 2,500 Aircraft, or 500 Ships respectively.
10. WHEN a player spends 1 token on actions 13 through 20, THE Market System SHALL grant 10 Key1, 7 Key2, 5 Key3, 2 Key4, 10 Chest1, 7 Chest2, 5 Chest3, or 2 Chest4 respectively, adding to nation.equipment.keys/chests.
11. WHEN a player spends 1 token on action 21, THE Market System SHALL allow one change of Ruler Name and Nation Name, applying the existing nation-name uniqueness checks.
12. WHEN a player spends 1 token on action 22, THE Market System SHALL grant 30 days of Elite Status, stacking additively with existing Elite time.
13. WHEN a token spend action completes, THE Market System SHALL record it in the Market Transaction Database.

### Requirement 6: Name Change Locking

**User Story:** As a player, I want ruler and nation names locked after creation, so that identity is stable and only changeable through a deliberate paid choice.

#### Acceptance Criteria

1. WHEN a player attempts to change Ruler Name or Nation Name outside the token spend action, THE NationManager (server/world-nation.js setIdentity) SHALL reject the change.
2. WHEN a player changes names via the token action, THE Market System SHALL enforce the same text validation rules (nation name 3–60 characters, ruler name 3–60 characters) and nation-name uniqueness as the existing setIdentity path.
3. WHEN a name change token is spent, THE Market System SHALL have no additional cooldown beyond the cost of spending another token.

### Requirement 7: Elite Status Gating and Cosmetics

**User Story:** As an Elite subscriber, I want exclusive cosmetic customization visible to other players, so that Elite status is visibly prestigious.

#### Acceptance Criteria

1. WHEN an account has active Elite Status, THE Market System SHALL permit setting a custom font and color for ruler name and nation name, custom icons for Military Units (soldier, tank, aircraft, ships, spies, missiles, nukes), a Ruler Image, a custom Flag, an Elite-only game theme, and a chat/forum name color.
2. WHEN an account without active Elite Status submits any cosmetic change, THE Market System SHALL refuse to store the cosmetic.
3. WHEN rendering ruler or nation names, THE client (top bar, chat, forum, rankings, war rosters, alliance member lists, map tooltips) SHALL display the Elite font and color for accounts with saved Elite cosmetics.
4. WHEN Elite Status expires, THE Market System SHALL continue serving the account's saved cosmetics to other players for 7 days (Grace Period).
5. WHEN the Grace Period ends, THE client SHALL render the account's names without Elite cosmetics.
6. WHILE an account is outside active Elite Status, THE Market System SHALL refuse cosmetic modifications, while preserving saved preferences so they restore on re-subscription.
7. THE Market System SHALL track Elite Tenure (accumulated active days) on the account and expose it publicly, displayed in years and months.

### Requirement 8: Data and Persistence

**User Story:** As the game operator, I want all monetary state persisted and auditable, so that purchases are reliable and disputes can be resolved.

#### Acceptance Criteria

1. THE AccountDatabase (core/databases/account-database.js) SHALL store token balance, Elite status and expiry, Elite tenure, Gold Streak, lifetimeSpendUsd, and the Purchased Counter on the account record.
2. WHEN any purchase, grant, token spend, or Stripe event is processed, THE Market Transaction Database (saves/db/market.json) SHALL log the action with its Stripe event ID where applicable.
3. WHEN the server restarts, THE Market System SHALL restore all account monetary state and market transaction history from the databases.
4. WHEN in-game grants (resources, units, keys, chests, money) are made by token spend, THE Market System SHALL apply them through world.transact() so they are atomic with the token deduction.

### Requirement 9: Market/Donation UI

**User Story:** As a player, I want a Market tab in the bottom navigation, so that I can manage subscriptions, buy tokens, and customize Elite cosmetics in one place.

#### Acceptance Criteria

1. THE client SHALL show a "Market" bottom tab (ui/live/game.js tabs array) visible to all players.
2. WHEN a player opens the Market tab, THE UI SHALL display an Elite status panel showing tier, days remaining, tenure badge, and personal spend.
3. WHEN a player opens the Market tab, THE UI SHALL display 3 subscription cards (Bronze, Silver, Gold) with subscribe and cancel actions.
4. WHEN a player opens the Market tab, THE UI SHALL display 7 token bundle cards showing free bonuses and cumulative progress toward the next free token.
5. WHEN a player selects a token spend action, THE UI SHALL require confirmation via a modal before dispatching the /api/action request.
6. WHEN a player selects the name-change action, THE UI SHALL present a name-change modal with fields for ruler name and nation name.
7. WHEN an Elite player opens the cosmetics sub-tab, THE UI SHALL present font/color pickers for names, icon uploads for military units, ruler image, and flag, and an Elite-only theme picker.
8. WHEN a player is not Elite, THE UI SHALL disable or hide cosmetic editing controls in the cosmetics sub-tab.

### Requirement 10: Admin and Visibility Rules

**User Story:** As an admin, I want visibility into player spend and the ability to grant manually, so that I can support players and handle edge cases.

#### Acceptance Criteria

1. WHEN an admin views an account, THE admin UI SHALL display lifetimeSpendUsd for that account.
2. WHEN a non-admin player who is not the account owner views another account, THE client SHALL NOT display that account's lifetimeSpendUsd.
3. WHEN the account owner views their own profile, THE client SHALL display their own lifetimeSpendUsd.
4. WHEN an admin uses the manual grant procedure (documented in PAYMENTS-SETUP.md), THE Market System SHALL grant tokens or Elite days and record the manual grant in the Market Transaction Database.

### Requirement 11: Developer Documentation

**User Story:** As a developer, I want complete payment setup documentation, so that I can configure Stripe correctly and go live safely.

#### Acceptance Criteria

1. THE docs/DEV/PAYMENTS-SETUP.md document SHALL explain Stripe account creation and the difference between test and live keys.
2. THE docs/DEV/PAYMENTS-SETUP.md document SHALL explain running scripts/stripe-setup.js to create products and prices and writing the resulting price IDs to .env.
3. THE docs/DEV/PAYMENTS-SETUP.md document SHALL explain configuring the webhook endpoint and signing secret, including using ngrok for local testing.
4. THE docs/DEV/PAYMENTS-SETUP.md document SHALL list Stripe test cards and the subscription lifecycle events the game must handle.
5. THE docs/DEV/PAYMENTS-SETUP.md document SHALL document failure and refund handling and the manual token/Elite grant procedure.
6. THE docs/DEV/PAYMENTS-SETUP.md document SHALL include a go-live checklist.
