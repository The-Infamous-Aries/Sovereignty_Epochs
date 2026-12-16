/**
 * Advanced Database Manager for Empire Wars
 * Handles data storage, API access, permissions, and real-time sync
 *
 * All domain databases use file-based persistence (saves/db/<domain>.json).
 * One manager exists per resolved DB directory (registry below), so the
 * persistence bridge and direct LOG writers (market, audit) share the same
 * in-memory instances for a given directory.
 */

const path = require('path');

const { BaseDatabase, resolveDbDir } = require('./databases/base-database');
const { NationDatabase } = require('./databases/nation-database');
const { PlayerDatabase } = require('./databases/player-database');
const { AllianceDatabase } = require('./databases/alliance-database');
const { WarDatabase } = require('./databases/war-database');
const { TreatyDatabase } = require('./databases/treaty-database');
const { GlobalDatabase } = require('./databases/global-database');
const { SportsDatabase } = require('./databases/sports-database');
const { MessageDatabase } = require('./databases/message-database');
const { ForumDatabase } = require('./databases/forum-database');
const { WorldBankDatabase } = require('./databases/worldbank-database');
const { AnalyticsDatabase } = require('./databases/analytics-database');
const { AccountDatabase } = require('./databases/account-database');
const { SessionDatabase } = require('./databases/session-database');
const { MarketDatabase } = require('./databases/market-database');
const { MotionsDatabase } = require('./databases/motions-database');
const { VotesDatabase } = require('./databases/votes-database');
const { TradesDatabase } = require('./databases/trades-database');
const { MapDatabase } = require('./databases/map-database');
const { GoalsDatabase } = require('./databases/goals-database');
const { RelicsDatabase } = require('./databases/relics-database');
const { CasinoDatabase } = require('./databases/casino-database');
const { WrestlingDatabase } = require('./databases/wrestling-database');
const { SportsMetaDatabase } = require('./databases/sports-meta-database');
const { NotificationDatabase } = require('./databases/notification-database');

const SPORTS = ['basketball', 'hockey', 'soccer', 'football'];

class DatabaseManager {
    constructor(options = {}) {
        this.dir = resolveDbDir(options);
        this.databases = new Map();
        this.apiKeys = new Map();
        this.permissions = new Map();
        this.backupSystem = null;
        this.queryLogger = null;
        this.syncManager = null;
        this.isInitialized = false;

        this.initializeDatabases();
    }

    initializeDatabases() {
        const opts = { dir: this.dir };
        this.databases.set('players', new PlayerDatabase(opts));
        this.databases.set('nations', new NationDatabase(opts));
        this.databases.set('alliances', new AllianceDatabase(opts));
        this.databases.set('wars', new WarDatabase(opts));
        this.databases.set('treaties', new TreatyDatabase(opts));
        this.databases.set('global', new GlobalDatabase(opts));
        for (const sport of SPORTS) {
            this.databases.set(`sports-${sport}`, new SportsDatabase(sport, opts));
        }
        this.databases.set('sports-meta', new SportsMetaDatabase(opts));
        this.databases.set('wrestling', new WrestlingDatabase(opts));
        this.databases.set('messages', new MessageDatabase(opts));
        this.databases.set('forum', new ForumDatabase(opts));
        this.databases.set('motions', new MotionsDatabase(opts));
        this.databases.set('votes', new VotesDatabase(opts));
        this.databases.set('trades', new TradesDatabase(opts));
        this.databases.set('map', new MapDatabase(opts));
        this.databases.set('goals', new GoalsDatabase(opts));
        this.databases.set('relics', new RelicsDatabase(opts));
        this.databases.set('casino', new CasinoDatabase(opts));
        this.databases.set('worldbank', new WorldBankDatabase(opts));
        this.databases.set('analytics', new AnalyticsDatabase(opts));
        this.databases.set('accounts', new AccountDatabase(opts));
        this.databases.set('sessions', new SessionDatabase(opts));
        this.databases.set('market', new MarketDatabase(opts));
        this.databases.set('notifications', new NotificationDatabase(opts));

        console.log(`Database Manager: ${this.databases.size} domain databases initialized (${this.dir})`);
    }

    get(name) {
        return this.databases.get(name) || null;
    }

    getNames() {
        return Array.from(this.databases.keys());
    }

    getDatabasesStatus() {
        const status = {};
        for (const [name, db] of this.databases) {
            status[name] = db.getStats ? db.getStats() : { recordCount: 0 };
        }
        return status;
    }

    async saveAll() {
        const results = {};
        for (const [name, db] of this.databases) {
            if (db.saveData) {
                await db.saveData();
                results[name] = 'saved';
            } else if (db.flushSync) {
                db.flushSync();
                results[name] = 'flushed';
            } else {
                results[name] = 'no_save_method';
            }
        }
        return results;
    }

    async loadAll() {
        const results = {};
        for (const [name, db] of this.databases) {
            results[name] = db.getSize ? db.getSize() : 0;
        }
        return results;
    }

    reloadAllFromDisk() {
        const results = {};
        for (const [name, db] of this.databases) {
            results[name] = db.reloadFromDisk ? db.reloadFromDisk() : db.getSize();
        }
        return results;
    }

    async saveEntity(domain, entity, idField = 'id') {
        const db = this.get(domain);
        if (!db) {
            throw new Error(`Database '${domain}' not found`);
        }

        const serialized = entity.serialize ? entity.serialize() : entity;
        const id = serialized[idField];

        if (!id) {
            throw new Error(`Entity in '${domain}' has no ${idField}`);
        }

        const existing = db.findById(id, ['admin']);
        if (existing) {
            return await db.update(id, serialized);
        } else {
            return await db.insert(id, serialized);
        }
    }

    async loadEntity(domain, id, permissions = ['admin']) {
        const db = this.get(domain);
        if (!db) {
            throw new Error(`Database '${domain}' not found`);
        }
        return db.findById(id, permissions);
    }

    async deleteEntity(domain, id) {
        const db = this.get(domain);
        if (!db) {
            throw new Error(`Database '${domain}' not found`);
        }
        return await db.delete(id);
    }

    async query(domain, fields = [], filters = {}, permissions = ['public']) {
        const db = this.get(domain);
        if (!db) {
            throw new Error(`Database '${domain}' not found`);
        }
        if (!db.query) {
            throw new Error(`Database '${domain}' does not support queries`);
        }
        return await db.query(fields, filters, permissions);
    }

    subscribe(domain, callback) {
        const db = this.get(domain);
        if (!db || !db.subscribe) {
            return () => {};
        }
        return db.subscribe(callback);
    }

    async initializeExtensions() {
        try {
            const { BackupSystem } = require('./backup-system');
            const { SyncManager } = require('./sync-manager');

            this.backupSystem = new BackupSystem();
            this.syncManager = new SyncManager();

            for (const [dbName, database] of this.databases) {
                if (database.subscribe) {
                    database.subscribe((operation, data) => {
                        this.syncManager.queueSync({
                            [dbName]: data
                        }, 'database', 'normal');
                    });
                }
            }

            if (this.syncManager.subscribe) {
                this.syncManager.subscribe('dataUpdated', (data) => {
                    if (this.backupSystem) {
                        this.backupSystem.createIncrementalBackup(data, 'sync');
                    }
                });
            }

            console.log('Database Manager: Extensions (backup, sync) initialized');
        } catch (error) {
            console.error('Database Manager: Failed to initialize extensions:', error);
        }
    }

    async syncData(syncData, source = 'sync') {
        const results = {};
        for (const [domain, records] of Object.entries(syncData)) {
            const db = this.get(domain);
            if (!db) {
                results[domain] = `Database '${domain}' not found`;
                continue;
            }
            const domainResults = {};
            if (typeof records === 'object' && !Array.isArray(records)) {
                for (const [id, record] of Object.entries(records)) {
                    try {
                        await this.saveEntity(domain, record, 'id');
                        domainResults[id] = 'saved';
                    } catch (error) {
                        domainResults[id] = `error: ${error.message}`;
                    }
                }
            }
            results[domain] = domainResults;
        }
        console.log(`Database Manager: synced data from ${source}`, results);
        return results;
    }

    async shutdown() {
        console.log('Database Manager: Flushing all databases to disk...');
        await this.saveAll();
        console.log('Database Manager: All databases flushed.');
    }
}

// One manager per resolved directory, so bridge + direct LOG writers for the
// same directory share database instances (no whole-file overwrite races).
const registry = new Map();

function getDatabaseManager(dirOrOptions) {
    const options = typeof dirOrOptions === 'string'
        ? { dir: dirOrOptions }
        : (dirOrOptions || {});
    const dir = resolveDbDir(options);
    let manager = registry.get(dir);
    if (!manager) {
        manager = new DatabaseManager({ dir });
        registry.set(dir, manager);
    }
    return manager;
}

const DatabaseManager_Instance = getDatabaseManager();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        DatabaseManager,
        DatabaseManager_Instance,
        getDatabaseManager,
        NationDatabase,
        PlayerDatabase,
        AllianceDatabase,
        WarDatabase,
        TreatyDatabase,
        GlobalDatabase,
        SportsDatabase,
        MessageDatabase,
        ForumDatabase,
        WorldBankDatabase,
        AnalyticsDatabase,
        AccountDatabase,
        SessionDatabase,
        MarketDatabase,
        MotionsDatabase,
        VotesDatabase,
        TradesDatabase,
        MapDatabase,
        GoalsDatabase,
        RelicsDatabase,
        CasinoDatabase,
        WrestlingDatabase,
        SportsMetaDatabase,
        NotificationDatabase,
        BaseDatabase
    };
}

if (typeof window !== 'undefined') {
    window.DatabaseManager = DatabaseManager_Instance;
    window.DatabaseManagerClass = DatabaseManager;
}
