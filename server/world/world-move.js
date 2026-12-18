'use strict';

/**
 * server/world-move.js — MoveSystem
 *
 * Implements the relocate() operation (Property 10 / Requirements 8.1–8.8).
 * A nation can "move" its entire territory footprint to a single new tile by:
 *   - paying with a free-relocation token (nation.freeRelocation) or a
 *     move-token (nation.tokens),
 *   - abandoning ALL current territories and their loot,
 *   - claiming a fresh tile whose zone is taken from the head of the zone queue.
 *
 * Design doc: .kiro/specs/dynamic-map-world-rework/design.md
 * Tests:      tests/world-move.test.js
 */

const { ZoneSystem } = require('./world-zones.js');
const { MapSystem }  = require('./world-map.js');

const _zoneSys = new ZoneSystem();
const _mapSys  = new MapSystem();

// ─── MoveSystem ───────────────────────────────────────────────────────────────

class MoveSystem {

  /**
   * Relocate the nation on `r` to tile (targetX, targetY).
   *
   * Validation (all checked before any mutation):
   *   1. Target tile must be unclaimed.
   *   2. Nation must have freeRelocation ≥ 1 OR tokens ≥ 1.
   *
   * Transaction (atomic; all steps or none):
   *   1. Remove all territories from state.territories owned by this nation.
   *   2. Remove all state.mapLoot entries where ownerId === nation.id.
   *   3. Reset nation.territories to [].
   *   4. Deduct cost: freeRelocation if available, otherwise tokens.
   *   5. Pop zone queue head via ZoneSystem.consumeQueue.
   *   6. Write new tile into state.territories with the consumed zone.
   *   7. Push targetKey onto nation.territories.
   *   8. Run ensureFloor to maintain the claimable pool invariant.
   *
   * @param {object} world   - world object (world.state, world._mapSys optional)
   * @param {object} r       - rules context with r.nation
   * @param {number} targetX - integer X coordinate of destination tile
   * @param {number} targetY - integer Y coordinate of destination tile
   * @returns {{ ok: true } | { ok: false, reason: string }}
   */
  relocate(world, r, targetX, targetY) {
    const state  = world.state;
    const nation = r.nation;
    const targetKey = `${targetX},${targetY}`;

    // ── Validation ───────────────────────────────────────────────────────────

    // 1. Target must be unclaimed.
    if (state.territories[targetKey] !== undefined) {
      return { ok: false, reason: 'Territory is already claimed' };
    }

    // 2. Payment check.
    const hasFreeMove = nation.freeRelocation >= 1;
    const hasToken    = nation.tokens >= 1;
    if (!hasFreeMove && !hasToken) {
      return { ok: false, reason: 'Insufficient Move Tokens' };
    }

    // ── Transaction ──────────────────────────────────────────────────────────

    // 1. Remove all owned territories from state.territories.
    const nationId = nation.id;
    for (const key of nation.territories) {
      delete state.territories[key];
    }

    // 2. Remove all map-loot belonging to this nation.
    if (state.mapLoot) {
      for (const [lootId, loot] of Object.entries(state.mapLoot)) {
        if (loot.ownerId === nationId) {
          delete state.mapLoot[lootId];
        }
      }
    }

    // 3. Reset nation territory list.
    nation.territories = [];

    // 4. Deduct cost.
    if (hasFreeMove) {
      nation.freeRelocation -= 1;
    } else {
      nation.tokens -= 1;
    }

    // 5–6. Consume queue head; assign zone to new tile.
    const { zoneType, newQueue } = _zoneSys.consumeQueue(nation.zoneQueue);
    nation.zoneQueue = newQueue;

    state.territories[targetKey] = {
      ownerId:     nationId,
      zone:        zoneType,
      claimedTurn: state.day || 0,
    };

    // 7. Record the new territory.
    nation.territories = [targetKey];

    // 8. Maintain the claimable floor.
    try {
      (world._mapSys || _mapSys).ensureFloor(state);
    } catch (_) {
      // Floor maintenance failure is non-fatal for the move itself.
    }

    return { ok: true };
  }
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = { MoveSystem };
