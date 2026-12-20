/**
 * Equipment Set Definitions — sets.js
 * Sovereignty Epochs — set bonuses for armor, clothing, protective, plus gun/melee set tie-ins.
 *
 * Clothing set names:
 *   1=Amethyst Feline, 2=Monochrome Chill, 3=Autumn Runner, 4=Cobalt Ninja,
 *   5=Dragonfruit Mariachi, 6=Verdant Bard, 7=Crimson Fez, 8=Solar Cultist,
 *   9=Midnight Shinobi, 10=Tidal Shutter
 *
 * Protective set names:
 *   1=Obsidian Responder, 2=Acidic Quarantine, 3=Caution Suit, 4=Bloodline Containment
 *
 * Weight Armor set names:
 *   heavy_1, heavy_3, medium_1, medium_3, light_1, light_3
 *   (5 pieces each: Head/Body/Arms/Legs/Feet; no weapon tie-ins yet)
 *
 * Set bonus activation:
 *   1 item: individual stats only
 *   2 items: +5% of combined slot stat
 *   3 items: +10% of combined slot stat
 *   4 items: +15% of combined slot stat + unique full-set perk
 *
 * Rule: max 2 active set bonuses at a time. If 3+ sets qualify, only the 2 strongest apply.
 */
var SET_DEFS = {
  // ── Armor sets (11 materials, 3 pieces: Helmet/Armor/Boots) ─────────────
  armor: {
    wood: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_ironclad',
      statBonus: 'defense',
    },
    rustyiron: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_rusty',
      statBonus: 'parry',
    },
    iron: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_iron',
      statBonus: 'attack',
    },
    stone: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_stone',
      statBonus: 'defense',
    },
    steel: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_steel',
      statBonus: 'attack',
    },
    nature: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_nature',
      statBonus: 'critical',
    },
    elven: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_elven',
      statBonus: 'aim',
    },
    crystal: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_crystal',
      statBonus: 'critical',
    },
    volcanic: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_volcanic',
      statBonus: 'critical',
    },
    scifi: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_scifi',
      statBonus: 'aim',
    },
    advanced: {
      slots: { head: 'aim', body: 'defense', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_advanced',
      statBonus: 'critical',
    },
  },

  // ── Clothing sets (10 named sets, 4 pieces: Head/Shirt/Pants/Shoes) ──────
  clothing: {
    '1': { name: 'Amethyst Feline', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'amethyst_feline_bonus', statBonus: 'luck' },
    '2': { name: 'Monochrome Chill', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'monochrome_chill_bonus', statBonus: 'diplomacy' },
    '3': { name: 'Autumn Runner', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'autumn_runner_bonus', statBonus: 'stewardship' },
    '4': { name: 'Cobalt Ninja', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'cobalt_ninja_bonus', statBonus: 'aim' },
    '10': { name: 'Tidal Shutter', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'tidal_shutter_bonus', statBonus: 'taxation' },
  },

  // ── Protective sets (4 named sets, 4 pieces: Head/Shirt/Gloves/Boots) ────
  protective: {
    '1': { name: 'Obsidian Responder', slots: { head: 'intelligence', body: 'parry', hands: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'obsidian_responder_bonus',
      resourceBonus: { resources: ['steel', 'aluminum'], split: true } },
    '2': { name: 'Acidic Quarantine', slots: { head: 'intelligence', body: 'parry', hands: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'acidic_quarantine_bonus',
      resourceBonus: { resources: ['uranium'], split: false } },
    '3': { name: 'Caution Suit', slots: { head: 'intelligence', body: 'parry', hands: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'caution_suit_bonus',
      resourceBonus: { resources: ['bronze', 'copper'], split: true } },
    '4': { name: 'Bloodline Containment', slots: { head: 'intelligence', body: 'parry', hands: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'bloodline_containment_bonus',
      resourceBonus: { resources: ['gasoline', 'lead'], split: true } },
  },

  // ── Weight Armor sets (3 weight classes × 2 set numbers, 5 pieces: Head/Body/Arms/Legs/Feet) ────
  // heavy_1, heavy_3, medium_1, medium_3, light_1, light_3
  // No weapon tie-ins yet (added later). No cross-armor-set bonuses.
  weightArmor: {
    'heavy_1': { 
      name: 'Coalition Cuirass', 
      slots: { head: 'parry', body: 'critical', hands: 'defense', legs: 'attack', feet: 'aim' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      statBonus: ['loyalty'],
      flatBonus: true,
    },
    'heavy_3': { 
      name: 'Aegis of Aid', 
      slots: { head: 'parry', body: 'critical', hands: 'defense', legs: 'attack', feet: 'aim' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      statBonus: ['assistance'],
      flatBonus: true,
    },
    'medium_1': { 
      name: "Penny-Pincher's Plate", 
      slots: { head: 'attack', body: 'defense', hands: 'aim', legs: 'parry', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      statBonus: ['frugality'],
      flatBonus: true,
    },
    'medium_3': { 
      name: 'Caravan Cuirass', 
      slots: { head: 'attack', body: 'defense', hands: 'aim', legs: 'parry', feet: 'critical' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      statBonus: ['envoys'],
      flatBonus: true,
    },
    'light_1': { 
      name: "Playmaker's Padding", 
      slots: { head: 'aim', body: 'attack', hands: 'critical', legs: 'defense', feet: 'parry' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      statBonus: ['coach', 'promoter'],
      flatBonus: true,
    },
    'light_3': { 
      name: "High-Roller's Hide", 
      slots: { head: 'aim', body: 'attack', hands: 'critical', legs: 'defense', feet: 'parry' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      statBonus: ['profligacy'],
      flatBonus: true,
    },
  },

  // ── Outfit sets (sets 03-10, 4 pieces: Head/Body/Arms/Feet; no Legs) ────
  // Head: helmet_{set} or mask_{set}
  // Body: armor_{set} or jacket_{set} or vest_{set}
  // Hands: glove_{set}
  // Boots: boot_{set}
  // Sets 03-06 piece stats (rarity-scaled via bonusPct):
  // helmet=Aim, mask=Critical, vest=Attack, jacket=Discipline,
  // glove=Frugality, boot=Loyalty
  // Sets 07-10 piece stats (rarity-scaled via bonusPct):
  // helmet=Parry, mask=Critical, armor=Defense, jacket=Taxation,
  // glove=Production, boot=Stewardship
  outfit: {
    '03': { name: 'Duct-Tape Drifter', 
      pieceStats: { head_helmet: 'aim', head_mask: 'critical', body_vest: 'attack', body_jacket: 'discipline', hands_glove: 'frugality', feet_boot: 'loyalty' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'frugality' },
    '04': { name: 'Soot-Stained Strider', 
      pieceStats: { head_helmet: 'aim', head_mask: 'critical', body_vest: 'attack', body_jacket: 'discipline', hands_glove: 'frugality', feet_boot: 'loyalty' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'defense' },
    '05': { name: 'Riveted Road-Warrior', 
      pieceStats: { head_helmet: 'aim', head_mask: 'critical', body_vest: 'attack', body_jacket: 'discipline', hands_glove: 'frugality', feet_boot: 'loyalty' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'parry' },
    '06': { name: 'Olive-Drab Operator', 
      pieceStats: { head_helmet: 'aim', head_mask: 'critical', body_vest: 'attack', body_jacket: 'discipline', hands_glove: 'frugality', feet_boot: 'loyalty' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'critical' },
    '07': { name: 'Quilted Quartermaster', 
      pieceStats: { head_helmet: 'parry', head_mask: 'critical', body_armor: 'defense', body_jacket: 'taxation', hands_glove: 'production', feet_boot: 'stewardship' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'discipline' },
    '08': { name: 'Slate-Plated Steward', 
      pieceStats: { head_helmet: 'parry', head_mask: 'critical', body_armor: 'defense', body_jacket: 'taxation', hands_glove: 'production', feet_boot: 'stewardship' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'attack' },
    '09': { name: 'Garrison Guardian', 
      pieceStats: { head_helmet: 'parry', head_mask: 'critical', body_armor: 'defense', body_jacket: 'taxation', hands_glove: 'production', feet_boot: 'stewardship' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'aim' },
    '10': { name: 'Ceramic Chancellor', 
      pieceStats: { head_helmet: 'parry', head_mask: 'critical', body_armor: 'defense', body_jacket: 'taxation', hands_glove: 'production', feet_boot: 'stewardship' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'critical' },
  },

  // ── Samurai sets (14 sets, 7 slots: Head/Body/Hands/Legs/Feet/Accessory/Weapon) ────
  // Samurai sets grant a rarity-scaled multiplier (1.2→2.0) when all 7 pieces are equipped.
  // Normal set bonuses are disabled while a samurai set is active (exclusivity).
  samurai: {
    '1': { name: 'Crimson Jade', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '2': { name: 'Ashen Oni', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '3': { name: 'Cobalt Ash', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '4': { name: 'Rust Blood', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '5': { name: 'Obsidian Blood', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '6': { name: 'Cinder Iron', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '7': { name: 'Gilded Shadow', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '8': { name: 'Obsidian Gilt', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '9': { name: 'Autumn Ash', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '10': { name: 'Sun Bleached', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '11': { name: 'Gilded Umber', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '12': { name: 'Chrysanthemum', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '13': { name: 'Gilded Onyx', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
    '14': { name: 'Frost Bitten', slots: { head: null, body: null, hands: null, legs: null, feet: null, accessory: null, weapon: null }, samuraiSet: true },
  },

  // ── Gun set tie-ins (tier → tied Clothing/Armor/Protective/Outfit sets) ──────
  // Each gun counts toward ALL tied sets for set-bonus piece counts.
  gunSets: {
    '1': { tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'], outfit: ['07'] } },
    '2': { tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'], outfit: ['03', '05'] } },
    '3': { tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7', '9'], outfit: ['03','04','05','06','07','08','09','10'] } },
    '4': { tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1', '2'], outfit: ['04', '08'] } },
    '5': { tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5', '6'], outfit: ['06', '09'] } },
    '6': { tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10', '4'], outfit: ['10'] } },
    '7': { tiedSets: { armor: ['wood', 'rustyiron'], protective: ['4'], clothing: ['8'] } },
    '8': { tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7', '9'], outfit: ['03','04','05','06','07','08','09','10'] } },
  },

  // ── Melee set tie-ins (tier → tied Clothing/Armor/Protective/Outfit sets) ────
  meleeSets: {
    nature:   { tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5', '6'], outfit: ['06', '09'] } },
    scifi:    { tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10', '4'], outfit: ['10'] } },
    volcanic: { tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'], outfit: ['03', '05'] } },
    crystal:  { tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1', '2'], outfit: ['04', '08'] } },
    rustyiron:{ tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'], outfit: ['07'] } },
    advanced: { tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7', '9'], outfit: ['03','04','05','06','07','08','09','10'] } },
    // Weight armor melee: ALL _01 sets (heavy_1, medium_1, light_1) tie to _01 weapons; ALL _03 sets (heavy_3, medium_3, light_3) tie to _03 weapons
    weight_01: { tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight_03: { tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
  },
};

// Max active set bonuses at once
var EQUIPMENT_MAX_ACTIVE_SET_BONUSES = 2;

// Bonus percentages per piece count
var EQUIPMENT_SET_BONUS_PCT = {
  2: 0.05,
  3: 0.10,
  4: 0.15,
};

// Set display names for lockedSet naming: category → { setId: 'Display Name' }
// Used to name weapons/accessories at spawn time based on their randomly locked set
var SET_NAMES = {
  armor: {
    wood: 'Wood', rustyiron: 'Rusty Iron', iron: 'Iron', stone: 'Stone', steel: 'Steel',
    nature: 'Nature', elven: 'Elven', crystal: 'Crystal', volcanic: 'Volcanic',
    scifi: 'SciFi', advanced: 'Advanced',
  },
  protective: {
    '1': 'Obsidian Responder', '2': 'Acidic Quarantine', '3': 'Caution Suit',
    '4': 'Bloodline Containment',
  },
  clothing: {
    '1': 'Amethyst Feline', '2': 'Monochrome Chill', '3': 'Autumn Runner',
    '4': 'Cobalt Ninja', '5': 'Dragonfruit Mariachi', '6': 'Verdant Bard',
    '7': 'Crimson Fez', '8': 'Solar Cultist', '9': 'Midnight Shinobi',
    '10': 'Tidal Shutter',
  },
  weightArmor: {
    'heavy_1': 'Coalition Cuirass', 'heavy_3': 'Aegis of Aid',
    'medium_1': "Penny-Pincher's Plate", 'medium_3': 'Caravan Cuirass',
    'light_1': "Playmaker's Padding", 'light_3': "High-Roller's Hide",
  },
  outfit: {
    '03': 'Duct-Tape Drifter', '04': 'Soot-Stained Strider',
    '05': 'Riveted Road-Warrior', '06': 'Olive-Drab Operator',
    '07': 'Quilted Quartermaster', '08': 'Slate-Plated Steward',
    '09': 'Garrison Guardian', '10': 'Ceramic Chancellor',
  },
  samurai: {
    '1': 'Crimson Jade', '2': 'Ashen Oni', '3': 'Cobalt Ash',
    '4': 'Rust Blood', '5': 'Obsidian Blood', '6': 'Cinder Iron',
    '7': 'Gilded Shadow', '8': 'Obsidian Gilt', '9': 'Autumn Ash',
    '10': 'Sun Bleached', '11': 'Gilded Umber', '12': 'Chrysanthemum',
    '13': 'Gilded Onyx', '14': 'Frost Bitten',
  },
};

// Browser/Node safe export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SET_DEFS,
    SET_NAMES,
    EQUIPMENT_MAX_ACTIVE_SET_BONUSES,
    EQUIPMENT_SET_BONUS_PCT,
  };
} else {
  window.SET_DEFS = SET_DEFS;
  window.SET_NAMES = SET_NAMES;
  window.EQUIPMENT_MAX_ACTIVE_SET_BONUSES = EQUIPMENT_MAX_ACTIVE_SET_BONUSES;
  window.EQUIPMENT_SET_BONUS_PCT = EQUIPMENT_SET_BONUS_PCT;
}


