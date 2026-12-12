"use strict";

/**
 * server/admin-system.js
 * Admin, Moderation & Bug Reporting System — foundation module.
 *
 * Contains the AdminManager class skeleton plus all PURE (stateless) logic:
 * permission math, the VIOLATIONS tier table, Active_Points decay computation,
 * grant validation, IP hashing, and whitelisted path resolution.
 *
 * Stateful methods are stubs; they are implemented in later tasks (2.x / 4.x).
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const DAY_MS = 86400000;

/** Maximum file size readable through the sandbox API (1 MB). */
const MAX_FILE_BYTES = 1024 * 1024;
/** Maximum number of entries returned by the file list API. */
const MAX_FILE_LIST = 5000;

/** Whitelisted directories the Exterminator sandbox may read. */
const WHITELISTED_DIRS = ["server", "systems", "core", "ui"];

/**
 * HTTP-mapped error. server.js wrappers catch HttpError and respond with
 * `err.status` / `err.message`; any other thrown error maps to 500.
 */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

/**
 * Moderation tier table.
 *
 * Levels are numeric 1–5 where 1 = highest privilege; `maxLevel` is the
 * numeric admin level an actor must be AT OR BELOW to apply the tier
 * (e.g. warn tiers: level <= 4; suspend/game_restrict: level <= 3;
 * ban: level <= 2).
 */
const VIOLATIONS = {
  warn_minor: {
    tier: 1,
    points: 1,
    decayAfterMs: 30 * DAY_MS,
    maxLevel: 4,
    requiresDurationDays: false,
  },
  warn_major: {
    tier: 2,
    points: 2,
    decayAfterMs: 60 * DAY_MS,
    maxLevel: 4,
    requiresDurationDays: false,
  },
  chat_mute: {
    tier: 3,
    points: 3,
    decayAfterMs: 60 * DAY_MS,
    maxLevel: 4,
    requiresDurationDays: true,
  },
  forum_mute: {
    tier: 3,
    points: 3,
    decayAfterMs: 60 * DAY_MS,
    maxLevel: 4,
    requiresDurationDays: true,
  },
  game_restrict: {
    tier: 4,
    points: 4,
    decayAfterMs: 90 * DAY_MS,
    maxLevel: 3,
    requiresDurationDays: true,
  },
  suspend: {
    tier: 5,
    points: 5,
    decayAfterMs: 90 * DAY_MS,
    maxLevel: 3,
    requiresDurationDays: true,
  },
  ban: {
    tier: 6,
    points: 99,
    decayAfterMs: null, // never decays
    maxLevel: 2, // L1–L2 only
    requiresDurationDays: false,
  },
};

/** Valid grant types for the auditable grant system. */
const GRANT_TYPES = ["currency", "resource", "military", "tokens", "eliteDays"];

/** Moderation reversal actions (unmute/unsuspend/unban) — level <= 3. */
const REVERSAL_ACTIONS = new Set(["unmute", "unsuspend", "unban"]);

/** Valid admin levels (1 = Owner … 5 = Karen). */
const LEVELS = {
  1: "Owner",
  2: "Watcher",
  3: "Exterminator",
  4: "Proof_Reader",
  5: "Karen",
};

// ---------------------------------------------------------------------------
// Pure helpers (no `this`, no world state)
// ---------------------------------------------------------------------------

/** Returns the account's admin level; 0 = not an admin, 5 = Karen (no perms). */
function getAdminLevel(account) {
  return (account && account.adminLevel) || 0;
}

/** True when the level is a functioning admin/mod (1–4). L5 Karen and 0 are excluded. */
function isAdminOrMod(level) {
  return level >= 1 && level <= 4;
}

/**
 * Role assignment permission. Lower numeric level = more privilege; the
 * assigner must be strictly MORE privileged (numerically smaller) than the
 * target level.
 *   - L1 can assign levels 2–5
 *   - L2 can assign levels 3–5
 *   - L3+ cannot assign
 */
function canAssign(callerLevel, targetLevel) {
  if (
    !Number.isInteger(callerLevel) ||
    !Number.isInteger(targetLevel) ||
    callerLevel < 1 ||
    callerLevel > 2 ||
    targetLevel < 2 ||
    targetLevel > 5
  ) {
    return false;
  }
  return callerLevel < targetLevel;
}

/**
 * Whether `callerLevel` may apply the moderation `action`.
 *   - ban: level 1 or 2
 *   - suspend / game_restrict: level <= 3
 *   - warn_minor / warn_major / chat_mute / forum_mute: level <= 4
 *   - reversal actions (unmute/unsuspend/unban): level <= 3
 */
function canModerate(callerLevel, action) {
  if (!Number.isInteger(callerLevel) || callerLevel < 1 || callerLevel > 4) {
    return false;
  }
  if (REVERSAL_ACTIONS.has(action)) {
    return callerLevel <= 3;
  }
  const v = VIOLATIONS[action];
  if (!v) return false;
  return callerLevel <= v.maxLevel;
}

/**
 * Validates and normalizes a grant request body.
 * Throws HttpError(400, …) on the first failure; returns a normalized
 * object { targetId, grantType, amount, itemKey, reason } on success.
 */
function validateGrantInput({ targetId, grantType, amount, itemKey, reason }) {
  if (targetId === undefined || targetId === null || String(targetId).trim() === "") {
    throw new HttpError(400, "targetId is required");
  }
  if (!GRANT_TYPES.includes(grantType)) {
    throw new HttpError(
      400,
      `grantType must be one of: ${GRANT_TYPES.join(", ")}`
    );
  }
  const amt = Number(amount);
  if (!Number.isInteger(amt) || amt < 1 || amt > 1000000000) {
    throw new HttpError(400, "amount must be an integer between 1 and 1,000,000,000");
  }
  if ((grantType === "resource" || grantType === "military") &&
      (typeof itemKey !== "string" || itemKey.trim() === "")) {
    throw new HttpError(400, `itemKey is required for grantType "${grantType}"`);
  }
  const trimmedReason = typeof reason === "string" ? reason.trim() : "";
  if (trimmedReason.length < 5) {
    throw new HttpError(400, "reason must be at least 5 characters");
  }
  return {
    targetId,
    grantType,
    amount: amt,
    itemKey: typeof itemKey === "string" ? itemKey.trim() : null,
    reason: trimmedReason,
  };
}

/**
 * Active_Points: sum of points over records that have not decayed.
 * A record is active when decayAfterMs is null (never decays) or
 * timestamp + decayAfterMs > now.
 */
function activePoints(records, now) {
  if (!Array.isArray(records)) return 0;
  let sum = 0;
  for (const rec of records) {
    if (!rec || typeof rec.points !== "number") continue;
    if (rec.decayAfterMs === null || rec.decayAfterMs === undefined) {
      sum += rec.points;
    } else if (rec.timestamp + rec.decayAfterMs > now) {
      sum += rec.points;
    }
  }
  return Math.max(0, Math.trunc(sum));
}

/**
 * Derived tier from Active_Points:
 *   0 → 0, 1 → 1, 2 → 2, 3 → 3, 4 → 4, 5–98 → 5, >= 99 → 6
 */
function derivedTier(points) {
  const p = Math.max(0, Math.trunc(points || 0));
  if (p === 0) return 0;
  if (p <= 4) return p;
  if (p >= 99) return 6;
  return 5;
}

/** SHA-256 hex digest of an IP string (never store cleartext in flags). */
function hashIp(ip) {
  return crypto.createHash("sha256").update(String(ip)).digest("hex");
}

/**
 * Resolves `requestedPath` inside `root`, restricted to the whitelisted
 * directories (server/, systems/, core/, ui/). Rejects `..` traversal,
 * absolute paths outside root, and any path outside the whitelist with
 * HttpError(400, 'Path traversal not permitted'). Returns the resolved
 * absolute path on success.
 */
function resolveWhitelisted(requestedPath, root) {
  if (typeof requestedPath !== "string" || requestedPath === "") {
    throw new HttpError(400, "Path traversal not permitted");
  }
  const rootResolved = path.resolve(root);
  const resolved = path.resolve(rootResolved, requestedPath);

  // Must stay within root.
  if (resolved !== rootResolved && !resolved.startsWith(rootResolved + path.sep)) {
    throw new HttpError(400, "Path traversal not permitted");
  }

  // Must land inside one of the whitelisted directories.
  const ok = WHITELISTED_DIRS.some((dir) => {
    const dirRoot = path.join(rootResolved, dir);
    return resolved === dirRoot || resolved.startsWith(dirRoot + path.sep);
  });
  if (!ok) {
    throw new HttpError(400, "Path traversal not permitted");
  }
  return resolved;
}

// ---------------------------------------------------------------------------
// AdminManager
// ---------------------------------------------------------------------------

class AdminManager {
  /**
   * @param {object} world  the game world (state, rules, transact, viewMgr)
   * @param {object} [opts]
   * @param {string} [opts.root] workspace root used for sandbox path resolution
   */
  constructor(world, opts) {
    this.world = world;
    this.root = (opts && opts.root) || process.cwd();
    this.ipLog = new Map(); // Map<ip, Array<{accountId, eventType, at}>>
  }

  // ---- Stateful method stubs (implemented in tasks 2.x / 4.x) -----------

  /** Throws when world.state (or its admin collections) is missing (Req 4.5). */
  requireState() {
    const st = this.world && this.world.state;
    if (!st || !st.accounts) {
      throw new Error("admin state not restored");
    }
    if (!Array.isArray(st.moderationHistory)) st.moderationHistory = [];
    if (!Array.isArray(st.bugReports)) st.bugReports = [];
    if (!Array.isArray(st.multiAccountFlags)) st.multiAccountFlags = [];
  }

  /** True when caller level is 1–3 (L1–L3: full tool access incl. bug/karen-adjacent tools). */
  _isL1toL3(callerId) {
    const caller = this.world.state.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    const lvl = getAdminLevel(caller);
    if (lvl < 1 || lvl > 3) throw new HttpError(403, "Admin required");
    return caller;
  }

  /** True when caller level is 1–2 (L1/L2 only: flags, karen). */
  _isL1toL2(callerId) {
    const caller = this.world.state.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    const lvl = getAdminLevel(caller);
    if (lvl < 1 || lvl > 2) throw new HttpError(403, "Admin required");
    return caller;
  }

  /**
   * Resolves a target across accounts and rules.
   * Order: account id → username (case-insensitive) → nation name/id in rules.
   * Returns { account, nation } (either may be null) or throws 404.
   */
  resolveTarget(target) {
    const st = this.world.state;
    const key = String(target == null ? "" : target).trim();
    if (key === "") throw new HttpError(404, "Target nation not found");

    // 1. Direct account id.
    if (st.accounts[key]) return this._targetFromAccount(st.accounts[key]);

    // 2. Username (case-insensitive).
    const lower = key.toLowerCase();
    for (const id of Object.keys(st.accounts)) {
      const acct = st.accounts[id];
      if (acct && typeof acct.username === "string" &&
          acct.username.toLowerCase() === lower) {
        return this._targetFromAccount(acct);
      }
    }

    // 3. Nation name or id via live rules.
    for (const r of this.world.rules.values()) {
      if (!r || !r.nation) continue;
      const n = r.nation;
      if (n.id === key ||
          (typeof n.name === "string" && n.name.toLowerCase() === lower)) {
        return { account: st.accounts[n.id] || null, nation: n };
      }
    }

    throw new HttpError(404, "Target nation not found");
  }

  _targetFromAccount(acct) {
    const r = this.world.rules.get(acct.id);
    return { account: acct, nation: (r && r.nation) || null };
  }

  /** Lazy expiry (Req 6.11): clear expired moderation flags on a live nation. */
  clearExpired(n, now) {
    if (!n) return;
    if (n.suspended && n.suspendedUntil != null && n.suspendedUntil < now) {
      n.suspended = false;
      n.suspendedUntil = null;
    }
    if (n.mutedChat && n.mutedChat < now) n.mutedChat = null;
    if (n.mutedForum && n.mutedForum < now) n.mutedForum = null;
    if (n.gameRestricted && n.gameRestricted < now) n.gameRestricted = null;
  }

  /** Role names by numeric level. */
  static ROLE_NAMES = { 2: "watcher", 3: "exterminator", 4: "proofReader", 5: "karen" };

  /**
   * Assign an admin level to a target account (and mirror to the live nation).
   * L1 can assign 2–5; L2 can assign 3–5; L3+ cannot assign.
   */
  async setRole(callerId, { targetId, level } = {}) {
    this.requireState();
    const st = this.world.state;

    const caller = st.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    const callerLevel = getAdminLevel(caller);
    if (!isAdminOrMod(callerLevel) || callerLevel > 2) {
      throw new HttpError(403, "Insufficient permission");
    }

    const lvl = Number(level);
    if (!Number.isInteger(lvl) || lvl < 2 || lvl > 5) {
      throw new HttpError(400, "Invalid level");
    }
    if (!canAssign(callerLevel, lvl)) {
      throw new HttpError(403, "Cannot assign a level at or above your own");
    }

    const { account } = this.resolveTarget(targetId);
    if (!account) throw new HttpError(404, "Target account not found");

    const role = AdminManager.ROLE_NAMES[lvl];

    this.world.transact(() => {
      account.adminLevel = lvl;
      account.role = role;

      const r = this.world.rules.get(account.id);
      if (r && r.nation) {
        r.nation.adminLevel = lvl;
        r.nation.role = role;
      }

      // Sync Elite status with new admin level
      const eliteSystem = this.world.marketMgr && this.world.marketMgr.elite;
      if (eliteSystem) {
        syncAdminElite(account, lvl, eliteSystem, Date.now());
      }

      st.moderationHistory.push({
        id: crypto.randomUUID(),
        action: "role_grant",
        targetId: account.id,
        targetUsername: account.username,
        targetName: account.username,
        adminId: callerId,
        adminName: caller.username,
        moderator: caller.username,
        moderatorId: callerId,
        newLevel: lvl,
        reason: "role assignment",
        points: 0,
        decayAfterMs: null,
        durationMs: null,
        timestamp: Date.now(),
      });
      if (st.moderationHistory.length > 500) {
        st.moderationHistory = st.moderationHistory.slice(-500);
      }
    });

    return { ok: true, targetId: account.id, adminLevel: lvl, role };
  }

  /**
   * Apply a moderation action (violation tier or reversal) to a target.
   * Violations append a decay-tracked history record and set live nation
   * effects; reversals clear them. Reversals require level <= 3.
   */
  async moderate(callerId, { target, action, reason, durationDays } = {}) {
    this.requireState();
    const st = this.world.state;

    const caller = st.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    const callerLevel = getAdminLevel(caller);
    if (!isAdminOrMod(callerLevel)) throw new HttpError(403, "Admin required");

    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if (trimmedReason.length < 5) {
      throw new HttpError(400, "Reason must be at least 5 characters");
    }

    const isViolation = Object.prototype.hasOwnProperty.call(VIOLATIONS, action);
    const isReversal = REVERSAL_ACTIONS.has(action);
    if (!isViolation && !isReversal) {
      throw new HttpError(400, "Invalid action");
    }

    if (!canModerate(callerLevel, action)) {
      throw new HttpError(403, "Insufficient permission for this action");
    }

    let durationMs = null;
    if (isViolation && VIOLATIONS[action].requiresDurationDays) {
      const d = Number(durationDays);
      if (!Number.isInteger(d) || d < 1 || d > 365) {
        throw new HttpError(400, "Duration must be 1-365 days");
      }
      durationMs = d * DAY_MS;
    }

    const { account, nation } = this.resolveTarget(target);
    const targetId = account ? account.id : nation.id;
    if (!nation && !account) throw new HttpError(404, "Target nation not found");

    this.world.transact(() => {
      const now = Date.now();

      // Operate on the live rules entry when available.
      const r = this.world.rules.get(targetId);
      const n = (r && r.nation) || nation;
      if (!n) throw new HttpError(404, "Target nation not found");

      // Lazy expiry (Req 6.11) before applying anything.
      this.clearExpired(n, now);

      if (isReversal) {
        if (action === "unmute") {
          n.mutedChat = null;
          n.mutedChatUntil = null;
          n.mutedForum = null;
          n.mutedForumUntil = null;
        } else if (action === "unsuspend") {
          n.suspended = false;
          n.suspendedUntil = null;
        } else if (action === "unban") {
          n.banned = false;
          n.bannedAt = null;
          n.bannedReason = null;
        }
        st.moderationHistory.push({
          id: crypto.randomUUID(),
          action,
          targetId,
          targetUsername: n.name,
          adminId: callerId,
          adminName: caller.username,
          moderator: caller.username,
          moderatorId: callerId,
          points: 0,
          decayAfterMs: null,
          durationMs: null,
          reason: trimmedReason,
          timestamp: now,
        });
      } else {
        const v = VIOLATIONS[action];
        st.moderationHistory.push({
          id: crypto.randomUUID(),
          targetId,
          targetUsername: n.name,
          adminId: callerId,
          adminName: caller.username,
          moderator: caller.username,
          moderatorId: callerId,
          action,
          tier: v.tier,
          points: v.points,
          decayAfterMs: v.decayAfterMs,
          durationMs: durationDays ? durationDays * DAY_MS : null,
          reason: trimmedReason,
          timestamp: now,
        });

        // Apply live effect.
        switch (action) {
          case "warn_minor":
          case "warn_major":
            break; // history only
          case "chat_mute":
            n.mutedChat = now + durationMs;
            break;
          case "forum_mute":
            n.mutedForum = now + durationMs;
            break;
          case "game_restrict":
            n.gameRestricted = now + durationMs;
            break;
          case "suspend":
            n.suspended = true;
            n.suspendedUntil = now + durationMs;
            break;
          case "ban":
            n.banned = true;
            n.bannedAt = now;
            n.bannedReason = trimmedReason;
            break;
        }
      }

      // Cap history at 500 (newest kept).
      if (st.moderationHistory.length > 500) {
        st.moderationHistory = st.moderationHistory.slice(-500);
      }
    });

    const history = st.moderationHistory.filter((h) => h.targetId === targetId);
    const points = activePoints(history, Date.now());
    return {
      ok: true,
      targetId,
      activePoints: points,
      tier: derivedTier(points),
      history: st.moderationHistory.slice(0, 50),
    };
  }

  /**
   * grant(callerId, {targetId, grantType, amount, itemKey, reason}) —
   * L1/L2 only; validates via validateGrantInput, applies the effect to
   * the live nation, appends Grant_Log (trimmed to 10,000) and pushes a
   * capped notification for the recipient (Req 9.1–9.9).
   */
  async grant(callerId, { targetId, grantType, amount, itemKey, reason } = {}) {
    this.requireState();
    const st = this.world.state;
    if (!Array.isArray(st.grantLog)) st.grantLog = [];

    // L1/L2 only.
    const caller = st.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    const callerLevel = getAdminLevel(caller);
    if (!isAdminOrMod(callerLevel) || callerLevel > 2) {
      throw new HttpError(403, "Admin required");
    }

    const input = validateGrantInput({ targetId, grantType, amount, itemKey, reason });

    const { account, nation } = this.resolveTarget(input.targetId);
    if (!account) throw new HttpError(404, "Target nation not found");
    const n = nation;
    if (!n && (input.grantType === "currency" || input.grantType === "resource" || input.grantType === "military")) {
      throw new HttpError(404, "Target nation not found");
    }

    if ((input.grantType === "tokens" || input.grantType === "eliteDays") &&
        !(this.world.marketMgr && this.world.marketMgr.grantTokens && this.world.marketMgr.grantEliteDays)) {
      throw new HttpError(500, "Market system unavailable");
    }

    this.world.transact(() => {
      const now = Date.now();

      switch (input.grantType) {
        case "currency":
          n.money = (n.money || 0) + input.amount;
          break;
        case "resource":
          n.resources = n.resources || {};
          n.resources[input.itemKey] = (n.resources[input.itemKey] || 0) + input.amount;
          break;
        case "military":
          n.militaryUnits = n.militaryUnits || {};
          n.militaryUnits[input.itemKey] = (n.militaryUnits[input.itemKey] || 0) + input.amount;
          break;
        case "tokens":
          this.world.marketMgr.grantTokens(account.id, input.amount, "adminGrant");
          break;
        case "eliteDays":
          this.world.marketMgr.grantEliteDays(account.id, input.amount, null, "adminGrant");
          break;
      }

      st.grantLog.push({
        id: crypto.randomUUID(),
        adminId: callerId,
        adminName: caller.username,
        targetId: account.id,
        targetName: n ? n.name : account.username,
        grantType: input.grantType,
        itemKey: input.itemKey || null,
        amount: input.amount,
        reason: input.reason,
        timestamp: now,
      });
      while (st.grantLog.length > 10000) st.grantLog.shift();

      // Recipient notification (capped at 50, newest first).
      if (n) {
        n.adminNotifications = n.adminNotifications || [];
        n.adminNotifications.unshift({
          id: crypto.randomUUID(),
          type: "grant",
          grantType: input.grantType,
          itemKey: input.itemKey || null,
          amount: input.amount,
          adminName: caller.username,
          reason: input.reason,
          timestamp: now,
          read: false,
        });
        n.adminNotifications = n.adminNotifications.slice(0, 50);
      }
    });

    return {
      ok: true,
      targetId: account.id,
      targetName: n ? n.name : account.username,
      grantType: input.grantType,
      amount: input.amount,
    };
  }

  /**
   * getGrantLog(callerId) — L1/L2 only. Returns the newest 1,000 grant
   * log entries, newest first (Req 9.8).
   */
  async getGrantLog(callerId) {
    this.requireState();
    const st = this.world.state;
    if (!Array.isArray(st.grantLog)) st.grantLog = [];

    const caller = st.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    const callerLevel = getAdminLevel(caller);
    if (!isAdminOrMod(callerLevel) || callerLevel > 2) {
      throw new HttpError(403, "Admin required");
    }

    return st.grantLog.slice().sort((a, b) => b.timestamp - a.timestamp).slice(0, 1000);
  }

  /**
   * getModerationHistory(callerId, targetUserId) — any admin/mod (L1–L4).
   * Returns the target's records (newest first), their Active_Points with
   * decay applied, and the derived tier.
   */
  async getModerationHistory(callerId, targetUserId) {
    this.requireState();
    const st = this.world.state;

    const caller = st.accounts[callerId];
    if (!caller) throw new HttpError(403, "Admin required");
    if (!isAdminOrMod(getAdminLevel(caller))) {
      throw new HttpError(403, "Admin required");
    }

    // Resolve target: direct id, then username (case-insensitive).
    let account = st.accounts[targetUserId];
    if (!account) {
      const lower = String(targetUserId == null ? "" : targetUserId).trim().toLowerCase();
      for (const id of Object.keys(st.accounts)) {
        const acct = st.accounts[id];
        if (acct && typeof acct.username === "string" &&
            acct.username.toLowerCase() === lower) {
          account = acct;
          break;
        }
      }
    }
    if (!account) throw new HttpError(404, "User not found");

    const records = st.moderationHistory
      .filter((h) => h && h.targetId === account.id)
      .sort((a, b) => b.timestamp - a.timestamp);
    const points = activePoints(records, Date.now());

    return { records, activePoints: points, tier: derivedTier(points) };
  }

  /**
   * recordIp(accountId, ip, eventType) — persists lastIp/knownIps on the
   * account (max 20), appends to the in-memory per-IP log (10,000 cap,
   * Req 8.1: never persisted), then runs the multi-account scan.
   * Returns the active/created flag (or null).
   */
  recordIp(accountId, ip, eventType) {
    this.requireState();
    const st = this.world.state;

    const ipHash = hashIp(ip);
    const account = st.accounts[accountId];

    if (account) {
      this.world.transact(() => {
        account.lastIp = ip;
        if (!Array.isArray(account.knownIps)) account.knownIps = [];
        if (!account.knownIps.includes(ip)) {
          account.knownIps.push(ip);
          account.knownIps = account.knownIps.slice(-20);
        }
      });
    }

    // In-memory log (NOT persisted, Req 8.1).
    let entries = this.ipLog.get(ipHash);
    if (!entries) {
      entries = [];
      this.ipLog.set(ipHash, entries);
    }
    entries.push({ accountId, ip, eventType, at: Date.now() });
    while (entries.length > 10000) entries.shift();

    return this.scanMultiAccounts(ipHash, ip);
  }

  /**
   * scanMultiAccounts(ipHash, ip) — upsert the Multi_Account_Flag keyed by
   * ipHash inside a transact (dedup accountIds, max 100, refresh
   * detectedAt). Only matches NON-dismissed flags, so a dismissed flag
   * plus a new distinct account creates a new entry (Req 8.8). Never
   * takes moderation action (Req 8.3). Returns the flag or null.
   */
  scanMultiAccounts(ipHash, ip) {
    this.requireState();
    const st = this.world.state;

    const entries = this.ipLog.get(ipHash) || [];
    const distinctIds = [...new Set(entries.map((e) => e.accountId))];
    if (distinctIds.length < 2) return null;

    // Find an existing non-dismissed flag for this IP.
    let flag = null;
    for (const f of st.multiAccountFlags) {
      if (f && f.ipHash === ipHash && !f.dismissed) {
        flag = f;
        break;
      }
    }

    if (flag) {
      // Update: append new distinct ids, refresh detectedAt.
      this.world.transact(() => {
        for (const id of distinctIds) {
          if (!flag.accountIds.includes(id)) {
            flag.accountIds.push(id);
          }
        }
        flag.accountIds = flag.accountIds.slice(0, 100);
        flag.detectedAt = Date.now();
      });
    } else {
      // Create new flag (Req 8.8: dismissed flags don't suppress new entries).
      const fresh = {
        id: crypto.randomUUID(),
        ipHash,
        ip: null, // never store the raw IP in state
        accountIds: distinctIds.slice(0, 100),
        detectedAt: Date.now(),
        dismissed: false,
        reviewedBy: null,
        reviewedAt: null,
      };
      this.world.transact(() => {
        st.multiAccountFlags.push(fresh);
        if (st.multiAccountFlags.length > 1000) {
          st.multiAccountFlags = st.multiAccountFlags.slice(-1000);
        }
      });
      flag = fresh;
    }

    return flag;
  }

  /**
   * listMultiAccountFlags(callerId) — L1/L2 only. Returns non-dismissed
   * flags, newest detectedAt first.
   */
  async listMultiAccountFlags(callerId) {
    this.requireState();
    this._isL1toL2(callerId);
    return this.world.state.multiAccountFlags
      .filter((f) => f && !f.dismissed)
      .sort((a, b) => b.detectedAt - a.detectedAt);
  }

  /**
   * dismissFlag(callerId, flagId) — L1/L2 only. Marks the flag dismissed
   * (kept in the array; list filters). A later distinct-account login on
   * the same IP creates a NEW flag (Req 8.5/8.8).
   */
  async dismissFlag(callerId, flagId) {
    this.requireState();
    this._isL1toL2(callerId);

    const flag = this.world.state.multiAccountFlags.find((f) => f && f.id === flagId);
    if (!flag) throw new HttpError(404, "Flag not found");

    this.world.transact(() => {
      flag.dismissed = true;
      flag.reviewedBy = callerId;
      flag.reviewedAt = Date.now();
    });

    return { ok: true, dismissed: flagId };
  }

  /**
   * bugStatusUpdate(callerId, reportId, status) — L1–L3; status whitelist
   * open|in_progress|resolved|wont_fix; resolved/wont_fix set resolvedBy/
   * resolvedAt, open/in_progress clear both (Req 13.2). reporterKaren is
   * computed at response time, never stored.
   */
  async bugStatusUpdate(callerId, reportId, status) {
    this.requireState();
    const st = this.world.state;
    this._isL1toL3(callerId);

    const STATUSES = ["open", "in_progress", "resolved", "wont_fix"];
    if (!STATUSES.includes(status)) {
      throw new HttpError(400, "Invalid status");
    }

    const report = st.bugReports.find((r) => r && r.id === reportId);
    if (!report) throw new HttpError(404, "Bug report not found");

    this.world.transact(() => {
      report.status = status;
      if (status === "resolved" || status === "wont_fix") {
        report.resolvedBy = callerId;
        report.resolvedAt = Date.now();
      } else {
        delete report.resolvedBy;
        delete report.resolvedAt;
      }
    });

    return {
      ok: true,
      report: {
        ...report,
        reporterKaren: !!(st.accounts[report.reporterId] && st.accounts[report.reporterId].karenBadge),
      },
    };
  }

  /**
   * getBugReports(callerId) — L1–L3. Returns all bug reports with the
   * computed reporterKaren flag (Req 14.x display).
   */
  async getBugReports(callerId) {
    this.requireState();
    const st = this.world.state;
    this._isL1toL3(callerId);

    return st.bugReports.map((r) => ({
      ...r,
      reporterKaren: !!(st.accounts[r.reporterId] && st.accounts[r.reporterId].karenBadge),
    }));
  }

  /**
   * karenSet(callerId, targetId, note, remove) — L1/L2; sets/clears
   * account.karenBadge (idempotent, Req 14.9) and appends a moderation
   * history entry.
   */
  async karenSet(callerId, targetId, note, remove) {
    this.requireState();
    const st = this.world.state;
    const caller = this._isL1toL2(callerId);

    const key = String(targetId == null ? "" : targetId).trim();
    if (key === "") throw new HttpError(400, "Invalid target identifier");

    let account = st.accounts[key];
    if (!account) {
      const lower = key.toLowerCase();
      for (const id of Object.keys(st.accounts)) {
        const acct = st.accounts[id];
        if (acct && typeof acct.username === "string" &&
            acct.username.toLowerCase() === lower) {
          account = acct;
          break;
        }
      }
    }
    if (!account) throw new HttpError(404, "Target account not found");

    const isRemove = !!remove;

    this.world.transact(() => {
      account.karenBadge = isRemove ? false : true;
      account.karenNote = isRemove ? "" : (note || "");
      st.moderationHistory.push({
        id: crypto.randomUUID(),
        action: isRemove ? "karen_removed" : "karen_badge",
        targetId: account.id,
        targetUsername: account.username,
        adminId: callerId,
        adminName: caller.username,
        reason: note || "karen badge",
        points: 0,
        decayAfterMs: null,
        durationMs: null,
        timestamp: Date.now(),
        moderator: caller.username,
        moderatorId: callerId,
      });
      if (st.moderationHistory.length > 500) {
        st.moderationHistory = st.moderationHistory.slice(-500);
      }
    });

    return { ok: true, targetId: account.id, karenBadge: account.karenBadge };
  }

  /**
   * bumpAdminNotifications(count) — sync; increments pendingAdminNotifs
   * on every L1–L3 account (inside a transact), capped at 999. Called by
   * server.js routes when admin-relevant events fire.
   */
  bumpAdminNotifications(count = 1) {
    this.requireState();
    const st = this.world.state;
    const n = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 1;

    this.world.transact(() => {
      for (const id of Object.keys(st.accounts)) {
        const acc = st.accounts[id];
        if (!acc) continue;
        const lvl = getAdminLevel(acc);
        if (isAdminOrMod(lvl) && lvl <= 3) {
          acc.pendingAdminNotifs = Math.min(999, (acc.pendingAdminNotifs || 0) + n);
        }
      }
    });
  }

  /**
   * notificationsRead(callerId) — L1–L3; resets the caller's
   * pendingAdminNotifs counter to 0.
   */
  async notificationsRead(callerId) {
    this.requireState();
    this._isL1toL3(callerId);

    const acc = this.world.state.accounts[callerId];
    this.world.transact(() => {
      acc.pendingAdminNotifs = 0;
    });

    return { ok: true, pendingAdminNotifs: 0 };
  }

  /**
   * fileList(callerId) — L1–L3; relative paths (forward slashes) under the
   * whitelisted dirs, text-source extensions only, capped at MAX_FILE_LIST.
   */
  async fileList(callerId) {
    this.requireState();
    this._isL1toL3(callerId);

    const TEXT_EXT = new Set([".js", ".json", ".css", ".html", ".md"]);
    const results = [];

    for (const dir of WHITELISTED_DIRS) {
      const dirAbs = path.join(this.root, dir);
      let entries;
      try {
        entries = fs.readdirSync(dirAbs, { withFileTypes: true, recursive: true });
      } catch (e) {
        continue; // dir missing in this workspace
      }
      for (const ent of entries) {
        if (!ent.isFile() || ent.isSymbolicLink()) continue;
        if (ent.name.startsWith(".") || ent.name.endsWith(".bak")) continue;
        if (path.extname(ent.name).toLowerCase() === ".bak") continue;
        if (!TEXT_EXT.has(path.extname(ent.name).toLowerCase())) continue;
        // ent.parentPath (Node 20.12+/20.1+) or ent.path fallback for recursive entries.
        const parent = ent.parentPath != null ? ent.parentPath : ent.path;
        const rel = path
          .relative(this.root, path.join(parent, ent.name))
          .split(path.sep)
          .join("/");
        if (rel.split("/").includes("node_modules")) continue;
        results.push(rel);
        if (results.length >= MAX_FILE_LIST) break;
      }
      if (results.length >= MAX_FILE_LIST) break;
    }

    return results.sort();
  }

  /**
   * readFile(callerId, relPath) — L1–L3; resolveWhitelisted gate, reject
   * .bak, missing → 404, > MAX_FILE_BYTES → 413, non-text → 415.
   * Read-only: never writes to the filesystem.
   */
  async readFile(callerId, requestedPath) {
    this.requireState();
    this._isL1toL3(callerId);

    if (typeof requestedPath !== "string" || requestedPath === "") {
      throw new HttpError(400, "Invalid file path");
    }
    if (requestedPath.endsWith(".bak")) {
      throw new HttpError(400, "Backup files are not readable");
    }

    const abs = resolveWhitelisted(requestedPath, this.root);

    let st;
    try {
      st = fs.statSync(abs);
    } catch (e) {
      throw new HttpError(404, "File not found");
    }
    if (!st.isFile()) throw new HttpError(400, "Not a regular file");
    if (st.size > MAX_FILE_BYTES) throw new HttpError(413, "File too large");

    const buf = fs.readFileSync(abs);

    // Binary sniff: NUL byte in the first 8000 bytes.
    const sniff = buf.subarray(0, 8000);
    if (sniff.includes(0)) {
      throw new HttpError(415, "Not a plain text file");
    }

    const content = buf.toString("utf8");
    if (Buffer.compare(Buffer.from(content, "utf8"), buf) !== 0) {
      throw new HttpError(415, "Not a plain text file");
    }

    return { path: requestedPath, content, size: buf.length };
  }

  /**
   * enforceChat(n, type) — chat/forum-gate helper. `type` is 'chat' or
   * 'forum'. Checks `n.mutedChat` or `n.mutedForum` (unix timestamps set
   * by moderate()). Throws 403 when actively muted; lazily clears an
   * expired mute and allows the action.
   */
  enforceChat(n, type = 'chat') {
    const now = Date.now();
    const field = type === 'forum' ? 'mutedForum' : 'mutedChat';
    const val = n[field];
    if (val && val > now) {
      throw new HttpError(403, `You are muted from ${type} until ${new Date(val).toUTCString()}.`);
    }
    // Lazy expiry
    if (val && val <= now) n[field] = 0;
    return true; // allowed
  }

  /**
   * checkLoginAllowed(r) — called in all three login paths; returns null
   * (allowed) or {status:403, message} for banned / actively suspended.
   */
  checkLoginAllowed(r) {
    if (!r?.nation) return null;
    const n = r.nation;
    const now = Date.now();
    if (n.banned) return { status: 403, message: 'Your account has been permanently banned.' };
    if (n.suspended && n.suspendedUntil > now) {
      return { status: 403, message: 'Your account is suspended until ' + new Date(n.suspendedUntil).toUTCString() + '.' };
    }
    return null; // allowed
  }
}

/**
 * Sync Elite status with admin level.
 * - Admin levels 1-3 (Owner, Watcher, Exterminator) get 'admin' tier Elite
 *   with far-future expiry (~10 years) and _adminGranted flag.
 * - Admin levels 0, 4, 5 lose admin Elite immediately (no grace period).
 * - Preserves tenureDays, cosmeticPrefs, and any purchased tier.
 * - Called from setRole() and grantAdminByEmail().
 * @param {object} account - The account object
 * @param {number} newAdminLevel - The new admin level (0-5)
 * @param {object} eliteSystem - EliteSystemInstance from world.marketMgr.elite
 * @param {number} now - Current timestamp (Date.now())
 */
function syncAdminElite(account, newAdminLevel, eliteSystem, now) {
  if (!account) return;
  const isAdminElite = newAdminLevel >= 1 && newAdminLevel <= 3;
  const elite = account.elite || {};

  if (isAdminElite) {
    // Grant admin elite if not already active
    if (!eliteSystem.isActive(elite, now) || !elite._adminGranted) {
      account.elite = eliteSystem.grantAdminElite(elite, now);
    }
  } else if (elite._adminGranted) {
    // Revoke admin elite immediately (no grace)
    account.elite = eliteSystem.revokeAdminElite(elite, now);
  }
  // If neither condition, leave elite as-is (preserves purchased elite, tenure, cosmetics)
}

// Expose pure logic as statics on the class as well (design contract).
AdminManager.getAdminLevel = getAdminLevel;
AdminManager.isAdminOrMod = isAdminOrMod;
AdminManager.canAssign = canAssign;
AdminManager.canModerate = canModerate;
AdminManager.validateGrantInput = validateGrantInput;
AdminManager.activePoints = activePoints;
AdminManager.derivedTier = derivedTier;
AdminManager.hashIp = hashIp;
AdminManager.resolveWhitelisted = resolveWhitelisted;
AdminManager.syncAdminElite = syncAdminElite;
AdminManager.LEVELS = LEVELS;
AdminManager.VIOLATIONS = VIOLATIONS;
AdminManager.GRANT_TYPES = GRANT_TYPES;
AdminManager.WHITELISTED_DIRS = WHITELISTED_DIRS;
AdminManager.DAY_MS = DAY_MS;
AdminManager.MAX_FILE_BYTES = MAX_FILE_BYTES;
AdminManager.MAX_FILE_LIST = MAX_FILE_LIST;

module.exports = {
  AdminManager,
  HttpError,
  VIOLATIONS,
  LEVELS,
  GRANT_TYPES,
  WHITELISTED_DIRS,
  DAY_MS,
  MAX_FILE_BYTES,
  MAX_FILE_LIST,
  getAdminLevel,
  isAdminOrMod,
  canAssign,
  canModerate,
  validateGrantInput,
  activePoints,
  derivedTier,
  hashIp,
  resolveWhitelisted,
  syncAdminElite,
};
