"use strict";

/**
 * server/hivemind-manager.js
 *
 * Server-side HiveMind alliance AI manager.
 * Manages alliances whose governmentType === 'hiveMind'.
 * Each managed alliance has its AI state stored on alliance._hiveMindState.
 *
 * Actions are executed via world.command() going through full game validation.
 */

const CANONICAL_TRAITS = ['Belligerence','Cunning','Diplomacy','Loyalty','Ambition','Greed','Pride','Paranoia','Populism','Prestige'];

function randomTrait() { return Math.floor(Math.random() * 100) + 1; }

function generateTraits() {
  const t = {};
  for (const k of CANONICAL_TRAITS) t[k] = randomTrait();
  return t;
}

function dominantTrait(traits) {
  if (!traits) return 'Diplomacy';
  let best = CANONICAL_TRAITS[0], bestVal = traits[best] || 0;
  for (const k of CANONICAL_TRAITS) if ((traits[k] || 0) > bestVal) { best = k; bestVal = traits[k]; }
  return best;
}

function getOrInitState(alliance) {
  if (!alliance._hiveMindState) {
    alliance._hiveMindState = {
      name: `HIVE-${alliance.id.slice(0, 6).toUpperCase()}`,
      traits: generateTraits(),
      lastTreatyTick: 0,
      lastWarTick: 0,
      lastMemberTick: 0,
      lastSkillTick: 0,
      createdAt: Date.now(),
    };
  }
  return alliance._hiveMindState;
}

class HivemindManager {
  constructor() {
    // Set of alliance IDs managed by this system
    this.managedIds = new Set();
  }

  // ── Boot ───────────────────────────────────────────────────────────────────
  seed(world) {
    this.managedIds.clear();
    for (const [aid, alliance] of Object.entries(world.state.alliances || {})) {
      if (alliance.government === 'hiveMind' || alliance.governmentType === 'hiveMind') {
        getOrInitState(alliance);
        this.managedIds.add(aid);
      }
    }
    if (this.managedIds.size > 0) {
      console.log(`[HiveMind] Managing ${this.managedIds.size} HiveMind alliance(s)`);
    }
  }

  // ── New alliance hook ──────────────────────────────────────────────────────
  onAllianceCreated(world, allianceId) {
    const alliance = world.state.alliances?.[allianceId];
    if (!alliance) return;
    if (alliance.government !== 'hiveMind' && alliance.governmentType !== 'hiveMind') return;
    getOrInitState(alliance);
    this.managedIds.add(allianceId);
    console.log(`[HiveMind] Registered new HiveMind alliance: ${alliance.name || allianceId}`);
  }

  // ── Daily tick ─────────────────────────────────────────────────────────────
  tick(world) {
    for (const aid of this.managedIds) {
      const alliance = world.state.alliances?.[aid];
      if (!alliance) { this.managedIds.delete(aid); continue; }
      try {
        this._tickAlliance(world, aid, alliance);
      } catch (err) {
        console.error(`[HiveMind] Tick error for alliance ${aid}:`, err.message);
      }
    }
  }

  // ── Per-alliance tick ──────────────────────────────────────────────────────
  _tickAlliance(world, aid, alliance) {
    const state = getOrInitState(alliance);
    const traits = state.traits;
    const dom = dominantTrait(traits);
    const memberIds = Object.keys(alliance.members || {});
    if (memberIds.length === 0) return;

    // Pick the actor: member with earliest-alphabetical ID (consistent, deterministic)
    const actorId = memberIds.sort()[0];
    const day = world.state.day;

    // ── Review pending applications ───────────────────────────────────────
    for (const applicantId of (alliance.applications || []).slice()) {
      if (Object.keys(alliance.members || {}).length >= (alliance.memberLimit || 6)) break;
      // Accept if diplomacy-dominant or cooperation-oriented, else 50/50
      const accept = (traits.Diplomacy || 50) > 50 ? Math.random() < 0.70 : Math.random() < 0.50;
      const reqId = `hm_review_${aid}_${applicantId}_${day}`;
      try {
        world.command(actorId, 'allianceReview', { target: applicantId, accept }, reqId);
      } catch (e) { /* validation may reject */ }
    }

    // ── Alliance skill upgrades (every 3 days, when points available) ─────
    if (day % 3 === 0 && (alliance.skillPoints || 0) > 0 && (day - (state.lastSkillTick || 0)) >= 3) {
      state.lastSkillTick = day;
      const skillByTrait = {
        Belligerence: 'warEfficiency', Cunning: 'intelligence',
        Diplomacy: 'diplomacy', Loyalty: 'unity',
        Ambition: 'expansion', Greed: 'economy',
        Pride: 'customization', Paranoia: 'defense',
        Populism: 'roster', Prestige: 'customization',
      };
      const skill = skillByTrait[dom] || 'economy';
      const reqId = `hm_skill_${aid}_${day}`;
      try {
        world.command(actorId, 'allianceUpgradeSkill', { skill }, reqId);
      } catch (e) { /* may not be affordable */ }
    }

    // ── Kick inactive members (every 7 days) ──────────────────────────────
    if (day % 7 === 0 && (day - (state.lastMemberTick || 0)) >= 7) {
      state.lastMemberTick = day;
      const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
      for (const memberId of memberIds) {
        if (memberId === actorId) continue; // don't kick the actor
        const memberNation = world.rules.get(memberId)?.nation;
        if (memberNation && memberNation.lastActive && (world.clock() - memberNation.lastActive) > fourteenDaysMs) {
          const reqId = `hm_kick_${aid}_${memberId}_${day}`;
          try {
            world.command(actorId, 'allianceKick', { target: memberId }, reqId);
            break; // one kick per cycle
          } catch (e) { /* may lack permission */ }
        }
      }
    }

    // ── Treaty proposals toward other alliances (every 14 days) ──────────
    if (day % 14 === 0 && (day - (state.lastTreatyTick || 0)) >= 14) {
      state.lastTreatyTick = day;
      // Find a target nation not in this alliance
      const candidates = [...world.rules.keys()].filter(nid => !alliance.members[nid]);
      if (candidates.length > 0) {
        const targetId = candidates[Math.floor(Math.random() * candidates.length)];
        const treatyType = (traits.Belligerence || 50) > 60 ? 'mutualAggression' : 'non_aggression';
        const reqId = `hm_treaty_${aid}_${targetId}_${day}`;
        try {
          world.command(actorId, 'treatyPropose', { targetId, type: treatyType }, reqId);
        } catch (e) { /* may lack foreign affairs office */ }
      }
    }

    // ── War actions (when alliance members are at war) ────────────────────
    if (day % 7 === 0 && (day - (state.lastWarTick || 0)) >= 7) {
      state.lastWarTick = day;
      if ((traits.Belligerence || 50) > 65) {
        // Find a weaker target
        const myStr = memberIds.reduce((s, mid) => s + (world.rules.get(mid)?.nation?.militaryStrength || 0), 0);
        for (const [oid, r] of world.rules) {
          if (alliance.members[oid]) continue;
          const theirStr = r.nation.militaryStrength || 1;
          if (myStr > theirStr * 1.5) {
            const reqId = `hm_war_${aid}_${oid}_${day}`;
            try {
              world.command(actorId, 'declareWar', { targetId: oid, warType: 'nation', casusBelliId: 'general_dispute' }, reqId);
              break;
            } catch (e) { /* validation may block */ }
          }
        }
      }
    }

    // Persist state
    alliance._hiveMindState = state;
  }
}

module.exports = { HivemindManager };
