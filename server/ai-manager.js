"use strict";
/**
 * server/ai-manager.js
 *
 * Server-side AI nation manager.
 *
 * AI nations are REAL nations registered in world.state just like human players.
 * They act by calling world.command() (the same path as HTTP player requests),
 * so all server validation, cost enforcement, turn sequencing, and persistence
 * apply identically.
 *
 * Tick cadence: once per game-day (called from World.advance() after processTurn
 * runs for all nations). Each AI nation independently decides what to do based
 * on its personality traits and current nation state.
 */

// ── Nation templates ─────────────────────────────────────────────────────────
// Each template seeds one AI nation on first boot.
// government / religion / factionKey must be valid keys from GovernmentSystem,
// ReligionSystem, and GAME_COLORS respectively (verified against rules.js catalog).
const AI_TEMPLATES = [
  {
    username:    'AI_Aetherian',
    name:        'Aetherian Empire',
    leader:      'Emperor Valdris',
    government:  'absoluteMonarchy',
    religion:    'monotheism',
    factionKey:  'red',
    primaryResource: 'steel',
    personality: { aggressiveness:0.80, diplomacy:0.25, expansion:0.90, military:0.80, cooperation:0.20, economy:0.40 },
  },
  {
    username:    'AI_Neredia',
    name:        'Republic of Neredia',
    leader:      'President Marina',
    government:  'liberalDemocracy',
    religion:    'polytheism',
    factionKey:  'blue',
    primaryResource: 'bronze',
    personality: { aggressiveness:0.15, diplomacy:0.85, expansion:0.40, military:0.25, cooperation:0.85, economy:0.75 },
  },
  {
    username:    'AI_Innovus',
    name:        'Technate of Innovus',
    leader:      'Chief Engineer Zara',
    government:  'technocracy',
    religion:    'atheism',
    factionKey:  'green',
    primaryResource: 'aluminum',
    personality: { aggressiveness:0.30, diplomacy:0.55, expansion:0.55, military:0.50, cooperation:0.60, economy:0.90 },
  },
  {
    username:    'AI_Meridian',
    name:        'Meridian Confederacy',
    leader:      'Chancellor Kova',
    government:  'federalRepublic',
    religion:    'buddhism',
    factionKey:  'orange',
    primaryResource: 'copper',
    personality: { aggressiveness:0.45, diplomacy:0.60, expansion:0.65, military:0.55, cooperation:0.55, economy:0.65 },
  },
  {
    username:    'AI_Velthar',
    name:        'Velthar Dominion',
    leader:      'Warlord Drage',
    government:  'militaryJunta',
    religion:    'norsePaganism',
    factionKey:  'black',
    primaryResource: 'lead',
    personality: { aggressiveness:0.90, diplomacy:0.15, expansion:0.75, military:0.95, cooperation:0.10, economy:0.30 },
  },
  {
    username:    'AI_Solara',
    name:        'Solaran Theocracy',
    leader:      'High Priest Aleth',
    government:  'theocraticRepublic',
    religion:    'monotheism',
    factionKey:  'yellow',
    primaryResource: 'gasoline',
    personality: { aggressiveness:0.35, diplomacy:0.50, expansion:0.45, military:0.45, cooperation:0.70, economy:0.55 },
  },
  {
    username:    'AI_Praxis',
    name:        'Praxis Collective',
    leader:      'Director Heln',
    government:  'communistState',
    religion:    'atheism',
    factionKey:  'purple',
    primaryResource: 'uranium',
    personality: { aggressiveness:0.55, diplomacy:0.40, expansion:0.60, military:0.65, cooperation:0.45, economy:0.60 },
  },
  {
    username:    'AI_Caldera',
    name:        'Caldera Republic',
    leader:      'Prime Minister Essa',
    government:  'directDemocracy',
    religion:    'polytheism',
    factionKey:  'aqua',
    primaryResource: 'steel',
    personality: { aggressiveness:0.20, diplomacy:0.80, expansion:0.50, military:0.30, cooperation:0.80, economy:0.70 },
  },
  {
    username:    'AI_Ironmark',
    name:        'Ironmark Oligarchy',
    leader:      'Council Head Brex',
    government:  'oligarchy',
    religion:    'taoism',
    factionKey:  'pink',
    primaryResource: 'bronze',
    personality: { aggressiveness:0.50, diplomacy:0.45, expansion:0.70, military:0.60, cooperation:0.40, economy:0.80 },
  },
  {
    username:    'AI_Lumenar',
    name:        'Lumenar State',
    leader:      'Empress Vael',
    government:  'constitutionalMonarchy',
    religion:    'christianity',
    factionKey:  'lime',
    primaryResource: 'aluminum',
    personality: { aggressiveness:0.65, diplomacy:0.35, expansion:0.80, military:0.70, cooperation:0.30, economy:0.50 },
  },
  {
    username:    'AI_Nexoria',
    name:        'Nexorian Federation',
    leader:      'Speaker Tova',
    government:  'liberalDemocracy',
    religion:    'buddhism',
    factionKey:  'red',
    primaryResource: 'copper',
    personality: { aggressiveness:0.25, diplomacy:0.70, expansion:0.55, military:0.35, cooperation:0.75, economy:0.80 },
  },
];

// ── Tier-1 research that any nation can start immediately (no prerequisites) ─
const STARTER_RESEARCH = [
  'basic_barter', 'simple_accounting', 'basic_currency',   // economy
  'basic_first_aid', 'herbal_medicine', 'sanitation',       // healthcare
  'basic_tactics', 'fortifications', 'weapon_crafting',     // war
];

// ── Improvements that give a good early ROI ──────────────────────────────────
const EARLY_IMPROVEMENTS = ['mine', 'farm', 'oilRefinery', 'powerPlant', 'policeStation', 'hospital', 'school'];

// ── Projects worth building once improvements are up ─────────────────────────
const EARLY_PROJECTS    = ['university', 'coalPowerPlant', 'gasNaturalPowerPlant'];

class AIManager {
  constructor() {
    // Set of nation IDs managed by this system (populated at boot from world.state)
    this.aiIds = new Set();
    // Per-nation last-action day map, to throttle spammy decisions
    this._lastActionDay = new Map();
    // Per-nation decision cooldowns
    this._cooldowns = new Map();
  }

  // ── Boot: register missing AI nations, re-discover existing ones ───────────
  /**
   * Called once from World.restore() after world state is loaded.
   * Creates any AI nations that don't yet exist in world.state (first boot).
   * On subsequent boots it just re-discovers the existing AI nation IDs.
   */
  seed(world) {
    // Re-discover previously created AI nations (marked with account.isAI = true)
    for (const [id, account] of Object.entries(world.state.accounts || {})) {
      if (account.isAI) this.aiIds.add(id);
    }

    if (this.aiIds.size > 0) {
      console.log(`[AI] Re-discovered ${this.aiIds.size} AI nations`);
      return;
    }

    // First boot — register them all
    for (const tmpl of AI_TEMPLATES) {
      try {
        // Skip if username or nation name already taken (server restart after partial boot)
        const userTaken = Object.values(world.state.accounts || {})
          .some(a => a.username?.toLowerCase() === tmpl.username.toLowerCase());
        const nameTaken = [...world.rules.values()]
          .some(r => r.nation.name?.toLowerCase() === tmpl.name.toLowerCase());
        if (userTaken || nameTaken) continue;

        const id = world.register(
          tmpl.username,
          null,          // no password — AI never logs in via HTTP
          {
            name:            tmpl.name,
            leader:          tmpl.leader,
            government:      tmpl.government,
            religion:        tmpl.religion,
            factionKey:      tmpl.factionKey,
            primaryResource: tmpl.primaryResource,
            currency:        'usd',
          },
        );

        // Mark the account as AI-owned so we can find it on restart
        if (world.state.accounts[id]) {
          world.state.accounts[id].isAI = true;
          world.state.accounts[id].aiPersonality = { ...tmpl.personality };
          world.state.accounts[id].aiTemplate   = tmpl.username;
        }

        this.aiIds.add(id);
        console.log(`[AI] Registered ${tmpl.name} (${id})`);
      } catch (err) {
        console.error(`[AI] Failed to register ${tmpl.name}:`, err.message);
      }
    }

    console.log(`[AI] Seeded ${this.aiIds.size} AI nations`);
  }

  // ── Daily tick ─────────────────────────────────────────────────────────────
  /**
   * Called from World.advance() once per game-day for every AI nation.
   * Each AI nation gets one decision per day, chosen by weighted personality.
   */
  tick(world) {
    for (const id of this.aiIds) {
      const r = world.rules.get(id);
      if (!r) continue;
      try {
        this._decide(world, id, r);
      } catch (err) {
        // Never let one AI error kill the world tick
        console.error(`[AI] Decision error for ${r.nation.name}:`, err.message);
      }
    }

    // Slowly mutate personalities so AI nations learn over time
    this._evolvePersonalities(world);
  }

  // ── Core decision engine ───────────────────────────────────────────────────
  _decide(world, id, r) {
    const n  = r.nation;
    const p  = this._personality(world, id);
    const day = world.state.day;

    // Build a scored list of candidate actions and pick the best
    const candidates = [];

    const push = (action, data, score) => candidates.push({ action, data, score });

    // ── Economic ─────────────────────────────────────────────────────────────
    // Buy land — foundation of everything
    const devQuote = this._safeQuote(world, id, 'develop', { amount: 100 });
    if (devQuote && n.money >= (devQuote.cost?.money || Infinity)) {
      push('develop', { amount: 100 }, 0.5 * p.expansion * this._needsLand(n));
    }

    // Build improvements early — drives population and income
    for (const key of EARLY_IMPROVEMENTS) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key });
      if (q?.canBuild) {
        push('build', { category: 'improvements', key }, 0.6 * p.economy * this._wantBuilding(n, key));
      }
    }

    // Build early projects once improvements are established
    const improvCount = Object.values(n.improvements || {}).reduce((s, v) => s + v, 0);
    if (improvCount >= 3) {
      for (const key of EARLY_PROJECTS) {
        const q = this._safeQuote(world, id, 'build', { category: 'projects', key });
        if (q?.canBuild) {
          push('build', { category: 'projects', key }, 0.5 * p.economy);
        }
      }
    }

    // ── Military ─────────────────────────────────────────────────────────────
    // Recruit soldiers — always useful, cheap
    const soldiersWanted = Math.floor(n.population * 0.03 * p.military);
    if ((n.militaryUnits?.soldiers || 0) < soldiersWanted) {
      const buyQ = this._safeQuote(world, id, 'buyUnit', { type: 'soldiers', amount: 50 });
      if (buyQ && n.money >= (buyQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'soldiers', amount: 50 }, 0.5 * p.military);
      }
    }

    // Recruit tanks once economy is stable
    if (n.money > 2_000_000 && n.tech > 100) {
      const tankQ = this._safeQuote(world, id, 'buyUnit', { type: 'tanks', amount: 5 });
      if (tankQ && n.money >= (tankQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'tanks', amount: 5 }, 0.4 * p.military);
      }
    }

    // ── Research ─────────────────────────────────────────────────────────────
    // Start a research if no active research running
    const hasActiveResearch = (n.activeResearch || []).length > 0;
    if (!hasActiveResearch) {
      const researchKey = this._pickResearch(world, id, r);
      if (researchKey) {
        push('startResearch', { researchId: researchKey, nationId: id }, 0.6 * p.economy);
      }
    }

    // ── Diplomacy ────────────────────────────────────────────────────────────
    // Propose a non-aggression pact with a random non-hostile nation
    if (p.diplomacy > 0.4 && day % 7 === 0) {  // once per week
      const target = this._pickDiplomacyTarget(world, id);
      if (target) {
        push('treatyPropose', { targetId: target, type: 'non_aggression' },
          0.5 * p.diplomacy * p.cooperation);
      }
    }

    // Send aid to struggling allies
    if (p.cooperation > 0.5 && n.money > 1_000_000) {
      const aidTarget = this._pickAidTarget(world, id);
      if (aidTarget) {
        const aidAmt = Math.floor(Math.min(n.money * 0.05, 500_000));
        push('aid', { targetId: aidTarget, amount: aidAmt, type: 'money' },
          0.4 * p.cooperation);
      }
    }

    // ── War ───────────────────────────────────────────────────────────────────
    // Declare war on a weaker aggressive target — only if personality supports it
    // and not already at war
    const atWar = Object.values(world.state.wars || {})
      .some(w => w.status !== 'ended' && (w.attacker === id || w.defender === id));
    if (!atWar && p.aggressiveness > 0.6 && n.militaryStrength > 500 && day % 14 === 0) {
      const warTarget = this._pickWarTarget(world, id, n);
      if (warTarget) {
        push('declareWar', { targetId: warTarget, warType: 'nation', casusBelliId: 'general_dispute' },
          0.6 * p.aggressiveness * p.military);
      }
    }

    // Mid-war: attack the enemy each turn
    if (atWar) {
      const warEntry = Object.values(world.state.wars || {})
        .find(w => w.status === 'active' && (w.attacker === id || w.defender === id));
      if (warEntry) {
        const enemyId = warEntry.attacker === id ? warEntry.originalDefender : warEntry.originalAttacker;
        push('attack', { warId: warEntry.id, targetId: enemyId },
          0.9 * p.military);
      }

      // Seek peace if losing badly
      const myMil = n.militaryStrength || 1;
      const enemyEntry = warEntry && world.rules.get(
        warEntry.attacker === id ? warEntry.originalDefender : warEntry.originalAttacker
      );
      const enemyMil = enemyEntry?.nation?.militaryStrength || 1;
      if (myMil < enemyMil * 0.4 && p.aggressiveness < 0.7) {
        const peaceWarEntry = Object.values(world.state.wars || {})
          .find(w => w.status === 'active' && (w.attacker === id || w.defender === id));
        if (peaceWarEntry) {
          push('peace', { warId: peaceWarEntry.id }, 0.8 * (1 - p.aggressiveness));
        }
      }
    }

    // ── Respond to incoming treaty proposals ─────────────────────────────────
    const pendingTreaties = Object.values(world.state.treaties || {})
      .filter(t => t.to === id && t.status === 'pending');
    for (const t of pendingTreaties) {
      // Accept if cooperative, reject if aggressive
      const accept = Math.random() < p.cooperation;
      push('treatyRespond', { treatyId: t.id, accept }, accept ? 0.7 : 0.3);
    }

    // ── Respond to incoming aid proposals ────────────────────────────────────
    const pendingAid = Object.values(world.state.aid || {})
      .filter(a => a.to === id && a.status === 'pending');
    for (const a of pendingAid) {
      push('aidRespond', { aidId: a.id, accept: true }, 0.9); // always accept aid
    }

    // ── Alliance logic (once per week to avoid spam) ──────────────────────────
    if (day % 7 === 0) {
      const inAlliance = !!(world.rules.get(id)?.nation?.allianceId);

      if (!inAlliance) {
        // Apply to an existing open alliance whose government fits this nation
        const target = this._pickAllianceToJoin(world, id, p);
        if (target) {
          push('allianceApply', { allianceId: target }, 0.55 * p.cooperation);
        }

        // Or found a brand-new alliance if cooperative + diplomatic enough
        // and no suitable existing one was found — only after day 30 so the
        // world has time to populate first
        if (!target && day >= 30 && p.cooperation > 0.65 && p.diplomacy > 0.55) {
          const govType = this._pickAllianceGov(p);
          push('allianceCreate', {
            name:        this._generateAllianceName(world, id),
            acronym:     this._generateAllianceAcronym(world, id),
            government:  govType,   // server reads d.government
            color:       world.state.accounts?.[id]
              ? (world.rules.get(id)?.nation?.factionColor || '#888888')
              : '#888888',
            description: '',
          }, 0.45 * p.cooperation * p.diplomacy);
        }
      } else {
        // Already in an alliance — respond to pending applications if leader
        const alliance = this._getLeadAlliance(world, id);
        if (alliance) {
          const apps = alliance.applications || [];
          for (const applicantId of apps) {
            const accept = this._shouldAcceptAllianceMember(world, id, applicantId, alliance, p);
            push('allianceReview', { target: applicantId, accept }, 0.7);
          }
        }
      }
    }

    // ── Resolve pending situations ────────────────────────────────────────────
    const activeSituations = n.events?.active || {};
    for (const [type, list] of Object.entries(activeSituations)) {
      for (const sit of (list || [])) {
        if (sit.status !== 'pending') continue;
        // Pick the first available choice — AI doesn't optimize, just acts
        const choiceId = sit.choices?.[0]?.id;
        if (choiceId) {
          push('resolveSituation', { situationId: sit.id, choiceId, type },
            0.95); // always resolve pending situations
        }
      }
    }

    // ── Vote in world forum motions ───────────────────────────────────────────
    const openMotions = Object.values(world.state.motions || {})
      .filter(m => m.status === 'open');
    for (const motion of openMotions) {
      const alreadyVoted = (motion.votes || {})[id] !== undefined;
      if (!alreadyVoted) {
        // Vote support/oppose based on personality alignment with motion type
        const support = this._evaluateMotion(motion, p);
        push('vote', { motionId: motion.id, support }, 0.6);
      }
    }

    if (candidates.length === 0) return;

    // Sort by score descending with small noise, pick the top action
    candidates.sort((a, b) => (b.score + Math.random() * 0.05) - (a.score + Math.random() * 0.05));

    // Try actions from top until one succeeds (some may fail validation)
    for (const { action, data } of candidates.slice(0, 3)) {
      try {
        world.command(id, action, data, `ai_${id}_${day}_${action}`);
        break; // one action per day
      } catch (err) {
        // Silently skip — validation failure is expected for some candidates
      }
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  _personality(world, id) {
    const account = world.state.accounts?.[id];
    return account?.aiPersonality || {
      aggressiveness: 0.4, diplomacy: 0.5, expansion: 0.5,
      military: 0.4, cooperation: 0.5, economy: 0.6,
    };
  }

  _safeQuote(world, id, action, data) {
    try { return world.actionQuote(id, action, data); } catch { return null; }
  }

  _needsLand(n) {
    // Higher score when land is below comfortable threshold
    return n.land < 2000 ? 1.4 : n.land < 5000 ? 1.0 : 0.6;
  }

  _wantBuilding(n, key) {
    // Encourage first few of each type, diminish for more
    const owned = n.improvements?.[key] || n.projects?.[key] || 0;
    return owned === 0 ? 1.5 : owned < 3 ? 1.0 : 0.4;
  }

  _pickResearch(world, id, r) {
    const completed = new Set(r.nation.completedResearch || []);
    const allResearch = world.base.research || {};
    // Find unlocked, uncompleted tier-1 or tier-2 research
    for (const key of STARTER_RESEARCH) {
      if (!completed.has(key) && allResearch[key]) return key;
    }
    // Fall back to any uncompleted researchable item
    for (const [key, def] of Object.entries(allResearch)) {
      if (completed.has(key)) continue;
      const prereqs = def.requirements?.prerequisites || [];
      if (prereqs.every(p => completed.has(p))) return key;
    }
    return null;
  }

  _pickDiplomacyTarget(world, id) {
    const enemies = new Set(
      Object.values(world.state.wars || {})
        .filter(w => w.status !== 'ended' && (w.attacker === id || w.defender === id))
        .flatMap(w => [w.originalAttacker, w.originalDefender])
        .filter(eid => eid !== id)
    );
    const existingTreaties = new Set(
      Object.values(world.state.treaties || {})
        .filter(t => (t.from === id || t.to === id) && t.status === 'active')
        .flatMap(t => [t.from, t.to])
        .filter(tid => tid !== id)
    );
    const candidates = [...world.rules.keys()]
      .filter(oid => oid !== id && !enemies.has(oid) && !existingTreaties.has(oid));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  _pickAidTarget(world, id) {
    // Find other AI nations with low money
    for (const oid of this.aiIds) {
      if (oid === id) continue;
      const r = world.rules.get(oid);
      if (!r) continue;
      if (r.nation.money < 500_000) return oid;
    }
    return null;
  }

  _pickWarTarget(world, id, n) {
    // Look for a weaker nation not in an active treaty and not already at war with us
    const enemies = new Set(
      Object.values(world.state.wars || {})
        .filter(w => w.status !== 'ended' && (w.attacker === id || w.defender === id))
        .flatMap(w => [w.originalAttacker, w.originalDefender])
    );
    const allies = new Set(
      Object.values(world.state.treaties || {})
        .filter(t => (t.from === id || t.to === id) && t.status === 'active')
        .flatMap(t => [t.from, t.to])
    );
    const myStr = n.militaryStrength || 1;

    for (const [oid, r] of world.rules) {
      if (oid === id) continue;
      if (enemies.has(oid) || allies.has(oid)) continue;
      const theirStr = r.nation.militaryStrength || 1;
      if (myStr > theirStr * 1.5) return oid; // only attack when clearly stronger
    }
    return null;
  }

  _evaluateMotion(motion, p) {
    // Simple heuristic: military motions voted on by aggressive AIs; economic by economic ones
    const type = (motion.type || '').toLowerCase();
    if (type.includes('war') || type.includes('sanction') || type.includes('military'))
      return Math.random() < p.aggressiveness;
    if (type.includes('trade') || type.includes('economic') || type.includes('tech'))
      return Math.random() < p.economy;
    // Default: lean cooperative
    return Math.random() < p.cooperation;
  }

  // ── Alliance helpers ───────────────────────────────────────────────────────

  /**
   * Find an open alliance whose government type is compatible with this
   * nation's personality. Returns the alliance id or null.
   */
  _pickAllianceToJoin(world, id, p) {
    const alliances = Object.values(world.state.alliances || {});
    const open = alliances.filter(a =>
      a.open &&
      Object.keys(a.members || {}).length < (a.memberLimit || 6) &&
      !a.members?.[id]
    );
    if (open.length === 0) return null;

    // Score each open alliance by personality fit
    const scored = open.map(a => {
      let score = 0;
      const gov = a.government || a.governmentType || '';
      if (gov === 'democratic')   score += p.diplomacy * 0.6 + p.cooperation * 0.4;
      if (gov === 'militaryJunta')score += p.military  * 0.6 + p.aggressiveness * 0.4;
      if (gov === 'oligarchy')    score += p.economy   * 0.5 + p.expansion * 0.3;
      if (gov === 'fellowship')   score += p.cooperation * 0.7 + p.diplomacy * 0.3;
      if (gov === 'hiveMind')     score += p.cooperation * 0.4 + p.diplomacy * 0.3;
      if (gov === 'trio')         score += p.diplomacy * 0.4 + p.cooperation * 0.4;
      if (gov === 'autocratic')   score += p.aggressiveness * 0.4 + p.military * 0.3;
      if (gov === 'republic')     score += p.diplomacy * 0.5 + p.economy * 0.3;
      if (gov === 'theocracy')    score += p.diplomacy * 0.3 + p.cooperation * 0.3;
      if (gov === 'honorTribe')   score += p.aggressiveness * 0.4 + p.military * 0.4;
      // Add noise so not all AIs pile into the same alliance
      score += Math.random() * 0.2;
      return { id: a.id, score };
    });

    scored.sort((a, b) => b.score - a.score);
    // Only join if the best score clears a threshold
    return scored[0].score > 0.3 ? scored[0].id : null;
  }

  /**
   * Pick an alliance government type that matches this nation's personality.
   */
  _pickAllianceGov(p) {
    const options = [
      { gov: 'democratic',   score: p.diplomacy * 0.6 + p.cooperation * 0.4 },
      { gov: 'fellowship',   score: p.cooperation * 0.7 + p.diplomacy * 0.3 },
      { gov: 'republic',     score: p.diplomacy * 0.5 + p.economy * 0.3 },
      { gov: 'trio',         score: p.diplomacy * 0.4 + p.cooperation * 0.4 },
      { gov: 'autocratic',   score: p.aggressiveness * 0.5 + p.military * 0.3 },
      { gov: 'militaryJunta',score: p.military  * 0.6 + p.aggressiveness * 0.4 },
      { gov: 'oligarchy',    score: p.economy   * 0.6 + p.expansion * 0.3 },
      { gov: 'honorTribe',   score: p.aggressiveness * 0.5 + p.military * 0.4 },
      { gov: 'theocracy',    score: p.diplomacy * 0.3 + p.cooperation * 0.3 },
      { gov: 'hiveMind',     score: p.cooperation * 0.4 + p.diplomacy * 0.3 },
    ];
    options.sort((a, b) => (b.score + Math.random() * 0.1) - (a.score + Math.random() * 0.1));
    return options[0].gov;
  }

  /**
   * Whether to accept an alliance applicant based on the reviewing nation's personality.
   */
  _shouldAcceptAllianceMember(world, reviewerId, applicantId, alliance, p) {
    const memberCount = Object.keys(alliance.members || {}).length;
    const limit = alliance.memberLimit || 6;
    if (memberCount >= limit) return false;

    const r = world.rules.get(applicantId);
    if (!r) return false;
    const n = r.nation;

    // Basic quality gate
    if ((n.land || 0) < 100) return false;

    // Personality fit: check that applicant is in a compatible faction color if the
    // reviewer is picky (high aggressiveness → more selective)
    if (p.aggressiveness > 0.7 && (n.militaryStrength || 0) < 100) return false;
    if (p.economy > 0.7 && (n.money || 0) < 200_000) return false;

    // Otherwise accept with probability = cooperation
    return Math.random() < p.cooperation;
  }

  /**
   * If this nation is the leader/founder of an alliance in world.state, return it.
   */
  _getLeadAlliance(world, id) {
    const nationAllianceId = world.rules.get(id)?.nation?.allianceId;
    if (!nationAllianceId) return null;
    const alliance = world.state.alliances?.[nationAllianceId];
    if (!alliance) return null;
    // Check if this nation is the founder
    if (alliance.founder === id) return alliance;
    // Or if it holds a leader role in the government
    const role = alliance.members?.[id];
    if (role === 'leader' || role === 'founder') return alliance;
    return null;
  }

  /**
   * Generate a unique alliance name that isn't already taken.
   */
  _generateAllianceName(world, id) {
    const r = world.rules.get(id);
    const nation = r?.nation;
    const adjectives = ['United', 'Grand', 'Free', 'Iron', 'Golden', 'Northern', 'Eastern', 'Southern', 'Western', 'Rising', 'Ancient', 'New', 'High'];
    const nouns      = ['League', 'Pact', 'Coalition', 'Union', 'Accord', 'Assembly', 'Council', 'Front', 'Order', 'Compact', 'Bloc', 'Treaty', 'Alliance'];
    const existing   = new Set(Object.values(world.state.alliances || {}).map(a => a.name));
    // Try to work the founding nation's name in
    const nationWord = nation?.name?.split(' ')[0] || '';
    for (let i = 0; i < 20; i++) {
      const adj  = adjectives[Math.floor(Math.random() * adjectives.length)];
      const noun = nouns[Math.floor(Math.random() * nouns.length)];
      const name = nationWord && i < 10 ? `${adj} ${nationWord} ${noun}` : `${adj} ${noun}`;
      if (!existing.has(name)) return name;
    }
    return `Alliance ${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  /**
   * Generate a short unique acronym for a new alliance.
   */
  _generateAllianceAcronym(world, id) {
    const existing = new Set(Object.values(world.state.alliances || {}).map(a => a.acronym));
    const name = this._generateAllianceName(world, id);
    // Take first letter of each word, up to 4 chars
    const base = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 4);
    if (!existing.has(base)) return base;
    // If taken, append a random digit
    for (let i = 0; i < 10; i++) {
      const candidate = base.slice(0, 3) + Math.floor(Math.random() * 10);
      if (!existing.has(candidate)) return candidate;
    }
    return base.slice(0, 3) + Date.now().toString(36).slice(-1).toUpperCase();
  }

  _evolvePersonalities(world) {
    for (const id of this.aiIds) {
      const account = world.state.accounts?.[id];
      if (!account?.aiPersonality) continue;
      const p  = account.aiPersonality;
      const r  = world.rules.get(id);
      if (!r) continue;
      const n = r.nation;

      // Drift ±0.5% randomly each day (slow organic change)
      for (const trait of Object.keys(p)) {
        p[trait] = Math.max(0.05, Math.min(0.95, p[trait] + (Math.random() - 0.5) * 0.005));
      }

      // Event-driven shifts
      const atWar = Object.values(world.state.wars || {})
        .some(w => w.status !== 'ended' && (w.attacker === id || w.defender === id));
      if (atWar) {
        p.aggressiveness = Math.min(0.95, p.aggressiveness + 0.002);
        p.diplomacy      = Math.max(0.05, p.diplomacy      - 0.002);
      }
      const happiness = n.happiness || 50;
      if (happiness > 75) {
        p.cooperation = Math.min(0.95, p.cooperation + 0.001);
      } else if (happiness < 30) {
        p.aggressiveness = Math.min(0.95, p.aggressiveness + 0.001);
      }
    }
  }
}

module.exports = { AIManager };
