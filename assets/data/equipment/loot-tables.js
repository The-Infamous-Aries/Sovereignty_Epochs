/**
 * Chest Loot Tables — loot-tables.js
 * Sovereignty Epochs — per-chest item pools per rarity tier with weighted spawn chances.
 *
 * Weighting scheme (base weights, same across all tiers):
 * - Set pieces (armor, clothing, protective, outfit): 100 per slot (head/body/arms/legs/feet equal)
 * - Weight Armor pieces: 50 per slot (half of regular sets, but light/med/heavy equal within _01/_03)
 * - Melee weapons: 80 each
 * - Guns: 40 each (half of melee)
 * - Tools: 20 each
 * - Accessories: 15 each
 *
 * All items available at all tiers. Chest type only affects tier roll weights.
 */

// ─── Helper: Create weighted entries ───────────────────────────────────────
function w(key, weight) {
  return { key: key, weight: weight };
}

// ─── Armor (11 materials × 3 slots = 33 items) ─────────────────────────────
var ARMOR_ENTRIES = [
  // wood
  w('armor_wood_head', 100), w('armor_wood_body', 100), w('armor_wood_feet', 100),
  // rustyiron
  w('armor_rustyiron_head', 100), w('armor_rustyiron_body', 100), w('armor_rustyiron_feet', 100),
  // iron
  w('armor_iron_head', 100), w('armor_iron_body', 100), w('armor_iron_feet', 100),
  // stone
  w('armor_stone_head', 100), w('armor_stone_body', 100), w('armor_stone_feet', 100),
  // steel
  w('armor_steel_head', 100), w('armor_steel_body', 100), w('armor_steel_feet', 100),
  // nature
  w('armor_nature_head', 100), w('armor_nature_body', 100), w('armor_nature_feet', 100),
  // elven
  w('armor_elven_head', 100), w('armor_elven_body', 100), w('armor_elven_feet', 100),
  // crystal
  w('armor_crystal_head', 100), w('armor_crystal_body', 100), w('armor_crystal_feet', 100),
  // volcanic
  w('armor_volcanic_head', 100), w('armor_volcanic_body', 100), w('armor_volcanic_feet', 100),
  // scifi
  w('armor_scifi_head', 100), w('armor_scifi_body', 100), w('armor_scifi_feet', 100),
  // advanced
  w('armor_advanced_head', 100), w('armor_advanced_body', 100), w('armor_advanced_feet', 100),
];

// ─── Clothing (10 sets × 4 slots = 40 items) ───────────────────────────────
var CLOTHING_ENTRIES = [];
for (var i = 1; i <= 10; i++) {
  var prefix = 'clothing_' + i + '_';
  CLOTHING_ENTRIES.push(
    w(prefix + 'head', 100),
    w(prefix + 'body', 100),
    w(prefix + 'legs', 100),
    w(prefix + 'feet', 100)
  );
}

// ─── Protective (4 sets × 4 slots = 16 items) ──────────────────────────────
var PROTECTIVE_ENTRIES = [];
for (var i = 1; i <= 4; i++) {
  var prefix = 'protective_' + i + '_';
  PROTECTIVE_ENTRIES.push(
    w(prefix + 'head', 100),
    w(prefix + 'body', 100),
    w(prefix + 'arms', 100),
    w(prefix + 'feet', 100)
  );
}

// ─── Weight Armor (6 sets × 5 slots = 30 items) ────────────────────────────
// Weight: 50 per slot (half of regular sets). Light/Med/Heavy equal within _01 and _03.
var WEIGHT_ARMOR_ENTRIES = [
  // heavy_1
  w('weightArmor_heavy_1_head', 50), w('weightArmor_heavy_1_body', 50), w('weightArmor_heavy_1_hands', 50), w('weightArmor_heavy_1_legs', 50), w('weightArmor_heavy_1_feet', 50),
  // heavy_3
  w('weightArmor_heavy_3_head', 50), w('weightArmor_heavy_3_body', 50), w('weightArmor_heavy_3_hands', 50), w('weightArmor_heavy_3_legs', 50), w('weightArmor_heavy_3_feet', 50),
  // medium_1
  w('weightArmor_medium_1_head', 50), w('weightArmor_medium_1_body', 50), w('weightArmor_medium_1_hands', 50), w('weightArmor_medium_1_legs', 50), w('weightArmor_medium_1_feet', 50),
  // medium_3
  w('weightArmor_medium_3_head', 50), w('weightArmor_medium_3_body', 50), w('weightArmor_medium_3_hands', 50), w('weightArmor_medium_3_legs', 50), w('weightArmor_medium_3_feet', 50),
  // light_1
  w('weightArmor_light_1_head', 50), w('weightArmor_light_1_body', 50), w('weightArmor_light_1_hands', 50), w('weightArmor_light_1_legs', 50), w('weightArmor_light_1_feet', 50),
  // light_3
  w('weightArmor_light_3_head', 50), w('weightArmor_light_3_body', 50), w('weightArmor_light_3_hands', 50), w('weightArmor_light_3_legs', 50), w('weightArmor_light_3_feet', 50),
];

// ─── Outfit (8 sets × 6 variants = 48 items) ───────────────────────────────
// Each set has: head_helmet, head_mask, body_vest/armor, body_jacket, arms_glove, feet_boot
// Weight: 100 per slot-equivalent (head has 2 options, body has 2-3 options)
var OUTFIT_ENTRIES = [];
for (var i = 3; i <= 10; i++) {
  var s = i < 10 ? '0' + i : '10';
  var prefix = 'outfit_' + s + '_';
  // Head: helmet and mask (each 100, so head slot total = 200)
  OUTFIT_ENTRIES.push(w(prefix + 'head_helmet', 100), w(prefix + 'head_mask', 100));
  // Body: vest/jacket for 03-06, armor/jacket for 07-10 (each 100)
  if (i <= 6) {
    OUTFIT_ENTRIES.push(w(prefix + 'body_vest', 100), w(prefix + 'body_jacket', 100));
  } else {
    OUTFIT_ENTRIES.push(w(prefix + 'body_armor', 100), w(prefix + 'body_jacket', 100));
  }
  // Arms: glove (100)
  OUTFIT_ENTRIES.push(w(prefix + 'arms_glove', 100));
  // Feet: boot (100)
  OUTFIT_ENTRIES.push(w(prefix + 'feet_boot', 100));
}

// ─── Samurai (14 sets × ~10 pieces = 140 items) ────────────────────────────
// Weight: 100 per piece (same as protective/clothing sets)
// Entry key: samurai_<setKey>_<slot>_<pieceIndex>
var SAMURAI_ENTRIES = [];
for (var i = 1; i <= 14; i++) {
  var prefix = 'samurai_' + i + '_';
  // Head: 2 pieces
  SAMURAI_ENTRIES.push(w(prefix + 'head_0', 100), w(prefix + 'head_1', 100));
  // Body: 1 piece
  SAMURAI_ENTRIES.push(w(prefix + 'body_0', 100));
  // Legs: 1 piece
  SAMURAI_ENTRIES.push(w(prefix + 'legs_0', 100));
  // Hands: 1 piece
  SAMURAI_ENTRIES.push(w(prefix + 'hands_0', 100));
  // Feet: 1 piece
  SAMURAI_ENTRIES.push(w(prefix + 'feet_0', 100));
  // Accessory: 1 piece (Set 11 has only Belt), 2 pieces (all others: Belt + Gunsen/Talisman)
  if (i === 11) {
    SAMURAI_ENTRIES.push(w(prefix + 'accessory_0', 100));
  } else {
    SAMURAI_ENTRIES.push(w(prefix + 'accessory_0', 100), w(prefix + 'accessory_1', 100));
  }
  // Weapon: 2 pieces (all sets), 3 pieces (Set 11: Katana + Wakizashi + Mata-Jitte)
  if (i === 11) {
    SAMURAI_ENTRIES.push(w(prefix + 'weapon_0', 100), w(prefix + 'weapon_1', 100), w(prefix + 'weapon_2', 100));
  } else {
    SAMURAI_ENTRIES.push(w(prefix + 'weapon_0', 100), w(prefix + 'weapon_1', 100));
  }
}

// ─── Guns (8 tiers × 5 types = 40 items) ───────────────────────────────────
// Weight: 40 each (half of melee)
var GUN_ENTRIES = [
  // Tier 1
  w('gun_tier1_assaultRifle', 40), w('gun_tier1_pdw', 40), w('gun_tier1_scattergun', 40), w('gun_tier1_shotgun', 40), w('gun_tier1_tacticalRifle', 40),
  // Tier 2
  w('gun_tier2_battleRifle', 40), w('gun_tier2_bullpupShotgun', 40), w('gun_tier2_flakCannon', 40), w('gun_tier2_railgun', 40), w('gun_tier2_smg', 40),
  // Tier 3
  w('gun_tier3_autoPistol', 40), w('gun_tier3_heavyLauncher', 40), w('gun_tier3_precisionRifle', 40), w('gun_tier3_revolver', 40), w('gun_tier3_tacticalCarbine', 40),
  // Tier 4
  w('gun_tier4_compactPDW', 40), w('gun_tier4_heavyCarbine', 40), w('gun_tier4_heavyPistol', 40), w('gun_tier4_heavyScattergun', 40), w('gun_tier4_lightPistol', 40),
  // Tier 5
  w('gun_tier5_assualtRifle', 40), w('gun_tier5_dmr', 40), w('gun_tier5_handCannon', 40), w('gun_tier5_railgun', 40), w('gun_tier5_submachineGun', 40),
  // Tier 6
  w('gun_tier6_assultRifle', 40), w('gun_tier6_battleRifle', 40), w('gun_tier6_handCannon', 40), w('gun_tier6_sniper', 40), w('gun_tier6_submachineGun', 40),
  // Tier 7
  w('gun_tier7_battleRifle', 40), w('gun_tier7_dmr', 40), w('gun_tier7_railgun', 40), w('gun_tier7_sniper', 40), w('gun_tier7_tacticalCarbine', 40),
  // Tier 8
  w('gun_tier8_bullpupAssultRifle', 40), w('gun_tier8_heavyAssualtRifle', 40), w('gun_tier8_heavyShotgun', 40), w('gun_tier8_railPistol', 40), w('gun_tier8_sniper', 40),
];

// ─── Melee (6+6+7+6+9+6+15+15 = 70 items) ──────────────────────────────────
// Weight: 80 each
var MELEE_ENTRIES = [
  // Nature (6)
  w('melee_nature_kriss', 80), w('melee_nature_shiv', 80), w('melee_nature_polesword', 80), w('melee_nature_switchblade', 80), w('melee_nature_sword', 80), w('melee_nature_dagger', 80),
  // SciFi (6)
  w('melee_scifi_hammer', 80), w('melee_scifi_katana', 80), w('melee_scifi_knife', 80), w('melee_scifi_nunchucks', 80), w('melee_scifi_pickaxe', 80), w('melee_scifi_sword', 80),
  // Volcanic (7)
  w('melee_volcanic_axe', 80), w('melee_volcanic_dagger', 80), w('melee_volcanic_hammer', 80), w('melee_volcanic_katana', 80), w('melee_volcanic_shiv', 80), w('melee_volcanic_switchblade', 80), w('melee_volcanic_sawsword', 80),
  // Crystal (6)
  w('melee_crystal_bat', 80), w('melee_crystal_baton', 80), w('melee_crystal_cutlas', 80), w('melee_crystal_dagger', 80), w('melee_crystal_polesword', 80), w('melee_crystal_sabre', 80),
  // RustyIron (9)
  w('melee_rusty_axe', 80), w('melee_rusty_cleaver', 80), w('melee_rusty_dagger', 80), w('melee_rusty_katana', 80), w('melee_rusty_nunchucks', 80), w('melee_rusty_pole', 80), w('melee_rusty_shiv', 80), w('melee_rusty_spike', 80), w('melee_rusty_sword', 80),
  // Advanced (6)
  w('melee_advanced_cleaver', 80), w('melee_advanced_dagger', 80), w('melee_advanced_katana', 80), w('melee_advanced_longsword', 80), w('melee_advanced_shiv', 80), w('melee_advanced_sword', 80),
  // Weight 01 (15 = 5 weapons × 3 variants)
  w('melee_weight01_sword_coalition', 80), w('melee_weight01_sword_penny', 80), w('melee_weight01_sword_playmaker', 80),
  w('melee_weight01_axe_coalition', 80), w('melee_weight01_axe_penny', 80), w('melee_weight01_axe_playmaker', 80),
  w('melee_weight01_knife_coalition', 80), w('melee_weight01_knife_penny', 80), w('melee_weight01_knife_playmaker', 80),
  w('melee_weight01_dagger_coalition', 80), w('melee_weight01_dagger_penny', 80), w('melee_weight01_dagger_playmaker', 80),
  w('melee_weight01_bat_coalition', 80), w('melee_weight01_bat_penny', 80), w('melee_weight01_bat_playmaker', 80),
  // Weight 03 (15 = 5 weapons × 3 variants)
  w('melee_weight03_axe_aegis', 80), w('melee_weight03_axe_caravan', 80), w('melee_weight03_axe_highroller', 80),
  w('melee_weight03_mace_aegis', 80), w('melee_weight03_mace_caravan', 80), w('melee_weight03_mace_highroller', 80),
  w('melee_weight03_flail_aegis', 80), w('melee_weight03_flail_caravan', 80), w('melee_weight03_flail_highroller', 80),
  w('melee_weight03_warhammer_aegis', 80), w('melee_weight03_warhammer_caravan', 80), w('melee_weight03_warhammer_highroller', 80),
  w('melee_weight03_scimitar_aegis', 80), w('melee_weight03_scimitar_caravan', 80), w('melee_weight03_scimitar_highroller', 80),
];

// ─── Tools (9 items) ───────────────────────────────────────────────────────
// Weight: pickaxe/shovel/flashlight = 80 (same as melee)
// drill/grinder + bits = 20, megadrill + bits = 10 (rarer)
var TOOL_ENTRIES = [
  w('tool_pickaxe', 80), w('tool_shovel', 80), w('tool_flashlight', 80),
  w('tool_drill', 20), w('tool_drill-bit', 20),
  w('tool_grinder', 20), w('tool_grinder-wheel', 20),
  w('tool_megadrill', 10), w('tool_megadrill-bit', 10),
];

// ─── Accessories (26 items) ────────────────────────────────────────────────
// Weight: 15 each (lowest)
var ACCESSORY_ENTRIES = [
  // Weight Armor Set 01
  w('accessory_heavy_belt_01', 15), w('accessory_medium_belt_01', 15), w('accessory_light_belt_01', 15),
  w('accessory_shield_01', 15), w('accessory_shield_02', 15),
  // Weight Armor Set 03
  w('accessory_heavy_belt_03', 15), w('accessory_medium_belt_03', 15), w('accessory_light_belt_03', 15),
  w('accessory_heavy_shield_03', 15), w('accessory_medium_shield_03', 15), w('accessory_light_shield_03', 15),
  w('accessory_cloak_03', 15),
  // Outfit Sets 03-10
  w('accessory_backpack_03', 15), w('accessory_shield_03', 15),
  w('accessory_backpack_04', 15), w('accessory_shield_04', 15),
  w('accessory_backpack_05', 15), w('accessory_shield_05', 15),
  w('accessory_backpack_06', 15), w('accessory_shield_06', 15),
  w('accessory_backpack_07', 15), w('accessory_shield_07', 15),
  w('accessory_backpack_08', 15), w('accessory_shield_08', 15),
  w('accessory_backpack_09', 15), w('accessory_shield_09', 15),
  w('accessory_backpack_10', 15), w('accessory_shield_10', 15),
];

// ─── Rings (40 items) ───────────────────────────────────────────────────────
// Weight: 8 each (rarer than accessories at 15)
var RING_ENTRIES = [
  w('ring_amber_fang', 8), w('ring_ancient_script', 8), w('ring_bleed_heart', 8), w('ring_blood_cross', 8), w('ring_crusader_band', 8),
  w('ring_crimson_crown', 8), w('ring_crimson_lacquer', 8), w('ring_deathwood_band', 8), w('ring_demon_skull', 8), w('ring_ember_inlay', 8),
  w('ring_ember_rune', 8), w('ring_frost_compass', 8), w('ring_frost_star', 8), w('ring_iron_band', 8), w('ring_iron_sigil', 8),
  w('ring_lava_eye', 8), w('ring_lazuli_sun', 8), w('ring_magma_band', 8), w('ring_molten_core', 8), w('ring_rune_arrow', 8),
  w('ring_rune_blade', 8), w('ring_rune_copper', 8), w('ring_ruby_inferno', 8), w('ring_rust_band', 8), w('ring_sapphire_fang', 8),
  w('ring_scorch_plate', 8), w('ring_silver_talon', 8), w('ring_spike_band', 8), w('ring_skull_claw', 8), w('ring_star_sigil', 8),
  w('ring_thorn_shield', 8), w('ring_thorne_amethyst', 8), w('ring_toxic_plate', 8), w('ring_venom_drop', 8), w('ring_venom_orb', 8),
  w('ring_verdant_band', 8), w('ring_void_socket', 8), w('ring_volcanic_gem', 8), w('ring_war_mark', 8), w('ring_wood_emerald', 8),
];

// ─── Master Pool (ALL items with weights) ───────────────────────────────────
var MASTER_POOL = []
  .concat(ARMOR_ENTRIES)
  .concat(CLOTHING_ENTRIES)
  .concat(PROTECTIVE_ENTRIES)
  .concat(WEIGHT_ARMOR_ENTRIES)
  .concat(OUTFIT_ENTRIES)
  .concat(SAMURAI_ENTRIES)
  .concat(GUN_ENTRIES)
  .concat(MELEE_ENTRIES)
  .concat(TOOL_ENTRIES)
  .concat(ACCESSORY_ENTRIES)
  .concat(RING_ENTRIES);

// ─── Weighted Random Selection Helper ──────────────────────────────────────
function pickWeighted(pool) {
  var total = 0;
  for (var i = 0; i < pool.length; i++) total += pool[i].weight;
  var roll = Math.random() * total;
  for (var i = 0; i < pool.length; i++) {
    roll -= pool[i].weight;
    if (roll <= 0) return pool[i].key;
  }
  return pool[pool.length - 1].key;
}

// ─── Loot Tables (all chests use same master pool at all tiers) ────────────
var EQUIPMENT_LOOT_TABLES = {
  chest1: {
    derelict: MASTER_POOL,
    weathered: MASTER_POOL,
    seasoned: MASTER_POOL,
    reinforced: MASTER_POOL,
    polished: MASTER_POOL,
    sovereign: MASTER_POOL,
    epochal: MASTER_POOL,
  },
  chest2: {
    derelict: MASTER_POOL,
    weathered: MASTER_POOL,
    seasoned: MASTER_POOL,
    reinforced: MASTER_POOL,
    polished: MASTER_POOL,
    sovereign: MASTER_POOL,
    epochal: MASTER_POOL,
  },
  chest3: {
    weathered: MASTER_POOL,
    seasoned: MASTER_POOL,
    reinforced: MASTER_POOL,
    polished: MASTER_POOL,
    sovereign: MASTER_POOL,
    epochal: MASTER_POOL,
  },
  chest4: {
    seasoned: MASTER_POOL,
    reinforced: MASTER_POOL,
    polished: MASTER_POOL,
    sovereign: MASTER_POOL,
    epochal: MASTER_POOL,
  },
};

// Expose pickWeighted for equipment-loot-system.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EQUIPMENT_LOOT_TABLES, pickWeighted };
} else {
  window.EQUIPMENT_LOOT_TABLES = EQUIPMENT_LOOT_TABLES;
  window.pickWeighted = pickWeighted;
}