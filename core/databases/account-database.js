/**
 * Account Database - Handles user accounts (registration, login)
 * Source of truth: server/world.js (accounts state)
 * Persisted to: saves/db/accounts.json
 *
 * ALL fields from every account source are covered:
 *   server/world.js:      id, username, passwordHash
 *   passport-config.js:   email, googleId, authProvider, profilePicture,
 *                         emailVerified, joinDate, lastLogin
 *   auth-routes.js:       email, passwordHash, authProvider, emailVerified,
 *                         joinDate, lastLogin
 *   auth-middleware.js:   isAdmin
 */

const { BaseDatabase } = require('./base-database');
const { randomUUID } = require('node:crypto');

/**
 * Default monetary/market state for an account (design §Data Models).
 * lifetimeSpendUsd is stored as integer CENTS (lifetimeSpendUsdCents)
 * and rendered to 2 decimal places at the view layer.
 */
const DEFAULT_ELITE = () => ({
    expiresAt: 0,                    // epoch ms; 0 = never Elite
    tenureDays: 0,                   // active Elite days only
    tier: null,                      // 'bronze' | 'silver' | 'gold'
    cosmeticPrefs: {
        nameFont: null, nameColor: null, chatColor: null, theme: null,
        militaryIcons: {},           // { soldiers: '/uploads/<id>/soldiers.png', ... } ≤ 7
        rulerImage: null, flag: null
    }
});

const DEFAULT_SUBSCRIPTION = () => ({
    tier: null,                      // current subscription tier
    stripeSubscriptionId: null,
    stripeCustomerId: null,
    status: null                     // e.g. 'active' | 'past_due' | 'canceled'
});

class AccountDatabase extends BaseDatabase {
    constructor(options = {}) {
        const isNonNegInt = (v) => Number.isFinite(v) && v >= 0;
        const schema = {
            id: { type: 'string', required: true, indexed: true },
            username: { type: 'string', required: true, indexed: true },
            passwordHash: { type: 'string' },
            email: { type: 'string', indexed: true },
            authProvider: { type: 'string', default: 'local', indexed: true },
            googleId: { type: 'string', indexed: true },
            discordId: { type: 'string', indexed: true },
            profilePicture: { type: 'string' },
            emailVerified: { type: 'boolean', default: false },
            joinDate: { type: 'number', indexed: true },
            lastLogin: { type: 'number' },
            isActive: { type: 'boolean', default: true, indexed: true },
            isAdmin: { type: 'boolean', default: false, indexed: true },
            adminLevel: { type: 'number', default: 0, indexed: true },
            nationId: { type: 'string', indexed: true },
            // ─── API Key (single per account, auto-generated) ──────────────────
            apiKey: { type: 'string', indexed: true },
            apiKeyBlocked: { type: 'boolean', default: false, indexed: true },
            apiKeyShowOnce: { type: 'boolean', default: false },
            // ─── Privacy Settings (what others can query for this nation) ──────
            queryPrivacy: {
                type: 'object',
                default: null,
                validate: (v) => v === null || typeof v === 'object'
            },
            // ─── Notification channels ─────────────────────────────────────
            discordDmEnabled: { type: 'boolean', default: true },
            phoneNumber: { type: 'string', indexed: true },
            phoneVerified: { type: 'boolean', default: false },
            // ─── Market / monetary fields (market-elite-tokens, Req 8.1) ──
            tokens: { type: 'number', default: 0, validate: isNonNegInt },
            purchasedCounter: { type: 'number', default: 0, validate: isNonNegInt },
            negativeTokenBalance: { type: 'number', default: 0, validate: isNonNegInt },
            elite: {
                type: 'object',
                default: null,
                validate: (v) => v === null || typeof v === 'object'
            },
            goldStreakMonths: { type: 'number', default: 0, validate: isNonNegInt },
            lastGoldInvoiceAt: { type: 'number' },
            lifetimeSpendUsdCents: { type: 'number', default: 0, validate: isNonNegInt },
            subscription: {
                type: 'object',
                default: null,
                validate: (v) => v === null || typeof v === 'object'
            },
            version: { type: 'number', default: 1 }
        };

        super('accounts', schema, options);
    }

    // ─── Legacy migration (Req 8.1, 8.2) ────────────────────────────────

    /**
     * Lazily initialize the monetary/market fields on a (possibly legacy)
     * account record. Missing fields get their minimums; fields already
     * present are left byte-identical. Mutates and returns the account.
     */
    ensureMarketFields(account) {
        if (!account || typeof account !== 'object') return account;

        account.tokens ??= 0;
        account.purchasedCounter ??= 0;
        account.negativeTokenBalance ??= 0;
        account.goldStreakMonths ??= 0;
        account.lastGoldInvoiceAt ??= null;
        account.lifetimeSpendUsdCents ??= 0;
        account.subscription ??= DEFAULT_SUBSCRIPTION();

        // "never Elite" is represented by the zero-state elite block
        // (expiresAt 0, tier null); a present elite object keeps every
        // field verbatim (Req 7.6 prefs preservation).
        if (account.elite === undefined || account.elite === null) {
            account.elite = DEFAULT_ELITE();
        } else {
            const e = account.elite;
            e.expiresAt ??= 0;
            e.tenureDays ??= 0;
            e.tier ??= null;
            e.cosmeticPrefs ??= DEFAULT_ELITE().cosmeticPrefs;
        }
        return account;
    }

    /**
     * Lazily initialize the notification fields on a (possibly legacy)
     * account record. Missing fields get their defaults.
     */
    ensureNotificationFields(account) {
        if (!account || typeof account !== 'object') return account;

        account.discordDmEnabled ??= true;
        account.phoneNumber ??= null;
        account.phoneVerified ??= false;
        return account;
    }

    /**
     * Default query privacy settings - all categories enabled by default.
     * Users can toggle off categories to hide their data from others.
     * If a category is disabled, they also cannot query that category for others.
     */
    ensureQueryPrivacyFields(account) {
        if (!account || typeof account !== 'object') return account;

        const defaultPrivacy = {
            // Public info (always visible, cannot be toggled)
            basic: true, // id, name, ruler, score, lastActive
            
            // Nation stats (game_data permission)
            population: true,
            happiness: true,
            crime: true,
            disease: true,
            pollution: true,
            literacyRate: true,
            resources: true,
            land: true,
            infra: true,
            tech: true,
            
            // Military (military_data permission)
            militaryUnits: {
                soldiers: true,
                tanks: true,
                aircraft: true,
                ships: true,
                spies: true,
                missiles: true,
                nukes: true,
            },
            
            // Economy (econ permission)
            economy: true,
            
            // Relics
            relics: true,
            
            // Alliance info
            alliance: true,
            
            // Player data (player_data permission - owner/alliance gov only)
            playerData: true,

            // Sports teams
            sports_stats: true,
            sports_tournaments: true,
            sports_players: true,
            sports_economy: true,

            // Wrestling
            wrestling_stats: true,
            wrestling_wrestler: true,
        };

        account.queryPrivacy = account.queryPrivacy || {};
        
        // Merge with defaults (preserve user choices, add new fields)
        for (const [key, value] of Object.entries(defaultPrivacy)) {
            if (account.queryPrivacy[key] === undefined) {
                account.queryPrivacy[key] = value;
            } else if (typeof value === 'object' && typeof account.queryPrivacy[key] === 'object') {
                // Deep merge for nested objects like militaryUnits
                for (const [subKey, subValue] of Object.entries(value)) {
                    if (account.queryPrivacy[key][subKey] === undefined) {
                        account.queryPrivacy[key][subKey] = subValue;
                    }
                }
            }
        }
        
        return account;
    }

    /**
     * Post-read lazy migration pass: runs after loadData() has hydrated every
     * record, so legacy accounts are upgraded before any purchase/spend/grant
     * can be processed. Persisted only when at least one record changed.
     */
    loadData() {
        super.loadData();
        let changed = false;
        const before = new Map();
        for (const [id, record] of this.data) {
            before.set(id, JSON.stringify(record));
            this.ensureMarketFields(record);
            this.ensureNotificationFields(record);
            this.ensureQueryPrivacyFields(record);
            // Ensure API key exists for legacy accounts
            if (!record.apiKey) {
                const { randomBytes } = require('node:crypto');
                record.apiKey = randomBytes(32).toString('hex');
                record.apiKeyBlocked = false;
                record.apiKeyShowOnce = true;
                changed = true;
            }
            if (JSON.stringify(record) !== before.get(id)) {
                changed = true;
                this.updateIndexes(id, record);
            }
        }
        if (changed) {
            console.log('[accounts] migrated legacy records with market defaults');
            this.saveData();
        }
    }

    // ─── Create ──────────────────────────────────────────────────────────

    async createAccount(accountData) {
        // Canonical identity: a single UUID minted once at creation and used
        // verbatim across accounts/players/nations/sessions.
        const id = accountData.id || randomUUID();

        const account = {
            id,
            username: accountData.username,
            passwordHash: accountData.passwordHash,
            email: accountData.email || '',
            authProvider: accountData.authProvider || 'local',
            googleId: accountData.googleId || null,
            discordId: accountData.discordId || null,
            profilePicture: accountData.profilePicture || null,
            emailVerified: accountData.emailVerified !== undefined ? accountData.emailVerified : false,
            joinDate: accountData.joinDate || Date.now(),
            lastLogin: accountData.lastLogin || null,
            isActive: true,
            isAdmin: accountData.isAdmin || false,
            nationId: accountData.nationId || null,
            discordDmEnabled: true,
            phoneNumber: null,
            phoneVerified: false,
            version: 1
        };

        // Monetary/market defaults (Req 8.1) — same shape the legacy
        // migration produces, applied at creation.
        account.tokens = 0;
        account.purchasedCounter = 0;
        account.negativeTokenBalance = 0;
        account.elite = DEFAULT_ELITE();
        account.goldStreakMonths = 0;
        account.lastGoldInvoiceAt = null;
        account.lifetimeSpendUsdCents = 0;
        account.subscription = DEFAULT_SUBSCRIPTION();

        // Local accounts must have a password; OAuth accounts (Google/Discord)
        // authenticate via their provider and legitimately have no passwordHash.
        const isOAuth = account.authProvider === 'google' ||
            account.authProvider === 'discord' ||
            Boolean(accountData.googleId || accountData.discordId);
        if (!isOAuth && !account.passwordHash) {
            throw new Error('Local accounts require a passwordHash');
        }

        // Generate API key for new account
        const { randomBytes } = require('node:crypto');
        account.apiKey = randomBytes(32).toString('hex');
        account.apiKeyBlocked = false;
        account.apiKeyShowOnce = true;
        
        // Default query privacy settings (all enabled)
        account.queryPrivacy = {
            basic: true,
            population: true,
            happiness: true,
            crime: true,
            disease: true,
            pollution: true,
            literacyRate: true,
            resources: true,
            land: true,
            infra: true,
            tech: true,
            militaryUnits: {
                soldiers: true,
                tanks: true,
                aircraft: true,
                ships: true,
                spies: true,
                missiles: true,
                nukes: true,
            },
            economy: true,
            relics: true,
            alliance: true,
            playerData: true,

            // Sports teams
            sports_stats: true,
            sports_tournaments: true,
            sports_players: true,
            sports_economy: true,

            // Wrestling
            wrestling_stats: true,
            wrestling_wrestler: true,
        };

        return await this.insert(id, account);
    }

    /**
     * Alias expected by passport-config.js and auth-routes.js.
     * Creates an account and returns just the ID (for auth-routes compatibility).
     */
    async createUser(accountData) {
        const record = await this.createAccount(accountData);
        return record.id;
    }

    // ─── Read / Find ─────────────────────────────────────────────────────

    /**
     * Any insertion path gets the monetary defaults (defensive: createAccount
     * already sets them, but e.g. tests or restore code may insert directly).
     */
    async insert(id, record) {
        this.ensureMarketFields(record);
        this.ensureNotificationFields(record);
        this.ensureQueryPrivacyFields(record);
        // Ensure API key exists
        if (!record.apiKey) {
            const { randomBytes } = require('node:crypto');
            record.apiKey = randomBytes(32).toString('hex');
            record.apiKeyBlocked = false;
        }
        return await super.insert(id, record);
    }

    /** Every record read is guaranteed to carry the monetary fields. */
    findById(id, permissions = ['public']) {
        const record = this.data.get(id);
        if (!record) return null;
        this.ensureMarketFields(record);
        this.ensureNotificationFields(record);
        this.ensureQueryPrivacyFields(record);
        return super.findById(id, permissions);
    }

    findByIndex(field, value, permissions = ['public']) {
        const results = super.findByIndex(field, value, permissions);
        for (const record of results) {
            this.ensureMarketFields(record);
            this.ensureNotificationFields(record);
            this.ensureQueryPrivacyFields(record);
        }
        return results;
    }

    /**
     * Find account by username.
     * Alias expected by passport-config.js and auth-routes.js.
     */
    async findUserByUsername(username, permissions = ['admin']) {
        const records = await this.findByIndex('username', username, permissions);
        return records.length > 0 ? records[0] : null;
    }

    /**
     * Find account by email.
     * Alias expected by passport-config.js and auth-routes.js.
     */
    async findUserByEmail(email, permissions = ['admin']) {
        const records = await this.findByIndex('email', email, permissions);
        return records.length > 0 ? records[0] : null;
    }

    /**
     * Find account by Google ID.
     * Alias expected by passport-config.js.
     */
    async findUserByGoogleId(googleId, permissions = ['admin']) {
        const records = await this.findByIndex('googleId', googleId, permissions);
        return records.length > 0 ? records[0] : null;
    }

    /**
     * Find account by Discord ID.
     * Alias expected by passport-config.js.
     */
    async findUserByDiscordId(discordId, permissions = ['admin']) {
        const records = await this.findByIndex('discordId', discordId, permissions);
        return records.length > 0 ? records[0] : null;
    }

    /**
     * Find account by ID.
     * Alias expected by passport-config.js and auth-middleware.js.
     */
    async findUserById(id, permissions = ['admin']) {
        return this.findById(id, permissions);
    }

    /**
     * Find account by nation ID.
     */
    async findByNationId(nationId, permissions = ['admin']) {
        const accounts = await this.findByIndex('nationId', nationId, permissions);
        return accounts.length > 0 ? accounts[0] : null;
    }

    // ─── Update ──────────────────────────────────────────────────────────

    /**
     * Lifetime USD spend rendered as a 2-decimal number (stored as integer
     * cents in `lifetimeSpendUsdCents`).
     */
    getLifetimeSpendUsd(id) {
        const record = this.data.get(id);
        if (!record) return 0;
        this.ensureMarketFields(record);
        return Math.round(record.lifetimeSpendUsdCents) / 100;
    }

    /**
     * Update account fields.
     * Alias expected by passport-config.js.
     */
    async updateUser(id, updates) {
        return await this.update(id, updates);
    }

    async updateLastLogin(id) {
        return await this.update(id, { lastLogin: Date.now() });
    }

    async linkNation(accountId, nationId) {
        return await this.update(accountId, { nationId });
    }

    async deactivate(id) {
        return await this.update(id, { isActive: false });
    }

    async grantAdmin(accountId) {
        return await this.update(accountId, { isAdmin: true });
    }

    async revokeAdmin(accountId) {
        return await this.update(accountId, { isAdmin: false });
    }

    // ─── Permissions ─────────────────────────────────────────────────────

    hasPermissionToView(record, permissions) {
        if (permissions.includes('admin')) return true;
        // Account data is never publicly queryable — not even for the owner
        return false;
    }

    // ─── ID Generation ───────────────────────────────────────────────────

    generateAccountId() {
        return randomUUID();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AccountDatabase };
}

