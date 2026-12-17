'use strict';

/**
 * server/world-zones.js — ZoneSystem
 *
 * Manages territory zone types, the 5-slot zone queue, and
 * zone share / modifier calculations.
 *
 * Design doc: .kiro/specs/dynamic-map-world-rework/design.md
 * Tests:      tests/world-zones.test.js
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const VALID_ZONE_TYPES = new Set([
  'Industrial',
  'Residential',
  'Commercial',
  'Military',
  'Conservation',
]);

const ALL_ZONE_TYPES = ['Industrial', 'Residential', 'Commercial', 'Military', 'Conservation'];

// ─── ZoneSystem ───────────────────────────────────────────────────────────────

class ZoneSystem {

  // ─── Queue operations ────────────────────────────────────────────────────

  /**
   * Returns a fresh 5-slot queue filled with Conservation.
   * @returns {string[]}
   */
  initQueue() {
    return ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'];
  }

  /**
   * Consume the head of the queue.
   * Returns { zoneType: string, newQueue: string[] } where newQueue is always
   * 5 slots (remaining slots shifted left, Conservation appended at tail).
   * Does NOT mutate the input queue.
   *
   * @param {string[]} queue
   * @returns {{ zoneType: string, newQueue: string[] }}
   */
  consumeQueue(queue) {
    const zoneType = queue[0];
    const newQueue = [...queue.slice(1), 'Conservation'];
    return { zoneType, newQueue };
  }

  /**
   * Return a new queue with slot[index] replaced by zoneType.
   * Throws if zoneType is invalid. Does NOT mutate the input queue.
   *
   * @param {string[]} queue
   * @param {number}   index
   * @param {string}   zoneType
   * @returns {string[]}
   */
  editQueueSlot(queue, index, zoneType) {
    if (!VALID_ZONE_TYPES.has(zoneType)) {
      throw new Error(`Invalid zone type: '${zoneType}'`);
    }
    const newQueue = [...queue];
    newQueue[index] = zoneType;
    return newQueue;
  }

  /**
   * Ensure a queue has exactly 5 slots.
   * Short queues are backfilled with Conservation; long queues are truncated.
   * Does NOT mutate the input.
   *
   * @param {string[]} queue
   * @returns {string[]}
   */
  normalizeQueue(queue) {
    const result = queue.slice(0, 5);
    while (result.length < 5) {
      result.push('Conservation');
    }
    return result;
  }

  /**
   * Serialize a queue to a JSON string.
   * @param {string[]} queue
   * @returns {string}
   */
  serializeQueue(queue) {
    return JSON.stringify(queue);
  }

  /**
   * Deserialize a JSON string back to a queue array.
   * @param {string} serialized
   * @returns {string[]}
   */
  deserializeQueue(serialized) {
    return JSON.parse(serialized);
  }

  // ─── Zone staging ────────────────────────────────────────────────────────

  /**
   * Stage a zone change in nation.zonePending WITHOUT immediately writing to
   * state.territories. Rejects invalid zone types.
   *
   * @param {object} state
   * @param {string} nationId
   * @param {string} key       - 'x,y' territory key
   * @param {string} zoneType
   * @returns {{ ok: false, reason: string } | undefined}
   */
  setZone(state, nationId, key, zoneType) {
    if (!VALID_ZONE_TYPES.has(zoneType)) {
      return { ok: false, reason: `Invalid zone type: '${zoneType}'` };
    }
    const nation = state && state.nations ? state.nations[nationId] : null;
    if (!nation) {
      return { ok: false, reason: `Unknown nation: '${nationId}'` };
    }
    nation.zonePending ||= {};
    nation.zonePending[key] = zoneType;
  }

  /**
   * Alias for setZone — stages a zone change without applying immediately.
   *
   * @param {object} state
   * @param {string} nationId
   * @param {string} key
   * @param {string} zoneType
   * @returns {{ ok: false, reason: string } | undefined}
   */
  setPendingZone(state, nationId, key, zoneType) {
    return this.setZone(state, nationId, key, zoneType);
  }

  /**
   * Flush all pending zone changes into state.territories and clear the
   * pending map.
   *
   * @param {object} state
   * @param {string} nationId
   */
  applyPendingZones(state, nationId) {
    const resolved = this._resolveNation(state, nationId);
    if (!resolved) return;
    const nation = resolved;
    nation.zonePending ||= {};
    for (const [key, zoneType] of Object.entries(nation.zonePending)) {
      if (state.territories && state.territories[key]) {
        state.territories[key].zone = zoneType;
      }
    }
    nation.zonePending = {};
  }

  // ─── Zone queries ────────────────────────────────────────────────────────

  _resolveNation(state, nationOrId) {
    if (nationOrId && typeof nationOrId === 'object') return nationOrId;
    return (state && state.nations) ? state.nations[nationOrId] || null : null;
  }

  /**
   * Final turn stage (Task 4.2): flush staged zone changes onto the sparse
   * territory map, clear zonePending, then apply boost/penalty multipliers
   * to the already-computed nation stats. Runs at the very end of
   * processTurn, after every other stat calculation, so a change staged
   * during turn T only affects modifiers from turn T+1 onward.
   *
   * @param {object} state  - world state (state.territories mutated)
   * @param {object|string} nationOrId - live nation object or nation id
   * @returns {object|null} the applied modifier map, or null if no nation
   */
  applyStagedModifiers(state, nationOrId) {
    const nation = this._resolveNation(state, nationOrId);
    if (!nation) return null;

    this.applyPendingZones(state, nation);
    const zoneModifiers = this.getModifiers(state, nation);
    nation.zoneModifiers = zoneModifiers;

    const { applyZoneModifiers } = require('./world-zone-modifiers.js');
    applyZoneModifiers(state, nation, zoneModifiers);
    return zoneModifiers;
  }

  /**
   * Return the current effective zone for a territory, or null if absent.
   *
   * @param {object} state
   * @param {string} key
   * @returns {string|null}
   */
  getZone(state, key) {
    return (state.territories[key] && state.territories[key].zone) ?? null;
  }

  /**
   * Compute the percentage share of each zone type among territories owned
   * by nationId.  Values are truncated to 2 decimal places via
   *   Math.trunc((count / total) * 10000) / 100
   *
   * Returns all 5 zone types as keys; a 0-territory nation returns all zeros.
   *
   * @param {object} state
   * @param {string} nationId
   * @returns {{ Industrial: number, Residential: number, Commercial: number, Military: number, Conservation: number }}
   */
  computeShares(state, nationId) {
    const nation = this._resolveNation(state, nationId);
    const result = {};
    for (const type of ALL_ZONE_TYPES) result[type] = 0;

    if (!nation) return result;
    const ownedKeys = Array.isArray(nation.territories) ? nation.territories : [];
    const total = ownedKeys.length;
    if (total === 0) return result;

    const counts = {};
    for (const type of ALL_ZONE_TYPES) counts[type] = 0;

    for (const key of ownedKeys) {
      const tile = state.territories ? state.territories[key] : null;
      if (tile && VALID_ZONE_TYPES.has(tile.zone)) {
        counts[tile.zone] = (counts[tile.zone] || 0) + 1;
      }
    }

    for (const type of ALL_ZONE_TYPES) {
      result[type] = Math.trunc((counts[type] / total) * 10000) / 100;
    }

    return result;
  }

  /**
   * Cap (baseline) territories per zone type before per-territory effects scale.
   *   cap = floor(totalTerritories * 0.20)
   * The first `cap` territories of each zone type are baseline (no bonus/penalty);
   * every territory past cap scales that zone's effects.
   *
   * @param {number} totalTerritories
   * @returns {number}
   */
  capPerZone(totalTerritories) {
    return Math.floor(totalTerritories * 0.20);
  }

  /**
   * Count territories per zone type for a nation.
   * @param {object} state
   * @param {string} nationId
   * @returns {{ Industrial: number, Residential: number, Commercial: number, Military: number, Conservation: number, total: number }}
   */
  computeCounts(state, nationId) {
    const nation = this._resolveNation(state, nationId);
    const result = { total: 0 };
    for (const type of ALL_ZONE_TYPES) result[type] = 0;

    if (!nation || !Array.isArray(nation.territories)) return result;

    const ownedKeys = nation.territories;
    let total = 0;
    for (const key of ownedKeys) {
      const tile = state.territories && state.territories[key];
      if (tile && ALL_ZONE_TYPES.includes(tile.zone)) {
        result[tile.zone] = (result[tile.zone] || 0) + 1;
        total++;
      }
    }
    result.total = total;
    return result;
  }

  /**
   * Map each zone type to 'boost', 'neutral', or 'penalty' based on its share.
   *   share > 30  → 'boost'
   *   share < 10  → 'penalty'
   *   [10, 30]    → 'neutral'
   *
   * With shares summing to 100%, a share > 30% can hold for at most 3 zones
   * simultaneously (4 × 31% = 124% > 100%), so boosts naturally cap at 3 zones.
   * Boundaries: exactly 30% and exactly 10% are neutral.
   *
   * A 0-territory nation returns all 'neutral'.
   *
   * @param {object} state
   * @param {string} nationId
   * @returns {{ Industrial: string, Residential: string, Commercial: string, Military: string, Conservation: string }}
   */
  getModifiers(state, nationId) {
    const nation = this._resolveNation(state, nationId);
    const result = {};

    if (!nation || !Array.isArray(nation.territories) || nation.territories.length === 0) {
      for (const type of ALL_ZONE_TYPES) result[type] = 'neutral';
      return result;
    }

    const shares = this.computeShares(state, nationId);

    for (const type of ALL_ZONE_TYPES) {
      const share = shares[type];
      if (share > 30) {
        result[type] = 'boost';
      } else if (share < 10) {
        result[type] = 'penalty';
      } else {
        result[type] = 'neutral';
      }
    }

    return result;
  }
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = { ZoneSystem };
