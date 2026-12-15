/**
 * Sports Meta Database - shared sports-engine singleton (bridge domain)
 * Loose schema: records keep live server field names verbatim; only
 * id/kind/status are indexed. Validation beyond that is the bridge's
 * responsibility.
 * Persisted to: saves/db/sports-meta.json
 */

const { BaseDatabase } = require('./base-database');

class SportsMetaDatabase extends BaseDatabase {
    constructor(options = {}) {
        super('sports-meta', {
            id: { type: 'string', required: true, indexed: true },
            kind: { type: 'string', indexed: true },
            status: { type: 'string', indexed: true }
        }, options);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SportsMetaDatabase };
}
