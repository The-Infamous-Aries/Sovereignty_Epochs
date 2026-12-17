# Population Formula, Aggregate Demographics/Jobs, Nations-Tab People Section, Citizens Tab Removal — Implementation Plan

**Status: PLAN ONLY. No code has been changed for this work yet. Implement from this file in a fresh chat.**
**Repo:** `C:\Users\codyr\Code\BrowserGames\Empire.2` (Node ≥24, tests: `npm test` = `node --test tests/*.test.js`, check: `npm run check`, start: `node server.js`)

---

## 0. How to use this plan

- Implement phases **P0 → P4 in order**. Each phase is shippable/revertible; do not start the P3 deletion sweep until P0–P2 pass their exit tests.
- All balance numbers below are **starting defaults in config**, not hard-coded literals. Put every one of them in `GameConfig` (§11) in P0.
- Line numbers cited were verified against the working tree at plan time; re-grep before editing (files have drifted before, e.g. `index.html` citizen script tags moved at least once).
- Do not preserve backwards compatibility with per-person citizens. The only migration is the one-time demographics seeding in §8.

## 1. Settled decisions (do not relitigate)

| # | Decision |
|---|---|
| D1 | Population total is a **direct formula** recomputed every refresh from nation fields. No stored stock, no chase/lerp, no per-nation seed assignment. |
| D2 | A new nation **displays exactly 100,000** on day 1 (after all penalties). The unseen pre-penalty "full potential" at neutral starting build is 142,857 (= 100,000 / 0.70), derived in config, never displayed as population. |
| D3 | Nation-age effect is a **formula multiplier** (cut decays 30% → 0% over 30 real days, then +0.01%/day additive gain). It never deducts people from a stock. |
| D4 | Land/infra/tech affect population **immediately, same refresh** — no grace, no phase-in, no delay. Selling land/infra first thing visibly lowers population. |
| D5 | Happiness/Disease/Crime/Literacy/Food-Water/Military **and** all DirectFactor modifiers are neutralized at 1.0 during real days 0–30 (grace), phased in linearly days 30–60, full after day 60. Build and AgeFactor are never phased. |
| D6 | Demographics are **persisted aggregate cohort stocks** (11 age bands × education), progressed deterministically every turn. Never respawned/re-randomized except creation, one-time migration, corruption recovery. |
| D7 | Births come **only** from reproductive cohorts (youngAdult+adult+middleAged). Babies/children/teens/seniors/elderly generate zero births. |
| D8 | Default working/taxable bands: teen, youngAdult, adult, middleAged, older. Seniors may be added (half tax) by seniors-work research; children may be added (full tax) by the child-labor motion/other flags. Elderly **never** works. |
| D9 | Server tax revenue stays **formula-authoritative**. Jobs-bucket wages are reporting only; the dead per-citizen tax override is deleted, not replaced. |
| D10 | The **Population/Citizens tab is fully removed** (no names, no dialog, no ties, no per-person citizens anywhere). The Nations tab People section becomes the only demographics/jobs display. |
| D11 | `demographics`/`jobs`/`populationGrowth` blobs are sent to a client **only for its own nation**; other nations remain bare population summaries. |
| D12 | Every stat-affecting system (edicts, improvements, projects, wonders, research, relics, gov/religion, motions, zones, events, equipment) must demonstrably affect population through exactly one classified channel (§5), enforced by an enumeration test. |

**Non-goals:** rebalancing the compressed age-band widths; changing tax/cost formulas beyond deleting the dead override; restoring the lost "Nerotia" save (verified unrecoverable from repo/disk/git — current `saves/db/` holds 11 AI nations only, closest seed is "Republic of Neredia"; do not block on this).

## 2. Current-state evidence (why this plan exists)

- **Dual model:** server stores population as one integer derived statelessly (`land × infra × ageFactor × techMult…`, `systems/nation-system.js:254-297`, applied `server/world-core.js:387-393`); the client separately tracks per-person `Citizen` objects in a Map (`systems/Population/population-system.js:340-374`, `entities/Citizen.js`).
- **Phantom 2M bug:** the Population tab hero reads the server integer (`ui/components/tabs/population-tab.js:56`) while demographics/directory read the client Map (`:104-106,315`), which is always empty live: `ui/live/game.js:766-776,6260-6263` creates `PopulationSystem` but never spawns citizens, and every server push calls `setState({citizens: []})` wiping it (`server/world-view.js:255`). No `saves/db/citizens.json` exists on disk.
- **Upload path broken twice:** `server.js:1059` references undefined `body` (payload is `data`); even fixed, the 64 KB POST cap (`server.js:1013`) admits ~50–90 citizens while the client posts the whole Map every 60s/unload (`ui/live/game.js:800-814,6293-6315`). `Citizen.serialize()` also omits `job`/`employmentStatus` (`entities/Citizen.js:933-1004`), so jobs would reset on reload regardless.
- **Scale infeasibility:** per-person citizens at thousands of nations × millions of people is O(n²) in ties (`citizen-ties-system.js`), citizens×jobs in assignment, whole-file JSON rewrites per change (`core/databases/base-database.js:283-296`), full-state clones per transact (`server/world.js:488,572`), and SSE-embedded citizen arrays. Aggregate cohorts are O(11) per nation.
- **Old age factor is the explosion source:** `ageFactor = max(1, turnsSinceFounding/30)` (`core/config.js:51,72`; server "days" are actually turns, `server/rules.js:154`) — population doubles every 30 turns early and grows linearly forever.
- **Salvageable assets:** `JOB_DEFINITIONS`/`TIER_RANGES` already L1/L2-bucketed (`systems/Population/citizen-job-system.js:9-915`); demand %, per-nation income modifier, unemployment formula; vital rates birth 3.5%/death 1.0%/migration 0.5% per year (`population-system.js:62-68`); age-band widths (`:24-36`); senior/child labor hooks (`citizen-job-system.js:1159-1164,1382-1413`).

## 3. Population formula (server-authoritative)

### 3.1 Time definitions (critical — three clocks have been conflated)

- **Turn:** 1 hourly server tick; `state.day++` per turn (`server/world.js:1281-1313`). (`core/config.js:41`: 1 turn = 1 real hour = "1 game day".)
- **Real day:** 24 turns. `ageRealDays = max(0, (currentTurn − foundedTurn) / 24)` (fractional).
- `foundedDay` on the nation is really the **turn index** at founding (`server/world-core.js:70`); keep the field, add explicit `foundedTurn`/`foundedAtMs` aliases in §8. Cohort band widths are already in real days, so per-turn flow divisor = `widthDays × 24`.

### 3.2 Formula

```
prevPop       = nation.population before this refresh (bootstrap 100000 at creation)
Scale(p)      = clamp(1 + 0.12·log10(p/100000), 1, 1.6)
effectiveTech = tech + (sharedTechnology || 0)                      // nation-system.js:257
FullBuild     = C · land^0.6 · infra^0.9 · (1 + effectiveTech/500) · Scale(prevPop)
C             = (INITIAL_POPULATION / AGE_FACTOR_AT_FOUNDING)
                / (INITIAL_LAND^0.6 · INITIAL_INFRA^0.9 · (1+0/500) · Scale(INITIAL_POPULATION))
              ≈ 35.89 today → FullBuild(neutral start) = 142,857.142… (unseen by players)

AgeFactor(d)  = d ≤ 30 ? 0.70 + 0.01·d : 1.00 + 0.0001·(d − 30)      // additive, NOT compounded; uncapped default

ActualPop     = floor(clamp(FullBuild · AgeFactor · GracedProduct · DirectFactor − eventLossOffset, 1000, 1e15))
```

- `INITIAL_POPULATION = 100000` (was 0, `core/config.js:35`) now means **final displayed population at founding**. `AGE_FACTOR_AT_FOUNDING = 0.70`.
- Guards: land/infra/tech < 0 or non-finite ⇒ treat as 0 and skip the term safely (`pow(0,·)=0`); `prevPop ≤ 0` ⇒ Scale = 1. Clamp `DirectFactor` product to `[0.25, 4]` and re-check `Number.isFinite` on the final result (fallback: previous population).
- Worked trajectory (neutral build/stats, elapsed real days): 0 → **100,000** · 1 → 101,429 · 2 → 102,857 · 29 → 141,429 · 30 → 142,857 · 31 → 142,871 · 395 → 148,071 · 730 → 152,857. From day 30 the only built-in growth is the +0.01%/day age gain (≈14 people/day at that size) until build/stats change.

### 3.3 Graced factors (all neutralized to 1.0 at ageRealDays < 30, linear phase-in 30–60, full after 60)

Phase: `phase = clamp((ageRealDays − 30) / PHASE_IN_DAYS, 0, 1)`, `PHASE_IN_DAYS = 30` default (0 ⇒ hard enable at day 30). Effective factor `F_eff = 1 + (F − 1)·phase`. Applies to every factor in §3.4 and to DirectFactor. Neutral-reference stats at creation (happiness 50 from `INITIAL_HAPPINESS`, disease/crime 0) already yield 1.0; literacy ≈ 0, food/water coverage 0, military 0 would yield penalties — grace is what prevents the day-1 cliff.

| Factor | Raw formula | Clamp | Input field (computed earlier in same refresh) |
|---|---|---|---|
| Happiness | `0.80 + 0.004·h` | [0.80, 1.20] | `nationStats.happiness` (0–100) |
| Disease | `1 − 0.003·d` | [0.70, 1.15] | `nationStats.disease` (−100…100) |
| Crime | `1 − 0.002·c` | [0.80, 1.10] | `nationStats.crime` (−100…100) |
| Literacy | `0.85 + 0.003·l` | [0.85, 1.15] | `nationStats.literacy` (clamp input 0–100) |
| FoodWater | `0.70 + 0.15·foodRatio + 0.15·waterRatio` | [0.70, 1.00] | ratios §3.5 |
| Military | bands §3.6 | [0.60, 1.00] | `militaryUnits` quantities |

### 3.4 DirectFactor (product of direct target modifiers — each source's semantics audited in P0)

- Government `bonuses/penalties.populationGrowth` and religion equivalent, with relic multipliers applied to the bonus/penalty values first (`relicBoosts.govEffectMult`/`religionEffectMult`, `systems/Resource/relics-system.js:352-353`; legacy aggregation `systems/nation-system.js:1576-1630` is the reference). **Trap:** bonuses are additive (0.08 = +8%) while penalties in definitions are stored as multipliers (0.92 = −8%, `religion-system.js:487`) — normalize per source in the registry, do not assume one convention.
- Edict `birthRateModifier` + `immigrationModifier` totals (`systems/Nation/edict-system.js:21-68`, aggregated `:960,1033`): `× (1+birth) × (1+immigration)`. Currently dead server-side (only old per-person consumers, §2) — porting is mandatory.
- Research `growth` total (`server/research.js:97`, mapping `server/research-effects.json:474`; percent semantics `(1+growth/100)`, old use `world-core.js:391`).
- Forum motions: `motionModifiers.population` (`server/world-core.js:392`, built `server/world-forum.js:304`, proposals `systems/World/motion-system.js:102`).
- Zones: Residential `birthRateModifier` — single-source it on `nation.birthRateModifier` (default 0) and delete the dual nation/nationStats adjustment (`server/world-zone-modifiers.js:119-157` adjusts both only if already defined). `× (1 + birthRateModifier)`.
- Bonus effects: automobiles ×1.10, basicNeeds ×1.15 when active (`nation-system.js:270-277`).
- Anything else the P0 registry proves is a direct population modifier. Clamp the **product** to [0.25, 4].

**Excluded on purpose (would double-count):** `populationEfficiency` (happiness-only, `nation-system.js:842`) — do not also apply the Happiness factor's old equivalent. Pollution/environment have no direct factor; they already flow into disease (`nation-system.js:678,699`) and happiness (`:770-773`).

### 3.5 Food & water coverage

`foodRatio = clamp(foodProductionPersons / prevPop, 0, 1)`, same for water. Persons-covered from `improvementEffects.foodProduction` / `waterProduction` (= coverage + stack bonus; farm/well = 1M persons each, 2M with doubling projects, +50%/+100% at 5-stack; `systems/Building/improvements-system.js:707-753`). Wonders `foodIndependence`/`waterIndependence` force ratio 1 (fields exist, currently only referenced by dead code at `world-core.js:352-353`). The parallel project-count resource stock (`processFoodWater`, `systems/Resource/resource-system.js:462-521`) is a *buffer only*: in P0 decide one reconciliation (recommended: if `resources.food > 0` but improvement coverage ratio is 0, floor the ratio at 0.5) and test it — coverage must not cliff on transient stock values.

### 3.6 Military factor (amounts only)

`weightedUnits = Σ militaryUnits[type] × weight[type]`; weights: soldier 1, spy 2, tank 4, aircraft 6, missile 8, ship 10, nuke 20 (all config). `r = weightedUnits / max(prevPop,1)`:

- `r < 0.10`: `F = 0.80 + 2.0·r` (too weak: 0.80 at zero units → 1.00 at 10%)
- `0.10 ≤ r ≤ 0.45`: `F = 1.00` (optimal band)
- `r > 0.45`: `F = max(0.60, 1 − 0.8·(r − 0.45))` (too strong)

Explicitly **do not** read unit strength, effectiveness bonuses, morale/efficiency, `populationCost` (1 for all, 0 for missiles/nukes — `entities/MilitaryUnit.js:97-160`), or the `militaryPopulationCommitted` counter. Quantities come from `nation.militaryUnits` (soldiers/tanks/aircraft/ships/spies/missiles/nukes).

### 3.7 Refresh pipeline order (server/world.js processTurn → world-core refresh)

1. Existing stat calculators in current order (`world-core.js:281-367`): literacy → pollution (incl. pollutionLimit motion) → environment → disease (research health, gov/religion, relic) → crime → happiness (gov/religion multipliers, temporary happiness effects) → equipment bonuses (`:266-274`, no pop effect found — registry records NONE with reason unless P0 finds one).
2. Zone staged modifiers — **P0 must verify where `applyStagedModifiers` runs relative to refresh** in `processTurn`; population must read post-zone stats, so move/duplicate the call if zones currently apply after refresh (accepting a 1-turn lag is the fallback — document whichever is chosen).
3. **New population step** (replaces `n.calculatePopulation()` + post-multipliers at `world-core.js:381-393`): compute factors from final stats + build + age + flags; store breakdown blob (§9.3); set `nation.population`.
4. **Demographics step** (§6) using new ActualPop and elapsed turns.
5. **Jobs step** (§7) from updated cohorts.
6. Existing `calculateEconomy()` (`world-core.js:394`, formula tax §7.3) and stability etc. unchanged after it.
Idempotency: step 3 is pure (safe on repeated refresh in a turn); step 4 is guarded by `demographics.lastTurn` (delta 0 ⇒ no-op).

## 4. Modifier-source registry (P0 deliverable — "everything actually affects it")

Create in the new module a registry classifying **every** effect key found in these definition sources into exactly one channel:

- **STAT** — already reflected in `nationStats` before the population step; do not re-apply. Verified examples: edict stat modifiers (`nation-system.js:656,675,702,718,767,816`); improvement/project/wonder literacy, disease, crime, happiness, pollution, environment effects (`:378-390, 682-696, 722-741, 777-792, 815-825`, plus `world-core.js:341-351`); gov/religion/research/relic stat terms (`world-core.js:304-363`; relics `nation-system.js:662,756,797`, definitions `relics-system.js:346-393`); temporary happiness effects (`world-core.js:354-359`).
- **DIRECT** — multiplied into DirectFactor (§3.4) or into graced factors (food/water coverage, military weights/flags).
- **RATE** — multiplies demographic flow rates only (births/deaths/education advancement), e.g. edict literacy boosts (below). May legitimately be near-empty; say so.
- **STOCK_EVENT** — one-time/per-turn population losses via `applyPopulationLoss` (§6.4): temporary `populationReduction` effects (audit creator at `nation-system.js:1993` for one-time vs while-active semantics before converting), war casualties, sovereign-wheel kills.
- **NONE** — no population role (cost/tax/upkeep/military-effectiveness keys), with a one-line reason recorded.

**Enumeration test (mandatory):** walk the definition files (`edict-system.js` effects, improvements/projects/wonders effect tables, `research-effects.json` + research data files, `relics-system.js`, gov/religion definitions, `motion-system.js`/`world-forum.js` fixedEffects, `world-zone-modifiers.js`) and fail if any key is unclassified. **Flip tests:** one source at a time on a fixture nation (hospital on/off ⇒ disease & target move; school ⇒ literacy & target; edict birthRate +0.04 ⇒ target ×1.04 post-grace and birth share up; zone Residential boost ⇒ happiness & birthRate; research growth +5 ⇒ target ×1.05; Ashes relic ⇒ disease 0; child-labor motion ⇒ child band working, §7.2; seniors research via **both** key spellings ⇒ senior band at half tax).

**Port-or-lose list** (only consumed by the dying per-person code — must be re-homed in P0/P1):
- Edict `birthRateModifier`/`immigrationModifier` consumers `population-system.js:1372,1608` → DirectFactor + birth/migration allocation (§3.4, §6.3).
- Edict `literacyBoostToddler/Child` (`population-system.js:2404-2411`) → education advancement multipliers for toddler/child cohorts (§6.5).
- `CitizenJobSystem.calculateEdictCosts` branch (`systems/Nation/economy-system.js:246-258`) → rewire to jobs blob (fallback branch at `:259-270` already exists).
- Unemployment truth-source (`economy-system.js:974-983`) → jobs blob.

## 5. New module

`server/world-demographics.js` (CommonJS, loaded by the server VM like other `server/world-*.js`/`systems/*` files in `server/rules.js:21-43` — do **not** add the old population-system files to the VM list):

```
ageFactor(ageRealDays)                      // §3.2
gracedFactor(raw, ageRealDays)              // §3.3 phase application
calculatePopulation(nation, ctx)            // §3.2–3.6; ctx = {currentTurn}; writes nation.population + nation.populationGrowth blob; returns breakdown
seedDemographics(population, proportions?)  // §6.2
stepDemographics(nation, ctx)               // §6.3–6.5; ctx = {currentTurn, population}
applyPopulationLoss(nation, amount, kind)   // §6.4 cohort allocation + offset
workingBands(nation)                        // §7.2 flag layer
calculateJobs(nation)                       // §7.1 aggregate allocator; writes nation.jobs
MODIFIER_REGISTRY                           // §4
```

Remove `calculatePopulation` from the VM method-injection list (`server/rules.js:181`) once `world-core.js` calls the new module; client `Nation.initialize()` call (`entities/Nation.js:461`) becomes a no-op returning the stored population (server snapshot overwrites on load).

## 6. Demographics

### 6.1 Storage shape (rides the nation record; snapshot spread `server/rules.js:273` — verify `core/databases/nation-database.js` tolerates extra fields in P0)

```js
demographics: {
  version: 1,
  lastTurn: <int>,                 // last turn the cohort step ran
  ageCounts: { newborn, infant, toddler, child, teen, youngAdult, adult,
               middleAged, older, senior, elderly },        // floats internally
  educationCounts: { <band>: { none, primary, secondary, higher } },  // floats; Σ per band = ageCounts[band]
  eventLossOffset: <float persons>,// §6.4
  lastStep: { birthsPerDay, deathsPerDay, migrationPerDay } // diagnostics for UI blob
}
```

### 6.2 Initialization (creation, migration, corruption recovery — the only three)

Steady-state proportions from band widths (5/7/8/15/70/70/70/70/20/20 + 75-day elderly tail = 430). At ActualPop 100,000: newborn 1,163 · infant 1,628 · toddler 1,860 · child 3,488 · teen 16,279 · youngAdult 16,279 · adult 16,279 · middleAged 16,279 · older 4,651 · senior 4,651 · elderly 17,442. Education: 100% `none` in all bands at founding. **Do not** reuse the old seed proportions (`population-system.js:318-330`: 60.3% elderly, 5.5% reproductive) — with reproductive-only births (D7) that composition cannot hold itself up and would force permanent artificial immigration.

### 6.3 Per-turn step (all flows from the start-of-step snapshot; apply simultaneously so nobody ages two bands in one turn)

Chunk elapsed time into ≤24-turn (1 real day) sub-steps for catch-up after downtime; in steady state deltaTurns = 1 because `processTurn` ticks every nation every turn.

1. **Aging:** `flow_i = ageCounts[i] · deltaTurns / (widthDays_i · 24)`, capped at `ageCounts[i]`; move band i → i+1. Elderly has no aging outflow.
2. **Births (gross):** `reproductive = youngAdult+adult+middleAged` (post-aging snapshot); `births = reproductive · (BIRTH_BASE/8760) · deltaTurns · birthFactors · (1+edictBirthMod+zoneBirthMod)`, `BIRTH_BASE = 0.035`. Add to `newborn` (education `none`). Birth factors: happiness `0.5+h/100`, disease `max(0.1, 1−max(d,0)/100)`, environment `0.5+e/100`, tech `1+min(effTech·0.002, 0.5)` (shapes from `population-system.js:940-952,1575-1613`); graced the same way as §3.3 (no negative birth effect during grace).
3. **Deaths (gross):** `deaths_i = ageCounts[i] · (DEATH_BASE/8760) · deltaTurns · mortalityMult[i] · deathFactors`, `DEATH_BASE = 0.010`. Starting multipliers (newborn 2.0, infant 1.6, toddler 1.1, child 0.7, teen 0.55, youngAdult 0.50, adult 0.55, middleAged 0.75, older 1.4, senior 2.6, elderly 5.0) then **calibrated in P0**: solve a single global death scalar so births ≈ deaths at the founding composition under neutral factors (target ≈1,710/yr each at 100k), and assert it in a test. Death factors: happiness `1+max(0,(50−h)/50)·0.25`, disease `1+min(max(d,0)/100,1)·0.25`, literacy/health reduction up to −30% (`population-system.js:982-1003` shapes).
4. **Migration plug:** `migration = (ActualPop − prevActualPop) − (births − deaths)` over the step (inflow) or its negative (outflow). Allocate inflow 60% youngAdult / 40% adult (education: mirror the receiving band's current education mix); allocate outflow from youngAdult/adult/middleAged proportional to counts, capped per band with redistribution. This makes Σ ageCounts ≡ ActualPop by construction while the *shape* stays stateful. Drift guard: if `|Σ − ActualPop| > 0.5` after allocation (float error/event races), adjust the largest band and log once.
5. Record `lastStep` per-day rates; set `lastTurn = currentTurn`.

Even with a static formula total, steps 1–3 keep churning (births ≈ deaths, cohorts turn over) — progression is never frozen and never respawned.

### 6.4 Event losses

`applyPopulationLoss(nation, amount, kind)`: allocate immediately (deaths: mortality-weighted across bands; emigration/disaster: working-age-weighted — `kind` selects), cap at band counts, and add `amount` to `demographics.eventLossOffset`. The formula (§3.2) subtracts the offset, so losses persist; each turn the offset decays by `EVENT_RECOVERY_PER_DAY = 0.005` (people migrate back / registers catch up) and the migration plug refills cohorts as it decays. `temporaryEffects` populationReductions convert to offset entries for their active duration (audit semantics first, §4) — never apply both an offset and a cohort subtraction for the same effect. War deaths already remove military units server-side; only add a population loss where a war path explicitly calls it (verify in P0 — do not invent new casualty population costs).

### 6.5 Education advancement (inside stepDemographics, after aging)

Per band, eligible bands only (child→primary; teen→secondary; youngAdult+→higher): shift counts upward one level at per-real-day rates gated by literacy: gatePrimary = 1 if literacy>0; gateSecondary = clamp((literacy−25)/50,0,1); gateHigher = clamp((literacy−50)/50,0,1). Rates (config): primary 0.01/day, secondary 0.005/day, higher 0.002/day of the eligible level-count, multiplied by edict toddler/child boosts in those bands. Natural cap: a band's education mix can never exceed what its cohorts actually aged through (advancement only moves existing counts). Result: building schools/universities visibly upgrades teen/youngAdult cohorts over following real days; newborns stay `none`.

### 6.6 Display rounding

Internal floats always. Any displayed count table uses largest-remainder rounding so displayed Σ = `nation.population` exactly; pie percentages from raw floats (1 decimal).

## 7. Jobs & tax

### 7.1 Aggregate allocator (`calculateJobs`, runs after demographics step)

Move `JOB_DEFINITIONS` and `TIER_RANGES` **verbatim** to the new module (source `citizen-job-system.js:9-915`, preserving per-level entries, `basePercentage`, `literacyReq`). Keep as-is: `calculateJobDemand()` caps/normalization (`:1069-1108`), `calculateIncomeModifier(nation)` (`:976-1012`), `calculateUnemploymentRate(happiness, crime)` (`:1114-1130`).

Allocator:
1. `workforce` = Σ ageCounts over `workingBands(nation)` (§7.2).
2. `employed = workforce × (1 − unemploymentRate)`; students/retired/dependents derived: students = teen not in workforce-eligible education path — simplify: report `students ≈ workforce × studentShare` with `studentShare` from old `determineEmploymentStatus` behavior (`population-system.js:909-921` shapes) — P0 picks the exact split and tests Σ = population. Dependents = population − workforce. (Exact student definition is a P0 calibration choice; workforce+dependents identity is mandatory.)
3. Eligibility pools from `educationCounts` summed over working bands: none/primary/secondary/higher person-equivalents. Job literacyReq maps: 0→any pool, ≤25→primary+, ≤50→secondary+, >50→higher (use the definitions' actual thresholds at their lines; keep mapping in config).
4. Fill demand in priority **tier↓, level↓, demand%↓** (old priority `:1298-1302`), consuming pools highest-suitable-first (higher pools can fill lower jobs if higher demand is exhausted — cascade), scaling each bucket's assigned count to demand caps. Bucket income: `avgIncome = (tierMidpoint + levelBonus) × (1 + incomeModifier) × (1 + laborLawsEdictMod)`; `totalIncome = count × avgIncome`. Senior working bucket(s) carry `taxMultiplier 0.5`; child bucket 1.0.
5. Store nonzero buckets only:
```js
jobs: { workforce, employed, unemployed, students, retired, dependents,
        unemploymentRate, totalWages, taxableWages,
        buckets: { <jobKey>: { tier, level, buildingType, title, count, pctOfWorkforce, avgIncome, totalIncome, taxMultiplier } } }
```
`taxableWages = Σ totalIncome × taxMultiplier`. Σ bucket counts = employed (assert in test).

### 7.2 Working-band flags (`workingBands(nation)` — the only place this logic lives)

Base: `['teen','youngAdult','adult','middleAged','older']` (`population-system.js:392,1515`; `citizen-job-system.js:1162`).
- `+ 'senior'` iff seniors-work active: `researchModifiers.seniorsWorkTax > 0 || researchModifiers.seniorsWorkTaxHalf > 0` (server emits the former, `server/research.js:34` + `research-effects.json:484`; legacy reads the latter — accept both, test both). Source research: `assets/data/research/economy-research.js:315`.
- `+ 'child'` iff child-labor active: read `motionModifiers.childLaborEnabled === true || nation.childLaborEnabled === true`. **Plumbing fix in P1:** `applyMotionModifiers` (`server/world-forum.js`) must copy the motion's `childLaborEnabled` fixedEffect (`world-forum.js:585`, `motion-system.js:652,662`) into `motionModifiers` — today nothing server-side sets either field the job code reads.
- Any future edict/research/wonder effect defining `seniorsCanWork`/`childrenCanWork` joins here via the registry (DIRECT channel).
- `elderly` is never included. Military eligibility (teen→older) is **not** changed by labor flags.

### 7.3 Tax

Delete the per-citizen override block `systems/nation-system.js:898-923` (it calls `CitizenJobSystem.getTotalTaxableIncome` on an always-empty client Map; dead server-side because the VM never loads those systems — `server/rules.js:21-43`). Revenue remains `world-core.js:394ff` formula tax on `nation.population`. Never feed bucket wages into tax.

## 8. Creation, AI seeding, migration

- **Player creation** (`server/world-core.js:57-70`, `register()`): after `initialize()`, set `foundedTurn = foundedAtMs-based turn = state.day`, `foundedAtMs = nation.founded`, `prevActualPop` bootstrap via one formula evaluation, then `demographics = seedDemographics(ActualPop)` with ActualPop = 100,000 for a neutral start (verify any gov/religion choice still yields exactly 100,000 — graced/direct are neutralized at age 0). Call `calculateJobs` once so turn 1 already has buckets.
- **AI nations:** find the AI creation path in P0 (ai-manager seeding) and route it through the identical initialization; assert a fresh AI nation also starts at exactly 100,000.
- **Client `Nation` defaults** (`entities/Nation.js:83-87`): `INITIAL_POPULATION` now 100000; `calculatePopulation()` call at `:461` → no-op returning stored population (§5).
- **One-time migration** (version flag on nation record, e.g. `demographics.version` absent ⇒ migrate at load/refresh): derive `foundedTurn` from existing `foundedDay` if present (it is a turn index), else from `founded` timestamp (`elapsedHours = (now−founded)/3.6e6` turns — server boot time vs turn counter skew is acceptable for legacy saves, document it); set `eventLossOffset = 0`; seed demographics with §6.2 proportions × formula ActualPop (formula applies from deploy turn — legacy phantom populations adjust once to build-derived values; this is intended, note it in release notes). Existing `saves/db/` currently contains only 11 AI nations and no player nation — smoke-test migration against it in P4.

## 9. Nations tab People section (the only population UI after P3)

Replace the teaser at `ui/components/tabs/nation-tab.js:1585-1600` in place. Keep `#people` anchor (`:1585`) and sub-nav People button (`:1313`) so tutorial/scroll targets survive. Delete hardcoded `workforce = floor(totalPop×0.6)` (`:1303-1306`) and the `data-tab-switch="population"` button (`:1598`). Work top-to-bottom:

1. **Stat chips row:** Total Population · Growth Δ/day + %/yr (from blob; `—` when absent) · Age (real days) + AgeFactor % · Working-age · Dependents · Dependency ratio · Literacy %. Muted sub-line when age < 35 days: “New-nation adjustment: −30% decaying 1%/day” with days until full; plus “full potential” value from blob (diagnostic only).
2. **Demographics card:** canvas `#demographicsPieChart` (200×200) + legend, following markup precedent `:616-624` (`.pie-chart-container`, canvas, `.pie-legend`). Grouped slices: Children (newborn+infant+toddler+child), Teen, YoungAdult, Adult, MiddleAged, Older, Senior+ (senior+elderly), fixed color per group (config in the renderer, chosen distinguishable + colorblind-checked in P2), legend rows carry `data-label/data-value/data-pct/data-color` attributes. Slice % labels when >5% (pattern `ui/live/game.js:2991`). Side stats: Employed / Unemployed % / Students / Retired / Dependents, education bars for working-age (% none/primary/secondary/higher), last-step births/deaths/migration per real day. Collapsible `<details>` “All age groups” table: 11 rows (count largest-remainder, %, badges: Taxable / Working / Senior half-tax / Child labor) — this is also the canvas accessible fallback.
3. **“Why this number” card:** rows Build (land/infra/tech contributions), AgeFactor + grace status (Grace active · days left / Phasing in · % / Full), Happiness, Disease, Crime, Literacy, Food coverage %, Water coverage %, Military (weighted units, ratio %, band label Too weak/Optimal/Too strong), Direct combined (expandable `<details>` listing each active source + value). Values from `populationGrowth` blob; missing blob ⇒ show total only + “Breakdown available after next turn.”
4. **Jobs card:** chips Workforce · Employed · Unemployment % · Total wages · Taxable wages; table Job · Lv · Workers · % workforce · Avg income · Total (nonzero buckets, sort tier↓ level↓ workers↓); badged senior/child buckets. Footnote: “Tax revenue uses the national formula; wages shown for planning.”

**Renderer:** add `renderDemographicsPieChart()` next to `renderWarUnitsPieChart()` (`ui/live/game.js:2937`), reading legend `data-*` attributes (do not copy the war pie's text-regex parsing), clearing/redrawing slices+labels; call it from the same post-render timeout site (`game.js:4184`) guarded by canvas existence. Reuse existing `number()`/`esc()` helpers; escape every interpolated string. CSS: add `.demo-*`/`.jobs-*` classes to `ui/components/tabs/nation-tab.css` near the existing `.pie-chart-container` styles; remove now-dead teaser styles only if grep shows no other users.

**Data contract (own nation only, §9.3/§11):** `nation.demographics` (§6.1, floats rounded to 2dp in the blob), `nation.jobs` (§7.1), `nation.populationGrowth = { fullBuild, ageRealDays, ageFactor, phase, graceDaysLeft, factors:{build, age, happiness, disease, crime, literacy, foodWater, military, direct}, military:{weightedUnits, ratio, band}, foodRatio, waterRatio, directSources:[{source, value}], forecastPerDay }`. Audit `server/world-view.js` nations-summary builder in P1 and strip all three blobs for non-own nations (own citizens array at `:255` is deleted in P3 regardless).

## 10. Citizens/Population tab removal (P3 sweep — grep-verified checklist)

- **`index.html`:** `entities/Citizen.js` (`:68`), population+tities+jobs scripts (`:102-105`), `citizen-dialog-system.js` (`:181`), `population-tab.css` (`:147`), `population-tab.js` (`:187`), tab button (`:335`), panel div (`:366`). (Other `population` hits at `:39,61` are events/awards data files — keep, registry-audit their effects.)
- **`ui/live/game.js`:** tabs array entry (`:201`), visibility map (`:1458`), renderer map (`:3272`), citizen load block (`:764-776`), `syncCitizens` + callers (`:797-814, 903-904`), boot instance (`:6260-6263`), unload/interval posts (`:6293-6315`), both `openCitizenDialog` handlers (`:5055-5078`, `:5847` dup), `openPopDetailedModal` (`:4790-4794`), military-page “Population efficiency” stat (`:2597` — replace with jobs workforce or drop).
- **Delete files:** `ui/components/tabs/population-tab.js`, `population-tab.css`, `ui/styles/population.css` (confirm sole-use by grep first), `entities/Citizen.js`, `systems/Population/population-system.js`, `citizen-ties-system.js`, `citizen-job-system.js`, `citizen-dialog-system.js` (only after P0 extraction), `core/databases/citizen-database.js`. Stale `.bak` copies (`nation-tab.js.bak`, `nation-modals.js.bak`, `nation-tab.css.bak`) reference citizens — delete them in P3 so grep audits are clean (confirm with user if `.bak` files are intentional backups).
- **UI leftovers:** `renderCitizenPreview` (`nation-tab.js:328-354`, dead but references dialog), `citizenSayText` + `populationDetailedModalContent` (`ui/components/modals/nation-modals.js:776-1123`), `.population-tabs` CSS in `nation-tab.css:976` (verify no remaining user).
- **Server:** `/api/citizens` route (`server.js:1058-1072`), `saveCitizens` command (`server/world-actions.js:252-253`) + impl (`server/world-nation.js:255-263`), `citizens:{}` state (`world.js:274,340`), view citizens array (`world-view.js:255`), military-sell citizen un-mark loop (`server/world-military.js:95-105` — keep `militaryPopulationCommitted` decrement), sovereign-wheel kill-citizens blocks (`systems/Casino/sovereign-wheel-system.js:773-817` → `applyPopulationLoss` or delete after verifying the server loss path).
- **Persistence/core:** citizens extract/hydrate/orphan/domain-list in `core/persistence-bridge.js` (`:121-131,491-499,902,924`), `CitizenDatabase` registration (`core/database-manager.js:27,81`), citizen helpers in `core/data-persistence.js`, legacy hooks in `core/game-engine.js:271-272,1233-1242`, economy-system branches (§4 port-or-lose), global-system demographic aggregation (`systems/World/global-system.js:1420-1462` → demographics blobs), war-system population-truth refs (`systems/War/war-system.js:5,495` — audit each; server aggregate counters stay), tutorial population tasks (`systems/Tutorial/tutorial-tasks.js:45` et al. → retarget to Nations ▸ People anchor or remove; verify `readTab`/`readSection` support first).
- **Docs/tests/scripts:** `docs/persistence.md:42` citizens row, `docs/Systems.md`, `docs/Dependencies.md:314`, `docs/Entities.md`, `docs/Formulas.md` (population section rewrite), `docs/Core.md:104`, `scripts/check-formulas-coverage.js` paths, `tests/persistence-bridge.test.js:151-159` citizens test (replace with demographics-in-nation-record test), `_client_test.js:71-72` probes.

## 11. Config constants (create in `core/config.js`, `FORMULAS.POPULATION_GROWTH` block; delete stale `AGE_FACTOR_DIVISOR` uses and `POPULATION_GROWTH.BASE_RATE` `:194-197`)

| Constant | Default | Meaning |
|---|---|---|
| `INITIAL_POPULATION` | 100000 | Final displayed pop at founding (neutral build) |
| `AGE_FACTOR_AT_FOUNDING` / `AGE_CUT_PER_DAY` / `AGE_FULL_DAYS` | 0.70 / 0.01 / 30 | §3.2 curve |
| `AGE_GAIN_PER_DAY` | 0.0001 | Post-day-30 additive gain (uncapped; `AGE_GAIN_CAP` optional, default none) |
| `GRACE_DAYS` / `PHASE_IN_DAYS` | 30 / 30 | §3.3 |
| `LAND_EXP` / `INFRA_EXP` / `TECH_DIVISOR` | 0.6 / 0.9 / 500 | Build exponents |
| `SCALE_CAP` / `SCALE_PER_DECADE` | 1.6 / 0.12 | §3.2 Scale |
| `BIRTH_BASE` / `DEATH_BASE` per year | 0.035 / 0.010 | §6.3 |
| `MORTALITY_MULT[band]` | §6.3 table | + P0 calibration scalar |
| `FACTOR[ happiness|disease|crime|literacy ]` slopes/clamps | §3.3 table | |
| `FOODWATER_BASE` / per-ratio weight | 0.70 / 0.15 | §3.5 |
| `MILITARY_WEIGHTS`, `MILITARY_LOW`, `MILITARY_HIGH` | §3.6 / 0.10 / 0.45 | |
| `EVENT_RECOVERY_PER_DAY` | 0.005 | §6.4 |
| `POP_FLOOR` / `POP_CEILING` | 1000 / 1e15 | §3.2 clamps |
| `DIRECT_CLAMP` | [0.25, 4] | §3.4 |

## 12. Phases & exit criteria

- **P0 — Extract, registry, pure engine, tests (dark, no wiring).** New module §5; config §11; registry §4 + enumeration/flip tests; calibration of mortality scalar. Exit: all §13 tests green against fixtures; `node --test` still passes (nothing wired yet).
- **P1 — Server wiring.** Refresh order §3.7 (incl. zone-order decision), creation/AI/migration §8, VM injection swap, view own-only stripping, motion-flag plumbing §7.2, motor `applyStagedModifiers` order fix if needed. Exit: boot on a copy of existing `saves/db/`; new nation shows 100,000 and trajectories match §3.2 table per-day for 35 turns; non-own nation payloads contain no blobs (assert in a view test); repeated same-turn refresh does not advance demographics.
- **P2 — Nations-tab People UI (§9).** Exit: browser smoke — pie/jobs/factor cards render from live blobs, fallback text on pre-migration save, console clean, canvas redraws on state push without duplication.
- **P3 — Deletion sweep (§10).** Exit: grep audit — zero live references to `PopulationSystem`, `Citizen*`, `renderPopulationTab`, `/api/citizens`, `saveCitizens` outside `.kilo/plans` and git history; tutorial path still completes or is removed cleanly.
- **P4 — Docs/perf/final verification.** Update docs §10 list; perf: pure-engine benchmark 1,000 nations × 8,760 turns (target: step ≪ 1 ms/nation-turn; whole-suite timing recorded), live `processTurn` timing before/after; full `npm test`, `npm run check`, `node --check` on every touched file, boot smoke on both fresh and existing saves, SSE payload-size sanity for 100-nation view.

## 13. Test checklist (implement in P0/P1, keep green through P4)

**Formula:** founding = exactly 100,000 for every gov/religion fixture; AgeFactor at elapsed 0/1/2/29/30/31/395/730 = .70/.71/.72/.99/1.00/1.0001/1.0365/1.0700 (±1e-9); sell infra 100→90 ⇒ target ×0.9^0.9 same refresh (no seed logic involved — assert by evaluating with changed fixture before any stock code runs); buy infra ⇒ same-refresh rise; Scale monotone in prevPop, capped 1.6; finite/clamp guards (0 land, 0 infra, huge tech ⇒ finite, ≥ floor).
**Grace:** day-15 terrible-stats fixture ⇒ all graced/direct factors 1.0 and ActualPop = Build×AgeFactor; day-45 ⇒ exactly halfway interpolation; day-60 ⇒ full raw factors; Build/Age unaffected at every phase.
**Factors:** military table (pure soldiers r=0/.05/.10/.45/.75/1.45 ⇒ .80/.90/1/1/.76/.60; mixed-weight example); food/water (none .70, farm-only .85, both 1.00 at 100k, independence wonder ⇒ 1.00, project-stock floor rule).
**Registry (§4):** enumeration test + flip tests per channel.
**Demographics:** founding Σ and proportions; births = 0 when reproductive pool = 0; births > 0 proportional to pool; neutral founding net-vital ≈ 0 (±2%); newborn bulge reaches teen band on schedule (peak transfer within days 35–105); static-total churn (720 turns: cohorts age, Σ ≡ ActualPop every turn, none negative); save→load→continue identical to uninterrupted run; two identical 8,760-turn runs byte-identical; education: raise literacy ⇒ teen/youngAdult education shifts over days, newborn stays `none`; catch-up: run 720 turns in one step (24-turn chunks) vs per-turn ⇒ equal within float tolerance; event loss: offset subtracts from next formula output, cohorts lose the allocated amount, offset decays 0.5%/day, Σ ≡ ActualPop throughout.
**Jobs:** founding workforce 69,767 (dependents identity); senior research via both key spellings ⇒ +4,651 at taxMultiplier 0.5; child-labor motion ⇒ +3,488 at 1.0; elderly never in workforce under any flag combination; bucket Σ = employed; literacy pools gate L2 buckets (0 literacy ⇒ only req-0 buckets fill); bucket wages ∝ income modifier; `taxableWages` reflects senior half-tax.
**UI/smoke (P2/P4, manual + jsdom where the repo's harness allows):** People section renders pie/legend/table/jobs from blobs; largest-remainder table Σ = population; no Population tab button/panel/renderer remains reachable; tutorial population task (if retargeted) completes; other-nation view payload has no `demographics`/`jobs`/`populationGrowth` keys.
**Perf:** §12 P4 benchmark recorded in PR description.

## 14. Storage/payload summary

- Per nation record adds: `demographics` (~50 floats), `jobs` (nonzero buckets only, ≤ ~150 entries), `populationGrowth` (diagnostics, recomputed each turn — may be excluded from persistence and rebuilt on first refresh; persisting it is also fine). At thousands of nations this is kilobytes per nation — versus megabytes per small nation under the old per-person model.
- SSE: blobs only on the viewer's own nation (D11); the 64 KB POST lesson applies — no client→server citizen payloads remain at all.

## 15. Risks & invariants to hold while implementing

1. **No circularity:** every ratio uses start-of-turn population; Scale uses previous ActualPop. Never feed the in-progress result back into its own factors.
2. **Feedback damping:** disease/crime/happiness calculators read pollution/literacy/environment (not population directly, except zone `populationDensity` at `world-zone-modifiers.js:110-117` — check any zone stat that reads density before wiring it into refresh order). Factor clamps + phase-in bound oscillation; the 8,760-step stability test is the guard.
3. **Float hygiene:** cohort counts are floats; never floor mid-step. Only `nation.population` (floor) and display rounding are integers.
4. **Determinism:** no `Math.random` in the new engine (old per-person randomness dies with it) — same turn sequence ⇒ same result, which the replay test enforces.
5. **Migration shock is expected:** legacy nations' displayed populations will move to formula values at deploy (§8). Call it out in release notes; do not add smoothing retries.
