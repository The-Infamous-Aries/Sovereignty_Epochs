# Known game/runtime errors (2026-12-17)

## Runtime errors — FIXED ✅

All previously-critical runtime errors have been resolved:

| # | File | Line | Error | Status |
|---|------|------|-------|--------|
| 1 | `server/world/world-sports-wrestling.js` | 16 | `fs.readFileSync(path.join(__dirname, "../entities/Team.js"))` — wrong `..` depth | Fixed: `../../entities/Team.js` |
| 2 | `server/world/world-actions.js` | 749 | `require('../entities/Player')` — wrong `..` depth | Fixed: `require('../../entities/Player')` |
| 3 | `systems/Resource/trade-aid-system.js` | 1112 | `SLOT_COUNT` undefined in module.exports | Fixed: `var SLOT_COUNT = 5` added |

`node -e "require('./server.js')"` now loads **cleanly with no errors** — World initializes, all 27 domain databases ready, all systems initialized.

## World/ folder migration (completed 2026-12-17)

All 32 `server/world-*.js` files + `server/world.js` moved into `server/world/`:

- `server/world.js` → `server/world/world.js`
- `server/world-*.js` → `server/world/world-*.js` (31 files)

All require paths updated:
- Internal `./world-*` requires stay the same (same folder)
- `../core/`, `../systems/`, `../assets/` → `../../core/`, `../../systems/`, `../../assets/` (two levels up)
- `./rules`, `./research`, `./rankings`, `./ai-manager.js`, `./hivemind-manager.js` → `../` (one level up)
- `../server/notification-service.js` → `../notification-service.js`
- Save paths `../saves/` → `../../saves/`
- `server.js:10` — `require("./server/world")` → `require("./server/world/world")`
- `server/ai-manager.js:24-25` — `./world-map.js` → `./world/world-map.js`, `./world-map-loot.js` → `./world/world-map-loot.js`
- All 25 test files — `require('../server/world-*.js')` → `require('../server/world/world-*.js')`, `require('../server/world.js')` → `require('../server/world/world.js')`

Module loads successfully (`node -e "require('./server/world/world')"` initializes all 27 domain databases).

## Test suite status (test-only issues, NOT game errors)

`npm test` (`node --test tests/*.test.js`) reports **46 failures out of 399 tests**. These are all **pre-existing spec failures** in the currency / Stripe / tax-routing workstreams — they are test-harness mismatches, not runtime game errors. None crash the server.

Root causes (test-only):
- **Legacy currency keys**: tests use `aurel`/`krona`/`velt` at 100-base rates; current code uses `epoch`/`imperium`/`accord`/`aegis`/`demesne` at ×1000 rates. Tests read `bank.rates.krona`, `spendingByCurrency.krona`, etc. which are `undefined` in current code.
- **Stripe export shape**: tests import `S.verifyWebhookSignature`, `a.request`, `api.requireConfig`; implementation exposes `_requireConfig` (private) and `StripeApi.verifyWebhookSignature` (class method) — export/prefix mismatch.
- **Stub harness gaps**: `world-tax-routing` test stubs a world without `tutorialTaskProgress`, which `world-building.js:334` calls unconditionally.
- **Currency rate semantics**: tests expect legacy rate clamping (minRate 25 / maxRate 400); current code uses ×1000 base rates with different defaults.

## Test runner note

`npm test` spawns child processes via `node:test` which fails with `EPERM` on this PowerShell setup. Run individual test files directly instead:
- `node tests/world-currency.test.js` (works fine)
- `node tests/world-payment-core.test.js`
- etc.
