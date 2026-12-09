/**
 * Chest & Key Definitions — chests.js
 * Sovereignty Epochs — 4 chests, 5 keys.
 *
 * Opening a chest requires BOTH the chest AND its matching key(s).
 * Both are consumed on open.
 *
 * Skeleton Key (key5) can substitute for any required key and grants
 * back 1 matching-level key after opening.
 */
var EQUIPMENT_CHESTS = {
  chest1: {
    key: 'chest1',
    name: 'Frontier Cache',
    asset: 'chest1.png',
    keyRequired: ['key1'],
    keyCost: { key1: 1 },
    // Rarity pull weights (Derelict→Epochal). Tiers 1-5 only (no Sovereign/Epochal).
    // Higher weight for Derelict/Weathered (tiers 1-2).
    rarityWeights: [40, 35, 15, 8, 2, 0, 0],
  },
  chest2: {
    key: 'chest2',
    name: 'Kingdom Vault',
    asset: 'chest2.png',
    keyRequired: ['key2'],
    keyCost: { key2: 1 },
    // Rarity pull weights (Derelict→Epochal). Tiers 1-6 only (no Epochal).
    // Higher weight for Weathered/Seasoned (tiers 2-3).
    rarityWeights: [15, 30, 35, 15, 4, 1, 0],
  },
  chest3: {
    key: 'chest3',
    name: 'Empire Chest',
    asset: 'chest3.png',
    keyRequired: ['key3'],
    keyCost: { key3: 1 },
    // Rarity pull weights (Derelict→Epochal). All 7 tiers.
    // Higher weight for Reinforced/Polished (tiers 4-5).
    rarityWeights: [5, 10, 20, 30, 25, 9, 1],
  },
  chest4: {
    key: 'chest4',
    name: 'Sovereign Treasury',
    asset: 'chest4.png',
    keyRequired: ['key4'],
    keyCost: { key4: 1 },
    // Rarity pull weights (Derelict→Epochal). Tiers 2-7 only (no Derelict).
    // Higher weight for Sovereign/Epochal (tiers 6-7).
    // Epochal (tier 7) weight = 5 (5% base rate). With Luck 30 factored via
    // the Luck modifier in openChest(), this stays at ~7.5-10% max — a very
    // rare pull that legendary Luck skills make slightly more attainable.
    rarityWeights: [0, 5, 10, 20, 25, 35, 5],
  },
};
var EQUIPMENT_KEYS = {
  key1: { key: 'key1', name: 'Frontier Key',   asset: 'Key1.png', opens: ['chest1'] },
  key2: { key: 'key2', name: 'Kingdom Key', asset: 'Key2.png', opens: ['chest2'] },
  key3: { key: 'key3', name: 'Empire Key',     asset: 'Key3.png', opens: ['chest3'] },
  key4: { key: 'key4', name: 'Sovereign Key', asset: 'Key4.png', opens: ['chest4'] },
  key5: { key: 'key5', name: 'Skeleton Key', asset: 'Key5.png', opens: ['chest1','chest2','chest3','chest4'], skeletonKey: true },
};

// World Bank base prices (currency units) — keys cheaper than chests
var EQUIPMENT_WORLD_BANK_PRICES = {
  key1: 5,   key2: 15,   key3: 50,   key4: 200,   key5: 500,
  chest1: 100, chest2: 500, chest3: 2000, chest4: 10000,
};

// If console/Node environment, export; otherwise attach to window
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EQUIPMENT_CHESTS, EQUIPMENT_KEYS, EQUIPMENT_WORLD_BANK_PRICES };
} else {
  window.EQUIPMENT_CHESTS = EQUIPMENT_CHESTS;
  window.EQUIPMENT_KEYS = EQUIPMENT_KEYS;
  window.EQUIPMENT_WORLD_BANK_PRICES = EQUIPMENT_WORLD_BANK_PRICES;
}


