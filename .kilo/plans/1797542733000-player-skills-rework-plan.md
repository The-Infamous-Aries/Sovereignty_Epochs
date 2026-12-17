# Plan: Player Skills Redesign — 18 Skills, 4 Pools, Tiered XP Curve

**Goal:** Rework the player skill system into 18 skills across 4 point pools (Combat, Internal, Foreign, Passive), rework XP curve so post-70 levels cost exponentially more, split trade/aid slots into separate Envoys skill, add Assistance/Frugality/Coach/Promoter/Loyalty/Profligacy skills, and ensure point budgets allow maxing 4 Combat + 3 Internal + 3 Foreign skills per cycle with leftovers for Passive.

---

## 1. Skill Pools & Definitions (18 skills)

### Combat Pool (5 skills) — points earned from combat activities only
| Skill | Per Level | Max | Cost Table (10 levels) | Max Cost | Effect |
|-------|-----------|-----|----------------------|----------|--------|
| Attack | +75 flat | 750 | [1,1,2,2,3,3,4,4,5,5] | 25 | Raw damage added to every combat action |
| Aim | +5% | 50% | [1,1,2,2,3,3,4,4,5,5] | 25 | Hit accuracy, reduces miss chance |
| Defense | +75 flat | 750 | [1,1,2,2,3,3,4,4,5,5] | 25 | Flat damage reduction before each hit |
| Parry | +5% reflect + 7.5% block | 50% / 75% | [1,1,2,2,3,3,4,4,5,5] | 25 | Chance to reflect damage back; block % of Defense |
| Critical | +5% chance + +30% damage | 50% / 300% | [1,1,2,2,3,3,4,4,5,5] | 25 | Crit chance AND damage combined (merged) |

### Internal Pool (4 skills) — points earned from internal/economy activities only
| Skill | Per Level | Max | Cost Table (10 levels) | Max Cost | Effect |
|-------|-----------|-----|----------------------|----------|--------|
| Taxation | +3.5% | 35% | [1,2,2,3,3,4,4,5,5,6] | 35 | Tax rate on citizen income per turn |
| Production | +5% | 50% | [1,2,2,3,3,4,4,5,5,6] | 35 | Raw resource production bonus (mined resources only) |
| Stewardship | +2.5% | 25% | [1,2,2,3,3,4,4,5,5,6] | 35 | Build/upkeep cost reduction (Math.ceil rounding) |
| Discipline | +2.5% | 25% | [1,2,2,3,3,4,4,5,5,6] | 35 | Military unit caps / cost reduction |

### Foreign Pool (4 skills) — points earned from foreign/diplomacy activities only
| Skill | Per Level | Max | Cost Table (10 levels) | Max Cost | Effect |
|-------|-----------|-----|----------------------|----------|--------|
| Diplomacy | +10% | 100% | [1,1,2,2,3,3,4,4,5,5] | 25 | Treaty length multiplier (base × (1 + value)) |
| Assistance | +50% amount caps | 500% | [1,1,2,2,3,3,4,4,5,5] | 25 | Trade & Aid amount caps multiplier |
| Envoys | +1 trade slot +1 aid slot | 11 / 11 | [1,1,2,2,3,3,4,4,5,5] | 25 | Base 1 trade slot + 1 aid slot; +1 each per level |
| Frugality | -2% World Bank tax | -20% | [1,1,2,2,3,3,4,4,5,5] | 25 | Reduces trade tax & aid World Bank tax |

### Passive Pool (5 skills) — points from ANY pool can be spent here
| Skill | Per Level | Max | Cost Table (10 levels) | Max Cost | Effect |
|-------|-----------|-----|----------------------|----------|--------|
| Luck | +3 flat | 30 | [1,1,2,2,3,3,4,4,5,5] | 25 | Chance-to-trigger luck boost on combat actions |
| Coach | -2% injury + +2% fans | 20% / 20% | [1,1,2,2,3,3,4,4,5,5] | 25 | All sports teams: lower injury chance, higher fan gain |
| Promoter | -4.5% injury + +3.5% fans | 45% / 35% | [1,1,2,2,3,3,4,4,5,5] | 25 | Wrestling promotion: lower injury, higher fan gain |
| Loyalty | +2.5% damage vs Friend/Foe | 25% / 25% | [1,1,2,2,3,3,4,4,5,5] | 25 | Bonus damage vs Friends/Best Friends AND Foes/Nemesis |
| Profligacy | +5 gambling limit | 50 | [1,1,2,2,3,3,4,4,5,5] | 25 | Casino max bet +5 per level (payouts scale with bet) |

**Removed:** Energy, Intuition, Evade, Critical Damage, Critical Chance, Block (6 skills removed)

---

## 2. Point Budget Per 70-Level Cycle

| Pool | Points per Level | Milestone Bonus | Total per Cycle | Can Max |
|------|-----------------|-----------------|-----------------|---------|
| Combat | 2/level | +2 at 10,20,30,40,50,60,70 | ~154 | 4 skills (100 pts) + 54 leftover |
| Internal | 2/level | +2 at 10,20,30,40,50,60,70 | ~154 | 3 skills (105 pts) + 49 leftover (or 4 at 140) |
| Foreign | 1/level | +1 at 10,20,30,40,50,60,70 | ~77 | 3 skills (75 pts) + 2 leftover |
| Passive | 0/level | 0 | 0 | Buyable with any pool points |

**What users can do per cycle:**
- Max 4 Combat skills (100 pts) + 54 Combat pts → 5th partial OR spend on Passive
- Max 3 Internal skills (105 pts) + 49 Internal pts → 4th partial OR spend on Passive
- Max 3 Foreign skills (75 pts) + 2 Foreign pts → nearly 4th OR spend on Passive
- Spend ANY leftover pool points on Passive skills

**Users cannot max everything** — must choose build identity per cycle.

---

## 3. XP Curve — Tiered Post-70

**Levels 1–70:** `floor(234 × 1.025^(N-1) × legendaryLevel)` — same as current

**Levels 71–80:** `floor(234 × 1.025^(N-1) × legendaryLevel × 2)`

**Levels 81–90:** `floor(234 × 1.025^(N-1) × legendaryLevel × 4)`

**Levels 91–100:** `floor(234 × 1.025^(N-1) × legendaryLevel × 8)`

**Levels 101–110:** `floor(234 × 1.025^(N-1) × legendaryLevel × 16)`

**Every 10 levels after 100:** multiplier doubles again (×32, ×64, etc.)

**Legendary point:** Awarded every 10 levels after 70 (level 80 = 1st, 90 = 2nd, 100 = 3rd, etc.)

**Legendary rework:** NO reset. Keep level, XP, skill levels, and all points. Continue leveling past 70. LegendaryLevel increments at level 70 (voluntary) and every 10 levels after grants +1 legendary skill point.

---

## 4. Intelligence (Keep As-Is Per User Request)

- **XP gain:** +3.5% per level (max 35%) applied in `_awardExperience()`
- **Literacy:** Effective tech multiplier: `Math.floor((tech + sharedTech) × (1 + intBonus/100))` capped at 5000
- **NO XP cost reduction** — user explicitly rejected this

---

## 5. Skill Point Allocation Methods

Replace single `unallocatedSkillPoints` with three separate pools:

```js
this.unallocatedCombatPoints       = 0;   // earned from combat, spent on Combat only
this.unallocatedInternalPoints     = 0;   // earned from internal, spent on Internal only
this.unallocatedForeignPoints      = 0;   // earned from foreign, spent on Foreign only
this.unallocatedLegendarySkillPoints = 0; // legendary, spent on any skill
```

**Allocation:**
- `allocateCombatPoint(skillKey)` — only if skill is in Combat pool
- `allocateInternalPoint(skillKey)` — only if skill is in Internal pool
- `allocateForeignPoint(skillKey)` — only if skill is in Foreign pool
- `allocatePassivePoint(skillKey, sourcePool)` — skillKey must be Passive; sourcePool can be Combat/Internal/Foreign/Legendary
- `allocateLegendaryPoint(skillKey)` — any skill, permanent bonus

---

## 6. XP Awarding → Point Pool Mapping

In `systems/XP/xp-goals-system.js`, `awardXP()` determines which pool gets points:

| XP Source | Pool | Points Awarded |
|-----------|------|----------------|
| warAttack, warDefend, warWin, warParticipate, destroyUnits | Combat | +2 per level equivalent |
| battle_won, battle_lost events | Combat | +2 |
| territory_claimed | Combat | +2 |
| proposeTreaty, acceptTreaty, rejectTreaty | Foreign | +1 |
| calculateEconomy (taxation) | Internal | +2 |
| building_constructed | Internal | +2 |
| research_completed | Internal | +2 |
| sports_win, wrestling_win | Passive-eligible | +1 (any pool) |
| All other XP sources | Internal | +1 |

**Legendary points:** +1 at level 80, 90, 100, 110, 120... (every 10 after 70)

---

## 7. Detailed Skill Mechanics

### Assistance (Foreign)
- **Trade caps:** Base 1,000 units per resource stage, 5,000 total resources, $10M currency
- **Trade max (level 10):** 5,000 per type / 25,000 total / $50M currency
- **Aid caps:** Base $10M max, $1 min
- **Aid max (level 10):** $50M max
- **Formula:** `cap = baseCap × (1 + level × 0.50)` → level 10 = base × 6.0

### Envoys (Foreign)
- **Trade slots:** Base 1, +1 per level → max 11 at level 10
- **Aid slots:** Base 1, +1 per level → max 11 at level 10
- **Split:** Trade slots and aid slots tracked separately in `trade-aid-system.js` and `diplomacy-system.js`

### Frugality (Foreign)
- **World Bank tax reduction:** -2% per level on ALL taxes (trade tax + aid tax)
- **Max:** -20% at level 10
- **Applied in:** `resource-system.js calculateResourceTaxRate` + `diplomacy-system.js _calculateAidTax`

### Coach (Passive)
- **Injury chance:** -2% per level for ALL sports teams
- **Fan gain:** +2% per level for ALL sports teams
- **Max:** -20% injury / +20% fans at level 10

### Promoter (Passive)
- **Injury chance:** -4.5% per level for wrestling promotion
- **Fan gain:** +3.5% per level for wrestling promotion
- **Max:** -45% injury / +35% fans at level 10

### Loyalty (Passive)
- **Damage vs Friends/Best Friends:** +2.5% per level
- **Damage vs Foes/Nemesis:** +2.5% per level
- **Max:** +25% vs friends / +25% vs foes at level 10
- **Applied in:** `war-system.js executeAttack` damage calculation based on `diplomacy-system.js getRelationship`

### Profligacy (Passive)
- **Gambling amount limit:** +5 per level on ALL casino games (dice maxBet 100,000 → 100,050 at level 10)
- **Payouts:** Scale with bet amount (payout = bet × multiplier), so higher limit = higher potential payout
- **Max:** +50 bonus at level 10

---

## 8. Files to Modify (29 files)

### Core Player System
1. `entities/Player.js` — SKILL_DEFS (18 skills), 3 cost tables, XP curve, leveling loop, 3 point pools, allocation methods, legendary rework, Intelligence XP bonus, serialization
2. `core/databases/player-database.js` — Replace currentEnergy/currentIntuition with combatPoints/internalPoints/foreignPoints fields
3. `core/config.js` — XP_LEVELS_PER_CYCLE=70, legendary point interval, LEGENDARY_SKILL_REWARD=1

### War & Combat Systems
4. `systems/War/war-system.js` — Loyalty damage bonus, remove energy/intuition costs/statuses, parry tennis, 25% round-win threshold, tiebreakers
5. `server/world-military.js` — Remove energy/intuition costs + evade skip
6. `server/world-war.js` — Remove out-of-war intuition costs
7. `server/world.js` — Remove energy/intuition regen
8. `server/research.js` — Remove energy/intuition skill defs, merge critical research

### Trade & Aid Systems
9. `systems/Resource/trade-aid-system.js` — Split trade/aid slots, Envoys slot tracking, Assistance caps
10. `core/aid-system.js` — Assistance aid currency cap ($10M → $50M)
11. `systems/War/diplomacy-system.js` — Envoys aid slots, Assistance aid caps, Frugality tax reduction

### Economy & Building Systems
12. `systems/nation-system.js` — Taxation per-turn revenue, Intelligence literacy, Production bonus
13. `systems/Resource/resource-system.js` — Production bonus, Frugality trade tax reduction
14. `systems/Building/improvements-system.js` — Stewardship cost reduction (Math.ceil)
15. `systems/Building/projects-system.js` — Stewardship cost reduction (Math.ceil)
16. `systems/Building/wonders-system.js` — Stewardship cost reduction (Math.ceil)

### Sports & Wrestling Systems
17. `systems/Sports/sports-system.js` — Coach bonus (win chance + fan gain)
18. `systems/Sports/wrestling-system.js` — Coach + Promoter bonuses (injury + fans + PPV revenue)
19. `systems/Sports/team-player-system.js` — (Training skill not included in this design, skip)

### Casino System
20. `systems/Casino/dice/gambler-dice-system.js` — Profligacy maxBet scaling
21. `systems/Casino/cards/blackjack-system.js` — Profligacy maxBet scaling

### Research & Relics
22. `systems/Nation/research-system.js` — Remove energy/intuition bonuses
23. `systems/Resource/relics-system.js` — Courage Card: +1 Critical & +1 Parry per turn

### War Terms & Loot
24. `systems/War/war-terms-system.js` — Critical skill references
25. `systems/War/alliance-system.js` — Diplomacy treaty length (already works)

### UI Files
26. `ui/live/game/skills-editnation-modals.js` — Three point pools UI, separate cost tables, no legendary reset button
27. `ui/live/game/ui-state.js` — Fix SKILL_COST_TABLE references (3 tables now)
28. `ui/live/game.js` — SKILL_COST_TABLE references
29. `ui/components/modals/war-modals.js` — Remove energy/intuition UI
30. `ui/components/tabs/ruler-tab.js` — Four category grouping (Combat/Internal/Foreign/Passive)

### Assets & Awards
31. `assets/data/awards/nation-player.js` — New skill max awards (Coach, Promoter, Loyalty, Profligacy, Assistance, Envoys, Frugality)
32. `assets/data/equipment/sets.js` — Remove removed skills, add new skill bonuses
33. `assets/data/equipment/rarity-tiers.js` — New skill stat windows
34. `assets/data/equipment/chests.js` — Remove old skill references
35. `assets/data/awards/nation-player.js` — Remove removed skill awards

### Other Systems
36. `systems/Equipment/equipment-loot-system.js` — Update loot stats
37. `systems/War/war-terms-system.js` — Critical references
38. `systems/Resource/relics-system.js` — Courage Card update

### Documentation
39. `README.md` — Full documentation of 18 skills, 4 pools, point budgets, XP curve

---

## 9. Open Questions (none — all resolved)

All design decisions are resolved. The plan is ready for implementation.

**Plan saved at:** `.kilo/plans/1797542733000-player-skills-rework-plan.md`

**Implementation order:**
1. `entities/Player.js` — Foundation (blocks everything else)
2. `core/databases/player-database.js` + `core/config.js` — Schema + config
3. `systems/XP/xp-goals-system.js` — Point pool awarding
4. All combat/war systems
5. All trade/aid systems
6. All economy/building systems
7. All sports/wrestling/casino systems
8. All UI files
9. All assets/awards
10. `README.md`

---

## 10. Point Budget Validation

| Pool | Total/Cycle | Max 4 Combat (100) | Max 3 Internal (105) | Max 3 Foreign (75) | Leftover for Passive |
|------|-------------|-------------------|---------------------|-------------------|---------------------|
| Combat | ~154 | ✅ 100 | N/A | N/A | 54 Combat pts |
| Internal | ~154 | N/A | ✅ 105 | N/A | 49 Internal pts |
| Foreign | ~77 | N/A | N/A | ✅ 75 | 2 Foreign pts |
| **Total leftover for Passive** | | | | | **~105 points** |

Users can max 4 Combat + 3 Internal + 3 Foreign per cycle and still have ~105 points for Passive skills or spreading into 5th/4th partials.