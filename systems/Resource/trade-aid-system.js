/**
 * Trade & Aid System - Unified nation-to-nation resource/currency exchange
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Handles aid and trade proposals between nations with shared slot management.
 * Each nation gets 5 slots (shared between aid and trade). Slots free after
 * a 3-day falloff period following acceptance or rejection.
 *
 * Aid limits:
 *   - Max 1000 units per resource stage
 *   - Max 5000 total resource units across all stages/types
 *   - Max $25M currency
 *
 * Trade limits:
 *   - Max 5000 units per resource type (across all stages)
 *   - Max 25000 total resource units across all types/stages
 *   - Max $25M currency
 *
 * Currency conversion via World Bank rates when sender/receiver use different currencies.
 */

var _global = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {});
var FALLOFF_DAYS = 3;
var FALLOFF_MS = FALLOFF_DAYS * 24 * 60 * 60 * 1000;
var SLOT_COUNT = 5;

// Aid limits (base, scaled by Assistance skill)
var AID_MAX_PER_STAGE = 1000;
var AID_MAX_TOTAL_RESOURCES = 5000;
var AID_MAX_CURRENCY = 10_000_000;

// Trade limits (base, scaled by Assistance skill)
var TRADE_MAX_PER_RESOURCE = 1000;
var TRADE_MAX_TOTAL_RESOURCES = 5000;
var TRADE_MAX_CURRENCY = 10_000_000;

// Base slot counts (base 1 each, +1 per Envoys skill level)
var BASE_TRADE_SLOTS = 1;
var BASE_AID_SLOTS = 1;

var MINERALS = ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline'];
var STAGES = ['raw', 'stage1', 'stage2', 'stage3', 'manufactured'];
var FLAT_RESOURCES = ['food', 'water'];

class TradeAidSystem {
    constructor() {
        this.slots = {}; // { [nationId]: { [slotId]: slotData } }
        this.isInitialized = false;
    }

    initialize() {
        if (this.isInitialized) return;
        this.isInitialized = true;
        console.log('TradeAidSystem initialized');
        _global.EventBus?.emit('trade_aid_system_initialized');
    }

    // Restore slots from saved state
    restore(savedSlots) {
        if (savedSlots && typeof savedSlots === 'object') {
            this.slots = savedSlots;
        } else {
            this.slots = {};
        }
    }

    // ═══════════════════════════════════════════════════════════════════
    // SLOT MANAGEMENT
    // ═══════════════════════════════════════════════════════════════════

    _ensureNationSlots(nationId) {
        if (!this.slots[nationId]) {
            this.slots[nationId] = {};
        }
        return this.slots[nationId];
    }

    _generateSlotId() {
        return `ta_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    _countActiveSlots(nationId, type) {
var nationSlots = this.slots[nationId];
        if (!nationSlots) return 0;
var count = 0;
        for (const slot of Object.values(nationSlots)) {
            if ((slot.slotType || 'trade') === type &&
                (slot.status === 'pending' || slot.status === 'countered' || slot.status === 'accepted' || slot.status === 'returning')) {
                count++;
            }
        }
        return count;
    }

    _getFreeSlot(nationId, type) {
var nationSlots = this.slots[nationId];
        if (!nationSlots) return null;
var now = Date.now();
        for (const [slotId, slot] of Object.entries(nationSlots)) {
            if ((slot.slotType || 'trade') === type &&
                (slot.status === 'completed' || slot.status === 'falling_off' || slot.status === 'rejected' || slot.status === 'returning')) {
                if (slot.falloffAt && now >= slot.falloffAt) {
                    delete nationSlots[slotId];
                    return slotId;
                }
            }
        }
        return null;
    }

    _allocateSlot(nationId, type = 'trade', envoysLevel = 0) {
var nationSlots = this._ensureNationSlots(nationId);
var freeSlot = this._getFreeSlot(nationId, type);
        if (freeSlot) return freeSlot;
var activeCount = this._countActiveSlots(nationId, type);
// Base 1 slot + Envoys skill level (max 10 → 11 slots)
var maxSlots = BASE_TRADE_SLOTS + Math.floor(envoysLevel);
        if (activeCount >= maxSlots) return null;
var slotId = this._generateSlotId();
        nationSlots[slotId] = { id: slotId, slotType: type };
        return slotId;
    }

    // ═══════════════════════════════════════════════════════════════════
    // RESOURCE VALIDATION
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Validate resource amounts for aid.
     * resources: { [resourceKey]: { [stage]: number } } or { [flatKey]: number }
     * envoysLevel: Envoys skill level (for slot counts - handled elsewhere)
     * assistanceLevel: Assistance skill level (for cap multiplier)
     * Returns { valid, reasons }
     */
    _validateAidResources(resources, assistanceLevel = 0) {
var reasons = [];
var totalUnits = 0;
// Assistance: +50% per level on caps (max 500% at level 10 = 6x base)
var assistMult = 1 + (assistanceLevel * 0.5);
var maxPerStage = Math.floor(AID_MAX_PER_STAGE * assistMult);
var maxTotal = Math.floor(AID_MAX_TOTAL_RESOURCES * assistMult);

        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
            if (isMineral) {
                // Staged resource: { raw: N, stage1: N, ... }
                for (const [stage, amount] of Object.entries(value)) {
                    if (!STAGES.includes(stage)) {
                        reasons.push(`Invalid stage '${stage}' for ${key}`);
                        continue;
                    }
                    if (!Number.isInteger(amount) || amount < 0) {
                        reasons.push(`Invalid amount for ${key}-${stage}`);
                        continue;
                    }
                    if (amount > maxPerStage) {
                        reasons.push(`${key}-${stage}: max ${maxPerStage} units per stage`);
                    }
                    totalUnits += amount;
                }
            } else if (FLAT_RESOURCES.includes(key)) {
                // Flat resource: food, water
var amount = typeof value === 'number' ? value : (value.amount || 0);
                if (!Number.isInteger(amount) || amount < 0) {
                    reasons.push(`Invalid amount for ${key}`);
                    continue;
                }
                if (amount > maxPerStage) {
                    reasons.push(`${key}: max ${maxPerStage} units`);
                }
                totalUnits += amount;
            } else {
                reasons.push(`Unknown resource '${key}'`);
            }
        }

        if (totalUnits > maxTotal) {
            reasons.push(`Total resources: max ${maxTotal} units (requested ${totalUnits})`);
        }

        return { valid: reasons.length === 0, reasons, totalUnits };
    }

    /**
     * Validate resource amounts for trade.
     * resources: { [resourceKey]: { [stage]: number } } or { [flatKey]: number }
     * assistanceLevel: Assistance skill level (for cap multiplier)
     * Returns { valid, reasons }
     */
    _validateTradeResources(resources, assistanceLevel = 0) {
var reasons = [];
var typeTotals = {}; // resource type -> total across stages
var grandTotal = 0;
// Assistance: +50% per level on caps (max 500% at level 10 = 6x base)
var assistMult = 1 + (assistanceLevel * 0.5);
var maxPerResource = Math.floor(TRADE_MAX_PER_RESOURCE * assistMult);
var maxTotal = Math.floor(TRADE_MAX_TOTAL_RESOURCES * assistMult);

        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money' || key === 'relics') continue;
var isMineral = MINERALS.includes(key);
            if (isMineral) {
var typeTotal = 0;
                for (const [stage, amount] of Object.entries(value)) {
                    if (!STAGES.includes(stage)) {
                        reasons.push(`Invalid stage '${stage}' for ${key}`);
                        continue;
                    }
                    if (!Number.isInteger(amount) || amount < 0) {
                        reasons.push(`Invalid amount for ${key}-${stage}`);
                        continue;
                    }
                    typeTotal += amount;
                    grandTotal += amount;
                }
                typeTotals[key] = typeTotal;
                if (typeTotal > maxPerResource) {
                    reasons.push(`${key}: max ${maxPerResource} units per type (requested ${typeTotal})`);
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                if (!Number.isInteger(amount) || amount < 0) {
                    reasons.push(`Invalid amount for ${key}`);
                    continue;
                }
                typeTotals[key] = amount;
                grandTotal += amount;
                if (amount > maxPerResource) {
                    reasons.push(`${key}: max ${maxPerResource} units`);
                }
            } else {
                reasons.push(`Unknown resource '${key}'`);
            }
        }

        if (grandTotal > maxTotal) {
            reasons.push(`Total resources: max ${maxTotal} units (requested ${grandTotal})`);
        }

        // Relics: separate category, { [relicId]: 1 }
var relics = resources.relics;
        if (relics) {
            if (typeof relics !== 'object' || Array.isArray(relics)) {
                reasons.push('Relics must be an object { [relicId]: 1 }');
            } else {
                for (const [relicId, qty] of Object.entries(relics)) {
                    if (!_global.RelicSystem || !_global.RelicSystem.getRelic(relicId)) {
                        reasons.push(`Unknown relic '${relicId}'`);
                    }
                    if (qty !== 1) {
                        reasons.push(`Relic '${relicId}' quantity must be exactly 1`);
                    }
                }
            }
        }

        return { valid: reasons.length === 0, reasons, grandTotal };
    }

    // ═══════════════════════════════════════════════════════════════════
    // CURRENCY CONVERSION
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Convert currency amount from one currency to another using World Bank rates.
     * @param {number} amount - Amount in sender's currency
     * @param {string} fromCurrency - Sender's currency key
     * @param {string} toCurrency - Receiver's currency key
     * @param {object} world - World instance (for currency rates)
     * @returns {number} Converted amount
     */
    _convertCurrency(amount, fromCurrency, toCurrency, world) {
        if (fromCurrency === toCurrency) return amount;
var fromRate = world?.getCurrencyRate?.(fromCurrency) ?? 100;
var toRate = world?.getCurrencyRate?.(toCurrency) ?? 100;
var moneyValue = amount * fromRate;
        return Math.floor(moneyValue / toRate);
    }

    // ═══════════════════════════════════════════════════════════════════
    // RESOURCE / RELIC TRANSFER HELPERS
    // Centralize mineral+flat resource and relic movements so every transfer
    // (propose, accept, reject, counter) credits/debits the correct nation
    // consistently. Money is handled separately (currency conversion).
    // ═══════════════════════════════════════════════════════════════════

    // Credit mineral + flat resources to a nation (skips money & relics).
    _creditResources(world, nation, resources) {
        if (!resources) return;
        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money' || key === 'relics') continue;
            if (MINERALS.includes(key)) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) world.resourceSystem.addResource(nation, `${key}-${stage}`, amount);
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amt = typeof value === 'number' ? value : (value.amount || 0);
                if (amt > 0) world.resourceSystem.addResource(nation, key, amt);
            }
        }
    }

    // Debit mineral + flat resources from a nation (skips money & relics).
    _debitResources(world, nation, resources) {
        if (!resources) return;
        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money' || key === 'relics') continue;
            if (MINERALS.includes(key)) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) world.resourceSystem.deductResource(nation, `${key}-${stage}`, amount);
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amt = typeof value === 'number' ? value : (value.amount || 0);
                if (amt > 0) world.resourceSystem.deductResource(nation, key, amt);
            }
        }
    }

    // Validate a nation holds enough mineral + flat resources. Returns error string or null.
    _checkResources(world, nation, resources, label) {
        if (!resources) return null;
        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money' || key === 'relics') continue;
            if (MINERALS.includes(key)) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) {
var has = world.resourceSystem?.getResourceAmount?.(nation, `${key}-${stage}`) ?? 0;
                        if (has < amount) return `Not enough ${key}-${stage}${label ? ' ' + label : ''}`;
                    }
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amt = typeof value === 'number' ? value : (value.amount || 0);
                if (amt > 0) {
var has = world.resourceSystem?.getResourceAmount?.(nation, key) ?? 0;
                    if (has < amt) return `Not enough ${key}${label ? ' ' + label : ''}`;
                }
            }
        }
        return null;
    }


    // Credit relics to a nation. relicData may be { weeksRemaining } or a plain marker;
    // weeksRemaining is converted back to an expiresAt timestamp.
    _creditRelics(world, nation, relics) {
        if (!relics) return;
        const DAY = 24 * 60 * 60 * 1000;
        const now = Date.now();
        for (const [relicId, relicData] of Object.entries(relics)) {
var weeksRemaining = relicData && typeof relicData === 'object' ? (relicData.weeksRemaining || 0) : 0;
            // Convert remaining-weeks hint back into a real expiry timestamp
var expiresAt = weeksRemaining > 0 ? now + weeksRemaining * 7 * DAY : now + 7 * DAY;
var relicEntry = {
                relicId,
                acquiredAtDay: world.state ? world.state.day : 0,
                expiresAt,
                weeksTotal: weeksRemaining,
                weeksRemaining,
            };
            nation.relics = nation.relics || [];
            nation.relics.push(relicEntry);
            // Update the LIVE relicSystem instance (not the stale state copy)
            if (world.relicSystem) {
                world.relicSystem.addToActiveRelics({ ...relicEntry, holderNationId: nation.id });
            }
        }
    }

    // Debit relics from a nation (escrow). Returns a captured map { relicId: { weeksRemaining } }
    // holding each formerly-held relic's remaining weeks, so transfers/refunds preserve timers.
    _debitRelics(world, nation, relics) {
        if (!relics) return null;
var captured = {};
var relicIds = Object.keys(relics);
        for (const relicId of relicIds) {
var held = (nation.relics || []).find(r => r.relicId === relicId);
            captured[relicId] = { weeksRemaining: held ? (held.weeksRemaining || 0) : 0 };
        }
        nation.relics = (nation.relics || []).filter(r => !relicIds.includes(r.relicId));
        // Update the LIVE relicSystem instance
        if (world.relicSystem) {
            world.relicSystem.removeFromActiveRelics(nation.id, relicIds);
        }
        return captured;
    }

    _checkRelics(nation, relics, label) {
        if (!relics) return null;
        for (const relicId of Object.keys(relics)) {
            if (!nation.relics || !nation.relics.some(r => r.relicId === relicId)) {
                return `You do not hold relic: ${relicId}${label ? ' ' + label : ''}`;
            }
        }
        return null;
    }

    // ═══════════════════════════════════════════════════════════════════
    // AID
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Propose aid from one nation to another.
     * @param {object} world - World instance
     * @param {string} fromNationId - Sender nation ID
     * @param {string} toNationId - Receiver nation ID
     * @param {object} sending - { money: number, resources: { ... } }
     * @param {number} envoysLevel - Envoys skill level (for slot counts)
     * @param {number} assistanceLevel - Assistance skill level (for caps)
     * @returns {object} { success, slotId, error }
     */
    proposeAid(world, fromNationId, toNationId, sending, envoysLevel = 0, assistanceLevel = 0) {
var fromNation = world.nation(fromNationId)?.nation;
var toNation = world.nation(toNationId)?.nation;
        if (!fromNation || !toNation) {
            return { success: false, error: 'Nation not found' };
        }
        if (fromNationId === toNationId) {
            return { success: false, error: 'Cannot send aid to yourself' };
        }

        // Check slot availability (Envoys skill adds +1 aid slot per level)
var slotId = this._allocateSlot(fromNationId, 'aid', envoysLevel);
        if (!slotId) {
var maxAidSlots = BASE_AID_SLOTS + Math.floor(envoysLevel);
            return { success: false, error: `All ${maxAidSlots} aid slots are occupied` };
        }

        // Validate currency
var money = Number(sending.money) || 0;
        if (money < 0) {
            return { success: false, error: 'Invalid currency amount' };
        }
// Assistance: +50% per level on currency cap (base 10M → 50M at level 10)
var assistMult = 1 + (assistanceLevel * 0.5);
var maxCurrency = Math.floor(AID_MAX_CURRENCY * assistMult);
        if (money > maxCurrency) {
            return { success: false, error: `Max $${maxCurrency.toLocaleString()} currency per aid` };
        }

        // Validate resources
var resources = sending.resources || {};
var resValidation = this._validateAidResources(resources, assistanceLevel);
        if (!resValidation.valid) {
            return { success: false, error: resValidation.reasons.join('; ') };
        }

        // Check sender affordability
var fromCurrency = fromNation.currency || 'epoch';
var toCurrency = toNation.currency || 'epoch';
var convertedMoney = money;
        if (fromCurrency !== toCurrency) {
            convertedMoney = this._convertCurrency(money, fromCurrency, toCurrency, world);
        }

        // Check sender has enough money in their currency
        if (money > 0 && fromNation.money < money) {
            return { success: false, error: 'Insufficient funds' };
        }

        // Check sender has enough resources
        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
            if (isMineral) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) {
var compoundKey = `${key}-${stage}`;
var has = world.resourceSystem?.getResourceAmount?.(fromNation, compoundKey) ?? 0;
                        if (has < amount) {
                            return { success: false, error: `Not enough ${compoundKey}` };
                        }
                    }
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                if (amount > 0) {
var has = world.resourceSystem?.getResourceAmount?.(fromNation, key) ?? 0;
                    if (has < amount) {
                        return { success: false, error: `Not enough ${key}` };
                    }
                }
            }
        }

        // Deduct from sender immediately (held in escrow until accepted)
        if (money > 0) {
            fromNation.money -= money;
        }
        for (const [key, value] of Object.entries(resources)) {
            if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
            if (isMineral) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) {
var compoundKey = `${key}-${stage}`;
                        world.resourceSystem.deductResource(fromNation, compoundKey, amount);
                    }
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                if (amount > 0) {
                    world.resourceSystem.deductResource(fromNation, key, amount);
                }
            }
        }
var now = Date.now();
var slotData = {
            id: slotId,
            type: 'aid',
            fromNationId,
            toNationId,
            fromCurrency,
            toCurrency,
            sending: {
                money,
                resources: { ...resources },
                convertedMoney,
            },
            receiving: null,
            status: 'pending',
            createdAt: now,
            respondedAt: null,
            acceptedAt: null,
            counterOffer: null,
            canCounter: false,
            falloffAt: null,
        };

        this._ensureNationSlots(fromNationId)[slotId] = slotData;

        return { success: true, slotId };
    }

    /**
     * Respond to an aid proposal (accept/reject).
     * @param {object} world - World instance
     * @param {string} slotId - Slot ID
     * @param {string} respondingNationId - Nation responding (must be receiver)
     * @param {boolean} accept - True to accept, false to reject
     * @returns {object} { success, error }
     */
    respondToAid(world, slotId, respondingNationId, accept) {
var slot = this._findSlot(slotId);
        if (!slot) {
            return { success: false, error: 'Trade/aid slot not found' };
        }
        if (slot.type !== 'aid') {
            return { success: false, error: 'Slot is not an aid proposal' };
        }
        if (slot.toNationId !== respondingNationId) {
            return { success: false, error: 'Only the receiver can respond to aid' };
        }
        if (slot.status !== 'pending') {
            return { success: false, error: `Aid is already ${slot.status}` };
        }
var now = Date.now();
var toNation = world.nation(respondingNationId)?.nation;
var fromNation = world.nation(slot.fromNationId)?.nation;
        if (!toNation || !fromNation) {
            return { success: false, error: 'Nation not found' };
        }

        slot.respondedAt = now;

        if (accept) {
            const { money, resources: sendingResources, convertedMoney } = slot.sending;

            if (convertedMoney > 0) {
                toNation.money += convertedMoney;
            }

            for (const [key, value] of Object.entries(sendingResources)) {
                if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
                if (isMineral) {
                    for (const [stage, amount] of Object.entries(value)) {
                        if (amount > 0) {
var compoundKey = `${key}-${stage}`;
                            world.resourceSystem.addResource(toNation, compoundKey, amount);
                        }
                    }
                } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                    if (amount > 0) {
                        world.resourceSystem.addResource(toNation, key, amount);
                    }
                }
            }

            slot.status = 'accepted';
            slot.acceptedAt = now;
            slot.falloffAt = now + FALLOFF_MS;
        } else {
            const { money, resources } = slot.sending;

            if (money > 0) {
                fromNation.money += money;
            }
            for (const [key, value] of Object.entries(resources)) {
                if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
                if (isMineral) {
                    for (const [stage, amount] of Object.entries(value)) {
                        if (amount > 0) {
var compoundKey = `${key}-${stage}`;
                            world.resourceSystem.addResource(fromNation, compoundKey, amount);
                        }
                    }
                } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                    if (amount > 0) {
                        world.resourceSystem.addResource(fromNation, key, amount);
                    }
                }
            }

            slot.status = 'rejected';
            slot.falloffAt = now + FALLOFF_MS;
        }

        return { success: true };
    }

    // ═══════════════════════════════════════════════════════════════════
    // TRADE
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Propose a trade between two nations.
     * @param {object} world - World instance
     * @param {string} fromNationId - Sender nation ID
     * @param {string} toNationId - Receiver nation ID
     * @param {object} sending - { money: number, resources: { ... } } what sender gives
     * @param {object} receiving - { money: number, resources: { ... } } what sender wants
     * @param {number} envoysLevel - Envoys skill level (for slot counts)
     * @param {number} assistanceLevel - Assistance skill level (for caps)
     * @returns {object} { success, slotId, error }
     */
    proposeTrade(world, fromNationId, toNationId, sending, receiving, envoysLevel = 0, assistanceLevel = 0) {
var fromNation = world.nation(fromNationId)?.nation;
var toNation = world.nation(toNationId)?.nation;
        if (!fromNation || !toNation) {
            return { success: false, error: 'Nation not found' };
        }
        if (fromNationId === toNationId) {
            return { success: false, error: 'Cannot trade with yourself' };
        }

        // Check slot availability (Envoys skill adds +1 trade slot per level)
var slotId = this._allocateSlot(fromNationId, 'trade', envoysLevel);
        if (!slotId) {
var maxTradeSlots = BASE_TRADE_SLOTS + Math.floor(envoysLevel);
            return { success: false, error: `All ${maxTradeSlots} trade slots are occupied` };
        }

        // Validate sending resources
var sendRes = sending.resources || {};
var sendValidation = this._validateTradeResources(sendRes, assistanceLevel);
        if (!sendValidation.valid) {
            return { success: false, error: `Sending: ${sendValidation.reasons.join('; ')}` };
        }

        // Validate receiving resources
var recvRes = receiving.resources || {};
var recvValidation = this._validateTradeResources(recvRes);
        if (!recvValidation.valid) {
            return { success: false, error: `Receiving: ${recvValidation.reasons.join('; ')}` };
        }

        // Validate currency
var sendMoney = Number(sending.money) || 0;
var recvMoney = Number(receiving.money) || 0;
var fromCurrency = fromNation.currency || 'epoch';
var toCurrency = toNation.currency || 'epoch';

        // Check sender affordability for what they're sending
        if (sendMoney > 0 && fromNation.money < sendMoney) {
            return { success: false, error: 'Insufficient funds for sending currency' };
        }

        // Validate relics being sent: sender must hold them
var sendRelics = sendRes.relics;
        if (sendRelics) {
var relicSystem = _global.relicSystem || _global.RelicSystem;
            for (const [relicId, qty] of Object.entries(sendRelics)) {
                if (!fromNation.relics || !fromNation.relics.some(r => r.relicId === relicId)) {
                    return { success: false, error: `You do not hold relic: ${relicId}` };
                }
            }
        }

        for (const [key, value] of Object.entries(sendRes)) {
            if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
            if (isMineral) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) {
var compoundKey = `${key}-${stage}`;
var has = world.resourceSystem?.getResourceAmount?.(fromNation, compoundKey) ?? 0;
                        if (has < amount) {
                            return { success: false, error: `Not enough ${compoundKey} to send` };
                        }
                    }
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                if (amount > 0) {
var has = world.resourceSystem?.getResourceAmount?.(fromNation, key) ?? 0;
                    if (has < amount) {
                        return { success: false, error: `Not enough ${key} to send` };
                    }
                }
            }
        }

        // Deduct sender's sending side (held in escrow)
        if (sendMoney > 0) {
            fromNation.money -= sendMoney;
        }
        for (const [key, value] of Object.entries(sendRes)) {
            if (key === 'money') continue;
var isMineral = MINERALS.includes(key);
            if (isMineral) {
                for (const [stage, amount] of Object.entries(value)) {
                    if (amount > 0) {
var compoundKey = `${key}-${stage}`;
                        world.resourceSystem.deductResource(fromNation, compoundKey, amount);
                    }
                }
            } else if (FLAT_RESOURCES.includes(key)) {
var amount = typeof value === 'number' ? value : (value.amount || 0);
                if (amount > 0) {
                    world.resourceSystem.deductResource(fromNation, key, amount);
                }
            }
        }

        // Deduct relics from sender (held in escrow); capture each held relic's
        // weeksRemaining so the slot stores it and later transfers/refunds preserve timers.
        if (sendRelics) {
var capturedRelics = {};
            for (const relicId of Object.keys(sendRelics)) {
var held = (fromNation.relics || []).find(r => r.relicId === relicId);
                capturedRelics[relicId] = { weeksRemaining: held ? (held.weeksRemaining || 0) : 0 };
            }
            fromNation.relics = (fromNation.relics || []).filter(r => !Object.keys(sendRelics).includes(r.relicId));
            fromNation.relics = (fromNation.relics || []).filter(r => !Object.keys(sendRelics).includes(r.relicId));
            if (world.relicSystem) {
                world.relicSystem.removeFromActiveRelics(fromNation.id, Object.keys(sendRelics));
            }
            sendRes.relics = capturedRelics;   // store captured (with weeksRemaining) into the slot
        }
var now = Date.now();
var slotData = {
            id: slotId,
            type: 'trade',
            fromNationId,
            toNationId,
            fromCurrency,
            toCurrency,
            sending: {
                money: sendMoney,
                resources: { ...sendRes },
            },
            receiving: {
                money: recvMoney,
                resources: { ...recvRes },
            },
            status: 'pending',
            createdAt: now,
            respondedAt: null,
            acceptedAt: null,
            counterOffer: null,
            canCounter: true,
            falloffAt: null,
        };

        this._ensureNationSlots(fromNationId)[slotId] = slotData;

        return { success: true, slotId };
    }

    /**
     * Respond to a trade proposal (accept/reject/counter).
     * @param {object} world - World instance
     * @param {string} slotId - Slot ID
     * @param {string} respondingNationId - Nation responding (must be receiver)
     * @param {boolean} accept - True to accept, false to reject
     * @param {object|null} counterOffer - { sending, receiving } if countering
     * @returns {object} { success, error }
     */
    respondToTrade(world, slotId, respondingNationId, accept, counterOffer = null) {
var slot = this._findSlot(slotId);
        if (!slot) {
            return { success: false, error: 'Trade/aid slot not found' };
        }
        if (slot.type !== 'trade') {
            return { success: false, error: 'Slot is not a trade proposal' };
        }
        if (slot.toNationId !== respondingNationId) {
            return { success: false, error: 'Only the receiver can respond to trade' };
        }
        if (slot.status !== 'pending' && slot.status !== 'countered') {
            return { success: false, error: `Trade is already ${slot.status}` };
        }
var now = Date.now();
var toNation = world.nation(respondingNationId)?.nation;
var fromNation = world.nation(slot.fromNationId)?.nation;
        if (!toNation || !fromNation) {
            return { success: false, error: 'Nation not found' };
        }

        slot.respondedAt = now;

        if (accept) {
var terms = slot.counterOffer || {
                sending: slot.sending,
                receiving: slot.receiving,
            };
var toSendMoney = terms.receiving.money || 0;
var toSendRes = terms.receiving.resources || {};
var fromSendMoney = terms.sending.money || 0;
var fromSendRes = terms.sending.resources || {};
var fromSendRelics = fromSendRes.relics;
var toSendRelics = toSendRes.relics;

            // --- Validate receiver can pay their side BEFORE any transfer ---
            if (toSendMoney > 0 && toNation.money < toSendMoney) {
                return { success: false, error: 'Insufficient funds for receiving currency' };
            }
var toResErr = this._checkResources(world, toNation, toSendRes, 'to complete trade');
            if (toResErr) return { success: false, error: toResErr };
var toRelicErr = this._checkRelics(toNation, toSendRelics, 'to complete trade');
            if (toRelicErr) return { success: false, error: toRelicErr };

            // Validate receiver can hold relics from sender
            if (fromSendRelics) {
var recvCount = toNation.relics ? toNation.relics.length : 0;
                if (recvCount + Object.keys(fromSendRelics).length > 2) {
                    return { success: false, error: 'Receiver would hold too many relics' };
                }
            }
            // Validate sender can hold relics from receiver
            if (toSendRelics) {
var senderCount = fromNation.relics ? fromNation.relics.length : 0;
                if (senderCount + Object.keys(toSendRelics).length > 2) {
                    return { success: false, error: 'You would hold too many relics' };
                }
            }

            // 1. Deliver from-side: sender's escrowed money → toNation, resources/relics → toNation
            if (fromSendMoney > 0) {
var converted = this._convertCurrency(fromSendMoney, slot.fromCurrency, slot.toCurrency, world);
                toNation.money += converted;
            }
            this._creditResources(world, toNation, fromSendRes);
            this._creditRelics(world, toNation, fromSendRelics);

            // 2. Receiver pays their promised side → original sender
            if (toSendMoney > 0) {
                toNation.money -= toSendMoney;
var convertedBack = this._convertCurrency(toSendMoney, slot.toCurrency, slot.fromCurrency, world);
                fromNation.money += convertedBack;
            }
            this._debitResources(world, toNation, toSendRes);
            this._creditResources(world, fromNation, toSendRes);
var capturedToRelics = this._debitRelics(world, toNation, toSendRelics);
            this._creditRelics(world, fromNation, capturedToRelics);

            slot.status = 'accepted';
            slot.acceptedAt = now;
            slot.falloffAt = now + FALLOFF_MS;
            slot.counterOffer = null;
        } else if (counterOffer && slot.canCounter) {
var counterSend = counterOffer.sending || {};
var counterRecv = counterOffer.receiving || {};
var counterSendRes = counterSend.resources || {};
var counterRecvRes = counterRecv.resources || {};
var counterSendRelics = counterSendRes.relics;
var sendVal = this._validateTradeResources(counterSendRes);
var recvVal = this._validateTradeResources(counterRecvRes);
            if (!sendVal.valid) {
                return { success: false, error: `Counter sending: ${sendVal.reasons.join('; ')}` };
            }
            if (!recvVal.valid) {
                return { success: false, error: `Counter receiving: ${recvVal.reasons.join('; ')}` };
            }
var counterSendMoney = Number(counterSend.money) || 0;
var counterRecvMoney = Number(counterRecv.money) || 0;

            if (counterSendMoney > 0 && toNation.money < counterSendMoney) {
                return { success: false, error: 'Insufficient funds for counter offer' };
            }
var counterResErr = this._checkResources(world, toNation, counterSendRes, 'for counter offer');
            if (counterResErr) return { success: false, error: counterResErr };
var counterRelicErr = this._checkRelics(toNation, counterSendRelics, 'for counter offer');
            if (counterRelicErr) return { success: false, error: counterRelicErr };

            // Deduct counter-sender's side from toNation into escrow
            if (counterSendMoney > 0) {
                toNation.money -= counterSendMoney;
            }
            this._debitResources(world, toNation, counterSendRes);
var capturedCounterRelics = this._debitRelics(world, toNation, counterSendRelics);

            slot.status = 'countered';
            slot.counterOffer = {
                sending: { money: counterSendMoney, resources: { ...counterSendRes, relics: capturedCounterRelics } },
                receiving: { money: counterRecvMoney, resources: { ...counterRecvRes } },
                fromNationId: respondingNationId,
                toNationId: slot.fromNationId,
                counterAt: now,
            };
            slot.canCounter = false;
        } else {
            // Reject: return sender's escrowed resources
            const { money: sendMoney, resources: sendRes } = slot.sending;
var sendRelics = sendRes.relics;

            if (sendMoney > 0) {
                fromNation.money += sendMoney;
            }
            this._creditResources(world, fromNation, sendRes);
            this._creditRelics(world, fromNation, sendRelics);

            slot.status = 'rejected';
            slot.falloffAt = now + FALLOFF_MS;
        }

        return { success: true };
    }

    /**
     * Original sender responds to a counter offer (accept/reject).
     * @param {object} world - World instance
     * @param {string} slotId - Slot ID
     * @param {string} respondingNationId - Original sender
     * @param {boolean} accept - True to accept counter, false to reject
     * @returns {object} { success, error }
     */
    respondToCounter(world, slotId, respondingNationId, accept) {
var slot = this._findSlot(slotId);
        if (!slot) {
            return { success: false, error: 'Trade/aid slot not found' };
        }
        if (slot.type !== 'trade') {
            return { success: false, error: 'Slot is not a trade proposal' };
        }
        if (!slot.counterOffer) {
            return { success: false, error: 'No counter offer to respond to' };
        }
        if (slot.counterOffer.toNationId !== respondingNationId) {
            return { success: false, error: 'Only the original sender can respond to a counter offer' };
        }
        if (slot.status !== 'countered') {
            return { success: false, error: `Trade is already ${slot.status}` };
        }
var now = Date.now();
var counter = slot.counterOffer;
var fromNation = world.nation(slot.fromNationId)?.nation;
var toNation = world.nation(slot.toNationId)?.nation;
        if (!fromNation || !toNation) {
            return { success: false, error: 'Nation not found' };
        }

        slot.respondedAt = now;

        if (accept) {
var counterSendMoney = counter.sending.money || 0;
var counterSendRes = counter.sending.resources || {};
var counterSendRelics = counterSendRes.relics;
var counterRecvMoney = counter.receiving.money || 0;
var counterRecvRes = counter.receiving.resources || {};
var counterRecvRelics = counterRecvRes.relics;

            // 1. Refund original sender's escrow (slot.sending) → fromNation.
            //    The counter replaces the original trade, so the original escrow returns.
var origSendMoney = slot.sending.money || 0;
var origSendRes = slot.sending.resources || {};
            if (origSendMoney > 0) {
                fromNation.money += origSendMoney;
            }
            this._creditResources(world, fromNation, origSendRes);
            this._creditRelics(world, fromNation, origSendRes.relics);

            // 2. Deliver the counterer's escrowed side (counter.sending) → fromNation
            if (counterSendMoney > 0) {
var converted = this._convertCurrency(counterSendMoney, slot.toCurrency, slot.fromCurrency, world);
                fromNation.money += converted;
            }
            this._creditResources(world, fromNation, counterSendRes);
            this._creditRelics(world, fromNation, counterSendRelics);

            // 3. Validate fromNation can fund the counter receiving side now that the
            //    original escrow is refunded and the counter-sending side is delivered
            if (counterRecvMoney > 0 && fromNation.money < counterRecvMoney) {
                return { success: false, error: 'Insufficient funds for counter offer receiving' };
            }
var recvResErr = this._checkResources(world, fromNation, counterRecvRes, 'for counter offer receiving');
            if (recvResErr) return { success: false, error: recvResErr };
var recvRelicErr = this._checkRelics(fromNation, counterRecvRelics, 'for counter offer receiving');
            if (recvRelicErr) return { success: false, error: recvRelicErr };

            // 4. fromNation pays the counter receiving side → toNation
            if (counterRecvMoney > 0) {
                fromNation.money -= counterRecvMoney;
var convertedRecv = this._convertCurrency(counterRecvMoney, slot.fromCurrency, slot.toCurrency, world);
                toNation.money += convertedRecv;
            }
            this._debitResources(world, fromNation, counterRecvRes);
var capturedRecvRelics = this._debitRelics(world, fromNation, counterRecvRelics);
            this._creditResources(world, toNation, counterRecvRes);
            this._creditRelics(world, toNation, capturedRecvRelics);

            // Enforce the 2-relic cap on the resulting holders
            if ((fromNation.relics || []).length > 2) {
                return { success: false, error: 'You would hold more than 2 relics' };
            }
            if ((toNation.relics || []).length > 2) {
                return { success: false, error: 'Counterparty would hold more than 2 relics' };
            }

            slot.status = 'accepted';
            slot.acceptedAt = now;
            slot.falloffAt = now + FALLOFF_MS;
            slot.counterOffer = null;
        } else {
            // Reject counter: refund original sender's escrow to fromNation,
            // and return the counterer's escrowed side to toNation.
var origSendMoney = slot.sending.money || 0;
var origSendRes = slot.sending.resources || {};
            if (origSendMoney > 0) {
                fromNation.money += origSendMoney;
            }
            this._creditResources(world, fromNation, origSendRes);
            this._creditRelics(world, fromNation, origSendRes.relics);

var counterSendMoney = counter.sending.money || 0;
var counterSendRes = counter.sending.resources || {};
            if (counterSendMoney > 0) {
                toNation.money += counterSendMoney;
            }
            this._creditResources(world, toNation, counterSendRes);
            this._creditRelics(world, toNation, counterSendRes.relics);

            slot.status = 'rejected';
            slot.falloffAt = now + FALLOFF_MS;
            slot.counterOffer = null;
        }

        return { success: true };
    }

    // ═══════════════════════════════════════════════════════════════════
    // QUERY / UTILITY
    // ═══════════════════════════════════════════════════════════════════

    _findSlot(slotId) {
        for (const nationId of Object.keys(this.slots)) {
var slot = this.slots[nationId][slotId];
            if (slot) return slot;
        }
        return null;
    }

    getSlotsForNation(nationId) {
var nationSlots = this.slots[nationId];
        if (!nationSlots) return [];
        return Object.values(nationSlots).filter(s =>
            s.fromNationId === nationId || s.toNationId === nationId
        );
    }

    getAvailableSlotCount(nationId) {
var active = this._countActiveSlots(nationId);
        return Math.max(0, SLOT_COUNT - active);
    }

    processFalloffs(world) {
var now = Date.now();
var freed = [];

        for (const nationId of Object.keys(this.slots)) {
var nationSlots = this.slots[nationId];
            for (const slotId of Object.keys(nationSlots)) {
var slot = nationSlots[slotId];
                if (slot.falloffAt && now >= slot.falloffAt) {
                    if (slot.status === 'accepted') {
                        slot.status = 'completed';
                    } else if (slot.status === 'rejected') {
                        slot.status = 'returning';
                    }
                    freed.push({ slotId, nationId, status: slot.status });
                }
            }
        }

        return freed;
    }

    getPendingForNation(nationId) {
var nationSlots = this.slots[nationId];
        if (!nationSlots) return [];
        return Object.values(nationSlots).filter(s =>
            (s.fromNationId === nationId || s.toNationId === nationId) &&
            (s.status === 'pending' || s.status === 'countered')
        );
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TradeAidSystem, SLOT_COUNT, FALLOFF_DAYS };
}

if (typeof window !== 'undefined') {
    window.TradeAidSystem = TradeAidSystem;
    window.tradeAidSystem = new TradeAidSystem();
}



