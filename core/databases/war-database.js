/**
 * War Database - Handles all war records
 * Source of truth: server/world.js (war state) + entities/Nation.js (wars array)
 * Persisted to: saves/db/wars.json
 *
 * Record field names are the live server names (attacker/defender, not
 * attackerId/defenderId). Legacy *Id inputs are mapped back to live names.
 */

const { BaseDatabase } = require('./base-database');

class WarDatabase extends BaseDatabase {
    constructor(options = {}) {
        const schema = {
            id: { type: 'string', required: true, indexed: true },
            attacker: { type: 'string', required: true, indexed: true },
            defender: { type: 'string', required: true, indexed: true },
            participants: { default: [] },
            type: { type: 'string', indexed: true },
            reason: { type: 'string' },
            status: { type: 'string', required: true, indexed: true },
            declared: { type: 'number', indexed: true },
            declaredAt: { type: 'number', indexed: true },
            round: { type: 'number', default: 0 },
            wins: { type: 'object', default: {} },
            damage: { type: 'object', default: {} },
            casualties: { type: 'object', default: {} },
            damageDealt: { type: 'object', default: {} },
            peace: { default: [] },
            peaceTerms: { type: 'object' },
            result: { type: 'string' },
            endedAt: { type: 'number' },
            endsAt: { type: 'number' },
            version: { type: 'number', default: 1 }
        };

        super('wars', schema, options);
    }

    // ─── Insert/Update overrides (map legacy *Id names back to live names) ─

    async insert(id, record) {
        const normalized = this._normalizeRecord({ ...record });
        return super.insert(id, normalized);
    }

    async update(id, updates) {
        const normalized = this._normalizeRecord({ ...updates });
        return super.update(id, normalized);
    }

    _normalizeRecord(record) {
        if (record.attacker === undefined && record.attackerId !== undefined) {
            record.attacker = record.attackerId;
        }
        delete record.attackerId;
        if (record.defender === undefined && record.defenderId !== undefined) {
            record.defender = record.defenderId;
        }
        delete record.defenderId;
        return record;
    }

    // ─── Create War (matches server/world.js format) ──────────────────

    async createWar(warData) {
        const id = warData.id || this.generateWarId();
        const now = Date.now();

        const war = {
            id,
            attacker: warData.attacker || warData.attackerId || null,
            defender: warData.defender || warData.defenderId || null,
            participants: warData.participants || [warData.attacker || warData.attackerId, warData.defender || warData.defenderId].filter(Boolean),
            type: warData.type || 'conventional',
            reason: warData.reason || '',
            status: warData.status || 'preparing',
            declared: warData.declared || now,
            round: warData.round !== undefined ? warData.round : 0,
            wins: warData.wins || {},
            damage: warData.damage || {},
            casualties: warData.casualties || {},
            damageDealt: warData.damageDealt || {},
            peace: warData.peace || [],
            peaceTerms: warData.peaceTerms || null,
            result: warData.result || null,
            endedAt: warData.endedAt || null,
            version: 1
        };

        return await this.insert(id, war);
    }

    // ─── War state mutations ──────────────────────────────────────────

    async updateWarStatus(warId, status, peaceTerms = null, result = null) {
        const updates = { status };
        if (status === 'ended' || status === 'peace') {
            updates.endedAt = Date.now();
        }
        if (peaceTerms) updates.peaceTerms = peaceTerms;
        if (result) updates.result = result;
        return await this.update(warId, updates);
    }

    async recordRound(warId, roundNum) {
        const war = this.findById(warId, ['admin']);
        if (!war) throw new Error('War not found');

        return await this.update(warId, { round: roundNum });
    }

    async recordRoundResult(warId, side, damageAmount) {
        const war = this.findById(warId, ['admin']);
        if (!war) throw new Error('War not found');

        const wins = { ...war.wins };
        wins[side] = (wins[side] || 0) + 1;

        const damage = { ...war.damage };
        damage[side] = (damage[side] || 0) + damageAmount;

        return await this.update(warId, { wins, damage, round: (war.round || 0) + 1 });
    }

    async recordCasualties(warId, side, amount) {
        const war = this.findById(warId, ['admin']);
        if (!war) throw new Error('War not found');

        const casualties = { ...war.casualties };
        casualties[side] = (casualties[side] || 0) + amount;

        return await this.update(warId, { casualties });
    }

    async recordDamage(warId, side, amount) {
        const war = this.findById(warId, ['admin']);
        if (!war) throw new Error('War not found');

        const damageDealt = { ...war.damageDealt };
        damageDealt[side] = (damageDealt[side] || 0) + amount;

        return await this.update(warId, { damageDealt, round: (war.round || 0) + 1 });
    }

    async addPeaceVote(warId, nationId) {
        const war = this.findById(warId, ['admin']);
        if (!war) throw new Error('War not found');

        const peace = [...(war.peace || [])];
        if (!peace.includes(nationId)) peace.push(nationId);

        const updates = { peace };
        if (peace.length >= 2) {
            updates.status = 'ended';
            updates.endedAt = Date.now();
            updates.result = 'White peace';
        }

        return await this.update(warId, updates);
    }

    // ─── Query helpers ──────────────────────────────────────────────────

    async findByStatus(status, permissions = ['public']) {
        return this.findByIndex('status', status, permissions);
    }

    async findActiveWars(permissions = ['public']) {
        return this.findByIndex('status', 'active', permissions);
    }

    async findPreparingWars(permissions = ['public']) {
        return this.findByIndex('status', 'preparing', permissions);
    }

    async findEndedWars(permissions = ['public']) {
        return this.findByIndex('status', 'ended', permissions);
    }

    async findByParticipant(nationId, permissions = ['public']) {
        const wars = await this.query([], {}, permissions);
        return wars.filter(w => (w.participants || []).includes(nationId));
    }

    async findByAttacker(attackerId, permissions = ['public']) {
        return this.findByIndex('attacker', attackerId, permissions);
    }

    async findByDefender(defenderId, permissions = ['public']) {
        return this.findByIndex('defender', defenderId, permissions);
    }

    async findWarsByType(type, permissions = ['public']) {
        return this.findByIndex('type', type, permissions);
    }

    async findWarsByNation(nationId, permissions = ['public']) {
        // No isActive field on wars; filter by participant instead
        const wars = await this.query([], {}, permissions);
        return wars.filter(w => w.attacker === nationId || w.defender === nationId);
    }

    // ─── Sync from entity / server state ──────────────────────────────

    /**
     * Accept server/world.js war record format and sync to DB
     */
    async syncFromWorld(warRecord) {
        const id = warRecord.id;
        if (!id) throw new Error('War has no id');

        const normalized = this._normalizeRecord({ ...warRecord });

        const existing = this.findById(id, ['admin']);
        if (existing) {
            return await this.update(id, normalized);
        } else {
            return await this.insert(id, normalized);
        }
    }

    // ─── Permissions ────────────────────────────────────────────────────

    hasPermissionToView(record, permissions) {
        if (permissions.includes('admin') || permissions.includes('game_data')) return true;
        if (permissions.includes('public')) return true;
        return false;
    }

    // ─── ID Generation ──────────────────────────────────────────────────

    generateWarId() {
        return 'war_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { WarDatabase };
}

