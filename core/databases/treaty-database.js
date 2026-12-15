/**
 * Treaty Database - Handles all treaty records
 * Source of truth: server/world.js (treaty state)
 * Persisted to: saves/db/treaties.json
 *
 * Record field names are the live server names: from/to/type/status/
 * createdAt/expiresAt/acceptedAt/endsAt/duration/compensation.
 */

const { BaseDatabase } = require('./base-database');

class TreatyDatabase extends BaseDatabase {
    constructor(options = {}) {
        const schema = {
            id: { type: 'string', required: true, indexed: true },
            from: { type: 'string', required: true, indexed: true },
            to: { type: 'string', required: true, indexed: true },
            type: { type: 'string', required: true, indexed: true },
            status: { type: 'string', required: true, indexed: true },
            createdAt: { type: 'number', indexed: true },
            acceptedAt: { type: 'number' },
            endsAt: { type: 'number' },
            expiresAt: { type: 'number', indexed: true },
            duration: { type: 'number' },
            compensation: { type: 'number', default: 0 },
            version: { type: 'number', default: 1 }
        };

        super('treaties', schema, options);
    }

    async createTreaty(treatyData) {
        const id = treatyData.id || this.generateTreatyId();

        const treaty = {
            ...treatyData,
            id,
            from: treatyData.from || treatyData.partyA,
            to: treatyData.to || treatyData.partyB,
            type: treatyData.type || 'peace',
            status: treatyData.status || 'pending',
            createdAt: treatyData.createdAt || Date.now(),
            acceptedAt: treatyData.acceptedAt || null,
            endsAt: treatyData.endsAt !== undefined ? treatyData.endsAt : null,
            expiresAt: treatyData.expiresAt || null,
            duration: treatyData.duration || null,
            compensation: treatyData.compensation !== undefined ? treatyData.compensation : 0,
            version: 1
        };
        delete treaty.partyA;
        delete treaty.partyB;
        delete treaty.createdBy;

        return await this.insert(id, treaty);
    }

    async acceptTreaty(treatyId) {
        return await this.update(treatyId, { status: 'active', acceptedAt: Date.now() });
    }

    async endTreaty(treatyId) {
        return await this.update(treatyId, { status: 'ended', endsAt: Date.now() });
    }

    async rejectTreaty(treatyId) {
        return await this.update(treatyId, { status: 'rejected', endsAt: Date.now() });
    }

    async expireTreaty(treatyId) {
        return await this.update(treatyId, { status: 'expired', endsAt: Date.now() });
    }

    async syncFromEntity(treatyEntity) {
        const serialized = treatyEntity.serialize ? treatyEntity.serialize() : treatyEntity;
        const id = serialized.id || treatyEntity.id;
        if (!id) throw new Error('Treaty has no id');
        const existing = this.findById(id, ['admin']);
        if (existing) {
            return await this.update(id, serialized);
        } else {
            return await this.insert(id, serialized);
        }
    }

    async findByParty(nationId, permissions = ['public']) {
        const treaties = await this.query([], {}, permissions);
        return treaties.filter(t => t.from === nationId || t.to === nationId);
    }

    async findActiveTreaties(permissions = ['public']) {
        return this.findByIndex('status', 'active', permissions);
    }

    async findTreatiesByType(type, permissions = ['public']) {
        return this.findByIndex('type', type, permissions);
    }

    async findPendingTreaties(permissions = ['public']) {
        return this.findByIndex('status', 'pending', permissions);
    }

    hasPermissionToView(record, permissions) {
        if (permissions.includes('admin') || permissions.includes('game_data')) return true;
        if (permissions.includes('public')) return true;
        return false;
    }

    generateTreatyId() {
        return 'treaty_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TreatyDatabase };
}
