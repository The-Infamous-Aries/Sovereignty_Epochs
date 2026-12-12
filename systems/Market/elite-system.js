/**
 * EliteSystem — Pure Elite status logic: expiry, grace period, tenure, cosmetic gating.
 * Sovereignty Epochs — Nation Ruler Roleplay Game. (Feature: market-elite-tokens)
 *
 * Pure logic only — no I/O, no fetch, no database access. All functions operate on
 * the `elite` object stored on the account record (`account.elite`):
 *
 *   {
 *     expiresAt:     epoch ms (0 / null / absent + null elite = never elite),
 *     tenureDays:    integer >= 0 — accumulated ACTIVE days only (never grace),
 *     tier:          'bronze' | 'silver' | 'gold' | 'admin' | null (highest current sub tier),
 *     cosmeticPrefs: { nameFont, nameColor, chatColor, theme,
 *                      militaryIcons: {}, rulerImage, flag } — preserved verbatim
 *                      while inactive (Req 7.6).
 *     _adminGranted: boolean — internal flag marking admin-granted Elite (no tokens)
 *   }
 *
 * Grace Period: exactly 7 days after expiry during which cosmetics are still
 * SERVED to other players (Req 7.3/7.4). Modifications are allowed only while
 * ACTIVE — never during grace (Req 7.2).
 *
 * Admin Elite: Granted to admin levels 1-3 (Owner, Watcher, Exterminator) while
 * they hold admin perms. No monthly tokens. Revoked immediately when admin
 * level changes to 0, 4, or 5. TenureDays preserved across both states.
 */

const DAY_MS = 86_400_000;
const GRACE_MS = 7 * DAY_MS;

class EliteSystem {
  static get DAY_MS() { return DAY_MS; }
  static get GRACE_MS() { return GRACE_MS; }

  constructor() {
    this.DAY_MS = DAY_MS;
    this.GRACE_MS = GRACE_MS;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Status predicates
  // ═══════════════════════════════════════════════════════════════════════════════

  /** True when the account currently holds active (paid-for) Elite time. */
  isActive(elite, now) {
    return !!elite
        && typeof elite.expiresAt === 'number'
        && elite.expiresAt > 0
        && now < elite.expiresAt;
  }

  /** True when Elite has expired but the 7-day Grace Period is still running. */
  inGrace(elite, now) {
    if (!elite || typeof elite.expiresAt !== 'number' || elite.expiresAt <= 0) return false;
    return elite.expiresAt <= now
        && now < elite.expiresAt + GRACE_MS;
  }

  /** True once the Grace Period has fully elapsed (cosmetics stop being served). */
  graceExpired(elite, now) {
    if (!elite || typeof elite.expiresAt !== 'number' || elite.expiresAt <= 0) return false;
    return now >= elite.expiresAt + GRACE_MS;
  }

  /** Integer days remaining while active; 0 otherwise (ceil, never negative). */
  daysRemaining(elite, now) {
    if (!this.isActive(elite, now)) return 0;
    return Math.max(0, Math.ceil((elite.expiresAt - now) / DAY_MS));
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Grants
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Additive grant (Property 4, Req 2.1/5.12):
   *   newExpiry = max(now, currentExpiry) + days * DAY_MS
   * Active time stacks; an expired/never-elite account starts from `now`.
   * Returns a NEW state object (does not mutate `elite`); tenure, tier, and
   * saved cosmeticPrefs are carried over untouched.
   * Note: Does NOT override 'admin' tier — that is managed by syncAdminElite().
   */
  grantDays(elite, days, now) {
    const base = Math.max(now, (elite && typeof elite.expiresAt === 'number') ? elite.expiresAt : 0);
    return {
      ...(elite || {}),
      expiresAt: base + days * DAY_MS,
      tenureDays: (elite && typeof elite.tenureDays === 'number') ? elite.tenureDays : 0,
      tier: (elite && elite.tier) || null,
      cosmeticPrefs: (elite && elite.cosmeticPrefs) || null,
      _adminGranted: !!(elite && elite._adminGranted),
    };
  }

  /**
   * True if the elite status was granted via admin privileges (level 1-3).
   * Admin elite gets no monthly tokens and is revoked immediately (no grace)
   * when admin level changes.
   */
  isAdminGranted(elite) {
    return !!elite && elite._adminGranted === true;
  }

  /**
   * Grant Admin Elite (levels 1-3: Owner, Watcher, Exterminator).
   * Sets far-future expiry (~10 years), 'admin' tier, and _adminGranted flag.
   * Preserves tenureDays and cosmeticPrefs.
   * Returns new elite object (does not mutate).
   */
  grantAdminElite(elite, now) {
    const base = Math.max(now, (elite && typeof elite.expiresAt === 'number') ? elite.expiresAt : 0);
    // ~10 years (3650 days) - effectively permanent while admin
    const adminExpiry = base + 3650 * DAY_MS;
    return {
      ...(elite || {}),
      expiresAt: adminExpiry,
      tenureDays: (elite && typeof elite.tenureDays === 'number') ? elite.tenureDays : 0,
      tier: 'admin',
      cosmeticPrefs: (elite && elite.cosmeticPrefs) || null,
      _adminGranted: true,
    };
  }

  /**
   * Revoke Admin Elite — immediate expiry (no grace period).
   * Preserves tenureDays, cosmeticPrefs, and any purchased tier.
   * Returns new elite object (does not mutate).
   */
  revokeAdminElite(elite, now) {
    if (!elite || !elite._adminGranted) return elite;
    // If they have a purchased tier (bronze/silver/gold), restore it
    const purchasedTier = (elite._purchasedTier && ['bronze', 'silver', 'gold'].includes(elite._purchasedTier))
      ? elite._purchasedTier
      : null;
    return {
      ...elite,
      expiresAt: now, // Immediate expiry - no grace
      tier: purchasedTier,
      _adminGranted: false,
      _purchasedTier: null,
    };
  }

  /**
   * Record a purchased tier so it can be restored after admin revocation.
   * Called when user purchases Elite while already having admin elite.
   */
  recordPurchasedTier(elite, tier) {
    if (!['bronze', 'silver', 'gold'].includes(tier)) return elite;
    return {
      ...elite,
      _purchasedTier: tier,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Daily accounting (Algorithm 7 — processEliteDay tick calls this)
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Tenure accrues +1 day ONLY while active (never during grace, never while
   * inactive) — Req 7.7. Mutates `elite` in place (inside world.transact) and
   * returns it. A null/absent elite is returned as-is (never elite → no tenure).
   */
  accrueTenure(elite, now) {
    if (elite && this.isActive(elite, now)) {
      elite.tenureDays = (typeof elite.tenureDays === 'number' ? elite.tenureDays : 0) + 1;
    }
    return elite;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Cosmetic gating
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Cosmetics are SERVED (visible to others) while active OR in grace
   * (Req 7.3/7.4). Returns the prefs object itself (never a copy, never
   * mutated) while served; null otherwise. Saved prefs are preserved
   * verbatim while inactive (Req 7.6).
   */
  cosmeticsFor(elite, prefs, now) {
    if (!prefs) return null;
    return (this.isActive(elite, now) || this.inGrace(elite, now)) ? prefs : null;
  }

  /**
   * Cosmetic modifications are allowed ONLY while active — the Grace Period
   * does NOT permit changes (Req 7.2).
   */
  canModifyCosmetics(elite, now) {
    return this.isActive(elite, now);
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tenure display
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Format accumulated tenure days as whole years then whole months,
   * e.g. "1 year 2 months". Totals under 1 month display as "0 years 0 months"
   * (Req 7.7). Singular forms: "1 year 0 months", "0 years 1 month".
   */
  formatTenure(days) {
    const d = Math.max(0, Math.floor(Number(days) || 0));
    const years = Math.floor(d / 365);
    const months = Math.floor((d % 365) / 30);
    const yearWord = years === 1 ? 'year' : 'years';
    const monthWord = months === 1 ? 'month' : 'months';
    return `${years} ${yearWord} ${months} ${monthWord}`;
  }
}

var EliteSystemInstance = new EliteSystem();
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EliteSystem, EliteSystemInstance, DAY_MS, GRACE_MS };
} else {
    window.EliteSystem = EliteSystem;
    window.EliteSystemInstance = EliteSystemInstance;
}
