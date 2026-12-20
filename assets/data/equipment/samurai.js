/**
 * Samurai Set Definitions — samurai.js
 * Sovereignty Epochs — 14 samurai sets (sheets 1–14) from samurai-preview.html.
 *
 * Each set has ~10 usable icon cells across 7 canonical slots:
 *   head, body, hands, legs, feet, accessory, weapon
 *
 * boostStat maps to a game stat key (discipline, aim, production, defense,
 * loyalty, parry, luck, frugality, taxation, profligacy, attack, critical).
 * Mata-Jitte boosts two stats (attack + critical) as an array.
 *
 * When all 7 slots are filled from the same samurai set, a rarity-scaled
 * multiplier (1.2→2.0) applies to the combined samurai stats. Normal set
 * bonuses are disabled while a samurai set is active.
 */

var SAMURAI_SETS = {
  // ── Sheet 1: Crimson Jade ─────────────────────────────────────────────────
  '1': {
    name: 'Crimson Jade',
    sheet: 1,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Katana', boostStat: 'attack' }, { cell: 11, name: 'Wakizashi', boostStat: 'critical' }],
    },
  },
  // ── Sheet 2: Ashen Oni ────────────────────────────────────────────────────
  '2': {
    name: 'Ashen Oni',
    sheet: 2,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 13, name: 'Talisman', boostStat: 'profligacy' }],
      weapon:  [{ cell: 10, name: 'Bat', boostStat: 'attack' }, { cell: 12, name: 'Kusarigama', boostStat: 'critical' }],
    },
  },
  // ── Sheet 3: Cobalt Ash ───────────────────────────────────────────────────
  '3': {
    name: 'Cobalt Ash',
    sheet: 3,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 15, name: 'Talisman', boostStat: 'profligacy' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 4: Rust Blood ───────────────────────────────────────────────────
  '4': {
    name: 'Rust Blood',
    sheet: 4,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 5: Obsidian Blood ───────────────────────────────────────────────
  '5': {
    name: 'Obsidian Blood',
    sheet: 5,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 15, name: 'Talisman', boostStat: 'profligacy' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 6: Cinder Iron ──────────────────────────────────────────────────
  '6': {
    name: 'Cinder Iron',
    sheet: 6,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 7: Gilded Shadow ────────────────────────────────────────────────
  '7': {
    name: 'Gilded Shadow',
    sheet: 7,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 8: Obsidian Gilt ────────────────────────────────────────────────
  '8': {
    name: 'Obsidian Gilt',
    sheet: 8,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 9: Autumn Ash ───────────────────────────────────────────────────
  '9': {
    name: 'Autumn Ash',
    sheet: 9,
    pieces: {
      head:    [{ cell: 0, name: 'Hat', boostStat: 'production' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 13, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Katana', boostStat: 'attack' }, { cell: 11, name: 'Wakizashi', boostStat: 'critical' }],
    },
  },
  // ── Sheet 10: Sun Bleached ────────────────────────────────────────────────
  '10': {
    name: 'Sun Bleached',
    sheet: 10,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Katana', boostStat: 'attack' }, { cell: 11, name: 'Wakizashi', boostStat: 'critical' }],
    },
  },
  // ── Sheet 11: Gilded Umber ────────────────────────────────────────────────
  '11': {
    name: 'Gilded Umber',
    sheet: 11,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }],
      weapon:  [{ cell: 10, name: 'Katana', boostStat: 'attack' }, { cell: 11, name: 'Wakizashi', boostStat: 'critical' }, { cell: 14, name: 'Mata-Jitte', boostStat: ['attack', 'critical'] }],
    },
  },
  // ── Sheet 12: Chrysanthemum ───────────────────────────────────────────────
  '12': {
    name: 'Chrysanthemum',
    sheet: 12,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Katana', boostStat: 'attack' }, { cell: 11, name: 'Wakizashi', boostStat: 'critical' }],
    },
  },
  // ── Sheet 13: Gilded Onyx ─────────────────────────────────────────────────
  '13': {
    name: 'Gilded Onyx',
    sheet: 13,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Wakizashi', boostStat: 'critical' }, { cell: 11, name: 'Katana', boostStat: 'attack' }],
    },
  },
  // ── Sheet 14: Frost Bitten ────────────────────────────────────────────────
  '14': {
    name: 'Frost Bitten',
    sheet: 14,
    pieces: {
      head:    [{ cell: 0, name: 'Helmet', boostStat: 'discipline' }, { cell: 1, name: 'Mask', boostStat: 'aim' }],
      body:    [{ cell: 2, name: 'Armor', boostStat: 'defense' }],
      legs:    [{ cell: 3, name: 'Tassets', boostStat: 'parry' }],
      hands:   [{ cell: 6, name: 'Gloves', boostStat: 'loyalty' }],
      feet:    [{ cell: 8, name: 'Boots', boostStat: 'luck' }],
      accessory: [{ cell: 9, name: 'Belt', boostStat: 'frugality' }, { cell: 14, name: 'Gunsen', boostStat: 'taxation' }],
      weapon:  [{ cell: 10, name: 'Katana', boostStat: 'attack' }, { cell: 11, name: 'Wakizashi', boostStat: 'critical' }],
    },
  },
};

// Canonical samurai slots (7 slots, no tool)
var SAMURAI_SLOTS = ['weapon', 'accessory', 'head', 'body', 'hands', 'legs', 'feet'];

// Rarity multiplier map: tier index → multiplier
var SAMURAI_SET_MULTIPLIERS = {
  derelict: 1.2,
  weathered: 1.3,
  seasoned: 1.4,
  reinforced: 1.5,
  polished: 1.7,
  sovereign: 1.8,
  epochal: 2.0,
};

// Tier index lookup (position in the 7-tier ladder)
var SAMURAI_TIER_INDEXES = {
  derelict: 0,
  weathered: 1,
  seasoned: 2,
  reinforced: 3,
  polished: 4,
  sovereign: 5,
  epochal: 6,
};

// Set display names
var SAMURAI_SET_NAMES = {
  '1': 'Crimson Jade',
  '2': 'Ashen Oni',
  '3': 'Cobalt Ash',
  '4': 'Rust Blood',
  '5': 'Obsidian Blood',
  '6': 'Cinder Iron',
  '7': 'Gilded Shadow',
  '8': 'Obsidian Gilt',
  '9': 'Autumn Ash',
  '10': 'Sun Bleached',
  '11': 'Gilded Umber',
  '12': 'Chrysanthemum',
  '13': 'Gilded Onyx',
  '14': 'Frost Bitten',
};

// Browser/Node safe export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SAMURAI_SETS,
    SAMURAI_SLOTS,
    SAMURAI_SET_MULTIPLIERS,
    SAMURAI_TIER_INDEXES,
    SAMURAI_SET_NAMES,
  };
} else {
  window.SAMURAI_SETS = SAMURAI_SETS;
  window.SAMURAI_SLOTS = SAMURAI_SLOTS;
  window.SAMURAI_SET_MULTIPLIERS = SAMURAI_SET_MULTIPLIERS;
  window.SAMURAI_TIER_INDEXES = SAMURAI_TIER_INDEXES;
  window.SAMURAI_SET_NAMES = SAMURAI_SET_NAMES;
}
