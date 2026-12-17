# Implementation Plan: Taxes & Bills UI

## Overview

Implement the Taxes & Bills feature in two layers: first the server-side stacking mechanics (world.js, world-actions.js, world-view.js), then the client-side UI section (nation-tab.js, game.js, CSS). Each task builds directly on the previous one so that at every checkpoint the server state, actions, view payload, and UI are all consistent.

## Tasks

- [ ] 1. Wire tax stacking in `server/world.js` `processTurn()`
  - [ ] 1.1 Replace the two auto-credit lines with the tax stacking block from the design
    - Locate `n.money += Math.floor((n.taxRevenue + n.researchIncome) * 0.3);` and `n.totalTaxEarned += Math.floor(n.taxRevenue * 0.3);` inside the per-nation turn loop in `server/world.js`
    - Delete both lines and insert the tax stacking block: accumulate into `n.stackedTaxes`, increment `n.stackedTaxesTurns`, and apply `WorldBankSystem` interest + lottery credit when `stackedTaxesTurns >= 12`
    - Use `|| 0` defaults for all new fields to handle existing nation objects with no initial values
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [ ]* 1.2 Write property tests for tax stacking (Properties 1 & 2)
    - **Property 1: Tax stacking accumulates exactly `floor((T+R)*0.3)` per turn**
    - **Validates: Requirements 1.1, 1.2**
    - **Property 2: No interest applied below TAX_STACK_THRESHOLD (12 turns)**
    - **Validates: Requirements 1.3**
    - Use `fc.record({ taxRevenue: fc.nat(), researchIncome: fc.nat(), stackedTaxes: fc.nat(), stackedTaxesTurns: fc.integer({min:0,max:11}) })` as generator
    - Run via `node:test` with `fast-check`; minimum 100 iterations per property

- [ ] 2. Wire bill stacking in `server/world.js` `processTurn()`
  - [ ] 2.1 Replace the two-line afford/pay block with the bill stacking block from the design
    - Locate `n.militaryMaintenanceDeficit = this.affordability(n, costs).length > 0;` and `if (!n.militaryMaintenanceDeficit) this.pay(n, costs);` in the same per-nation turn loop
    - Replace with the full bill stacking block: pay when affordable, otherwise accumulate into `n.stackedBills`, increment `n.stackedBillsTurns`, apply `WorldBankSystem` interest + lottery credit when `stackedBillsTurns >= 24`, clear deficit flag and reset turns when `stackedBills === 0`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_
  - [ ]* 2.2 Write property tests for bill stacking (Properties 4 & 6)
    - **Property 4: Bill stacking accumulates and sets deficit for insolvent nations**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.7**
    - **Property 6: processAutoRepayments is unaffected by tax/bill stacking**
    - **Validates: Requirements 2.9**
    - Use generators from the design's Testing Strategy table for Properties 4 and 6
    - Run via `node:test` with `fast-check`; minimum 100 iterations per property

- [ ] 3. Checkpoint — Ensure server stacking logic is correct
  - Ensure all stacking tests pass, ask the user if questions arise.

- [ ] 4. Add `collectTaxes` and `payBills` server actions in `server/world-actions.js`
  - [ ] 4.1 Add `collectTaxes` case block in `runAction()` switch
    - Append before the `default` fall-through
    - Use `check(stacked > 0, "No taxes to collect")` for validation
    - Credit `n.money`, update `n.totalTaxEarned`, reset `n.stackedTaxes`, `n.stackedTaxesTurns`, `n.lastTaxInterestRate` to 0
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ] 4.2 Add `payBills` case block in `runAction()` switch
    - Append immediately after the `collectTaxes` case
    - Use `check(stackedDue > 0 || n.militaryMaintenanceDeficit, "No bills due")` and `check(n.money >= stackedDue, "Insufficient funds to pay bills")` for validation
    - Debit `n.money`, reset `n.stackedBills`, `n.stackedBillsTurns`, `n.lastBillInterestRate` to 0, set `n.militaryMaintenanceDeficit = false`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [ ]* 4.3 Write property tests for actions (Properties 3 & 5)
    - **Property 3: collectTaxes round-trip resets stacks and credits money exactly**
    - **Validates: Requirements 3.2, 3.3, 3.4**
    - **Property 5: payBills round-trip resets stacks, clears deficit, and debits money exactly**
    - **Validates: Requirements 4.3, 4.4, 4.5**
    - Use generators from the design's Testing Strategy table for Properties 3 and 5
    - Run via `node:test` with `fast-check`; minimum 100 iterations per property
  - [ ]* 4.4 Write unit tests for action error cases
    - `collectTaxes` with `stackedTaxes = 0` throws `"No taxes to collect"`
    - `payBills` with no bills and no deficit throws `"No bills due"`
    - `payBills` with `n.money < stackedBills` throws `"Insufficient funds to pay bills"`
    - _Requirements: 3.1, 4.1, 4.2_

- [ ] 5. Extend the view payload in `server/world-view.js`
  - [ ] 5.1 Add all new fields to the existing `upkeep:` block
    - Add stacking fields: `stackedTaxes`, `stackedTaxesTurns`, `lastTaxInterestRate`, `stackedBills`, `stackedBillsTurns`, `lastBillInterestRate`, `militaryMaintenanceDeficit`
    - Add tax breakdown fields: `taxableIncome`, `taxRate`, `taxRevenue`, `taxEfficiency` (from `n.nationStats?.taxEfficiency || 1.0`), `projectedTaxCredit` (computed as `Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3)`), `researchIncome`
    - Add `buildingUpkeep` object with `improvements`, `projects`, `wonders` keys (default each to 0 via `?.` / `|| 0`)
    - Add `totalBills` as the sum of military+building upkeep costs
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [ ] 6. Checkpoint — Ensure server pipeline is complete
  - Ensure all server-side tests pass and the view payload contains all required fields, ask the user if questions arise.

- [ ] 7. Build `renderTaxBillSection(state)` in `ui/components/tabs/nation-tab.js`
  - [ ] 7.1 Implement the taxes panel
    - Add new function `renderTaxBillSection(state)` above `renderNationTab` in `ui/components/tabs/nation-tab.js`
    - Render all rows in the required order: taxable income, base tax rate (hardcoded "2.5%"), effective tax rate, tax efficiency + muted note, revenue this turn, optional research income row (when > 0), projected credit + muted note, stacked taxes with turns count, optional interest-accrual notice (when `stackedTaxesTurns >= 12`)
    - Apply `positive` class to stacked taxes row when `stackedTaxes > 0`
    - Render "Collect Taxes" button with `data-action="collectTaxes"` and `data-payload="{}"`, set `disabled` when `stackedTaxes === 0`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  - [ ] 7.2 Implement the bills panel
    - Within `renderTaxBillSection`, render per-unit breakdown rows for any unit type with count > 0 using labels and rates: Soldiers $2.50, Tanks $50, Aircraft $100, Ships $250, Spies $500, Missiles $2,500, Nukes $7,500
    - Render building upkeep rows (improvements, projects, wonders) only when their value > 0
    - Render total bills due, optional deficit banner (when `militaryMaintenanceDeficit`), optional stacked bills row (when > 0), optional bill interest warning (when `stackedBillsTurns >= 24`)
    - Render "Pay Bills" button with `data-action="payBills"` and `data-payload="{}"`, apply `insufficient-funds` class when `nation.money < upkeep.stackedBills`, set `disabled` when both `stackedBills === 0` and `militaryMaintenanceDeficit === false`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11_
  - [ ] 7.3 Implement the budget summary bar
    - Append the `budget-summary-bar` div at the bottom of the section with three fields: "Income / Turn" (`taxRevenue + researchIncome`), "Expenses / Turn" (`totalBills`), "Balance" (income − expenses)
    - Apply `budget-balance positive` when balance >= 0 and `budget-balance negative` when balance < 0
    - _Requirements: 8.1, 8.2, 8.3_
  - [ ]* 7.4 Write property tests for the renderer (Properties 7 & 8)
    - **Property 7: Tax panel renderer contains all required fields for any valid upkeep state**
    - **Validates: Requirements 6.1, 6.6**
    - **Property 8: Budget summary balance and class match income minus expenses**
    - **Validates: Requirements 8.1, 8.2, 8.3**
    - Use `fc.record({ upkeep: upkeepArb, nation: nationArb })` as generator; assert rendered HTML contains expected substrings and CSS classes
    - Run via `node:test` with `fast-check`; minimum 100 iterations per property
  - [ ]* 7.5 Write unit tests for conditional renderer branches
    - Interest warning appears when `stackedTaxesTurns >= 12`
    - Bill interest warning appears when `stackedBillsTurns >= 24`
    - Budget bar renders `positive` class when balance is exactly 0
    - _Requirements: 6.3, 7.8, 8.2_

- [ ] 8. Wire section into `renderNationTab()` and register action handlers
  - [ ] 8.1 Insert `renderTaxBillSection(state)` call in `renderNationTab`
    - In `ui/components/tabs/nation-tab.js`, locate the call to `renderDevSection(state)` and the Buildings section that follows it
    - Insert `renderTaxBillSection(state)` output between them, inside the `<div id="economy">` scrollable region
    - _Requirements: 9.1_
  - [ ] 8.2 Register `collectTaxes` and `payBills` in the `messages` map in `ui/live/game.js`
    - Add `collectTaxes: "Taxes collected."` and `payBills: "Bills paid."` entries to the existing `messages` object
    - The generic `data-action` / `data-payload` fallthrough handler already dispatches these buttons; no additional click guards are needed
    - _Requirements: 9.3, 9.4, 9.5, 9.6_

- [ ] 9. Add CSS for the Taxes & Bills section
  - [ ] 9.1 Locate the nation tab stylesheet and append all new CSS classes
    - Search for `.govrel-big-card` to find the correct stylesheet (likely `ui/components/tabs/nation-tab.css` or a similarly named file)
    - Append the full CSS block from the design: `.tax-bill-grid`, `@media (max-width: 600px)`, `.finance-panel`, `.finance-panel-header`, `.finance-row`, `.finance-row.muted`, `.finance-row.warning`, `.finance-row.positive`, `.finance-unit-breakdown`, `.budget-summary-bar`, `.budget-balance.positive`, `.budget-balance.negative`, `.btn.insufficient-funds` / `button.insufficient-funds`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9_

- [ ] 10. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass and the UI section renders correctly end-to-end, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- The generic `data-action` / `data-payload` click-dispatch fallthrough in `game.js` handles the two new buttons automatically; only `messages` map entries are required (see Task 8.2)
- Property tests use [fast-check](https://fast-check.dev/) and run under Node's native `node:test` runner — no browser required
- Unit tests cover the error-path branches that property tests do not easily target
- All `|| 0` and `?.` defaults in world.js and world-view.js ensure backward compatibility with existing nation objects that lack the new fields

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1"] },
    { "id": 2, "tasks": ["2.2", "4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 6, "tasks": ["7.4", "7.5", "8.1", "8.2"] },
    { "id": 7, "tasks": ["9.1"] }
  ]
}
```
