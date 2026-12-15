/**
 * Trades Database - offers, diplomacy aid, trade-aid slots (LOG policy)
 * Loose schema: records keep live server field names verbatim; only
 * id/kind/status and party FKs are indexed. Validation beyond that is
 * the bridge's responsibility.
 * Persisted to: saves/db/trades.json
 */

const { BaseDatabase } = require('./base-database');

class TradesDatabase extends BaseDatabase {
    constructor(options = {}) {
        super('trades', {
            id: { type: 'string', required: true, indexed: true },
            kind: { type: 'string', indexed: true },
            status: { type: 'string', indexed: true },
            owner: { type: 'string', indexed: true },
            from: { type: 'string', indexed: true },
            to: { type: 'string', indexed: true },
            nationId: { type: 'string', indexed: true }
        }, options);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TradesDatabase };
}
