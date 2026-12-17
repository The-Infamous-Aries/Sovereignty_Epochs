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

