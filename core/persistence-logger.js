/**
 * Structured persistence logger. Never logs record bodies or secrets
 * (passwords, tokens, hashes) — only domains, counts, revisions and ids.
 */

function createPersistenceLogger() {
    return {
        load(domain, records) {
            console.log(`[persist:load] domain=${domain} records=${records}`);
        },
        flush(revision, domain, upserts, deletes) {
            console.log(`[persist:flush] rev=${revision} domain=${domain} upserts=${upserts} deletes=${deletes}`);
        },
        verify(message) {
            console.log(`[persist:verify] ${message}`);
        },
        error(message) {
            console.error(`[persist:error] ${message}`);
        }
    };
}

const logger = createPersistenceLogger();

module.exports = { createPersistenceLogger, logger };
