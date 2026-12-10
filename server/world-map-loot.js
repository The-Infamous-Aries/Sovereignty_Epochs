'use strict';

/**
 * Map loot system: key/chest spawning per turn.
 *
 * Feature: dynamic-map-world-rework
 * Task 6.2
 */

/** Divisors for each loot type — lower divisor = higher spawn chance. */
const LOOT_TYPES = {
  key1:   10,
  key2:   250,
  key3:   500,
  key4:   1000,
  chest1: 50,
  chest2: 250,
  chest3: 1250,
  chest4: 6250,
};

/** A loot entry expires after this many game turns. */
const LOOT_EXPIRY_TURNS = 168;

/** Raw resources rolled for map spawns (Task 7.2 / Requirement 6). */
const RAW_RESOURCES = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];

/**
 * Mine improvement key per raw resource — the production improvements in
 * n.improvements (mirrors resource-system.js _productionImprovementKey).
 */
const MINE_IMPROVEMENT_KEYS = {
  steel: 'steelMill',
  bronze: 'bronzeSmelter',
  lead: 'leadRefinery',
  aluminum: 'aluminumSmelter',
  copper: 'copperRefinery',
  uranium: 'uraniumEnrichmentPlant',
  gasoline: 'gasolineRefinery',
};

class LootSystem {
  constructor() {
    this._lootCounter = 0;
  }

  /**
   * Compute spawn chance (0–100) for a loot type.
   *
   * @param {number} terrLevel  - floor(territories.length / 5)
   * @param {number} luck       - player luck skill value
   * @param {number} divisor    - per-type divisor from LOOT_TYPES
   * @returns {number}
   */
  computeChance(terrLevel, luck, divisor) {
    return Math.min(100, Math.max(0, (terrLevel * luck) / divisor));
  }

  /**
   * Mine_Stack for a mine count (Requirement 6.2):
   * 0 → 0, 1 → 10, ≥2 → 10·mc + 10 (mc=5 → 60).
   */
  mineStack(mineCount) {
    if (!mineCount || mineCount <= 0) return 0;
    if (mineCount === 1) return 10;
    return 10 * mineCount + 10;
  }

  /**
   * Raw resource spawn chance in percent (Requirement 6.3):
   * clamp((Mine_Stack + luck·terrLevel) / 100, 0, 100); 0 when mineCount = 0.
   */
  resourceChance(mineCount, luck, terrLevel) {
    if (!mineCount || mineCount <= 0) return 0;
    return Math.min(100, Math.max(0, (this.mineStack(mineCount) + luck * terrLevel) / 100));
  }

  /**
   * Raw resource spawn quantity (Requirement 6.4):
   * luck + Mine_Stack·terrLevel·roll, roll an integer in [1,5].
   */
  computeResourceQuantity(luck, mineStack, terrLevel, roll) {
    return luck + mineStack * terrLevel * roll;
  }

  /** Mine count for a raw resource from n.improvements (0 when absent). */
  mineCount(nation, resource) {
    const key = MINE_IMPROVEMENT_KEYS[resource];
    if (!key || !nation || !nation.improvements) return 0;
    return nation.improvements[key] || 0;
  }

  /**
   * Attempt to spawn loot for one nation on this turn.
   *
   * @param {object}   state        - game state (mutated: state.mapLoot)
   * @param {object}   r            - request context { nation, player }
   * @param {number}   currentTurn  - current game turn / day
   * @param {function} [rng]        - RNG returning [0,1); defaults to Math.random
   */
  spawnTurn(state, r, currentTurn, rng = Math.random) {
    const territories = Array.isArray(r?.nation?.territories) ? r.nation.territories : [];
    const terrLevel = Math.floor(territories.length / 5);
    const skillLuck = r.player?.getSkillValue?.('luck') ?? r.nation?.luck ?? 0;
    const equipLuck = Number(r.nation?.equipmentLuckBonus) || 0;
    const luck      = skillLuck + equipLuck;

    // Guard: loot is placed on the nation's own territories — none, no spawns.
    if (territories.length === 0) return;

    state.mapLoot = state.mapLoot || {};

    // Keys/chests (Requirement 5.7): never spawn at terrLevel 0 or luck 0.
    if (terrLevel > 0 && luck > 0) {
      for (const [type, divisor] of Object.entries(LOOT_TYPES)) {
        const chance = this.computeChance(terrLevel, luck, divisor);
        if (rng() * 100 < chance) {
          // Pick a random territory owned by this nation.
          const territoryKey = territories[Math.floor(rng() * territories.length)];
          const [xStr, yStr] = String(territoryKey).split(',');
          const x = Number(xStr);
          const y = Number(yStr);

          this._lootCounter += 1;
          const lootId = `loot_${type}_${r.nation.id}_${currentTurn}_${this._lootCounter}`;
          state.mapLoot[`${territoryKey}#${lootId}`] = {
            lootId,
            ownerId:      r.nation.id,
            territoryKey,
            type,
            category:     type.startsWith('key') ? 'key' : 'chest',
            resource:     null,
            quantity:     1,
            amount:       1,
            x: Number.isFinite(x) ? x : null,
            y: Number.isFinite(y) ? y : null,
            spawnTurn:    currentTurn,
          };
        }
      }
    }

    // Raw resources (Requirements 6.1–6.5): roll once per resource with
    // mineCount ≥ 1; at most one loot set per resource per turn (this loop).
    for (const resource of RAW_RESOURCES) {
      const mc = this.mineCount(r.nation, resource);
      if (mc < 1) continue;
      const chance = this.resourceChance(mc, luck, terrLevel);
      if (rng() * 100 < chance) {
        const roll = 1 + Math.floor(rng() * 5);
        const quantity = this.computeResourceQuantity(luck, this.mineStack(mc), terrLevel, roll);
        if (quantity <= 0) continue;

        const territoryKey = territories[Math.floor(rng() * territories.length)];
        const [xStr, yStr] = String(territoryKey).split(',');
        const x = Number(xStr);
        const y = Number(yStr);

        this._lootCounter += 1;
        const lootId = `loot_${resource}_${r.nation.id}_${currentTurn}_${this._lootCounter}`;
        state.mapLoot[`${territoryKey}#${lootId}`] = {
          lootId,
          ownerId:      r.nation.id,
          territoryKey,
          type:         resource,
          category:     'resource',
          resource,
          quantity,
          amount:       quantity,
          x: Number.isFinite(x) ? x : null,
          y: Number.isFinite(y) ? y : null,
          spawnTurn:    currentTurn,
        };
      }
    }
  }

  /**
   * Design-API alias for spawnTurn (Task 6.2): roll key/chest spawns for one
   * nation and place successes on its own territories in state.mapLoot.
   */
  runSpawnTurn(state, r, currentTurn, rng = Math.random) {
    return this.spawnTurn(state, r, currentTurn, rng);
  }

  /**
   * Locate a loot entry by lootId (map key, entry.lootId, or the
   * "<territoryKey>#<lootId>" composite key suffix).
   * @returns {{ key: string, entry: object } | null}
   */
  findLoot(state, lootId) {
    if (!state || !state.mapLoot || typeof lootId !== 'string' || !lootId) return null;
    if (state.mapLoot[lootId]) return { key: lootId, entry: state.mapLoot[lootId] };
    for (const [key, entry] of Object.entries(state.mapLoot)) {
      if (entry.lootId === lootId || key.endsWith(`#${lootId}`)) return { key, entry };
    }
    return null;
  }

  /**
   * Atomically claim loot for a nation (Requirements 5.4, 5.8, 6.8, 6.9,
   * 7.2–7.5). All validation happens before any mutation; grant is applied
   * before removal in one synchronous section, so a failure leaves both the
   * map and the inventory untouched.
   *
   * @param {object} state
   * @param {object} r        - request context { nation, player?, resourceSystem? }
   * @param {string} lootId
   * @returns {{ ok: true, loot: object } | { ok: false, reason: string }}
   */
  claim(state, r, lootId) {
    const nation = r?.nation;
    if (!nation || !state || !state.mapLoot) {
      return { ok: false, reason: 'loot is no longer available' };
    }

    const found = this.findLoot(state, lootId);
    if (!found) return { ok: false, reason: 'loot is no longer available' };
    const { key, entry } = found;

    const currentTurn = typeof state.day === 'number' ? state.day : 0;
    if (typeof entry.spawnTurn === 'number' &&
        entry.spawnTurn + LOOT_EXPIRY_TURNS < currentTurn) {
      return { ok: false, reason: 'loot is no longer available' };
    }

    const territory = entry.territoryKey && state.territories
      ? state.territories[entry.territoryKey]
      : null;
    if (!territory || territory.ownerId !== nation.id) {
      return { ok: false, reason: 'not your territory' };
    }

    const category = entry.category
      || (entry.type && entry.type.startsWith('key') ? 'key'
        : entry.type && entry.type.startsWith('chest') ? 'chest'
        : entry.resource || RAW_RESOURCES.includes(entry.type) ? 'resource'
        : null);

    if (category === 'key' || category === 'chest') {
      nation.equipment ||= {};
      const inventory = category === 'key'
        ? (nation.equipment.keys ||= {})
        : (nation.equipment.chests ||= {});
      inventory[entry.type] = (inventory[entry.type] || 0) + 1;
    } else if (category === 'resource' && entry.resource) {
      const quantity = entry.quantity ?? entry.amount ?? 0;
      if (r.resourceSystem?.addResource) {
        r.resourceSystem.addResource(nation, `${entry.resource}-raw`, quantity);
      } else {
        nation.resources ||= {};
        const current = nation.resources[entry.resource];
        if (typeof current === 'number') {
          nation.resources[entry.resource] = current + quantity;
        } else {
          nation.resources[entry.resource] = {
            ...(current || {}),
            raw: ((current && current.raw) || 0) + quantity,
          };
        }
      }
    } else {
      return { ok: false, reason: 'loot is no longer available' };
    }

    delete state.mapLoot[key];
    return { ok: true, loot: entry };
  }

  /** Design-API alias for claim. */
  claimLoot(state, r, lootId) {
    return this.claim(state, r, lootId);
  }

  /**
   * Remove all expired loot entries from state.
   *
   * Expired: entry.spawnTurn + LOOT_EXPIRY_TURNS < currentTurn
   * (entries where spawnTurn + 168 === currentTurn are still live)
   *
   * @param {object} state
   * @param {number} currentTurn
   */
  expireLoot(state, currentTurn) {
    if (!state.mapLoot) return;
    for (const lootId of Object.keys(state.mapLoot)) {
      const entry = state.mapLoot[lootId];
      if (entry.spawnTurn + LOOT_EXPIRY_TURNS < currentTurn) {
        delete state.mapLoot[lootId];
      }
    }
  }

  /**
   * Return all active loot entries that belong to a nation.
   *
   * @param {object} state
   * @param {string} nationId
   * @returns {{ id: string, ownerId: string, territoryKey: string, type: string, amount: number, spawnTurn: number }[]}
   */
  getLoot(state, nationId) {
    if (!state.mapLoot) return [];
    return Object.entries(state.mapLoot)
      .filter(([, entry]) => entry.ownerId === nationId)
      .map(([id, entry]) => ({ id, ...entry }));
  }
}

module.exports = { LootSystem, LOOT_TYPES, LOOT_EXPIRY_TURNS, RAW_RESOURCES, MINE_IMPROVEMENT_KEYS };
