# Plan: Player Skills Rework — Complete Implementation Plan

**Goal:** Rework the player skill system: consolidate 17 skills into 11 (Military: Attack, Aim, Critical, Defense, Parry, Discipline; Economy: Taxation, Production, Intelligence, Stewardship, Diplomacy), remove Energy/Intuition/Evade entirely (no action costs), rework legendary so players keep all progress (no level/skill/point loss), add parry tennis mechanic, add defensive war mechanics (Counter Mode defender bonus, Fortification, 25% round-win threshold, tiebreaker rounds), rework taxation to citizen-income-based per-turn revenue, wire up Production/Stewardship (currently dead skills), and rework Intelligence to affect XP gain and effective tech for literacy.

---

## A. ALL AFFECTED FILES (29 files)

### 1. Core Skill Definitions & Player Logic

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `entities/Player.js` | 45-217 | SKILL_DEFS: remove energy, intuition, evade, criticalDamage, criticalChance, block; rename parry→merged block+parry; add critical (chance+damage merged); update categories to military/economy |
| `entities/Player.js` | 290-291, 800-869 | Remove currentEnergy/currentIntuition props + all energy/intuition methods (getMax/getCurrent/consume/regenerate) |
| `entities/Player.js` | 499-534 | goLegendary(): NO skill reset — keep levels/XP/unallocated points; post-70 legendary points every 10 levels |
| `entities/Player.js` | 882-939 | calcCombatResult(): replace criticalChance/criticalDamage with merged critical; add parry tennis support |
| `entities/Player.js` | 951-977 | calcDefenseResult(): replace block/parry with merged parry; add fortification damage reduction |
| `entities/Player.js` | 698-712 | getSkillBonus(): remove energy/intuition/evade/criticalDamage/criticalChance/block aliases |
| `entities/Player.js` | 718-795 | applyToNation(): remove energy/intuition; add intelligence XP bonus; add intelligence tech literacy boost |
| `entities/Player.js` | 222 | SKILL_COST_TABLE stays [1,2,3,4,5,6,7,8,9,10] (already correct) |
| `entities/Player.js` | 1039-1049 | getOverview(): serialize only 11 skills |
| `entities/Player.js` | 259-265 | Serialization: remove currentEnergy/currentIntuition fields |

### 2. War System & Combat

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `systems/War/war-system.js` | 85-108 | Remove MAX_ENERGY, ENERGY_PER_ATTACK, MISSILE_INTUITION_COST, NUKE_INTUITION_COST, SPY_OPERATION_COSTS, ENERGY_REGEN_PERCENT constants |
| `systems/War/war-system.js` | 137, 177-181 | Remove startEnergyRegeneration interval |
| `systems/War/war-system.js` | 2692-2705 | Remove Full Reserves / Intuition Ready statuses |
| `systems/War/war-system.js` | 4027-4048 | Remove processEnergyRegeneration() |
| `systems/War/war-system.js` | 1128-1153 | attackerSkills/defenderSkills: replace criticalChance/criticalDamage → critical; replace block/parry → parry |
| `systems/War/war-system.js` | 1180-1249 | executeAttack(): parry tennis (max 3 exchanges, reflect threshold, crit applies), Counter Mode defender weight ×1.25, Fortification (Defense × 0.5 flat) |
| `systems/War/war-system.js` | 1287-1311 | launchMissile(): remove intuition cost + evade skip |
| `systems/War/war-system.js` | 1450-1474 | launchNuke(): remove intuition cost + evade skip |
| `systems/War/war-system.js` | 1632-1650 | launchSpyOperation(): remove intuition cost + evade skip |
| `systems/War/war-system.js` | 2056-2196 | executeSpyOperation(): variable spies sent (1 to all held), no intuition cost, tech-based success formula |
| `systems/War/war-system.js` | 2754-2830 | endWarRound(): 25% threshold; best-of-3 → best-of-5 → final tiebreaker round 6 |
| `systems/War/war-system.js` | 2068-2196 | executeSpyOperation() success formula: base 40% + senderTech×spies×0.001 − defenderTech×defenderSpies×0.001 + aim + luck, capped 10–90% |
| `systems/War/war-system.js` | 2692-2705 | Remove user statuses fullReserves/intuitionReady |
| `systems/War/war-terms-system.js` | 387, 416-417 | Replace criticalChance/criticalDamage → critical |

### 3. Server Action Handlers

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `server/world-military.js` | 239-240, 358-364 | Remove energy cost on conventional attack + evade skip |
| `server/world-military.js` | 248-249, 261, 286-289 | Remove intuition cost on missiles/nukes/spies |
| `server/world-war.js` | 872-884, 922-925 | Remove intuition cost on out-of-war missiles/nukes/spies |
| `server/world.js` | 1753-1758 | Remove energy/intuition regeneration |
| `server/research.js` | 27-28 | Remove energySkill/intuitionSkill definitions |
| `server/research.js` | 14, 25 | Merge criticalDamage/criticalChance research → single critical research skill |
| `server/world-research.js` | 44-50 | goLegendary/allocateLegendarySkill handlers (behavior changes via Player.js, no direct code changes) |
| `server/world-actions.js` | 321-327 | legendary/legendarySkill cases (no changes, delegates to Player methods) |

### 4. UI Files

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `ui/live/game/skills-editnation-modals.js` | 6 | Fix SKILL_COST_TABLE → [1,2,3,4,5,6,7,8,9,10] |
| `ui/live/game/skills-editnation-modals.js` | 94-102 | Remove "Go legendary at 100" button; replace with post-70 progression UI |
| `ui/live/game/skills-editnation-modals.js` | 17-84 | Remove Energy/Intuition/Evade skill cards; show merged Critical + Parry; Military/Economy grouping |
| `ui/live/game.js` | 96 | SKILL_COST_TABLE reference (update import) |
| `ui/live/game/ui-state.js` | 169 | Fix SKILL_COST_TABLE → [1,2,3,4,5,6,7,8,9,10] |
| `ui/components/modals/war-modals.js` | 162-183, 410-413, 446-457 | Remove energy/intuition UI checks and energy bar display |
| `ui/components/tabs/ruler-tab.js` | 103, 109, 116 | Remove block/parry/evade/criticalChance/criticalDamage from skill list; add critical |
| `ui/live/assets.js` | 156-157, 161 | Remove criticalDamage/criticalChance/evade asset mappings |
| `ui/live/game/notices-confirm.js` | 26, 88-89 | Update legendary skill notice text |

### 5. Assets & Equipment

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `assets/data/equipment/sets.js` | 25-101 | Remove evade stat bonus slot; replace criticalChance/criticalDamage → critical |
| `assets/data/equipment/rarity-tiers.js` | 71-170 | Remove evade/criticalChance/criticalDamage stat ranges; add critical stat range |
| `assets/data/equipment/chests.js` | 52 | Update comment referencing "legendary Luck skills" |
| `assets/data/awards/nation-player.js` | 17-18 | Remove skill_max_critical_damage/critical_chance awards; add skill_max_critical award |
| `systems/Equipment/equipment-loot-system.js` | 494-495 | Remove evade/criticalChance/criticalDamage from default stats; add critical |

### 6. Economy & Building Systems

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `systems/nation-system.js` | 866-942 | calculateEconomy(): taxation = citizen annual income ÷ 360 days per-turn; × taxRate (base + taxation skill); per nation only |
| `systems/nation-system.js` | 350-390 | calculateLiteracy(): intelligence boosts effective tech: techLit = Math.min(5000, Math.floor((tech + sharedTech) × (1 + intBonus/100))) |
| `systems/nation-system.js` | 1768-1772 | Intelligence: keep research generation bonus (secondary) |
| `systems/Player.js` | 718-795 | applyToNation(): intelligence → XP bonus multiplier (applied in _awardExperience) |
| `systems/Resource/resource-system.js` | 271-306 | calculateRawProduction(): apply Production bonus % multiplier to raw output only |
| `systems/Building/improvements-system.js` | 484, 521 | Apply Stewardship % cost reduction with Math.ceil rounding |
| `systems/Building/projects-system.js` | 669-700 | Apply Stewardship % cost reduction with Math.ceil rounding |
| `systems/Building/wonders-system.js` | 662-693 | Apply Stewardship % cost reduction with Math.ceil rounding |
| `systems/Nation/research-system.js` | 389-390, 533-534 | Remove energySkillBonus/intuitionSkillBonus |

### 7. Core Config & Database

| File | Key Lines | What Changes |
|------|-----------|--------------|
| `core/config.js` | 92-100 | LEGENDARY_SKILL_REWARD: update comment for post-70 legendary points |
| `core/databases/player-database.js` | 44-45, 109-110 | Remove currentEnergy/currentIntuition schema fields |
| `core/game-engine.js` | 130 | legendaryLevel serialization (keep — still tracked) |

---

## B. SKILL DEFINITIONS (FINAL — 11 skills)

### Military (6 skills)

| Skill | Per Level | Max | Unit | Category | Effect |
|-------|-----------|-----|------|----------|--------|
| Attack | +75 flat | 750 | flat | Offensive | Raw damage added to every combat action |
| Aim | +5% | 50% | % | Offensive | Hit accuracy, reduces miss chance |
| Critical | +5% chance + +30% damage | 50% / 300% | % | Offensive+Defensive | Merged Crit Chance + Crit Damage; applies to attacks AND parry reflections |
| Defense | +75 flat | 750 | flat | Defensive | Flat damage reduction before each hit |
| Parry | +5% reflect chance + 7.5% block | 50% / 75% | % | Defensive | Merged Block + Parry; chance to reflect damage; block % of Defense |
| Discipline | +2.5% | 25% | % | Military | Military unit max caps / cost reduction |

### Economy (5 skills)

| Skill | Per Level | Max | Unit | Effect |
|-------|-----------|-----|------|--------|
| Taxation | +3.5% | 35% | % | Tax rate on citizen income (per-turn revenue) |
| Production | +5% | 50% | % | Raw resource production bonus (mined resources only) |
| Intelligence | +3.5% | 35% | % | XP gain % + effective tech multiplier for literacy |
| Stewardship | +2.5% | 25% | % | Cost + upkeep reduction (improvements, projects, wonders) |
| Diplomacy | +10% | 100% | % | Treaty length multiplier |

### Removed (6 skills): Energy, Intuition, Evade, Critical Damage, Critical Chance, Block

---

## C. POINT BUDGET (PER 70-LEVEL CYCLE)

- **Total points:** ~231 (3/level × 70 + 21 milestone bonus at levels 10–70)
- **Cost to max one skill:** 55 points (1+2+3+4+5+6+7+8+9+10)
- **Max 4 skills per cycle:** 4 × 55 = 220, ~11 left for 5th partial
- **Pure defensive build:** Defense + Parry + Critical = 165 points, ~66 left for one more maxed skill or several partials

---

## D. LEGENDARY REWORK (NO RESET)

- Levels 1–70: normal progression, earn normal skill points (3/level + milestone bonuses)
- **At level 70: do NOT reset** — keep level, XP, skill levels, unallocated points, all skill progress
- Continue leveling past 70; every **10 levels** after 70 grants 1 legendary point (level 80 = 1st, 90 = 2nd, etc.)
- After 70: only legendary points awarded, no normal skill points
- Each 10-level block costs exponentially more XP than the previous
- Slightly harder XP curve to reach 70 (tuned upward from current)
- Legendary points are permanent, never reset, can be allocated to any skill for permanent bonus
- `legendaryBonusPts` per skill preserved and accumulates

---

## E. PARRY TENNIS MECHANIC (COMBAT REWORK)

When an attack lands against a defender:
1. Defender rolls parry chance (Parry skill).
2. If parry succeeds: damage reduced by `Parry block % × Defense`; the **remainder is reflected back** at the attacker.
3. Attacker can parry the parry using their own Parry skill + Attack for reflected damage.
4. Each exchange: parrying player uses **Parry for chance** and **their primary stat** (Attacker=Attack, Defender=Defense) for damage, with Critical applying to chance and damage.
5. Max **3 parry exchanges** per attack to prevent infinite loops.
6. If block/parry amount ≥ incoming damage, **100% of attack is parried back** (overage = full reflect).
7. Critical damage applied AFTER all other modifications.

---

## F. DEFENSIVE WAR MECHANICS

1. **Counter Mode defender weight bonus:** defender's committed counter pool units get ×1.25 effective weight vs attacker's sent units
2. **Fortification:** when defending in war, incoming conventional damage reduced by `Defense skill value × 0.5` (flat, in addition to block/parry)
3. **Parry reflect threshold:** if parry block ≥ incoming damage, 100% reflected back at attacker
4. **Critical on parry reflections:** reflected damage can crit

---

## G. WAR ROUND WIN CONDITION & TIEBREAKER STRUCTURE

**Round winner:** Attacker must exceed defender's round damage by **25%** to win the round. Otherwise, defender holds/wins the round.

| Attacker Damage | Defender Damage | Threshold | Round Result |
|-----------------|-----------------|-----------|-------------|
| 1000 | 1000 | 1250 | Defender holds (tie) |
| 1000 | 800 | 1000 | Defender holds |
| 1000 | 700 | 875 | Attacker wins |

**Round structure:**
- **Rounds 1–3:** Best of 3 (first to 2 round wins takes the war)
- **If tied after round 3:** extend to **best of 5** (rounds 4–5)
- **If tied after round 5 (2–2):** **FINAL tiebreaker round** (round 6, winner takes all)
- **Max 6 rounds total**

---

## H. TAXATION REWORK (CITIZEN INCOME BASED)

- Citizens' jobs determine per-citizen income (CitizenJobSystem already tracks this)
- **Total annual citizen income** = sum of all citizens' yearly income
- **Per-turn (per-day) citizen income** = total annual income ÷ 360 (days in year, per `core/config.js:41`)
- **Per-turn tax revenue** = per-turn citizen income × (base tax rate + taxation skill %) × tax efficiency
- Each nation only taxes its own citizens' income; revenue added to nation.money each turn (DAY_PASSED)
- 1 turn = 1 game day = 1 real hour

---

## I. INTELLIGENCE REWORK (XP + LITERACY)

- **XP:** Intelligence % adds to all XP gained from goals/actions/etc. Applied in `Player._awardExperience()` as multiplier on finalAmount (in addition to existing Diplomacy bonus). Max +35% at level 10.
- **Literacy:** Intelligence % boosts effective tech for literacy calculation. At `nation-system.js:359`, `techLit = Math.min(5000, nation.tech + sharedTechnology)` becomes `techLit = Math.min(5000, Math.floor((nation.tech + sharedTechnology) × (1 + intelligenceBonus/100)))`. Example: 100 tech at 35% intelligence = weighed as 135 tech for literacy formula. Same literacy formula otherwise.
- Research generation bonus kept (max +35% at level 10) — research is currency-driven from taxes; improvements take it out of taxes gained. Research system rework deferred.

---

## J. PRODUCTION REWORK (WIRE UP DEAD SKILL)

- Production skill % added as multiplier on top of **raw resource production** only
- Applies only to minerals the nation actually mines (has production improvements for: steelMill, bronzeSmelter, leadRefinery, aluminumSmelter, copperRefinery, uraniumEnrichmentPlant, gasolineRefinery)
- Applied in `calculateRawProduction()` at `resource-system.js:271` — multiply final production by `(1 + productionBonus/100)`
- Does NOT affect transition/stage conversion, only raw output

---

## K. STEWARDSHIP REWORK (WIRE UP DEAD SKILL)

- Stewardship skill % reduces costs AND upkeep for **Improvements, Projects, and Wonders**
- Applied at cost calculation time: `effectiveCost = Math.ceil(baseCost × (1 - stewardshipVal/100))`
- **Rounding rule:** any fractional currency or resource amount after discount is **rounded up** to nearest whole (Math.ceil)
- Applied to currency cost and every resource cost line item individually
- Applied in: `canAffordImprovement`/`payImprovementCost` (`improvements-system.js:484,521`), `canAffordProject`/`payProjectCost` (`projects-system.js:669-700`), `canAffordWonder`/`payWonderCost` (`wonders-system.js:662-693`)
- Also applies to upkeep costs (daily maintenance) with same ceil rounding

---

## L. SPY OPERATIONS REWORK

- Player chooses how many spies to send: 1 to `n.militaryUnits.spies`
- **No intuition cost**
- Success formula: `base 40% + (senderTech × spiesSent × 0.001) − (defenderTech × defenderSpiesHeld × 0.001) + aimBonus + luckBonus`, capped 10–90%
- On success: spies return
- On failure: each sent spy has 30% chance to be captured/lost

---

## M. WAR BALANCE ASSESSMENT

**Pure defensive build (Defense + Parry + Critical):** Can defend itself/allies at normal damage scales. Cannot nullify million-scale alpha strikes with flat Defense values (750 flat vs 10M damage = 0.0075%). Tradeoff: sacrifices economy/nation skills to be hard to kill at normal scales. Cannot win offensively alone — needs allies or offensive skills.

**Two offensive-only builds:** Works fine. Both deal high damage, neither mitigates. Round winner = whoever gets decisive 25% edge. Evenly matched forces trade rounds until one pulls ahead. War concludes after 3 rounds (or extends via tiebreaker if close).

**OP risks to cap:**
- Parry reflect (max 3 exchanges, base on defender's Defense)
- Critical (hard cap 50% chance)
- Fortification damage reduction (capped so attackers aren't fully nullified)
- Max 6 rounds total (prevents wars lasting forever)

---

## N. TREATIES

Already free — no energy/intuition cost confirmed at `world-diplomacy.js:289-329`. No changes needed.

---

## O. VALIDATION CHECKLIST

- [ ] Player loads with 11 skills (no energy/intuition/evade/criticalDamage/criticalChance/block)
- [ ] Skill cost table matches between Player.js and UI ([1,2,3,4,5,6,7,8,9,10])
- [ ] goLegendary() at level 70 does NOT reset skill levels or unallocated points
- [ ] Post-70 leveling grants legendary points every 10 levels
- [ ] Conventional attack has no energy cost
- [ ] Missile/nuke/spy launch has no intuition cost (in war and out of war)
- [ ] Spy ops allow variable spy count, no intuition cost
- [ ] Parry tennis works: max 3 exchanges, reflect threshold, crit applies
- [ ] Round win uses 25% threshold; tiebreakers extend to round 6 max
- [ ] Taxation uses citizen annual income ÷ 360 per-turn
- [ ] Production boosts raw resource production (mined only)
- [ ] Stewardship reduces costs/upkeep with Math.ceil rounding
- [ ] Intelligence boosts XP gain and effective tech for literacy
- [ ] Equipment sets no longer reference removed skills (evade, criticalChance, criticalDamage)
- [ ] Awards no longer reference removed skills
- [ ] No runtime errors when accessing removed skill keys (getSkillValue returns 0 for unknown keys)

---

## P. DEPENDENCY ORDER (IMPLEMENTATION SEQUENCE)

1. `entities/Player.js` — Core skill definitions, legendary rework, combat methods, applyToNation (blocks everything else)
2. `systems/War/war-system.js` — Combat rework, tiebreakers, spy ops (depends on Player.js changes)
3. `server/world-military.js` — Remove energy/intuition costs
4. `server/world-war.js` — Remove out-of-war intuition costs
5. `server/world.js` — Remove regen
6. `server/research.js` — Remove energy/intuition skill defs, merge critical research
7. `ui/live/game/skills-editnation-modals.js` + `ui-state.js` + `game.js` — UI cost table + modal
8. `ui/components/modals/war-modals.js` — Remove energy/intuition UI
9. `ui/components/tabs/ruler-tab.js` — Update skill list
10. `assets/data/equipment/*` — Update equipment stat bonuses
11. `assets/data/awards/nation-player.js` — Update awards
12. `systems/Equipment/equipment-loot-system.js` — Update loot stats
13. `systems/War/war-terms-system.js` — Update critical references
14. `systems/Resource/relics-system.js` — Update critical references
15. `systems/Nation/research-system.js` — Remove energy/intuition bonuses
16. `systems/nation-system.js` — Taxation + literacy rework
17. `systems/Resource/resource-system.js` — Production bonus
18. `systems/Building/{improvements,projects,wonders}-system.js` — Stewardship cost reduction
19. `core/config.js` + `core/databases/player-database.js` + `core/game-engine.js` — Config + schema

---

**No open questions remain — all design decisions resolved.**

Plan saved at `.kilo/plans/1797542733000-player-skills-rework-plan.md`.

1. **Finalize and save the plan** — proceed with this design as-is
2. **Continue refining** — I'll adjust based on your feedback