/**
 * Equipment Rarity Tiers — 7 custom tiers (Derelict → Epochal)
 * Sovereignty Epochs — replaces overused Common/Uncommon/Rare/Epic/Legendary/Mythic
 * Each tier has frame color, BG color, durability window, and stat windows.
 */
var EQUIPMENT_RARITY_TIERS = {
  derelict: {
    key: 'derelict',
    name: 'Derelict',
    frame: '#F8F9FA',
    bg: '#1E293B',
    durability: [24, 36],
    theme: 'weakest, scrap',
  },
  weathered: {
    key: 'weathered',
    name: 'Weathered',
    frame: '#2E7D32',
    bg: '#14532D',
    durability: [36, 48],
    theme: 'issued gear',
  },
  seasoned: {
    key: 'seasoned',
    name: 'Seasoned',
    frame: '#42A5F5',
    bg: '#0D47A1',
    durability: [48, 64],
    theme: 'reliable',
  },
  reinforced: {
    key: 'reinforced',
    name: 'Reinforced',
    frame: '#CE93D8',
    bg: '#4A148C',
    durability: [64, 80],
    theme: 'well-made',
  },
  polished: {
    key: 'polished',
    name: 'Polished',
    frame: '#C62828',
    bg: '#B71C1C',
    durability: [80, 104],
    theme: 'rare',
  },
  sovereign: {
    key: 'sovereign',
    name: 'Sovereign',
    frame: '#F57C00',
    bg: '#E65100',
    durability: [104, 140],
    theme: 'best',
  },
  epochal: {
    key: 'epochal',
    name: 'Epochal',
    frame: '#D4AF37',
    bg: '#4A3700',
    durability: [140, 180],
    theme: 'epoch-defining, strongest',
  },
};

// Stat windows per tier: { statKey: [min, max], unit: 'flat'|'%' }
var EQUIPMENT_STAT_WINDOWS = {
  derelict: {
    attack:        [5, 15, 'flat'],
    defense:       [5, 15, 'flat'],
    parry:         [3, 9, 'flat'],
    aim:           [0.5, 1.5, '%'],
    critical:      [0.5, 3, '%'],
    luck:          [0, 2, 'flat'],
    loyalty:       [1, 4, 'flat'],
    intelligence:  [0.5, 1.5, '%'],
    diplomacy:     [1, 3, '%'],
    production:    [0.5, 1.5, '%'],
    stewardship:   [0.5, 1, '%'],
    discipline:    [0.5, 1, '%'],
    taxation:      [0.5, 1, '%'],
    frugality:     [0.5, 1.5, '%'],
    profligacy:    [0.5, 1.5, '%'],
  },
  weathered: {
    attack:        [12, 28, 'flat'],
    defense:       [12, 28, 'flat'],
    parry:         [8, 18, 'flat'],
    aim:           [1.5, 3, '%'],
    critical:      [1.5, 6, '%'],
    luck:          [1, 4, 'flat'],
    loyalty:       [3, 8, 'flat'],
    intelligence:  [1.5, 3, '%'],
    diplomacy:     [3, 6, '%'],
    production:    [1.5, 3, '%'],
    stewardship:   [1, 2, '%'],
    discipline:    [1, 2, '%'],
    taxation:      [1, 2, '%'],
    frugality:     [1, 3, '%'],
    profligacy:    [1, 3, '%'],
  },
  seasoned: {
    attack:        [22, 42, 'flat'],
    defense:       [22, 42, 'flat'],
    parry:         [15, 28, 'flat'],
    aim:           [3, 5, '%'],
    critical:      [3, 9, '%'],
    luck:          [3, 7, 'flat'],
    loyalty:       [6, 12, 'flat'],
    intelligence:  [3, 5, '%'],
    diplomacy:     [5, 9, '%'],
    production:    [3, 5, '%'],
    stewardship:   [2, 3.5, '%'],
    discipline:    [2, 3.5, '%'],
    taxation:      [2, 3.5, '%'],
    frugality:     [2, 5, '%'],
    profligacy:    [2, 5, '%'],
  },
  reinforced: {
    attack:        [38, 62, 'flat'],
    defense:       [38, 62, 'flat'],
    parry:         [24, 40, 'flat'],
    aim:           [5, 8, '%'],
    critical:      [5, 12, '%'],
    luck:          [6, 10, 'flat'],
    loyalty:       [10, 18, 'flat'],
    intelligence:  [5, 8, '%'],
    diplomacy:     [8, 14, '%'],
    production:    [5, 8, '%'],
    stewardship:   [3, 5, '%'],
    discipline:    [3, 5, '%'],
    taxation:      [3, 5, '%'],
    frugality:     [3, 7, '%'],
    profligacy:    [3, 7, '%'],
  },
  polished: {
    attack:        [52, 82, 'flat'],
    defense:       [52, 82, 'flat'],
    parry:         [36, 56, 'flat'],
    aim:           [8, 12, '%'],
    critical:      [8, 18, '%'],
    luck:          [9, 14, 'flat'],
    loyalty:       [14, 24, 'flat'],
    intelligence:  [8, 12, '%'],
    diplomacy:     [12, 20, '%'],
    production:    [8, 12, '%'],
    stewardship:   [4.5, 7, '%'],
    discipline:    [4.5, 7, '%'],
    taxation:      [4.5, 7, '%'],
    frugality:     [5, 10, '%'],
    profligacy:    [5, 10, '%'],
  },
  sovereign: {
    attack:        [70, 110, 'flat'],
    defense:       [70, 110, 'flat'],
    parry:         [50, 75, 'flat'],
    aim:           [12, 18, '%'],
    critical:      [12, 25, '%'],
    luck:          [12, 18, 'flat'],
    loyalty:       [18, 30, 'flat'],
    intelligence:  [12, 18, '%'],
    diplomacy:     [16, 28, '%'],
    production:    [12, 18, '%'],
    stewardship:   [6, 9, '%'],
    discipline:    [6, 9, '%'],
    taxation:      [6, 9, '%'],
    frugality:     [7, 14, '%'],
    profligacy:    [7, 14, '%'],
  },
  epochal: {
    attack:        [85, 140, 'flat'],
    defense:       [85, 140, 'flat'],
    parry:         [65, 95, 'flat'],
    aim:           [15, 25, '%'],
    critical:      [15, 35, '%'],
    luck:          [15, 25, 'flat'],
    loyalty:       [22, 35, 'flat'],
    intelligence:  [15, 25, '%'],
    diplomacy:     [22, 38, '%'],
    production:    [15, 25, '%'],
    stewardship:   [8, 14, '%'],
    discipline:    [8, 14, '%'],
    taxation:      [8, 14, '%'],
    frugality:     [10, 20, '%'],
    profligacy:    [10, 20, '%'],
  },
};

// Category → stat keys each category boosts
var EQUIPMENT_CATEGORY_STATS = {
  armor:     ['aim', 'defense', 'parry'],
  clothing:  ['stewardship', 'taxation', 'diplomacy', 'discipline'],
  protective:['intelligence', 'parry', 'production', 'luck'],
  gun:       ['attack', 'critical'],
  melee:     ['attack', 'critical'],
  tool:      ['production'],
  accessory: [],
  ring: [],
};

// Accessory stat rarity multiplier — accessories have lower pull chance,
// so their per-stat boosts scale higher by rarity (1.5x derelict → 4.0x epochal)
var EQUIPMENT_ACCESSORY_STAT_MULT = {
  derelict: 1.5,
  weathered: 2.0,
  seasoned: 2.5,
  reinforced: 3.0,
  polished: 3.5,
  sovereign: 4.0,
  epochal: 5.0,
};

// Ring stat rarity multiplier — rings have lower pull chance than accessories,
// so their per-stat boosts scale highest by rarity (1.5x derelict → 5.0x epochal).
// Multi-stat rings divide this by the number of boosted stats to even out total power.
var EQUIPMENT_RING_STAT_MULT = {
  derelict: 1.5,
  weathered: 2.0,
  seasoned: 2.5,
  reinforced: 3.0,
  polished: 3.5,
  sovereign: 4.0,
  epochal: 5.0,
};

// Slot → category mapping (one item per canonical slot)
var EQUIPMENT_SLOT_CATEGORIES = {
  weapon: ['gun', 'melee'],
  accessory: ['accessory', 'ring'],
  head:   ['armor', 'clothing', 'protective'],
  body:   ['armor', 'clothing', 'protective'],
  arms:   ['protective'],
  legs:   ['clothing'],
  feet:   ['armor', 'clothing', 'protective'],
  tool:   ['tool'],
};

// Default stat value for items that don't boost a given stat
var EQUIPMENT_DEFAULT_STAT = 0;

// War action durability loss per equipped item (flat, configurable)
var EQUIPMENT_WAR_ACTION_DURABILITY_LOSS = 0.5;

// Per-turn durability decay per equipped item
var EQUIPMENT_TURN_DURABILITY_LOSS = 1;

// Repair consumable restores equipped tool durability to tier max
// (no percentage — restores to maxDurability rolled for that item's tier)

// Browser/Node safe export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    EQUIPMENT_RARITY_TIERS,
    EQUIPMENT_STAT_WINDOWS,
    EQUIPMENT_CATEGORY_STATS,
    EQUIPMENT_ACCESSORY_STAT_MULT,
    EQUIPMENT_RING_STAT_MULT,
    EQUIPMENT_SLOT_CATEGORIES,
    EQUIPMENT_DEFAULT_STAT,
    EQUIPMENT_WAR_ACTION_DURABILITY_LOSS,
    EQUIPMENT_TURN_DURABILITY_LOSS,
  };
} else {
  window.EQUIPMENT_RARITY_TIERS = EQUIPMENT_RARITY_TIERS;
  window.EQUIPMENT_STAT_WINDOWS = EQUIPMENT_STAT_WINDOWS;
  window.EQUIPMENT_CATEGORY_STATS = EQUIPMENT_CATEGORY_STATS;
  window.EQUIPMENT_ACCESSORY_STAT_MULT = EQUIPMENT_ACCESSORY_STAT_MULT;
  window.EQUIPMENT_RING_STAT_MULT = EQUIPMENT_RING_STAT_MULT;
  window.EQUIPMENT_SLOT_CATEGORIES = EQUIPMENT_SLOT_CATEGORIES;
  window.EQUIPMENT_DEFAULT_STAT = EQUIPMENT_DEFAULT_STAT;
  window.EQUIPMENT_WAR_ACTION_DURABILITY_LOSS = EQUIPMENT_WAR_ACTION_DURABILITY_LOSS;
  window.EQUIPMENT_TURN_DURABILITY_LOSS = EQUIPMENT_TURN_DURABILITY_LOSS;
}





