'use strict';

/**
 * server/world-map.js — MapSystem
 *
 * Implements the sparse, unbounded world map with:
 *   - Ring-expansion to maintain the Empty_Claimable_Floor invariant
 *   - Claim / abandon with adjacency + block enforcement
 *   - Legacy 51×51 save migration
 *   - Serialization / restoration helpers
 *
 * Design doc: .kiro/specs/dynamic-map-world-rework/design.md
 * Tests:      tests/world-map.test.js
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const { ZoneSystem } = require('./world-zones.js');
const _zoneSys = new ZoneSystem();

const CHUNK       = 256;   // tiles generated per ring batch
const FLOOR_MIN   = 10_000;
const FLOOR_RATIO = 5;

// ─── Internal helpers ─────────────────────────────────────────────────────────

/** Count the number of owned tiles in state. */
function countOwned(state) {
  return Object.keys(state.territories).length;
}

/**
 * Grow the generated extent by exactly `chunk` new tile positions.
 * Tiles are added to one side of the axis-aligned rectangle on each call,
 * rotating North → East → South → West (nextSide 0–3).
 *
 * "Generated" count tracks HOW MANY coordinates fall inside the bounding
 * rectangle.  We never actually store claimable tiles as objects; the
 * count is maintained as:
 *
 *   generatedCount = area of [minX..maxX] × [minY..maxY]
 *
 * Wait — the design says generatedCount tracks generated tiles NOT as area
 * but as "generated coordinate count".  Because we can have sparse interiors
 * (the rectangle always starts at 0,0 and expands outward), the simpler and
 * correct model is:
 *
 *   generatedCount = (maxX - minX + 1) * (maxY - minY + 1)
 *
 * That is the number of distinct "x,y" positions within the generated bounds.
 * Tests use `state.mapExtent.generatedCount` as the total pool size.
 *
 * We expand one full row or column at a time, capped to avoid emitting more
 * than `budget` tiles at once (chunked in CHUNK units).
 */
function growRing(state, budget) {
  const e = state.mapExtent;

  // Handle the very first call: initialise the seed tile at (0,0).
  if (e.generatedCount === 0) {
    e.minX = 0; e.maxX = 0;
    e.minY = 0; e.maxY = 0;
    e.generatedCount = 1;
    budget -= 1;
    if (budget <= 0) return;
  }

  let emitted = 0;
  while (emitted < budget) {
    const side = e.nextSide;   // 0=N, 1=E, 2=S, 3=W

    // Determine how many new tiles the next expansion step would add.
    // N/S: a full new row  → (maxX - minX + 1) tiles wide
    // E/W: a full new col  → (maxY - minY + 1) tiles tall
    let rowTiles, colTiles;

    switch (side) {
      case 0: // North: minY -= 1  → adds (maxX-minX+1) new tiles
        rowTiles = e.maxX - e.minX + 1;
        if (emitted + rowTiles > budget) {
          // Partial row: add remaining budget as individual tiles stretching the row
          // But keeping the invariant that generatedCount == area of rect is simpler.
          // We'll add the full row even if it exceeds budget slightly to keep the
          // area invariant. The budget is a soft target.
          // Always emit the full row to keep generatedCount == area.
        }
        e.minY -= 1;
        e.generatedCount = (e.maxX - e.minX + 1) * (e.maxY - e.minY + 1);
        emitted += rowTiles;
        break;

      case 1: // East: maxX += 1  → adds (maxY-minY+1) new tiles
        colTiles = e.maxY - e.minY + 1;
        e.maxX += 1;
        e.generatedCount = (e.maxX - e.minX + 1) * (e.maxY - e.minY + 1);
        emitted += colTiles;
        break;

      case 2: // South: maxY += 1
        rowTiles = e.maxX - e.minX + 1;
        e.maxY += 1;
        e.generatedCount = (e.maxX - e.minX + 1) * (e.maxY - e.minY + 1);
        emitted += rowTiles;
        break;

      case 3: // West: minX -= 1
        colTiles = e.maxY - e.minY + 1;
        e.minX -= 1;
        e.generatedCount = (e.maxX - e.minX + 1) * (e.maxY - e.minY + 1);
        emitted += colTiles;
        break;
    }

    e.nextSide = (side + 1) % 4;

    // Break if we've hit or exceeded budget; the while condition catches exact.
    if (emitted >= budget) break;
  }
}

/**
 * Ensure the claimable pool has at least max(FLOOR_MIN, FLOOR_RATIO × claimed)
 * tiles.  Grows the generated extent in CHUNK-tile batches until satisfied.
 *
 * @param {object} state - world state containing territories and mapExtent.
 * @param {number} [claimedDelta=0] - anticipated +1 for a pending claim, so
 *   the floor is checked as if the claim has already occurred.
 */
function ensureFloor(state, claimedDelta = 0) {
  const claimed   = countOwned(state) + claimedDelta;
  const floor     = Math.max(FLOOR_MIN, FLOOR_RATIO * claimed);
  let   claimable = state.mapExtent.generatedCount - countOwned(state) - claimedDelta;

  while (claimable < floor) {
    const before = state.mapExtent.generatedCount;
    growRing(state, CHUNK);
    const after = state.mapExtent.generatedCount;

    if (after <= before) {
      // Should never happen with our algorithm, but guard against infinite loop.
      throw new MapGenerationError('Ring growth produced no new tiles');
    }

    claimable = state.mapExtent.generatedCount - countOwned(state) - claimedDelta;
  }
}

/** Snapshot only the fields that the claim path may mutate. */
function snapshot(state, nation) {
  return {
    territories:   JSON.parse(JSON.stringify(state.territories)),
    mapExtent:     Object.assign({}, state.mapExtent),
    mapBlocks:     nation.mapBlocks,
    nationTerritories: nation.territories.slice(),
    zoneQueue: Array.isArray(nation.zoneQueue) ? nation.zoneQueue.slice() : nation.zoneQueue,
    freeRelocation: nation.freeRelocation,
    freeRelocationGranted: nation.freeRelocationGranted,
  };
}

/** Restore from a claim-path snapshot. */
function restore(state, nation, snap) {
  state.territories = snap.territories;
  Object.assign(state.mapExtent, snap.mapExtent);
  nation.mapBlocks  = snap.mapBlocks;
  nation.territories = snap.nationTerritories;
  nation.zoneQueue = snap.zoneQueue;
  nation.freeRelocation = snap.freeRelocation;
  nation.freeRelocationGranted = snap.freeRelocationGranted;
}

// ─── Error class ──────────────────────────────────────────────────────────────

class MapGenerationError extends Error {
  constructor(msg) {
    super(msg);
    this.name = 'MapGenerationError';
  }
}

// ─── MapSystem ────────────────────────────────────────────────────────────────

class MapSystem {
  /**
   * Initialise a fresh world state with ≥ 10,000 claimable tiles.
   * Must be called before any claim.
   */
  initWorld(state) {
    // Reset extent to empty sentinel (identical to what makeWorld gives us).
    state.mapExtent = {
      minX: 0, minY: 0, maxX: -1, maxY: -1,
      generatedCount: 0,
      nextSide: 0,
    };
    // Clear any stray territories.
    state.territories = state.territories || {};

    ensureFloor(state);
  }

  // ─── claim ────────────────────────────────────────────────────────────────

  /**
   * Attempt to claim tile (x, y) for the nation in `r`.
   * Returns { ok: true } on success or { ok: false, reason: string }.
   */
  claim(world, r, x, y) {
    const state  = world.state;
    const nation = r.nation;
    const key    = `${x},${y}`;

    // ── Validation (no mutations yet) ────────────────────────────────────────

    // 1. Land-block check.
    if (nation.territories.length >= nation.mapBlocks) {
      return { ok: false, reason: 'Buy another land block first' };
    }

    // 2. Already-claimed check.
    if (state.territories[key] !== undefined) {
      return { ok: false, reason: 'Territory is already claimed' };
    }

    // 3. Adjacency check (skipped for the very first territory).
    if (nation.territories.length > 0) {
      const isAdj = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
        .some(([ax, ay]) => {
          const aKey = `${ax},${ay}`;
          const t = state.territories[aKey];
          return t && t.ownerId === nation.id;
        });
      if (!isAdj) {
        return { ok: false, reason: 'New territory must touch your nation' };
      }
    }

    // 4. Generated check — if the target is outside current bounds, we need
    //    to expand before claiming.  Snapshot so we can roll back on failure.
    const snap = snapshot(state, nation);

    try {
      // Ensure the floor will still hold after this claim.
      ensureFloor(state, 1);
    } catch (err) {
      restore(state, nation, snap);
      return { ok: false, reason: 'Claim could not be completed: map generation failed' };
    }

    // After ensureFloor, the target tile must be inside the bounds.
    if (!this.isGenerated(state, x, y)) {
      // Target was outside the generated area even after expansion; expand more.
      // This should not happen with ring growth from (0,0), but handle it.
      restore(state, nation, snap);
      return { ok: false, reason: 'Target tile is outside the generated world' };
    }

    // ── Apply the claim ──────────────────────────────────────────────────────

    // Zone from the front of the nation's Zone_Queue (Requirements 3.3, 9.8):
    // consume head, append Conservation, queue stays exactly 5. Nations
    // without an initialized queue are normalized to 5×Conservation first.
    const normalized = _zoneSys.normalizeQueue(
      Array.isArray(nation.zoneQueue) ? nation.zoneQueue : [],
    );
    const { zoneType: zone, newQueue } = _zoneSys.consumeQueue(normalized);
    nation.zoneQueue = newQueue;
    state.territories[key] = { ownerId: nation.id, zone, claimedTurn: state.day || 0 };
    nation.territories.push(key);

    // One-time free-relocation grant on first claim.
    if (nation.territories.length === 1 && !nation.freeRelocationGranted) {
      nation.freeRelocation = 1;
      nation.freeRelocationGranted = true;
    }

    return { ok: true };
  }

  // ─── abandon ──────────────────────────────────────────────────────────────

  /**
   * Release tile (x, y) back to the claimable pool.
   * Returns { ok: true } or { ok: false, reason }.
   */
  abandon(world, r, x, y) {
    const state  = world.state;
    const nation = r.nation;
    const key    = `${x},${y}`;

    const tile = state.territories[key];
    if (!tile || tile.ownerId !== nation.id) {
      return { ok: false, reason: 'You do not own that territory' };
    }

    // Remove from sparse map and nation array.
    delete state.territories[key];
    const idx = nation.territories.indexOf(key);
    if (idx !== -1) nation.territories.splice(idx, 1);

    // Floor check after abandon (should always pass, but be safe).
    try { ensureFloor(state); } catch (_) { /* abandon cannot fail */ }

    return { ok: true };
  }

  // ─── isGenerated ──────────────────────────────────────────────────────────

  /**
   * Returns true if (x, y) falls inside the generated bounds.
   * Never allocates any storage.
   */
  isGenerated(state, x, y) {
    const e = state.mapExtent;
    if (e.generatedCount === 0) return false;
    return x >= e.minX && x <= e.maxX && y >= e.minY && y <= e.maxY;
  }

  // ─── claimableCount ───────────────────────────────────────────────────────

  claimableCount(state) {
    return state.mapExtent.generatedCount - countOwned(state);
  }

  // ─── getStats ─────────────────────────────────────────────────────────────

  getStats(state) {
    const claimed   = countOwned(state);
    const total     = state.mapExtent.generatedCount;
    const claimable = total - claimed;
    return { claimed, claimable, total };
  }

  // ─── serializeState / restoreState ────────────────────────────────────────

  serializeState(state) {
    return JSON.parse(JSON.stringify({
      territories: state.territories,
      mapExtent:   state.mapExtent,
    }));
  }

  restoreState(saved) {
    return JSON.parse(JSON.stringify(saved));
  }

  // ─── migrateLegacySave ────────────────────────────────────────────────────

  /**
   * Migrate a legacy 51×51 save into the sparse-map state.
   * Idempotent: a second call on an already-migrated state is a no-op.
   *
   * @param {object} world     - world object (unused here but kept for API compat)
   * @param {object} state     - world state to mutate
   * @param {object} legacySave - { territories: {"x,y": nationId}, nations: {...} }
   * @returns {Array} migration report
   */
  migrateLegacySave(world, state, legacySave) {
    // Idempotence guard.
    if (state.mapMigration && state.mapMigration.version) {
      return (state.mapMigration.report) || [];
    }

    const report = [];

    // ── Migrate territory entries ────────────────────────────────────────────
    for (const [key, ownerId] of Object.entries(legacySave.territories || {})) {
      state.territories[key] = {
        ownerId,
        zone: 'Conservation',
        claimedTurn: 0,
      };
      report.push({ key, ownerId, action: 'migrated' });
    }

    // ── Update mapExtent to cover all migrated tiles ──────────────────────────
    const keys = Object.keys(state.territories);
    if (keys.length > 0) {
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;

      for (const k of keys) {
        const [kx, ky] = k.split(',').map(Number);
        if (kx < minX) minX = kx;
        if (kx > maxX) maxX = kx;
        if (ky < minY) minY = ky;
        if (ky > maxY) maxY = ky;
      }

      // Initialize mapExtent if it doesn't exist.
      state.mapExtent = state.mapExtent || { minX: 0, minY: 0, maxX: 0, maxY: 0, generatedCount: 0, nextSide: 0 };

      // Set bounds at least as wide as the legacy territory footprint.
      state.mapExtent.minX = minX;
      state.mapExtent.maxX = maxX;
      state.mapExtent.minY = minY;
      state.mapExtent.maxY = maxY;
      state.mapExtent.generatedCount = (maxX - minX + 1) * (maxY - minY + 1);
      state.mapExtent.nextSide = state.mapExtent.nextSide || 0;
    } else {
      // No territories - initialize empty mapExtent
      state.mapExtent = state.mapExtent || { minX: 0, minY: 0, maxX: 0, maxY: 0, generatedCount: 0, nextSide: 0 };
    }

    // ── Initialise nation map fields ─────────────────────────────────────────
    const targetNations = state.nations || legacySave.nations || {};
    for (const nation of Object.values(targetNations)) {
      // Five-slot Conservation queue.
      if (!Array.isArray(nation.zoneQueue) || nation.zoneQueue.length === 0) {
        nation.zoneQueue = ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'];
      }
      if (!nation.zonePending) nation.zonePending = {};
      nation.freeRelocation = 0;
      nation.freeRelocationGranted = false;
    }

    // ── Expand to satisfy the floor ──────────────────────────────────────────
    ensureFloor(state);

    // ── Stamp migration metadata ─────────────────────────────────────────────
    state.mapMigration = {
      version:     1,
      migratedAt:  Date.now(),
      report,
    };

    return report;
  }

  // ─── ensureFloor (exposed for external callers / tests) ───────────────────

  ensureFloor(state, claimedDelta = 0) {
    ensureFloor(state, claimedDelta);
  }
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = { MapSystem, MapGenerationError };
