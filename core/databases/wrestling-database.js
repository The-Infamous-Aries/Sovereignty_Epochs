/**
 * Wrestling Database - promotions, wrestlers, meta (bridge domain)
 * Loose schema: records keep live server field names verbatim; only
 * id/kind/status are indexed. Validation beyond that is the bridge's
 * responsibility.
 * Persisted to: saves/db/wrestling.json
 */

const { BaseDatabase } = require('./base-database');

class WrestlingDatabase extends BaseDatabase {
    constructor(options = {}) {
        super('wrestling', {
            id: { type: 'string', required: true, indexed: true },
            kind: { type: 'string', indexed: true },
            status: { type: 'string', indexed: true }
        }, options);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { WrestlingDatabase };
}
