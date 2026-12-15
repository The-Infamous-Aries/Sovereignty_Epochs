/**
 * Persistence Initialization for Empire Wars
 *
 * Boot: report per-domain record counts loaded from saves/db/*.json and
 * run the bridge boot invariants (nations.ids == players.ids, FK orphan
 * warnings). The persistence bridge (core/persistence-bridge.js) owns all
 * mirror-domain writes at transact commit; there is no EventBus auto-save.
 * Shutdown: flush all databases to disk as a safety net.
 */

const { DatabaseManager_Instance: dbManager } = require('./database-manager');
const bridge = require('./persistence-bridge');
const { logger } = require('./persistence-logger');

let isInitialized = false;
let initializing = false;

async function initializePersistence() {
    if (isInitialized) return;

    if (initializing) {
        while (initializing && !isInitialized) {
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        return;
    }

    initializing = true;

    try {
        const report = bridge.loadReport(dbManager);
        let totalRecords = 0;
        for (const count of Object.values(report)) totalRecords += count;
        logger.verify(`load report complete: ${totalRecords} records across ${Object.keys(report).length} domains`);
        bridge.verify(dbManager);

        isInitialized = true;
        logger.verify('initialization complete (bridge registration: transact commit flush)');
    } catch (error) {
        console.error('[Persistence] Initialization failed:', error);
        throw error;
    } finally {
        initializing = false;
    }
}

async function shutdownPersistence() {
    if (!isInitialized) return;

    console.log('[Persistence] Flushing all data to saves/db/...');

    try {
        const results = await dbManager.saveAll();
        for (const [domain, status] of Object.entries(results)) {
            console.log(`[Persistence] ${domain}: ${status}`);
        }
        console.log('[Persistence] All data flushed to disk');
    } catch (error) {
        console.error('[Persistence] Shutdown flush failed:', error);
    } finally {
        isInitialized = false;
    }
}

function getPersistenceStatus() {
    return {
        initialized: isInitialized,
        databases: dbManager.getDatabasesStatus()
    };
}

if (typeof process !== 'undefined' && process.on) {
    for (const signal of ['SIGINT', 'SIGTERM']) {
        process.on(signal, async () => {
            console.log(`\n[Persistence] Received ${signal}, shutting down...`);
            await shutdownPersistence();
            process.exit(0);
        });
    }

    process.on('uncaughtException', async (error) => {
        console.error('[Persistence] Uncaught exception:', error);
        await shutdownPersistence();
        process.exit(1);
    });

    process.on('unhandledRejection', async (reason) => {
        console.error('[Persistence] Unhandled rejection:', reason);
        await shutdownPersistence();
        process.exit(1);
    });
}

module.exports = {
    initializePersistence,
    shutdownPersistence,
    getPersistenceStatus
};

if (typeof window !== 'undefined') {
    window.PersistenceInit = module.exports;
}
