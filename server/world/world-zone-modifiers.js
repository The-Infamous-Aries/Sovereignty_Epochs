'use strict';

/**
 * server/world-zone-modifiers.js
 *
 * Applies zone-type modifiers to already-computed nation stats.
 * Effects stack per territory past the per-zone cap (boost) or per territory
 * missing below the 10% threshold (penalty).
 *
 * Boost (share > 30%):  stack = count - floor(total * 0.20)   → stack × boost effects
 * Penalty (share < 10%): stack = ceil(total * 0.10) - count   → stack × penalty effects
 * Neutral ([10, 30]):   no zone-specific effects
 *
 * Residential ALWAYS calculates population density (citizens ÷ Residential
 * territory count) regardless of boost/neutral/penalty state.
 *
 * Called at the very end of processTurn so it adjusts final values.
 *
 * Design doc: .kiro/specs/dynamic-map-world-rework/design.md  §Properties 5b/5c
 * Tests:      tests/world-zone-modifiers.test.js
 */

const ALL_ZONE_TYPES = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

const BOOST_THRESHOLD   = 30;  // share > 30 → boost (max 3 zones simultaneously)
const PENALTY_THRESHOLD = 10;  // share < 10 → penalty

/**
 * Count territories per zone type for a nation.
 * @param {object} state - world state (state.territories sparse map)
 * @param {object} nation - nation object (nation.territories array of "x,y" keys)
 * @returns {{ Industrial: number, Residential: number, Commercial: number, Military: number, Conservation: number, total: number }}
 */
function countZones(state, nation) {
  const counts = { total: 0 };
  for (const type of ALL_ZONE_TYPES) counts[type] = 0;

  if (!nation || !Array.isArray(nation.territories)) return counts;

  const ownedKeys = nation.territories;
  let total = 0;
  for (const key of ownedKeys) {
    const tile = state.territories && state.territories[key];
    if (tile && ALL_ZONE_TYPES.includes(tile.zone)) {
      counts[tile.zone] = (counts[tile.zone] || 0) + 1;
      total++;
    }
  }
  counts.total = total;
  return counts;
}

/**
 * Territories past the per-zone boost cap.
 * cap = floor(totalTerritories * 0.20); excess = max(0, count - cap).
 * @param {object} zoneCounts - result of countZones()
 * @param {string} type - one of ALL_ZONE_TYPES
 * @returns {number}
 */
function excessPastCap(zoneCounts, type) {
  const cap = Math.floor((zoneCounts.total || 0) * 0.20);
  return Math.max(0, (zoneCounts[type] || 0) - cap);
}

/**
 * Territories missing below the 10% penalty threshold.
 * needed10pct = ceil(totalTerritories * 0.10); missing = max(0, needed10pct - count).
 * @param {object} zoneCounts - result of countZones()
 * @param {string} type - one of ALL_ZONE_TYPES
 * @returns {number}
 */
function missingBelowThreshold(zoneCounts, type) {
  const needed10pct = Math.ceil((zoneCounts.total || 0) * 0.10);
  return Math.max(0, needed10pct - (zoneCounts[type] || 0));
}

/**
 * Convert modifier state to a sign multiplier.
 * @param {string} mod - 'boost' | 'neutral' | 'penalty'
 * @returns {number} 1 for boost, -1 for penalty, 0 for neutral
 */
function modifierSign(mod) {
  if (mod === 'boost') return 1;
  if (mod === 'penalty') return -1;
  return 0;
}

/**
 * Apply zone modifiers to a nation stat object in place.
 *
 * @param {object} state   - world state (for territory zone lookup)
 * @param {object} nation  - Nation stat object (mutated).
 * @param {object} zoneModifiers - Map of zone type → 'boost' | 'neutral' | 'penalty'.
 *                                 Missing keys are treated as 'neutral'.
 * @returns {object} The same nation object (for chaining).
 */
function applyZoneModifiers(state, nation, zoneModifiers) {
  if (!nation || !zoneModifiers) return nation;

  const mod = (type) => zoneModifiers[type] || 'neutral';
  const zoneCounts = countZones(state, nation);
  const total = zoneCounts.total || 0;

  // ── ─── RESIDENTIAL (always calculates population density) ─────────────────
  {
    const resCount = zoneCounts.Residential || 0;
    // Population density is ALWAYS determined by Residential territory count,
    // regardless of boost/neutral/penalty state.
    if (nation.population !== undefined && nation.populationDensity !== undefined) {
      nation.populationDensity = Math.round(
        nation.population / Math.max(1, resCount)
      );
    } else if (nation.population !== undefined) {
      nation.populationDensity = Math.round(
        nation.population / Math.max(1, resCount)
      );
    }

    const resMod = mod('Residential');
    if (resMod !== 'neutral') {
      let stack, sign;
      if (resMod === 'boost') {
        stack = excessPastCap(zoneCounts, 'Residential');
        sign = 1;
      } else {
        stack = missingBelowThreshold(zoneCounts, 'Residential');
        sign = -1;
      }

      if (stack > 0) {
        // Happiness: +10 per stack (boost), -10 per stack (penalty)
        const happChange = 10 * stack * sign;
        if (nation.happiness !== undefined) nation.happiness = Math.round(nation.happiness + happChange);
        if (nation.nationStats) {
          const ns = nation.nationStats;
          if (ns.happiness !== undefined) {
            ns.happiness = Math.round(ns.happiness + happChange);
            nation.happiness = ns.happiness;
          }
        }

        // Birth rate: +10% per stack (boost), -10% per stack (penalty)
        const birthChange = 0.10 * stack * sign;
        if (nation.birthRateModifier !== undefined) {
          nation.birthRateModifier = +(nation.birthRateModifier + birthChange).toFixed(4);
        }
        if (nation.nationStats && nation.nationStats.birthRateModifier !== undefined) {
          nation.nationStats.birthRateModifier = +(nation.nationStats.birthRateModifier + birthChange).toFixed(4);
        }

        // Environment: -3 per stack (boost), +3 per stack (penalty) — inverse
        const envChange = -3 * stack * sign;
        if (nation.environment !== undefined) nation.environment = Math.round(nation.environment + envChange);
        if (nation.nationStats && nation.nationStats.environment !== undefined) {
          nation.nationStats.environment = Math.round(nation.nationStats.environment + envChange);
        }
      }
    }
  }

  // ── ─── INDUSTRIAL ─────────────────────────────────────────────────────────
  {
    const indMod = mod('Industrial');
    if (indMod !== 'neutral') {
      let stack, sign;
      if (indMod === 'boost') {
        stack = excessPastCap(zoneCounts, 'Industrial');
        sign = 1;
      } else {
        stack = missingBelowThreshold(zoneCounts, 'Industrial');
        sign = -1;
      }

      if (stack > 0) {
        const pct = 0.05 * stack * sign;

        if (nation.rawProduction) {
          for (const key of Object.keys(nation.rawProduction)) {
            nation.rawProduction[key] = Math.round(nation.rawProduction[key] * (1 + pct));
          }
        }
        if (nation.resourceProduction) {
          for (const bucket of ['rawProduced', 'manufacturedProduced']) {
            const produced = nation.resourceProduction[bucket];
            if (!produced) continue;
            for (const key of Object.keys(produced)) {
              produced[key] = Math.round(produced[key] * (1 + pct));
            }
          }
        }
        const pollPct = 0.05 * stack * sign;
        if (nation.pollution !== undefined) {
          nation.pollution = Math.round(nation.pollution * (1 + pollPct));
        }
        if (nation.nationStats && nation.nationStats.pollution !== undefined) {
          nation.nationStats.pollution = Math.round(nation.nationStats.pollution * (1 + pollPct));
        }
      }
    }
  }

  // ── ─── COMMERCIAL ─────────────────────────────────────────────────────────
  {
    const comMod = mod('Commercial');
    if (comMod !== 'neutral') {
      let stack, sign;
      if (comMod === 'boost') {
        stack = excessPastCap(zoneCounts, 'Commercial');
        sign = 1;
      } else {
        stack = missingBelowThreshold(zoneCounts, 'Commercial');
        sign = -1;
      }

      if (stack > 0) {
        const revPct = 0.025 * stack * sign;
        if (nation.taxableIncome !== undefined) {
          nation.taxableIncome = Math.round(nation.taxableIncome * (1 + revPct));
        }
        if (nation.gdp !== undefined) {
          nation.gdp = Math.round(nation.gdp * (1 + revPct));
        }
        const taxChange = 1 * stack * sign;
        if (nation.taxRate !== undefined) nation.taxRate = +(nation.taxRate + taxChange).toFixed(4);
        const crimePct = 0.05 * stack * sign;
        if (nation.crime !== undefined) nation.crime = Math.round(nation.crime * (1 + crimePct));
        if (nation.nationStats && nation.nationStats.crime !== undefined) {
          nation.nationStats.crime = Math.round(nation.nationStats.crime * (1 + crimePct));
        }
      }
    }
  }

  // ── ─── MILITARY ───────────────────────────────────────────────────────────
  {
    const milMod = mod('Military');
    if (milMod !== 'neutral') {
      let stack, sign;
      if (milMod === 'boost') {
        stack = excessPastCap(zoneCounts, 'Military');
        sign = 1;
      } else {
        stack = missingBelowThreshold(zoneCounts, 'Military');
        sign = -1;
      }

      if (stack > 0) {
        const effPct = 0.05 * stack * sign;
        if (nation.unitEfficiency !== undefined) {
          nation.unitEfficiency = +(nation.unitEfficiency * (1 + effPct)).toFixed(4);
        }
        if (nation.missileDamage !== undefined) {
          nation.missileDamage = +(nation.missileDamage * (1 + effPct)).toFixed(4);
        }
        if (nation.nukeDamage !== undefined) {
          nation.nukeDamage = +(nation.nukeDamage * (1 + effPct)).toFixed(4);
        }
        // happiness moves opposite to efficiency
        const happChange = -5 * stack * sign;
        if (nation.happiness !== undefined) nation.happiness = Math.round(nation.happiness + happChange);
        if (nation.nationStats) {
          const ns = nation.nationStats;
          if (ns.militaryMorale !== undefined) {
            ns.militaryMorale = +(ns.militaryMorale * (1 + effPct)).toFixed(4);
          }
          if (ns.militaryEfficiency) {
            for (const unit of Object.keys(ns.militaryEfficiency)) {
              ns.militaryEfficiency[unit] = +(ns.militaryEfficiency[unit] * (1 + effPct)).toFixed(4);
            }
          }
          if (ns.happiness !== undefined) {
            ns.happiness = Math.round(ns.happiness + happChange);
            nation.happiness = ns.happiness;
          }
        }
      }
    }
  }

  // ── ─── CONSERVATION ───────────────────────────────────────────────────────
  {
    const conMod = mod('Conservation');
    if (conMod !== 'neutral') {
      let stack, sign;
      if (conMod === 'boost') {
        stack = excessPastCap(zoneCounts, 'Conservation');
        sign = 1;
      } else {
        stack = missingBelowThreshold(zoneCounts, 'Conservation');
        sign = -1;
      }

      if (stack > 0) {
        const envPct = 0.10 * stack * sign;
        if (nation.environment !== undefined) nation.environment = Math.round(nation.environment * (1 + envPct));
        if (nation.nationStats && nation.nationStats.environment !== undefined) {
          nation.nationStats.environment = Math.round(nation.nationStats.environment * (1 + envPct));
        }
        // pollution moves opposite to environment
        const pollPct = -0.10 * stack * sign;
        if (nation.pollution !== undefined) {
          nation.pollution = Math.round(nation.pollution * (1 + pollPct));
        }
        if (nation.nationStats && nation.nationStats.pollution !== undefined) {
          nation.nationStats.pollution = Math.round(nation.nationStats.pollution * (1 + pollPct));
        }
        // disease moves opposite to environment
        const diseasePct = -0.075 * stack * sign;
        if (nation.disease !== undefined) nation.disease = Math.round(nation.disease * (1 + diseasePct));
        if (nation.nationStats && nation.nationStats.disease !== undefined) {
          nation.nationStats.disease = Math.round(nation.nationStats.disease * (1 + diseasePct));
        }
      }
    }
  }

  return nation;
}

module.exports = { applyZoneModifiers, countZones, excessPastCap, missingBelowThreshold, modifierSign, BOOST_THRESHOLD, PENALTY_THRESHOLD };
