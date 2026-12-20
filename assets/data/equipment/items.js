/**
 * Equipment Base Item Templates — items.js
 * Sovereignty Epochs — armor, clothing, protective, guns, melee, tools.
 *
 * Guns and Melee use {SetName} {WeaponType} naming and belong to ALL
 * sets listed in their `tiedSets`. They spawn in the loot pool of every
 * tied set and count toward each tied set's piece count for set bonuses.
 */
var EQUIPMENT_ITEMS = {
  // ── Armor items (11 materials × 3 slots) ─────────────────────────────────
  armor: {
    wood: {
      head:   { name: 'Wooden Helmet',   asset: 'Helmet_Wood.png',   slot: 'head',   category: 'armor',   set: 'wood' },
      body:   { name: 'Wooden Armor',    asset: 'Armor_Wood.png',    slot: 'body',   category: 'armor',   set: 'wood' },
      feet:   { name: 'Wooden Boots',    asset: 'Boots_Wood.png',    slot: 'feet',   category: 'armor',   set: 'wood' },
    },
    rustyiron: {
      head:   { name: 'Rusty Helmet',    asset: 'Helmet_RustyIron.png', slot: 'head', category: 'armor', set: 'rustyiron' },
      body:   { name: 'Rusty Armor',     asset: 'Armor_RustyIron.png',  slot: 'body', category: 'armor', set: 'rustyiron' },
      feet:   { name: 'Rusty Boots',     asset: 'Boots_RustyIron.png',  slot: 'feet', category: 'armor', set: 'rustyiron' },
    },
    iron: {
      head:   { name: 'Iron Helmet',     asset: 'Helmet_Iron.png',   slot: 'head',   category: 'armor',   set: 'iron' },
      body:   { name: 'Iron Armor',      asset: 'Armor_Iron.png',    slot: 'body',   category: 'armor',   set: 'iron' },
      feet:   { name: 'Iron Boots',      asset: 'Boots_Iron.png',    slot: 'feet',   category: 'armor',   set: 'iron' },
    },
    stone: {
      head:   { name: 'Stone Helmet',    asset: 'Helmet_Stone.png',  slot: 'head',   category: 'armor',   set: 'stone' },
      body:   { name: 'Stone Armor',     asset: 'Armor_Stone.png',   slot: 'body',   category: 'armor',   set: 'stone' },
      feet:   { name: 'Stone Boots',     asset: 'Boots_Stone.png',   slot: 'feet',   category: 'armor',   set: 'stone' },
    },
    steel: {
      head:   { name: 'Steel Helmet',    asset: 'Helmet_Steel.png',  slot: 'head',   category: 'armor',   set: 'steel' },
      body:   { name: 'Steel Armor',     asset: 'Armor_Steel.png',   slot: 'body',   category: 'armor',   set: 'steel' },
      feet:   { name: 'Steel Boots',     asset: 'Boots_Steel.png',   slot: 'feet',   category: 'armor',   set: 'steel' },
    },
    nature: {
      head:   { name: 'Nature Helmet',   asset: 'Helmet_Nature.png', slot: 'head',   category: 'armor',   set: 'nature' },
      body:   { name: 'Nature Armor',    asset: 'Armor_Nature.png',  slot: 'body',   category: 'armor',   set: 'nature' },
      feet:   { name: 'Nature Boots',    asset: 'Boots_Nature.png',  slot: 'feet',   category: 'armor',   set: 'nature' },
    },
    elven: {
      head:   { name: 'Elven Helmet',    asset: 'Helmet_Elven.png',  slot: 'head',   category: 'armor',   set: 'elven' },
      body:   { name: 'Elven Armor',     asset: 'Armor_Elven.png',   slot: 'body',   category: 'armor',   set: 'elven' },
      feet:   { name: 'Elven Boots',     asset: 'Boots_Elven.png',   slot: 'feet',   category: 'armor',   set: 'elven' },
    },
    crystal: {
      head:   { name: 'Crystal Helmet',  asset: 'Helmet_Crystal.png',slot: 'head',   category: 'armor',   set: 'crystal' },
      body:   { name: 'Crystal Armor',   asset: 'Armor_Crystal.png', slot: 'body',   category: 'armor',   set: 'crystal' },
      feet:   { name: 'Crystal Boots',   asset: 'Boots_Crystal.png', slot: 'feet',   category: 'armor',   set: 'crystal' },
    },
    volcanic: {
      head:   { name: 'Volcanic Helmet', asset: 'Helmet_Volcanic.png',slot: 'head',  category: 'armor',   set: 'volcanic' },
      body:   { name: 'Volcanic Armor',  asset: 'Armor_Volcanic.png',slot: 'body',   category: 'armor',   set: 'volcanic' },
      feet:   { name: 'Volcanic Boots',  asset: 'Boots_Volcanic.png',slot: 'feet',   category: 'armor',   set: 'volcanic' },
    },
    scifi: {
      head:   { name: 'SciFi Helmet',    asset: 'Helmet_SciFi.png',  slot: 'head',   category: 'armor',   set: 'scifi' },
      body:   { name: 'SciFi Armor',     asset: 'Armor_SciFi.png',   slot: 'body',   category: 'armor',   set: 'scifi' },
      feet:   { name: 'SciFi Boots',     asset: 'Boots_SciFi.png',   slot: 'feet',   category: 'armor',   set: 'scifi' },
    },
    advanced: {
      head:   { name: 'Advanced Helmet', asset: 'Helmet_Advanced.png',slot: 'head', category: 'armor',   set: 'advanced' },
      body:   { name: 'Advanced Armor',  asset: 'Armor_Advanced.png',slot: 'body',   category: 'armor',   set: 'advanced' },
      feet:   { name: 'Advanced Boots',  asset: 'Boots_Advanced.png',slot: 'feet',   category: 'armor',   set: 'advanced' },
    },
  },

  // ── Clothing items (10 named sets × 4 slots) ──────────────────────────────
  // Set names: 1=Amethyst Feline, 2=Monochrome Chill, 3=Autumn Runner,
  //            4=Cobalt Ninja, 5=Dragonfruit Mariachi, 6=Verdant Bard,
  //            7=Crimson Fez, 8=Solar Cultist, 9=Midnight Shinobi, 10=Tidal Shutter
  clothing: {
    '1': { head: { name: 'Amethyst Feline Headgear',  asset: 'set-1-head.png',  slot: 'head',  category: 'clothing', set: '1' },
           body: { name: 'Amethyst Feline Shirt',     asset: 'set-1-shirt.png', slot: 'body',  category: 'clothing', set: '1' },
           legs: { name: 'Amethyst Feline Pants',     asset: 'set-1-pants.png', slot: 'legs',  category: 'clothing', set: '1' },
           feet: { name: 'Amethyst Feline Shoes',     asset: 'set-1-shoes.png', slot: 'feet',  category: 'clothing', set: '1' } },
    '2': { head: { name: 'Monochrome Chill Headgear',  asset: 'set-2-head.png',  slot: 'head',  category: 'clothing', set: '2' },
           body: { name: 'Monochrome Chill Shirt',     asset: 'set-2-shirt.png', slot: 'body',  category: 'clothing', set: '2' },
           legs: { name: 'Monochrome Chill Pants',     asset: 'set-2-pants.png', slot: 'legs',  category: 'clothing', set: '2' },
           feet: { name: 'Monochrome Chill Shoes',     asset: 'set-2-shoes.png', slot: 'feet',  category: 'clothing', set: '2' } },
    '3': { head: { name: 'Autumn Runner Headgear',  asset: 'set-3-head.png',  slot: 'head',  category: 'clothing', set: '3' },
           body: { name: 'Autumn Runner Shirt',     asset: 'set-3-shirt.png', slot: 'body',  category: 'clothing', set: '3' },
           legs: { name: 'Autumn Runner Pants',     asset: 'set-3-pants.png', slot: 'legs',  category: 'clothing', set: '3' },
           feet: { name: 'Autumn Runner Shoes',     asset: 'set-3-shoes.png', slot: 'feet',  category: 'clothing', set: '3' } },
    '4': { head: { name: 'Cobalt Ninja Headgear',  asset: 'set-4-head.png',  slot: 'head',  category: 'clothing', set: '4' },
           body: { name: 'Cobalt Ninja Shirt',     asset: 'set-4-shirt.png', slot: 'body',  category: 'clothing', set: '4' },
           legs: { name: 'Cobalt Ninja Pants',     asset: 'set-4-pants.png', slot: 'legs',  category: 'clothing', set: '4' },
           feet: { name: 'Cobalt Ninja Shoes',     asset: 'set-4-shoes.png', slot: 'feet',  category: 'clothing', set: '4' } },
    '5': { head: { name: 'Dragonfruit Mariachi Headgear',  asset: 'set-5-head.png',  slot: 'head',  category: 'clothing', set: '5' },
           body: { name: 'Dragonfruit Mariachi Shirt',     asset: 'set-5-shirt.png', slot: 'body',  category: 'clothing', set: '5' },
           legs: { name: 'Dragonfruit Mariachi Pants',     asset: 'set-5-pants.png', slot: 'legs',  category: 'clothing', set: '5' },
           feet: { name: 'Dragonfruit Mariachi Shoes',     asset: 'set-5-shoes.png', slot: 'feet',  category: 'clothing', set: '5' } },
    '6': { head: { name: 'Verdant Bard Headgear',  asset: 'set-6-head.png',  slot: 'head',  category: 'clothing', set: '6' },
           body: { name: 'Verdant Bard Shirt',     asset: 'set-6-shirt.png', slot: 'body',  category: 'clothing', set: '6' },
           legs: { name: 'Verdant Bard Pants',     asset: 'set-6-pants.png', slot: 'legs',  category: 'clothing', set: '6' },
           feet: { name: 'Verdant Bard Shoes',     asset: 'set-6-shoes.png', slot: 'feet',  category: 'clothing', set: '6' } },
    '7': { head: { name: 'Crimson Fez Headgear',  asset: 'set-7-head.png',  slot: 'head',  category: 'clothing', set: '7' },
           body: { name: 'Crimson Fez Shirt',     asset: 'set-7-shirt.png', slot: 'body',  category: 'clothing', set: '7' },
           legs: { name: 'Crimson Fez Pants',     asset: 'set-7-pants.png', slot: 'legs',  category: 'clothing', set: '7' },
           feet: { name: 'Crimson Fez Shoes',     asset: 'set-7-shoes.png', slot: 'feet',  category: 'clothing', set: '7' } },
    '8': { head: { name: 'Solar Cultist Headgear',  asset: 'set-8-head.png',  slot: 'head',  category: 'clothing', set: '8' },
           body: { name: 'Solar Cultist Shirt',     asset: 'set-8-shirt.png', slot: 'body',  category: 'clothing', set: '8' },
           legs: { name: 'Solar Cultist Pants',     asset: 'set-8-pants.png', slot: 'legs',  category: 'clothing', set: '8' },
           feet: { name: 'Solar Cultist Shoes',     asset: 'set-8-shoes.png', slot: 'feet',  category: 'clothing', set: '8' } },
    '9': { head: { name: 'Midnight Shinobi Headgear',  asset: 'set-9-head.png',  slot: 'head',  category: 'clothing', set: '9' },
           body: { name: 'Midnight Shinobi Shirt',     asset: 'set-9-shirt.png', slot: 'body',  category: 'clothing', set: '9' },
           legs: { name: 'Midnight Shinobi Pants',     asset: 'set-9-pants.png', slot: 'legs',  category: 'clothing', set: '9' },
           feet: { name: 'Midnight Shinobi Shoes',     asset: 'set-9-shoes.png', slot: 'feet',  category: 'clothing', set: '9' } },
    '10':{ head: { name: 'Tidal Shutter Headgear', asset: 'set-10-head.png', slot: 'head',  category: 'clothing', set: '10' },
           body: { name: 'Tidal Shutter Shirt',    asset: 'set-10-shirt.png',slot: 'body',  category: 'clothing', set: '10' },
           legs: { name: 'Tidal Shutter Pants',    asset: 'set-10-pants.png',slot: 'legs',  category: 'clothing', set: '10' },
           feet: { name: 'Tidal Shutter Shoes',    asset: 'set-10-shoes.png',slot: 'feet',  category: 'clothing', set: '10' } },
  },

  // ── Protective items (4 named sets × 4 slots) ─────────────────────────────
  // Set names: 1=Obsidian Responder, 2=Acidic Quarantine, 3=Caution Suit, 4=Bloodline Containment
  protective: {
    '1': { head: { name: 'Obsidian Responder Headgear', asset: 'protective-head-1.png', slot: 'head', category: 'protective', set: '1' },
           body: { name: 'Obsidian Responder Shirt',    asset: 'protective-shirt-1.png', slot: 'body', category: 'protective', set: '1' },
           arms: { name: 'Obsidian Responder Gloves',   asset: 'protective-gloves-1.png', slot: 'hands', category: 'protective', set: '1' },
           feet: { name: 'Obsidian Responder Boots',    asset: 'protective-boots-1.png', slot: 'feet', category: 'protective', set: '1' } },
    '2': { head: { name: 'Acidic Quarantine Headgear', asset: 'protective-head-2.png', slot: 'head', category: 'protective', set: '2' },
           body: { name: 'Acidic Quarantine Shirt',    asset: 'protective-shirt-2.png', slot: 'body', category: 'protective', set: '2' },
           arms: { name: 'Acidic Quarantine Gloves',   asset: 'protective-gloves-2.png', slot: 'hands', category: 'protective', set: '2' },
           feet: { name: 'Acidic Quarantine Boots',    asset: 'protective-boots-2.png', slot: 'feet', category: 'protective', set: '2' } },
    '3': { head: { name: 'Caution Suit Headgear', asset: 'protective-head-3.png', slot: 'head', category: 'protective', set: '3' },
           body: { name: 'Caution Suit Shirt',    asset: 'protective-shirt-3.png', slot: 'body', category: 'protective', set: '3' },
           arms: { name: 'Caution Suit Gloves',   asset: 'protective-gloves-3.png', slot: 'hands', category: 'protective', set: '3' },
           feet: { name: 'Caution Suit Boots',    asset: 'protective-boots-3.png', slot: 'feet', category: 'protective', set: '3' } },
    '4': { head: { name: 'Bloodline Containment Headgear', asset: 'protective-head-4.png', slot: 'head', category: 'protective', set: '4' },
           body: { name: 'Bloodline Containment Shirt',    asset: 'protective-shirt-4.png', slot: 'body', category: 'protective', set: '4' },
           arms: { name: 'Bloodline Containment Gloves',   asset: 'protective-gloves-4.png', slot: 'hands', category: 'protective', set: '4' },
           feet: { name: 'Bloodline Containment Boots',    asset: 'protective-boots-4.png', slot: 'feet', category: 'protective', set: '4' } },
  },

  // ── Weight Armor items (3 weight classes × 2 sets × 5 pieces: Head/Body/Arms/Legs/Feet) ────
  // heavy_1, heavy_3, medium_1, medium_3, light_1, light_3
  weightArmor: {
    'heavy_1': {
      head:   { name: 'Coalition Cuirass Helmet',    asset: 'heavy_helmets_01.png',   slot: 'head',   category: 'weightArmor', set: 'heavy_1' },
      body:   { name: 'Coalition Cuirass Chest',     asset: 'heavy_cuirasses_01.png', slot: 'body',   category: 'weightArmor', set: 'heavy_1' },
      arms:   { name: 'Coalition Cuirass Gauntlets', asset: 'heavy_gauntlets_01.png', slot: 'hands',   category: 'weightArmor', set: 'heavy_1' },
      legs:   { name: 'Coalition Cuirass Legs',      asset: 'heavy_leg_01.png',       slot: 'legs',   category: 'weightArmor', set: 'heavy_1' },
      feet:   { name: 'Coalition Cuirass Boots',     asset: 'heavy_boots_01.png',     slot: 'feet',   category: 'weightArmor', set: 'heavy_1' },
    },
    'heavy_3': {
      head:   { name: 'Aegis of Aid Helmet',    asset: 'heavy_head_armor_03.png', slot: 'head', category: 'weightArmor', set: 'heavy_3' },
      body:   { name: 'Aegis of Aid Chest',     asset: 'heavy_body_armor_03.png', slot: 'body', category: 'weightArmor', set: 'heavy_3' },
      arms:   { name: 'Aegis of Aid Gauntlets', asset: 'heavy_hand_armor_03.png', slot: 'hands', category: 'weightArmor', set: 'heavy_3' },
      legs:   { name: 'Aegis of Aid Legs',      asset: 'heavy_leg_armor_03.png',  slot: 'legs', category: 'weightArmor', set: 'heavy_3' },
      feet:   { name: 'Aegis of Aid Boots',     asset: 'heavy_foot_armor_03.png', slot: 'feet', category: 'weightArmor', set: 'heavy_3' },
    },
    'medium_1': {
      head:   { name: "Penny-Pincher's Plate Helmet",    asset: 'medium_helmets_01.png',   slot: 'head',   category: 'weightArmor', set: 'medium_1' },
      body:   { name: "Penny-Pincher's Plate Chest",     asset: 'medium_cuirasses_01.png', slot: 'body',   category: 'weightArmor', set: 'medium_1' },
      arms:   { name: "Penny-Pincher's Plate Gauntlets", asset: 'medium_gauntlets_01.png', slot: 'hands',   category: 'weightArmor', set: 'medium_1' },
      legs:   { name: "Penny-Pincher's Plate Legs",      asset: 'medium_leg_01.png',       slot: 'legs',   category: 'weightArmor', set: 'medium_1' },
      feet:   { name: "Penny-Pincher's Plate Boots",     asset: 'medium_boots_01.png',     slot: 'feet',   category: 'weightArmor', set: 'medium_1' },
    },
    'medium_3': {
      head:   { name: 'Caravan Cuirass Helmet', asset: 'medium_head_armor_03.png', slot: 'head', category: 'weightArmor', set: 'medium_3' },
      body:   { name: 'Caravan Cuirass Chest', asset: 'medium_body_armor_03.png', slot: 'body', category: 'weightArmor', set: 'medium_3' },
      arms:   { name: 'Caravan Cuirass Gauntlets', asset: 'medium_hand_armor_03.png', slot: 'hands', category: 'weightArmor', set: 'medium_3' },
      legs:   { name: 'Caravan Cuirass Legs',  asset: 'medium_leg_armor_03.png',  slot: 'legs', category: 'weightArmor', set: 'medium_3' },
      feet:   { name: 'Caravan Cuirass Boots', asset: 'medium_foot_armor_03.png', slot: 'feet', category: 'weightArmor', set: 'medium_3' },
    },
    'light_1': {
      head:   { name: "Playmaker's Padding Helmet",    asset: 'light_helmets_01.png',   slot: 'head',   category: 'weightArmor', set: 'light_1' },
      body:   { name: "Playmaker's Padding Chest",     asset: 'light_cuirasses_01.png', slot: 'body',   category: 'weightArmor', set: 'light_1' },
      arms:   { name: "Playmaker's Padding Gauntlets", asset: 'light_gauntlets_01.png', slot: 'hands',   category: 'weightArmor', set: 'light_1' },
      legs:   { name: "Playmaker's Padding Legs",      asset: 'light_leg_01.png',       slot: 'legs',   category: 'weightArmor', set: 'light_1' },
      feet:   { name: "Playmaker's Padding Boots",     asset: 'light_boots_01.png',     slot: 'feet',   category: 'weightArmor', set: 'light_1' },
    },
    'light_3': {
      head:   { name: "High-Roller's Hide Helmet", asset: 'light_head_armor_03.png', slot: 'head', category: 'weightArmor', set: 'light_3' },
      body:   { name: "High-Roller's Hide Chest", asset: 'light_body_armor_03.png', slot: 'body', category: 'weightArmor', set: 'light_3' },
      arms:   { name: "High-Roller's Hide Gauntlets", asset: 'light_hand_armor_03.png', slot: 'hands', category: 'weightArmor', set: 'light_3' },
      legs:   { name: "High-Roller's Hide Legs",  asset: 'light_leg_armor_03.png',  slot: 'legs', category: 'weightArmor', set: 'light_3' },
      feet:   { name: "High-Roller's Hide Boots", asset: 'light_foot_armor_03.png', slot: 'feet', category: 'weightArmor', set: 'light_3' },
    },
  },

  // ── Outfit items (sets 03-10, 4 slots: Head/Body/Arms/Feet; no Legs) ────
  // Head: helmet_{set} or mask_{set}  (2 options)
  // Body: armor_{set} or jacket_{set} or vest_{set}  (3 options)
  // Hands: glove_{set}
  // Boots: boot_{set}
  outfit: {
    '03': {
      head_helmet: { name: 'Duct-Tape Drifter Helmet', asset: 'helmet_03.png', slot: 'head', category: 'outfit', set: '03' },
      head_mask:   { name: 'Duct-Tape Drifter Mask',   asset: 'mask_03.png',   slot: 'head', category: 'outfit', set: '03' },
      body_vest:   { name: 'Duct-Tape Drifter Vest',   asset: 'vest_03.png',   slot: 'body', category: 'outfit', set: '03' },
      body_jacket: { name: 'Duct-Tape Drifter Jacket', asset: 'jacket_03.png', slot: 'body', category: 'outfit', set: '03' },
      hands_glove:  { name: 'Duct-Tape Drifter Glove',  asset: 'glove_03.png',  slot: 'hands', category: 'outfit', set: '03' },
      feet_boot:   { name: 'Duct-Tape Drifter Boots',   asset: 'boot_03.png',   slot: 'feet', category: 'outfit', set: '03' },
    },
    '04': {
      head_helmet: { name: 'Soot-Stained Strider Helmet', asset: 'helmet_04.png', slot: 'head', category: 'outfit', set: '04' },
      head_mask:   { name: 'Soot-Stained Strider Mask',   asset: 'mask_04.png',   slot: 'head', category: 'outfit', set: '04' },
      body_vest:   { name: 'Soot-Stained Strider Vest',   asset: 'vest_04.png',   slot: 'body', category: 'outfit', set: '04' },
      body_jacket: { name: 'Soot-Stained Strider Jacket', asset: 'jacket_04.png', slot: 'body', category: 'outfit', set: '04' },
      hands_glove:  { name: 'Soot-Stained Strider Glove',  asset: 'glove_04.png',  slot: 'hands', category: 'outfit', set: '04' },
      feet_boot:   { name: 'Soot-Stained Strider Boots',   asset: 'boot_04.png',   slot: 'feet', category: 'outfit', set: '04' },
    },
    '05': {
      head_helmet: { name: 'Riveted Road-Warrior Helmet', asset: 'helmet_05.png', slot: 'head', category: 'outfit', set: '05' },
      head_mask:   { name: 'Riveted Road-Warrior Mask',   asset: 'mask_05.png',   slot: 'head', category: 'outfit', set: '05' },
      body_vest:   { name: 'Riveted Road-Warrior Vest',   asset: 'vest_05.png',   slot: 'body', category: 'outfit', set: '05' },
      body_jacket: { name: 'Riveted Road-Warrior Jacket', asset: 'jacket_05.png', slot: 'body', category: 'outfit', set: '05' },
      hands_glove:  { name: 'Riveted Road-Warrior Glove',  asset: 'glove_05.png',  slot: 'hands', category: 'outfit', set: '05' },
      feet_boot:   { name: 'Riveted Road-Warrior Boots',   asset: 'boot_05.png',   slot: 'feet', category: 'outfit', set: '05' },
    },
    '06': {
      head_helmet: { name: 'Olive-Drab Operator Helmet', asset: 'helmet_06.png', slot: 'head', category: 'outfit', set: '06' },
      head_mask:   { name: 'Olive-Drab Operator Mask',   asset: 'mask_06.png',   slot: 'head', category: 'outfit', set: '06' },
      body_vest:   { name: 'Olive-Drab Operator Vest',   asset: 'vest_06.png',   slot: 'body', category: 'outfit', set: '06' },
      body_jacket: { name: 'Olive-Drab Operator Jacket', asset: 'jacket_06.png', slot: 'body', category: 'outfit', set: '06' },
      hands_glove:  { name: 'Olive-Drab Operator Glove',  asset: 'glove_06.png',  slot: 'hands', category: 'outfit', set: '06' },
      feet_boot:   { name: 'Olive-Drab Operator Boots',   asset: 'boot_06.png',   slot: 'feet', category: 'outfit', set: '06' },
    },
    '07': {
      head_helmet: { name: 'Quilted Quartermaster Helmet', asset: 'helmet_07.png', slot: 'head', category: 'outfit', set: '07' },
      head_mask:   { name: 'Quilted Quartermaster Mask',   asset: 'mask_07.png',   slot: 'head', category: 'outfit', set: '07' },
      body_armor:  { name: 'Quilted Quartermaster Armor',  asset: 'armor_07.png',  slot: 'body', category: 'outfit', set: '07' },
      body_jacket: { name: 'Quilted Quartermaster Jacket', asset: 'jacket_07.png', slot: 'body', category: 'outfit', set: '07' },
      hands_glove:  { name: 'Quilted Quartermaster Glove',  asset: 'glove_07.png',  slot: 'hands', category: 'outfit', set: '07' },
      feet_boot:   { name: 'Quilted Quartermaster Boots',   asset: 'boot_07.png',   slot: 'feet', category: 'outfit', set: '07' },
    },
    '08': {
      head_helmet: { name: 'Slate-Plated Steward Helmet', asset: 'helmet_08.png', slot: 'head', category: 'outfit', set: '08' },
      head_mask:   { name: 'Slate-Plated Steward Mask',   asset: 'mask_08.png',   slot: 'head', category: 'outfit', set: '08' },
      body_armor:  { name: 'Slate-Plated Steward Armor',  asset: 'armor_08.png',  slot: 'body', category: 'outfit', set: '08' },
      body_jacket: { name: 'Slate-Plated Steward Jacket', asset: 'jacket_08.png', slot: 'body', category: 'outfit', set: '08' },
      hands_glove:  { name: 'Slate-Plated Steward Glove',  asset: 'glove_08.png',  slot: 'hands', category: 'outfit', set: '08' },
      feet_boot:   { name: 'Slate-Plated Steward Boots',   asset: 'boot_08.png',   slot: 'feet', category: 'outfit', set: '08' },
    },
    '09': {
      head_helmet: { name: 'Garrison Guardian Helmet', asset: 'helmet_09.png', slot: 'head', category: 'outfit', set: '09' },
      head_mask:   { name: 'Garrison Guardian Mask',   asset: 'mask_09.png',   slot: 'head', category: 'outfit', set: '09' },
      body_armor:  { name: 'Garrison Guardian Armor',  asset: 'armor_09.png',  slot: 'body', category: 'outfit', set: '09' },
      body_jacket: { name: 'Garrison Guardian Jacket', asset: 'jacket_09.png', slot: 'body', category: 'outfit', set: '09' },
      hands_glove:  { name: 'Garrison Guardian Glove',  asset: 'glove_09.png',  slot: 'hands', category: 'outfit', set: '09' },
      feet_boot:   { name: 'Garrison Guardian Boots',   asset: 'boot_09.png',   slot: 'feet', category: 'outfit', set: '09' },
    },
    '10': {
      head_helmet: { name: 'Ceramic Chancellor Helmet', asset: 'helmet_10.png', slot: 'head', category: 'outfit', set: '10' },
      head_mask:   { name: 'Ceramic Chancellor Mask',   asset: 'mask_10.png',   slot: 'head', category: 'outfit', set: '10' },
      body_armor:  { name: 'Ceramic Chancellor Armor',  asset: 'armor_10.png',  slot: 'body', category: 'outfit', set: '10' },
      body_jacket: { name: 'Ceramic Chancellor Jacket', asset: 'jacket_10.png', slot: 'body', category: 'outfit', set: '10' },
      hands_glove: { name: 'Ceramic Chancellor Glove',  asset: 'glove_10.png',  slot: 'hands', category: 'outfit', set: '10' },
      feet_boot:   { name: 'Ceramic Chancellor Boots',  asset: 'boot_10.png',   slot: 'feet', category: 'outfit', set: '10' },
    },
  },

  // ── Samurai items (14 sets × 7 slots ≈ 100+ pieces) ───────────────────────
  // Sprite sheet: assets/images/Equipment/Samurai/<sheet>.png (256×256, 4×4 grid of 64×64 cells)
  // Canonical slots: head, body, hands, legs, feet, accessory, weapon (no tool)
  // boostStat determines which stat is rolled at spawn (one stat per piece)
  samurai: {
    '1': {
      head: [
        { name: 'Crimson Jade Helmet', asset: 'Samurai/1.png', slot: 'head', category: 'samurai', set: '1', sheet: 1, cell: 0, boostStat: 'discipline' },
        { name: 'Crimson Jade Mask',   asset: 'Samurai/1.png', slot: 'head', category: 'samurai', set: '1', sheet: 1, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Crimson Jade Armor', asset: 'Samurai/1.png', slot: 'body', category: 'samurai', set: '1', sheet: 1, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Crimson Jade Tassets', asset: 'Samurai/1.png', slot: 'legs', category: 'samurai', set: '1', sheet: 1, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Crimson Jade Gloves', asset: 'Samurai/1.png', slot: 'hands', category: 'samurai', set: '1', sheet: 1, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Crimson Jade Boots', asset: 'Samurai/1.png', slot: 'feet', category: 'samurai', set: '1', sheet: 1, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Crimson Jade Belt', asset: 'Samurai/1.png', slot: 'accessory', category: 'samurai', set: '1', sheet: 1, cell: 9, boostStat: 'frugality' },
        { name: 'Crimson Jade Gunsen', asset: 'Samurai/1.png', slot: 'accessory', category: 'samurai', set: '1', sheet: 1, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Crimson Jade Katana', asset: 'Samurai/1.png', slot: 'weapon', category: 'samurai', set: '1', sheet: 1, cell: 10, boostStat: 'attack' },
        { name: 'Crimson Jade Wakizashi', asset: 'Samurai/1.png', slot: 'weapon', category: 'samurai', set: '1', sheet: 1, cell: 11, boostStat: 'critical' },
      ],
    },
    '2': {
      head: [
        { name: 'Ashen Oni Helmet', asset: 'Samurai/2.png', slot: 'head', category: 'samurai', set: '2', sheet: 2, cell: 0, boostStat: 'discipline' },
        { name: 'Ashen Oni Mask',   asset: 'Samurai/2.png', slot: 'head', category: 'samurai', set: '2', sheet: 2, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Ashen Oni Armor', asset: 'Samurai/2.png', slot: 'body', category: 'samurai', set: '2', sheet: 2, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Ashen Oni Tassets', asset: 'Samurai/2.png', slot: 'legs', category: 'samurai', set: '2', sheet: 2, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Ashen Oni Gloves', asset: 'Samurai/2.png', slot: 'hands', category: 'samurai', set: '2', sheet: 2, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Ashen Oni Boots', asset: 'Samurai/2.png', slot: 'feet', category: 'samurai', set: '2', sheet: 2, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Ashen Oni Belt', asset: 'Samurai/2.png', slot: 'accessory', category: 'samurai', set: '2', sheet: 2, cell: 9, boostStat: 'frugality' },
        { name: 'Ashen Oni Talisman', asset: 'Samurai/2.png', slot: 'accessory', category: 'samurai', set: '2', sheet: 2, cell: 13, boostStat: 'profligacy' },
      ],
      weapon: [
        { name: 'Ashen Oni Bat', asset: 'Samurai/2.png', slot: 'weapon', category: 'samurai', set: '2', sheet: 2, cell: 10, boostStat: 'attack' },
        { name: 'Ashen Oni Kusarigama', asset: 'Samurai/2.png', slot: 'weapon', category: 'samurai', set: '2', sheet: 2, cell: 12, boostStat: 'critical' },
      ],
    },
    '3': {
      head: [
        { name: 'Cobalt Ash Helmet', asset: 'Samurai/3.png', slot: 'head', category: 'samurai', set: '3', sheet: 3, cell: 0, boostStat: 'discipline' },
        { name: 'Cobalt Ash Mask',   asset: 'Samurai/3.png', slot: 'head', category: 'samurai', set: '3', sheet: 3, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Cobalt Ash Armor', asset: 'Samurai/3.png', slot: 'body', category: 'samurai', set: '3', sheet: 3, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Cobalt Ash Tassets', asset: 'Samurai/3.png', slot: 'legs', category: 'samurai', set: '3', sheet: 3, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Cobalt Ash Gloves', asset: 'Samurai/3.png', slot: 'hands', category: 'samurai', set: '3', sheet: 3, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Cobalt Ash Boots', asset: 'Samurai/3.png', slot: 'feet', category: 'samurai', set: '3', sheet: 3, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Cobalt Ash Belt', asset: 'Samurai/3.png', slot: 'accessory', category: 'samurai', set: '3', sheet: 3, cell: 9, boostStat: 'frugality' },
        { name: 'Cobalt Ash Talisman', asset: 'Samurai/3.png', slot: 'accessory', category: 'samurai', set: '3', sheet: 3, cell: 15, boostStat: 'profligacy' },
      ],
      weapon: [
        { name: 'Cobalt Ash Wakizashi', asset: 'Samurai/3.png', slot: 'weapon', category: 'samurai', set: '3', sheet: 3, cell: 10, boostStat: 'critical' },
        { name: 'Cobalt Ash Katana', asset: 'Samurai/3.png', slot: 'weapon', category: 'samurai', set: '3', sheet: 3, cell: 11, boostStat: 'attack' },
      ],
    },
    '4': {
      head: [
        { name: 'Rust Blood Helmet', asset: 'Samurai/4.png', slot: 'head', category: 'samurai', set: '4', sheet: 4, cell: 0, boostStat: 'discipline' },
        { name: 'Rust Blood Mask',   asset: 'Samurai/4.png', slot: 'head', category: 'samurai', set: '4', sheet: 4, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Rust Blood Armor', asset: 'Samurai/4.png', slot: 'body', category: 'samurai', set: '4', sheet: 4, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Rust Blood Tassets', asset: 'Samurai/4.png', slot: 'legs', category: 'samurai', set: '4', sheet: 4, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Rust Blood Gloves', asset: 'Samurai/4.png', slot: 'hands', category: 'samurai', set: '4', sheet: 4, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Rust Blood Boots', asset: 'Samurai/4.png', slot: 'feet', category: 'samurai', set: '4', sheet: 4, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Rust Blood Belt', asset: 'Samurai/4.png', slot: 'accessory', category: 'samurai', set: '4', sheet: 4, cell: 9, boostStat: 'frugality' },
        { name: 'Rust Blood Gunsen', asset: 'Samurai/4.png', slot: 'accessory', category: 'samurai', set: '4', sheet: 4, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Rust Blood Wakizashi', asset: 'Samurai/4.png', slot: 'weapon', category: 'samurai', set: '4', sheet: 4, cell: 10, boostStat: 'critical' },
        { name: 'Rust Blood Katana', asset: 'Samurai/4.png', slot: 'weapon', category: 'samurai', set: '4', sheet: 4, cell: 11, boostStat: 'attack' },
      ],
    },
    '5': {
      head: [
        { name: 'Obsidian Blood Helmet', asset: 'Samurai/5.png', slot: 'head', category: 'samurai', set: '5', sheet: 5, cell: 0, boostStat: 'discipline' },
        { name: 'Obsidian Blood Mask',   asset: 'Samurai/5.png', slot: 'head', category: 'samurai', set: '5', sheet: 5, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Obsidian Blood Armor', asset: 'Samurai/5.png', slot: 'body', category: 'samurai', set: '5', sheet: 5, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Obsidian Blood Tassets', asset: 'Samurai/5.png', slot: 'legs', category: 'samurai', set: '5', sheet: 5, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Obsidian Blood Gloves', asset: 'Samurai/5.png', slot: 'hands', category: 'samurai', set: '5', sheet: 5, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Obsidian Blood Boots', asset: 'Samurai/5.png', slot: 'feet', category: 'samurai', set: '5', sheet: 5, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Obsidian Blood Belt', asset: 'Samurai/5.png', slot: 'accessory', category: 'samurai', set: '5', sheet: 5, cell: 9, boostStat: 'frugality' },
        { name: 'Obsidian Blood Talisman', asset: 'Samurai/5.png', slot: 'accessory', category: 'samurai', set: '5', sheet: 5, cell: 15, boostStat: 'profligacy' },
      ],
      weapon: [
        { name: 'Obsidian Blood Wakizashi', asset: 'Samurai/5.png', slot: 'weapon', category: 'samurai', set: '5', sheet: 5, cell: 10, boostStat: 'critical' },
        { name: 'Obsidian Blood Katana', asset: 'Samurai/5.png', slot: 'weapon', category: 'samurai', set: '5', sheet: 5, cell: 11, boostStat: 'attack' },
      ],
    },
    '6': {
      head: [
        { name: 'Cinder Iron Helmet', asset: 'Samurai/6.png', slot: 'head', category: 'samurai', set: '6', sheet: 6, cell: 0, boostStat: 'discipline' },
        { name: 'Cinder Iron Mask',   asset: 'Samurai/6.png', slot: 'head', category: 'samurai', set: '6', sheet: 6, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Cinder Iron Armor', asset: 'Samurai/6.png', slot: 'body', category: 'samurai', set: '6', sheet: 6, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Cinder Iron Tassets', asset: 'Samurai/6.png', slot: 'legs', category: 'samurai', set: '6', sheet: 6, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Cinder Iron Gloves', asset: 'Samurai/6.png', slot: 'hands', category: 'samurai', set: '6', sheet: 6, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Cinder Iron Boots', asset: 'Samurai/6.png', slot: 'feet', category: 'samurai', set: '6', sheet: 6, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Cinder Iron Belt', asset: 'Samurai/6.png', slot: 'accessory', category: 'samurai', set: '6', sheet: 6, cell: 9, boostStat: 'frugality' },
        { name: 'Cinder Iron Gunsen', asset: 'Samurai/6.png', slot: 'accessory', category: 'samurai', set: '6', sheet: 6, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Cinder Iron Wakizashi', asset: 'Samurai/6.png', slot: 'weapon', category: 'samurai', set: '6', sheet: 6, cell: 10, boostStat: 'critical' },
        { name: 'Cinder Iron Katana', asset: 'Samurai/6.png', slot: 'weapon', category: 'samurai', set: '6', sheet: 6, cell: 11, boostStat: 'attack' },
      ],
    },
    '7': {
      head: [
        { name: 'Gilded Shadow Helmet', asset: 'Samurai/7.png', slot: 'head', category: 'samurai', set: '7', sheet: 7, cell: 0, boostStat: 'discipline' },
        { name: 'Gilded Shadow Mask',   asset: 'Samurai/7.png', slot: 'head', category: 'samurai', set: '7', sheet: 7, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Gilded Shadow Armor', asset: 'Samurai/7.png', slot: 'body', category: 'samurai', set: '7', sheet: 7, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Gilded Shadow Tassets', asset: 'Samurai/7.png', slot: 'legs', category: 'samurai', set: '7', sheet: 7, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Gilded Shadow Gloves', asset: 'Samurai/7.png', slot: 'hands', category: 'samurai', set: '7', sheet: 7, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Gilded Shadow Boots', asset: 'Samurai/7.png', slot: 'feet', category: 'samurai', set: '7', sheet: 7, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Gilded Shadow Belt', asset: 'Samurai/7.png', slot: 'accessory', category: 'samurai', set: '7', sheet: 7, cell: 9, boostStat: 'frugality' },
        { name: 'Gilded Shadow Gunsen', asset: 'Samurai/7.png', slot: 'accessory', category: 'samurai', set: '7', sheet: 7, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Gilded Shadow Wakizashi', asset: 'Samurai/7.png', slot: 'weapon', category: 'samurai', set: '7', sheet: 7, cell: 10, boostStat: 'critical' },
        { name: 'Gilded Shadow Katana', asset: 'Samurai/7.png', slot: 'weapon', category: 'samurai', set: '7', sheet: 7, cell: 11, boostStat: 'attack' },
      ],
    },
    '8': {
      head: [
        { name: 'Obsidian Gilt Helmet', asset: 'Samurai/8.png', slot: 'head', category: 'samurai', set: '8', sheet: 8, cell: 0, boostStat: 'discipline' },
        { name: 'Obsidian Gilt Mask',   asset: 'Samurai/8.png', slot: 'head', category: 'samurai', set: '8', sheet: 8, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Obsidian Gilt Armor', asset: 'Samurai/8.png', slot: 'body', category: 'samurai', set: '8', sheet: 8, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Obsidian Gilt Tassets', asset: 'Samurai/8.png', slot: 'legs', category: 'samurai', set: '8', sheet: 8, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Obsidian Gilt Gloves', asset: 'Samurai/8.png', slot: 'hands', category: 'samurai', set: '8', sheet: 8, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Obsidian Gilt Boots', asset: 'Samurai/8.png', slot: 'feet', category: 'samurai', set: '8', sheet: 8, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Obsidian Gilt Belt', asset: 'Samurai/8.png', slot: 'accessory', category: 'samurai', set: '8', sheet: 8, cell: 9, boostStat: 'frugality' },
        { name: 'Obsidian Gilt Gunsen', asset: 'Samurai/8.png', slot: 'accessory', category: 'samurai', set: '8', sheet: 8, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Obsidian Gilt Wakizashi', asset: 'Samurai/8.png', slot: 'weapon', category: 'samurai', set: '8', sheet: 8, cell: 10, boostStat: 'critical' },
        { name: 'Obsidian Gilt Katana', asset: 'Samurai/8.png', slot: 'weapon', category: 'samurai', set: '8', sheet: 8, cell: 11, boostStat: 'attack' },
      ],
    },
    '9': {
      head: [
        { name: 'Autumn Ash Hat', asset: 'Samurai/9.png', slot: 'head', category: 'samurai', set: '9', sheet: 9, cell: 0, boostStat: 'production' },
        { name: 'Autumn Ash Mask',   asset: 'Samurai/9.png', slot: 'head', category: 'samurai', set: '9', sheet: 9, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Autumn Ash Armor', asset: 'Samurai/9.png', slot: 'body', category: 'samurai', set: '9', sheet: 9, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Autumn Ash Tassets', asset: 'Samurai/9.png', slot: 'legs', category: 'samurai', set: '9', sheet: 9, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Autumn Ash Gloves', asset: 'Samurai/9.png', slot: 'hands', category: 'samurai', set: '9', sheet: 9, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Autumn Ash Boots', asset: 'Samurai/9.png', slot: 'feet', category: 'samurai', set: '9', sheet: 9, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Autumn Ash Belt', asset: 'Samurai/9.png', slot: 'accessory', category: 'samurai', set: '9', sheet: 9, cell: 9, boostStat: 'frugality' },
        { name: 'Autumn Ash Gunsen', asset: 'Samurai/9.png', slot: 'accessory', category: 'samurai', set: '9', sheet: 9, cell: 13, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Autumn Ash Katana', asset: 'Samurai/9.png', slot: 'weapon', category: 'samurai', set: '9', sheet: 9, cell: 10, boostStat: 'attack' },
        { name: 'Autumn Ash Wakizashi', asset: 'Samurai/9.png', slot: 'weapon', category: 'samurai', set: '9', sheet: 9, cell: 11, boostStat: 'critical' },
      ],
    },
    '10': {
      head: [
        { name: 'Sun Bleached Helmet', asset: 'Samurai/10.png', slot: 'head', category: 'samurai', set: '10', sheet: 10, cell: 0, boostStat: 'discipline' },
        { name: 'Sun Bleached Mask',   asset: 'Samurai/10.png', slot: 'head', category: 'samurai', set: '10', sheet: 10, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Sun Bleached Armor', asset: 'Samurai/10.png', slot: 'body', category: 'samurai', set: '10', sheet: 10, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Sun Bleached Tassets', asset: 'Samurai/10.png', slot: 'legs', category: 'samurai', set: '10', sheet: 10, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Sun Bleached Gloves', asset: 'Samurai/10.png', slot: 'hands', category: 'samurai', set: '10', sheet: 10, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Sun Bleached Boots', asset: 'Samurai/10.png', slot: 'feet', category: 'samurai', set: '10', sheet: 10, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Sun Bleached Belt', asset: 'Samurai/10.png', slot: 'accessory', category: 'samurai', set: '10', sheet: 10, cell: 9, boostStat: 'frugality' },
        { name: 'Sun Bleached Gunsen', asset: 'Samurai/10.png', slot: 'accessory', category: 'samurai', set: '10', sheet: 10, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Sun Bleached Katana', asset: 'Samurai/10.png', slot: 'weapon', category: 'samurai', set: '10', sheet: 10, cell: 10, boostStat: 'attack' },
        { name: 'Sun Bleached Wakizashi', asset: 'Samurai/10.png', slot: 'weapon', category: 'samurai', set: '10', sheet: 10, cell: 11, boostStat: 'critical' },
      ],
    },
    '11': {
      head: [
        { name: 'Gilded Umber Helmet', asset: 'Samurai/11.png', slot: 'head', category: 'samurai', set: '11', sheet: 11, cell: 0, boostStat: 'discipline' },
        { name: 'Gilded Umber Mask',   asset: 'Samurai/11.png', slot: 'head', category: 'samurai', set: '11', sheet: 11, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Gilded Umber Armor', asset: 'Samurai/11.png', slot: 'body', category: 'samurai', set: '11', sheet: 11, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Gilded Umber Tassets', asset: 'Samurai/11.png', slot: 'legs', category: 'samurai', set: '11', sheet: 11, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Gilded Umber Gloves', asset: 'Samurai/11.png', slot: 'hands', category: 'samurai', set: '11', sheet: 11, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Gilded Umber Boots', asset: 'Samurai/11.png', slot: 'feet', category: 'samurai', set: '11', sheet: 11, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Gilded Umber Belt', asset: 'Samurai/11.png', slot: 'accessory', category: 'samurai', set: '11', sheet: 11, cell: 9, boostStat: 'frugality' },
      ],
      weapon: [
        { name: 'Gilded Umber Katana', asset: 'Samurai/11.png', slot: 'weapon', category: 'samurai', set: '11', sheet: 11, cell: 10, boostStat: 'attack' },
        { name: 'Gilded Umber Wakizashi', asset: 'Samurai/11.png', slot: 'weapon', category: 'samurai', set: '11', sheet: 11, cell: 11, boostStat: 'critical' },
        { name: 'Gilded Umber Mata-Jitte', asset: 'Samurai/11.png', slot: 'weapon', category: 'samurai', set: '11', sheet: 11, cell: 14, boostStat: ['attack', 'critical'] },
      ],
    },
    '12': {
      head: [
        { name: 'Chrysanthemum Helmet', asset: 'Samurai/12.png', slot: 'head', category: 'samurai', set: '12', sheet: 12, cell: 0, boostStat: 'discipline' },
        { name: 'Chrysanthemum Mask',   asset: 'Samurai/12.png', slot: 'head', category: 'samurai', set: '12', sheet: 12, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Chrysanthemum Armor', asset: 'Samurai/12.png', slot: 'body', category: 'samurai', set: '12', sheet: 12, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Chrysanthemum Tassets', asset: 'Samurai/12.png', slot: 'legs', category: 'samurai', set: '12', sheet: 12, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Chrysanthemum Gloves', asset: 'Samurai/12.png', slot: 'hands', category: 'samurai', set: '12', sheet: 12, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Chrysanthemum Boots', asset: 'Samurai/12.png', slot: 'feet', category: 'samurai', set: '12', sheet: 12, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Chrysanthemum Belt', asset: 'Samurai/12.png', slot: 'accessory', category: 'samurai', set: '12', sheet: 12, cell: 9, boostStat: 'frugality' },
        { name: 'Chrysanthemum Gunsen', asset: 'Samurai/12.png', slot: 'accessory', category: 'samurai', set: '12', sheet: 12, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Chrysanthemum Katana', asset: 'Samurai/12.png', slot: 'weapon', category: 'samurai', set: '12', sheet: 12, cell: 10, boostStat: 'attack' },
        { name: 'Chrysanthemum Wakizashi', asset: 'Samurai/12.png', slot: 'weapon', category: 'samurai', set: '12', sheet: 12, cell: 11, boostStat: 'critical' },
      ],
    },
    '13': {
      head: [
        { name: 'Gilded Onyx Helmet', asset: 'Samurai/13.png', slot: 'head', category: 'samurai', set: '13', sheet: 13, cell: 0, boostStat: 'discipline' },
        { name: 'Gilded Onyx Mask',   asset: 'Samurai/13.png', slot: 'head', category: 'samurai', set: '13', sheet: 13, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Gilded Onyx Armor', asset: 'Samurai/13.png', slot: 'body', category: 'samurai', set: '13', sheet: 13, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Gilded Onyx Tassets', asset: 'Samurai/13.png', slot: 'legs', category: 'samurai', set: '13', sheet: 13, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Gilded Onyx Gloves', asset: 'Samurai/13.png', slot: 'hands', category: 'samurai', set: '13', sheet: 13, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Gilded Onyx Boots', asset: 'Samurai/13.png', slot: 'feet', category: 'samurai', set: '13', sheet: 13, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Gilded Onyx Belt', asset: 'Samurai/13.png', slot: 'accessory', category: 'samurai', set: '13', sheet: 13, cell: 9, boostStat: 'frugality' },
        { name: 'Gilded Onyx Gunsen', asset: 'Samurai/13.png', slot: 'accessory', category: 'samurai', set: '13', sheet: 13, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Gilded Onyx Wakizashi', asset: 'Samurai/13.png', slot: 'weapon', category: 'samurai', set: '13', sheet: 13, cell: 10, boostStat: 'critical' },
        { name: 'Gilded Onyx Katana', asset: 'Samurai/13.png', slot: 'weapon', category: 'samurai', set: '13', sheet: 13, cell: 11, boostStat: 'attack' },
      ],
    },
    '14': {
      head: [
        { name: 'Frost Bitten Helmet', asset: 'Samurai/14.png', slot: 'head', category: 'samurai', set: '14', sheet: 14, cell: 0, boostStat: 'discipline' },
        { name: 'Frost Bitten Mask',   asset: 'Samurai/14.png', slot: 'head', category: 'samurai', set: '14', sheet: 14, cell: 1, boostStat: 'aim' },
      ],
      body: [
        { name: 'Frost Bitten Armor', asset: 'Samurai/14.png', slot: 'body', category: 'samurai', set: '14', sheet: 14, cell: 2, boostStat: 'defense' },
      ],
      legs: [
        { name: 'Frost Bitten Tassets', asset: 'Samurai/14.png', slot: 'legs', category: 'samurai', set: '14', sheet: 14, cell: 3, boostStat: 'parry' },
      ],
      hands: [
        { name: 'Frost Bitten Gloves', asset: 'Samurai/14.png', slot: 'hands', category: 'samurai', set: '14', sheet: 14, cell: 6, boostStat: 'loyalty' },
      ],
      feet: [
        { name: 'Frost Bitten Boots', asset: 'Samurai/14.png', slot: 'feet', category: 'samurai', set: '14', sheet: 14, cell: 8, boostStat: 'luck' },
      ],
      accessory: [
        { name: 'Frost Bitten Belt', asset: 'Samurai/14.png', slot: 'accessory', category: 'samurai', set: '14', sheet: 14, cell: 9, boostStat: 'frugality' },
        { name: 'Frost Bitten Gunsen', asset: 'Samurai/14.png', slot: 'accessory', category: 'samurai', set: '14', sheet: 14, cell: 14, boostStat: 'taxation' },
      ],
      weapon: [
        { name: 'Frost Bitten Katana', asset: 'Samurai/14.png', slot: 'weapon', category: 'samurai', set: '14', sheet: 14, cell: 10, boostStat: 'attack' },
        { name: 'Frost Bitten Wakizashi', asset: 'Samurai/14.png', slot: 'weapon', category: 'samurai', set: '14', sheet: 14, cell: 11, boostStat: 'critical' },
      ],
    },
  },

  // ── Guns (named '{SetName} {WeaponType}', tied to ALL their sets) ─────────
  gun: {
    // Tier 1 — tied to armor: Elven, protective: Caution Suit (3), clothing: Solar Cultist (8)
    tier1_assaultRifle:   { name: 'Tier 1 Assault Rifle',   asset: 'Guns/1_AssaultRifle.png',   slot: 'weapon', category: 'gun', set: '1', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    tier1_pdw:            { name: 'Tier 1 PDW',             asset: 'Guns/1_PDW.png',            slot: 'weapon', category: 'gun', set: '1', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    tier1_scattergun:     { name: 'Tier 1 Scattergun',      asset: 'Guns/1_Scattergun.png',     slot: 'weapon', category: 'gun', set: '1', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    tier1_shotgun:        { name: 'Tier 1 Shotgun',         asset: 'Guns/1_Shotgun.png',        slot: 'weapon', category: 'gun', set: '1', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    tier1_tacticalRifle:  { name: 'Tier 1 Tactical Rifle',  asset: 'Guns/1_TacticalRifle.png',  slot: 'weapon', category: 'gun', set: '1', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },

    // Tier 2 — tied to armor: Volcanic, protective: Bloodline Containment (4), clothing: Autumn Runner (3)
    tier2_battleRifle:    { name: 'Tier 2 Battle Rifle',    asset: 'Guns/2_BattleRifle.png',    slot: 'weapon', category: 'gun', set: '2', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    tier2_bullpupShotgun: { name: 'Tier 2 Bullpup Shotgun', asset: 'Guns/2_BullpupShotgun.png', slot: 'weapon', category: 'gun', set: '2', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    tier2_flakCannon:     { name: 'Tier 2 Flak Cannon',     asset: 'Guns/2_FlakCannon.png',     slot: 'weapon', category: 'gun', set: '2', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    tier2_railgun:        { name: 'Tier 2 Railgun',         asset: 'Guns/2_Railgun.png',        slot: 'weapon', category: 'gun', set: '2', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    tier2_smg:            { name: 'Tier 2 SMG',             asset: 'Guns/2_SMG.png',            slot: 'weapon', category: 'gun', set: '2', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },

    // Tier 3 — tied to armor: Steel & Iron & Scifi, protective: Obsidian Responder (1), clothing: Crimson Fez (7)
    tier3_autoPistol:     { name: 'Tier 3 Auto Pistol',     asset: 'Guns/3_AutoPistol.png',     slot: 'weapon', category: 'gun', set: '3', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier3_heavyLauncher:  { name: 'Tier 3 Heavy Launcher',  asset: 'Guns/3_HeavyLauncher.png',  slot: 'weapon', category: 'gun', set: '3', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier3_precisionRifle: { name: 'Tier 3 Precision Rifle', asset: 'Guns/3_PrecisionRifle.png', slot: 'weapon', category: 'gun', set: '3', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier3_revolver:       { name: 'Tier 3 Revolver',        asset: 'Guns/3_Revolver.png',       slot: 'weapon', category: 'gun', set: '3', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier3_tacticalCarbine:{ name: 'Tier 3 Tactical Carbine',asset: 'Guns/3_TacticalCarbine.png',slot: 'weapon', category: 'gun', set: '3', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },

    // Tier 4 — tied to armor: Advanced & Crystal, protective: Obsidian Responder (1), clothing: Amethyst Feline (1), Monochrome Chill (2)
    tier4_compactPDW:     { name: 'Tier 4 Compact PDW',     asset: 'Guns/4_CompactPDW.png',     slot: 'weapon', category: 'gun', set: '4', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    tier4_heavyCarbine:   { name: 'Tier 4 Heavy Carbine',   asset: 'Guns/4_HeavyCarbine.png',   slot: 'weapon', category: 'gun', set: '4', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    tier4_heavyPistol:    { name: 'Tier 4 Heavy Pistol',    asset: 'Guns/4_HeavyPistol.png',    slot: 'weapon', category: 'gun', set: '4', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    tier4_heavyScattergun:{ name: 'Tier 4 Heavy Scattergun',asset: 'Guns/4_HeavyScattergun.png',slot: 'weapon', category: 'gun', set: '4', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    tier4_lightPistol:    { name: 'Tier 4 Light Pistol',    asset: 'Guns/4_LightPistol.png',    slot: 'weapon', category: 'gun', set: '4', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },

    // Tier 5 — tied to armor: Stone & Nature, protective: Acidic Quarantine (2), clothing: Dragonfruit Mariachi (5), Verdant Bard (6)
    tier5_assualtRifle:   { name: 'Tier 5 Assault Rifle',   asset: 'Guns/5_AssualtRifle.png',   slot: 'weapon', category: 'gun', set: '5', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    tier5_dmr:            { name: 'Tier 5 DMR',             asset: 'Guns/5_DMR.png',            slot: 'weapon', category: 'gun', set: '5', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    tier5_handCannon:     { name: 'Tier 5 Hand Cannon',     asset: 'Guns/5_HandCannon.png',     slot: 'weapon', category: 'gun', set: '5', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    tier5_railgun:        { name: 'Tier 5 Railgun',         asset: 'Guns/5_Railgun.png',        slot: 'weapon', category: 'gun', set: '5', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    tier5_submachineGun:  { name: 'Tier 5 Submachine Gun',  asset: 'Guns/5_SubmachineGun.png',  slot: 'weapon', category: 'gun', set: '5', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },

    // Tier 6 — tied to armor: Advanced & Crystal, protective: Bloodline Containment (2), clothing: Tidal Shutter (10), Cobalt Ninja (4)
    tier6_assultRifle:    { name: 'Tier 6 Assault Rifle',   asset: 'Guns/6_AssultRifle.png',    slot: 'weapon', category: 'gun', set: '6', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    tier6_battleRifle:    { name: 'Tier 6 Battle Rifle',    asset: 'Guns/6_BattleRifle.png',    slot: 'weapon', category: 'gun', set: '6', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    tier6_handCannon:     { name: 'Tier 6 Hand Cannon',     asset: 'Guns/6_HandCannon.png',     slot: 'weapon', category: 'gun', set: '6', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    tier6_sniper:         { name: 'Tier 6 Sniper',          asset: 'Guns/6_Sniper.png',         slot: 'weapon', category: 'gun', set: '6', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    tier6_submachineGun:  { name: 'Tier 6 Submachine Gun',  asset: 'Guns/6_SubmachineGun.png',  slot: 'weapon', category: 'gun', set: '6', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },

    // Tier 7 — tied to armor: Wood & RustyIron, protective: Bloodline Containment (4), clothing: Solar Cultist (8)
    tier7_battleRifle:    { name: 'Tier 7 Battle Rifle',    asset: 'Guns/7_BattleRifle.png',    slot: 'weapon', category: 'gun', set: '7', tiedSets: { armor: ['wood', 'rustyiron'], protective: ['4'], clothing: ['8'] } },
    tier7_dmr:            { name: 'Tier 7 DMR',             asset: 'Guns/7_DMR.png',            slot: 'weapon', category: 'gun', set: '7', tiedSets: { armor: ['wood', 'rustyiron'], protective: ['4'], clothing: ['8'] } },
    tier7_railgun:        { name: 'Tier 7 Railgun',         asset: 'Guns/7_Railgun.png',        slot: 'weapon', category: 'gun', set: '7', tiedSets: { armor: ['wood', 'rustyiron'], protective: ['4'], clothing: ['8'] } },
    tier7_sniper:         { name: 'Tier 7 Sniper',          asset: 'Guns/7_Sniper.png',         slot: 'weapon', category: 'gun', set: '7', tiedSets: { armor: ['wood', 'rustyiron'], protective: ['4'], clothing: ['8'] } },
    tier7_tacticalCarbine:{ name: 'Tier 7 Tactical Carbine',asset: 'Guns/7_TacticalCarbine.png',slot: 'weapon', category: 'gun', set: '7', tiedSets: { armor: ['wood', 'rustyiron'], protective: ['4'], clothing: ['8'] } },

    // Tier 8 — tied to armor: Steel & Iron & Scifi, protective: Obsidian Responder (1), clothing: Crimson Fez (7)
    tier8_bullpupAssultRifle: { name: 'Tier 8 Bullpup Assault Rifle', asset: 'Guns/8_BullpupAssultRifle.png', slot: 'weapon', category: 'gun', set: '8', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier8_heavyAssualtRifle:  { name: 'Tier 8 Heavy Assault Rifle',   asset: 'Guns/8_HeavyAssualtRifle.png',  slot: 'weapon', category: 'gun', set: '8', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier8_heavyShotgun:       { name: 'Tier 8 Heavy Shotgun',         asset: 'Guns/8_HeavyShotgun.png',       slot: 'weapon', category: 'gun', set: '8', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier8_railPistol:         { name: 'Tier 8 Rail Pistol',           asset: 'Guns/8_RailPistol.png',         slot: 'weapon', category: 'gun', set: '8', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    tier8_sniper:               { name: 'Tier 8 Sniper',              asset: 'Guns/8_Sniper.png',               slot: 'weapon', category: 'gun', set: '8', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
  },

  // ── Melee items (named '{SetName} {WeaponType}', tied to ALL their sets) ───
  melee: {
    // Tier 1 — Nature — tied to Protective2 (Acidic Quarantine), ClothingSet5 (Dragonfruit Mariachi), ClothingSet6 (Verdant Bard), Armor Stone & Nature
    nature_kriss:     { name: 'Acidic Quarantine Kriss',     asset: 'Melee/1-kriss.png',     slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    nature_shiv:      { name: 'Acidic Quarantine Shiv',      asset: 'Melee/1-shiv.png',      slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    nature_polesword: { name: 'Acidic Quarantine Polesword', asset: 'Melee/1-polesword.png', slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    nature_switchblade: { name: 'Acidic Quarantine Switchblade', asset: 'Melee/1-switchblade.png', slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    nature_sword:     { name: 'Acidic Quarantine Sword',     asset: 'Melee/1-sword.png',     slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },
    nature_dagger:    { name: 'Acidic Quarantine Dagger',    asset: 'Melee/1-dagger.png',    slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { armor: ['stone', 'nature'], protective: ['2'], clothing: ['5','6'] } },

    // Tier 2 — SciFi — tied to ClothingSet10 (Tidal Shutter), ClothingSet4 (Cobalt Ninja), Armor Advanced & Crystal, Protective2 (Acidic Quarantine)
    scifi_hammer:      { name: 'Tidal Shutter Hammer',     asset: 'Melee/2-hammer.png',     slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    scifi_katana:      { name: 'Tidal Shutter Katana',     asset: 'Melee/2-katana.png',     slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    scifi_knife:       { name: 'Tidal Shutter Knife',      asset: 'Melee/2-knife.png',      slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    scifi_nunchucks:   { name: 'Tidal Shutter Nunchucks',  asset: 'Melee/2-nunchucks.png',  slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    scifi_pickaxe:     { name: 'Tidal Shutter Pickaxe',    asset: 'Melee/2-pickaxe.png',    slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },
    scifi_sword:       { name: 'Tidal Shutter Sword',      asset: 'Melee/2-sword.png',      slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { armor: ['advanced', 'crystal'], protective: ['2'], clothing: ['10','4'] } },

    // Tier 3 — Volcanic — tied to Protective4 (Bloodline Containment), ClothingSet3 (Autumn Runner), Armor Volcanic
    volcanic_axe:      { name: 'Bloodline Containment Axe',      asset: 'Melee/3-axe.png',      slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    volcanic_dagger:   { name: 'Bloodline Containment Dagger',   asset: 'Melee/3-dagger.png',   slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    volcanic_hammer:   { name: 'Bloodline Containment Hammer',   asset: 'Melee/3-hammer.png',   slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    volcanic_katana:   { name: 'Bloodline Containment Katana',   asset: 'Melee/3-katana.png',   slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    volcanic_shiv:     { name: 'Bloodline Containment Shiv',     asset: 'Melee/3-shiv.png',     slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    volcanic_switchblade: { name: 'Bloodline Containment Switchblade', asset: 'Melee/3-switchblade.png', slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },
    volcanic_sawsword: { name: 'Bloodline Containment Sawsword', asset: 'Melee/3-sawsword.png', slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { armor: ['volcanic'], protective: ['4'], clothing: ['3'] } },

    // Tier 4 — Crystal — tied to ClothingSet1 (Amethyst Feline), ClothingSet2 (Monochrome Chill), Armor Advanced & Crystal, Protective1 (Obsidian Responder)
    crystal_bat:   { name: 'Amethyst Feline Bat',   asset: 'Melee/4-bat.png',   slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    crystal_baton: { name: 'Amethyst Feline Baton', asset: 'Melee/4-baton.png', slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    crystal_cutlas:{ name: 'Amethyst Feline Cutlas',asset: 'Melee/4-cutlas.png',slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    crystal_dagger:{ name: 'Amethyst Feline Dagger',asset: 'Melee/4-dagger.png',slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    crystal_polesword: { name: 'Amethyst Feline Polesword', asset: 'Melee/4-polesword.png', slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },
    crystal_sabre: { name: 'Amethyst Feline Sabre', asset: 'Melee/4-sabre.png', slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { armor: ['advanced', 'crystal'], protective: ['1'], clothing: ['1','2'] } },

    // Tier 5 — RustyIron — tied to Elven Armor, Protective3 (Caution Suit), ClothingSet8 (Solar Cultist)
    rusty_axe:       { name: 'Caution Suit Axe',       asset: 'Melee/5-axe.png',       slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_cleaver:   { name: 'Caution Suit Cleaver',   asset: 'Melee/5-cleaver.png',   slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_dagger:    { name: 'Caution Suit Dagger',    asset: 'Melee/5-dagger.png',    slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_katana:    { name: 'Caution Suit Katana',    asset: 'Melee/5-katana.png',    slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_nunchucks: { name: 'Caution Suit Nunchucks', asset: 'Melee/5-nunchucks.png', slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_pole:      { name: 'Caution Suit Pole',      asset: 'Melee/5-pole.png',      slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_shiv:      { name: 'Caution Suit Shiv',      asset: 'Melee/5-shiv.png',      slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_spike:     { name: 'Caution Suit Spike',     asset: 'Melee/5-spike.png',     slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_sword:     { name: 'Caution Suit Sword',     asset: 'Melee/5-sword.png',     slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },

    // Tier 6 — Advanced — tied to Armor Steel & Iron & Scifi, Protective1 (Obsidian Responder), ClothingSet7 (Crimson Fez), ClothingSet9 (Midnight Shinobi)
    advanced_cleaver: { name: 'Obsidian Responder Cleaver', asset: 'Melee/6-cleaver.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    advanced_dagger: { name: 'Obsidian Responder Dagger', asset: 'Melee/6-dagger.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    advanced_katana: { name: 'Obsidian Responder Katana', asset: 'Melee/6-katana.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    advanced_longsword: { name: 'Obsidian Responder Longsword', asset: 'Melee/6-longsword.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    advanced_shiv: { name: 'Obsidian Responder Shiv', asset: 'Melee/6-shiv.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },
    advanced_sword: { name: 'Obsidian Responder Sword', asset: 'Melee/6-sword.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { armor: ['steel', 'iron', 'scifi'], protective: ['1'], clothing: ['7','9'] } },

    // ── Weight Armor Melee: ALL _01 sets tie to _01 weapons, ALL _03 sets tie to _03 weapons ──
    // Set 01 melee (sword_01, axe_01, knive_01, dagger_01, bat_01) → heavy_1, medium_1, light_1
    // Each weapon has 3 name variants (one per tied set) for display; all share same set/tiedSets
    weight01_sword_coalition:  { name: "Coalition Cuirass Sword",  asset: 'Melee/sword_01.png',  slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_sword_penny:      { name: "Penny-Pincher's Sword",  asset: 'Melee/sword_01.png',  slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_sword_playmaker:  { name: "Playmaker's Sword",  asset: 'Melee/sword_01.png',  slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_axe_coalition:    { name: "Coalition Cuirass Axe",    asset: 'Melee/axe_01.png',    slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_axe_penny:        { name: "Penny-Pincher's Axe",    asset: 'Melee/axe_01.png',    slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_axe_playmaker:    { name: "Playmaker's Axe",    asset: 'Melee/axe_01.png',    slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_knife_coalition:  { name: "Coalition Cuirass Knife",  asset: 'Melee/knive_01.png',  slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_knife_penny:      { name: "Penny-Pincher's Knife",  asset: 'Melee/knive_01.png',  slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_knife_playmaker:  { name: "Playmaker's Knife",  asset: 'Melee/knive_01.png',  slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_dagger_coalition: { name: "Coalition Cuirass Dagger", asset: 'Melee/dagger_01.png', slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_dagger_penny:     { name: "Penny-Pincher's Dagger", asset: 'Melee/dagger_01.png', slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_dagger_playmaker: { name: "Playmaker's Dagger", asset: 'Melee/dagger_01.png', slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_bat_coalition:    { name: "Coalition Cuirass Bat",    asset: 'Melee/bat_01.png',    slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_bat_penny:        { name: "Penny-Pincher's Bat",    asset: 'Melee/bat_01.png',    slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },
    weight01_bat_playmaker:    { name: "Playmaker's Bat",    asset: 'Melee/bat_01.png',    slot: 'weapon', category: 'melee', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1', 'medium_1', 'light_1'] } },

    // Set 03 melee (axe_03, mace_03, flail_03, war_hammer_03, scimitar_03) → heavy_3, medium_3, light_3
    weight03_axe_aegis:        { name: 'Aegis of Aid Axe',        asset: 'Melee/axe_03.png',        slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_axe_caravan:      { name: 'Caravan Cuirass Axe',      asset: 'Melee/axe_03.png',        slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_axe_highroller:   { name: "High-Roller's Axe",   asset: 'Melee/axe_03.png',        slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_mace_aegis:       { name: 'Aegis of Aid Mace',       asset: 'Melee/mace_03.png',       slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_mace_caravan:     { name: 'Caravan Cuirass Mace',     asset: 'Melee/mace_03.png',       slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_mace_highroller:  { name: "High-Roller's Mace",  asset: 'Melee/mace_03.png',       slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_flail_aegis:      { name: 'Aegis of Aid Flail',      asset: 'Melee/flail_03.png',      slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_flail_caravan:    { name: 'Caravan Cuirass Flail',    asset: 'Melee/flail_03.png',      slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_flail_highroller: { name: "High-Roller's Flail", asset: 'Melee/flail_03.png',      slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_warhammer_aegis:  { name: 'Aegis of Aid Warhammer',  asset: 'Melee/war_hammer_03.png', slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_warhammer_caravan:{ name: 'Caravan Cuirass Warhammer',asset: 'Melee/war_hammer_03.png', slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_warhammer_highroller:{ name: "High-Roller's Warhammer",asset: 'Melee/war_hammer_03.png', slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_scimitar_aegis:   { name: 'Aegis of Aid Scimitar',   asset: 'Melee/scimitar_03.png',   slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_scimitar_caravan: { name: 'Caravan Cuirass Scimitar', asset: 'Melee/scimitar_03.png',   slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
    weight03_scimitar_highroller:{ name: "High-Roller's Scimitar",asset: 'Melee/scimitar_03.png', slot: 'weapon', category: 'melee', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3', 'medium_3', 'light_3'] } },
  },

  // ── Tools (9 icons) ───────────────────────────────────────────────────────
  tool: {
    pickaxe:     { name: 'Pickaxe',     asset: 'Pickaxe.png',     slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    shovel:      { name: 'Shovel',      asset: 'Shovel.png',      slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    flashlight:  { name: 'Flashlight',  asset: 'Flashlight.png',  slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    drill:       { name: 'Drill',       asset: 'Drill.png',       slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    'drill-bit': { name: 'Drill-Bit',   asset: 'Drill-Bit.png',   slot: 'tool', category: 'tool', set: null, productionBoost: false, repairTarget: 'drill',   tiers: [1,2,3,4,5,6,7] },
    grinder:     { name: 'Grinder',     asset: 'Grinder.png',     slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    'grinder-wheel':{ name: 'Grinder-Wheel',asset: 'Grinder-Wheel.png',slot: 'tool', category: 'tool', set: null, productionBoost: false, repairTarget: 'grinder', tiers: [1,2,3,4,5,6,7] },
    megadrill:   { name: 'MegaDrill',   asset: 'MegaDrill.png',   slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    'megadrill-bit':{ name: 'MegaDrill-Bit',asset: 'MegaDrill-Bit.png',slot: 'tool', category: 'tool', set: null, productionBoost: false, repairTarget: 'megadrill',tiers: [1,2,3,4,5,6,7] },
  },

  // ── Accessories (belts, shields, cloaks, backpacks) ────────────────────────
  accessory: {
    // Weight Armor Accessories — Set 01 (Heavy/Medium/Light)
    heavy_belt_01:   { name: 'Coalition Cuirass Belt',     asset: 'Accessories/heavy_belt_01.png',   slot: 'accessory', category: 'accessory', set: 'heavy_1',   tiedSets: { weightArmor: ['heavy_1'] } },
    medium_belt_01:  { name: "Penny-Pincher's Belt",       asset: 'Accessories/medium_belt_01.png',  slot: 'accessory', category: 'accessory', set: 'medium_1',  tiedSets: { weightArmor: ['medium_1'] } },
    light_belt_01:   { name: "Playmaker's Belt",           asset: 'Accessories/light_belt_01.png',   slot: 'accessory', category: 'accessory', set: 'light_1',   tiedSets: { weightArmor: ['light_1'] } },
    shield_01:       { name: 'Coalition Cuirass Shield',   asset: 'Accessories/shield_01.png',       slot: 'accessory', category: 'accessory', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1','medium_1','light_1'] } },
    shield_02:       { name: "Penny-Pincher's Shield",     asset: 'Accessories/shield_02.png',       slot: 'accessory', category: 'accessory', set: 'weight_01', tiedSets: { weightArmor: ['heavy_1','medium_1','light_1'] } },

    // Weight Armor Accessories — Set 03 (Heavy/Medium/Light)
    heavy_belt_03:   { name: 'Aegis of Aid Belt',          asset: 'Accessories/heavy_belt_03.png',   slot: 'accessory', category: 'accessory', set: 'heavy_3',   tiedSets: { weightArmor: ['heavy_3'] } },
    medium_belt_03:  { name: 'Caravan Cuirass Belt',       asset: 'Accessories/medium_belt_03.png',  slot: 'accessory', category: 'accessory', set: 'medium_3',  tiedSets: { weightArmor: ['medium_3'] } },
    light_belt_03:   { name: "High-Roller's Belt",         asset: 'Accessories/light_belt_03.png',   slot: 'accessory', category: 'accessory', set: 'light_3',   tiedSets: { weightArmor: ['light_3'] } },
    heavy_shield_03: { name: 'Aegis of Aid Shield',        asset: 'Accessories/heavy_shield_03.png', slot: 'accessory', category: 'accessory', set: 'heavy_3',   tiedSets: { weightArmor: ['heavy_3'] } },
    medium_shield_03:{ name: 'Caravan Cuirass Shield',     asset: 'Accessories/medium_shield_03.png',slot: 'accessory', category: 'accessory', set: 'medium_3',  tiedSets: { weightArmor: ['medium_3'] } },
    light_shield_03: { name: "High-Roller's Shield",       asset: 'Accessories/light_shield_03.png', slot: 'accessory', category: 'accessory', set: 'light_3',   tiedSets: { weightArmor: ['light_3'] } },
    cloak_03:        { name: 'Aegis of Aid Cloak',         asset: 'Accessories/cloak_03.png',        slot: 'accessory', category: 'accessory', set: 'weight_03', tiedSets: { weightArmor: ['heavy_3','medium_3','light_3'] } },

    // Outfit Accessories — Sets 03–10 (backpacks & shields)
    backpack_03: { name: 'Duct-Tape Drifter Backpack',  asset: 'Accessories/backpack_03.png', slot: 'accessory', category: 'accessory', set: '03', tiedSets: { outfit: ['03'] } },
    shield_03:   { name: 'Duct-Tape Drifter Shield',   asset: 'Accessories/shield_03.png',   slot: 'accessory', category: 'accessory', set: '03', tiedSets: { outfit: ['03'] } },
    backpack_04: { name: 'Soot-Stained Strider Backpack', asset: 'Accessories/backpack_04.png', slot: 'accessory', category: 'accessory', set: '04', tiedSets: { outfit: ['04'] } },
    shield_04:   { name: 'Soot-Stained Strider Shield',   asset: 'Accessories/shield_04.png',   slot: 'accessory', category: 'accessory', set: '04', tiedSets: { outfit: ['04'] } },
    backpack_05: { name: 'Riveted Road-Warrior Backpack', asset: 'Accessories/backpack_05.png', slot: 'accessory', category: 'accessory', set: '05', tiedSets: { outfit: ['05'] } },
    shield_05:   { name: 'Riveted Road-Warrior Shield',   asset: 'Accessories/shield_05.png',   slot: 'accessory', category: 'accessory', set: '05', tiedSets: { outfit: ['05'] } },
    backpack_06: { name: 'Olive-Drab Operator Backpack', asset: 'Accessories/backpack_06.png', slot: 'accessory', category: 'accessory', set: '06', tiedSets: { outfit: ['06'] } },
    shield_06:   { name: 'Olive-Drab Operator Shield',   asset: 'Accessories/shield_06.png',   slot: 'accessory', category: 'accessory', set: '06', tiedSets: { outfit: ['06'] } },
    backpack_07: { name: 'Quilted Quartermaster Backpack', asset: 'Accessories/backpack_07.png', slot: 'accessory', category: 'accessory', set: '07', tiedSets: { outfit: ['07'] } },
    shield_07:   { name: 'Quilted Quartermaster Shield',   asset: 'Accessories/shield_07.png',   slot: 'accessory', category: 'accessory', set: '07', tiedSets: { outfit: ['07'] } },
    backpack_08: { name: 'Slate-Plated Steward Backpack', asset: 'Accessories/backpack_08.png', slot: 'accessory', category: 'accessory', set: '08', tiedSets: { outfit: ['08'] } },
    shield_08:   { name: 'Slate-Plated Steward Shield',   asset: 'Accessories/shield_08.png',   slot: 'accessory', category: 'accessory', set: '08', tiedSets: { outfit: ['08'] } },
    backpack_09: { name: 'Garrison Guardian Backpack', asset: 'Accessories/backpack_09.png', slot: 'accessory', category: 'accessory', set: '09', tiedSets: { outfit: ['09'] } },
    shield_09:   { name: 'Garrison Guardian Shield',   asset: 'Accessories/shield_09.png',   slot: 'accessory', category: 'accessory', set: '09', tiedSets: { outfit: ['09'] } },
    backpack_10: { name: 'Ceramic Chancellor Backpack', asset: 'Accessories/backpack_10.png', slot: 'accessory', category: 'accessory', set: '10', tiedSets: { outfit: ['10'] } },
    shield_10:   { name: 'Ceramic Chancellor Shield',   asset: 'Accessories/shield_10.png',   slot: 'accessory', category: 'accessory', set: '10', tiedSets: { outfit: ['10'] } },
  },

  // ── Rings (equip to accessory slot; own category; no set ties) ──────────────
  // 40 rings themed by icon name; boostedStats 1-3 stats; rarity multiplier
  // EQUIPMENT_RING_STAT_MULT (1.5x derelict → 5.0x epochal), divided by stat count
  ring: {
    amber_fang:      { name: 'Amber Fang',      asset: 'Rings/AmberFang.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    ancient_script:  { name: 'Ancient Script',  asset: 'Rings/AncientScript.png',   slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['intelligence', 'production'] },
    bleed_heart:     { name: 'Bleed Heart',     asset: 'Rings/BleedHeart.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    blood_cross:     { name: 'Blood Cross',     asset: 'Rings/BloodCross.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'parry', 'luck'] },
    crusader_band:   { name: 'Crusader Band',   asset: 'Rings/CrusaderBand.png',    slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'aim', 'parry'] },
    crimson_crown:   { name: 'Crimson Crown',   asset: 'Rings/CrimsonCrown.png',    slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['discipline'] },
    crimson_lacquer: { name: 'Crimson Lacquer', asset: 'Rings/CrimsonLacquer.png',  slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['discipline', 'stewardship'] },
    deathwood_band:  { name: 'Deathwood Band',  asset: 'Rings/DeathwoodBand.png',   slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['luck', 'critical'] },
    demon_skull:     { name: 'Demon Skull',     asset: 'Rings/DemonSkull.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack'] },
    ember_inlay:     { name: 'Ember Inlay',     asset: 'Rings/EmberInlay.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['production', 'discipline'] },
    ember_rune:      { name: 'Ember Rune',      asset: 'Rings/EmberRune.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['intelligence', 'aim'] },
    frost_compass:   { name: 'Frost Compass',   asset: 'Rings/FrostCompass.png',    slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['aim', 'discipline'] },
    frost_star:      { name: 'Frost Star',      asset: 'Rings/FrostStar.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense'] },
    iron_band:       { name: 'Iron Band',       asset: 'Rings/IronBand.png',        slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense'] },
    iron_sigil:      { name: 'Iron Sigil',      asset: 'Rings/IronSigil.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'parry'] },
    lava_eye:        { name: 'Lava Eye',        asset: 'Rings/LavaEye.png',         slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    lazuli_sun:      { name: 'Lazuli Sun',      asset: 'Rings/LazuliSun.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['intelligence'] },
    magma_band:      { name: 'Magma Band',      asset: 'Rings/MagmaBand.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'production', 'critical'] },
    molten_core:     { name: 'Molten Core',     asset: 'Rings/MoltenCore.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'defense', 'critical'] },
    rune_arrow:      { name: 'Rune Arrow',      asset: 'Rings/RuneArrow.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['aim'] },
    rune_blade:      { name: 'Rune Blade',      asset: 'Rings/RuneBlade.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    rune_copper:     { name: 'Rune Copper',     asset: 'Rings/RuneCopper.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['production', 'stewardship'] },
    ruby_inferno:    { name: 'Ruby Inferno',    asset: 'Rings/RubyInferno.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    rust_band:       { name: 'Rust Band',       asset: 'Rings/RustBand.png',        slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense'] },
    sapphire_fang:   { name: 'Sapphire Fang',   asset: 'Rings/SapphireFang.png',    slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'defense'] },
    scorch_plate:    { name: 'Scorch Plate',    asset: 'Rings/ScorchPlate.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'parry', 'critical'] },
    silver_talon:    { name: 'Silver Talon',    asset: 'Rings/SilverTalon.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    spike_band:      { name: 'Spike Band',      asset: 'Rings/SpikeBand.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'parry', 'critical'] },
    skull_claw:      { name: 'Skull Claw',      asset: 'Rings/SkullClaw.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    star_sigil:      { name: 'Star Sigil',      asset: 'Rings/StarSigil.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['aim', 'intelligence'] },
    thorn_shield:    { name: 'Thorn Shield',    asset: 'Rings/ThornShield.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'parry'] },
    thorne_amethyst: { name: 'Thorne Amethyst', asset: 'Rings/ThorneAmethyst.png',  slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['luck'] },
    toxic_plate:     { name: 'Toxic Plate',     asset: 'Rings/ToxicPlate.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['defense', 'luck'] },
    venom_drop:      { name: 'Venom Drop',      asset: 'Rings/VenomDrop.png',       slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['critical'] },
    venom_orb:       { name: 'Venom Orb',       asset: 'Rings/VenomOrb.png',        slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'critical'] },
    verdant_band:    { name: 'Verdant Band',    asset: 'Rings/VerdantBand.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['production', 'luck'] },
    void_socket:     { name: 'Void Socket',     asset: 'Rings/VoidSocket.png',      slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['intelligence', 'luck'] },
    volcanic_gem:    { name: 'Volcanic Gem',    asset: 'Rings/VolcanicGem.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'production'] },
    war_mark:        { name: 'War Mark',        asset: 'Rings/WarMark.png',         slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['attack', 'defense', 'aim'] },
    wood_emerald:    { name: 'Wood Emerald',    asset: 'Rings/WoodEmerald.png',     slot: 'accessory', category: 'ring', set: null, tiedSets: null, boostedStats: ['production', 'luck'] },
  },
};

// Gun type list for cycling (10 types)
var EQUIPMENT_GUN_TYPES = ['Rifle','Pistol','Shotgun','SMG','Sniper','Revolver','Carbine','Launcher','MachineGun','Crossbow'];

// Armor material list (11 materials)
var EQUIPMENT_ARMOR_MATERIALS = ['Wood','RustyIron','Iron','Stone','Steel','Nature','Elven','Crystal','Volcanic','SciFi','Advanced'];

// Melee type list by tier (all files present under assets/images/Equipment/Melee/)
var EQUIPMENT_MELEE_TYPES = {
  1: ['Dagger','Kriss','Polesword','Switchblade','Sword','Shiv'],        // Nature
  2: ['Hammer','Katana','Knife','Nunchucks','Pickaxe','Sword'],   // SciFi
  3: ['Axe','Dagger','Hammer','Katana','Shiv','Sawsword','Switchblade'],         // Volcanic
  4: ['Bat','Baton','Cutlas','Dagger','Polesword','Sabre'],               // Crystal
  5: ['Axe','Cleaver','Dagger','Katana','Nunchucks','Pole','Shiv','Spike','Sword'],         // RustyIron
  6: ['Cleaver','Dagger','Katana','Longsword','Shiv','Sword'],                                        // Advanced
};

// Browser/Node safe export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    EQUIPMENT_ITEMS,
    EQUIPMENT_GUN_TYPES,
    EQUIPMENT_ARMOR_MATERIALS,
    EQUIPMENT_MELEE_TYPES,
  };
} else {
  window.EQUIPMENT_ITEMS = EQUIPMENT_ITEMS;
  window.EQUIPMENT_GUN_TYPES = EQUIPMENT_GUN_TYPES;
  window.EQUIPMENT_ARMOR_MATERIALS = EQUIPMENT_ARMOR_MATERIALS;
  window.EQUIPMENT_MELEE_TYPES = EQUIPMENT_MELEE_TYPES;
}


