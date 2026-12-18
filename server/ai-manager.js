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

// ── Trait system ─────────────────────────────────────────────────────────────
const TRAIT_KEYS = new Set([
  'Belligerence', 'Cunning', 'Diplomacy', 'Loyalty', 'Ambition',
  'Greed', 'Pride', 'Paranoia', 'Populism', 'Prestige',
]);

// ── Map systems (Task 9.2: same-rules AI map behaviour) ──────────────────────
const { MapSystem } = require('./world/world-map.js');
const { LootSystem } = require('./world/world-map-loot.js');
const _mapSys = new MapSystem();
const _lootSys = new LootSystem();

const AI_ZONE_TYPES = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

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
    currency:    'imperium',
    personality: { aggressiveness:0.80, diplomacy:0.25, expansion:0.90, military:0.80, cooperation:0.20, economy:0.40 },
    aiTraits: { Belligerence:78, Cunning:55, Diplomacy:22, Loyalty:65, Ambition:72, Greed:45, Pride:85, Paranoia:40, Populism:30, Prestige:70 },
  },
  {
    username:    'AI_Neredia',
    name:        'Republic of Neredia',
    leader:      'President Marina',
    government:  'liberalDemocracy',
    religion:    'polytheism',
    factionKey:  'blue',
    primaryResource: 'bronze',
    currency:    'epoch',
    personality: { aggressiveness:0.15, diplomacy:0.85, expansion:0.40, military:0.25, cooperation:0.85, economy:0.75 },
    aiTraits: { Belligerence:18, Cunning:35, Diplomacy:85, Loyalty:72, Ambition:55, Greed:60, Pride:40, Paranoia:25, Populism:80, Prestige:55 },
  },
  {
    username:    'AI_Innovus',
    name:        'Technate of Innovus',
    leader:      'Chief Engineer Zara',
    government:  'technocracy',
    religion:    'atheism',
    factionKey:  'green',
    primaryResource: 'aluminum',
    currency:    'tally',
    personality: { aggressiveness:0.30, diplomacy:0.55, expansion:0.55, military:0.50, cooperation:0.60, economy:0.90 },
    aiTraits: { Belligerence:30, Cunning:80, Diplomacy:55, Loyalty:48, Ambition:90, Greed:75, Pride:50, Paranoia:60, Populism:45, Prestige:80 },
  },
  {
    username:    'AI_Meridian',
    name:        'Meridian Confederacy',
    leader:      'Chancellor Kova',
    government:  'federalRepublic',
    religion:    'buddhism',
    factionKey:  'orange',
    primaryResource: 'copper',
    currency:    'epoch',
    personality: { aggressiveness:0.45, diplomacy:0.60, expansion:0.65, military:0.55, cooperation:0.55, economy:0.65 },
    aiTraits: { Belligerence:45, Cunning:50, Diplomacy:65, Loyalty:60, Ambition:65, Greed:65, Pride:55, Paranoia:45, Populism:60, Prestige:60 },
  },
  {
    username:    'AI_Velthar',
    name:        'Velthar Dominion',
    leader:      'Warlord Drage',
    government:  'militaryJunta',
    religion:    'norsePaganism',
    factionKey:  'black',
    primaryResource: 'lead',
    currency:    'aegis',
    personality: { aggressiveness:0.90, diplomacy:0.15, expansion:0.75, military:0.95, cooperation:0.10, economy:0.30 },
    aiTraits: { Belligerence:95, Cunning:40, Diplomacy:12, Loyalty:70, Ambition:50, Greed:35, Pride:90, Paranoia:65, Populism:20, Prestige:75 },
  },
  {
    username:    'AI_Solara',
    name:        'Solaran Theocracy',
    leader:      'High Priest Aleth',
    government:  'theocraticRepublic',
    religion:    'monotheism',
    factionKey:  'yellow',
    primaryResource: 'gasoline',
    currency:    'accord',
    personality: { aggressiveness:0.35, diplomacy:0.50, expansion:0.45, military:0.45, cooperation:0.70, economy:0.55 },
    aiTraits: { Belligerence:32, Cunning:45, Diplomacy:55, Loyalty:75, Ambition:48, Greed:55, Pride:48, Paranoia:55, Populism:85, Prestige:45 },
  },
  {
    username:    'AI_Praxis',
    name:        'Praxis Collective',
    leader:      'Director Heln',
    government:  'communistState',
    religion:    'atheism',
    factionKey:  'purple',
    primaryResource: 'uranium',
    currency:    'demesne',
    personality: { aggressiveness:0.55, diplomacy:0.40, expansion:0.60, military:0.65, cooperation:0.45, economy:0.60 },
    aiTraits: { Belligerence:60, Cunning:70, Diplomacy:38, Loyalty:55, Ambition:70, Greed:60, Pride:60, Paranoia:70, Populism:65, Prestige:50 },
  },
  {
    username:    'AI_Caldera',
    name:        'Caldera Republic',
    leader:      'Prime Minister Essa',
    government:  'directDemocracy',
    religion:    'polytheism',
    factionKey:  'aqua',
    primaryResource: 'steel',
    currency:    'epoch',
    personality: { aggressiveness:0.20, diplomacy:0.80, expansion:0.50, military:0.30, cooperation:0.80, economy:0.70 },
    aiTraits: { Belligerence:20, Cunning:30, Diplomacy:80, Loyalty:68, Ambition:52, Greed:62, Pride:35, Paranoia:20, Populism:85, Prestige:48 },
  },
  {
    username:    'AI_Ironmark',
    name:        'Ironmark Oligarchy',
    leader:      'Council Head Brex',
    government:  'oligarchy',
    religion:    'taoism',
    factionKey:  'pink',
    primaryResource: 'bronze',
    currency:    'tally',
    personality: { aggressiveness:0.50, diplomacy:0.45, expansion:0.70, military:0.60, cooperation:0.40, economy:0.80 },
    aiTraits: { Belligerence:52, Cunning:65, Diplomacy:42, Loyalty:50, Ambition:75, Greed:82, Pride:65, Paranoia:55, Populism:40, Prestige:65 },
  },
  {
    username:    'AI_Lumenar',
    name:        'Lumenar State',
    leader:      'Empress Vael',
    government:  'constitutionalMonarchy',
    religion:    'christianity',
    factionKey:  'lime',
    primaryResource: 'aluminum',
    currency:    'imperium',
    personality: { aggressiveness:0.65, diplomacy:0.35, expansion:0.80, military:0.70, cooperation:0.30, economy:0.50 },
    aiTraits: { Belligerence:68, Cunning:48, Diplomacy:35, Loyalty:62, Ambition:80, Greed:50, Pride:75, Paranoia:48, Populism:35, Prestige:72 },
  },
  {
    username:    'AI_Nexoria',
    name:        'Nexorian Federation',
    leader:      'Speaker Tova',
    government:  'liberalDemocracy',
    religion:    'buddhism',
    factionKey:  'red',
    primaryResource: 'copper',
    currency:    'epoch',
    personality: { aggressiveness:0.25, diplomacy:0.70, expansion:0.55, military:0.35, cooperation:0.75, economy:0.80 },
    aiTraits: { Belligerence:25, Cunning:40, Diplomacy:78, Loyalty:65, Ambition:58, Greed:70, Pride:42, Paranoia:30, Populism:72, Prestige:60 },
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
    // Re-entrancy guard: seed() calls world.register() -> transact(), whose
    // rollback path restores state. A nested seed must never recurse.
    if (this._seeding) return;
    this._seeding = true;
    try {
      this._seedInner(world);
    } finally {
      this._seeding = false;
    }
  }

  _seedInner(world) {
    // Re-discover previously created AI nations (marked with account.isAI = true)
    for (const [id, account] of Object.entries(world.state.accounts || {})) {
      if (account.isAI) this.aiIds.add(id);
    }

    if (this.aiIds.size > 0) {
      console.log(`[AI] Re-discovered ${this.aiIds.size} AI nations`);

      // Backfill any missing aiTraits / aiRelationships for every discovered AI account
      const DEFAULT_TRAITS = { Belligerence:50, Cunning:50, Diplomacy:50, Loyalty:50, Ambition:50, Greed:50, Pride:50, Paranoia:50, Populism:50, Prestige:50 };
      for (const id of this.aiIds) {
        const account = world.state.accounts[id];
        if (!account) continue;

        if (!account.aiTraits) {
          const tmpl = AI_TEMPLATES.find(t => t.username === account.aiTemplate);
          account.aiTraits = tmpl ? { ...tmpl.aiTraits } : { ...DEFAULT_TRAITS };
        }

        account.aiRelationships = account.aiRelationships || {};
      }

      // Backfill the 1-tile AI seed (Req 9.4) for any AI that owns nothing
      // yet; migrated nations with preserved territory are untouched.
      for (const id of this.aiIds) this._seedAiTerritory(world, id);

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
            currency:        tmpl.currency || 'epoch',
          },
        );

        // Mark the account as AI-owned so we can find it on restart
        if (world.state.accounts[id]) {
          world.state.accounts[id].isAI = true;
          world.state.accounts[id].aiPersonality    = { ...tmpl.personality };
          world.state.accounts[id].aiTraits         = { ...tmpl.aiTraits };
          world.state.accounts[id].aiRelationships  = {};
          world.state.accounts[id].aiTemplate       = tmpl.username;
        }

        this.aiIds.add(id);
        // Seed exactly 1 initial territory through the normal claim path
        // (Req 9.4) — also grants the single free relocation (Req 8.1).
        this._seedAiTerritory(world, id);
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
        // Map behaviour first (Task 9.2): land buy → adjacent claim → loot,
        // under the same rules as players, every AI turn.
        this.mapTick(world, id);
      } catch (err) {
        console.error(`[AI] Map error for ${r.nation.name}:`, err.message);
      }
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

  // ── Map behaviour (Requirements 9.1–9.8, Property 12) ──────────────────────
  /**
   * One AI map turn, under exactly the player rules:
   *   1. Buy land (100 miles = 1 block) via the develop quote path, only when
   *      unplaced blocks are 0 and the AI's own balance covers the price.
   *   2. Claim at most 1 adjacent unclaimed generated territory through
   *      MapSystem.claim (zone drawn from the front of its Zone_Queue).
   *   3. Claim all loot on its own territories through LootSystem.claim.
   *
   * @returns {{ boughtLand: boolean, claimed: string|null, lootClaimed: number }}
   */
  mapTick(world, id) {
    const result = { boughtLand: false, claimed: null, lootClaimed: 0 };
    const r = (typeof world.nation === 'function' && world.nation(id))
      || world.rules?.get?.(id);
    if (!r?.nation || !world.state?.territories) return result;
    const n = r.nation;
    const day = world.state.day || 0;

    // 1. Land purchase — own balance only, via the develop quote path.
    const unplaced = () => (n.mapBlocks || 0) - (n.territories?.length || 0);
    if (unplaced() <= 0) {
      const quote = this._safeQuote(world, id, 'develop', { kind: 'land', amount: 100 });
      const price = quote?.cost?.money;
      if (quote?.canAct && typeof price === 'number' && (n.money || 0) >= price) {
        try {
          world.command(id, 'develop', { kind: 'land', amount: 100 }, `ai_${id}_${day}_mapLand`);
          result.boughtLand = true;
        } catch (err) {
          // Validation rejected the purchase — no block, no claim below.
        }
      }
    }

    // 2. At most 1 adjacent unclaimed claim.
    if (unplaced() > 0) {
      const target = this._adjacentUnclaimedTile(world, n);
      if (target) {
        const claimResult = _mapSys.claim(world, r, target[0], target[1]);
        if (claimResult.ok) result.claimed = `${target[0]},${target[1]}`;
      }
    }

    // 3. All loot on own territories, via the identical claim code path.
    const lootSys = world._lootSys || _lootSys;
    for (const entry of Object.values(world.state.mapLoot || {})) {
      const tile = entry.territoryKey ? world.state.territories[entry.territoryKey] : null;
      if (!tile || tile.ownerId !== n.id) continue;
      const claimResult = lootSys.claim(world.state, r, entry.lootId);
      if (claimResult.ok) result.lootClaimed += 1;
    }

    return result;
  }

  /** First generated, unclaimed tile adjacent to one of the nation's tiles. */
  _adjacentUnclaimedTile(world, n) {
    const state = world.state;
    const owned = Array.isArray(n.territories) ? n.territories : [];
    if (owned.length === 0) return this._findUnclaimedGenerated(world, 0, 0);
    for (const key of owned) {
      const [x, y] = String(key).split(',').map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      for (const [nx, ny] of [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]]) {
        if (!_mapSys.isGenerated(state, nx, ny)) continue;
        if (state.territories[`${nx},${ny}`] === undefined) return [nx, ny];
      }
    }
    return null;
  }

  /** Nearest unclaimed generated tile to (cx, cy), expanding Chebyshev rings. */
  _findUnclaimedGenerated(world, cx, cy) {
    const state = world.state;
    if (!state.mapExtent) return null;
    const e = state.mapExtent;
    const maxRing = Math.max(
      Math.abs(e.minX - cx), Math.abs(e.maxX - cx),
      Math.abs(e.minY - cy), Math.abs(e.maxY - cy),
    ) + 1;
    for (let ring = 0; ring <= maxRing; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dy = -ring; dy <= ring; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const x = cx + dx, y = cy + dy;
          if (_mapSys.isGenerated(state, x, y) && state.territories[`${x},${y}`] === undefined) {
            return [x, y];
          }
        }
      }
    }
    return null;
  }

  /**
   * Fill a nation's Zone_Queue (exactly 5 slots) by personality-weighted
   * draws over the five zone types. Weights: Industrial=expansion,
   * Residential=cooperation, Commercial=economy,
   * Military=(aggressiveness+military)/2, Conservation=diplomacy.
   * All-zero personality falls back to uniform weights.
   *
   * @returns {string[]} the assigned queue
   */
  fillQueueFromPersonality(n, personality = null, rng = Math.random) {
    const p = personality || n.aiPersonality || {
      aggressiveness: 0.4, diplomacy: 0.5, expansion: 0.5,
      military: 0.4, cooperation: 0.5, economy: 0.6,
    };
    let weights = [
      Math.max(0, p.expansion || 0),
      Math.max(0, p.cooperation || 0),
      Math.max(0, p.economy || 0),
      Math.max(0, ((p.aggressiveness || 0) + (p.military || 0)) / 2),
      Math.max(0, p.diplomacy || 0),
    ];
    const total = weights.reduce((a, b) => a + b, 0);
    if (!(total > 0)) weights = [1, 1, 1, 1, 1];
    const sum = weights.reduce((a, b) => a + b, 0);

    const queue = [];
    for (let i = 0; i < 5; i++) {
      let roll = rng() * sum;
      let picked = AI_ZONE_TYPES[AI_ZONE_TYPES.length - 1];
      for (let j = 0; j < weights.length; j++) {
        if (roll < weights[j]) { picked = AI_ZONE_TYPES[j]; break; }
        roll -= weights[j];
      }
      queue.push(picked);
    }
    n.zoneQueue = queue;
    return queue;
  }

  /**
   * Seed an AI nation with exactly 1 initial territory (Requirement 9.4)
   * through the normal claim path — which grants its single free relocation
   * (Requirement 8.1). No-op when the nation already owns territory
   * (migrated nations keep their preserved footprint and 0 free relocations).
   */
  _seedAiTerritory(world, id) {
    const r = world.rules?.get?.(id);
    if (!r?.nation) return;
    const n = r.nation;
    n.territories ||= [];
    if (!Array.isArray(n.zoneQueue) || n.zoneQueue.length !== 5) {
      const account = world.state.accounts?.[id];
      this.fillQueueFromPersonality(n, account?.aiPersonality || null);
    }
    if (n.territories.length > 0) return;

    const ids = [...this.aiIds];
    const idx = Math.max(0, ids.indexOf(id));
    const anchorX = (idx % 4) * 32 - 48;
    const anchorY = Math.floor(idx / 4) * 32 - 32;
    const tile = this._findUnclaimedGenerated(world, anchorX, anchorY);
    if (!tile) return;
    _mapSys.claim(world, r, tile[0], tile[1]);
  }

  // ── Core decision engine ───────────────────────────────────────────────────
  _decide(world, id, r) {
    this._dailyTraitAdjust(world, id, r);
    const n  = r.nation;
    const p  = this._personality(world, id);
    const day = world.state.day;

    // War status computed once before any use (avoids TDZ: referenced below at
    // the mid-war block before the later declaration).
    const atWar = Object.values(world.state.wars || {})
      .some(w => w.status !== 'ended' && (w.attacker === id || w.defender === id));

    // Build a scored list of candidate actions and pick the best
    const candidates = [];

    const push = (action, data, score) => candidates.push({ action, data, score });

    // ══════════════════════════════════════════════════════════════════
    // PREREQUISITE GUARDS — build unlock buildings before using gated actions
    // ══════════════════════════════════════════════════════════════════

    // --- Guard 1: foreignAffairsOffice (required for all diplomacy) ---
    const hasFAO = (n.improvements?.foreignAffairsOffice || 0) >= 1;
    if (!hasFAO) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key: 'foreignAffairsOffice' });
      if (q?.canBuild) push('build', { category: 'improvements', key: 'foreignAffairsOffice' }, 0.9 * p.diplomacy);
    }

    // --- Guard 2: embassy (required for treatyPropose) ---
    const hasEmbassy = (n.improvements?.embassy || 0) >= 1;
    if (!hasEmbassy) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key: 'embassy' });
      if (q?.canBuild) push('build', { category: 'improvements', key: 'embassy' }, 0.8 * p.diplomacy);
    }

    // --- Guard 3: researchLab (required for meaningful research income) ---
    const hasResearchLab = (n.improvements?.researchLab || 0) >= 1;
    if (!hasResearchLab) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key: 'researchLab' });
      if (q?.canBuild) push('build', { category: 'improvements', key: 'researchLab' }, 0.75 * p.economy);
    }

    // --- Guard 4: assemblyPlant (required for manufacturing) ---
    const hasAssemblyPlant = (n.improvements?.assemblyPlant || 0) >= 1;
    if (!hasAssemblyPlant) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key: 'assemblyPlant' });
      if (q?.canBuild) push('build', { category: 'improvements', key: 'assemblyPlant' }, 0.70 * p.economy);
    }

    // --- Guard 5: port (required for ships) ---
    const hasPort = (n.improvements?.port || 0) >= 1;
    if (!hasPort) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key: 'port' });
      if (q?.canBuild) push('build', { category: 'improvements', key: 'port' }, 0.65 * p.military);
    }

    // --- Guard 6: broadcasting project (required for forum motions and elections) ---
    const hasBroadcasting = (n.projects?.broadcasting || 0) >= 1;
    if (!hasBroadcasting) {
      const q = this._safeQuote(world, id, 'build', { category: 'projects', key: 'broadcasting' });
      if (q?.canBuild) push('build', { category: 'projects', key: 'broadcasting' }, 0.60 * this._t(world, id, 'Prestige'));
    }

    // --- Guard 7: spyOperations project (required for spies) ---
    const hasSpyOps = (n.projects?.spyOperations || 0) >= 1;
    if (!hasSpyOps) {
      const q = this._safeQuote(world, id, 'build', { category: 'projects', key: 'spyOperations' });
      if (q?.canBuild) push('build', { category: 'projects', key: 'spyOperations' }, 0.55 * this._t(world, id, 'Cunning'));
    }

    // --- Guard 8: missileSilo (required for missiles, only if Belligerence >= 55) ---
    const hasMissileSilo = (n.improvements?.missileSilo || 0) >= 1;
    const traits = world.state.accounts?.[id]?.aiTraits || {};
    const myAllianceId = n.allianceId || null;
    if (!hasMissileSilo && (traits.Belligerence || 0) >= 55) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key: 'missileSilo' });
      if (q?.canBuild) push('build', { category: 'improvements', key: 'missileSilo' }, 0.60 * p.military);
    }

    // --- Guard 9: nuclearWarheadFacility (required for nukes, only if Belligerence >= 75) ---
    const hasNuclear = (n.wonders?.nuclearWarheadFacility || 0) >= 1;
    if (!hasNuclear && (traits.Belligerence || 0) >= 75) {
      const q = this._safeQuote(world, id, 'build', { category: 'wonders', key: 'nuclearWarheadFacility' });
      if (q?.canBuild) push('build', { category: 'wonders', key: 'nuclearWarheadFacility' }, 0.50 * p.military);
    }

    // --- Guard 10: sports stadium wonders (only if Prestige >= 50) ---
    if ((traits.Prestige || 0) >= 50) {
      const sportWonderMap = {
        football:   'footballStadium',
        basketball: 'basketballArena',
        soccer:     'soccerStadium',
        wrestling:  'wrestlingArena',
      };
      // Pick the sport based on dominant trait (Belligerence → football, else basketball)
      const sportKey = (traits.Belligerence || 0) >= 60 ? 'football' : 'basketball';
      const wonderKey = sportWonderMap[sportKey];
      if (!(n.wonders?.[wonderKey] >= 1)) {
        const q = this._safeQuote(world, id, 'build', { category: 'wonders', key: wonderKey });
        if (q?.canBuild) push('build', { category: 'wonders', key: wonderKey }, 0.55 * this._t(world, id, 'Prestige'));
      }
    }

    // --- Guard 11: globalInternetNetwork wonder (required for world forum, only if Prestige >= 65) ---
    const hasGIN = (n.wonders?.globalInternetNetwork || 0) >= 1;
    if (!hasGIN && (traits.Prestige || 0) >= 65) {
      const q = this._safeQuote(world, id, 'build', { category: 'wonders', key: 'globalInternetNetwork' });
      if (q?.canBuild) push('build', { category: 'wonders', key: 'globalInternetNetwork' }, 0.50 * this._t(world, id, 'Prestige'));
    }

    // ── Buy infra ─────────────────────────────────────────────────────────────────
    const infraQuote = this._safeQuote(world, id, 'develop', { kind: 'infra', amount: 1 });
    if (infraQuote?.cost?.money > 0 && n.money >= infraQuote.cost.money) {
      const allInfra = [...world.rules.values()].map(rv => rv.nation.infra || 0);
      const avgInfra2 = allInfra.reduce((s,v)=>s+v,0) / Math.max(1, allInfra.length);
      const infraNeed = n.infra < avgInfra2 * 0.4 ? 1.5 : 1.0;
      push('develop', { kind: 'infra', amount: 50 },
        0.55 * p.economy * this._t(world, id, 'Greed') * infraNeed);
    }

    // ── Buy tech ──────────────────────────────────────────────────────────────────
    const techQuote = this._safeQuote(world, id, 'develop', { kind: 'tech', amount: 1 });
    if (techQuote?.cost?.money > 0 && n.money >= techQuote.cost.money) {
      const allTech2 = [...world.rules.values()].map(rv => rv.nation.tech || 0);
      const maxTech = Math.max(1, ...allTech2);
      const techGap = 1 - (n.tech / maxTech);
      push('develop', { kind: 'tech', amount: 50 },
        0.50 * p.economy * this._t(world, id, 'Prestige') * (0.5 + techGap));
    }

    // ── Economic ─────────────────────────────────────────────────────────────
    // Buy land only when no unplaced blocks remain and the balance covers the
    // develop quote price (Task 9.2; mapTick handles the guaranteed daily
    // buy+claim, this scored path covers scored turns). 100 miles = 1 block.
    const unplacedBlocks = (n.mapBlocks || 0) - (n.territories?.length || 0);
    if (unplacedBlocks <= 0) {
      const devQuote = this._safeQuote(world, id, 'develop', { kind: 'land', amount: 100 });
      if (devQuote?.canAct && n.money >= (devQuote.cost?.money ?? Infinity)) {
        push('develop', { kind: 'land', amount: 100 }, 0.5 * p.expansion * this._needsLand(n) * this._t(world, id, 'Ambition'));
      }
    }

    // Build improvements early — drives population and income
    for (const key of EARLY_IMPROVEMENTS) {
      const q = this._safeQuote(world, id, 'build', { category: 'improvements', key });
      if (q?.canBuild) {
        push('build', { category: 'improvements', key }, 0.6 * p.economy * this._wantBuilding(n, key) * this._t(world, id, 'Ambition'));
      }
    }

    // Build early projects once improvements are established
    const improvCount = Object.values(n.improvements || {}).reduce((s, v) => s + v, 0);
    if (improvCount >= 3) {
      for (const key of EARLY_PROJECTS) {
        const q = this._safeQuote(world, id, 'build', { category: 'projects', key });
        if (q?.canBuild) {
          push('build', { category: 'projects', key }, 0.5 * p.economy * this._t(world, id, 'Ambition'));
        }
      }
    }

    // ── Edicts (every 30 days) ────────────────────────────────────────────────
    if (day % 30 === 0) {
      const lastEdictChange = n.edictChangeDates ? Math.max(0, ...Object.values(n.edictChangeDates)) : 0;
      const daysSinceEdict = (world.clock() - lastEdictChange) / (60 * 60 * 1000); // game-hours as proxy
      if (daysSinceEdict > 29) {
        const dominantTrait = this._dominantTrait(world, id);
        const edictProfiles = {
          Belligerence: { military: 'alert', policeStance: 'enforced' },
          Cunning:      { censorship: 'slightlyCensored', policeStance: 'enforced' },
          Diplomacy:    { immigration: 'selective', censorship: 'freeSpeech' },
          Loyalty:      { immigration: 'selective', healthcare: 'selective' },
          Ambition:     { landAcquisition: 'cheapInfra', education: 'public' },
          Greed:        { taxation: 'heavy', gambling: 'open' },
          Pride:        { military: 'ready', landAcquisition: 'balanced' },
          Paranoia:     { immigration: 'closed', policeStance: 'enforced' },
          Populism:     { healthcare: 'national', education: 'public' },
          Prestige:     { gambling: 'regulated', censorship: 'freeSpeech' },
        };
        const profile = edictProfiles[dominantTrait] || edictProfiles.Populism;
        push('setEdicts', { edicts: profile }, 0.70 * this._t(world, id, 'Populism'));
      }
    }

    // ── Currency trading (every 7 days) ──────────────────────────────────────
    if (day % 7 === 0 && n.money > 500_000) {
      const rates = world.state.worldBank?.currencyRates || {};
      for (const [currKey, rate] of Object.entries(rates)) {
        const baseRate = world.CURRENCIES?.[currKey]?.baseRate || rate;
        if (rate < baseRate * 0.95) {
          push('currencyBuy', { currency: currKey, amount: 1000 },
            0.40 * this._t(world, id, 'Greed'));
          break;
        } else if (rate > baseRate * 1.05) {
          push('currencySell', { currency: currKey, amount: 1000 },
            0.40 * this._t(world, id, 'Greed'));
          break;
        }
      }
    }

    // ── World Bank loan (when money < 25% of annual tax revenue) ─────────────
    const annualTax = (n.taxRevenue || 0) * 365;
    if (annualTax > 0 && n.money < annualTax * 0.25) {
      const loanAmt = Math.min(Math.floor(annualTax * 0.3), 1_000_000_000);
      if (loanAmt > 0) {
        push('worldBankLoan', { amount: loanAmt },
          0.60 * this._t(world, id, 'Greed'));
      }
    }

    // ── World Bank repay (when money > 150% of loan balance) ─────────────────
    const activeLoans = (n.loans || []).filter(l => l.status === 'active');
    if (activeLoans.length > 0) {
      const loanBalance = activeLoans.reduce((s, l) => s + (l.remaining || l.amount || 0), 0);
      if (n.money > loanBalance * 1.5 && loanBalance > 0) {
        push('worldBankRepay', { loanId: activeLoans[0].id, amount: activeLoans[0].remaining || activeLoans[0].amount },
          0.55 * (1 - this._t(world, id, 'Greed', 50)));
      }
    }

    // ── Enable manufacturing (when assemblyPlant owned, no recipes enabled) ───
    if (hasAssemblyPlant && r.resources?.manufacturingRecipes) {
      const toggles = n.manufacturing || {};
      const hasEnabledRecipe = Object.values(toggles).some(v => v === true);
      if (!hasEnabledRecipe) {
        const firstRecipe = Object.keys(r.resources.manufacturingRecipes)[0];
        if (firstRecipe) {
          push('manufacturing', { product: firstRecipe, enabled: true },
            0.50 * p.economy);
        }
      }
    }

    // ── Manufacture goods (when recipe enabled and ingredients available) ─────
    if (hasAssemblyPlant && r.resources?.manufacturingRecipes) {
      const toggles = n.manufacturing || {};
      for (const [product, enabled] of Object.entries(toggles)) {
        if (!enabled) continue;
        const recipe = r.resources.manufacturingRecipes[product];
        if (!recipe) continue;
        const canAfford = Object.entries(recipe.inputs || {}).every(([k, v]) => (n.resources?.[k] || 0) >= v);
        if (canAfford) {
          push('manufacture', { product, amount: 10 },
            0.60 * p.economy);
          break;
        }
      }
    }

    // ── World Bank resource buy (buy primaryResource if available) ────────────
    if (n.primaryResource) {
      const wbInv = world.state.worldBank?.inventory || {};
      if ((wbInv[n.primaryResource] || 0) > 0) {
        push('worldBankBuy', { resource: n.primaryResource, amount: 10 },
          0.45 * this._t(world, id, 'Greed'));
      }
    }

    // ── Military ─────────────────────────────────────────────────────────────
    // Recruit soldiers — always useful, cheap
    const soldiersWanted = Math.floor(n.population * 0.03 * p.military);
    if ((n.militaryUnits?.soldiers || 0) < soldiersWanted) {
      const buyQ = this._safeQuote(world, id, 'buyUnit', { type: 'soldiers', amount: 50 });
      if (buyQ && n.money >= (buyQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'soldiers', amount: 50 }, 0.5 * p.military * this._t(world, id, 'Belligerence'));
      }
    }

    // Recruit tanks once economy is stable
    if (n.money > 2_000_000 && n.tech > 100) {
      const tankQ = this._safeQuote(world, id, 'buyUnit', { type: 'tanks', amount: 5 });
      if (tankQ && n.money >= (tankQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'tanks', amount: 5 }, 0.4 * p.military * this._t(world, id, 'Belligerence'));
      }
    }

    // ── Buy aircraft (port required, money > 3M) ──────────────────────────────
    if (hasPort && n.money > 3_000_000) {
      const aQ = this._safeQuote(world, id, 'buyUnit', { type: 'aircraft', amount: 3 });
      if (aQ && n.money >= (aQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'aircraft', amount: 3 },
          0.45 * p.military * this._t(world, id, 'Belligerence'));
      }
    }

    // ── Buy ships (port required, money > 5M) ─────────────────────────────────
    if (hasPort && n.money > 5_000_000) {
      const sQ = this._safeQuote(world, id, 'buyUnit', { type: 'ships', amount: 2 });
      if (sQ && n.money >= (sQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'ships', amount: 2 },
          0.40 * p.military * this._t(world, id, 'Belligerence'));
      }
    }

    // ── Buy spies (spyOperations project required) ────────────────────────────
    if (hasSpyOps) {
      const spQ = this._safeQuote(world, id, 'buyUnit', { type: 'spies', amount: 2 });
      if (spQ && n.money >= (spQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'spies', amount: 2 },
          0.50 * this._t(world, id, 'Cunning'));
      }
    }

    // ── Buy missiles (missileSilo required, Belligerence >= 55) ──────────────
    if (hasMissileSilo && (traits.Belligerence || 0) >= 55) {
      const mQ = this._safeQuote(world, id, 'buyUnit', { type: 'missiles', amount: 1 });
      if (mQ && n.money >= (mQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'missiles', amount: 1 },
          0.55 * p.military * this._t(world, id, 'Belligerence'));
      }
    }

    // ── Buy nukes (nuclearWarheadFacility required, Belligerence >= 75) ───────
    if (hasNuclear && (traits.Belligerence || 0) >= 75) {
      const nQ = this._safeQuote(world, id, 'buyUnit', { type: 'nukes', amount: 1 });
      if (nQ && n.money >= (nQ.cost?.money || Infinity)) {
        push('buyUnit', { type: 'nukes', amount: 1 },
          0.40 * p.military * this._t(world, id, 'Belligerence'));
      }
    }

    // ── Mid-war: setCounter, missile launch, nuke launch ─────────────────────
    if (atWar) {
      const warEntry = Object.values(world.state.wars || {})
        .find(w => w.status === 'active' && (w.attacker === id || w.defender === id));
      if (warEntry) {
        // setCounter with soldiers (always if in war)
        if ((n.militaryUnits?.missiles || 0) >= 1) {
          push('setCounter', { warId: warEntry.id, type: 'soldiers', amount: Math.min(50, n.militaryUnits.soldiers || 0) },
            0.70 * p.military);
        }
        // missile attack (Belligerence >= 65 and has missiles)
        if ((n.militaryUnits?.missiles || 0) >= 1 && (traits.Belligerence || 0) >= 65) {
          const enemyId = warEntry.attacker === id ? warEntry.defender : warEntry.attacker;
          push('attack', { warId: warEntry.id, targetId: enemyId, weaponType: 'missile' },
            0.65 * p.military * this._t(world, id, 'Belligerence') * this._standingMod(this._getStanding(world, id, enemyId), false));
        }
        // nuke attack (Belligerence >= 85 and has nukes)
        if ((n.militaryUnits?.nukes || 0) >= 1 && (traits.Belligerence || 0) >= 85) {
          const enemyId2 = warEntry.attacker === id ? warEntry.defender : warEntry.attacker;
          push('attack', { warId: warEntry.id, targetId: enemyId2, weaponType: 'nuke' },
            0.40 * p.military * this._t(world, id, 'Belligerence'));
        }
      }
    }

    // ── Territory claim ──────────────────────────────────────────────────────
    // Handled deterministically by mapTick() every tick (Task 9.2): at most
    // 1 adjacent unclaimed claim through MapSystem.claim. The former scored
    // 'claim' candidate was dead code against the sparse map (no such
    // action exists in the dispatcher) and has been removed.

    // ── Research ─────────────────────────────────────────────────────────────
    // Start a research if no active research running
    const hasActiveResearch = (n.activeResearch || []).length > 0;
    if (!hasActiveResearch) {
      const researchKey = this._pickResearch(world, id, r);
      if (researchKey) {
        push('startResearch', { researchId: researchKey, nationId: id }, 0.6 * p.economy * this._t(world, id, 'Ambition'));
      }
    }

    // ── Diplomacy ────────────────────────────────────────────────────────────
    // ── Treaty proposal with dominant-trait weighting ─────────────────────────
    if (hasFAO && hasEmbassy && p.diplomacy > 0.4 && day % 7 === 0) {
      const target = this._pickDiplomacyTarget(world, id);
      if (target) {
        const dominantTrait = this._dominantTrait(world, id);
        const treatyTypeWeights = {
          Belligerence: { mutualAggression: 2, mutualDefense: 1.5, optionalAggression: 1, optionalDefense: 1, intelligence: 1, protectorate: 1 },
          Cunning:      { intelligence: 2, mutualAggression: 1.5, mutualDefense: 1, optionalDefense: 1, optionalAggression: 1, protectorate: 1 },
          Diplomacy:    { intelligence: 2, non_aggression: 1.5, optionalDefense: 1.5, mutualDefense: 1, optionalAggression: 1, protectorate: 1 },
          Loyalty:      { non_aggression: 2, optionalDefense: 1.5, mutualDefense: 1.5, intelligence: 1, optionalAggression: 1, protectorate: 1 },
          Ambition:     { protectorate: 2, mutualDefense: 1.5, non_aggression: 1, intelligence: 1, optionalDefense: 1, optionalAggression: 1 },
          Pride:        { protectorate: 2, mutualDefense: 1.5, mutualAggression: 1, intelligence: 1, non_aggression: 1, optionalAggression: 1 },
          Paranoia:     { intelligence: 2, optionalDefense: 1.5, non_aggression: 1.5, mutualDefense: 1, protectorate: 1, optionalAggression: 1 },
          Greed:        { optionalAggression: 2, mutualAggression: 1.5, intelligence: 1, non_aggression: 1, optionalDefense: 1, protectorate: 1 },
          Populism:     { non_aggression: 2, optionalDefense: 1.5, intelligence: 1, mutualDefense: 1, optionalAggression: 1, protectorate: 1 },
          Prestige:     { non_aggression: 2, optionalDefense: 1.5, intelligence: 1, mutualDefense: 1, optionalAggression: 1, protectorate: 1 },
        };
        const weights = treatyTypeWeights[dominantTrait] || treatyTypeWeights.Diplomacy;
        const totalWeight = Object.values(weights).reduce((s, v) => s + v, 0);
        let rand = Math.random() * totalWeight;
        let chosenTreatyType = 'non_aggression';
        for (const [type, w] of Object.entries(weights)) {
          rand -= w;
          if (rand <= 0) { chosenTreatyType = type; break; }
        }
        const standing = this._getStanding(world, id, target);
        push('treatyPropose',
          { targetId: target, type: chosenTreatyType },
          0.5 * p.diplomacy * p.cooperation * this._t(world, id, 'Diplomacy') * this._standingMod(standing, true)
        );
      }
    }

    // Send aid to struggling allies
    if (p.cooperation > 0.5 && n.money > 1_000_000) {
      const aidTarget = this._pickAidTarget(world, id);
      if (aidTarget) {
        const aidAmt = Math.floor(Math.min(n.money * 0.05, 500_000));
        const aidStandingMod = this._standingMod(this._getStanding(world, id, aidTarget), true);
        push('aid', { targetId: aidTarget, amount: aidAmt, type: 'money' },
          0.4 * p.cooperation * this._t(world, id, 'Diplomacy') * aidStandingMod);
      }
    }

    // ── War ───────────────────────────────────────────────────────────────────
    // Declare war on a weaker aggressive target — only if personality supports it
    // and not already at war
    if (!atWar && p.aggressiveness > 0.6 && n.militaryStrength > 500 && day % 14 === 0) {
      const warTarget = this._pickWarTarget(world, id, n);
      if (warTarget) {
        const warStandingMod = this._standingMod(this._getStanding(world, id, warTarget), false);
        push('declareWar', { targetId: warTarget, warType: 'nation', casusBelliId: 'general_dispute' },
          0.6 * p.aggressiveness * p.military * this._t(world, id, 'Belligerence') * warStandingMod);
      }
    }

    // Mid-war: attack the enemy each turn
    if (atWar) {
      const warEntry = Object.values(world.state.wars || {})
        .find(w => w.status === 'active' && (w.attacker === id || w.defender === id));
      if (warEntry) {
        const enemyId = warEntry.attacker === id ? warEntry.originalDefender : warEntry.originalAttacker;
        const attackStandingMod = this._standingMod(this._getStanding(world, id, enemyId), false);
        push('attack', { warId: warEntry.id, targetId: enemyId },
          0.9 * p.military * this._t(world, id, 'Belligerence') * attackStandingMod);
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
          push('peace', { warId: peaceWarEntry.id }, 0.8 * (1 - p.aggressiveness) * (1 / Math.max(0.1, this._t(world, id, 'Belligerence'))));
        }
      }
    }

    // ── Join war for friends/bestFriends ─────────────────────────────────────
    const myRelationships = n.relationships || {};
    for (const [otherId, relType] of Object.entries(myRelationships)) {
      if (relType !== 'friend' && relType !== 'bestFriend') continue;
      // Check if this friend is in an active war
      const friendWar = Object.values(world.state.wars || {}).find(w =>
        w.status === 'active' && (w.attacker === otherId || w.defender === otherId) &&
        w.attacker !== id && w.defender !== id
      );
      if (!friendWar) continue;
      const standing = this._getStanding(world, id, otherId);
      const score = this._t(world, id, 'Loyalty') * this._t(world, id, 'Belligerence', 50) * 0.4
                  * this._standingMod(standing, true);
      push('joinWar', { warId: friendWar.id, side: friendWar.attacker === otherId ? 'attacker' : 'defender' }, score);
    }

    // ── Auto-upgrade relationships based on standing ──────────────────────────
    // Only evaluate if foreignAffairsOffice exists (prerequisite for relationship command)
    if ((n.improvements?.foreignAffairsOffice || 0) >= 1) {
      for (const [otherId] of world.rules) {
        if (otherId === id) continue;
        const standing = this._getStanding(world, id, otherId);
        const account = world.state.accounts?.[id];
        const pairKey = [id, otherId].sort().join(':');
        const relEntry = account?.aiRelationships?.[pairKey];
        const currentRelType = relEntry?.relationshipType;
        const currentNatRel = (n.relationships || {})[otherId];

        // friend: standing >= 30 and not already friend/bestFriend
        if (standing >= 30 && currentNatRel !== 'friend' && currentNatRel !== 'bestFriend') {
          const score = this._t(world, id, 'Loyalty') * 0.4;
          push('relationship', { target: otherId, relationship: 'friend' }, score);
        }
        // bestFriend: standing >= 70 and currently friend
        if (standing >= 70 && currentNatRel === 'friend') {
          const score = this._t(world, id, 'Loyalty') * 0.3;
          push('relationship', { target: otherId, relationship: 'bestFriend' }, score);
        }
        // foe: standing <= -30 and not already foe/nemesis
        if (standing <= -30 && currentNatRel !== 'foe' && currentNatRel !== 'nemesis') {
          const score = this._t(world, id, 'Paranoia') * 0.3;
          push('relationship', { target: otherId, relationship: 'foe' }, score);
        }
        // nemesis: standing <= -70 and currently foe
        if (standing <= -70 && currentNatRel === 'foe') {
          const score = this._t(world, id, 'Paranoia') * 0.3;
          push('relationship', { target: otherId, relationship: 'nemesis' }, score);
        }
      }
    }

    // ── Forum motion proposal (every 14 days, requires broadcasting) ──────────────
    if (hasBroadcasting && day % 14 === 0) {
      const dominantTrait = this._dominantTrait(world, id);
      const motionTypeMap = {
        Belligerence: 'warReparations', Cunning: 'sanctionLift',
        Diplomacy: 'allianceAid', Loyalty: 'collectiveDefense',
        Ambition: 'territorialExpansion', Greed: 'tradeDeal',
        Pride: 'honorAward', Paranoia: 'borderControl',
        Populism: 'citizenRelief', Prestige: 'culturalExchange',
      };
      const motionType = motionTypeMap[dominantTrait] || 'tradeDeal';
      // Use color scope for all AIs (world scope needs globalInternetNetwork)
      const scope = hasGIN ? 'world' : 'color';
      push('proposeMotion', { type: motionType, scope, parameters: { duration: 7 } },
        this._t(world, id, 'Prestige') * 0.5);
    }

    // ── Election vote (when election is open and broadcasting exists) ─────────────
    if (hasBroadcasting) {
      const election = world.state.election;
      if (election?.status === 'voting') {
        // Vote for a random eligible candidate in this faction
        const myFaction = n.factionKey;
        const eligible = [...world.rules.values()]
          .filter(rv => rv.nation.factionKey === myFaction && rv.nation.id !== id && rv.projects?.broadcasting)
          .map(rv => rv.nation.id);
        if (eligible.length > 0) {
          const target = eligible[Math.floor(Math.random() * eligible.length)];
          push('elect', { targets: [target] }, 0.8 * this._t(world, id, 'Populism'));
        }
      }
    }

    // ── Alliance management (founder-only actions) ────────────────────────────────
    if (myAllianceId) {
      const alliance = world.state.alliances?.[myAllianceId];
      if (alliance && alliance.founder === id) {
        // allianceDeposit: when treasury < 10% of median member money
        const memberIds = Object.keys(alliance.members || {});
        if (memberIds.length > 0) {
          const memberMoneys = memberIds.map(mid => world.rules.get(mid)?.nation?.money || 0).sort((a,b)=>a-b);
          const medianMemberMoney = memberMoneys[Math.floor(memberMoneys.length / 2)] || 0;
          if ((alliance.treasury || 0) < medianMemberMoney * 0.1 && n.money > 10000) {
            const depositAmt = Math.max(1000, Math.min(500000, Math.floor(n.money * 0.05)));
            push('allianceDeposit', { amount: depositAmt },
              0.6 * this._t(world, id, 'Loyalty'));
          }
        }

        // allianceUpgradeSkill: when skill points available
        if ((alliance.skillPoints || 0) > 0) {
          // Pick skill based on dominant trait
          const dominantTrait = this._dominantTrait(world, id);
          const skillByTrait = {
            Belligerence: 'warEfficiency', Cunning: 'intelligence',
            Diplomacy: 'diplomacy', Loyalty: 'unity',
            Ambition: 'expansion', Greed: 'economy',
            Pride: 'customization', Paranoia: 'defense',
            Populism: 'roster', Prestige: 'customization',
          };
          const skill = skillByTrait[dominantTrait] || 'economy';
          push('allianceUpgradeSkill', { skill },
            0.65 * p.cooperation);
        }

        // allianceKick: when a member has been inactive for 14+ days
        const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
        for (const memberId of memberIds) {
          if (memberId === id) continue;
          const memberNation = world.rules.get(memberId)?.nation;
          if (memberNation && memberNation.lastActive && (world.clock() - memberNation.lastActive) > fourteenDaysMs) {
            push('allianceKick', { target: memberId },
              0.5 * this._t(world, id, 'Paranoia'));
            break; // only kick one per day
          }
        }

        // allianceReview: accept/reject pending applications
        for (const applicantId of (alliance.applications || [])) {
          const accept = this._shouldAcceptAllianceMember(world, id, applicantId, alliance, p);
          push('allianceReview', { target: applicantId, accept },
            this._t(world, id, 'Paranoia') * p.cooperation);
        }
      }
    }

    // ── Aid to human nations (Diplomacy trait >= 60) ──────────────────────────────
    if (hasFAO && (traits.Diplomacy || 0) >= 60 && n.money > 1_000_000) {
      for (const [oid, r2] of world.rules) {
        if (oid === id) continue;
        if (this.aiIds.has(oid)) continue; // human nations only
        if ((r2.nation.money || 0) < 500_000) {
          const aidAmt = Math.floor(Math.min(n.money * 0.03, 300_000));
          const standing = this._getStanding(world, id, oid);
          push('aid', { targetId: oid, amount: aidAmt, type: 'money' },
            this._t(world, id, 'Diplomacy') * p.cooperation * 0.4 * this._standingMod(standing, true));
          break; // one aid target per day
        }
      }
    }

    // ── Join war for alliance members (Loyalty >= 50, friend/bestFriend required) ──
    if ((traits.Loyalty || 0) >= 50 && myAllianceId) {
      const alliance = world.state.alliances?.[myAllianceId];
      const memberIds2 = Object.keys(alliance?.members || {});
      for (const memberId of memberIds2) {
        if (memberId === id) continue;
        const friendType = (n.relationships || {})[memberId];
        if (friendType !== 'friend' && friendType !== 'bestFriend') continue;
        const memberWar = Object.values(world.state.wars || {}).find(w =>
          w.status === 'active' && (w.attacker === memberId || w.defender === memberId) &&
          w.attacker !== id && w.defender !== id
        );
        if (memberWar) {
          const standing = this._getStanding(world, id, memberId);
          push('joinWar', { warId: memberWar.id, side: memberWar.attacker === memberId ? 'attacker' : 'defender' },
            this._t(world, id, 'Loyalty') * this._t(world, id, 'Belligerence', 50) * 0.4 * this._standingMod(standing, true));
          break;
        }
      }
    }

    // ── Respond to incoming treaty proposals ─────────────────────────────────
    const pendingTreaties = Object.values(world.state.treaties || {})
      .filter(t => t.to === id && t.status === 'pending');
    for (const t of pendingTreaties) {
      // Accept if cooperative, reject if aggressive
      const accept = Math.random() < p.cooperation;
      push('treatyRespond', { treatyId: t.id, accept }, accept ? 0.7 * this._t(world, id, 'Diplomacy') : 0.3);
    }

    // ── Respond to incoming aid proposals ────────────────────────────────────
    const pendingAid = Object.values(world.state.aid || {})
      .filter(a => a.to === id && a.status === 'pending');
    for (const a of pendingAid) {
      push('aidRespond', { aidId: a.id, accept: true }, 0.9 * this._t(world, id, 'Diplomacy')); // always accept aid
    }

    // ── Alliance logic (once per week to avoid spam) ──────────────────────────
    if (day % 7 === 0) {
      const inAlliance = !!(world.rules.get(id)?.nation?.allianceId);

      if (!inAlliance) {
        // Apply to an existing open alliance whose government fits this nation
        const target = this._pickAllianceToJoin(world, id, p);
        if (target) {
          push('allianceApply', { allianceId: target }, 0.55 * p.cooperation * this._t(world, id, 'Diplomacy'));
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
          }, 0.45 * p.cooperation * p.diplomacy * this._t(world, id, 'Diplomacy'));
        }
      } else {
        // Already in an alliance — respond to pending applications if leader
        const alliance = this._getLeadAlliance(world, id);
        if (alliance) {
          const apps = alliance.applications || [];
          for (const applicantId of apps) {
            const accept = this._shouldAcceptAllianceMember(world, id, applicantId, alliance, p);
            push('allianceReview', { target: applicantId, accept }, accept ? 0.7 * this._t(world, id, 'Diplomacy') : 0.7);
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
        const motionType = (motion.type || '').toLowerCase();
        let voteTrait;
        if (motionType.includes('war') || motionType.includes('sanction') || motionType.includes('military')) {
          voteTrait = 'Belligerence';
        } else if (motionType.includes('trade') || motionType.includes('economic') || motionType.includes('tech')) {
          voteTrait = 'Ambition';
        } else if (motionType.includes('diplomatic') || motionType.includes('treaty') || motionType.includes('peace')) {
          voteTrait = 'Diplomacy';
        } else {
          voteTrait = 'Prestige';
        }
        push('vote', { motionId: motion.id, support }, 0.6 * this._t(world, id, voteTrait));
      }
    }

    // ══════════════════════════════════════════════════════════════════
    // SPORTS TEAM MANAGEMENT
    // ══════════════════════════════════════════════════════════════════

    // Sport selection by dominant trait
    const dominantTrait = this._dominantTrait(world, id);
    const sportByTrait = { Belligerence:'football', Cunning:'wrestling', Diplomacy:'basketball', Loyalty:'basketball', Ambition:'soccer', Greed:'football', Pride:'wrestling', Paranoia:'soccer', Populism:'basketball', Prestige:'basketball' };
    const preferredSport = sportByTrait[dominantTrait] || 'basketball';
    const sportWonderKeys = { football:'footballStadium', basketball:'basketballArena', soccer:'soccerStadium', wrestling:'wrestlingArena' };
    const myWonderKey = sportWonderKeys[preferredSport];

    // teamCreate: when stadium wonder exists and no team yet
    if (myWonderKey && (n.wonders?.[myWonderKey] || 0) >= 1) {
      const sportsState = world.sportsWrestlingMgr?.engine?.getTeam?.(id, preferredSport);
      if (!sportsState) {
        push('teamCreate', { sport: preferredSport },
          0.60 * this._t(world, id, 'Prestige'));
      } else {
        // teamDraft: when draft available
        const league = Object.values(world.state.leagues || {}).find(l => l.sport === preferredSport && Object.keys(l.members || {}).includes(id));
        if (league?.draftRound > 0 && !league.picks?.[id]) {
          push('teamDraft', { leagueId: league.id },
            0.70 * this._t(world, id, 'Prestige'));
        }

        // teamTrain: when players exist
        if ((sportsState.players?.length || 0) > 0) {
          push('teamTrain', { sport: preferredSport, playerId: sportsState.players[0] },
            0.65 * this._t(world, id, 'Prestige'));
        }

        // teamExtendContract: expiring contracts within 7 days
        for (const playerId of (sportsState.players || [])) {
          const player = world.sportsWrestlingMgr?.engine?.getPlayer?.(playerId);
          if (player && player.contractExpiry && (player.contractExpiry - day) <= 7) {
            push('teamExtendContract', { sport: preferredSport, playerId },
              0.80 * this._t(world, id, 'Loyalty'));
            break;
          }
        }

        // teamBet: when active match and money available
        if (n.money >= 1000) {
          const activeMatch = Object.values(world.state.matches || {})
            .find(m => m.status === 'pending' && m.homeTeam?.nationId === id || m.awayTeam?.nationId === id);
          if (activeMatch) {
            push('teamBet', { matchId: activeMatch.id, side: 'home', amount: 1000 },
              0.40 * this._t(world, id, 'Greed'));
          }
        }
      }
    }

    // ══════════════════════════════════════════════════════════════════
    // CASINO ACTIONS
    // ══════════════════════════════════════════════════════════════════
    const hasCasino = (n.improvements?.casino || 0) >= 1 || !!world.casinoSystem?.getCasino?.(n);
    if (hasCasino) {
      // Claim any pending wins first (highest priority)
      const casinoData = r.casino || world.casinoSystem?.getCasino?.(n);
      if (casinoData?.kenoTickets?.some?.(t => t.status === 'won' && !t.claimed)) {
        push('casinoClaimKenoWin', {}, 0.95);
      }
      if (casinoData?.scratchCards?.some?.(c => c.status === 'won' && !c.claimed)) {
        push('casinoClaimScratchOffWin', {}, 0.95);
      }
      // Spin wheel every 3 days
      if (day % 3 === 0) {
        push('casinoSpinWheel', {}, 0.50 * this._t(world, id, 'Greed'));
      }
      // Keno every 5 days
      if (day % 5 === 0) {
        push('casinoBuyKeno', { petIds: [], wager: 1000 }, 0.45 * this._t(world, id, 'Greed'));
        push('casinoDrawKeno', {}, 0.45 * this._t(world, id, 'Greed'));
      }
    }

    // ══════════════════════════════════════════════════════════════════
    // LOTTERY
    // ══════════════════════════════════════════════════════════════════
    // Always claim wins
    const myLotteryTickets = Object.values(world.state.lottery?.tickets || {})
      .filter(t => t.ownerId === id && !t.claimed && t.status === 'winner');
    for (const ticket of myLotteryTickets) {
      push('lotteryClaim', { ticketId: ticket.id }, 0.95);
    }
    // Buy ticket every 7 days
    if (day % 7 === 0 && world.state.lottery?.currentDrawing && n.money > 1_000_000) {
      push('lotteryPurchase', { count: 1, ticketPicks: [] }, 0.55 * this._t(world, id, 'Greed'));
    }

    // ══════════════════════════════════════════════════════════════════
    // XP GOALS — claim all claimable goals and period bonuses
    // ══════════════════════════════════════════════════════════════════
    const goalSys = world.goalSystems?.get(id);
    if (goalSys) {
      for (const period of ['daily', 'weekly', 'monthly']) {
        const goals = goalSys.goals?.[period] || [];
        for (const goal of goals) {
          if (goal.completed && !goal.claimed) {
            push('claimGoal', { period, goalId: goal.id }, 0.90);
          }
        }
        // Period bonus
        if (goalSys.canClaimPeriodBonus?.(period)) {
          push('claimPeriodBonus', { period }, 0.90);
        }
        // Refresh stale goals
        if (goalSys.needsRefresh?.(period)) {
          push('refreshGoals', { period }, 0.90);
        }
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

  /** Clamp and round a raw trait value to the integer range [1, 100]. */
  _clampTrait(val) {
    return Math.max(1, Math.min(100, Math.round(val)));
  }

  /**
   * Normalized trait multiplier for use in score calculations.
   * Returns trait / base, clamped to [0.1, 3.0].
   * Returns 1.0 for unknown trait names, missing data, or base === 0.
   *
   * @param {object} world
   * @param {string} id      - nation ID
   * @param {string} traitName - one of the 10 TRAIT_KEYS
   * @param {number} base    - divisor (default 50)
   * @returns {number}
   */
  _t(world, id, traitName, base = 50) {
    if (base === 0) return 1.0;
    if (!TRAIT_KEYS.has(traitName)) return 1.0;
    const trait = world.state.accounts?.[id]?.aiTraits?.[traitName];
    if (trait == null) return 1.0;
    return Math.max(0.1, Math.min(3.0, trait / base));
  }

  /**
   * Record a relationship event between an AI nation and another nation,
   * updating the standing score and appending to the event log.
   *
   * @param {object} world
   * @param {string} aiId    - the AI nation that owns this relationship ledger
   * @param {string} otherId - the other party
   * @param {string} type    - event type label (e.g. 'attackReceived')
   * @param {number} delta   - raw relationship delta (positive or negative)
   */
  _recordRelEvent(world, aiId, otherId, type, delta) {
    const account = world.state.accounts?.[aiId];
    if (!account) return;

    account.aiRelationships ||= {};

    const pairKey = [aiId, otherId].sort().join(':');
    account.aiRelationships[pairKey] ||= { standing: 0, events: [] };
    const entry = account.aiRelationships[pairKey];

    const isHuman = !(world.state.accounts?.[otherId]?.isAI === true);

    let d = delta;
    if (isHuman) d = Math.round(d * 1.5);

    entry.standing = Math.max(-100, Math.min(100, entry.standing + d));

    entry.events.push({ type, at: world.clock(), actor: aiId, target: otherId, isHuman, delta: d });

    if (entry.events.length > 50) entry.events.shift();
  }

  /**
   * Return the current standing score between an AI nation and another nation.
   * Returns 0 if no data exists.
   *
   * @param {object} world
   * @param {string} aiId
   * @param {string} otherId
   * @returns {number}
   */
  _getStanding(world, aiId, otherId) {
    const account = world.state.accounts?.[aiId];
    if (!account) return 0;
    const pairKey = [aiId, otherId].sort().join(':');
    return account.aiRelationships?.[pairKey]?.standing ?? 0;
  }

  /**
   * Convert a standing score into a score multiplier for action weighting.
   *
   * @param {number}  standing  - value in [-100, 100]
   * @param {boolean} positive  - true for friendly actions (diplomacy), false for hostile (war)
   * @returns {number} multiplier clamped to [0.5, 2.0]
   */
  _standingMod(standing, positive) {
    if (positive === true) {
      return Math.max(0.5, Math.min(2.0, 1 + (standing / 100)));
    } else {
      return Math.max(0.5, Math.min(2.0, 1 - (standing / 100)));
    }
  }

  /**
   * Called by other server managers after game actions complete.
   * Updates AI trait scores and relationship standings based on the event type.
   *
   * @param {object} world
   * @param {string} type  - event type key
   * @param {object} data  - event payload (fields vary by type)
   */
  notifyEvent(world, type, data) {
    if (!world || !type) return;

    switch (type) {
      case 'attackReceived': {
        const aiId = data.targetId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Belligerence = this._clampTrait(t.Belligerence + 2);
          t.Paranoia     = this._clampTrait(t.Paranoia     + 1);
        }
        this._recordRelEvent(world, aiId, data.attackerId, 'attackReceived', -10);
        break;
      }

      case 'attackDelivered': {
        const aiId = data.attackerId;
        if (!world.rules.has(aiId)) break;
        this._recordRelEvent(world, aiId, data.targetId, 'attackDelivered', -6);
        break;
      }

      case 'warWon': {
        const aiId = data.winnerId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Belligerence = this._clampTrait(t.Belligerence + 1);
          t.Pride        = this._clampTrait(t.Pride        + 2);
          t.Prestige     = this._clampTrait(t.Prestige     + 1);
        }
        for (const participantId of (data.participants || [])) {
          if (participantId !== aiId) {
            this._recordRelEvent(world, aiId, participantId, 'warWon', +5);
          }
        }
        break;
      }

      case 'warLost': {
        const aiId = data.loserId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Belligerence = this._clampTrait(t.Belligerence - 2);
          t.Pride        = this._clampTrait(t.Pride        - 3);
          t.Paranoia     = this._clampTrait(t.Paranoia     + 2);
        }
        this._recordRelEvent(world, aiId, data.opponentId, 'warLost', -5);
        break;
      }

      case 'treatyAccepted': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Diplomacy = this._clampTrait(t.Diplomacy + 1);
          t.Loyalty   = this._clampTrait(t.Loyalty   + 1);
        }
        this._recordRelEvent(world, aiId, data.partnerId, 'treatyAccepted', +8);
        // Mirror for partner if also AI
        if (this.aiIds.has(data.partnerId) && world.rules.has(data.partnerId)) {
          const partnerAccount = world.state.accounts?.[data.partnerId];
          if (partnerAccount?.isAI && partnerAccount.aiTraits) {
            const t = partnerAccount.aiTraits;
            t.Diplomacy = this._clampTrait(t.Diplomacy + 1);
            t.Loyalty   = this._clampTrait(t.Loyalty   + 1);
          }
          this._recordRelEvent(world, data.partnerId, aiId, 'treatyAccepted', +8);
        }
        break;
      }

      case 'treatyBroken': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Loyalty   = this._clampTrait(t.Loyalty   - 3);
          t.Diplomacy = this._clampTrait(t.Diplomacy - 1);
        }
        this._recordRelEvent(world, aiId, data.partnerId, 'treatyBroken', -15);
        break;
      }

      case 'aidSent': {
        const aiId = data.senderId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Diplomacy = this._clampTrait(t.Diplomacy + 1);
        }
        this._recordRelEvent(world, aiId, data.recipientId, 'aidSent', +5);
        break;
      }

      case 'aidReceived': {
        const aiId = data.recipientId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Loyalty = this._clampTrait(t.Loyalty + 1);
        }
        this._recordRelEvent(world, aiId, data.senderId, 'aidReceived', +5);
        break;
      }

      case 'relationshipSet': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const deltas = { friend: +6, bestFriend: +12, foe: -6, nemesis: -12 };
        const d = deltas[data.tier] ?? 0;
        this._recordRelEvent(world, aiId, data.targetId, 'relationshipSet', d);
        break;
      }

      case 'relationshipRemoved': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        this._recordRelEvent(world, aiId, data.targetId, 'relationshipRemoved', -3);
        break;
      }

      case 'spiedOn': {
        const aiId = data.targetId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Paranoia = this._clampTrait(t.Paranoia + 3);
          t.Cunning  = this._clampTrait(t.Cunning  + 1);
        }
        this._recordRelEvent(world, aiId, data.spyId, 'spiedOn', -8);
        break;
      }

      case 'sportMatchWon': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Prestige = this._clampTrait(t.Prestige + 1);
          t.Pride    = this._clampTrait(t.Pride    + 1);
        }
        break;
      }

      case 'sportMatchLost': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Prestige = this._clampTrait(t.Prestige - 1);
        }
        break;
      }

      case 'sportSeasonWon': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Prestige = this._clampTrait(t.Prestige + 3);
          t.Pride    = this._clampTrait(t.Pride    + 2);
          t.Populism = this._clampTrait(t.Populism + 1);
        }
        break;
      }

      case 'lotteryWon': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Greed    = this._clampTrait(t.Greed    + 1);
          t.Prestige = this._clampTrait(t.Prestige + 1);
        }
        break;
      }

      case 'motionPassed': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Prestige = this._clampTrait(t.Prestige + 2);
          t.Populism = this._clampTrait(t.Populism + 1);
        }
        break;
      }

      case 'motionFailed': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Prestige = this._clampTrait(t.Prestige - 1);
        }
        break;
      }

      case 'demandFired': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Populism = this._clampTrait(t.Populism + 2);
        }
        break;
      }

      case 'happinessHigh': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Populism = this._clampTrait(t.Populism + 1);
        }
        break;
      }

      case 'allianceMemberJoined': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Diplomacy = this._clampTrait(t.Diplomacy + 1);
          t.Loyalty   = this._clampTrait(t.Loyalty   + 1);
        }
        break;
      }

      case 'allianceMemberLeft': {
        const aiId = data.nationId;
        if (!world.rules.has(aiId)) break;
        const account = world.state.accounts?.[aiId];
        if (account?.isAI && account.aiTraits) {
          const t = account.aiTraits;
          t.Loyalty = this._clampTrait(t.Loyalty - 1);
        }
        break;
      }

      default:
        // Unknown type — silently do nothing
        break;
    }
  }

  _dailyTraitAdjust(world, id, r) {
    const account = world.state.accounts?.[id];
    if (!account?.aiTraits) return;
    const t = account.aiTraits;
    const n = r.nation;

    // Collect world values for comparison
    const allNations = [...world.rules.values()].map(rv => rv.nation);
    const avg = metric => allNations.reduce((s, nn) => s + (nn[metric] || 0), 0) / Math.max(1, allNations.length);
    const avgLand  = avg('land');
    const avgInfra = avg('infra');
    const avgTech  = avg('tech');
    const avgMoney = avg('money');

    // Rule 2/3: Ambition vs world averages
    const belowAny = n.land < avgLand || n.infra < avgInfra || n.tech < avgTech || n.money < avgMoney;
    const aboveAll = n.land >= avgLand && n.infra >= avgInfra && n.tech >= avgTech && n.money >= avgMoney;
    if (belowAny) t.Ambition = this._clampTrait(t.Ambition + 1);
    else if (aboveAll) t.Ambition = this._clampTrait(t.Ambition - 1);

    // Rule 4/5: Belligerence by war status
    const atWar = Object.values(world.state.wars || {})
      .some(w => w.status !== 'ended' && (w.attacker === id || w.defender === id));
    if (atWar) t.Belligerence = this._clampTrait(t.Belligerence + 1);
    else       t.Belligerence = this._clampTrait(t.Belligerence - 1);

    // Rule 6/7: Diplomacy by treaty count
    const activeTreaties = Object.values(world.state.treaties || {})
      .filter(tr => tr.status === 'active' && (tr.from === id || tr.to === id));
    if (activeTreaties.length === 0)      t.Diplomacy = this._clampTrait(t.Diplomacy - 1);
    else if (activeTreaties.length >= 2)  t.Diplomacy = this._clampTrait(t.Diplomacy + 1);

    // Rule 8: Paranoia decays in peace
    if (!atWar) t.Paranoia = this._clampTrait(t.Paranoia - 1);

    // Rule 9: Loyalty when in alliance and stability > 70
    if (n.allianceId && (n.stability || 0) > 70) t.Loyalty = this._clampTrait(t.Loyalty + 1);

    // Rule 10/11: Greed vs world median money
    const sortedMoney = allNations.map(nn => nn.money || 0).sort((a, b) => a - b);
    const medianMoney = sortedMoney[Math.floor(sortedMoney.length / 2)] || 0;
    if ((n.money || 0) > medianMoney) t.Greed = this._clampTrait(t.Greed - 1);
    else                              t.Greed = this._clampTrait(t.Greed + 1);

    // Rule 12/13: Pride by military rank (top 25% = up, else down)
    const sortedMil = [...allNations].sort((a, b) => (b.militaryStrength || 0) - (a.militaryStrength || 0) || a.id.localeCompare(b.id));
    const rank = sortedMil.findIndex(nn => nn.id === id) + 1;
    const top25 = Math.ceil(sortedMil.length * 0.25);
    if (rank <= top25) t.Pride = this._clampTrait(t.Pride + 1);
    else               t.Pride = this._clampTrait(t.Pride - 1);

    // Rule 14: Prestige from recent sport win or motion pass (last 7 days)
    const sevenDaysAgo = world.clock() - 7 * 24 * 60 * 60 * 1000;
    const recentSportWin = (n._recentSeasonWinAt || 0) > sevenDaysAgo;
    const recentMotionPass = Object.values(world.state.motions || {})
      .some(m => m.proposerId === id && m.status === 'passed' && (m.passedAt || m.effectEndsAt || 0) > sevenDaysAgo);
    if (recentSportWin || recentMotionPass) t.Prestige = this._clampTrait(t.Prestige + 1);

    // Rule 15: Populism from happiness
    if ((n.happiness || 0) > 75) t.Populism = this._clampTrait(t.Populism + 1);

    // Rule 16/17: Cunning by spy count
    if ((n.militaryUnits?.spies || 0) === 0) t.Cunning = this._clampTrait(t.Cunning - 1);
    else                                      t.Cunning = this._clampTrait(t.Cunning + 1);

    // Final clamp pass (belt-and-suspenders)
    for (const key of TRAIT_KEYS) {
      t[key] = this._clampTrait(t[key]);
    }
  }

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

  _dominantTrait(world, id) {
    const t = world.state.accounts?.[id]?.aiTraits;
    if (!t) return 'Diplomacy';
    const CANONICAL_ORDER = ['Belligerence','Cunning','Diplomacy','Loyalty','Ambition','Greed','Pride','Paranoia','Populism','Prestige'];
    let best = CANONICAL_ORDER[0], bestVal = t[best] || 0;
    for (const key of CANONICAL_ORDER) {
      if ((t[key] || 0) > bestVal) { best = key; bestVal = t[key]; }
    }
    return best;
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
