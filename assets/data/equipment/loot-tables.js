/**
 * Chest Loot Tables — loot-tables.js
 * Sovereignty Epochs — per-chest item pools per rarity tier.
 *
 * Each chest has a pool of item template keys per tier.
 * When a chest opens, a tier is rolled from the chest's rarity weights,
 * then a random item is picked from that tier's pool.
 *
 * Guns and Melee weapons are added to the loot pool of EVERY set they're
 * tied to (see items.js `tiedSets`), so a ClothingSet6 chest can drop
 * Verdant Bard guns AND a ClothingSet8 chest can also drop them.
 */
var EQUIPMENT_LOOT_TABLES = {
  chest1: {
    // Common chest — favors Derelict/Weathered, can roll up to Polished
    derelict: [
      'armor_wood_head','armor_wood_body','armor_wood_feet',
      'clothing_1_head','clothing_1_body','clothing_1_legs','clothing_1_feet',
      'protective_1_head','protective_1_body','protective_1_arms','protective_1_feet',
      // Crystal guns → tied to ClothingSet1 (Amethyst Feline)
      'gun_crystal_launcher','gun_crystal_mg','gun_crystal_crossbow',
      // Steel guns → tied to Protective1 (Obsidian Responder)
      'gun_steel_sniper','gun_steel_revolver','gun_steel_carbine','gun_steel_launcher','gun_steel_crossbow',
      // Crystal melee → tied to ClothingSet1 (Amethyst Feline) & ClothingSet2 (Monochrome Chill)
      'melee_crystal_axe','melee_crystal_sabre','melee_crystal_cutlas','melee_crystal_baton',
      'tool_pickaxe','tool_shovel','tool_flashlight',
    ],
    weathered: [
      'armor_rustyiron_head','armor_rustyiron_body','armor_rustyiron_feet',
      'clothing_2_head','clothing_2_body','clothing_2_legs','clothing_2_feet',
      'protective_2_head','protective_2_body','protective_2_arms','protective_2_feet',
      // SciFi guns → tied to ClothingSet2 (Monochrome Chill)
      'gun_scifi_crossbow','gun_scifi_rifle','gun_scifi_pistol',
      // Nature guns → tied to Protective2 (Acidic Quarantine) & ClothingSet5 (Dragonfruit Mariachi)
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      // SciFi melee → tied to ClothingSet10 (Tidal Shutter) & ClothingSet4 (Cobalt Ninja)
      'melee_scifi_switchblade','melee_scifi_hammer','melee_scifi_nunchucks','melee_scifi_knife',
      // Nature melee → tied to Protective2, ClothingSet5, ClothingSet6
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_pickaxe','tool_shovel','tool_flashlight',
    ],
    seasoned: [
      'armor_iron_head','armor_iron_body','armor_iron_feet',
      'clothing_3_head','clothing_3_body','clothing_3_legs','clothing_3_feet',
      'protective_3_head','protective_3_body','protective_3_arms','protective_3_feet',
      // Elven guns → tied to Protective3 (Caution Suit) & ClothingSet3 (Autumn Runner)
      'gun_elven_carbine','gun_elven_launcher','gun_elven_mg',
      // RustyIron melee → tied to Elven Armor, Protective3, ClothingSet8
      'melee_rusty_cleaver','melee_rusty_spike','melee_rusty_pole','melee_rusty_longsword',
      'tool_pickaxe','tool_shovel','tool_flashlight',
    ],
    reinforced: [
      'armor_stone_head','armor_stone_body','armor_stone_feet',
      'clothing_4_head','clothing_4_body','clothing_4_legs','clothing_4_feet',
      'protective_4_head','protective_4_body','protective_4_arms','protective_4_feet',
      // Advanced guns → tied to ClothingSet4 (Cobalt Ninja) & ClothingSet10 (Tidal Shutter)
      'gun_advanced_rifle','gun_advanced_pistol','gun_advanced_shotgun','gun_advanced_crossbow',
      // Volcanic guns → tied to Protective4 (Bloodline Containment) & ClothingSet7 (Crimson Fez)
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      // Volcanic melee → tied to Protective4 & ClothingSet3
      'melee_volcanic_pickaxe','melee_volcanic_katana','melee_volcanic_shiv','melee_volcanic_sawsword',
      'tool_drill','tool_grinder',
    ],
    polished: [
      'armor_steel_head','armor_steel_body','armor_steel_feet',
      'clothing_5_head','clothing_5_body','clothing_5_legs','clothing_5_feet',
      // Nature guns → tied to Protective2 & ClothingSet5
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      // Nature melee → tied to Protective2, ClothingSet5, ClothingSet6
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_drill','tool_grinder',
    ],
    sovereign: [
      'armor_nature_head','armor_nature_body','armor_nature_feet',
      'clothing_6_head','clothing_6_body','clothing_6_legs','clothing_6_feet',
      // RustyIron guns → tied to ClothingSet6 & ClothingSet8
      'gun_rustyiron_pistol','gun_rustyiron_shotgun','gun_rustyiron_smg','gun_rustyiron_sniper','gun_rustyiron_revolver',
      // Nature melee → tied to Protective2, ClothingSet5, ClothingSet6
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_megadrill',
    ],
    epochal: [
      'armor_elven_head','armor_elven_body','armor_elven_feet',
      'clothing_7_head','clothing_7_body','clothing_7_legs','clothing_7_feet',
      // Volcanic guns → tied to Protective4 & ClothingSet7
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      // Advanced melee → tied to Protective1 & ClothingSet7
      'melee_advanced_bat',
      'tool_megadrill',
    ],
  },
  chest2: {
    // Uncommon chest — favors Weathered/Seasoned, can roll up to Sovereign
    derelict: [
      'armor_wood_head','armor_wood_body',
      'clothing_1_head','clothing_1_body',
      'protective_1_head','protective_1_body',
      'gun_crystal_launcher','gun_crystal_mg','gun_crystal_crossbow',
      'melee_crystal_axe','melee_crystal_sabre','melee_crystal_cutlas','melee_crystal_baton',
      'gun_steel_sniper','gun_steel_revolver','gun_steel_carbine','gun_steel_launcher','gun_steel_crossbow',
      'melee_advanced_bat',
      'tool_pickaxe','tool_shovel',
    ],
    weathered: [
      'armor_rustyiron_head','armor_rustyiron_body','armor_rustyiron_feet',
      'clothing_2_head','clothing_2_body','clothing_2_legs','clothing_2_feet',
      'protective_2_head','protective_2_body','protective_2_arms','protective_2_feet',
      'gun_scifi_crossbow','gun_scifi_rifle','gun_scifi_pistol',
      'melee_scifi_switchblade','melee_scifi_hammer','melee_scifi_nunchucks','melee_scifi_knife',
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_pickaxe','tool_shovel','tool_flashlight',
    ],
    seasoned: [
      'armor_iron_head','armor_iron_body','armor_iron_feet',
      'clothing_3_head','clothing_3_body','clothing_3_legs','clothing_3_feet',
      'protective_3_head','protective_3_body','protective_3_arms','protective_3_feet',
      'gun_elven_carbine','gun_elven_launcher','gun_elven_mg',
      'melee_rusty_cleaver','melee_rusty_spike','melee_rusty_pole','melee_rusty_longsword',
      'tool_drill','tool_pickaxe','tool_shovel',
    ],
    reinforced: [
      'armor_stone_head','armor_stone_body','armor_stone_feet',
      'clothing_4_head','clothing_4_body','clothing_4_legs','clothing_4_feet',
      'protective_4_head','protective_4_body','protective_4_arms','protective_4_feet',
      'gun_advanced_rifle','gun_advanced_pistol','gun_advanced_shotgun','gun_advanced_crossbow',
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      'melee_volcanic_pickaxe','melee_volcanic_katana','melee_volcanic_shiv','melee_volcanic_sawsword',
      'tool_drill','tool_grinder',
    ],
    polished: [
      'armor_steel_head','armor_steel_body','armor_steel_feet',
      'clothing_5_head','clothing_5_body','clothing_5_legs','clothing_5_feet',
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_drill','tool_grinder',
    ],
    sovereign: [
      'armor_nature_head','armor_nature_body','armor_nature_feet',
      'clothing_6_head','clothing_6_body','clothing_6_legs','clothing_6_feet',
      'gun_rustyiron_pistol','gun_rustyiron_shotgun','gun_rustyiron_smg','gun_rustyiron_sniper','gun_rustyiron_revolver',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_megadrill','tool_drill',
    ],
    epochal: [
      'armor_elven_head','armor_elven_body','armor_elven_feet',
      'clothing_7_head','clothing_7_body','clothing_7_legs','clothing_7_feet',
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      'melee_advanced_bat',
      'tool_megadrill','tool_grinder',
    ],
  },
  chest3: {
    // Rare chest — favors Seasoned/Reinforced, can roll up to Epochal
    weathered: [
      'armor_rustyiron_head','armor_rustyiron_body','armor_rustyiron_feet',
      'clothing_2_head','clothing_2_body',
      'protective_2_head','protective_2_body',
      'gun_scifi_crossbow','gun_scifi_rifle','gun_scifi_pistol',
      'melee_scifi_switchblade','melee_scifi_hammer','melee_scifi_nunchucks','melee_scifi_knife',
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_drill',
    ],
    seasoned: [
      'armor_iron_head','armor_iron_body','armor_iron_feet',
      'clothing_3_head','clothing_3_body','clothing_3_legs','clothing_3_feet',
      'protective_3_head','protective_3_body','protective_3_arms','protective_3_feet',
      'gun_elven_carbine','gun_elven_launcher','gun_elven_mg',
      'melee_rusty_cleaver','melee_rusty_spike','melee_rusty_pole','melee_rusty_longsword',
      'tool_drill','tool_grinder',
    ],
    reinforced: [
      'armor_stone_head','armor_stone_body','armor_stone_feet',
      'clothing_4_head','clothing_4_body','clothing_4_legs','clothing_4_feet',
      'protective_4_head','protective_4_body','protective_4_arms','protective_4_feet',
      'gun_advanced_rifle','gun_advanced_pistol','gun_advanced_shotgun','gun_advanced_crossbow',
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      'melee_volcanic_pickaxe','melee_volcanic_katana','melee_volcanic_shiv','melee_volcanic_sawsword',
      'tool_drill','tool_grinder',
    ],
    polished: [
      'armor_steel_head','armor_steel_body','armor_steel_feet',
      'clothing_5_head','clothing_5_body','clothing_5_legs','clothing_5_feet',
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_drill','tool_grinder','tool_megadrill',
    ],
    sovereign: [
      'armor_nature_head','armor_nature_body','armor_nature_feet',
      'clothing_6_head','clothing_6_body','clothing_6_legs','clothing_6_feet',
      'gun_rustyiron_pistol','gun_rustyiron_shotgun','gun_rustyiron_smg','gun_rustyiron_sniper','gun_rustyiron_revolver',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_megadrill',
    ],
    epochal: [
      'armor_elven_head','armor_elven_body','armor_elven_feet',
      'clothing_7_head','clothing_7_body','clothing_7_legs','clothing_7_feet',
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      'melee_advanced_bat',
      'tool_megadrill',
    ],
  },
  chest4: {
    // Sovereign chest — favors Reinforced/Polished/Sovereign, can roll Epochal
    seasoned: [
      'armor_iron_head','armor_iron_body',
      'clothing_3_head','clothing_3_body',
      'gun_elven_carbine','gun_elven_launcher','gun_elven_mg',
      'tool_drill',
    ],
    reinforced: [
      'armor_stone_head','armor_stone_body','armor_stone_feet',
      'clothing_4_head','clothing_4_body','clothing_4_legs','clothing_4_feet',
      'gun_advanced_rifle','gun_advanced_pistol','gun_advanced_shotgun','gun_advanced_crossbow',
      'tool_drill','tool_grinder',
    ],
    polished: [
      'armor_steel_head','armor_steel_body','armor_steel_feet',
      'clothing_5_head','clothing_5_body','clothing_5_legs','clothing_5_feet',
      'gun_nature_revolver','gun_nature_carbine','gun_nature_launcher','gun_nature_mg',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_drill','tool_grinder','tool_megadrill',
    ],
    sovereign: [
      'armor_nature_head','armor_nature_body','armor_nature_feet',
      'clothing_6_head','clothing_6_body','clothing_6_legs','clothing_6_feet',
      'gun_rustyiron_pistol','gun_rustyiron_shotgun','gun_rustyiron_smg','gun_rustyiron_sniper','gun_rustyiron_revolver',
      'melee_nature_kriss','melee_nature_dagger','melee_nature_polesword','melee_nature_sword',
      'tool_megadrill',
    ],
    epochal: [
      'armor_elven_head','armor_elven_body','armor_elven_feet',
      'clothing_7_head','clothing_7_body','clothing_7_legs','clothing_7_feet',
      'gun_volcanic_mg','gun_volcanic_crossbow','gun_volcanic_rifle',
      'melee_advanced_bat',
      'tool_megadrill',
    ],
  },
};

// Browser/Node safe export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EQUIPMENT_LOOT_TABLES };
} else {
  window.EQUIPMENT_LOOT_TABLES = EQUIPMENT_LOOT_TABLES;
}


