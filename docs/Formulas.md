# Sovereignty Epochs — Formula Reference

Every formula here is copied directly from the source code. No paraphrasing, no guessing.

**1 turn = 1 real-world hour = 1 game day.**

---

## Table of Contents

- [Economy](#economy)
  - [1. Starting Values](#1-starting-values)
  - [2. Taxable Income & Tax Revenue](#2-taxable-income--tax-revenue)
  - [3. Land, Infra & Tech Costs](#3-land-infra--tech-costs)
    - [Land (per new 100-mile block, after the first 10 free blocks)](#land-per-new-100-mile-block-after-the-first-10-free-blocks)
    - [Infrastructure (per +1 infra)](#infrastructure-per-1-infra)
    - [Technology (per +1 tech level)](#technology-per-1-tech-level)
  - [4. Sell-Back Rates](#4-sell-back-rates)
  - [5. Citizen Jobs — Income](#5-citizen-jobs--income)
  - [6. Citizen Jobs — Unemployment Rate](#6-citizen-jobs--unemployment-rate)
  - [7. World Bank — Tax Interest](#7-world-bank--tax-interest)
  - [8. World Bank — Bill Interest](#8-world-bank--bill-interest)
  - [9. World Bank — Interest Compounding](#9-world-bank--interest-compounding)
    - [Stacked Tax Interest](#stacked-tax-interest)
    - [Stacked Bill Interest](#stacked-bill-interest)
  - [10. Currency Exchange Rate Formula (Server)](#10-currency-exchange-rate-formula-server)
  - [11. Currency Market — Offer Mechanics](#11-currency-market--offer-mechanics)
  - [12. Trade & Aid Limits](#12-trade--aid-limits)
    - [Aid limits per proposal](#aid-limits-per-proposal)
    - [Trade limits per proposal](#trade-limits-per-proposal)
- [Population & Society](#population--society)
  - [13. Population](#13-population)
  - [14. Citizen Age Groups & Taxability](#14-citizen-age-groups--taxability)
  - [15. Literacy](#15-literacy)
  - [16. Pollution](#16-pollution)
  - [17. Disease](#17-disease)
  - [18. Crime](#18-crime)
  - [19. Happiness](#19-happiness)
  - [20. Environment](#20-environment)
  - [21. Derived Modifiers](#21-derived-modifiers)
    - [Population Efficiency](#population-efficiency)
    - [Military Morale](#military-morale)
    - [Tax Efficiency](#tax-efficiency)
    - [Happiness Modifier](#happiness-modifier)
  - [22. Situation Events](#22-situation-events)
- [Government, Religion & Edicts](#government-religion--edicts)
  - [23. Governments — All Bonuses & Penalties](#23-governments--all-bonuses--penalties)
  - [24. Governments — Complete List (All 17)](#24-governments--complete-list-all-17)
  - [25. Religions — All Bonuses & Penalties](#25-religions--all-bonuses--penalties)
  - [26. Religions — Complete List (All 17)](#26-religions--complete-list-all-17)
  - [27. Government & Religion Cooldowns](#27-government--religion-cooldowns)
  - [28. Edicts — All 16 Categories](#28-edicts--all-16-categories)
    - [Sexual Orientation](#sexual-orientation)
    - [Marriage Limits](#marriage-limits)
    - [Police Stance](#police-stance)
    - [Criminal Reform](#criminal-reform)
    - [Immigration](#immigration)
    - [Education](#education)
    - [Healthcare](#healthcare)
    - [Environment Policy](#environment-policy)
    - [Military Posture](#military-posture)
    - [Taxation Policy](#taxation-policy)
    - [Land Acquisition Policy](#land-acquisition-policy)
    - [Military Procurement Policy](#military-procurement-policy)
    - [Gambling Policy](#gambling-policy)
    - [Censorship Policy](#censorship-policy)
    - [Labor Laws](#labor-laws)
    - [Family Name Laws](#family-name-laws)
  - [29. Edict Synergies](#29-edict-synergies)
- [Buildings & Research](#buildings--research)
  - [30. Building Slot Capacity Rules](#30-building-slot-capacity-rules)
  - [31. Buildings — Improvements](#31-buildings--improvements)
  - [32. Buildings — Projects](#32-buildings--projects)
  - [33. Buildings — Wonders](#33-buildings--wonders)
  - [34. Research System](#34-research-system)
- [Resources](#resources)
  - [35. Resources — Mineral Raw Production](#35-resources--mineral-raw-production)
  - [36. Resources — Mineral Transition (Staging)](#36-resources--mineral-transition-staging)
  - [37. Resources — Food & Water Production](#37-resources--food--water-production)
  - [38. Food & Water Consumable Effects](#38-food--water-consumable-effects)
    - [Food](#food)
    - [Water](#water)
- [Military & War](#military--war)
  - [39. Military Units — Costs & Stats](#39-military-units--costs--stats)
  - [40. Military Unit Effective Strength](#40-military-unit-effective-strength)
  - [41. War — Energy System](#41-war--energy-system)
  - [42. War Slots & Capacity](#42-war-slots--capacity)
  - [43. Conventional Attack Damage Formula (Server)](#43-conventional-attack-damage-formula-server)
  - [44. War — Loot](#44-war--loot)
  - [45. War Loot Drop Rates (Keys & Chests from Battle)](#45-war-loot-drop-rates-keys--chests-from-battle)
  - [46. War — Units Destroyed](#46-war--units-destroyed)
  - [47. War — Infra Damage](#47-war--infra-damage)
  - [48. War — Population Casualties](#48-war--population-casualties)
  - [49. Round Casualties Formula](#49-round-casualties-formula)
  - [50. War Advantages System](#50-war-advantages-system)
    - [Earning Advantages (Attack Streaks)](#earning-advantages-attack-streaks)
    - [Domains](#domains)
    - [Missile Stack & Nuke Stack](#missile-stack--nuke-stack)
    - [Loss of Faith (Interception Bonus)](#loss-of-faith-interception-bonus)
  - [51. War User Statuses (In-Battle Bonuses)](#51-war-user-statuses-in-battle-bonuses)
  - [52. Counter-Mode (Defense Interception)](#52-counter-mode-defense-interception)
  - [53. Casus Belli Multipliers](#53-casus-belli-multipliers)
  - [54. War Type Multipliers](#54-war-type-multipliers)
  - [55. Peace Term Caps](#55-peace-term-caps)
  - [56. Treaty Obligations in War](#56-treaty-obligations-in-war)
  - [57. Missiles & Nukes](#57-missiles--nukes)
  - [58. Iron Curtain — Missile Interception](#58-iron-curtain--missile-interception)
  - [59. Spy Operations — Intuition Costs](#59-spy-operations--intuition-costs)
- [Map & Zones](#map--zones)
  - [60. Map Zones](#60-map-zones)
    - [Zone Effects](#zone-effects)
    - [Zone Effect Values (per stack)](#zone-effect-values-per-stack)
- [Player Progression](#player-progression)
  - [61. Player XP & Leveling](#61-player-xp--leveling)
  - [62. Player Skill Points](#62-player-skill-points)
  - [63. Player Skills — All 16](#63-player-skills--all-16)
  - [64. Full XP Source Table](#64-full-xp-source-table)
- [Casino](#casino)
  - [65. Casino — Blackjack](#65-casino--blackjack)
  - [66. Casino — Keno](#66-casino--keno)
  - [67. Casino — Scratch-Off Cards](#67-casino--scratch-off-cards)
  - [68. Casino — Sovereign Wheel](#68-casino--sovereign-wheel)
  - [69. World Lottery — Keno (In-Casino)](#69-world-lottery--keno-in-casino)
  - [70. World Lottery](#70-world-lottery)
  - [71. Gambler's Dice — Bet Types & Payouts](#71-gamblers-dice--bet-types--payouts)
- [Sports & Wrestling](#sports--wrestling)
  - [72. Sports — Player Attributes & Progression](#72-sports--player-attributes--progression)
    - [Attribute ranges by demographic](#attribute-ranges-by-demographic)
    - [Attribute decay per demographic shift (every 4 seasons)](#attribute-decay-per-demographic-shift-every-4-seasons)
    - [Potential ranges by demographic](#potential-ranges-by-demographic)
    - [Salary formula](#salary-formula)
  - [73. Sports — Season Structure & Fan Gain Per Regular Game](#73-sports--season-structure--fan-gain-per-regular-game)
    - [Global Season Cycle Phases](#global-season-cycle-phases)
    - [Regular Season Fan Gain Formula](#regular-season-fan-gain-formula)
    - [League Standings Points](#league-standings-points)
    - [Championship Qualification](#championship-qualification)
    - [Minimum / Maximum League Size](#minimum--maximum-league-size)
  - [74. Wrestling — Match Grade & Fan Formula](#74-wrestling--match-grade--fan-formula)
    - [Match Grade (0.0 – 5.0 stars)](#match-grade-00--50-stars)
    - [Fan Gain per Match](#fan-gain-per-match)
    - [Championship Unlock Thresholds (by promotion fan count)](#championship-unlock-thresholds-by-promotion-fan-count)
    - [Arena Upgrade Cost Formula](#arena-upgrade-cost-formula)
    - [Weekly Show Rules](#weekly-show-rules)
- [Relics & Equipment](#relics--equipment)
  - [75. Relics](#75-relics)
  - [76. Equipment — Chest Opening & Rarity Tiers](#76-equipment--chest-opening--rarity-tiers)
- [Tokens & Premium](#tokens--premium)
  - [77. Tokens (Premium Currency)](#77-tokens-premium-currency)
    - [What 1 token buys (22 actions)](#what-1-token-buys-22-actions)
  - [78. Gold Streak (Subscription Reward)](#78-gold-streak-subscription-reward)

---

# Economy

## 1. Starting Values

Every new nation begins with these values.

| Stat | Value |
|---|---|
| Money | $10,000,000 |
| Land | 1,000 miles |
| Infrastructure | 100 |
| Technology | 0 |
| Population | 0 (computed from land × infra × age) |
| Happiness | 50 |
| Tax Rate | 2.5% |
| Energy | 100 |
| Intuition | 50 |
| Free Map Blocks | 10 (first 10 blocks cost nothing) |
| Miles per map block | 100 |

---

## 2. Taxable Income & Tax Revenue

```
literacyModifier = 1.0 + (literacy / 100) × 0.5

taxableIncome = floor( (infra / 50) × population × effectiveTech × literacyModifier )
```

If the Citizen Job System is active and citizens have income assigned, the sum of all citizen taxable incomes **replaces** the formula above.

```
taxRate (effective) = 2.5%  (base)
                    + (Taxation skill level × 3.5%)   (max +35% at skill 10)
                    × (1 + edictTaxRateModifier)
                    × equipmentTaxationBonus
                    × relicTaxMult  (Tax Die relic: random ×1.1–×1.6 each turn)

taxRevenue = floor( taxableIncome × (taxRate / 100) × taxEfficiency )
```

`taxEfficiency` is a derived modifier from happiness and crime (see §21).

**Stacking:** Taxes are not collected immediately — they accumulate in a `stackedTaxes` pool. Each turn, that turn's `taxRevenue` is added. See §7 for when interest kicks in.

---

## 3. Land, Infra & Tech Costs

### Land (per new 100-mile block, after the first 10 free blocks)

```
cost = nextBlockNumber × (population / 1000) × 10
```

`nextBlockNumber` = your current block count + 1.

> You own 15 blocks, population = 500,000.
> Cost = 16 × (500,000 / 1,000) × 10 = **$80,000**

### Infrastructure (per +1 infra)

```
cost = (currentInfra + 1) × (population / 1000) × 10
```

> Current infra = 200, population = 500,000.
> Cost = 201 × 500 × 10 = **$1,005,000**

### Technology (per +1 tech level)

```
cost = nextTechLevel × (land / 100) × (infra / 100) × (population / 1000)
```

> Buying tech 51, land = 1,000, infra = 200, population = 500,000.
> Cost = 51 × 10 × 2 × 500 = **$510,000**

---

## 4. Sell-Back Rates

| Asset | You receive |
|---|---|
| Land | 50% of purchase price |
| Infrastructure | 33% of purchase price |
| Technology | 75% of purchase price |

---

## 5. Citizen Jobs — Income

**Every one of the 117 building types** (37 improvements, 41 projects, 39 wonders) creates specific jobs for your citizens. Jobs only appear for buildings your nation owns.

Jobs come in two levels (entry = level 1, management = level 2) across three tiers, with income based on building tier:

| Tier | Building Type | Base Income Range (annual) | Level 2 Bonus (annual) |
|---|---|---|---|
| 1 | Improvements | $25,000 – $50,000 | +$5,000 |
| 2 | Projects | $75,000 – $100,000 | +$10,000 |
| 3 | Wonders | $125,000 – $200,000 | +$15,000 |

**Income modifier** applied to every citizen's base income:

```
literacyMod  =  literacy × 0.01
techMod      =  effectiveTech × 0.001
happinessMod =  (happiness − 50) × 0.005
crimeMod     =  −max(0, crime − 20) × 0.01
diseaseMod   =  −max(0, disease − 10) × 0.01
govGdpMod    =  government.bonuses?.gdp || 0
relGdpMod    =  religion.bonuses?.gdp || 0
laborLawsMod =  nation.edictEffects?.laborLawsModifier || 0

totalModifier = literacyMod + techMod + happinessMod + crimeMod + diseaseMod + govGdpMod + relGdpMod + laborLawsMod
totalModifier = clamp(totalModifier, −0.9, +2.0)

finalIncome = floor( baseIncome × (1 + totalModifier) )
finalIncome = max(1000, finalIncome)    ← $1,000 minimum floor
```

**Tax multiplier:** Tier 2+ jobs from Senior workers (if Senior labor laws active) have taxMultiplier = 0.5 (half taxable income). Otherwise 1.0.

**Taxable wages** = Σ(job.totalIncome × job.taxMultiplier) across all job buckets.

---

## 6. Citizen Jobs — Unemployment Rate

```
unemploymentRate = 0.05  (5% base)
                 + max(0, (50 − happiness)) × 0.002   ← +0.2% per point below 50 happiness
                 + max(0, (crime − 20)) × 0.001        ← +0.1% per point above 20 crime

unemploymentRate = clamp(unemploymentRate, 0.01, 0.50)
```

**Job demand per building type:**
```
capPerBuilding = basePercentage × count
effectiveCap   = max(capPerBuilding × 0.2, capPerBuilding × 0.75)
```
Where `basePercentage` comes from JOB_DEFINITIONS (e.g., farm = 4%, hospital = 3%).

Each building creates 2 job roles (level 1 and level 2) with their own literacy requirements and base percentage splits within the building's cap.

Demand is filled from literacy pools (none/primary/secondary/higher) in descending order of literacy. Higher literacy workers can fill lower-literacy jobs.

---

## 7. World Bank — Tax Interest

Tax interest applies when you let your `stackedTaxes` accumulate too long without collecting.

```
taxInterestRate = baseRate × (1 + usageFactor × 0.5) × (1 + stackFactor × 1.0) × (1 + volatility × 0.5)
                × globalTaxMultiplier
                / lotteryRateImpactMultiplier

where:
  baseRate    = 0.005  (0.5%)
  usageFactor = nationsUsingYourCurrency / totalNations       (0.0 to 1.0)
  stackFactor = nationsWithStackedTaxesOnYourCurrency / nationsUsingYourCurrency
  volatility  = average |currentRate − baseRate| / baseRate across all other currencies

taxInterestRate = clamp(taxInterestRate, 0, 0.15)   ← max 15%
```

`globalTaxMultiplier` is the inverse of the Global Rise Multiplier (see §8) — when global instability rises, tax rates *fall*.

---

## 8. World Bank — Bill Interest

Bills (unpaid expenses, overdue upkeep) accumulate in `stackedBills`. Bill rates are always higher than tax rates.

```
billInterestRate = taxInterestRate × 1.5 + 0.01
                 × globalRiseMultiplier
                 × lotteryRateImpactMultiplier

billInterestRate = clamp(billInterestRate, 0, 0.30)   ← max 30%
```

**Global Rise Multiplier** — based on world conditions:

| Condition | Added to rise |
|---|---|
| ≥95% of nations at war | +0.25 |
| ≥75% at war | +0.15 |
| ≥66% at war | +0.10 |
| ≥50% at war | +0.07 |
| ≥33% at war | +0.03 |
| 100% at peace | +0.20 |
| ≥92% at peace | +0.15 |
| ≥84% at peace | +0.10 |
| ≥76% at peace | +0.07 |
| ≥68% at peace | +0.03 |
| Global disease ≥100 | +0.20 |
| Global disease ≥75 | +0.12 |
| Global disease ≥50 | +0.05 |
| Major global disease outbreak | +0.05 |
| Minor global disease outbreak | +0.02 |
| Global crime ≥81 | +0.20 |
| Global crime ≥61 | +0.12 |
| Global crime ≥41 | +0.05 |
| Global crime ≤20 | −0.05 |
| Taxable pop < 30% | +0.20 |
| Taxable pop < 50% | +0.10 |
| Taxable pop > 70% | −0.10 |
| Taxable pop > 50% | −0.05 |

```
globalRiseMultiplier = max(0.5, min(2.0, 1 + sum of applicable modifiers above))
```

---

## 9. World Bank — Interest Compounding

### Stacked Tax Interest

Interest starts after **12 stacked turns** and compounds every **6 turns** after that.

```
if stackedTurns < 12: interest = 0

compoundCount = floor((stackedTurns − 12) / 6)
interest      = stackedAmount × taxInterestRate × compoundCount
```

### Stacked Bill Interest

Interest starts after **24 stacked turns** and compounds every **12 turns** after that.

```
if stackedTurns < 24: interest = 0

compoundCount = floor((stackedTurns − 24) / 12)
interest      = stackedAmount × billInterestRate × compoundCount
```

---

## 10. Currency Exchange Rate Formula (Server)

Currency rates are computed server-side every turn by multiplying five factors together:

```
newRate = floor( currentRate
                 × usageFactor
                 × circulationFactor
                 × spendingFactor
                 × investFactor
                 × randomFactor )
```

Where:
```
usageFactor      = clamp(1 + (nationsUsingCurrency − 5) × 0.05, 0.5, 1.5)
circulationFactor= clamp(1 + log10(max(totalBalance, 1)) × 0.02, 0.5, 1.5)
spendingFactor   = clamp(1 − (spentRecently / 1,000,000) × 0.1, 0.5, 1.5)
                   (spentRecently decays 10% per turn)
investFactor     = based on net buy/sell pressure over last 72 turns:
                   net > 0: 1 + log(1 + net / 50,000)
                   net < 0: 1 − log(1 + |net| / 16,666)
                   clamped to [0.1, 10.0]
randomFactor     = 0.95 + random() × 0.10   (±5% per turn)
```

**Dominance failsafe:** If ≥75% of active nations use the same currency, that currency's dominance counter increments each turn. Every **3rd consecutive dominant turn**, its rate is multiplied by **0.85** (decays toward balance). The counter resets when that currency falls below 75% dominance.

Currency rates are hard-clamped between **1 and ∞** (server minimum) on the server. The client displays rates in a [25, 400] display band.

---

## 11. Currency Market — Offer Mechanics

The currency market lets nations trade the 6 currencies against each other. All buy orders are paid in **Epoch** (the base currency). Sell orders escrow the currency being sold.

**Key rules:**
- When you place a buy offer, the Epoch payment is immediately moved to **escrow**
- When you place a sell offer, the currency being sold is immediately moved to **escrow**
- Cancelling an offer has a **12-turn delay** before the escrowed funds return to you
- Escrow is returned automatically once the delay passes

**Currency interest rate:** Each currency pays a small daily interest rate on holdings (~0.5% base, fluctuates). This is separate from the exchange rate.

**Currency transfer fee:** When converting between currencies, a transfer fee (~1% base, fluctuates) is deducted from the converted amount:
```
converted = amount × (toRate / fromRate)
fee       = converted × (fromCurrency.transferRate / 100)
received  = floor( max(0, converted − fee) )
```

---

## 12. Trade & Aid Limits

Both trade and aid use the same **5 shared slots** per nation. Slots free up 3 days after the proposal is accepted or rejected.

### Aid limits per proposal

| Item | Maximum |
|---|---|
| Any single resource stage | 1,000 units |
| Total resources (all stages/types) | 5,000 units |
| Currency | $25,000,000 |

### Trade limits per proposal

| Item | Maximum |
|---|---|
| Currency | $25,000,000 |
| Resources | No per-proposal cap |

Currency conversion between different currencies uses the World Bank exchange rates at time of transfer.

---

# Population & Society

## 13. Population

Population is recalculated every turn using a build-based formula with multiplicative factors.

**Core build formula:**
```
C = (INITIAL_POPULATION / AGE_FACTOR_AT_FOUNDING) / (INITIAL_LAND^LAND_EXP × INITIAL_INFRA^INFRA_EXP × (1 + 0/TECH_DIVISOR) × initScale)

where initScale = clamp(1 + SCALE_PER_DECADE × log10(INITIAL_POPULATION / 100000), 1, SCALE_CAP)

fullBuild = C × land^LAND_EXP × infra^INFRA_EXP × (1 + effectiveTech / TECH_DIVISOR) × scale
scale     = clamp(1 + SCALE_PER_DECADE × log10(prevPop / 100000), 1, SCALE_CAP)
effectiveTech = nation.tech + sharedTechnology
```

**Age factor:**
```
ageFactor(days) = AGE_FACTOR_AT_FOUNDING + AGE_CUT_PER_DAY × days          (days ≤ AGE_FULL_DAYS)
                = 1.0 + AGE_GAIN_PER_DAY × (days - AGE_FULL_DAYS)          (days > AGE_FULL_DAYS, capped at AGE_GAIN_CAP)
```

Default values: `AGE_FACTOR_AT_FOUNDING = 0.70`, `AGE_CUT_PER_DAY = 0.01`, `AGE_FULL_DAYS = 30`, `AGE_GAIN_PER_DAY = 0.0001`, `AGE_GAIN_CAP = null` (uncapped).

**Grace period (first 60 days):** All factors are neutralized to 1.0 for the first 30 days, then phase in linearly over days 30–60.

**Multiplicative factors (all graced during grace period):**
```
fH = clamp(HAPPINESS_FACTOR.base + HAPPINESS_FACTOR.slope × happiness, ...HAPPINESS_FACTOR.clamp)
   = clamp(0.80 + 0.004 × happiness, 0.80, 1.20)

fD = clamp(DISEASE_FACTOR.base + DISEASE_FACTOR.slope × disease, ...DISEASE_FACTOR.clamp)
   = clamp(1.0 - 0.003 × disease, 0.70, 1.15)

fC = clamp(CRIME_FACTOR.base + CRIME_FACTOR.slope × crime, ...CRIME_FACTOR.clamp)
   = clamp(1.0 - 0.002 × crime, 0.80, 1.10)

fL = clamp(LITERACY_FACTOR.base + LITERACY_FACTOR.slope × literacy, ...LITERACY_FACTOR.clamp)
   = clamp(0.85 + 0.003 × literacy, 0.85, 1.15)

fFW = clamp(FOODWATER_BASE + FOODWATER_WEIGHT × foodRatio + FOODWATER_WEIGHT × waterRatio, FOODWATER_BASE, 1.0)
    = clamp(0.70 + 0.15 × foodRatio + 0.15 × waterRatio, 0.70, 1.0)
    (foodRatio/waterRatio = 0–1 based on production vs consumption; wonders can set to 1.0)

fM = military factor based on weighted military units / prevPop:
    weighted = Σ(militaryUnits[type] × MILITARY_WEIGHTS[type])
    r = weighted / max(prevPop, 1)
    if r < MILITARY_LOW (0.10): fM = 0.80 + 2.0 × r
    else if r ≤ MILITARY_HIGH (0.45): fM = 1.0
    else: fM = max(0.60, 1 - 0.8 × (r - 0.45))
    clamped to [0.60, 1.0]
    Weights: soldier=1, spy=2, tank=4, aircraft=6, missile=8, ship=10, nuke=20

directProduct = product of all direct modifiers (government/religion populationGrowth, edicts birth/immigration, research growth, motions, zones, automobiles +10%, basicNeeds +15%)
clamped to [0.25, 4.0]
```

**Final population:**
```
actualPop = floor( fullBuild × ageFactor × gH × gD × gC × gL × gFW × gM × gDirect - eventLossOffset )
clamped to [POP_FLOOR (1000), POP_CEILING (1e15)]
```

Where `gX = gracedFactor(X, ageRealDays)` applies grace period phase-in.

---

## 14. Citizen Age Groups & Taxability

Citizens are tracked in 11 aggregate age bands with deterministic progression. Age bands, their real-day ranges, and workforce/tax status:

| Age Group | Real days old | Workforce | Taxable | Reproductive |
|---|---|---|---|---|
| Newborn | 0–5 | No | No | No |
| Infant | 5–12 | No | No | No |
| Toddler | 12–20 | No | No | No |
| Child | 20–35 | No | No | No |
| Teen | 35–105 | Yes | Yes | No |
| Young Adult | 105–175 | Yes | Yes | **Yes** |
| Adult | 175–245 | Yes | Yes | **Yes** |
| Middle Aged | 245–315 | Yes | Yes | **Yes** |
| Older | 315–335 | Yes | Yes | No |
| Senior | 335–355 | * | Half-tax* | No |
| Elderly | 355+ | No | No | No |

*Senior workforce and half-tax require "Seniors Work" research. Child workforce and full tax require "Child Labor" motion.

**Base vital rates:**
- Birth rate: 3.5% annually (applied to reproductive cohorts only)
- Death rate: 1% annually (age-weighted multipliers)
- Migration: 0.5% annually (plug to match formula total)

**Education advancement:** Citizens advance education levels based on literacy gates:
- Primary: literacy > 0, rate 1.0%/day
- Secondary: literacy > 25, rate 0.5%/day  
- Higher: literacy > 50, rate 0.2%/day

---

## 15. Literacy

Literacy ranges from 0 to 100. It is calculated from your effective tech level plus building bonuses.

```
literacy = min(100,
    baseLiteracyFromTech
  + improvementEffects.literacyBonus       ← Schools
  + projectEffects.literacyBonus           ← Universities
  + wonderEffects.literacyBonus            ← Universal Education wonder
)
```

Base literacy from tech uses a piecewise function capped at 100.

---

## 16. Pollution

Pollution is a running total of all sources minus all reductions, then multiplied by a final multiplier. Range: −500 to +500.

**Sources that add pollution:**

| Building / Project | Pollution added |
|---|---|
| Each raw-resource production improvement (Steel Mill, Bronze Smelter, Lead Refinery, Aluminum Smelter, Copper Refinery, Uranium Enrichment Plant, Gasoline Refinery) | +75 each |
| Each transition improvement (Steel Foundry, Bronze Casting, Lead Casting, Aluminum Extrusion, Copper Drawing, Uranium Fuel Fabrication, Gasoline Blending) | +125 each |
| Factory | +50 each |
| Research Lab | +25 each |
| Missile Silo | +50 each |
| Iron Curtain | +50 each |
| Nuclear Shield | +50 each |
| Spy Operations Center | +50 each |
| Enhanced Barracks | +75 each |
| Enhanced Factories | +150 each |
| Enhanced Airforces | +225 each |
| Enhanced Navy | +300 each |
| Sports Betting | +200 each |
| Nuclear Warhead Facility (wonder) | +50 each |
| Enhanced Nuclear Warheads (wonder) | +100 each |

**Wonder effects on sources (applied before totaling):**
- **Clean Mine Operations wonder:** raw-resource production improvements produce only 25% of their normal pollution (×0.25).
- **Supreme Mining wonder:** adds +50 pollution per raw-resource improvement on top.
- **Clean Assembly Operations wonder:** transition improvements produce 50% of their normal pollution (×0.50).
- **Supreme Manufacturing wonder:** adds +75 pollution per transition improvement on top.
- **Green Technology Institute wonder:** Research Lab pollution halved (×0.50).
- **Supreme Military Command wonder:** when any military improvement (Barracks, Factory, Airforce Base, Harbor) is at max stack (5), that improvement also adds: Barracks +25/each, Factory +50/each, Airforce Base +75/each, Harbor +100/each.

**Buildings / projects that reduce pollution:**

| Building / Project | Reduction |
|---|---|
| Recycling Center | −300 each |
| + Enhanced Recycling project | −300 more each (total −600) |
| + Supreme Recycling wonder | −600 more each instead (total −900, replaces project bonus) |
| Park | −75 each |
| + Park Expansion project | −75 more each (total −150) |
| + National Parks System wonder | −75 more each (total −150) |
| Tree Plantation | −150 each |
| + Arboretum Initiative project | −150 more each (total −300) |
| + Ancient Forest Preserve wonder | −150 more each (total −300) |
| Community Garden | −60 each |
| + Green Space Initiative project | −60 more each (total −120) |
| Urban Arboretum | −110 each |
| Wetlands Preserve | −140 each |
| Waste Treatment Plant | −180 each |
| + Zero Waste Initiative project | −180 more each (total −360) |
| Emissions Scrubber Tower | −160 each |
| Bioremediation Center | −130 each |
| Military Salvage project | −50 each |
| Food Production project | −100 each |
| Water Production project | −100 each |
| Carbon Capture Program project | −10% of all transition-improvement pollution |
| Public Transit Expansion project | −50 per Harbor and per Airforce Base |
| Urban Forestry Program project | −200 flat |
| EPA Agency project | −250 flat |
| Carbon Sequestration Facility wonder | −600 flat |
| Atmospheric Filtration Dome wonder | −700 flat |
| National Arboretum wonder | −400 flat |
| Great Wetlands Restoration wonder | −500 flat |
| Zero Emission Zone wonder | −300 flat, plus removes all Harbor (−50 each) and Airforce Base (−75 each) pollution |

**Final multipliers (applied to the running total last):**

```
pollutionMultiplier = 1.0
  − 0.15  (if Clean Air Regulations project active)
  − 0.10  (if Global Climate Accord wonder active)
  + edictEffects.pollutionModifier

pollution = max(−500, min(500, floor(totalPollution × max(0, pollutionMultiplier))))
```

If the **Unburning Torch relic** is held: `pollution = floor(pollution × relicBoosts.pollutionMult)` (halves it).

---

## 17. Disease

Range: −100 to +100. Negative values mean very healthy; positive means disease is present.

```
disease = 0  (base)
        + (pollution × 0.1)
        − (improvementEffects.diseaseReduction × 100)       ← Hospitals
        − (projectEffects.ambulanceDiseaseReduction × 100)  ← Ambulance Hub
        − (wonderEffects.universalHealthcareDiseaseReduction × 100)  ← Universal Healthcare wonder
        + (50 − environment) × 0.2
        + edictEffects.diseaseModifier

disease = max(−100, min(100, disease))
```

If the **Ashes of Ancestors relic** is held: disease is forced to 0.

---

## 18. Crime

Range: −100 to +100. Lower is better.

```
crime = 0  (base)
      − (improvementEffects.crimeReduction × 100)       ← Police Stations
      − (projectEffects.swatCrimeReduction × 100)       ← SWAT Police
      + (improvementEffects.crimeIncrease × 100)        ← Casinos
      + (projectEffects.sportsBettingCrimeIncrease × 100)  ← Sports Betting
      − (literacy × 0.2)
      − (happiness − 50) × 0.1
      + edictEffects.crimeModifier

crime = max(−100, min(100, crime))
```

If the **Unbreakable Lock relic** is held: `crime = floor(crime × relicBoosts.crimeMult)` (reduces by 33%).

---

## 19. Happiness

Range: 0 to 100. Base is 50.

```
happiness = 50
          + edictEffects.happinessModifier
          − (pollution × 0.1)
          − (disease × 0.20)
          − (crime × 0.10)
          + (literacy × 0.10)
          + (improvementEffects.happinessBonus × 100)
          + (improvementEffects.treeHappinessBonus × 2)   ← Tree Plantations
          + (projectEffects.happinessBonus × 100)
          + (wonderEffects.happinessBonus × 100)
          + relicBoosts.happinessAdd                      ← Mask of Joy relic: +30

happiness = round(happiness × governmentHappinessBonus × religionHappinessBonus)
happiness = max(0, min(100, happiness))
```

---

## 20. Environment

Range: 0 to 100.

```
environment = 50 − (pollution × 0.1)
            + edictEffects.environmentModifier
            + (wonderEffects.environmentBonus × 100)
            + (improvementEffects.treeEnvironmentBonus × 5)  ← Tree Plantations

environment = max(0, min(100, round(environment)))
```

---

## 21. Derived Modifiers

These are calculated from happiness and crime, then used in population, tax, and military formulas.

### Population Efficiency
```
populationEfficiency = max(0.5, min(1.5,  1.0 + (happiness − 50) × 0.01))
```
At happiness 50 → 1.0. At happiness 100 → 1.5. At happiness 0 → 0.5.

### Military Morale
```
militaryMorale = max(0.5, min(1.5,  baseMorale × (1.0 + (happiness − 50) × 0.005)))
```
`baseMorale` starts at 1.0 and is set by your government type and religion.

### Tax Efficiency
```
taxEfficiency = max(0.5, min(1.5,  1.0 + (happiness − 50) × 0.005 − crime × 0.005))
```

### Happiness Modifier
```
happinessModifier = max(0.5, min(2.0,  happiness / 50))
```

---

## 22. Situation Events

Random situation events fire on a schedule and require a player choice. Each choice has different stat effects.

| System | Interval |
|---|---|
| Population Situations | Every 3 game days |
| Nation Situations | Every 5 game days |
| Military Situations | Every 4 game days |

Effects from chosen options last for a set duration, tracked by the system. Situations in the military category are further tagged `war` or `peace` — only the appropriate ones can fire depending on whether your nation is at war.

---

# Government, Religion & Edicts

## 23. Governments — All Bonuses & Penalties

Each government gives 3 bonuses and 2 penalties. Values shown are multipliers applied to the relevant stat (e.g., `gdp: 0.10` = +10% GDP; `militaryStrength: 0.90` = −10% military strength).

| Government | Bonuses | Penalties |
|---|---|---|
| Liberal Democracy | GDP +10%, Happiness +12%, Research Cost −10% | Military Strength −10%, Military Upkeep +10% |
| Constitutional Monarchy | Happiness +10%, Land Upkeep −10%, Infra Upkeep −8% | GDP −8%, Crime +8% |
| Communist State | GDP +10%, Military Upkeep −10%, Improvement Cost −10% | Happiness −15%, Pollution +10% |
| Theocratic Republic | Happiness +12%, Disease −8%, Land Cost −10% | Tech Cost +10%, Military Strength −10% |
| Military Junta | Ground Unit Efficiency +15%, Air Unit Efficiency +12%, Sea Unit Efficiency +10% | Happiness −15%, Military Upkeep +12% |
| Corporatist State | GDP +10%, Improvement Cost −10%, Military Upkeep −8% | Crime +10%, Infra Cost +10% |
| Direct Democracy | Happiness +12%, Land Upkeep −8%, Research Cost −8% | Military Strength −10%, Tech Cost +10% |
| Technocracy | Tech Cost −15%, Research Cost −12%, Infra Upkeep −10% | Happiness −10%, Crime +8% |

(Government list continues with more types in-game — these are the first 8.)

---

## 24. Governments — Complete List (All 17)

The first 8 were in §23. Here are the remaining 9, all using the same bonus/penalty structure.

| Government | Bonuses | Penalties |
|---|---|---|
| Federal Republic | Happiness +10%, Land Cost −8%, Tech Cost −8% | Military Strength −10%, Military Upkeep +8% |
| Single-Party State | GDP +10%, Improvement Cost −10%, Military Upkeep −8% | Happiness −10%, Pollution +10% |
| Anarcho-Communism | Happiness +14%, Land Upkeep −10%, Crime −8% | Military Strength −15%, Military Upkeep +15% |
| Absolute Monarchy | Ground Unit Efficiency +10%, Land Cost −10%, Improvement Cost −10% | Happiness −12%, Infra Upkeep +12% |
| Merchant Republic | GDP +15%, Tech Cost −10%, Land Cost −8% | Military Strength −12%, Military Upkeep +12% |
| Gerontocracy | Military Morale +10%, Land Upkeep −10%, Infra Upkeep −8% | Tech Cost +15%, GDP −10% |
| Oligarchy | GDP +10%, Improvement Cost −12%, Military Upkeep −8% | Happiness −18%, Tech Cost +12% |
| Aristocracy | Land Cost −15%, Land Upkeep −10%, Military Morale +10% | Happiness −12%, GDP −10% |
| Colonial Empire | GDP +12%, Infra Cost −10%, Military Strength +8% | Happiness −18%, Land Upkeep +15% |

---

## 25. Religions — All Bonuses & Penalties

Each religion gives 3 bonuses and 2 penalties, applied as multipliers to the relevant stat.

| Religion | Bonuses | Penalties |
|---|---|---|
| Atheism | GDP +10%, Research Cost −12%, Infra Upkeep −8% | Military Strength −8%, Happiness −8% |
| Monotheism | Happiness +12%, Land Upkeep −10%, Population Growth +8% | Tech Cost +8%, Research Cost +8% |
| Polytheism | Happiness +10%, Improvement Cost −8%, Land Cost −8% | Crime +10%, Military Upkeep +8% |
| Buddhism | Happiness +14%, Military Morale +10%, Infra Upkeep −8% | Military Strength −12%, GDP −8% |
| Hinduism | Happiness +10%, Population Growth +10%, Improvement Cost −8% | Crime +10%, Tech Cost +8% |
| Shintoism | Happiness +10%, Land Upkeep −10%, Infra Upkeep −10% | Military Strength −10%, Tech Cost +8% |
| Islam | Happiness +12%, Military Morale +12%, Land Cost −8% | GDP −8%, Infra Cost +8% |
| Christianity | Happiness +10%, Land Upkeep −10%, Improvement Cost −8% | Military Strength −8%, Tech Cost +8% |

(Religion list continues with more types in-game — these are the first 8.)

---

## 26. Religions — Complete List (All 17)

The first 8 were in §25. Here are the remaining 9.

| Religion | Bonuses | Penalties |
|---|---|---|
| Orthodoxy | Military Morale +10%, Research Cost −8%, Infra Upkeep −10% | Tech Cost +10%, GDP −8% |
| Judaism | GDP +10%, Tech Cost −8%, Research Cost −10% | Military Strength −10%, Land Cost +8% |
| Scientology | Happiness +12%, GDP +8%, Military Upkeep −8% | Crime +10%, Infra Cost +10% |
| Pastafarianism | Happiness +14%, Research Cost −10%, Infra Upkeep −8% | Military Strength −12%, GDP −8% |
| Norse Paganism | Military Morale +15%, Military Strength +10%, Land Cost −8% | Happiness −10%, Infra Upkeep +10% |
| Zoroastrianism | Military Morale +12%, GDP +10%, Research Cost −8% | Infra Cost +10%, Population Growth −8% |
| Taoism | Happiness +14%, Infra Upkeep −10%, Tech Cost −8% | Military Strength −12%, GDP −8% |
| Druidism | Happiness +12%, Land Upkeep −12%, Improvement Cost −8% | Military Strength −10%, Research Cost +10% |
| Voodoo | Military Morale +12%, Happiness +10%, Improvement Cost −8% | GDP −8%, Tech Cost +10% |

---

## 27. Government & Religion Cooldowns

| Action | Default Cooldown | With Monument Wonder |
|---|---|---|
| Change government | 14 turns | 7 turns |
| Change religion | 14 turns | 7 turns |
| Change faction color | 28 turns | 28 turns (no reduction) |
| Change national food | 14 turns (after food production unlocked) | — |
| Change national water | 14 turns (after water production unlocked) | — |

The Government/Religious Statue locks its choice **permanently** until the matching Monument wonder is built. Once built, the 14-turn (or 7-turn) cooldown applies per change.

Changing Sexual Orientation or Marriage Limits edicts triggers a **50% happiness penalty** for affected citizens for 30 days. You get **one free pass** that skips this penalty on first use.

Edict general cooldown: **30 days** per category.

Renaming your ruler or nation costs **1 token** (no cooldown beyond the token cost).

---

## 28. Edicts — All 16 Categories

Edicts are nation-wide policies you set once and change with a **30-day cooldown**. All edicts start **locked** — you must unlock each category before its effects apply. You get one free pass that bypasses the cooldown on the two dangerous categories (Sexual Orientation and Marriage Limits).

**Default starting edicts** (every new nation begins here):

| Category | Default Stance |
|---|---|
| Sexual Orientation | No Preference |
| Marriage Limits | Monogamy (2) |
| Police Stance | Pacifist |
| Criminal Reform | None |
| Immigration | Closed |
| Education | Private |
| Healthcare | Private |
| Environment | Open Pollution |
| Military Posture | At Ready |
| Taxation | Normal Tariffs |
| Land Acquisition | Balanced |
| Military Procurement | Standard |
| Gambling | Regulated |
| Censorship | Slightly Censored |
| Labor Laws | 9-5 Standard |
| Family Name Laws | Spouse A |

---

### Sexual Orientation

| Stance | Effect |
|---|---|
| Straight Only | Birth rate +10% |
| Gay Only | Happiness +15, Crime −15, Birth rate −75% |
| No Preference | No change |

### Marriage Limits

| Stance | Max Spouses |
|---|---|
| Monogamy (2) | 2 |
| Limited Polygamy (3) | 3 |
| Full Polygamy (4) | 4 |

### Police Stance

| Stance | Happiness | Crime | Criminal Kill Chance |
|---|---|---|---|
| Pacifist | +10 | +20 | 0% |
| Enforced | 0 | 0 | 5% |
| Lethal | −10 | −30 | 25% |

### Criminal Reform

| Stance | Cost per criminal | Reform chance | Reoffend chance |
|---|---|---|---|
| None | 0 | unchanged | unchanged |
| Relaxed | 0.000005% of revenue | 30% | 40% |
| Strong | 0.0000132% of revenue | 70% | 10% |

### Immigration

| Stance | Immigration bonus |
|---|---|
| Closed | 0 |
| Selective | +5% |
| Open | +15% |

### Education

| Stance | Cost | Happiness | Literacy boost (toddlers/children) |
|---|---|---|---|
| Private | 0 | −10 | 0 |
| Selective | 0.000000388% of revenue each | 0 | +20% |
| Public | 0.00000388% of revenue each | +10 | +50% |

### Healthcare

| Stance | Cost | Disease | Disease spawn reduction |
|---|---|---|---|
| Private | 0 | 0 | 0 |
| Selective | 0.00000066% of revenue per person | −10 | −10% |
| National | 0.000000659% of revenue per demographic | −20 | −33% |

### Environment Policy

| Stance | Pollution | Environment | Upkeep modifier |
|---|---|---|---|
| Open Pollution | +20% | −10 | 0 |
| Reduced | 0 | 0 | +5% |
| Actively Clean | −20% | +10 | +10% |

### Military Posture

| Stance | Unit Effectiveness | Unit Upkeep |
|---|---|---|
| On Leave | −10% | −10% |
| At Ready | 0 | 0 |
| High Alert | +10% | +10% |

### Taxation Policy

| Stance | Happiness | Tax Rate modifier |
|---|---|---|
| Heavy Tariffs | −15 | +15% |
| Normal | 0 | 0 |
| Light Tariffs | +15 | −15% |

### Land Acquisition Policy

| Stance | Land Cost | Infra Cost |
|---|---|---|
| Cheap Land / Expensive Infra | −30% | +30% |
| Balanced | 0 | 0 |
| Expensive Land / Cheap Infra | +30% | −30% |

### Military Procurement Policy

| Stance | Purchase Cost | Upkeep Cost |
|---|---|---|
| Cheap Units / High Upkeep | −30% | +30% |
| Standard | 0 | 0 |
| Expensive Units / Low Upkeep | −15% | +15% |

### Gambling Policy

| Stance | Happiness | Crime |
|---|---|---|
| Prohibited | −5 | −10 |
| Regulated | 0 | 0 |
| Open Gambling | +10 | +15 |

### Censorship Policy

| Stance | Happiness | Crime | Immigration |
|---|---|---|---|
| Free Speech | +5 | +30 | +10% |
| Slightly Censored | 0 | 0 | 0 |
| Highly Censored | −5 | +30 | −10% |

### Labor Laws

| Stance | Citizen Income | Happiness |
|---|---|---|
| Extended Shifts | +15% | −15 |
| 9-5 Standard | 0 | 0 |
| Half Weeks | −15% | +15 |

### Family Name Laws

| Stance | Rule |
|---|---|
| Spouse A | Takes Spouse A's last name |
| Spouse B | Takes Spouse B's last name |
| Random | Randomly picks one |
| Hyphenate | Hyphenates both names |

---

## 29. Edict Synergies

When specific combinations of edict stances are all active simultaneously, a hidden synergy bonus unlocks. There are **50 synergies** (25 "good" and 25 "bad"). They are hidden until you match the required stances. Some require a minimum nation age (in days) and minimum land/infra/tech levels. Some require prior synergies as prerequisites.

Synergies are split into 5 tiers:

| Tier | Min days active | Requirement gates |
|---|---|---|
| 1 | 0 days | None |
| 2 | 30 days | None |
| 3 | 60 days | Need 1,500 land, infra, or tech |
| 4 | 90 days | Need 3,250 of two stats |
| 5 | 120 days | Need 5,000 of two stats; some require prior synergies |

**Example good synergies (from the raw data):**

| Synergy | Required Stances | Key Effects |
|---|---|---|
| Cradle of Care (T1) | Healthcare: National, Education: Public, Police: Enforced | +5 happiness, −5 disease, +5% youth literacy, +5% infra upkeep, −3% birth rate |
| Social Contract (T2) | Taxation: Heavy, Healthcare: National, Education: Public | +10 happiness, −10 disease, +8% youth literacy, +4% tax rate, +4% crime, −4% birth rate |
| Green Utopia (T3) | Environment: Clean, Healthcare: National, Education: Public, Immigration: Open | +15 happiness, −15 disease, +12 environment, +12% immigration, +10% youth literacy, −8% military effectiveness |
| The Social Contract (T4) | Taxation: Heavy, Healthcare: National, Education: Public, Environment: Clean, Immigration: Open | +20 happiness, −20 disease, +15% youth literacy, +15 environment, +15% immigration, +8% tax rate, −8% military |
| Apex Republic (T5) | 13 specific stances required | +15 happiness, +8% tax, −8 crime, −8 disease, +8 environment, +8% immigration, +6% military effectiveness, +6% birth rate, −4% military cost, −4% land cost |

**Example bad synergies (deliberately negative):**

| Synergy | Required Stances | Key Effects |
|---|---|---|
| Garrison of Fear (T1) | Immigration: Closed, Police: Lethal, Healthcare: Private | −8 crime, +6% military effectiveness, −12 happiness, +6 disease |
| Tax Farm (T1) | Taxation: Heavy, Healthcare: Private, Education: Private | +12% tax rate, −12 happiness, −8% youth literacy |
| The Iron Empire (T5) | Military: Alert, Procurement: Cheap, Police: Lethal, Taxation: Heavy, Censorship: High, Environment: Open | +22% military effectiveness, −12% military cost, +12% tax, −15 crime, −18 happiness, +18% pollution, −12% immigration |

---

# Buildings & Research

## 30. Building Slot Capacity Rules

Before you can build, you need available slots. The rule depends on building tier:

| Tier | Slot Rule |
|---|---|
| Improvements | 1 slot per 50 infra (e.g. 500 infra = 10 improvement slots) |
| Projects | 1 slot per 1,000 land (e.g. 5,000 land = 5 project slots) |
| Wonders | No slot cap — only a **28-turn cooldown** between wonder builds |

Broadcasting Network is the only project that **does not occupy a project slot**.

Permanent buildings (Government Statue, Religious Statue) **cannot be demolished** once built. Projects/wonders that are prerequisites for other owned buildings cannot be demolished until their dependents are removed first.

---

## 31. Buildings — Improvements

All improvements have a maximum stack count. Here are all improvements with their cost and max count.

| Improvement | Cost | Max | Key Effect |
|---|---|---|---|
| Port | $800,000 | 4 | +1 trade partner slot per port |
| Barracks | $1,500,000 | 5 | +10% soldier effectiveness each (doubles to +20% with Enhanced Barracks project) |
| Factory | $2,000,000 | 5 | +10% tank effectiveness each (doubles to +20% with Enhanced Factories project) |
| Airforce Base | $2,800,000 | 5 | +10% aircraft effectiveness each (doubles to +20% with Enhanced Airforces project) |
| Harbor | $2,500,000 | 5 | +10% ship effectiveness each (doubles to +20% with Enhanced Navy project) |
| Embassy | $1,200,000 | 5 | +1 friend/foe slot each |
| Foreign Affairs Office | $3,500,000 | 1 | Required for all diplomatic actions |
| Internal Affairs Office | $3,000,000 | 1 | Allows selecting 10 domestic policies |
| Hospital | $900,000 | 5 | −5% disease per hospital (max −25%) |
| Police Station | $750,000 | 5 | −5% crime per station (max −25%) |
| Recycling Center | $1,100,000 | 5 | −300 pollution each |
| School | $1,000,000 | 5 | +7.5% literacy per school (max +37.5%) |
| Casino | $1,800,000 | 5 | +5% taxable income each; raises crime and reduces happiness |
| Park | $650,000 | 5 | −75 pollution, +environment, +happiness each |
| Research Lab | $2,200,000 | 4 | 2.5% of net income → research per lab (max 4 labs = 10%); +5 pollution +5 disease each |
| Tree Plantation | $450,000 | 5 | −150 pollution, +environment, +happiness each |
| Farm | $500,000 | 5 | Feeds 1,000,000 population each; at 5 stacks adds +50% bonus (5M → 7.5M) |
| Well | $500,000 | 5 | Provides water for 1,000,000 population each; at 5 stacks adds +50% bonus |
| Steel Mill | varies | 5 | Produces steel raw resources; +75 pollution each |
| Bronze Smelter | varies | 5 | Produces bronze raw resources; +75 pollution each |
| Lead Refinery | varies | 5 | Produces lead raw resources; +75 pollution each |
| Aluminum Smelter | varies | 5 | Produces aluminum raw resources; +75 pollution each |
| Copper Refinery | varies | 5 | Produces copper raw resources; +75 pollution each |
| Uranium Enrichment Plant | varies | 5 | Produces uranium raw resources; +75 pollution each |
| Gasoline Refinery | varies | 5 | Produces gasoline raw resources; +75 pollution each |
| Steel Foundry | varies | 5 | Transitions steel stages; +125 pollution each |
| Bronze Casting | varies | 5 | Transitions bronze stages; +125 pollution each |
| Lead Casting | varies | 5 | Transitions lead stages; +125 pollution each |
| Aluminum Extrusion | varies | 5 | Transitions aluminum stages; +125 pollution each |
| Copper Drawing | varies | 5 | Transitions copper stages; +125 pollution each |
| Uranium Fuel Fabrication | varies | 5 | Transitions uranium stages; +125 pollution each |
| Gasoline Blending | varies | 5 | Transitions gasoline stages; +125 pollution each |
| Community Garden | varies | 5 | −60 pollution each |
| Urban Arboretum | varies | 5 | −110 pollution each |
| Wetlands Preserve | varies | 5 | −140 pollution each |
| Waste Treatment Plant | varies | 5 | −180 pollution each |
| Emissions Scrubber Tower | varies | 5 | −160 pollution each |
| Bioremediation Center | varies | 5 | −130 pollution each |

---

## 32. Buildings — Projects

Projects require a minimum tech level and have a maximum count. Key ones:

| Project | Cost | Max | Tech Req | Key Effect |
|---|---|---|---|---|
| Missile Silo | $8,000,000 | 3 | 500 | Produces 1 missile/day, stores 5 missiles per silo |
| Iron Curtain | $12,000,000 | 3 | 500 | 15% missile interception per system (max 45% at 3) |
| Command Center | $9,000,000 | 3 | 750 | +1 offensive and +1 defensive war slot each (base is 2 slots) |
| Military Academy | $28,000,000 | 1 | 1,500 | Increases unit % caps: soldiers 20%→30%, tanks 10%→20%, aircraft 7.5%→10%, ships 5%→7.5% |
| National University | $10,000,000 | 3 | 500 | +10% literacy, +3 happiness, −5% tech cost per university |
| Advanced University | $20,000,000 | 1 | 600 | Prereq for Great Library; reduces tech cost by 3.33% per National University |
| Ambulance Hub | $6,000,000 | 3 | 500 | −10% disease, +5 happiness each |
| Government Statue | $32,000,000 | 1 | 1,000 | **Permanent** — locks government choice forever |
| Religious Statue | $32,000,000 | 1 | 1,000 | **Permanent** — locks religion choice forever |
| Spy Operations Center | $11,000,000 | 5 | 750 | Produces 3 spies/day, stores 10 spies per center |
| SWAT Operations Center | $8,000,000 | 3 | 750 | −15% crime, +2 happiness each |
| Advanced Research Institute | $15,000,000 | 1 | 1,000 | Labs give 3.5% income to research each (was 2.5%); +1 pollution +1 disease per lab |
| Sports Betting | $15,000,000 | 1 | 600 | +33% taxable income, +33% crime |
| Enhanced Barracks | $20,000,000 | 1 | 750 | Doubles barracks effectiveness (+10% → +20% per barracks) |
| Enhanced Factories | $26,000,000 | 1 | 1,000 | Doubles factory effectiveness (+10% → +20% per factory) |
| Enhanced Airforces | $32,000,000 | 1 | 1,250 | Doubles airforce base effectiveness |
| Enhanced Navy | $28,000,000 | 1 | 1,100 | Doubles harbor effectiveness |
| Broadcasting Network | $10,000,000 | 1 | 300 | Enables World Forum color voting and Congress eligibility |
| Financial Assistance Office | $15,000,000 | 1 | 800 | Enables sending cash/tech aid; 3 aid slots |
| Office of Relationships | $13,000,000 | 1 | 500 | Allows changing diplomatic relationships |
| Nuclear Shield | $12,000,000 | 3 | 500 | Provides nuclear warhead interception capability |
| Trade Hub | $5,000,000 | 3 | 500 | Enables permanent trade agreements |
| Salvage Yard | $8,000,000 | 1 | 600 | Enables resource recovery when demolishing buildings |
| Military Salvage | $6,000,000 | 3 | 700 | 9% salvage rate per project from defeated enemy units (max 27%) |
| Food Production | varies | varies | varies | Produces 0.25 food/turn; reduces pollution |
| Water Production | varies | varies | varies | Produces 0.25 water/turn; reduces pollution |

---

## 33. Buildings — Wonders

Wonders are the highest-tier buildings. Each costs tens of millions and requires a minimum tech level. All max at 1.

| Wonder | Cost | Tech Req | Key Effect |
|---|---|---|---|
| Government Monument | $50,000,000 | 500 | Removes permanent lock from Government Statue; allows gov changes every 14 days |
| Religious Monument | $50,000,000 | 500 | Removes permanent lock from Religious Statue; allows religion changes every 14 days |
| Great Library | $75,000,000 | 600 | +2.5% literacy per School (Schools become +10% each); −2.5% tech cost per University |
| Grand Research Academy | $100,000,000 | 1,200 | +1.5% research income per lab (requires Advanced Research Institute); +2 pollution +2 disease per lab |
| Environmental Research Complex | $90,000,000 | 1,400 | Halves pollution and disease from Research Labs |
| Universal Education | $75,000,000 | 2,000 | +25% literacy, −15% tech costs |
| Universal Healthcare | $80,000,000 | 2,000 | −35% disease, +15 happiness |
| Enhanced Missile Silos | $60,000,000 | 1,500 | Doubles missile silo output: 2 missiles/day, stores 10 (requires Missile Silo) |
| Enhanced Intelligence Network | $90,000,000 | 3,000 | Spy Operations produce 5 spies/day, store 15 (requires Spy Operations Center) |
| Military Recovery | $55,000,000 | 1,200 | Doubles Military Salvage recovery to 18%; soldiers take 2.5% fewer losses |
| Advanced Resource Recovery | $70,000,000 | 1,500 | Increases demolish refund rates: 30% improvements, 20% projects, 10% wonders |
| Nuclear Warhead Facility | $100,000,000 | 750 | Enables nukes; produces 1 nuke/day, stores 3 |
| Enhanced Nuclear Arsenal | $150,000,000 | 2,000 | Increases to 2 nukes/day, stores 5 (requires Nuclear Warhead Facility) |
| Basketball Stadium | $85,000,000 | 1,200 | Unlocks basketball team ownership and league play |
| Hockey Arena | $90,000,000 | 1,300 | Unlocks hockey team ownership and league play |
| Soccer Stadium | $80,000,000 | 1,100 | Unlocks soccer team ownership and league play |
| Alliance Headquarters | $75,000,000 | 1,000 | Enables alliance creation and leadership |
| Supreme Mining Complex | $80,000,000 | 1,500 | Doubles stack bonus for mines with 3+ (capped at +250%) |
| Clean Mining Operations | $75,000,000 | 1,800 | Removes all mine pollution (×0.25 of normal) |
| Supreme Manufacturing | $85,000,000 | 1,800 | Triples transition stacking bonus |
| Clean Manufacturing | $80,000,000 | 2,000 | Removes all transition plant pollution (×0.50 of normal) |
| Supreme Recycling | $90,000,000 | 2,200 | Triples recycling center effectiveness; removes happiness penalty; +1 environment per center |
| Supreme Military Command | $150,000,000 | 3,000 | Boosts all max-stacked (5) military improvements; causes −0.5 happiness per boosted type |
| Global Internet Network | $60,000,000 | 1,500 | Enables World Forum global voting (requires Broadcasting project) |
| Temple of Abundance | $250,000,000 | 2,500 | Provides food for ALL population (requires 5 farms; deactivates if farms drop below 5) |
| Aqueduct of Life | $250,000,000 | 2,500 | Provides water for ALL population (requires 5 wells; deactivates if wells drop below 5) |

---

## 34. Research System

Research is funded by Research Labs diverting a percentage of your tax revenue each turn.

**Lab income formula:**
```
researchIncomePerTurn = floor( taxRevenue × labPercentage × effectiveLabs )

where:
  effectiveLabs  = min(labCount, 4)
  labPercentage  = 0.025  (2.5% base per lab)
                 = 0.035  (3.5% if Advanced Research Institute project built)
                 += 0.015 (additional +1.5% if Grand Research Academy wonder built, requires project)
```

**Lab penalties per lab:**
```
pollutionPerLab = 5
               += 1  (if Advanced Research Institute project built)
               += 2  (if Grand Research Academy wonder built, requires project)
               ÷ 2   (if Environmental Research Complex wonder built, applied last)

diseasePerLab = same formula as pollutionPerLab
```

**Research cost modifier** = `nation.researchCostModifier` — set by government type and religion. The goal (research points needed) is multiplied by this before starting.

You can only run **1 research project at a time** (the Great Library wonder adds +1 slot). Research auto-completes once enough income has been diverted to reach the goal.

---

# Resources

## 35. Resources — Mineral Raw Production

There are 7 minerals: Steel, Bronze, Lead, Aluminum, Copper, Uranium, Gasoline. Each has its own production improvement and transition improvement.

```
stackBonuses = [0, 0, 0.33, 0.75, 1.25]   (index = count − 1, capped at index 4)

base      = 1.0 × count
stackBonus = stackBonuses[min(count, 5) − 1]

(if Advanced Extraction project active)  base × = 2

(if Supreme Mining wonder active AND count ≥ 3)
    stackBonus = min(stackBonus × 2, 2.5)

(if Extraction Synergy project active AND count = 5)
    stackBonus = max(stackBonus, 2.5)

production = base × (1 + stackBonus)
           × (1 + equipmentProductionBonus)
           × (1 + equipmentLootResourceBonus / 100)
           × (relicBoosts.rawProductionMult or 1)

(if Planetary Core Tap wonder active)  production × = 3
```

**Stack bonus summary:**

| Improvements built | Stack bonus |
|---|---|
| 1 | +0% |
| 2 | +0% |
| 3 | +33% |
| 4 | +75% |
| 5 | +125% |

---

## 36. Resources — Mineral Transition (Staging)

Each stage converts **2 units → 1 unit** of the next stage. Stages in order:
`raw → stage1 → stage2 → stage3 → manufactured`

**Stage value multipliers** (for trading/selling purposes):

| Stage | Multiplier |
|---|---|
| raw | ×1 |
| stage1 | ×2 |
| stage2 | ×4 |
| stage3 | ×8 |
| manufactured | ×16 |

**Transition slots per turn** (how many 2→1 conversions can happen per turn):

```
baseSlots   = count × (2 if Automated Foundry Network wonder, else 1)

stackBonus  = 0            (count 1–3)
            = 1            (count 4)
            = 2            (count 5)
stackBonus  × = 2          (if Precision Casting project active)
stackBonus  × = 3          (if Supreme Assembly wonder active, applied after project)

totalSlots  = baseSlots + stackBonus
totalSlots  × = 2          (if Quantum Assembly Matrix wonder active AND count = 5)
```

Transitions process **highest stages first** each turn (stage3 before stage2, etc.), so your most valuable stock advances fastest.

If the **Transition Bell relic** is held: each `stage3 → manufactured` conversion produces 2 manufactured instead of 1.

---

## 37. Resources — Food & Water Production

```
production per turn = 0.25 × projectCount
```

Each `foodProduction` or `waterProduction` project produces 0.25 units per turn of your nation's designated food or water type.

**Relic modifications:**
- **Edible Egg relic:** food rate becomes 0.50 per project per turn (×2).
- **Mysterious Egg relic:** instead of 0.25 of your chosen type, produces 0.1 of **all 11 food types** per turn.
- **Potable Drink relic:** water rate becomes 0.50 per project per turn (×2).
- **Mysterious Drink relic:** instead of 0.25 of your chosen type, produces 0.1 of **all 11 water types** per turn.

---

## 38. Food & Water Consumable Effects

Each consumable costs **10 Intuition** and lasts **2 turns**. Food gives a military benefit + an economy penalty. Water gives an economy benefit + a military penalty.

### Food

| Food | Military Benefit | Economy Penalty |
|---|---|---|
| Burger | Soldier effectiveness +50% | Tax rate −7.5% |
| Cake | Tank effectiveness +50% | Building cost −10% |
| Cookie | Aircraft effectiveness +50% | Building upkeep −10% |
| Donut | Ship effectiveness +50% | Taxable income −10% |
| Hotdog | Military strength +25% | Energy regen −50% |
| Pizza | Military morale +25% | Intuition regen −15% |
| Ramen | Soldier purchase cost −15% | Literacy bonus −20% |
| Salad | Tank purchase cost −15% | Happiness −15% |
| Steak | Aircraft purchase cost −15% | Environment −15% |
| Sushi | Ship purchase cost −15% | Pollution +15% |
| Taco | Nuke/missile infra damage +33% | Crime +15% |

### Water

| Water | Economy Benefit | Military Penalty |
|---|---|---|
| Beer | Tax rate +7.5% | Tank effectiveness −50% |
| Coffee | Building cost −10% | Aircraft effectiveness −50% |
| Energy Drink | Building upkeep −10% | Ship effectiveness −50% |
| Juice | Taxable income +10% | Military strength −25% |
| Liquor | Energy regen +50% | Military morale −25% |
| Milk | Intuition regen +15% | Soldier purchase cost +15% |
| Milkshake | Literacy bonus +20% | Tank purchase cost +15% |
| Smoothie | Happiness +15% | Aircraft purchase cost +15% |
| Soda | Environment +15% | Ship purchase cost +15% |
| Water | Pollution −15% | Nuke/missile infra damage −33% |
| Wine | Crime −15% | Soldier effectiveness −50% |

---

# Military & War

## 39. Military Units — Costs & Stats

| Unit | Money Cost | Tech Required | Maintenance/turn | Base Strength | Resource Cost |
|---|---|---|---|---|---|
| Soldier | $10 | 0 | $2.50 | 0.01 | none |
| Tank | $250 | 150 | $50 | 0.10 | 5 steel-mfg, 1 gasoline-mfg, 1 lead-mfg |
| Aircraft | $500 | 300 | $100 | 0.30 | 5 aluminum-mfg, 2 gasoline-mfg, 2 lead-mfg |
| Ship | $1,000 | 450 | $250 | 0.50 | 10 steel-mfg, 3 gasoline-mfg, 3 lead-mfg |
| Spy | $10,000 | 0 | $500 | 1.00 | 10 copper-mfg, 10 lead-mfg, 10 uranium-mfg |
| Missile | $750,000 | 0 | $2,500 | 5.00 | 25 aluminum-mfg, 25 gasoline-mfg, 25 lead-mfg |
| Nuke | $2,500,000 | 0 | $7,500 | 15.00 | 100 aluminum-mfg, 100 gasoline-mfg, 100 uranium-mfg |

Requires **Missile Silo project** for missiles. Requires **Nuclear Warhead Facility wonder** for nukes.

---

## 40. Military Unit Effective Strength

Each individual unit's real combat power (from `MilitaryUnit.calculateEffectiveStrength`):

```
strength = baseStrength × quantity
         × (condition / 100)
         × (1 + min(0.5, experience / 1000))
         × (morale / 100)                          ← uses nation.nationStats.militaryMorale
         × (1 + improvementEffectivenessBonus)
         + (attackSkillValue + defenseSkillValue) × quantity × governmentMilitaryBonus
```

- **condition** starts at 100, decays with combat and time.
- **experience** caps out at +50% bonus at 1,000 experience.
- **morale** = `nation.nationStats.militaryMorale` from §21.
- **improvementEffectivenessBonus**: from Barracks (soldiers), Factories (tanks), Airforce Bases (aircraft), Harbors (ships).

---

## 41. War — Energy System

Every attack in a war costs **10 Energy**. Energy regenerates at **10% per real hour** (so from 0 it takes 10 hours to fully refill).

| Constant | Value |
|---|---|
| Energy cost per attack | 10 |
| Energy regen per hour | 10% of max |
| Base max energy | 100 |
| Energy skill bonus | +10 per skill level (max +100 → 200 total) |

War structure: **best of 3 rounds**. Each round lasts **4 real hours**. There is a **15-minute preparation phase** before the first round starts.

---

## 42. War Slots & Capacity

The number of wars you can fight simultaneously:

```
offensiveSlots = 2 + commandCenterCount
defensiveSlots = 2 + commandCenterCount
```

You cannot declare war if:
- You are already the attacker in `offensiveSlots` active wars
- The target is already the defender in `defensiveSlots` active wars
- A peace treaty exists between you and the target
- World peace enforcement is active
- You and the target are in the same alliance
- The target holds the **Candle of Peace** relic

---

## 43. Conventional Attack Damage Formula (Server)

The server-side formula for a conventional attack:

```
conventional = soldiers×0.01 + tanks×0.1 + aircraft×0.3 + ships×0.5  (of units sent)

damage = floor( (attackSkill + conventional) × morale × multipliers )
```

Where `multipliers` includes: motion modifiers, maintenance deficit penalty (×0.5 if deficit), combat multiplier, alliance combat bonus, and any relic bonuses (Anger Idol +25%, Leader Band +10%).

**Infrastructure damage per attack** (applied identically to every target nation on the opposing side):

```
infraDamage = soldiers×0.001 + tanks×0.05 + aircraft×0.1 + ships×0.2
```

This is not split — each defending nation takes the full formula value.

**Unit deductions are permanent regardless of outcome.** Units sent are deducted before damage resolution. Intercepted missiles still consume the missile from inventory.

---

## 44. War — Loot

Called once per attack action. Returns `{ cash, tech }`.

```
baseValue      = damageDealt × 0.005          (0.5% of damage becomes loot)

unitMultiplier = weighted average of loot multipliers for the units sent:
  soldiers: ×1.00
  tanks:    ×1.10
  aircraft: ×1.25
  ships:    ×1.50
  spies:    ×2.00
  missiles: ×0.00  (no loot)
  nukes:    ×0.00  (no loot)

techMultiplier = 1 + (attackerTech × 0.00005)

skillMultiplier = 1 + aimSkill + luckSkill + (critChanceSkill × critDamageSkill × 0.1)

randomFactor   = 0.5 + (randomInt[0–100] / 100) × 1.5    (gives 0.5× to 2.0× variance)

cashLoot = floor( baseValue × unitMultiplier × techMultiplier × skillMultiplier
                × casusBelliLootMultiplier × warTypeLootMultiplier × randomFactor )

techLoot = floor( cashLoot × 0.05 )    (tech loot = 5% of cash loot)
```

---

## 45. War Loot Drop Rates (Keys & Chests from Battle)

Every conventional attack action has a chance to drop keys and chests. Base rates are percent chances, modified by the Luck skill (+`luck × 0.25%` per drop type, additive):

| Drop | Base % chance | Luck multiplier |
|---|---|---|
| Key 1 | 10% | +`luck × 1.0` |
| Key 2 | 7.5% | +`luck × 0.75` |
| Key 3 | 5% | +`luck × 0.5` |
| Key 4 | 1% | +`luck × 0.25` |
| Key 5 (Skeleton Key) | 0.5% | +`luck × 0.05` |
| Chest 1 | 1% | +`luck × 0.1` |
| Chest 2 | 0.5% | +`luck × 0.05` |
| Chest 3 | 0.1% | +`luck × 0.01` |
| Chest 4 | 0.01% | +`luck × 0.005` |

Each roll is independent. Luck 30 (max) adds up to +30% on Key 1.

**Relic modifiers:** Chest of Plenty multiplies all chest drop chances. Key of Plenty multiplies all key drop chances.

---

## 46. War — Units Destroyed

```
attackerAttackPower  = attackerSkills.attack + (attackerTech × 0.1)
defenderDefensePower = defenderSkills.defense + (defenderTech × 0.1)

mitigation = defenderDefensePower / (attackerAttackPower + defenderDefensePower + 1)

defenderUnitsLost = floor( (attackerDamage × cbMult × warTypeMult) / 50 × (1 − mitigation) )
attackerUnitsLost = floor( (defenderDamage × cbMult × warTypeMult) / 50 × mitigation )
```

Higher mitigation = defender absorbs more of the attacker's blow, but the attacker also loses fewer units from counter-fire.

---

## 47. War — Infra Damage

```
infraDamage = floor( damageDealt × 0.002 × casusBelliInfraMult × warTypeDamageMult )
```

0.2% of all damage dealt converts to infrastructure damage. Units being killed do **not** directly destroy infrastructure — only the raw damage total does.

---

## 48. War — Population Casualties

Population is lost based on the units killed on each side.

```
populationLost = sum over all unit types of:
    unitsKilled[type] × destructionValue[type] × casusBelliPopMult
```

Population destruction values per unit killed:

| Unit | Population lost |
|---|---|
| Soldier | 1 |
| Tank | 2 |
| Aircraft | 3 |
| Ship | 5 |
| Spy | 1 |
| Missile | 0 |
| Nuke | 0 |

---

## 49. Round Casualties Formula

At the end of each war round, units are lost based on how much damage the opposing side dealt relative to total war damage:

```
enemyDamage = sum of damage dealt by all opponents this round
total       = sum of all damage dealt in the war so far
rate        = min(0.25, (enemyDamage / total) × 0.5)

unitsLost[type] = floor( unitCount[type] × rate × (1 − researchModifiers.recovery / 100) )
```

Soldiers get an additional reduction from the **Military Recovery wonder** (`soldierLossReduction`).

Tanks, aircraft, and ships also recover resources on loss via the Military Salvage project/wonder rate.

---

## 50. War Advantages System

War advantages are earned by outweighing your opponent in a domain across consecutive attacks. They apply bonuses to damage for the side that holds them.

### Earning Advantages (Attack Streaks)

For each domain, track the **sent unit weight** vs the **opposing side's counter pool weight**:

```
sentWeight    = same formula as counter-mode (soldiers×0.01, tanks×0.1, aircraft×0.3, ships×0.5)
opposingWeight = sum of counter pool weights across all opposing nations in that domain

streak increments if: sentWeight > opposingWeight × 1.25
streak resets if:     sentWeight ≤ opposingWeight × 1.25

advantage granted when: streak reaches 3 consecutive qualifying attacks
```

Advantages only tick for the domain matching the units actually sent — sending no aircraft leaves the air streak unchanged.

### Domains

| Domain | Triggered by | Advantage lost when |
|---|---|---|
| Ground | Soldiers or tanks sent | Opposing ground sent weight ≥ 66% of your counter pool weight |
| Air | Aircraft sent | Opposing air sent weight ≥ 66% of your counter pool weight |
| Sea | Ships sent | Opposing sea sent weight ≥ 66% of your counter pool weight |
| Blockade | Ships sent | Obtained in 1 attack if sent weight > opposing weight × 1.33; lost when opposing ship weight ≥ 50% of blockadeWeight |

### Missile Stack & Nuke Stack

- Each missile that **hits** increments your side's `missileStack` (max 5)
- Each missile that is **intercepted** resets `missileStack` to 0
- Nukes have a separate `nukeStack` that works the same way

### Loss of Faith (Interception Bonus)

If your missiles are intercepted consecutively:

```
after 2+ consecutive misses:
  interceptionBonus = min(0.50, 0.10 + (consecutiveMisses − 2) × 0.05)
```

This bonus improves your side's interception chance against incoming missiles. It resets to 0 after 3 consecutive hits.

---

## 51. War User Statuses (In-Battle Bonuses)

Each participant starts with these special statuses that provide temporary bonuses:

| Status | Condition | Benefit |
|---|---|---|
| **Full Reserves** | Entering war with max energy | Next 5 attacks cost no energy |
| **Intuition Ready** | Entering war with max intuition | First missile/nuke launch costs no intuition |
| **Table Turner** | Automatically computed from round damage | Damage bonus when behind |
| **Damage Leader** | Most damage dealt in the round | Bonus to loot |
| **Scavenger** | Triggered by killing enemy units | Resource recovery bonus |

Full Reserves decrements by 1 per conventional attack and clears when it reaches 0.

---

## 52. Counter-Mode (Defense Interception)

Before an attack resolves, units you have pre-committed to your counter-pool intercept part of the incoming damage.

```
attackerWeight = sentSoldiers×0.01 + sentTanks×0.1 + sentAircraft×0.3 + sentShips×0.5
counterWeight  = poolSoldiers×0.01 + poolTanks×0.1 + poolAircraft×0.3 + poolShips×0.5

R = min(1.0, counterWeight / attackerWeight)

reducedDamage = floor( incomingDamage × (1 − R) )
```

Counter units are then consumed proportionally:
```
consumed[type] = floor( pool[type] × R )
pool[type]     = pool[type] − consumed[type]
```

**A weapons-only attack (only missiles or nukes sent, no soldiers/tanks/aircraft/ships) completely bypasses counter-mode.** Counter-mode only engages when at least one ground, air, or naval unit is in the attacking force.

---

## 53. Casus Belli Multipliers

These multiply the base damage, loot, infra, and population values for every attack in the war.

| Casus Belli | Damage | Infra Dmg | Cash Loot | Tech Loot | Land Loot | Pop Penalty |
|---|---|---|---|---|---|---|
| General Dispute | ×1.0 | ×1.0 | ×1.0 | ×1.0 | ×1.0 | ×1.0 |
| Land Grab | ×0.9 | ×1.1 | ×0.8 | ×0.6 | ×2.5 | ×1.2 |
| Destruction | ×1.5 | ×1.6 | ×0.7 | ×0.5 | ×0.3 | ×1.5 |
| Cash Raid | ×0.8 | ×0.9 | ×2.0 | ×0.4 | ×0.2 | ×0.9 |
| Tech Raid | ×0.7 | ×0.8 | ×0.6 | ×2.5 | ×0.2 | ×0.8 |
| Show of Force | ×2.25 | ×1.0 | ×0.0 | ×0.0 | ×0.0 | ×1.0 |
| Free Looting | ×0.5 | ×0.5 | ×1.75 | ×1.75 | ×1.75 | ×0.8 |
| Humiliation | ×0.9 | ×1.0 | ×0.8 | ×0.9 | ×0.9 | ×1.1 |
| Relic Liberation | ×1.0 | ×1.0 | ×1.0 | ×1.0 | ×1.0 | ×1.0 |

---

## 54. War Type Multipliers

| War Type | Max per side | Damage | Loot | Others can join |
|---|---|---|---|---|
| Solo Nation | 1 nation | ×1.0 | ×1.0 | No |
| Nation | 24 nations | ×1.0 | ×1.0 | Yes |
| Solo Alliance | Entire alliance (2 alliances total) | ×1.1 | ×1.2 | No |
| Alliance | 5 alliances per side | ×1.2 | ×1.4 | Yes |

---

## 55. Peace Term Caps

The maximum you can demand in peace terms depends on your casus belli. These caps are percentages of the loser's holdings.

| Term | Default max | Cash Raid | Tech Raid | Land Grab | Humiliation | Free Looting | Show of Force |
|---|---|---|---|---|---|---|---|
| Land Annexation | 10% | — | — | 20% | 10% | 15% | — |
| Cash Reparations | 15% | 33% | — | — | 20% | 25% | — |
| Tech Transfer | 5% | — | 15% | — | 10% | 12% | — |
| Peace Length | 90 days | 90 days | 90 days | 90 days | 365 days | 90 days | 180 days |

A "—" means that term type is not allowed for that casus belli at all. White Peace (no terms) and Relic Transfer are always available regardless of casus belli.

---

## 56. Treaty Obligations in War

When a war is declared, existing treaties automatically generate **obligation invites** to partners. Whether a partner must respond depends on treaty type:

| Treaty type | Triggered side | Mandatory? |
|---|---|---|
| Extension | Both sides | Yes |
| Protectorate | Defender's side | Yes |
| Mutual Defense | Defender's side | Yes |
| Mutual Aggression | Attacker's side | Yes |
| Optional Defense | Defender's side | No |
| Optional Aggression | Attacker's side | No |

A partner who declines a **mandatory** obligation receives a happiness penalty for the duration defined in the treaty. If the treaty has a compensation clause, money is transferred automatically on failure.

The invitation window closes when the **15-minute preparation phase** ends. After that, no one can join.

---

## 57. Missiles & Nukes

| Weapon | Intuition cost to launch | Base infra damage | Happiness penalty on target |
|---|---|---|---|
| Missile | 25 | 500 | −5 |
| Nuke | 50 | 2,000 | −15 |

---

## 58. Iron Curtain — Missile Interception

```
interceptionChance = min(0.45, ironCurtainCount × 0.15)
```

For nukes, the interception chance is multiplied by 0.7:
```
nukeInterceptionChance = interceptionChance × 0.7
```

| Iron Curtain count | Missile interception | Nuke interception |
|---|---|---|
| 1 | 15% | 10.5% |
| 2 | 30% | 21% |
| 3 | 45% | 31.5% |

---

## 59. Spy Operations — Intuition Costs

| Operation | Intuition cost |
|---|---|
| Gather Intel | 10 |
| Disrupt Happiness | 15 |
| Target Infrastructure | 20 |
| Target Tech | 25 |
| Target Soldiers | 15 |
| Target Tanks | 18 |
| Target Aircraft | 20 |
| Target Ships | 22 |
| Target Missiles | 30 |
| Target Nukes | 35 |
| Assassinate Spies | 40 |
| Deploy Virus | 60 |

**Deploy Virus infection rate:**
```
infectionRate = 0.10
              + (attackingSpies × 0.005)
              − (defendingSpies × 0.003)

infectionRate = max(0.0, min(1.0, infectionRate))
```
Disease duration: 3–7 game days.

---

# Map & Zones

## 60. Map Zones

Every territory tile you claim on the map has a **zone type**: Industrial, Residential, Commercial, Military, or Conservation.

You manage a **5-slot zone queue**. When you claim a new tile, it is assigned the zone type at the front of the queue; that slot is then replaced with Conservation at the tail. You can edit any queue slot before claiming.

### Zone Effects

Zone effects only activate when a zone type is either **overrepresented** (boost) or **underrepresented** (penalty) in your territory:

- **Boost** = that zone type makes up more than **30%** of your total territories
- **Penalty** = that zone type makes up less than **10%** of your total territories
- **Neutral** = between 10% and 30%, no zone effects

The strength of the effect scales with how many tiles exceed the boost cap (20% of total) or fall below the penalty threshold:

```
boostStack   = max(0, zoneCount − floor(total × 0.20))
penaltyStack = max(0, ceil(total × 0.10) − zoneCount)
```

### Zone Effect Values (per stack)

| Zone | Stat | Boost (+1 stack) | Penalty (−1 stack) |
|---|---|---|---|
| Residential | Happiness | +10 | −10 |
| Residential | Birth rate | +10% | −10% |
| Residential | Environment | −3 | +3 |
| Industrial | Resource production | +5% | −5% |
| Industrial | Pollution | +5% | −5% |
| Commercial | Taxable income / GDP | +2.5% | −2.5% |
| Commercial | Tax rate | +1% | −1% |
| Commercial | Crime | +5% | −5% |
| Military | Unit effectiveness | +5% | −5% |
| Military | Missile/nuke damage | +5% | −5% |
| Military | Happiness | −5 | +5 |
| Conservation | Environment | +10% | −10% |
| Conservation | Pollution | −10% | +10% |
| Conservation | Disease | −7.5% | +7.5% |

**Residential always calculates population density regardless of boost/neutral/penalty:**
```
populationDensity = nation.population / max(1, residentialTileCount)
```

---

# Player Progression

## 61. Player XP & Leveling

**XP needed to advance from level N to level N+1:**
```
xpToNext = floor( 234 × 1.025^(level − 1) × legendaryLevel )
```

- 70 levels per legendary cycle.
- At legendaryLevel 1: level 1→2 costs 234 XP, level 69→70 costs ~1,065 XP.
- Going legendary multiplies all future XP costs by the new legendaryLevel.

**XP multiplier from Diplomacy skill:**
```
finalXP = floor( baseXP × (1 + diplomacySkillValue × 0.05) × relicXpMult )
```
Each level of Diplomacy skill adds 0.5% to XP gained. Mirror of Selfishness relic adds +33%.

**Going Legendary** (voluntary at level 70):
- `legendaryLevel` increments (2, 3, 4…)
- Level resets to 1, XP resets to 0
- Normal skill levels reset to 0 (legendary bonus points are kept)
- Normal skill points reset to 0
- +1 permanent legendary skill point awarded

---

## 62. Player Skill Points

**Points earned per level-up:**
- +3 skill points every level
- +3 bonus skill points at every milestone level (10, 20, 30, 40, 50, 60, 70)
- Total per 70-level cycle: **228 points** (69 × 3 = 207 + 7 milestones × 3 = 21)

**Cost to level a skill** (cost increases each level):

| Skill level you're buying | Cost |
|---|---|
| Level 1 | 1 point |
| Level 2 | 2 points |
| Level 3 | 3 points |
| Level 4 | 4 points |
| Level 5 | 5 points |
| Level 6 | 6 points |
| Level 7 | 7 points |
| Level 8 | 8 points |
| Level 9 | 9 points |
| Level 10 | 10 points |
| **Total to max one skill** | **55 points** |

With 228 points per cycle you can max exactly 4 skills (4 × 55 = 220) with 8 points left over.

---

## 63. Player Skills — All 16

Each skill has 10 levels. Legendary bonus points add to the total level count permanently.

```
getSkillValue(skill):
  totalLevels = skill.level + skill.legendaryBonusPts
  raw = totalLevels × perLevel
  if unit is '%': return raw / 100
  else: return raw  (flat number)
```

| Skill | Per level | Max (10 levels) | What it does |
|---|---|---|---|
| Attack | +75 flat | 750 | Added to offensive power each combat action |
| Defense | +75 flat | 750 | Damage reduction before each hit lands |
| Block | +50 flat | 500 | Flat damage negated when block triggers |
| Evade | +5% | 50% | Chance to skip energy/intuition cost on actions |
| Aim | +5% | 50% | Increases hit accuracy, reduces miss chance |
| Critical Chance | +5% | 50% | Probability of landing a critical hit |
| Critical Damage | +40% | 400% | Multiplier on critical hit damage roll |
| Luck | +3 flat | 30 | Chance to trigger a luck boost on combat |
| Energy | +10 flat | 100 extra (200 total) | Maximum energy available |
| Intuition | +5 flat | 50 extra (150 total) | Pool for missiles, nukes, spy ops |
| Taxation | +3.5% | 35% | Adds to effective tax rate |
| Intelligence | +3.5% | 35% | XP gained and technology efficiency |
| Diplomacy | +10% | 100% | Maximum treaty length; also adds 0.5% XP per level |
| Production | +5% | 50% | Raw resource production bonus |
| Stewardship | +2.5% | 25% | Reduces building cost and upkeep |
| Discipline | +2.5% | 25% | Increases unit caps, reduces unit purchase cost |

---

## 64. Full XP Source Table

Every action that grants XP, its base amount, level scaling, and daily cap:

| Source | Base XP | Level scaling | Daily cap |
|---|---|---|---|
| Attack in war | 150 | +5%/level | 50 |
| Defend in war | 200 | +5%/level | 50 |
| Win a war | 1,000 | +10%/level | 10 |
| Participate in war | 250 | +5%/level | 10 |
| Destroy units | 10 | +2%/level | 100 |
| Propose treaty | 100 | +3%/level | 20 |
| Accept treaty | 150 | +3%/level | 20 |
| Reject treaty | 50 | +2%/level | 20 |
| Add friend | 75 | +2%/level | 10 |
| Add best friend | 200 | +5%/level | 5 |
| Add foe | 75 | +2%/level | 10 |
| Add nemesis | 200 | +5%/level | 5 |
| Research (per tick) | 10 | +1%/level | 100 |
| Train soldiers | 1 | +1%/level | 1,000 |
| Train tanks | 2 | +1%/level | 500 |
| Train aircraft | 5 | +1%/level | 200 |
| Train ships | 10 | +1%/level | 100 |
| Buy missiles | 20 | +1%/level | 100 |
| Buy nukes | 100 | +1%/level | 20 |
| Daily login | 50 | +1%/level | 1 |
| Join alliance | 150 | +3%/level | 1 |
| Found alliance | 1,000 | +5%/level | 1 |
| Claim territory | 500 | +2%/level | 10 |
| Build improvement | 75 | +2%/level | 50 |
| Destroy improvement | 50 | +2%/level | 25 |
| Build project | 200 | +5%/level | 10 |
| Build wonder | 500 | +10%/level | 3 |
| Change government | 300 | +5%/level | 1 |
| Change religion | 300 | +5%/level | 1 |
| Change national pet | 100 | +3%/level | 1 |
| Change national food | 75 | +3%/level | 1 |
| Change national water | 75 | +3%/level | 1 |
| Send aid | 100 | +3%/level | 5 |
| Receive aid | 50 | +2%/level | 5 |
| Propose trade | 75 | +3%/level | 5 |
| Accept trade | 100 | +3%/level | 5 |
| Reject trade | 25 | +2%/level | 5 |
| War damage (per point) | 1 | +0.1%/level | 100,000 |
| Protectorate (proposer) | 600 | +5%/level | 5 |
| Extension (proposer) | 400 | +5%/level | 5 |
| Mutual Defense (proposer) | 500 | +5%/level | 5 |
| Mutual Aggression (proposer) | 500 | +5%/level | 5 |
| Optional Defense (proposer) | 350 | +5%/level | 5 |
| Optional Aggression (proposer) | 350 | +5%/level | 5 |
| Intelligence pact (proposer) | 300 | +5%/level | 5 |
| Peace pact (proposer) | 400 | +5%/level | 5 |
| Talk to citizen | 50 | +2%/level | 100 |
| Vote color motion | 10 | +2%/level | 50 |
| Vote world motion | 15 | +2%/level | 50 |
| Propose color motion | 50 | +5%/level | 10 |
| Propose world motion | 75 | +5%/level | 10 |
| Elected to Congress | 250 | +5%/level | 1 |
| Buy land | 50 | +2%/level | 100 |
| Buy infra | 10 | +2%/level | 200 |
| Buy tech | 5 | +2%/level | 100 |
| Buy currency | 25 | +2%/level | 50 |
| Buy resource | 20 | +2%/level | 50 |
| Buy lottery ticket | 50 | +2%/level | 25 |
| Sell currency | 15 | +2%/level | 50 |
| Sell resource | 15 | +2%/level | 50 |
| Sports win | 50 | +3%/level | 20 |
| Sports season win | 500 | +5%/level | 5 |
| Sports world win | 2,000 | +10%/level | 3 |
| Sports tournament round | 100 | +4%/level | 10 |
| Draft hockey players | 30 | +2%/level | 2 |
| Draft basketball players | 30 | +2%/level | 2 |
| Draft soccer players | 40 | +2%/level | 5 |
| Draft football players | 40 | +2%/level | 5 |
| Place sports bet | 10 | +2%/level | 30 |
| Bet amount | 100 | +2%/level | 100 |
| Produce raw mineral (each) | 2 | +2%/level | 100 |
| Produce manufactured mineral (each) | 20 | +2%/level | 50 |
| Gain chest from battle | 25 | +2%/level | 50 |
| Loot key in battle | 15 | +2%/level | 100 |
| Open chest | 20 | +2%/level | 50 |
| Play scratch-off | 30 | +3%/level | 50 |
| Spin Sovereign Wheel | 50 | +4%/level | 25 |
| Play Keno | 40 | +3%/level | 60 |
| Play Blackjack | 60 | +4%/level | 50 |
| Play Gambler's Dice | 30 | +3%/level | 100 |
| Get tarot reading | 40 | +3%/level | 25 |
| Get cat tarot reading | 40 | +3%/level | 25 |

**XP scaling formula:**
```
effectiveXP = floor( baseXP × (1 + levelScaling × (playerLevel − 1)) )
```

---

# Casino

## 65. Casino — Blackjack

Standard blackjack rules against a dealer. All randomness is cryptographically secure server-side.

**Money flow:**
| Outcome | Net result |
|---|---|
| Win (1:1) | +bet |
| Blackjack (3:2) | +1.5× bet |
| Push | 0 |
| Loss | −bet |
| Surrender | −0.5× bet |

**Bet range:** $100 minimum, $100,000 maximum per hand.

Bets go into the World Bank lottery pool on loss; wins are paid from the pool.

---

## 66. Casino — Keno

Pick up to 10 pet icons from a pool of 103. The 10th pick is your Multiplier Pet. The house draws 20 pets (2 of which are Multiplier Draws). Match count determines payout.

**Ticket cost:** $100,000. Maximum 25 tickets per drawing.

**Payout table** (multipliers of wager):

| Matches | 1–9 picks | 10 picks | 10 picks + Multiplier hit |
|---|---|---|---|
| 0 | ×0 | ×0 | ×0.5 |
| 1 | ×0 | ×0 | ×1.0 |
| 2 | ×0.5 | ×1 | ×2 |
| 3 | ×2 | ×3 | ×6 |
| 4 | ×10 | ×15 | ×30 |
| 5 | ×50 | ×75 | ×150 |
| 6 | ×200 | ×300 | ×600 |
| 7 | ×1,000 | ×1,500 | ×3,000 |
| 8 | ×5,000 | ×7,500 | ×15,000 |
| 9 | ×25,000 | ×50,000 | ×100,000 |
| 10 (Jackpot) | — | 25% of pool | 50% of pool |

Prizes must be claimed within **14 days**.

---

## 67. Casino — Scratch-Off Cards

Six card types, each with different icon sets, grid sizes, win conditions, and prize multipliers.

| Card Type | Cost | Grid | Win Condition | Win Chance | Max Prize |
|---|---|---|---|---|---|
| Resources (Raw, Tier 1) | $100 | 3×3 | Match 3 in a line | ~8.6% | $100 |
| Resources (Stage 1, Tier 2) | $250 | 3×3 | Match 3 in a line | ~8.6% | $500 |
| Resources (Stage 2, Tier 3) | $500 | 3×3 | Match 3 in a line | ~8.6% | $2,500 |
| Resources (Stage 3, Tier 4) | $1,000 | 3×3 | Match 3 in a line | ~8.6% | $15,000 |
| Resources (Manufactured, Tier 5) | $2,500 | 3×3 | Match 3 in a line | ~8.6% | $125,000 |
| Pets | $50 | 1×3 | Match 2 identical | ~19.4% | $75 |
| Bricks | $200 | 1×3 | Match 3 identical | ~4.1% | $2,000 |
| Factions | $300 | 1×3 | Match 3 identical | ~9.0% | $900 |
| National Beliefs | $500 | 3×3 | 2 religions + 2 governments anywhere | ~12.5% | $10,000 |
| National Needs | $500 | 3×3 | 2 foods + 2 waters anywhere | ~13.6% | $7,500 |

The 3×3 grid checks all 8 lines (3 rows, 3 columns, 2 diagonals). Multiple winning lines stack payouts.

---

## 68. Casino — Sovereign Wheel

One free spin per real day. The wheel has **152 slices** — all equal probability (1/152 each). **8 "bad" slices** are fixed at cardinal positions; the remaining **144 slices are reshuffled daily at UTC midnight**.

Winning a slice grants **credits** (not instant items). Credits stack and are redeemed at purchase time — the money/resource cost of the item is waived for the credited amount, but all other requirements (tech, capacity, prerequisites) still apply.

The result is determined server-side before the animation begins. The spin physics simulate a physical wheel with realistic deceleration and stopper bouncing — it is not possible to time your click to influence the result.

---

## 69. World Lottery — Keno (In-Casino)

The in-casino Keno differs from the World Lottery pet lottery in structure but shares the same pet icon pool (103 pets). See §66 for the full Keno rules.

---

## 70. World Lottery

**Ticket:** $100,000 each. Maximum 25 tickets per nation per drawing.

Each ticket has 6 unique pet icons chosen from a pool of 103 pets. The 6th icon is the "multiplier" icon.

**Drawings** happen once per real-world week at a random day and hour (UTC).

**Prize tiers** (payout is a percentage of the total pool balance):

| Tier | Match requirement | Pool payout |
|---|---|---|
| Jackpot | 5 matches + multiplier icon | 100% of pool |
| 4 + Multiplier | 4 matches + multiplier icon | 4% of pool |
| 5 matches | 5 matches, no multiplier | 2% of pool |
| 3 + Multiplier | 3 matches + multiplier icon | 0.015% of pool |
| 4 matches | 4 matches, no multiplier | 0.01% of pool |
| 3 matches | 3 matches, no multiplier | 0.005% of pool |

After a jackpot win, the pool **restarts** at 0.01% of the jackpot amount (`JACKPOT_RESTART_PCT = 0.0001`).

Prizes must be claimed within **14 days** of the drawing.

**Rate impact:** Large payouts temporarily raise World Bank interest rates. The rate impact multiplier ranges from 0.5× (minimum) to 3.0× (maximum). A jackpot win pushes the multiplier toward 3.0×. It decays back toward 1.0× over time. This multiplier is applied to bill interest rates and loan rates, and divided out from tax interest rates.

---

## 71. Gambler's Dice — Bet Types & Payouts

Craps-style polyhedral dice game. Dice sizes available: **d4, d6, d8, d12, d20**. Up to 5 dice per roll.

**Payout multipliers** (profit per unit wagered — your original bet is returned on top):

| Bet Type | d4 | d6 | d8 | d12 | d20 | Description |
|---|---|---|---|---|---|---|
| Pass | — | ×1.0 | ×1.0 | ×1.0 | ×1.0 | Win on natural (7/11), lose on craps (2/3/12), then win if point hit before 7 |
| Don't Pass | — | ×1.0 | ×1.0 | ×1.0 | ×1.0 | Opposite of Pass; sum 12 on come-out = push |
| Exact | ×2.0 | ×4.0 | ×6.0 | ×9.0 | ×17.0 | Pick exact face value |
| High | ×0.95 | ×0.95 | ×0.95 | ×0.95 | ×0.95 | All dice show above midpoint |
| Low | ×0.95 | ×0.95 | ×0.95 | ×0.95 | ×0.95 | All dice at or below midpoint |
| Odd | ×0.95 | ×0.95 | ×0.95 | ×0.95 | ×0.95 | All dice odd |
| Even | ×0.95 | ×0.95 | ×0.95 | ×0.95 | ×0.95 | All dice even |
| Range | ×0.95 | ×0.95 | ×0.95 | ×0.95 | ×0.95 | All dice in chosen range |
| Field | — | ×1.0 | ×1.0 | ×1.0 | ×1.0 | Sum is 2/3/4/9/10/11/12; 2 and 12 pay ×2.0 |
| Any Craps | — | ×7.0 | ×7.0 | ×7.0 | ×7.0 | Sum is 2, 3, or 12 |
| Hardway | ×14.0 | ×30.0 | ×62.0 | ×142.0 | ×350.0 | All dice show the same specific face |
| Match Any | ×3.0 | ×5.0 | ×7.0 | ×11.0 | ×19.0 | All dice show any matching face |
| Sum Exact | — | ×8.0 | ×10.0 | ×15.0 | ×25.0 | Sum equals your chosen number |
| Sum Range | — | ×0.95 | ×0.95 | ×0.95 | ×0.95 | Sum within chosen range |
| Jackpot | ×0 | ×0 | ×0 | ×0 | ×0 | 5 dice all show same face; pays from jackpot pool |

**Approximate win probabilities for key bets (d6, 1 die):**
- Pass: ~49.3%
- Don't Pass: ~49.5% (12 is push)
- Exact: 16.7%
- High/Low/Odd/Even: 50% (single die)
- Any Craps: 8.3%
- Hardway (d6, 2 dice, both show 3): 2.78%
- Jackpot (5 dice, d6): 1 in 7,776 (~0.013%)

---

# Sports & Wrestling

## 72. Sports — Player Attributes & Progression

Sports players have attributes by sport. All attributes start in a range based on demographic (age group) and can be boosted by position relevance (+0–15 to relevant stats).

### Attribute ranges by demographic

| Demographic | Age Range | Base Attribute Range |
|---|---|---|
| Teen | 15–19 | 30–55 |
| Young Adult | 20–25 | 45–70 |
| Adult | 26–32 | 55–80 |
| Middle Aged | 33–39 | 50–75 |
| Older | 40–45 | 40–65 |

### Attribute decay per demographic shift (every 4 seasons)

| Demographic | Speed | Stamina | Skill stats |
|---|---|---|---|
| Young Adult | −1 | −1 | — |
| Adult | −1 | −1 | Shooting +1, Passing +1 |
| Middle Aged | −2 | −2 | Shooting +1, Passing +1, Defense +1 |
| Older | −3 | −3 | Shooting +1, Passing +1, Defense +2 |

After the Older demographic, the player **retires**.

### Potential ranges by demographic

| Demographic | Potential range |
|---|---|
| Teen | 75–95 |
| Young Adult | 65–85 |
| Adult | 55–75 |
| Middle Aged | 45–65 |
| Older | 35–55 |

### Salary formula

```
base = { teen: $300K, youngAdult: $600K, adult: $900K, middleAged: $700K, older: $400K }
potentialBonus = (potential − 50) × $20,000
salary = floor( base + potentialBonus + random(0, $200,000) )
```

---

## 73. Sports — Season Structure & Fan Gain Per Regular Game

### Global Season Cycle Phases

All leagues worldwide run on the same global clock:

| Phase | Duration | What happens |
|---|---|---|
| Registration | 7 days | Nations join leagues |
| Draft | 7 days | Players drafted onto rosters |
| Active (Regular Season) | 30 days | 1 game per team per day, 30 games total |
| League Championship | Up to 21 days | Top teams from each league play best-of-5 series (finals: best-of-7) |
| World Championship | Up to 21 days | League champions compete globally |
| Offseason | 14 days | Break between seasons |

### Regular Season Fan Gain Formula

```
baseFans   = 1,000 + (arenaSeating × 500)
fanExpMult = 1 + (arenaFanExperience × 0.1)
techMult   = 1 + (arenaTechnologyCenter × 0.05)
winBonus   = 1.5  (applied to winning team only)

fansGained = floor( baseFans × fanExpMult × techMult )
           × winBonus  (if won)
```

### League Standings Points

```
Win  → 3 points
Draw → 1 point each
Loss → 0 points
```

Tiebreaker: points → goal difference (goalsFor − goalsAgainst) → alphabetical team name.

### Championship Qualification

Top teams qualify from each league based on the number of league sides:

| Sides in league | Teams per side | Total qualifiers |
|---|---|---|
| 2 | Top 8 per side | 16 |
| 4 | Top 4 per side | 16 |
| 6 | Top 2 per side + 2 wildcards per bracket half | 16 |
| 8 | Top 2 per side | 16 |

Championship rounds use **best-of-5** (first to 3 wins). Finals use **best-of-7** (first to 4 wins). Games in the same series are played every **4 days**.

### Minimum / Maximum League Size

| Limit | Value |
|---|---|
| Minimum teams to start | 2 |
| Maximum teams | 40 |
| League sides | 2–8 |

## 74. Wrestling — Match Grade & Fan Formula

### Match Grade (0.0 – 5.0 stars)

```
grade = 50  (base)
      + (avgStrength + avgAgility − 50) × 0.3
      + (avgEndurance − 50) × 0.1
      + (avgCharisma − 50) × 0.2
      + matchTypeBonus   { singles: 0, tagteam: +5, trickytrio: +8, fatalfour: +3 }
      + stipulationBonus { deathmatch: +10, insanity: +8, ladder: +7, cage: +5,
                           table: +4, firstblood: +4, lastmanstanding: +4,
                           2of3falls: +3, ironman: +3, submissiononly: +2,
                           nodq: +2, nocountout: +1, 1fall: 0 }
      + titlePrestigeLevel × 2  (if title is on the line)
      + featured-match bonus (+5 if match type AND stipulation match; +2 if only type matches)
      + (avgMorale − 50) × 0.1
      + (avgHappiness − 50) × 0.1
      + random(−5, +5)

grade = clamp(grade, 0, 100)
stars = round((grade / 100) × 5, 1 decimal)
```

### Fan Gain per Match

```
baseFans     = 500 + (arenaSeatingLevel × 50) + (arenaFanExperienceLevel × 100)
charismaFact = 1 + (totalParticipantCharisma / 100) × 0.5
gradeMult    = 0.5 + (stars / 5.0) × 1.5
stipMult     = stipulationMultipliers[stipulation]  (1.0–1.5, deathmatch highest)
titleMult    = championshipFanMultiplier[titleKey]  (1.1–1.5, World titles highest)
featuredBonus = 1.2 (full match) or 1.1 (type only) or 1.0 (no match)

fansGained = floor( baseFans × charismaFact × gradeMult × stipMult × titleMult × featuredBonus × 1.3 )
```

**Championship fan multipliers:**
| Championship | Fan multiplier |
|---|---|
| Insanity | ×1.1 |
| Women's / Men's Mid-Card | ×1.2 each |
| Women's / Men's Tag Team | ×1.1 each |
| Women's / Men's World | ×1.5 each |

### Championship Unlock Thresholds (by promotion fan count)

| Fans needed | Championships unlocked |
|---|---|
| 10 | Insanity |
| 25 | Women's Mid-Card, Men's Mid-Card |
| 33 | Women's Tag Team, Men's Tag Team |
| 50 | Women's World, Men's World |

### Arena Upgrade Cost Formula

```
cost = floor( baseCost × 1.5^(level − 1) )
```

Base costs: Seating $1M, Gym $2M, Medical Center $3M, Youth Academy $2.5M, Fan Experience $1.5M, Concessions $2M, Technology Center $5M. Max level: 10. Technology Center also requires nation tech = `level × 100`.

### Weekly Show Rules
- Maximum **4 matches** per weekly show
- Maximum **6 matches** per monthly PPV
- Booking closes **1 day before** the airing day
- Airing day can only be changed **once per 14 days**
- Ladder stipulation **requires** a title to be on the line
- Insanity title **requires** the Insanity stipulation

---

# Relics & Equipment

## 75. Relics

Two relics spawn per real-world 7-day window, at least 12 real hours apart. Each relic lasts 7–28 real days. A nation can hold a maximum of **2 relics** at once. Relics can be traded, stolen via Relic Liberation war, or transferred in peace terms.

| Relic | Category | Effect |
|---|---|---|
| Advanced Compass | Economic | Tech Cost −5% |
| Edible Egg | Economic | Food Production ×2 (requires Food Production project) |
| Potable Drink | Economic | Water Production ×2 (requires Water Production project) |
| Production Bell | Economic | Raw resource production +50% |
| Territory Map | Economic | Infrastructure Cost −25% |
| New Lands Map | Economic | Land Cost −25% |
| The Jar | Economic | 5% chance each turn to gain 2% of current currency balance |
| Tax Die | Economic | Random tax multiplier ×1.1–×1.6, re-rolled each turn |
| Anger Idol | Combat | Attack +25% in war |
| Bliss Idol | Combat | Defense +25% in war |
| Leader Band | Combat | War damage dealt +10% |
| Lucky Skull | Combat | Luck +15 |
| Sands of Time | Combat | All national cooldowns −50% |
| Trophy of Pride | Combat | Doubles effectiveness of last unit type purchased |
| Mask of Joy | Happiness | National Happiness +30 |
| Unbreakable Lock | Happiness | National Crime −33% |
| Unburning Torch | Happiness | National Pollution ÷2 |
| Mask of Deception | Espionage | All spy operation odds +33% |
| Chest of Plenty | Loot | Increases all chest spawn rates from battle |
| Key of Plenty | Loot | Increases all key spawn rates from battle |
| Loot Bag | Loot | 20% total chance per turn to drop random key/chest (independent rolls per tier) |
| Courage Card | Skills | +1 Critical Damage skill level and +1 Critical Chance skill level |
| Mirror of Selfishness | Skills | XP gained +33% |
| Wild Card | Skills | +2 random non-maxed skill levels (reshuffled each turn) |
| Mysterious Egg | Food/Water | Produces 0.1 of all 11 food types per turn instead of 0.25 of chosen type |
| Mysterious Drink | Food/Water | Produces 0.1 of all 11 water types per turn instead of 0.25 of chosen type |
| Official Seal | Government | Doubles all government bonus and penalty effects |
| Official Tapestry | Religion | Doubles all religion bonus and penalty effects |
| Candle of Peace | Special | Nation cannot have war declared on them (can still declare on others) |
| Ashes of Ancestors | Special | No national diseases spawn for the holding nation |
| Transition Bell | Transition | Each stage3→manufactured conversion produces 2 manufactured instead of 1 |

**Loot Bag drop rates per turn** (independent rolls):

| Drop | Chance per turn |
|---|---|
| Key 1 | 5.5% |
| Key 2 | 2.5% |
| Key 3 | 1.5% |
| Key 4 | 0.5% |
| Key 5 | 0.1% |
| Chest 1 | 5.5% |
| Chest 2 | 2.5% |
| Chest 3 | 1.5% |
| Chest 4 | 1.0% |

---

## 76. Equipment — Chest Opening & Rarity Tiers

Chests require matching keys to open. The **Skeleton Key (Key 5)** substitutes for any required key; when used, it also grants 1 of the matching key type back.

There are 7 rarity tiers: **Derelict → Weathered → Seasoned → Reinforced → Polished → Sovereign → Epochal**

After rolling a tier from the chest's weights, the **Luck skill** can bump it up one tier:
```
bumpChance = luck × 0.25%
(e.g. Luck 30 → 7.5% chance to bump one tier higher)
```
Only one bump is possible, and Epochal cannot bump further.

Equipment has **durability**:
- Loses **1 durability per turn** passively
- Loses **0.5 durability per war attack/defend action**
- When durability hits 0, the item no longer applies its stats

Equipment slots: **weapon, head, body, arms, legs, feet, tool** — one item per slot. Equipping a new item auto-unequips the current one.

**Tool items** boost raw resource production for all minerals.

**Set bonuses**: up to 2 active set bonuses at once. Equipping the required number of pieces from the same set activates the bonus.

---

# Tokens & Premium

## 77. Tokens (Premium Currency)

Tokens are purchased with real money. The bundles and what you receive:

| Bundle | Tokens purchased | Price | Free tokens included |
|---|---|---|---|
| tok1 | 1 | $5 | 0 |
| tok2 | 2 | $10 | 0 |
| tok3 | 3 | $15 | 0 |
| tok4 | 4 | $20 | 1 |
| tok8 | 8 | $40 | 3 |
| tok12 | 12 | $60 | 5 |
| tok16 | 16 | $80 | 7 |
| tok20 | 20 | $100 | 10 |

**Additional free tokens from milestones:** Every 4 tokens purchased (lifetime, counting only paid tokens) grants 1 extra free token beyond the bundle's included free tokens.

```
totalReceived = qty + bundleFree + max(0, floor((lifetimeBefore + qty) / 4) − floor(lifetimeBefore / 4) − bundleBaseFree)
```

Gold subscription grants **+6 tokens/month** and **+30 days elite status/month**. Silver subscription grants **+2 tokens/month**. These never count toward the lifetime purchased counter.

### What 1 token buys (22 actions)

| Action | What you get |
|---|---|
| Reset Gov & Religion Cooldowns | Removes both cooldown timers |
| Reset Wonder Cooldown | Removes the 28-turn wonder build cooldown |
| +$50,000,000 | Direct funds |
| +100 Land | 100 land miles |
| +250 Infrastructure | 250 infra |
| +100 Technology | 100 tech levels |
| +250 Manufactured Resource | 250 of one manufactured mineral (you pick) |
| +4,000 Raw Resource | 4,000 of one raw mineral (you pick) |
| +50,000 Soldiers | — |
| +10,000 Tanks | — |
| +2,500 Aircraft | — |
| +500 Ships | — |
| +10 Key 1 | — |
| +7 Key 2 | — |
| +5 Key 3 | — |
| +2 Key 4 | — |
| +10 Chest 1 | — |
| +7 Chest 2 | — |
| +5 Chest 3 | — |
| +2 Chest 4 | — |
| Change Ruler & Nation Name | Renames both (uniqueness enforced) |
| +30 Days Elite Status | Activates/extends Elite |

---

## 78. Gold Streak (Subscription Reward)

If you maintain an active Gold subscription for consecutive months without a gap longer than 31 days between invoices:

- **goldStreakMonths** increments each renewal
- Capped at **24 months**
- Each streak month grants **+3 tokens** and **+30 elite days**
- If the gap between invoices exceeds 31 days, the streak resets to 0

---

*Source: `docs/formulas-raw.md` — extracted directly from the game source files with no paraphrasing.*
