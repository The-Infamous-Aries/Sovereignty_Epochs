# Known test failures — full suite (2026-12-14)

Baseline captured by `npm test` after persistence Phase 7/8 completed.

Totals: 399 tests, 353 pass, **46 fail**, 0 cancelled / skipped / todo. `npm run check` passes (251 files).

All 46 failures are pre-existing spec failures in the currency / Stripe / tax-routing workstreams — several test names are explicitly marked `[FAILS before task …]`. The implicated modules (`server/world-currency.js`, `server/world-building.js`, `server/payments/stripe-api.js`) are unmodified vs HEAD. None are in the persistence path (`tests/persistence-bridge.test.js` passes 13/13; settings/flag persistence tests pass).

## How to use this list

- Reproduce one group: `node --test tests/<file>.test.js`
- Fix group-by-group (suggested order at the bottom); re-run `npm test` and update the totals here.
- When a group reaches 0 failures, delete its section and update the summary table.

## Summary by file

| File | Failures |
| --- | ---: |
| `tests/world-payment-core.test.js` | 11 |
| `tests/world-currency.test.js` | 8 |
| `tests/currency-invest-pressure.test.js` | 6 |
| `tests/stripe-api.test.js` | 6 |
| `tests/world-currency-prices.test.js` | 4 |
| `tests/world-dominance.test.js` | 4 |
| `tests/currency-migration.test.js` | 2 |
| `tests/world-multicurrency-actions.test.js` | 2 |
| `tests/world-tax-routing.test.js` | 2 |
| `tests/world-smoke.test.js` | 1 |
| **Total** | **46** |

## Common patterns (read first)

- **Legacy currency keys**: most failures use pre-redesign keys (`aurel`, `krona`, `velt`) and old rate semantics (100-base rates, `rates` buckets on the bank object). Current code uses `epoch` / `imperium` / `accord` / `aegis` / `demesne` with ×1000 rates. Many `undefined` reads are tests reading `bank.rates.krona`, `spendingByCurrency.krona`, `dominantTurns[krona]`, etc. Decide per group whether the test or the implementation is the source of truth, then align the other side.
- **Stripe export shape**: tests expect `S.verifyWebhookSignature`, `a.request`, `api.requireConfig`. `server/payments/stripe-api.js` defines `StripeApi.verifyWebhookSignature` (line 310) and `StripeApi.prototype._requireConfig` (line 113) — export/prefix mismatch.
- **Stub harness gaps**: `world-tax-routing` drives `BuildingManager.develop` with a stub world that lacks `tutorialTaskProgress` (called unconditionally at `server/world-building.js:334`).

---

## `tests/world-payment-core.test.js` (11)

Issues 1–11 are `World.prototype` payment-core units (Req 3.1–3.3) driven through minimal harnesses. Locations are test-definition lines.

1. **unit: balanceFor converts foreign points at live rate (1 point = rate aurel)** — `tests/world-payment-core.test.js:167` — `AssertionError: 1800 !== 1850`
2. **unit: balanceFor counts currencyBalances.aurel 1:1 with money (client contract)** — `:177` — `5100 !== 150`
3. **unit: affordabilityMulti accepts cost equal to total value and rejects one more** — `:191` — `false !== true`
4. **unit: affordabilityMulti accepts a krona-only nation with zero money** — `:198` — `false !== true`
5. **unit: payMulti spends n.money before foreign balances** — `:207` — `3 !== 4`
6. **unit: payMulti spends foreign balances in descending live-rate order** — `:216` — `low-rate velt must not be touched while krona covers: 1 !== 5`
7. **unit: payMulti drains exactly to zero at the affordability boundary** — `:233` — `false !== true`
8. **unit: creditMulti converts aurel to the primary currency at the live rate, floored** — `:250` — `10 !== 5`
9. **unit: creditMulti credits aurel balance 1:1 for an aurel-primary nation with currencyBalances** — `:261` — `10 !== 60`
10. **property 1: payment core value conservation** — `:271` — `balanceFor must equal money + sum(balance*rate) [got=471706 want=468946]`
11. **property 2: payMulti atomicity on failure** — `:322` — `balanceFor must be unchanged after failed payment: 370584 !== 385534`

## `tests/world-currency.test.js` (8)

CurrencyManager `updateRates` / spending / clamps (Req 1.1).

12. **unit: single updateRates with 5 krona nations and 1e6 circulation** — `tests/world-currency.test.js:112` — `75 !== 112`
13. **unit: rate clamps at maxRate 400 under extreme upward factors** — `:129` — `rate should not be clamped` (actual `false`)
14. **unit: rate clamps at minRate 25 under extreme downward factors** — `:147` — `TypeError: Cannot read properties of undefined (reading 'rate')`
15. **unit: recent spending decays 10% per update and drags the rate down** — `:175` — `undefined !== 1000000`
16. **unit: spending factor clamps at 0.5 for extreme recent spending** — `:207` — `undefined !== 9000000`
17. **unit: recordSpending accumulates and ignores invalid input** — `:220` — `undefined !== 150`
18. **unit: more nations on a currency raises its usage factor and rate** — `:235` — `undefined !== 75`
19. **property: high-usage currency compounds upward while below the cap** — `:346` — `high-usage currency must compound up (prev=100 rate=undefined)`

## `tests/currency-invest-pressure.test.js` (6)

`CurrencyManager.addInvestPressure` / `expireInvestBuckets` (method exists at `server/world-currency.js:275`; tests fail because the bank state's `investPressure.<key>` bucket is never created/read as expected).

20. **unit 1: addInvestPressure on empty state creates bucket and sets sumNet** — `tests/currency-invest-pressure.test.js:22` — `investPressure.aurel must be initialized` (actual `undefined`)
21. **unit 2: two calls for same turn merge into one bucket** — `:32` — `TypeError: Cannot read properties of undefined (reading 'buckets')`
22. **unit 3: different turns produce separate buckets with correct sumNet** — `:41` — same `buckets` TypeError
23. **unit 4: expireInvestBuckets removes old entries, keeps new, updates sumNet** — `:49` — same `buckets` TypeError
24. **unit 5: boundary — distance 71 survives, distance 72 expires** — `:59` — same `buckets` TypeError
25. **unit 6: buy 1000 then sell 500 same turn gives net=-500 single bucket** — `:69` — same `buckets` TypeError

## `tests/stripe-api.test.js` (6)

26. **requireConfig names missing keys, never values** — `tests/stripe-api.test.js:27` — `TypeError: api.requireConfig is not a function` (impl exposes `_requireConfig`, `server/payments/stripe-api.js:113`)
27. **webhook signature vector: valid HMAC verifies** — `:47` — `TypeError: S.verifyWebhookSignature is not a function` (impl assigns it at `server/payments/stripe-api.js:310`; check module export shape the test imports)
28. **webhook signature: tampering rejected** — `:60` — same `S.verifyWebhookSignature` TypeError
29. **webhook signature: stale timestamp rejected (clock skew > 5 min)** — `:73` — same `S.verifyWebhookSignature` TypeError
30. **request retries on 5xx/429, never on 4xx, typed errors** — `:94` — `TypeError: a.request is not a function`
31. **createCheckoutSession assembles the Stripe form** — `:133` — body missing `allow_promotion_codes=false`

## `tests/world-currency-prices.test.js` (4)

Price factor is 2 where tests expect 0.5 for a `krona` nation at rate 200_000 — same legacy-key/factor-direction mismatch.

32. **unit 1: krona nation (rate 200) pays half the aurel base cost** — `tests/world-currency-prices.test.js:138` — `krona factor should be 0.5 at rate 200_000: 2 !== 0.5`
33. **unit 3: cost is clamped at factor 0.5 (rate 400) and factor 2.0 (rate 25)** — `:190` — `krona at rate 400000: factor should be 0.5: 2 !== 0.5`
34. **unit 4: lottery pool delta uses factored preTaxPrice** — `:221` — `factored lottery delta for krona should be 50: 200 !== 50`
35. **unit 5: krona nation (rate 200) gets half the aurel sell proceeds** — `:248` — `krona factor must be 0.5 at rate 200_000: 2 !== 0.5`

## `tests/world-dominance.test.js` (4)

Dominance decay counters (Req 2.1–2.3); krona rate/counter read back `undefined` / `0`.

36. **unit: 10 nations, 8 on krona (80%) - one decay applied by turn 3** — `tests/world-dominance.test.js:116` — `turn 1: before the 3rd dominant turn krona must follow standard factors only: undefined !== 114`
37. **unit: 12 consecutive dominant turns compound to <= initial x 0.85^4, never below 25** — `:184` — `rate=undefined, bound=52.20062499999999`
38. **unit: share below 75% resets the counter and delays the next decay by 3 fresh turns** — `:228` — `after 2 dominant turns the counter must be 2: 0 !== 2`
39. **unit: 9/9 nations (100%) on one currency decay; 0 nations update safely** — `:296` — `turn 3 must apply the 0.85 decay (rate=undefined, expected <= 146)`

## `tests/currency-migration.test.js` (2)

40. **migration: varied rates aurel=150 velt=25 … become ×1000 each** — `tests/currency-migration.test.js:101` — `epoch: expected NaN, got 100000`
41. **floor=1: CurrencyManager default minRate must be 1, not 25** — `:161` — `Default minRate must be 1 after task 1.2. Got 2.`

## `tests/world-multicurrency-actions.test.js` (2)

42. **test-1 [FAIL before 9.2]: lotteryPurchase — krona-only nation (money=0, krona=600→120k aurel) should succeed but FAILS (uses legacy affordability)** — `tests/world-multicurrency-actions.test.js:277` — `Error: Insufficient funds` at `server/world-lottery.js:193`
43. **test-8 [PASS — already rewired 5.3]: worldBankLoan — nation with money=0 takes $250k loan; proceeds go to currencyBalances[primary]** — `:530` — `proceeds must land in currencyBalances.krona as 1250 (got 2500)`

## `tests/world-tax-routing.test.js` (2)

Both fail in the stub harness before reaching pool assertions: `BuildingManager.develop` calls `world.tutorialTaskProgress(...)` (`server/world-building.js:334`) which the stub world does not define. Fix the harness (add a no-op/stub `tutorialTaskProgress`) or guard the call site; then re-check the underlying task-7.2 pool assertions.

44. **unit 2: infra purchase server-side — pool MUST increase by floor(taxAmount) [FAILS before task 7.2]** — `tests/world-tax-routing.test.js:285` — `TypeError: world.tutorialTaskProgress is not a function`
45. **property 12: for any land/infra purchase, pool increases by exactly floor(taxAmount); never negative; total = sum of contributions [FAILS before task 7.2]** — `:363` — same TypeError

## `tests/world-smoke.test.js` (1)

46. **smoke: 15 turns — rates move, loans amortize, pool never 0, taxes flow, dominance fires** — `tests/world-smoke.test.js:158` — `Assertion 6 FAILED: krona dominantTurns must be 15 (got undefined)` (`:283`)

---

## Suggested fix order

1. **Harness-only fix (fast)**: #44–45 — stub `tutorialTaskProgress` in `world-tax-routing`, then surface the real task-7.2 assertions.
2. **Stripe export shape**: #26–31 — align `stripe-api.js` exports (`requireConfig`, `verifyWebhookSignature`, `request`) with the test imports; smallest API surface, self-contained file.
3. **Stripe form**: #31 — add `allow_promotion_codes=false` to checkout form assembly.
4. **Decide currency-key source of truth** (legacy `aurel/krona/velt` at 100-base vs current `epoch/…` at ×1000), then work through #12–19, #32–39, #46 and #40–41 as one coherent migration instead of patching rates test-by-test.
5. **Payment core**: #1–11 — `balanceFor` / `affordabilityMulti` / `payMulti` / `creditMulti` semantics in `server/world.js`, including the `aurel` 1:1 contract.
6. **Invest pressure + multicurrency actions**: #20–25, #42–43 — `addInvestPressure` bucket creation on empty bank state; `lotteryPurchase` multi-currency affordability; `worldBankLoan` proceeds conversion.
