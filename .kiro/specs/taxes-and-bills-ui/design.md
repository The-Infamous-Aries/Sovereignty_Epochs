# Design Document — Taxes & Bills UI

## Overview

This feature replaces the silent automatic tax credit and bill-skip in `server/world.js` with
explicit stacking mechanics, then surfaces those mechanics in a new **Taxes & Bills** section on
the Nation tab.

**Server side:**
- Each turn, tax revenue accumulates in `n.stackedTaxes` instead of going directly to `n.money`.
  Compound interest (via `WorldBankSystem`) begins after 12 turns to reward prompt collection.
- Unpaid upkeep accumulates in `n.stackedBills` with a military penalty and compounding interest
  after 24 turns to penalise neglect.
- Two new player-initiated actions — `collectTaxes` and `payBills` — clear each stack.

**Client side:**
- `renderTaxBillSection(state)` renders a two-panel card (Taxes | Bills) plus a Budget Summary
  bar, inserted between the Development section and the Buildings section in the Nation tab.
- `ui/live/game.js` gains two entries in the `messages` map and two dispatch guards.
- New CSS classes in `ui/components/tabs/nation-tab.css` style the panels.

No new files are created except CSS additions appended to the existing stylesheet.

---

## Architecture

```mermaid
sequenceDiagram
  participant Server as server/world.js (processTurn)
  participant Actions as server/world-actions.js (runAction)
  participant View as server/world-view.js (view)
  participant WBS as WorldBankSystem
  participant UI as nation-tab.js / game.js

  Server->>Server: Compute thisTurnTax = floor((taxRevenue + researchIncome) × 0.3)
  Server->>Server: n.stackedTaxes += thisTurnTax; n.stackedTaxesTurns += 1
  alt stackedTaxesTurns >= 12
    Server->>WBS: calculateTaxInterestRate(n)
    WBS-->>Server: rate
    Server->>WBS: calculateTaxInterest(stackedTaxes, turns, rate)
    WBS-->>Server: interest
    Server->>Server: n.stackedTaxes += floor(interest); lottery.pool += floor(interest)
  end

  Server->>Server: Check affordability(n, costs)
  alt can afford
    Server->>Server: this.pay(n, costs)
  else cannot afford
    Server->>Server: n.stackedBills += floor(costs.money); n.stackedBillsTurns += 1
    alt stackedBillsTurns >= 24
      Server->>WBS: calculateBillInterestRate / calculateBillInterest
      WBS-->>Server: interest
      Server->>Server: n.stackedBills += floor(interest); lottery.pool += floor(interest)
    end
  end

  View->>View: Extend upkeep block with all stacked/tax/bill fields
  View-->>UI: state.upkeep.{stackedTaxes, stackedBills, totalBills, ...}

  UI->>UI: renderTaxBillSection(state) → HTML
  Note over UI: Player clicks "Collect Taxes" or "Pay Bills"
  UI->>Actions: POST /api/action { action: "collectTaxes" | "payBills" }
  Actions->>Actions: Validate, mutate nation, check()
  Actions-->>UI: Updated state
```

---

## Components and Interfaces

### Tax_Stacker — `server/world.js :: processTurn()`

Replaces two lines inside the per-nation turn loop:

| Before | After |
|---|---|
| `n.money += Math.floor((n.taxRevenue + n.researchIncome) * 0.3);` | Tax stacking block (see Data Models) |
| `n.totalTaxEarned += Math.floor(n.taxRevenue * 0.3);` | (deleted; credited on collect) |

The block also handles the interest/lottery accumulation for taxes past the 12-turn threshold.

### Bill_Stacker — `server/world.js :: processTurn()`

Replaces the two-liner that set `militaryMaintenanceDeficit` and conditionally called `pay()`:

| Before | After |
|---|---|
| `n.militaryMaintenanceDeficit = this.affordability(n, costs).length > 0;` | Bill stacking block |
| `if (!n.militaryMaintenanceDeficit) this.pay(n, costs);` | (absorbed into block) |

The block adds to `stackedBills`, applies interest/lottery past 24 turns, and clears the deficit
flag when `stackedBills` reaches zero.

`processAutoRepayments` reads `n.taxRevenue` as a projected figure and is downstream of
`processTurn`. The tax stacking change does not write to or read from `n.taxRevenue`, so
`processAutoRepayments` is entirely unaffected.

### Action_Handler — `server/world-actions.js :: runAction()`

Two new `case` blocks appended before the `default` fall-through:

- **`collectTaxes`**: validates stacked > 0, credits money, updates `totalTaxEarned`, resets fields.
- **`payBills`**: validates bill exists and funds are sufficient, debits money, resets fields,
  clears deficit.

The existing `check()` helper throws on false conditions, matching the existing pattern throughout
`runAction`.

### View_Builder — `server/world-view.js :: view()`

The existing `upkeep` object is extended with new fields read directly from the nation:

```
stackedTaxes, stackedTaxesTurns, lastTaxInterestRate,
stackedBills, stackedBillsTurns, lastBillInterestRate,
militaryMaintenanceDeficit, taxableIncome, taxRate, taxRevenue,
taxEfficiency, projectedTaxCredit, researchIncome,
buildingUpkeep: { improvements, projects, wonders },
totalBills
```

No computation beyond field reads and one sum for `totalBills` and `projectedTaxCredit`.

### TaxBillSection — `ui/components/tabs/nation-tab.js`

New function `renderTaxBillSection(state)` inserted above `renderNationTab`. It reads exclusively
from `state.upkeep` and `state.nation.militaryUnits`, produces an HTML string, and has no side
effects. Called from `renderNationTab` between `renderDevSection(state)` and the Buildings section.

### Click Dispatch — `ui/live/game.js`

The global `click` listener already has a final fallthrough of:
```js
if (target.dataset.action) {
  await command(target.dataset.action, JSON.parse(target.dataset.payload));
}
```

Because `collectTaxes` and `payBills` buttons carry an empty `data-payload="{}"`, they will fall
through to this existing handler without any explicit dispatch guard. The only required addition is
two entries in the `messages` map so the success notice displays correctly.

> **Note:** The original design brief mentioned adding explicit `if (target.dataset.action === ...)` guards. Those are unnecessary — the generic fallthrough already handles any `data-action` with a `data-payload`. Adding redundant guards would create maintenance overhead. The `messages` additions are still required.

---

## Data Models

### New persisted nation fields (server state)

| Field | Type | Initial value | Description |
|---|---|---|---|
| `stackedTaxes` | `Number` | `0` | Uncollected tax revenue in dollars |
| `stackedTaxesTurns` | `Number` | `0` | Consecutive turns taxes have gone uncollected |
| `lastTaxInterestRate` | `Number` | `0` | Most recent tax interest rate (decimal) |
| `stackedBills` | `Number` | `0` | Unpaid upkeep debt in dollars |
| `stackedBillsTurns` | `Number` | `0` | Consecutive turns bills have gone unpaid |
| `lastBillInterestRate` | `Number` | `0` | Most recent bill interest rate (decimal) |

`militaryMaintenanceDeficit` already exists as a persisted boolean; this feature changes when it is
set to `true` (now contingent on `stackedBills > 0` rather than a one-turn affordability failure).

### Constants (defined in `WorldBankSystem`)

| Constant | Value | Meaning |
|---|---|---|
| `TAX_STACK_THRESHOLD` | 12 | Turns before tax interest starts |
| `TAX_COMPOUND_INTERVAL` | 6 | Turns per tax compound period |
| `BILL_STACK_THRESHOLD` | 24 | Turns before bill interest starts |
| `BILL_COMPOUND_INTERVAL` | 12 | Turns per bill compound period |

### processTurn tax stacking block

```js
const thisTurnTax = Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3);
n.stackedTaxes = (n.stackedTaxes || 0) + thisTurnTax;
n.stackedTaxesTurns = (n.stackedTaxesTurns || 0) + 1;
if (window.WorldBankSystem && (n.stackedTaxesTurns || 0) >= 12) {
  const taxRate = window.WorldBankSystem.calculateTaxInterestRate(n);
  n.lastTaxInterestRate = taxRate;
  const interest = window.WorldBankSystem.calculateTaxInterest(
    n.stackedTaxes, n.stackedTaxesTurns, taxRate
  );
  if (interest > 0) {
    n.stackedTaxes += Math.floor(interest);
    if (this.state.lottery)
      this.state.lottery.pool = (this.state.lottery.pool || 0) + Math.floor(interest);
  }
}
```

### processTurn bill stacking block

```js
n.militaryMaintenanceDeficit = this.affordability(n, costs).length > 0;
if (!n.militaryMaintenanceDeficit) {
  this.pay(n, costs);
} else {
  n.stackedBills = (n.stackedBills || 0) + Math.floor(costs.money);
  n.stackedBillsTurns = (n.stackedBillsTurns || 0) + 1;
}
if ((n.stackedBills || 0) > 0 && window.WorldBankSystem && (n.stackedBillsTurns || 0) >= 24) {
  const billRate = window.WorldBankSystem.calculateBillInterestRate(n);
  n.lastBillInterestRate = billRate;
  const interest = window.WorldBankSystem.calculateBillInterest(
    n.stackedBills, n.stackedBillsTurns, billRate
  );
  if (interest > 0) {
    n.stackedBills += Math.floor(interest);
    if (this.state.lottery)
      this.state.lottery.pool = (this.state.lottery.pool || 0) + Math.floor(interest);
  }
}
if ((n.stackedBills || 0) === 0) {
  n.militaryMaintenanceDeficit = false;
  n.stackedBillsTurns = 0;
}
```

### collectTaxes action

```js
case "collectTaxes": {
  const stacked = Math.floor(n.stackedTaxes || 0);
  check(stacked > 0, "No taxes to collect");
  n.money += stacked;
  n.totalTaxEarned = (n.totalTaxEarned || 0) + stacked;
  n.stackedTaxes = 0;
  n.stackedTaxesTurns = 0;
  n.lastTaxInterestRate = 0;
  break;
}
```

### payBills action

```js
case "payBills": {
  const stackedDue = Math.floor(n.stackedBills || 0);
  check(stackedDue > 0 || n.militaryMaintenanceDeficit, "No bills due");
  check(n.money >= stackedDue, "Insufficient funds to pay bills");
  n.money -= stackedDue;
  n.stackedBills = 0;
  n.stackedBillsTurns = 0;
  n.lastBillInterestRate = 0;
  n.militaryMaintenanceDeficit = false;
  break;
}
```

### upkeep block extension (world-view.js)

```js
buildingUpkeep: {
  improvements: n.buildingUpkeep?.improvements || 0,
  projects:     n.buildingUpkeep?.projects     || 0,
  wonders:      n.buildingUpkeep?.wonders      || 0,
},
totalBills: Math.floor(
  (n.calculateDailyMaintenanceCosts().money * (n.motionModifiers?.upkeep || 1))
  + (n.buildingUpkeep?.improvements || 0)
  + (n.buildingUpkeep?.projects     || 0)
  + (n.buildingUpkeep?.wonders      || 0)
),
stackedTaxes:              n.stackedTaxes            || 0,
stackedTaxesTurns:         n.stackedTaxesTurns       || 0,
lastTaxInterestRate:       n.lastTaxInterestRate      || 0,
stackedBills:              n.stackedBills             || 0,
stackedBillsTurns:         n.stackedBillsTurns        || 0,
lastBillInterestRate:      n.lastBillInterestRate      || 0,
militaryMaintenanceDeficit: n.militaryMaintenanceDeficit || false,
taxableIncome:             n.taxableIncome            || 0,
taxRate:                   n.taxRate                  || 0,
taxRevenue:                n.taxRevenue               || 0,
taxEfficiency:             n.nationStats?.taxEfficiency || 1.0,
projectedTaxCredit:        Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3),
researchIncome:            n.researchIncome           || 0,
```

### renderTaxBillSection — HTML structure

```
<section class="nation-section" id="nation-taxbill-section">
  <div class="section-title"><h2>Taxes &amp; Bills</h2></div>
  <div class="tax-bill-grid">

    <!-- Left panel -->
    <div class="finance-panel">
      <div class="finance-panel-header">💰 Taxes</div>
      <div class="finance-row">Citizens' total taxable wages / $X</div>
      <div class="finance-row">Base tax rate / 2.5%</div>
      <div class="finance-row">Effective tax rate / X.XX%</div>
      <div class="finance-row">Tax efficiency / XX%</div>
      <div class="finance-row muted">(happiness & crime affect this)</div>
      <div class="finance-row">Revenue this turn / $X</div>
      <!-- conditional: research income row -->
      <div class="finance-row">Credited this turn / $X</div>
      <div class="finance-row muted">(30% of revenue + research per turn)</div>
      <div class="finance-row [positive if stackedTaxes > 0]">Stacked taxes / $X (N turns)</div>
      <!-- conditional: interest warning row -->
      <button data-action="collectTaxes" data-payload="{}" [disabled]>Collect Taxes</button>
    </div>

    <!-- Right panel -->
    <div class="finance-panel">
      <div class="finance-panel-header">📋 Bills</div>
      <!-- per-unit rows with finance-unit-breakdown -->
      <div class="finance-row">Military subtotal / $X</div>
      <div class="finance-row muted">(modifiers applied)</div>
      <!-- conditional building rows -->
      <div class="finance-row">Total bills due / $X</div>
      <!-- conditional: deficit banner -->
      <!-- conditional: stacked bills row -->
      <!-- conditional: bill interest warning -->
      <button data-action="payBills" data-payload="{}" [class=insufficient-funds] [disabled]>
        Pay Bills
      </button>
    </div>

  </div>

  <!-- Budget summary bar -->
  <div class="budget-summary-bar">
    <div><div>Income / Turn</div><div>$X</div></div>
    <div><div>Expenses / Turn</div><div>$X</div></div>
    <div><div>Balance</div><div class="budget-balance [positive|negative]">$X</div></div>
  </div>
</section>
```

### CSS additions — `ui/components/tabs/nation-tab.css`

```css
/* ── Taxes & Bills section ───────────────────────────────────────── */
.tax-bill-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}
@media (max-width: 600px) {
  .tax-bill-grid { grid-template-columns: 1fr; }
}
.finance-panel {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 18px;
  background: var(--raised);
  border: 1px solid var(--border);
  border-radius: 10px;
}
.finance-panel-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: bold;
  margin-bottom: 0.75rem;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
}
.finance-row {
  display: flex;
  justify-content: space-between;
  padding: 0.2rem 0;
}
.finance-row.muted   { font-size: 0.8em; color: var(--muted, #888); }
.finance-row.warning { color: var(--danger, #e53e3e); font-weight: 600; }
.finance-row.positive{ color: var(--success, #38a169); font-weight: 600; }
.finance-unit-breakdown { padding-left: 1rem; font-size: 0.9em; }
.budget-summary-bar {
  display: flex;
  gap: 1rem;
  justify-content: space-around;
  padding: 0.75rem;
  background: var(--surface-alt, rgba(0,0,0,0.05));
  border-radius: 6px;
  margin-top: 0.75rem;
}
.budget-balance.positive { color: var(--success, #38a169); font-weight: 700; }
.budget-balance.negative { color: var(--danger, #e53e3e);  font-weight: 700; }
.btn.insufficient-funds,
button.insufficient-funds {
  border-color: var(--warning, #d69e2e);
  color: var(--warning, #d69e2e);
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a
system — essentially, a formal statement about what the system should do. Properties serve as the
bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Tax stacking accumulates exactly the projected credit each turn

*For any* nation N with taxRevenue T and researchIncome R, after one invocation of the tax stacking
block: `stackedTaxes` increases by exactly `floor((T + R) × 0.3)` and `stackedTaxesTurns`
increases by exactly 1.

**Validates: Requirements 1.1, 1.2**

---

### Property 2: Interest is never applied before the threshold

*For any* nation N where `stackedTaxesTurns` is in `[0, 11]` (below `TAX_STACK_THRESHOLD`) and
`stackedBillsTurns` is in `[0, 23]` (below `BILL_STACK_THRESHOLD`), after one turn the increase in
`stackedTaxes` equals exactly `floor((taxRevenue + researchIncome) × 0.3)` (no interest added), and
`stackedBills` does not grow beyond `floor(costs.money)` from that turn's unpaid upkeep.

**Validates: Requirements 1.3, 2.4**

---

### Property 3: collectTaxes round-trip resets stacks and credits money

*For any* nation N with `stackedTaxes = S > 0`, after `collectTaxes` succeeds:
- `n.money` increases by exactly `S`
- `n.totalTaxEarned` increases by exactly `S`
- `n.stackedTaxes = 0`, `n.stackedTaxesTurns = 0`, `n.lastTaxInterestRate = 0`

**Validates: Requirements 1.6, 3.2, 3.3, 3.4**

---

### Property 4: Bill stacking accumulates and sets deficit for insolvent nations

*For any* nation N that cannot afford `costs.money` (affordability returns non-empty), after the
bill stacking block:
- `n.stackedBills` increases by `floor(costs.money)`
- `n.militaryMaintenanceDeficit` is `true`

And for any nation N that *can* afford `costs.money`, `n.stackedBills` is unchanged.

**Validates: Requirements 2.1, 2.2, 2.3, 2.7**

---

### Property 5: payBills round-trip resets stacks, clears deficit, and debits money

*For any* nation N with `stackedBills = S > 0` and `n.money >= S`, after `payBills` succeeds:
- `n.money` decreases by exactly `S`
- `n.stackedBills = 0`, `n.stackedBillsTurns = 0`, `n.lastBillInterestRate = 0`
- `n.militaryMaintenanceDeficit = false`

**Validates: Requirements 2.8, 4.3, 4.4, 4.5**

---

### Property 6: processAutoRepayments is unaffected by tax stacking

*For any* nation N with active loans, running the tax stacking and bill stacking blocks before
calling `processAutoRepayments` produces the same loan repayment result as running
`processAutoRepayments` on the same starting nation state without the stacking blocks, because
`processAutoRepayments` reads only `n.taxRevenue` (unchanged by stacking) and `n.money`
(which is not modified by the stacking blocks during processTurn — only by collectTaxes action).

**Validates: Requirements 2.9**

---

### Property 7: Tax panel renderer contains all required fields

*For any* valid `state.upkeep` object, `renderTaxBillSection(state)` returns an HTML string that
contains rendered values for taxableIncome, taxRate, taxEfficiency, taxRevenue, projectedTaxCredit,
stackedTaxes, and a button with `data-action="collectTaxes"`.

**Validates: Requirements 6.1, 6.6**

---

### Property 8: Budget summary balance matches income minus expenses

*For any* `state.upkeep` where `income = taxRevenue + researchIncome` and
`expenses = totalBills`, the budget summary bar rendered by `renderTaxBillSection` displays
`balance = income − expenses`, and applies class `positive` when `balance >= 0` and `negative`
when `balance < 0`.

**Validates: Requirements 8.1, 8.2, 8.3**

---

## Error Handling

| Scenario | Handler | Behaviour |
|---|---|---|
| `collectTaxes` with `stackedTaxes = 0` | `runAction` | `check()` throws `"No taxes to collect"` |
| `payBills` with no bills and no deficit | `runAction` | `check()` throws `"No bills due"` |
| `payBills` with insufficient funds | `runAction` | `check()` throws `"Insufficient funds to pay bills"` |
| `WorldBankSystem` unavailable during turn | Tax/Bill stacker | Guarded by `window.WorldBankSystem &&` — interest silently skipped |
| `state.lottery` absent | Stacking blocks | Guarded by `if (this.state.lottery)` — pool credit silently skipped |
| `n.buildingUpkeep` absent or partial | View Builder | Missing keys default to `0` via `?.` / `|| 0` |

Errors from `check()` propagate as thrown `Error` objects caught by the existing `runAction`
error-handling wrapper and returned to the client as a standard error response. The UI's existing
`notice()` call in the `catch` block in `game.js` already displays these to the player.

The `Pay Bills` button renders with class `insufficient-funds` (warning colour) when
`state.nation.money < state.upkeep.stackedBills`, giving the player a visual signal before they
even attempt the action.

---

## Testing Strategy

This feature has clear pure-function logic (numeric accumulation, field reset, conditional branching)
that is well-suited to property-based testing. UI rendering functions are also testable as properties
over arbitrary input state objects.

**Property-based testing library:** [fast-check](https://fast-check.dev/) (JavaScript, runs in Node,
no browser required, integrates with Node's native `node:test`).

### Unit tests

- `collectTaxes` with `stackedTaxes = 0` throws the correct error
- `payBills` with no bills throws the correct error
- `payBills` with `n.money < stackedBills` throws the correct error
- `collectTaxes` messages entry equals `"Taxes collected."`
- `payBills` messages entry equals `"Bills paid."`
- Budget bar renders `positive` class when balance is exactly 0
- Bill interest warning row appears when `stackedBillsTurns >= 24`
- Tax interest warning row appears when `stackedTaxesTurns >= 12`

### Property tests

Each property test must run a **minimum of 100 iterations** via fast-check's `fc.assert(fc.property(...))`.

Tag format: **Feature: taxes-and-bills-ui, Property N: \<property_text\>**

| # | Property | Generator shape |
|---|---|---|
| 1 | Tax stacking accumulates exactly `floor((T+R)*0.3)` per turn | `fc.record({ taxRevenue: fc.nat(), researchIncome: fc.nat(), stackedTaxes: fc.nat(), stackedTaxesTurns: fc.integer({min:0,max:11}) })` |
| 2 | No interest below threshold | Same generator; assert stacked delta equals floor formula |
| 3 | `collectTaxes` round-trip | `fc.record({ stackedTaxes: fc.integer({min:1,max:1e9}), money: fc.nat(), totalTaxEarned: fc.nat(), stackedTaxesTurns: fc.nat() })` |
| 4 | Bill stacking on insolvent turn | `fc.record({ money: fc.nat({max:999}), costsMoney: fc.integer({min:1000, max:1e7}), stackedBills: fc.nat(), stackedBillsTurns: fc.integer({min:0,max:23}) })` |
| 5 | `payBills` round-trip | `fc.record({ stackedBills: fc.integer({min:1,max:1e9}), money: fc.integer({min:0,max:2e9}) }).filter(({stackedBills,money}) => money >= stackedBills)` |
| 6 | `processAutoRepayments` unaffected | `fc.record({ taxRevenue: fc.integer({min:1,max:1e8}), loans: fc.array(loanArb) })` — assert owed-delta identical with and without stacking side-effects |
| 7 | Tax panel contains required fields | `fc.record({ upkeep: upkeepArb, nation: nationArb })` — assert rendered HTML contains expected substrings |
| 8 | Budget summary balance and class | `fc.record({ taxRevenue: fc.nat(), researchIncome: fc.nat(), totalBills: fc.nat() })` — assert balance value and CSS class |
