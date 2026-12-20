/**
 * EquipmentLootSystem — Server-side equipment, loot, chest, durability, and set-bonus system.
 * Sovereignty Epochs — Nation Ruler Roleplay Game.
 *
 * Handles:
 *   - Item generation from templates with rolled stats/durability
   - Chest opening (key + chest consumed, loot rolled)
   - Equip/unequip (one item per canonical slot, auto-unequips incumbent)
   - Set bonus computation (max 2 active)
   - Per-turn durability decay (flat 1/turn)
   - Per-war-action durability decay (flat 0.5 per Attack/Defend)
   - Production bonus per raw resource (tools boost ALL resources)
   - Repair consumables (Drill-Bit/Grinder-Wheel/MegaDrill-Bit restore tool durability to tier max)
 */
var randomUUID;
try {
    randomUUID = require('node:crypto').randomUUID;
} catch (_) {
    randomUUID = () => Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// Load data files — Node.js uses require, browser uses globals set by <script> tags
try {
var rt = require("../../assets/data/equipment/rarity-tiers.js");
var sd = require("../../assets/data/equipment/sets.js");
var it = require("../../assets/data/equipment/items.js");
var ch = require("../../assets/data/equipment/chests.js");
var lt = require("../../assets/data/equipment/loot-tables.js");
var sj = require("../../assets/data/equipment/samurai.js");
    globalThis.EQUIPMENT_RARITY_TIERS = rt.EQUIPMENT_RARITY_TIERS;
    globalThis.EQUIPMENT_STAT_WINDOWS = rt.EQUIPMENT_STAT_WINDOWS;
    globalThis.EQUIPMENT_CATEGORY_STATS = rt.EQUIPMENT_CATEGORY_STATS;
    globalThis.EQUIPMENT_ACCESSORY_STAT_MULT = rt.EQUIPMENT_ACCESSORY_STAT_MULT;
    globalThis.EQUIPMENT_RING_STAT_MULT = rt.EQUIPMENT_RING_STAT_MULT;
    globalThis.SET_DEFS = sd.SET_DEFS;
    globalThis.SET_NAMES = sd.SET_NAMES;
    globalThis.EQUIPMENT_SET_BONUS_PCT = sd.EQUIPMENT_SET_BONUS_PCT;
    globalThis.EQUIPMENT_MAX_ACTIVE_SET_BONUSES = sd.EQUIPMENT_MAX_ACTIVE_SET_BONUSES;
    globalThis.EQUIPMENT_ITEMS = it.EQUIPMENT_ITEMS;
    globalThis.EQUIPMENT_CHESTS = ch.EQUIPMENT_CHESTS;
    globalThis.EQUIPMENT_LOOT_TABLES = lt.EQUIPMENT_LOOT_TABLES;
    globalThis.pickWeighted = lt.pickWeighted;
    globalThis.SAMURAI_SETS = sj.SAMURAI_SETS;
    globalThis.SAMURAI_SLOTS = sj.SAMURAI_SLOTS;
    globalThis.SAMURAI_SET_MULTIPLIERS = sj.SAMURAI_SET_MULTIPLIERS;
    globalThis.SAMURAI_TIER_INDEXES = sj.SAMURAI_TIER_INDEXES;
    globalThis.SAMURAI_SET_NAMES = sj.SAMURAI_SET_NAMES;
    globalThis.EQUIPMENT_WAR_ACTION_DURABILITY_LOSS = 0.5;
    globalThis.EQUIPMENT_TURN_DURABILITY_LOSS = 1;
} catch (_) {
    // Browser: globals already set by <script> tags loaded before this file
}

class EquipmentLootSystem {
  constructor() {
    this.initialized = false;
  }

  initialize() {
    this.initialized = true;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // Item Generation
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Generate an item instance from a template with rolled stats and durability.
   * @param {string} templateKey - key into EQUIPMENT_ITEMS[category][templateKey]
   * @param {string} category - 'armor'|'clothing'|'protective'|'gun'|'melee'|'tool'
   * @param {string} tier - rarity tier key (derelict|weathered|...|epochal)
   * @returns {Object} item instance
   */
  generateItem(templateKey, category, tier) {
var templates = EQUIPMENT_ITEMS;
var tierDefs = EQUIPMENT_RARITY_TIERS;
var tierDef = tierDefs[tier];
    if (!tierDef) throw new Error(`No rarity tier definition for: ${tier}`);
var statWindow = EQUIPMENT_STAT_WINDOWS[tier];
    if (!statWindow) throw new Error(`No stat window for tier: ${tier}`);

    // Strip category prefix from templateKey (loot tables use 'gun_rustyiron_pistol',
    // but EQUIPMENT_ITEMS.gun stores as 'rustyiron_pistol')
var prefix = `${category}_`;
var cleanKey = templateKey.startsWith(prefix) ? templateKey.slice(prefix.length) : templateKey;

    // Look up the template. Most categories are flat keyed by the stripped
    // template key, but armour/clothing/protective are nested by material/set
    // then slot (e.g. 'armor_iron_body' -> templates.armor.iron.body).
    var categoryTemplates = templates[category];
    if (!categoryTemplates) throw new Error(`Unknown equipment category: ${category}`);
    var template = categoryTemplates[cleanKey];
    if (!template && cleanKey.includes("_")) {
      var parts = cleanKey.split("_");
      template = parts.reduce((acc, part) => (acc && typeof acc === "object" ? acc[part] : null), categoryTemplates);
    }
    if (!template) throw new Error(`Unknown template: ${category}.${cleanKey}`);

    // Roll durability within tier window
    const [durMin, durMax] = tierDef.durability;
var maxDurability = Math.floor(Math.random() * (durMax - durMin + 1)) + durMin;

    // Roll stats — one value per stat the category boosts
var stats = {};
var categoryStats = EQUIPMENT_CATEGORY_STATS[category] || [];

    // Accessories determine stats by asset subtype (backpack/shield/belt/cloak)
    // instead of the now-empty accessory category list
    if (category === 'accessory') {
      var assetLower = (template.asset || '').toLowerCase();
      if (assetLower.indexOf('backpack') >= 0) {
        categoryStats = ['luck', 'frugality'];
      } else if (assetLower.indexOf('shield') >= 0) {
        categoryStats = ['defense', 'parry'];
      } else if (assetLower.indexOf('belt') >= 0) {
        categoryStats = ['discipline', 'profligacy'];
      } else if (assetLower.indexOf('cloak') >= 0) {
        categoryStats = ['stewardship', 'taxation'];
      } else {
        categoryStats = [];
      }
    }

    // Rings determine stats from template.boostedStats (1-3 stats)
    if (category === 'ring') {
      categoryStats = template.boostedStats || [];
    }

    // Samurai items roll exactly one boostStat from the template
    // (Mata-Jitte boosts two stats: attack + critical)
    if (category === 'samurai') {
      var boostStat = template.boostStat;
      categoryStats = Array.isArray(boostStat) ? boostStat : [boostStat];
    }

    // Accessory rarity multiplier — lower pull chance, higher per-stat boosts
    var _globalWindow = typeof window !== 'undefined' ? window : globalThis;
    var accessoryMult = 1;
    if (category === 'accessory' && _globalWindow.EQUIPMENT_ACCESSORY_STAT_MULT) {
      accessoryMult = _globalWindow.EQUIPMENT_ACCESSORY_STAT_MULT[tier] || 1;
    }

    // Ring rarity multiplier — lowest pull chance, highest per-stat boosts.
    // Multi-stat rings divide by stat count to even out total power.
    var ringMult = 1;
    if (category === 'ring' && _globalWindow.EQUIPMENT_RING_STAT_MULT) {
      ringMult = _globalWindow.EQUIPMENT_RING_STAT_MULT[tier] || 1;
    }

    for (const statKey of categoryStats) {
      var statWin = statWindow[statKey];
      if (statWin) {
        const [min, max, unit] = statWin;
        var rolled = this._rollStat(min, max, unit);
        if (accessoryMult !== 1) {
          if (unit === '%') {
            rolled = parseFloat((rolled * accessoryMult).toFixed(2));
          } else {
            rolled = Math.floor(rolled * accessoryMult);
          }
        }
        if (ringMult !== 1) {
          var perStatMult = ringMult / categoryStats.length;
          if (unit === '%') {
            rolled = parseFloat((rolled * perStatMult).toFixed(2));
          } else {
            rolled = Math.floor(rolled * perStatMult);
          }
        }
        stats[statKey] = rolled;
      }
    }

    // ── Random lockedSet at spawn (guns, melee, multi-set accessories) ──────
    // Picks ONE set from tiedSets as the locked set for this instance.
    // Name becomes "{SetName} {Type}" using SET_NAMES for the locked set.
    var lockedSet = null;
    if ((category === 'gun' || category === 'melee' || category === 'accessory') && template.tiedSets) {
      var tiedKeys = Object.keys(template.tiedSets);
      var randCatKey = tiedKeys[Math.floor(Math.random() * tiedKeys.length)];
      var randSetIds = template.tiedSets[randCatKey];
      var randSetId = randSetIds[Math.floor(Math.random() * randSetIds.length)];
      lockedSet = {};
      lockedSet[randCatKey] = randSetId;

      // Build spawn name: "{SetName} {Type}"
      var setNameMap = _globalWindow.SET_NAMES && _globalWindow.SET_NAMES[randCatKey];
      var setDisplayName = setNameMap && setNameMap[randSetId] ? setNameMap[randSetId] : randSetId;
      var typeSuffix = '';
      if (category === 'gun') {
        // Strip "Tier N " prefix: "Tier 4 Heavy Carbine" → "Heavy Carbine"
        typeSuffix = (template.name || '').replace(/^\d+\s*/, '');
      } else if (category === 'melee') {
        // Last word: "Acidic Quarantine Kriss" → "Kriss"
        var nameParts = (template.name || '').split(' ');
        typeSuffix = nameParts[nameParts.length - 1] || '';
      } else if (category === 'accessory') {
        // From template key: shield_01 → "Shield", cloak_03 → "Cloak", backpack_03 → "Backpack"
        var keyParts = cleanKey.split('_');
        typeSuffix = keyParts[0] ? keyParts[0].charAt(0).toUpperCase() + keyParts[0].slice(1) : '';
      }
      template.name = setDisplayName + (typeSuffix ? ' ' + typeSuffix : '');
    }

    // Resolve the icon path. Templates store the asset filename; most armour/
    // clothing/outfit/tool icons live under Equipment/<Subdir>/, while guns,
    // melee and accessories already include their folder in the asset name.
    var assetDir = {
      armor: "Clothes",
      clothing: "Clothes",
      protective: "Clothes",
      weightArmor: "Clothes",
      outfit: "Clothes",
      samurai: "Samurai",
      tool: "Tools",
      accessory: "Accessories",
      ring: "Rings",
      gun: "Guns",
      melee: "Melee",
    }[category] || "";
    var assetPath = template.asset.startsWith(assetDir + "/") ? template.asset : `${assetDir}/${template.asset}`;
    var iconPath = assetPath.startsWith("assets/") ? assetPath : `assets/images/Equipment/${assetPath}`;

    return {
      id: `eq_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      templateId: cleanKey,
      tier,
      category,
      set: template.set || null,
      lockedSet: lockedSet || null,
      slot: template.slot,
      assetSlot: template.assetSlot || this._assetSlotForCategory(template.slot, category),
      icon: iconPath,
      name: template.name,
      stats,
      maxDurability,
      durability: maxDurability,
      equipped: false,
      acquiredTurn: 0, // set by caller
      bound: false,
      // Tool-specific fields
      productionBoost: template.productionBoost || false,
      repairTarget: template.repairTarget || null,
      tiers: template.tiers || null,
      // Samurai-specific fields
      sheet: template.sheet !== undefined ? template.sheet : null,
      cell: template.cell !== undefined ? template.cell : null,
      boostStat: template.boostStat || null,
    };
  }

  _rollStat(min, max, unit) {
var val = Math.random() * (max - min) + min;
    if (unit === '%') return parseFloat(val.toFixed(2));
    return Math.floor(val);
  }

  _assetSlotForCategory(slot, category) {
var map = {
      head: category === 'armor' ? 'Helmet' : category === 'clothing' ? 'Head' : 'Head',
      body: category === 'armor' ? 'Armor' : category === 'clothing' ? 'Shirt' : 'Shirt',
      hands: 'Gloves',
      legs: 'Pants',
      feet: category === 'armor' ? 'Boots' : category === 'clothing' ? 'Shoes' : 'Boots',
      weapon: 'Weapon',
      tool: 'Tool',
    };
    return map[slot] || slot;
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Chest Opening
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Open a chest: consume chest + key(s), roll loot, grant to nation inventory.
   * @param {Object} nation - nation object (must have .equipment)
   * @param {string} chestKey - 'chest1'|'chest2'|'chest3'|'chest4'
   * @param {number} luck - player's Luck skill value (0-30), used to shift tier roll upward
   * @returns {Object} { success, chest, keysConsumed, items: [] }
   */
  openChest(nation, chestKey, luck = 0) {
    if (!nation.equipment) throw new Error('Nation has no equipment data');
var chests = EQUIPMENT_CHESTS;
var chestDef = chests[chestKey];
    if (!chestDef) throw new Error(`Unknown chest: ${chestKey}`);

    // Check chest count
var chestCount = (nation.equipment.chests && nation.equipment.chests[chestKey]) || 0;
    if (chestCount < 1) return { success: false, reason: 'No chest' };

    // Check key counts for all required keys
var keysConsumed = {};
var skeletonKeyUsed = false;
    for (const keyKey of chestDef.keyRequired) {
var keyCount = (nation.equipment.keys && nation.equipment.keys[keyKey]) || 0;
var needed = chestDef.keyCost[keyKey] || 1;
      if (keyCount >= needed) {
        keysConsumed[keyKey] = needed;
      } else if ((nation.equipment.keys && nation.equipment.keys.key5 || 0) >= needed) {
        // Skeleton Key substitutes for any missing required key
        keysConsumed.key5 = (keysConsumed.key5 || 0) + needed;
        skeletonKeyUsed = true;
      } else {
        return { success: false, reason: `Missing ${keyKey}` };
      }
    }

    // Consume chest + keys
    nation.equipment.chests[chestKey] -= 1;
    for (const [keyKey, needed] of Object.entries(keysConsumed)) {
      nation.equipment.keys[keyKey] -= needed;
    }

    // Skeleton Key grant-back: grant 1 matching key per Skeleton Key consumed
var skeletonKeyGrantedKey = null;
    if (skeletonKeyUsed) {
var grantedKey = chestKey.replace('chest', 'key'); // chest1→key1, chest2→key2, etc.
var grantAmount = keysConsumed.key5 || 0;
      nation.equipment.keys[grantedKey] = (nation.equipment.keys[grantedKey] || 0) + grantAmount;
      skeletonKeyGrantedKey = grantedKey;
    }

    // Roll rarity tier from chest weights, then apply Luck bump
var tier = this._rollChestTier(chestDef.rarityWeights);
    tier = this._applyLuckTierBump(tier, luck);

// Roll item from loot table for that tier (weighted)
    var lootTables = EQUIPMENT_LOOT_TABLES;
    var tierPool = lootTables[chestKey] && lootTables[chestKey][tier];
    if (!tierPool || tierPool.length === 0) {
      // No items for this tier — chest opened but empty (shouldn't happen with valid data)
      return { success: true, chest: chestKey, keysConsumed, items: [], tier, empty: true };
    }
    var templateKey = pickWeighted(tierPool);
    var category = this._templateKeyToCategory(templateKey);

    // Generate the item instance
var item = this.generateItem(templateKey, category, tier);
    item.acquiredTurn = nation.statistics ? nation.statistics.totalTurns : 0;

    // Grant to inventory
    nation.equipment.inventory = nation.equipment.inventory || [];
    nation.equipment.inventory.push(item);

    return { success: true, chest: chestKey, keysConsumed, items: [item], tier, skeletonKeyGrantedKey };
  }

  _rollChestTier(weights) {
    // weights array: [Derelict, Weathered, Seasoned, Reinforced, Polished, Sovereign, Epochal]
var tiers = ['derelict','weathered','seasoned','reinforced','polished','sovereign','epochal'];
var total = 0;
    for (const w of weights) total += w;
var roll = Math.random() * total;
    for (let i = 0; i < tiers.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return tiers[i];
    }
    return tiers[tiers.length - 1];
  }

  /**
   * Luck-based tier bump: after rolling from chest weights, there's a Luck-based
   * chance to bump the tier up by one (capped at Epochal). Only one bump allowed.
   *
   * Chance = luck * 0.25 (e.g. Luck 30 → 7.5% chance to bump one tier up).
   * With Chest4 base Epochal weight of 5%: base 5% + Sovereign(35%) × 7.5% = ~7.6%
   * at Luck 30 — within the 7.5-10% max design target.
   *
   * @param {string} tier - rolled tier key
   * @param {number} luck - player Luck skill value (0-30)
   * @returns {string} possibly bumped tier key
   */
  _applyLuckTierBump(tier, luck) {
    if (!luck || luck <= 0) return tier;
var tiers = ['derelict','weathered','seasoned','reinforced','polished','sovereign','epochal'];
var idx = tiers.indexOf(tier);
    if (idx < 0 || idx >= tiers.length - 1) return tier; // already Epochal or unknown
var bumpChance = luck * 0.25; // 0.25% per Luck point
    if (Math.random() * 100 < bumpChance) {
      return tiers[idx + 1]; // bump up one tier
    }
    return tier;
  }

  _templateKeyToCategory(templateKey) {
    // templateKey format: "category_templateName" e.g. "armor_wood_head", "gun_steel_sniper", "tool_pickaxe"
    if (templateKey.startsWith('gun_')) return 'gun';
    if (templateKey.startsWith('melee_')) return 'melee';
    if (templateKey.startsWith('tool_')) return 'tool';
    if (templateKey.startsWith('accessory_')) return 'accessory';
    if (templateKey.startsWith('ring_')) return 'ring';
    if (templateKey.startsWith('armor_')) return 'armor';
    if (templateKey.startsWith('clothing_')) return 'clothing';
    if (templateKey.startsWith('protective_')) return 'protective';
    throw new Error(`Unknown template key category: ${templateKey}`);
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Equip / Unequip
  // ════════════════════════════════════════════════════════════════════════════════

  /**
   * Equip an item from inventory into its canonical slot.
   * Auto-unequips any incumbent in the same slot.
   * Item stays in inventory (flagged equipped); equipped map holds slot → itemId.
   * @param {Object} nation
   * @param {string} itemId
   * @returns {Object} { success, unequippedItemId }
   */
  equipItem(nation, itemId) {
    if (!nation.equipment) throw new Error('Nation has no equipment data');
var inv = nation.equipment.inventory || [];
var item = inv.find(i => i.id === itemId);
    if (!item) return { success: false, reason: 'Item not in inventory' };
    if (item.equipped) return { success: false, reason: 'Already equipped' };
var slot = item.slot;
var equipped = nation.equipment.equipped || {};
var incumbentId = equipped[slot];

    // Auto-unequip incumbent
var unequippedItemId = null;
    if (incumbentId) {
      unequippedItemId = incumbentId;
var incumbent = inv.find(i => i.id === incumbentId);
      if (incumbent) {
        incumbent.equipped = false;
      }
      equipped[slot] = null;
    }

    // Equip the new item
    item.equipped = true;
    equipped[slot] = itemId;

    return { success: true, unequippedItemId };
  }

  /**
   * Unequip an item, moving it back to inventory (just unflags equipped).
   * @param {Object} nation
   * @param {string} itemId
   * @returns {Object} { success }
   */
  unequipItem(nation, itemId) {
    if (!nation.equipment) throw new Error('Nation has no equipment data');
var equipped = nation.equipment.equipped || {};

    // Find which slot the item is in
var foundSlot = null;
    for (const [slot, iid] of Object.entries(equipped)) {
      if (iid === itemId) { foundSlot = slot; break; }
    }
    if (!foundSlot) return { success: false, reason: 'Item not equipped' };
var inv = nation.equipment.inventory || [];
var item = inv.find(i => i.id === itemId);
    if (!item) return { success: false, reason: 'Item not found' };

    item.equipped = false;
    equipped[foundSlot] = null;

    return { success: true };
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Set Bonuses
  // ════════════════════════════════════════════════════════════════════════════════

  // ── Samurai helpers ──
  // Returns the samurai set key if all 7 canonical slots are filled from the same set, else null.
  getCompleteSamuraiSet(nation) {
    if (!nation.equipment) return null;
    var equipped = nation.equipment.equipped || {};

    // Group equipped samurai items by set key, keyed by slot
    var setItems = {};
    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
      var item = this._findItemById(nation, itemId);
      if (!item || item.category !== 'samurai') continue;
      var setId = item.set;
      if (!setId) continue;
      if (!setItems[setId]) setItems[setId] = {};
      setItems[setId][item.slot] = item;
    }

    var SAMURAI_SLOTS_LOCAL = SAMURAI_SLOTS;
    for (const [setId, slotMap] of Object.entries(setItems)) {
      var allSlots = SAMURAI_SLOTS_LOCAL.every(function(s) { return !!slotMap[s]; });
      if (allSlots) return setId;
    }
    return null;
  }

  // Average the tier indexes, floor, lookup multiplier.
  // tierIndexes: array of SAMURAI_TIER_INDEXES values (0-6)
  getSamuraiMultiplier(tierIndexes) {
    if (!tierIndexes || tierIndexes.length === 0) return 1;
    var avgIndex = tierIndexes.reduce(function(a, b) { return a + b; }, 0) / tierIndexes.length;
    var floored = Math.floor(avgIndex);
    var tiers = ['derelict','weathered','seasoned','reinforced','polished','sovereign','epochal'];
    var tierKey = tiers[floored];
    return SAMURAI_SET_MULTIPLIERS[tierKey] || 1;
  }

  /**
   * Compute active set bonuses for a nation.
   * Counts equipped items per set, including gun/melee tie-ins.
   * @param {Object} nation
   * @returns {Object} { activeBonuses: [{ set, category, pieceCount, bonusPct, perk }], totalBonuses: { stat: value } }
   */
  computeSetBonuses(nation) {
    if (!nation.equipment) return { activeBonuses: [], totalBonuses: {} };
var equipped = nation.equipment.equipped || {};
var inv = nation.equipment.inventory || [];

    // ── Samurai detection (for activeBonuses display only) ──
    // Samurai set bonus is applied as a multiplier in getNationBonuses(),
    // not as a set bonus here. Normal set bonuses still apply alongside.
    var samuraiSetKey = this.getCompleteSamuraiSet(nation);
    var samuraiMultiplier = 1;
    if (samuraiSetKey) {
      var samuraiTierIndexes = [];
      for (const [slot, itemId] of Object.entries(equipped)) {
        if (!itemId) continue;
        var sItem = this._findItemById(nation, itemId);
        if (sItem && sItem.category === 'samurai' && sItem.set === samuraiSetKey) {
          samuraiTierIndexes.push(SAMURAI_TIER_INDEXES[sItem.tier] || 0);
        }
      }
      samuraiMultiplier = this.getSamuraiMultiplier(samuraiTierIndexes);
    }

    // Collect all equipped items with their set/category
var equippedItems = [];
    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
var item = this._findItemById(nation, itemId);
      if (item && item.set && item.category !== 'samurai') {
        equippedItems.push({ item, slot, category: item.category, set: item.set });
      }
    }

var SET_DEFS_LOCAL = SET_DEFS;

    // Count pieces per (category, set)
var pieceCounts = {}; // key: "category:set" → count
    for (const ei of equippedItems) {
var key = `${ei.category}:${ei.set}`;
      pieceCounts[key] = (pieceCounts[key] || 0) + 1;
    }

    // Apply gun/melee tie-ins using lockedSet (single locked set per item).
    // Falls back to iterating tiedSets for items spawned without lockedSet.
    for (const ei of equippedItems) {
      if (ei.category === 'gun' || ei.category === 'melee') {
        var item = ei.item;
        if (item && item.lockedSet) {
          for (const cat of Object.keys(item.lockedSet)) {
            var setId = item.lockedSet[cat];
            var key = `${cat}:${setId}`;
            pieceCounts[key] = (pieceCounts[key] || 0) + 1;
          }
        } else if (item && item.tiedSets) {
          for (const cat of Object.keys(item.tiedSets)) {
            for (const setId of item.tiedSets[cat]) {
              var key = `${cat}:${setId}`;
              pieceCounts[key] = (pieceCounts[key] || 0) + 1;
            }
          }
        }
      }
    }
    // Accessory tie-ins: accessories count toward their locked set (read from item.lockedSet).
    // Falls back to iterating tiedSets for items spawned without lockedSet.
    for (const ei of equippedItems) {
      if (ei.category === 'accessory') {
        var item = ei.item;
        if (item && item.lockedSet) {
          for (const cat of Object.keys(item.lockedSet)) {
            var setId = item.lockedSet[cat];
            var key = `${cat}:${setId}`;
            pieceCounts[key] = (pieceCounts[key] || 0) + 1;
          }
        } else if (item && item.tiedSets) {
          for (const cat of Object.keys(item.tiedSets)) {
            for (const setId of item.tiedSets[cat]) {
              var key = `${cat}:${setId}`;
              pieceCounts[key] = (pieceCounts[key] || 0) + 1;
            }
          }
        }
      }
    }

    // Compute bonuses per set
var bonusPct = EQUIPMENT_SET_BONUS_PCT;
var setBonuses = [];

    // Build equipped items with full details for pieceStats support
var equippedItemsDetailed = [];
    for (const [slot, itemId] of Object.entries(nation.equipment.equipped || {})) {
      if (!itemId) continue;
      var item = this._findItemById(nation, itemId);
      if (!item) continue;
      var itemKey = this._getItemTemplateKey(item);
      if (item.set) {
        equippedItemsDetailed.push({ item, slot, category: item.category, set: item.set, itemKey });
      }
    }

    for (const [key, count] of Object.entries(pieceCounts)) {
      const [cat, setId] = key.split(':');
      var setDef = SET_DEFS_LOCAL[cat] && SET_DEFS_LOCAL[cat][setId];
      if (!setDef) continue;

      if (count >= 2) {
        var pct = count >= 4 ? bonusPct[4] : count === 3 ? bonusPct[3] : bonusPct[2];
        var piecesNeeded = count >= 4 ? 4 : count === 3 ? 3 : 2;
        setBonuses.push({
          category: cat,
          set: setId,
          pieceCount: count,
          piecesNeeded,
          bonusPct: pct,
          perk: count >= 4 ? setDef.perk4 : null,
          slots: setDef.slots,
          pieceStats: setDef.pieceStats,
        });
      }
    }

    // Sort by total set stat value (strongest first), take top 2
    setBonuses.sort((a, b) => b.pieceCount - a.pieceCount || b.bonusPct - a.bonusPct);
var activeBonuses = setBonuses.slice(0, EQUIPMENT_MAX_ACTIVE_SET_BONUSES);

    // Add samurai set bonus to activeBonuses for UI display
    if (samuraiSetKey) {
      var setName = SAMURAI_SET_NAMES[samuraiSetKey] || samuraiSetKey;
      activeBonuses.push({
        samuraiSet: true,
        set: samuraiSetKey,
        name: setName,
        pieceCount: 7,
        bonusPct: 0,
        perk: null,
        multiplier: samuraiMultiplier,
      });
    }

    // Compute total stat bonuses from active sets
var totalBonuses = {};
    for (const ab of activeBonuses) {
      if (ab.samuraiSet) continue;  // samurai handled via multiplier in getNationBonuses
      var setDef = SET_DEFS_LOCAL[ab.category] && SET_DEFS_LOCAL[ab.category][ab.set];
      if (!setDef) continue;

      // Per-item pieceStats bonuses (rarity-scaled via bonusPct)
      if (ab.pieceStats) {
        // Find equipped items for this set
        var setItems = equippedItemsDetailed.filter(ei => ei.category === ab.category && ei.set === ab.set);
        for (const ei of setItems) {
          var statKey = ab.pieceStats[ei.itemKey];
          if (statKey) {
            totalBonuses[statKey] = (totalBonuses[statKey] || 0) + ab.bonusPct;
          }
        }
      }

      // Slot-based bonuses (existing system)
      for (const [slot, statKey] of Object.entries(setDef.slots)) {
        totalBonuses[statKey] = (totalBonuses[statKey] || 0) + ab.bonusPct;
      }

      // Flat stat bonuses that scale with piece count (2→+2, 3→+3, etc.)
      if (setDef.flatBonus && setDef.statBonus) {
        var flatStats = Array.isArray(setDef.statBonus) ? setDef.statBonus : [setDef.statBonus];
        var flatValue = ab.pieceCount;
        flatStats.forEach(function (statKey) {
          totalBonuses[statKey] = (totalBonuses[statKey] || 0) + flatValue;
        });
      }
    }

    return { activeBonuses, totalBonuses };
  }

  // Helper to get item template key from item instance
  _getItemTemplateKey(item) {
    // Find the template key by matching name/asset in EQUIPMENT_ITEMS
    var items = EQUIPMENT_ITEMS;
    for (const cat of Object.keys(items)) {
      for (const setId of Object.keys(items[cat])) {
        for (const [key, tmpl] of Object.entries(items[cat][setId])) {
          if (tmpl.asset === item.asset) return key;
        }
      }
    }
    return null;
  }

  _findItemById(nation, itemId) {
var inv = nation.equipment.inventory || [];
    return inv.find(i => i.id === itemId) || null;
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Stat Bonuses
  // ════════════════════════════════════════════════════════════════════════════════

  /**
   * Compute all stat bonuses for a nation from equipped items + active set bonuses.
   * @param {Object} nation
   * @returns {Object} flat stat bonuses keyed by stat name
   */
  getNationBonuses(nation) {
    if (!nation.equipment) return this._emptyBonuses();
var equipped = nation.equipment.equipped || {};
var bonuses = this._emptyBonuses();

    // Separate samurai vs non-samurai equipped items
    var samuraiStats = {};
    var samuraiSetKey = this.getCompleteSamuraiSet(nation);

    // Sum equipped item stats (samurai handled separately for multiplier)
    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
var item = this._findItemById(nation, itemId);
      if (!item) continue;
      if (item.category === 'samurai') {
        // Accumulate samurai stats separately; multiplier applied below if set complete
        for (const [statKey, val] of Object.entries(item.stats || {})) {
          samuraiStats[statKey] = (samuraiStats[statKey] || 0) + val;
        }
      } else {
        for (const [statKey, val] of Object.entries(item.stats || {})) {
          bonuses[statKey] = (bonuses[statKey] || 0) + val;
        }
      }
    }

    // Apply samurai set multiplier if complete
    if (samuraiSetKey) {
      var samuraiItems = [];
      for (const [slot, itemId] of Object.entries(equipped)) {
        if (!itemId) continue;
        var si = this._findItemById(nation, itemId);
        if (si && si.category === 'samurai' && si.set === samuraiSetKey) {
          samuraiItems.push(si);
        }
      }
      var tierIndexes = samuraiItems.map(function(si) { return SAMURAI_TIER_INDEXES[si.tier] || 0; });
      var multiplier = this.getSamuraiMultiplier(tierIndexes);
      for (const [statKey, val] of Object.entries(samuraiStats)) {
        bonuses[statKey] = (bonuses[statKey] || 0) + val * multiplier;
      }
    } else {
      // No complete samurai set: add samurai stats as-is
      for (const [statKey, val] of Object.entries(samuraiStats)) {
        bonuses[statKey] = (bonuses[statKey] || 0) + val;
      }
    }

    // Always add normal set bonuses (no hard exclusivity block)
    const { totalBonuses } = this.computeSetBonuses(nation);
    for (const [statKey, val] of Object.entries(totalBonuses)) {
      bonuses[statKey] = (bonuses[statKey] || 0) + val;
    }

    // Add clothing set stat bonuses
var clothingBonuses = this.getClothingStatBonus(nation);
    for (const [statKey, val] of Object.entries(clothingBonuses)) {
      bonuses[statKey] = (bonuses[statKey] || 0) + val / 100;
    }

    // Add armor set stat bonuses
var armorBonuses = this.getArmorStatBonus(nation);
    for (const [statKey, val] of Object.entries(armorBonuses)) {
      bonuses[statKey] = (bonuses[statKey] || 0) + val / 100;
    }

    return bonuses;
  }

  _emptyBonuses() {
    return {
      attack: 0, defense: 0, parry: 0, aim: 0,
      critical: 0, luck: 0,
      intelligence: 0, diplomacy: 0, production: 0,
      stewardship: 0, discipline: 0, taxation: 0,
      frugality: 0, profligacy: 0,
    };
  }

  /**
   * Get resource production bonuses from fully-equipped protective sets.
   * Each protective set with all 4 pieces equipped grants resource % bonuses
   * scaling from 5% (Derelict) to 100% (Epochal). If 2 resources, split evenly.
   * Mixed tiers average their individual tier bonuses.
   * @param {Object} nation
   * @returns {Object} { resourceKey: percentBonus }
   */
  getResourceBonus(nation) {
    if (!nation.equipment) return {};
var equipped = nation.equipment.equipped || {};

    // Group equipped protective items by set id
var setItems = {};
    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
var item = this._findItemById(nation, itemId);
      if (!item || item.category !== 'protective') continue;
var setId = item.set;
      if (!setId) continue;
      if (!setItems[setId]) setItems[setId] = [];
      setItems[setId].push(item);
    }
var resourceBonuses = {};
var SET_DEFS_LOCAL = SET_DEFS;

    for (const [setId, items] of Object.entries(setItems)) {
      // Need all 4 pieces for set bonus
      if (items.length !== 4) continue;
var setDef = SET_DEFS_LOCAL.protective && SET_DEFS_LOCAL.protective[setId];
      if (!setDef || !setDef.resourceBonus) continue;

      // Calculate average tier bonus percentage (5% at Derelict index 0 → 100% at Epochal index 6)
var tierIndexes = items.map(item => {
var tiers = ['derelict','weathered','seasoned','reinforced','polished','sovereign','epochal'];
        return tiers.indexOf(item.tier);
      }).filter(i => i >= 0);
      if (tierIndexes.length === 0) continue;
var avgTierIndex = tierIndexes.reduce((a, b) => a + b, 0) / tierIndexes.length;
var totalPercent = 5 + (avgTierIndex / 6) * 95;

      const { resources, split } = setDef.resourceBonus;
      if (split && resources.length === 2) {
var eachPercent = totalPercent / 2;
        resources.forEach(r => {
          resourceBonuses[r] = (resourceBonuses[r] || 0) + eachPercent;
        });
      } else {
        resources.forEach(r => {
          resourceBonuses[r] = (resourceBonuses[r] || 0) + totalPercent;
        });
      }
    }

    return resourceBonuses;
  }

  getClothingStatBonus(nation) {
    if (!nation.equipment) return {};
var equipped = nation.equipment.equipped || {};
var setItems = {};
    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
var item = this._findItemById(nation, itemId);
      if (!item || item.category !== 'clothing') continue;
var setId = item.set;
      if (!setId) continue;
      if (!setItems[setId]) setItems[setId] = [];
      setItems[setId].push(item);
    }
var statBonuses = {};
var SET_DEFS_LOCAL = SET_DEFS;
var tiers = ['derelict','weathered','seasoned','reinforced','polished','sovereign','epochal'];

    for (const [setId, items] of Object.entries(setItems)) {
      if (items.length !== 4) continue;
var setDef = SET_DEFS_LOCAL.clothing && SET_DEFS_LOCAL.clothing[setId];
      if (!setDef || !setDef.statBonus) continue;
var tierIndexes = items.map(item => tiers.indexOf(item.tier)).filter(i => i >= 0);
      if (tierIndexes.length === 0) continue;
var avgTierIndex = tierIndexes.reduce((a, b) => a + b, 0) / tierIndexes.length;
var totalPercent = 5 + (avgTierIndex / 6) * 95;

      for (const [slot, itemId] of Object.entries(equipped)) {
        if (!itemId) continue;
var item = this._findItemById(nation, itemId);
        if (!item || (item.category !== 'gun' && item.category !== 'melee')) continue;
var gunSets = SET_DEFS_LOCAL.gunSets;
var meleeSets = SET_DEFS_LOCAL.meleeSets;
var tied = false;
        if (item.category === 'gun' && gunSets) {
var gs = gunSets[item.set];
          if (gs && gs.tiedSets && gs.tiedSets.clothing && gs.tiedSets.clothing.includes(setId)) tied = true;
        }
        if (item.category === 'melee' && meleeSets) {
var ms = meleeSets[item.set];
          if (ms && ms.tiedSets && ms.tiedSets.clothing && ms.tiedSets.clothing.includes(setId)) tied = true;
        }
        if (tied) totalPercent += 2.5;
      }
var statKey = setDef.statBonus;
      statBonuses[statKey] = (statBonuses[statKey] || 0) + totalPercent;
    }

    return statBonuses;
  }

  /**
   * Get armor set stat bonuses from fully-equipped armor sets.
   * Each armor set with all 3 pieces (Helmet/Armor/Boots) equipped grants
   * a stat bonus scaling from 5% (Derelict) to 100% (Epochal). Mixed tiers
   * average their individual tier bonuses.
   * Guns/Melee tied to the armor set slightly boost the bonus (+2.5% each) but do
   * NOT count toward the 3-piece unlock requirement.
   * @param {Object} nation
   * @returns {Object} { statKey: percentBonus }
   */
  getArmorStatBonus(nation) {
    if (!nation.equipment) return {};
var equipped = nation.equipment.equipped || {};

    // Group equipped armor items by set id
var setItems = {};
    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
var item = this._findItemById(nation, itemId);
      if (!item || item.category !== 'armor') continue;
var setId = item.set;
      if (!setId) continue;
      if (!setItems[setId]) setItems[setId] = [];
      setItems[setId].push(item);
    }
var statBonuses = {};
var SET_DEFS_LOCAL = SET_DEFS;
var tiers = ['derelict','weathered','seasoned','reinforced','polished','sovereign','epochal'];

    for (const [setId, items] of Object.entries(setItems)) {
      // Need all 3 armor pieces for set bonus (guns/melee don't unlock)
      if (items.length !== 3) continue;
var setDef = SET_DEFS_LOCAL.armor && SET_DEFS_LOCAL.armor[setId];
      if (!setDef || !setDef.statBonus) continue;

      // Calculate average tier bonus percentage (5% at Derelict → 100% at Epochal)
var tierIndexes = items.map(item => tiers.indexOf(item.tier)).filter(i => i >= 0);
      if (tierIndexes.length === 0) continue;
var avgTierIndex = tierIndexes.reduce((a, b) => a + b, 0) / tierIndexes.length;
var totalPercent = 5 + (avgTierIndex / 6) * 95;

      // Guns/Melee tied to this armor set slightly boost the bonus (+2.5% each)
      // They do NOT count toward unlocking, just add a small boost
      for (const [slot, itemId] of Object.entries(equipped)) {
        if (!itemId) continue;
var item = this._findItemById(nation, itemId);
        if (!item || (item.category !== 'gun' && item.category !== 'melee')) continue;
var gunSets = SET_DEFS_LOCAL.gunSets;
var meleeSets = SET_DEFS_LOCAL.meleeSets;
var tied = false;
        if (item.category === 'gun' && gunSets) {
var gs = gunSets[item.set];
          if (gs && gs.tiedSets && gs.tiedSets.armor && gs.tiedSets.armor.includes(setId)) tied = true;
        }
        if (item.category === 'melee' && meleeSets) {
var ms = meleeSets[item.set];
          if (ms && ms.tiedSets && ms.tiedSets.armor && ms.tiedSets.armor.includes(setId)) tied = true;
        }
        if (tied) totalPercent += 2.5;
      }
var statKey = setDef.statBonus;
      statBonuses[statKey] = (statBonuses[statKey] || 0) + totalPercent;
    }

    return statBonuses;
  }

  // ═════════════════════════════════════════════════════════════════════════════════
  // Direct Chest Granting (no keys required)
  // ═════════════════════════════════════════════════════════════════════════════════

  /**
   * Grant a chest to a nation's inventory without requiring keys.
   * Used for goal/streak/login rewards.
   * @param {Object} nation
   * @param {string} chestKey - 'chest1'|'chest2'|'chest3'|'chest4'
   * @returns {Object} { success: boolean, reason?: string }
   */
  grantChest(nation, chestKey) {
    if (!nation.equipment) return { success: false, reason: 'No equipment data' };
var chests = EQUIPMENT_CHESTS;
var chestDef = chests[chestKey];
    if (!chestDef) return { success: false, reason: `Unknown chest: ${chestKey}` };

    nation.equipment.chests = nation.equipment.chests || { chest1: 0, chest2: 0, chest3: 0, chest4: 0 };
    nation.equipment.chests[chestKey] = (nation.equipment.chests[chestKey] || 0) + 1;

    return { success: true, chestKey, count: nation.equipment.chests[chestKey] };
  }

  // ═════════════════════════════════════════════════════════════════════════════════
  // Durability Decay
  // ═════════════════════════════════════════════════════════════════════════════════

  /**
   * Per-turn durability decay: flat 1 durability on every equipped item.
   * Called from world.js processTurn().
   * @param {Object} nation
   * @returns {Object} { broken: [itemIds] }
   */
  processTurn(nation) {
    if (!nation.equipment) return { broken: [] };
var equipped = nation.equipment.equipped || {};
var broken = [];

    for (const [slot, itemId] of Object.entries(equipped)) {
      if (!itemId) continue;
var item = this._findItemById(nation, itemId);
      if (!item) continue;
      item.durability -= globalThis.EQUIPMENT_TURN_DURABILITY_LOSS;
      if (item.durability <= 0) {
        broken.push(itemId);
        this._breakItem(nation, slot, itemId);
      }
    }

    return { broken };
  }

  _breakItem(nation, slot, itemId) {
var equipped = nation.equipment.equipped || {};
    equipped[slot] = null;
    // Remove from inventory if present (shouldn't be, since equipped)
var inv = nation.equipment.inventory || [];
var idx = inv.findIndex(i => i.id === itemId);
    if (idx !== -1) inv.splice(idx, 1);
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Repair Consumables
  // ════════════════════════════════════════════════════════════════════════════════

  /**
   * Use a repair consumable (Drill-Bit/Grinder-Wheel/MegaDrill-Bit).
   * Consumed on use; restores target equipped tool durability to its tier max.
   * @param {Object} nation
   * @param {string} itemId - repair consumable item id
   * @returns {Object} { success, repairedItemId, restoredTo }
   */
  useRepairConsumable(nation, itemId) {
    if (!nation.equipment) return { success: false, reason: 'No equipment' };
var inv = nation.equipment.inventory || [];
var item = inv.find(i => i.id === itemId);
    if (!item || !item.repairTarget) return { success: false, reason: 'Not a repair consumable' };
var target = item.repairTarget; // 'drill'|'grinder'|'megadrill'
var equipped = nation.equipment.equipped || {};

    // Find the equipped target tool
var targetItemId = null;
var targetSlot = null;
    for (const [slot, iid] of Object.entries(equipped)) {
      if (!iid) continue;
var ti = this._findItemById(nation, iid);
      if (ti && ti.templateId === target) {
        targetItemId = iid;
        targetSlot = slot;
        break;
      }
    }

    if (!targetItemId) return { success: false, reason: `No equipped ${target}` };
var targetItem = this._findItemById(nation, targetItemId);
    targetItem.durability = targetItem.maxDurability;

    // Consume the repair item
var idx = inv.findIndex(i => i.id === itemId);
    if (idx !== -1) inv.splice(idx, 1);

    return { success: true, repairedItemId: targetItemId, restoredTo: targetItem.maxDurability };
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // Serialization
  // ════════════════════════════════════════════════════════════════════════════════

  getState(nation) {
    if (!nation.equipment) return null;
    return {
      inventory: nation.equipment.inventory,
      keys: nation.equipment.keys,
      chests: nation.equipment.chests,
      equipped: nation.equipment.equipped,
    };
  }

  setState(nation, state) {
    if (!state) return;
    nation.equipment = {
      inventory: state.inventory || [],
      keys: state.keys || { key1: 0, key2: 0, key3: 0, key4: 0, key5: 0 },
      chests: state.chests || { chest1: 0, chest2: 0, chest3: 0, chest4: 0 },
      equipped: state.equipped || { weapon: null, accessory: null, head: null, body: null, hands: null, legs: null, feet: null, tool: null },
    };
  }
}
var EquipmentLootSystemInstance = new EquipmentLootSystem();
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EquipmentLootSystem, EquipmentLootSystemInstance };
} else {
    window.EquipmentLootSystem = EquipmentLootSystem;
    window.EquipmentLootSystemInstance = EquipmentLootSystemInstance;
}



