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
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_ironclad',
      statBonus: 'defense',
    },
    rustyiron: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_rusty',
      statBonus: 'block',
    },
    iron: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_iron',
      statBonus: 'attack',
    },
    stone: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_stone',
      statBonus: 'defense',
    },
    steel: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_steel',
      statBonus: 'attack',
    },
    nature: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_nature',
      statBonus: 'criticalChance',
    },
    elven: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_elven',
      statBonus: 'aim',
    },
    crystal: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_crystal',
      statBonus: 'criticalDamage',
    },
    volcanic: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_volcanic',
      statBonus: 'criticalChance',
    },
    scifi: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_scifi',
      statBonus: 'aim',
    },
    advanced: {
      slots: { head: 'aim', body: 'defense', feet: 'evade' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15,
      perk4: 'defense_advanced',
      statBonus: 'criticalDamage',
    },
  },

  // ── Clothing sets (10 named sets, 4 pieces: Head/Shirt/Pants/Shoes) ──────
  clothing: {
    '1': { name: 'Amethyst Feline', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'amethyst_feline_bonus', statBonus: 'luck' },
    '2': { name: 'Monochrome Chill', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'monochrome_chill_bonus', statBonus: 'diplomacy' },
    '3': { name: 'Autumn Runner', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'autumn_runner_bonus', statBonus: 'energy' },
    '4': { name: 'Cobalt Ninja', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'cobalt_ninja_bonus', statBonus: 'evade' },
    '5': { name: 'Dragonfruit Mariachi', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'dragonfruit_mariachi_bonus', statBonus: 'production' },
    '6': { name: 'Verdant Bard', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'verdant_bard_bonus', statBonus: 'stewardship' },
    '7': { name: 'Crimson Fez', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'crimson_fez_bonus', statBonus: 'taxation' },
    '8': { name: 'Solar Cultist', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'solar_cultist_bonus', statBonus: 'discipline' },
    '9': { name: 'Midnight Shinobi', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'midnight_shinobi_bonus', statBonus: 'intelligence' },
    '10': { name: 'Tidal Shutter', slots: { head: 'stewardship', body: 'taxation', legs: 'diplomacy', feet: 'discipline' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'tidal_shutter_bonus', statBonus: 'intuition' },
  },

  // ── Protective sets (4 named sets, 4 pieces: Head/Shirt/Gloves/Boots) ────
  protective: {
    '1': { name: 'Obsidian Responder', slots: { head: 'intelligence', body: 'block', arms: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'obsidian_responder_bonus',
      resourceBonus: { resources: ['steel', 'aluminum'], split: true } },
    '2': { name: 'Acidic Quarantine', slots: { head: 'intelligence', body: 'block', arms: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'acidic_quarantine_bonus',
      resourceBonus: { resources: ['uranium'], split: false } },
    '3': { name: 'Caution Suit', slots: { head: 'intelligence', body: 'block', arms: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'caution_suit_bonus',
      resourceBonus: { resources: ['bronze', 'copper'], split: true } },
    '4': { name: 'Bloodline Containment', slots: { head: 'intelligence', body: 'block', arms: 'production', feet: 'luck' },
      bonus2: 0.05, bonus3: 0.10, bonus4: 0.15, perk4: 'bloodline_containment_bonus',
      resourceBonus: { resources: ['gasoline', 'lead'], split: true } },
  },

  // ── Gun set tie-ins (material → tied Clothing/Armor/Protective sets) ──────
  // Each gun counts toward ALL tied sets for set-bonus piece counts.
  gunSets: {
    rustyiron:   { tiedSets: { clothing: ['6', '8'] } },
    volcanic:    { tiedSets: { protective: ['4'], clothing: ['7'] } },
    scifi:       { tiedSets: { clothing: ['2'] } },
    crystal:     { tiedSets: { clothing: ['1'] } },
    nature:      { tiedSets: { protective: ['2'], clothing: ['5'] } },
    advanced:    { tiedSets: { clothing: ['4', '10'] } },
    elven:       { tiedSets: { protective: ['3'], clothing: ['3'] } },
    steel:       { tiedSets: { protective: ['1'], clothing: ['9'] } },
  },

  // ── Melee set tie-ins (material → tied Clothing/Armor/Protective sets) ────
  meleeSets: {
    nature:   { tiedSets: { protective: ['2'], clothing: ['5', '6'] } },
    scifi:    { tiedSets: { clothing: ['10', '4'] } },
    volcanic: { tiedSets: { protective: ['4'], clothing: ['3'] } },
    crystal:  { tiedSets: { clothing: ['1', '2'] } },
    rustyiron:{ tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    advanced: { tiedSets: { protective: ['1'], clothing: ['7'] } },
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

// Browser/Node safe export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SET_DEFS,
    EQUIPMENT_MAX_ACTIVE_SET_BONUSES,
    EQUIPMENT_SET_BONUS_PCT,
  };
} else {
  window.SET_DEFS = SET_DEFS;
  window.EQUIPMENT_MAX_ACTIVE_SET_BONUSES = EQUIPMENT_MAX_ACTIVE_SET_BONUSES;
  window.EQUIPMENT_SET_BONUS_PCT = EQUIPMENT_SET_BONUS_PCT;
}


