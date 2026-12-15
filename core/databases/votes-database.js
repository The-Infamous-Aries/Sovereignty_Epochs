/**
 * Votes Database - election singleton + ballots (persistence bridge domain)
 * Loose schema: records keep live server field names verbatim; only
 * id/kind/status are indexed. Validation beyond that is the bridge's
 * responsibility.
 * Persisted to: saves/db/votes.json
 */

const { BaseDatabase } = require('./base-database');

class VotesDatabase extends BaseDatabase {
    constructor(options = {}) {
        super('votes', {
            id: { type: 'string', required: true, indexed: true },
            kind: { type: 'string', indexed: true },
            status: { type: 'string', indexed: true }
        }, options);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VotesDatabase };
}
