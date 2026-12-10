'use strict';

/**
 * server/world-zone-modifiers.js
 *
 * Applies zone-type modifiers (boost / neutral / penalty) to already-computed
 * nation stats.  Called at the very end of processTurn so it multiplies the
 * final values rather than intermediate ones.
 *
 * Design doc: .kiro/specs/dynamic-map-world-rework/design.md  §Properties 5b/5c
 * Tests:      tests/world-zone-modifiers.test.js
 */

const BOOST_MULTIPLIER   = 1.15;  // +15 %
const PENALTY_MULTIPLIER = 0.85;  // -15 %

/**
 * Apply zone modifiers to a nation stat object in place.
 *
 * @param {object} nation        - Nation stat object (mutated).
 * @param {object} zoneModifiers - Map of zone type → 'boost' | 'neutral' | 'penalty'.
 *                                 Missing keys are treated as 'neutral'.
 * @returns {object} The same nation object (for chaining).
 */
function applyZoneModifiers(nation, zoneModifiers) {
  if (!nation || !zoneModifiers) return nation;

  const mod = (type) => zoneModifiers[type] || 'neutral';

  // ── Industrial: rawProduction (all minerals) + pollution ─────────────────
  const indMod = mod('Industrial');
  if (indMod !== 'neutral') {
    const mult = indMod === 'boost' ? BOOST_MULTIPLIER : PENALTY_MULTIPLIER;
    if (nation.rawProduction) {
      for (const key of Object.keys(nation.rawProduction)) {
        nation.rawProduction[key] = Math.round(nation.rawProduction[key] * mult);
      }
    }
    if (nation.pollution !== undefined) {
      nation.pollution = Math.round(nation.pollution * mult);
    }
    // Real fields (entities/Nation.js): pollution lives on nationStats, and
    // per-turn production is recorded on resourceProduction. Stockpiles in
    // nation.resources are cumulative and must NOT be multiplied post-calc.
    if (nation.nationStats && nation.nationStats.pollution !== undefined) {
      nation.nationStats.pollution = Math.round(nation.nationStats.pollution * mult);
    }
    if (nation.resourceProduction) {
      for (const bucket of ['rawProduced', 'manufacturedProduced']) {
        const produced = nation.resourceProduction[bucket];
        if (!produced) continue;
        for (const key of Object.keys(produced)) {
          produced[key] = Math.round(produced[key] * mult);
        }
      }
    }
  }

  // ── Residential: happiness up on boost; crime/disease down on boost ───────
  const resMod = mod('Residential');
  if (resMod !== 'neutral') {
    const happMult  = resMod === 'boost' ? BOOST_MULTIPLIER : PENALTY_MULTIPLIER;
    const crimeMult = resMod === 'boost' ? PENALTY_MULTIPLIER : BOOST_MULTIPLIER; // inverse
    if (nation.happiness !== undefined) nation.happiness = Math.round(nation.happiness * happMult);
    if (nation.crime     !== undefined) nation.crime     = Math.round(nation.crime     * crimeMult);
    if (nation.disease   !== undefined) nation.disease   = Math.round(nation.disease   * crimeMult);
    if (nation.nationStats) {
      const ns = nation.nationStats;
      if (ns.happiness !== undefined) ns.happiness = Math.round(ns.happiness * happMult);
      if (ns.crime     !== undefined) ns.crime     = Math.round(ns.crime     * crimeMult);
      if (ns.disease   !== undefined) ns.disease   = Math.round(ns.disease   * crimeMult);
      if (ns.happiness !== undefined) nation.happiness = ns.happiness;
    }
  }

  // ── Commercial: taxRevenue, taxRateModifier, citizenIncome ───────────────
  const comMod = mod('Commercial');
  if (comMod !== 'neutral') {
    const mult = comMod === 'boost' ? BOOST_MULTIPLIER : PENALTY_MULTIPLIER;
    if (nation.taxRevenue      !== undefined) nation.taxRevenue      = Math.round(nation.taxRevenue      * mult);
    if (nation.taxRateModifier !== undefined) nation.taxRateModifier  = +(nation.taxRateModifier         * mult).toFixed(4);
    if (nation.citizenIncome   !== undefined) nation.citizenIncome   = Math.round(nation.citizenIncome   * mult);
    if (nation.nationStats && nation.nationStats.taxEfficiency !== undefined) {
      nation.nationStats.taxEfficiency = +(nation.nationStats.taxEfficiency * mult).toFixed(4);
    }
  }

  // ── Military: unitEfficiency ─────────────────────────────────────────────
  const milMod = mod('Military');
  if (milMod !== 'neutral') {
    const mult = milMod === 'boost' ? BOOST_MULTIPLIER : PENALTY_MULTIPLIER;
    if (nation.unitEfficiency !== undefined) {
      nation.unitEfficiency = +(nation.unitEfficiency * mult).toFixed(4);
    }
    if (nation.nationStats) {
      const ns = nation.nationStats;
      if (ns.militaryMorale !== undefined) {
        ns.militaryMorale = +(ns.militaryMorale * mult).toFixed(4);
      }
      if (ns.militaryEfficiency) {
        for (const unit of Object.keys(ns.militaryEfficiency)) {
          ns.militaryEfficiency[unit] = +(ns.militaryEfficiency[unit] * mult).toFixed(4);
        }
      }
    }
  }

  // ── Conservation: environment up on boost; happiness up on boost; pollution down on boost ──
  const conMod = mod('Conservation');
  if (conMod !== 'neutral') {
    const envMult  = conMod === 'boost' ? BOOST_MULTIPLIER : PENALTY_MULTIPLIER;
    const pollMult = conMod === 'boost' ? PENALTY_MULTIPLIER : BOOST_MULTIPLIER; // inverse
    if (nation.environment !== undefined) nation.environment = Math.round(nation.environment * envMult);
    if (nation.happiness   !== undefined) nation.happiness   = Math.round(nation.happiness   * envMult);
    if (nation.pollution   !== undefined) nation.pollution   = Math.round(nation.pollution   * pollMult);
    if (nation.nationStats) {
      const ns = nation.nationStats;
      if (ns.environment !== undefined) ns.environment = Math.round(ns.environment * envMult);
      if (ns.happiness   !== undefined) {
        ns.happiness = Math.round(ns.happiness * envMult);
        nation.happiness = ns.happiness;
      }
      if (ns.pollution   !== undefined) ns.pollution   = Math.round(ns.pollution   * pollMult);
    }
  }

  return nation;
}

module.exports = { applyZoneModifiers, BOOST_MULTIPLIER, PENALTY_MULTIPLIER };
