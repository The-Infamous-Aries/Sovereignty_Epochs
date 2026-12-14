"use strict";
/**
 * Shared payload builders for Elite cosmetics / market visibility
 * (Feature: market-elite-tokens, Task 9.1).
 *
 * Two builders, used by both server/world-view.js and server/rankings.js:
 *
 *   eliteEntry(account, now)  — the PUBLIC, per-nation slice: served
 *       cosmetics (only while Elite is ACTIVE or in GRACE, Req 7.3/7.4)
 *       plus the public tenure label (Req 7.7). Never contains token,
 *       spend, or counter data, and never exposes raw saved prefs while
 *       the owner is outside active/grace (Req 7.5/7.6).
 *
 *   marketSlice(account)     — the OWNER-ONLY slice, including
 *       lifetimeSpendUsdCents. This is the only client-facing structure
 *       that may carry lifetime spend (Req 10.2/10.3); every other
 *       payload path must omit it.
 */

const { EliteSystemInstance } = require("../systems/Market/elite-system.js");

/**
 * Build the public per-nation elite entry.
 *
 * `account` is the record from world.state.accounts[<nationId>]
 * (account id == nation id). All fields default safely when the
 * account or its elite block is absent or legacy.
 */
function eliteEntry(account, now) {
  const acc = account || {};
  const elite = acc.elite || {};
  const prefs = (elite && elite.cosmeticPrefs) || null;

  // Cosmetics are served to other players only while active OR in grace
  // (Req 7.3/7.4). Outside that window the entry keeps tenure (public
  // bragging rights, Req 7.7) but serves null cosmetics.
  const served = EliteSystemInstance.cosmeticsFor(elite, prefs, now);

  const tenureDays = Math.max(0, Math.floor(Number(elite.tenureDays) || 0));

  return {
    // Served cosmetic set, or null when not active/grace. Cosmetic fields
    // ONLY — never tokens, never spend, never the purchased counter.
    cosmetics: served
      ? {
          nameFont: served.nameFont ?? null,
          nameColor: served.nameColor ?? null,
          chatColor: served.chatColor ?? null,
          theme: served.theme ?? null,
          militaryIcons: { ...(served.militaryIcons || {}) },
          iconCount: Object.keys(served.militaryIcons || {}).length,
          rulerImage: served.rulerImage ?? null,
          flag: served.flag ?? null,
        }
      : null,
    // Public tenure (Req 7.7): "1 year 2 months" style label.
    tenureLabel: EliteSystemInstance.formatTenure(tenureDays),
    tenureDays,
    active: EliteSystemInstance.isActive(elite, now),
    inGrace: EliteSystemInstance.inGrace(elite, now),
    // Single highest-priority Elite status icon (Subscription > Admin > Token)
    icon: EliteSystemInstance.eliteIcon(elite, acc.adminLevel || 0),
  };
}

/**
 * Build the owner's own market slice. This is the ONLY client payload
 * that may include lifetimeSpendUsdCents (Req 10.2/10.3; admin routes
 * add theirs separately in task 11).
 */
function marketSlice(account, now = Date.now()) {
  const acc = account || {};
  const elite = acc.elite || {};

  const active = EliteSystemInstance.isActive(elite, now);
  const grace = EliteSystemInstance.inGrace(elite, now);
  const daysRemaining = EliteSystemInstance.daysRemaining(elite, now);
  const tenureDays = Math.max(0, Math.floor(Number(elite.tenureDays) || 0));
  const counter =
    Number.isSafeInteger(acc.purchasedCounter) && acc.purchasedCounter > 0
      ? acc.purchasedCounter
      : 0;

  return {
    tokens: Number.isSafeInteger(acc.tokens) && acc.tokens > 0 ? acc.tokens : 0,
    elite: {
      tier: (elite && elite.tier) || null,
      daysRemaining,
      tenureDays,
      tenureLabel: EliteSystemInstance.formatTenure(tenureDays),
      active,
      // Grace is subscription-only (Bronze 3d / Silver 7d / Gold 14d).
      // Token and Admin Elite never get grace.
      grace,
      inGrace: grace,
      icon: EliteSystemInstance.eliteIcon(elite, acc.adminLevel || 0),
    },
    // Owner-only spend (stored as integer cents; rendered 2dp client-side).
    lifetimeSpendUsdCents:
      Number.isSafeInteger(acc.lifetimeSpendUsdCents) && acc.lifetimeSpendUsdCents > 0
        ? acc.lifetimeSpendUsdCents
        : 0,
    purchasedCounter: counter,
    // Progress 0–1 toward the next multiple-of-4 free token, plus the
    // token count remaining (0–3) in the current window (Req 4.7).
    nextFree: {
      progress: (counter % 4) / 4,
      remaining: 4 - (counter % 4),
    },
    subscription: {
      tier: (acc.subscription && acc.subscription.tier) || null,
      status: (acc.subscription && acc.subscription.status) || null,
    },
  };
}

module.exports = { eliteEntry, marketSlice, EliteSystemInstance };
