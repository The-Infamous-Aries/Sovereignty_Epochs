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
           arms: { name: 'Obsidian Responder Gloves',   asset: 'protective-gloves-1.png', slot: 'arms', category: 'protective', set: '1' },
           feet: { name: 'Obsidian Responder Boots',    asset: 'protective-boots-1.png', slot: 'feet', category: 'protective', set: '1' } },
    '2': { head: { name: 'Acidic Quarantine Headgear', asset: 'protective-head-2.png', slot: 'head', category: 'protective', set: '2' },
           body: { name: 'Acidic Quarantine Shirt',    asset: 'protective-shirt-2.png', slot: 'body', category: 'protective', set: '2' },
           arms: { name: 'Acidic Quarantine Gloves',   asset: 'protective-gloves-2.png', slot: 'arms', category: 'protective', set: '2' },
           feet: { name: 'Acidic Quarantine Boots',    asset: 'protective-boots-2.png', slot: 'feet', category: 'protective', set: '2' } },
    '3': { head: { name: 'Caution Suit Headgear', asset: 'protective-head-3.png', slot: 'head', category: 'protective', set: '3' },
           body: { name: 'Caution Suit Shirt',    asset: 'protective-shirt-3.png', slot: 'body', category: 'protective', set: '3' },
           arms: { name: 'Caution Suit Gloves',   asset: 'protective-gloves-3.png', slot: 'arms', category: 'protective', set: '3' },
           feet: { name: 'Caution Suit Boots',    asset: 'protective-boots-3.png', slot: 'feet', category: 'protective', set: '3' } },
    '4': { head: { name: 'Bloodline Containment Headgear', asset: 'protective-head-4.png', slot: 'head', category: 'protective', set: '4' },
           body: { name: 'Bloodline Containment Shirt',    asset: 'protective-shirt-4.png', slot: 'body', category: 'protective', set: '4' },
           arms: { name: 'Bloodline Containment Gloves',   asset: 'protective-gloves-4.png', slot: 'arms', category: 'protective', set: '4' },
           feet: { name: 'Bloodline Containment Boots',    asset: 'protective-boots-4.png', slot: 'feet', category: 'protective', set: '4' } },
  },

  // ── Guns (named '{SetName} {WeaponType}', tied to ALL their sets) ─────────
  gun: {
    // Wood — no tied sets (generic)
    wood_rifle:     { name: 'Wood Rifle',     asset: 'Gun_Wood_Rifle.png',     slot: 'weapon', category: 'gun', set: 'wood', tiedSets: null },
    wood_pistol:    { name: 'Wood Pistol',    asset: 'Gun_Wood_Pistol.png',    slot: 'weapon', category: 'gun', set: 'wood', tiedSets: null },
    wood_shotgun:   { name: 'Wood Shotgun',   asset: 'Gun_Wood_Shotgun.png',   slot: 'weapon', category: 'gun', set: 'wood', tiedSets: null },
    wood_smg:       { name: 'Wood SMG',       asset: 'Gun_Wood_SMG.png',       slot: 'weapon', category: 'gun', set: 'wood', tiedSets: null },
    wood_sniper:    { name: 'Wood Sniper',    asset: 'Gun_Wood_Sniper.png',    slot: 'weapon', category: 'gun', set: 'wood', tiedSets: null },

    // RustyIron — tied to ClothingSet6 (Verdant Bard), ClothingSet8 (Solar Cultist)
    // Named after first tied set: Verdant Bard
    rustyiron_pistol:  { name: 'Verdant Bard Pistol',  asset: 'Gun_RustyIron_Pistol.png',  slot: 'weapon', category: 'gun', set: 'rustyiron', tiedSets: { clothing: ['6','8'] } },
    rustyiron_shotgun: { name: 'Verdant Bard Shotgun', asset: 'Gun_RustyIron_Shotgun.png', slot: 'weapon', category: 'gun', set: 'rustyiron', tiedSets: { clothing: ['6','8'] } },
    rustyiron_smg:     { name: 'Verdant Bard SMG',     asset: 'Gun_RustyIron_SMG.png',     slot: 'weapon', category: 'gun', set: 'rustyiron', tiedSets: { clothing: ['6','8'] } },
    rustyiron_sniper:  { name: 'Verdant Bard Sniper',  asset: 'Gun_RustyIron_Sniper.png',  slot: 'weapon', category: 'gun', set: 'rustyiron', tiedSets: { clothing: ['6','8'] } },
    rustyiron_revolver:{ name: 'Verdant Bard Revolver',asset: 'Gun_RustyIron_Revolver.png',slot: 'weapon', category: 'gun', set: 'rustyiron', tiedSets: { clothing: ['6','8'] } },

    // Iron — no tied sets (generic)
    iron_shotgun:   { name: 'Iron Shotgun',   asset: 'Gun_Iron_Shotgun.png',   slot: 'weapon', category: 'gun', set: 'iron', tiedSets: null },
    iron_smg:       { name: 'Iron SMG',       asset: 'Gun_Iron_SMG.png',       slot: 'weapon', category: 'gun', set: 'iron', tiedSets: null },
    iron_sniper:    { name: 'Iron Sniper',    asset: 'Gun_Iron_Sniper.png',    slot: 'weapon', category: 'gun', set: 'iron', tiedSets: null },
    iron_revolver:  { name: 'Iron Revolver',  asset: 'Gun_Iron_Revolver.png',  slot: 'weapon', category: 'gun', set: 'iron', tiedSets: null },

    // Stone — no tied sets (generic)
    stone_smg:      { name: 'Stone SMG',      asset: 'Gun_Stone_SMG.png',      slot: 'weapon', category: 'gun', set: 'stone', tiedSets: null },
    stone_sniper:   { name: 'Stone Sniper',   asset: 'Gun_Stone_Sniper.png',   slot: 'weapon', category: 'gun', set: 'stone', tiedSets: null },
    stone_revolver: { name: 'Stone Revolver', asset: 'Gun_Stone_Revolver.png', slot: 'weapon', category: 'gun', set: 'stone', tiedSets: null },
    stone_carbine:  { name: 'Stone Carbine',  asset: 'Gun_Stone_Carbine.png',  slot: 'weapon', category: 'gun', set: 'stone', tiedSets: null },

    // Steel — tied to Protective1 (Obsidian Responder), ClothingSet9 (Midnight Shinobi)
    steel_sniper:   { name: 'Obsidian Responder Sniper',   asset: 'Gun_Steel_Sniper.png',   slot: 'weapon', category: 'gun', set: 'steel', tiedSets: { protective: ['1'], clothing: ['9'] } },
    steel_revolver: { name: 'Obsidian Responder Revolver', asset: 'Gun_Steel_Revolver.png', slot: 'weapon', category: 'gun', set: 'steel', tiedSets: { protective: ['1'], clothing: ['9'] } },
    steel_carbine:  { name: 'Obsidian Responder Carbine',  asset: 'Gun_Steel_Carbine.png',  slot: 'weapon', category: 'gun', set: 'steel', tiedSets: { protective: ['1'], clothing: ['9'] } },
    steel_launcher: { name: 'Obsidian Responder Launcher', asset: 'Gun_Steel_Launcher.png', slot: 'weapon', category: 'gun', set: 'steel', tiedSets: { protective: ['1'], clothing: ['9'] } },
    steel_crossbow: { name: 'Obsidian Responder Crossbow', asset: 'Gun_Steel_Crossbow.png', slot: 'weapon', category: 'gun', set: 'steel', tiedSets: { protective: ['1'], clothing: ['9'] } },

    // Nature — tied to Protective2 (Acidic Quarantine), ClothingSet5 (Dragonfruit Mariachi)
    nature_revolver: { name: 'Acidic Quarantine Revolver', asset: 'Gun_Nature_Revolver.png', slot: 'weapon', category: 'gun', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5'] } },
    nature_carbine:  { name: 'Acidic Quarantine Carbine',  asset: 'Gun_Nature_Carbine.png',  slot: 'weapon', category: 'gun', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5'] } },
    nature_launcher: { name: 'Acidic Quarantine Launcher',asset: 'Gun_Nature_Launcher.png',slot: 'weapon', category: 'gun', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5'] } },
    nature_mg:       { name: 'Acidic Quarantine MG',       asset: 'Gun_Nature_MachineGun.png',slot: 'weapon', category: 'gun', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5'] } },

    // Elven — tied to Protective3 (Caution Suit), ClothingSet3 (Autumn Runner)
    elven_carbine:  { name: 'Caution Suit Carbine',  asset: 'Gun_Elven_Carbine.png',  slot: 'weapon', category: 'gun', set: 'elven', tiedSets: { protective: ['3'], clothing: ['3'] } },
    elven_launcher: { name: 'Caution Suit Launcher', asset: 'Gun_Elven_Launcher.png', slot: 'weapon', category: 'gun', set: 'elven', tiedSets: { protective: ['3'], clothing: ['3'] } },
    elven_mg:       { name: 'Caution Suit MG',       asset: 'Gun_Elven_MachineGun.png',slot: 'weapon', category: 'gun', set: 'elven', tiedSets: { protective: ['3'], clothing: ['3'] } },

    // Crystal — tied to ClothingSet1 (Amethyst Feline)
    crystal_launcher: { name: 'Amethyst Feline Launcher', asset: 'Gun_Crystal_Launcher.png', slot: 'weapon', category: 'gun', set: 'crystal', tiedSets: { clothing: ['1'] } },
    crystal_mg:       { name: 'Amethyst Feline MG',     asset: 'Gun_Crystal_MachineGun.png', slot: 'weapon', category: 'gun', set: 'crystal', tiedSets: { clothing: ['1'] } },
    crystal_crossbow: { name: 'Amethyst Feline Crossbow', asset: 'Gun_Crystal_Crossbow.png', slot: 'weapon', category: 'gun', set: 'crystal', tiedSets: { clothing: ['1'] } },

    // Volcanic — tied to Protective4 (Bloodline Containment), ClothingSet7 (Crimson Fez)
    volcanic_mg:    { name: 'Bloodline Containment MG',    asset: 'Gun_Volcanic_MachineGun.png', slot: 'weapon', category: 'gun', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['7'] } },
    volcanic_crossbow: { name: 'Bloodline Containment Crossbow', asset: 'Gun_Volcanic_Crossbow.png', slot: 'weapon', category: 'gun', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['7'] } },
    volcanic_rifle: { name: 'Bloodline Containment Rifle', asset: 'Gun_Volcanic_Rifle.png', slot: 'weapon', category: 'gun', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['7'] } },

    // SciFi — tied to ClothingSet2 (Monochrome Chill)
    scifi_crossbow: { name: 'Monochrome Chill Crossbow', asset: 'Gun_SciFi_Crossbow.png', slot: 'weapon', category: 'gun', set: 'scifi', tiedSets: { clothing: ['2'] } },
    scifi_rifle:    { name: 'Monochrome Chill Rifle',    asset: 'Gun_SciFi_Rifle.png',    slot: 'weapon', category: 'gun', set: 'scifi', tiedSets: { clothing: ['2'] } },
    scifi_pistol:   { name: 'Monochrome Chill Pistol',   asset: 'Gun_SciFi_Pistol.png',   slot: 'weapon', category: 'gun', set: 'scifi', tiedSets: { clothing: ['2'] } },

    // Advanced — tied to ClothingSet4 (Cobalt Ninja), ClothingSet10 (Tidal Shutter)
    advanced_rifle:   { name: 'Cobalt Ninja Rifle',   asset: 'Gun_Advanced_Rifle.png',   slot: 'weapon', category: 'gun', set: 'advanced', tiedSets: { clothing: ['4','10'] } },
    advanced_pistol:  { name: 'Cobalt Ninja Pistol',  asset: 'Gun_Advanced_Pistol.png',  slot: 'weapon', category: 'gun', set: 'advanced', tiedSets: { clothing: ['4','10'] } },
    advanced_shotgun: { name: 'Cobalt Ninja Shotgun', asset: 'Gun_Advanced_Shotgun.png', slot: 'weapon', category: 'gun', set: 'advanced', tiedSets: { clothing: ['4','10'] } },
    advanced_crossbow:{ name: 'Cobalt Ninja Crossbow',asset: 'Gun_Advanced_Crossbow.png',slot: 'weapon', category: 'gun', set: 'advanced', tiedSets: { clothing: ['4','10'] } },
  },

  // ── Melee items (named '{SetName} {WeaponType}', tied to ALL their sets) ───
  melee: {
    // Tier 1 — Nature — tied to Protective2 (Acidic Quarantine), ClothingSet5 (Dragonfruit Mariachi), ClothingSet6 (Verdant Bard)
    nature_kriss:     { name: 'Acidic Quarantine Kriss',     asset: 'Melee/1-kriss.png',     slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5','6'] } },
    nature_dagger:    { name: 'Acidic Quarantine Dagger',    asset: 'Melee/1-dagger.png',    slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5','6'] } },
    nature_polesword: { name: 'Acidic Quarantine Polesword', asset: 'Melee/1-polesword.png', slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5','6'] } },
    nature_sword:     { name: 'Acidic Quarantine Sword',     asset: 'Melee/1-sword.png',     slot: 'weapon', category: 'melee', set: 'nature', tiedSets: { protective: ['2'], clothing: ['5','6'] } },

    // Tier 2 — SciFi — tied to ClothingSet10 (Tidal Shutter), ClothingSet4 (Cobalt Ninja)
    scifi_switchblade: { name: 'Tidal Shutter Switchblade', asset: 'Melee/2-switchblade.png', slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { clothing: ['10','4'] } },
    scifi_hammer:      { name: 'Tidal Shutter Hammer',     asset: 'Melee/2-hammer.png',     slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { clothing: ['10','4'] } },
    scifi_nunchucks:   { name: 'Tidal Shutter Nunchucks',  asset: 'Melee/2-nunchucks.png',  slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { clothing: ['10','4'] } },
    scifi_knife:       { name: 'Tidal Shutter Knife',      asset: 'Melee/2-knife.png',      slot: 'weapon', category: 'melee', set: 'scifi', tiedSets: { clothing: ['10','4'] } },

    // Tier 3 — Volcanic — tied to Protective4 (Bloodline Containment), ClothingSet3 (Autumn Runner)
    volcanic_pickaxe:  { name: 'Bloodline Containment Pickaxe',  asset: 'Melee/3-pickaxe.png',  slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['3'] } },
    volcanic_katana:   { name: 'Bloodline Containment Katana',   asset: 'Melee/3-katana.png',   slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['3'] } },
    volcanic_shiv:     { name: 'Bloodline Containment Shiv',     asset: 'Melee/3-shiv.png',     slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['3'] } },
    volcanic_sawsword: { name: 'Bloodline Containment Sawsword', asset: 'Melee/3-sawsword.png', slot: 'weapon', category: 'melee', set: 'volcanic', tiedSets: { protective: ['4'], clothing: ['3'] } },

    // Tier 4 — Crystal — tied to ClothingSet1 (Amethyst Feline), ClothingSet2 (Monochrome Chill)
    crystal_axe:   { name: 'Amethyst Feline Axe',   asset: 'Melee/4-axe.png',   slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { clothing: ['1','2'] } },
    crystal_sabre: { name: 'Amethyst Feline Sabre', asset: 'Melee/4-sabre.png', slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { clothing: ['1','2'] } },
    crystal_cutlas:{ name: 'Amethyst Feline Cutlas',asset: 'Melee/4-cutlas.png',slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { clothing: ['1','2'] } },
    crystal_baton: { name: 'Amethyst Feline Baton', asset: 'Melee/4-baton.png', slot: 'weapon', category: 'melee', set: 'crystal', tiedSets: { clothing: ['1','2'] } },

    // Tier 5 — RustyIron — tied to Elven (Armor), Protective3 (Caution Suit), ClothingSet8 (Solar Cultist)
    rusty_cleaver:   { name: 'Caution Suit Cleaver',   asset: 'Melee/5-cleaver.png',   slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_spike:     { name: 'Caution Suit Spike',     asset: 'Melee/5-spike.png',     slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_pole:      { name: 'Caution Suit Pole',      asset: 'Melee/5-pole.png',      slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },
    rusty_longsword: { name: 'Caution Suit Longsword', asset: 'Melee/5-longsword.png', slot: 'weapon', category: 'melee', set: 'rustyiron', tiedSets: { armor: ['elven'], protective: ['3'], clothing: ['8'] } },

    // Tier 6 — Advanced — tied to Protective1 (Obsidian Responder), ClothingSet7 (Crimson Fez)
    advanced_bat: { name: 'Obsidian Responder Bat', asset: 'Melee/6-bat.png', slot: 'weapon', category: 'melee', set: 'advanced', tiedSets: { protective: ['1'], clothing: ['7'] } },
  },

  // ── Tools (9 icons) ───────────────────────────────────────────────────────
  tool: {
    pickaxe:     { name: 'Pickaxe',     asset: 'Pickaxe.png',     slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    shovel:      { name: 'Shovel',      asset: 'Shovel.png',      slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    flashlight:  { name: 'Flashlight',  asset: 'Flashlight.png',  slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [1,2,3,4,5,6,7] },
    drill:       { name: 'Drill',       asset: 'Drill.png',       slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [2,3,4,5,6,7] },
    'drill-bit': { name: 'Drill-Bit',   asset: 'Drill-Bit.png',   slot: 'tool', category: 'tool', set: null, productionBoost: false, repairTarget: 'drill',   tiers: [1,2,3,4,5,6,7] },
    grinder:     { name: 'Grinder',     asset: 'Grinder.png',     slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [3,4,5,6,7] },
    'grinder-wheel':{ name: 'Grinder-Wheel',asset: 'Grinder-Wheel.png',slot: 'tool', category: 'tool', set: null, productionBoost: false, repairTarget: 'grinder', tiers: [1,2,3,4,5,6,7] },
    megadrill:   { name: 'MegaDrill',   asset: 'MegaDrill.png',   slot: 'tool', category: 'tool', set: null, productionBoost: true,  tiers: [4,5,6,7] },
    'megadrill-bit':{ name: 'MegaDrill-Bit',asset: 'MegaDrill-Bit.png',slot: 'tool', category: 'tool', set: null, productionBoost: false, repairTarget: 'megadrill',tiers: [1,2,3,4,5,6,7] },
  },
};

// Gun type list for cycling (10 types)
var EQUIPMENT_GUN_TYPES = ['Rifle','Pistol','Shotgun','SMG','Sniper','Revolver','Carbine','Launcher','MachineGun','Crossbow'];

// Armor material list (11 materials)
var EQUIPMENT_ARMOR_MATERIALS = ['Wood','RustyIron','Iron','Stone','Steel','Nature','Elven','Crystal','Volcanic','SciFi','Advanced'];

// Melee type list by tier (only files present under assets/images/Equipment/Melee/)
var EQUIPMENT_MELEE_TYPES = {
  1: ['Kriss','Dagger','Polesword','Sword'],        // Nature
  2: ['Switchblade','Hammer','Nunchucks','Knife'],   // SciFi
  3: ['Pickaxe','Katana','Shiv','Sawsword'],         // Volcanic
  4: ['Axe','Sabre','Cutlas','Baton'],               // Crystal
  5: ['Cleaver','Spike','Pole','Longsword'],         // RustyIron
  6: ['Bat'],                                        // Advanced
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


