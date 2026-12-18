/**
 * Wrestling Names - Wrestler name generator
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Generates wrestling-style names like {The Axe}, {Loco Polo}, {Ol' Psycho}
 * using exactly 250 unique first parts and 250 unique last parts.
 */
var wrestlingFirstParts = [
    // Titles & Honorifics (50)
    'The', 'Loco', "Ol'", 'Big', 'Little', 'Tiny', 'Huge', 'Giant', 'Mighty', 'Powerful',
    'Supreme', 'Ultra', 'Mega', 'Hyper', 'Super', 'Elite', 'Prime', 'Alpha', 'Omega', 'Grand',
    'King', 'Queen', 'Prince', 'Princess', 'Lord', 'Lady', 'Sir', 'Dame', 'Duke', 'Duchess',
    'Count', 'Countess', 'Baron', 'Baroness', 'Emperor', 'Empress', 'Czar', 'Tsar', 'Sultan', 'Sheik',
    'Doc', 'Dr.', 'Prof.', 'Major', 'Colonel', 'General', 'Captain', 'Commander', 'Chief', 'Admiral',
    'Commodore', 'Sarge', 'Lieutenant', 'Private', 'Corporal', 'Trooper', 'Agent', 'Detective', 'Sheriff', 'Marshal',
    'Crazy', 'Wild', 'Maniac', 'Psycho', 'Mad', 'Insane', 'Deranged', 'Crazed', 'Frenzied', 'Berserk',
    'Furious', 'Raging', 'Angry', 'Vicious', 'Brutal', 'Savage', 'Ruthless', 'Merciless', 'Cruel', 'Cold',
    'Heartless', 'Ice', 'Fire', 'Storm', 'Thunder', 'Lightning', 'Blaze', 'Frost', 'Freeze', 'Flame',
    'Inferno', 'Volcano', 'Eruption', 'Blizzard', 'Cyclone', 'Tornado', 'Hurricane', 'Tempest', 'Gale', 'Dark',
    'Shadow', 'Light', 'Bright', 'Glow', 'Shade', 'Gloom', 'Dusk', 'Dawn', 'Twilight', 'Night',
    'Day', 'Sun', 'Moon', 'Star', 'Comet', 'Meteor', 'Nova', 'Solar', 'Lunar', 'Cosmic',
    'Galactic', 'Universal', 'Celestial', 'Stellar', 'Astral', 'Nebula', 'Quasar', 'Pulsar', 'Orbit', 'Void',
    'Abyss', 'Zenith', 'Nadir', 'Eclipse', 'Equinox', 'Solstice', 'Aurora', 'Steel', 'Iron', 'Bronze',
    'Copper', 'Brass', 'Titanium', 'Chrome', 'Platinum', 'Diamond', 'Ruby', 'Emerald', 'Sapphire', 'Onyx',
    'Opal', 'Pearl', 'Crystal', 'Glass', 'Stone', 'Rock', 'Boulder', 'Mountain', 'Cliff', 'Peak',
    'Summit', 'Ridge', 'Canyon', 'Valley', 'Ocean', 'Sea', 'River', 'Lake', 'Stream', 'Waterfall',
    'Bomber', 'Blaster', 'Crusher', 'Destroyer', 'Ravager', 'Slayer', 'Hunter', 'Stalker', 'Predator', 'Reaper',
    'Executioner', 'Judge', 'Vindicator', 'Avenger', 'Guardian', 'Sentinel', 'Warden', 'Keeper', 'Savior', 'Martyr',
    'Saint', 'Sinner', 'Angel', 'Demon', 'Devil', 'Fallen', 'Risen', 'Ascended', 'Descended', 'Reborn',
    'Venom', 'Toxin', 'Poison', 'Acid', 'Viper', 'Cobra', 'Serpent', 'Dragon', 'Wyvern', 'Basilisk',
    'Fist', 'Hand', 'Foot', 'Leg', 'Arm', 'Head', 'Skull', 'Bone', 'Fang', 'Claw','Mnemosyne',
    'Talon', 'Wing', 'Tail', 'Scale', 'Fur', 'Hide', 'Leather', 'Spine', 'Jaw', 'Bite',
    'Strike', 'Slam', 'Crush', 'Smash', 'Bash', 'Pow', 'Blast', 'Bomb', 'Grenade', 'Missile',
    'Rocket', 'Bullet', 'Shot', 'Shell', 'Slug', 'Round','Rain', 'Snow', 'Hail', 'Sleet',
    'Master','Mistress','Sensei','Shihan','Sifu','Guru','Swami','Yogi','Zen','Ninja',
    'Samurai','Ronin','Shogun','Daimyo','Khan','Paladin','Knight','Squire','Templar','Crusader',
    'Viking','Gladiator','Centurion','Legionary','Praetorian','Vandal','Visigoth','Ostrogoth','Hun','Celt',
    'Gaul','Saxon','Jute','Angle','Norman','Varangian','Rus','Cossack','Hetman','Boyar',
    'Druzhina','Streltsy','Oprichnik','Champion','Steward','Castellan','Seneschal','Chamberlain','Vizier',
    'Feral','Rabid','Primal','Beastial','Brute','Thug','Goon','Hoodlum','Ruffian','Hooligan',
    'Bandit','Outlaw','Renegade','Rogue','Vagabond','Drifter','Vagrant','Tramp','Bum','Beggar',
    'Pauper','Peasant','Serf','Villein','Thrall','Bondsman','Wretch','Miserable','Pitiful','Wretched',
    'Despicable','Deplorable','Atrocious','Heinous','Flagrant','Egregious','Notorious','Infamous','Illustrious','Renowned',
    'Distinguished','Esteemed','Revered','Venerated','Worshipped','Adored','Feared','Dreaded','Terrifying','Horrifying',
    'Red','Blue','Green','Yellow','Orange','Purple','Pink','Black','White','Gray',
    'Silver','Gold','Crimson','Scarlet','Vermilion','Azure','Cerulean','Cobalt','Indigo','Violet',
    'Magenta','Jade','Olive','Lime','Chartreuse','Goldenrod','Tan','Beige','Taupe','Mauve',
    'Lavender','Lilac','Periwinkle','Turquoise','Teal','Cyan','Ochre','Sienna','Umber','Sepia',
    'Russet','Auburn','Blond','Brunet','Raven','Ivory','Ebony','Amber','Saffron','Coral',
    'Warrior','Fighter','Brawler','Boxer','Pugilist','Grappler','Duelist','Duellist','Barbarian','Berserker',
    'Marauder','Raider','Pillager','Plunderer','Sacker','Despoiler','Looter','Reaver','Pirate','Corsair',
    'Buccaneer','Freebooter','Privateer','Huscarl','Thane','Earl','Jarl','Skald','Bard','Scop',
    'Gleeman','Minstrel','Troubadour','Jongleur','Mime','Acrobat','Juggler','Tumbler','Contortionist','Strongman',
    'Strongwoman','Bruiser','Mauler','Basher','Clobberer','Walloper','Batterer','Pounder','Smasher','Crasher',
    'Zeus','Hera','Poseidon','Hades','Apollo','Artemis','Athena','Ares','Aphrodite','Hermes',
    'Dionysus','Demeter','Persephone','Hestia','Hephaestus','Hecate','Nike','Nemesis','Tyche','Moros',
    'Thanatos','Hypnos','Morpheus','Pan','Silvanus','Faunus','Sylvan','Dryad','Naiad','Oread',
    'Nereid','Oceanid','Pleiad','Hyad','Eos','Selene','Helios','Hesperus','Phosphorus','Atlas',
    'Prometheus','Epimetheus','Menoetius','Astraeus','Pallas','Crius','Coeus','Phoebe','Rhea','Themis',
];
var wrestlingLastParts = [
    'Axe', 'Sword', 'Blade', 'Edge', 'Point', 'Spike', 'Sting', 'Slash', 'Smash', 'Bash',
    'Whack', 'Thump', 'Thwack', 'Bang', 'Boom', 'Cannon', 'Gun', 'Rifle', 'Pistol', 'Revolver',
    'Shotgun', 'Musket', 'Flintlock', 'Crossbow', 'Bow', 'Arrow', 'Dart', 'Javelin', 'Spear', 'Lance',
    'Pike', 'Halberd', 'Trident', 'Scepter', 'Staff', 'Club', 'Mace', 'Hammer', 'Mallet', 'Cleaver',
    'Dagger', 'Knife', 'Scalpel', 'Rapier', 'Foil', 'Epee', 'Sabre', 'Cutlass', 'Scythe', 'Sickle',
    'Polo', 'Psycho', 'Wolf', 'Bear', 'Lion', 'Tiger', 'Panther', 'Cobra', 'Viper', 'Serpent',
    'Dragon', 'Wyvern', 'Basilisk', 'Griffin', 'Phoenix', 'Hydra', 'Kraken', 'Leviathan', 'Behemoth', 'Titan',
    'Giant', 'Ogre', 'Troll', 'Goblin', 'Orc', 'Demon', 'Devil', 'Angel', 'Ghost', 'Spirit',
    'Specter', 'Wraith', 'Banshee', 'Ghoul', 'Zombie', 'Vampire', 'Werewolf', 'Chimera', 'Manticore', 'Sphinx',
    'Stone', 'Steel', 'Iron', 'Bronze', 'Copper', 'Brass', 'Platinum', 'Diamond', 'Ruby', 'Emerald',
    'Sapphire', 'Onyx', 'Opal', 'Pearl', 'Crystal', 'Glass', 'Rock', 'Boulder', 'Mountain', 'Cliff',
    'Peak', 'Ridge', 'Canyon', 'Valley', 'Ocean', 'Sea', 'River', 'Lake', 'Stream', 'Waterfall',
    'Death', 'Doom', 'Grave', 'Tomb', 'Crypt', 'Hell', 'Inferno', 'Abyss', 'Void', 'Chaos',
    'Panic', 'Terror', 'Horror', 'Nightmare', 'Dream', 'Vision', 'Phantom', 'Ectoplasm', 'Soul', 'Heart',
    'Blood', 'Bone', 'Skull', 'Fang', 'Claw', 'Talon', 'Venom', 'Toxin', 'Poison', 'Acid',
    'Storm', 'Thunder', 'Lightning', 'Blaze', 'Frost', 'Vexor','Zypher','Quanta','Kryon','Xylon','Nexon',
    'Flame', 'Fire', 'Ice', 'Fog', 'Cloud', 'Sky', 'Rain', 'Snow', 'Hail', 'Sleet', 'Mist',
    'Star', 'Sun', 'Moon', 'Planet', 'Comet', 'Meteor', 'Asteroid', 'Galaxy', 'Nebula', 'Quasar',
    'Pulsar', 'Orbit', 'Zenith', 'Nadir', 'Eclipse', 'Equinox', 'Solstice', 'Aurora', 'Time', 'Eternal',
    'Immortal', 'Forever', 'Always', 'Never', 'End', 'Begin', 'Start', 'Finish', 'Final',
    'First', 'Last', 'Next', 'Now', 'Then', 'When', 'Where', 'Why', 'How', 'What',
    'Who', 'Which', 'Whatever', 'Whoever', 'Whenever', 'Wherever', 'However', 'Cosmic', 'Galactic', 'Universal',
    'Celestial', 'Stellar', 'Astral', 'Sidereal', 'Interstellar', 'Intergalactic', 'Multiverse', 'Omniverse', 'Universe', 'Dimension',
    'Reality', 'Warp', 'Wormhole', 'Blackhole', 'Whitehole', 'Singularity', 'Event', 'Horizon', 'Quantum', 'Relativity',
    'Gravity', 'Mass', 'Matter', 'Energy', 'Motion', 'Velocity', 'Acceleration', 'Momentum', 'Inertia', 'Kinetic',
    'Potential', 'Champion', 'Legend', 'Myth', 'Saga', 'Tale', 'Hero', 'Villain', 'Rogue', 'Outlaw', 'Bandit', 'Marauder',
    'Warhammer','Battleaxe','Longsword','Shortsword','Broadsword','Claymore','Katana','Wakizashi','Naginata','Nodachi',
    'Kusarigama','Kama','Sai','Tonfa','Nunchaku','BoStaff','JoStaff','Yari','Shuriken','Kunai',
    'Tekko','TekkoKagi','KyoketsuShoge','ManrikiGusari','Bisento','Guandao','Dao','Jian',
    'Qiang','HookSword','ButterflySword','Truncheon','Baton','Nightstick','Sap','Blackjack','Cudgel',
    'Quarterstaff','Glaive','Voulge','Billhook','Guisarme','Partisan','Ranseur','Spetum','Lucerne','Hache',
    'Raptor','Falcon','Hawk','Eagle','Owl','Vulture','Condor','Raven','Crow','Magpie',
    'Shark','Swordfish','Barracuda','Piranha','Sturgeon','Catfish','Eel',
    'Octopus','Squid','Cuttlefish','Crab','Lobster','Shrimp','Crayfish','Oyster','Clam',
    'Scorpion','Tarantula','Wasp','Hornet','Bee','Ant','Beetle','Mantis','Locust','Cicada',
    'Buffalo','Bison','Yak','Ox','Steer','Ram','Goat','Sheep','Lamb','Boar',
    'Axolotl','Anteater','Alligator','Badger','Bat','Beaver','BlueTang','Camel','Cardinal','Cat',
    'Centipede','Cheetah','Chicken','Clownfish','Cow','Deer','Dog','Dolphin','Duck','Elephant',
    'Emu','Firefly','Fox','Frog','Giraffe','Goose','Gorilla','Grizzly','Hamster','Hedgehog',
    'Hippo','Horse','Hummingbird','Iguana','Jellyfish','Jaguar','Kangaroo','Kiwi','Koala','Lemur',
    'Ladybug','Monkey','Mouse','Orangutan','Orca','Ostrich','Otter','Panda','Parrot','Peacock',
    'Pelican','Penguin','Pig','Pigeon','Platypus','PolarBear','Pufferfish','Rabbit','Raccoon','Rat',
    'RedPanda','Reindeer','Rhino','Salmon','Seahorse','Seal','Skunk','Sloth','Snail','Snake', 'Zebra',
    'Spider','Squirrel','Starfish','Stingray','SugarGlider','Toucan','Turkey','Turtle','Walrus','Whale',
    'Jasper','Agate','Carnelian','Chrysoprase','Fluorite','Garnet','Hematite','Iolite','Labradorite','Lapis',
    'Malachite','Moonstone','Obsidian','Peridot','Pyrite','Quartz','Rhodonite','Topaz','Tourmaline','Turquoise',
    'Zircon','Alabaster','Basalt','Gneiss','Granite','Limestone','Marble','Slate','Sandstone','Pumice','Porphyry',
    'Schist','Shale','Travertine','Chalk','Flint','Chert','Gypsum','Mica','Talc','Corundum','Spinel','Zoisite',
    'Epidote','Apatite','Cordierite','Staurolite','Kyanite','Sillimanite','Andalusite','Beryl','Chrysoberyl','Alexandrite',
    'Grim','Reaper','Undertaker','Mortician','Coroner','Embalmer','Coffin','Casket','Urn','Ash',
    'Dust','Decay','Rot','Rotting','Fetid','Putrid','Stench','Stink','Reek','Murk',
    'Somber','Dismal','Dreary','Bleak','Desolate','Barren','Wasteland','Wastes','Wilds','Wildlands',
    'Badlands','Frontier','Wilderness','Shadows','Darkness','Dim','Dusky','Twilight','Nightfall','Midnight',
    'Mourn','Mournful','Sorrow','Grief','Woeful','Lament','Dirge','Requiem','Elegy','Epitaph',
    'Choke','Hold','Lock','Pin','Takedown','Throw','Toss','Suplex','Dropkick','Clothesline',
    'Elbow','Knee','Kick','Punch','Strike','Blow','Hit','Shot','Uppercut','Hook',
    'Jab','Cross','Roundhouse','Spinning','Flying','Diving','Springboard','Moonsault','Senton','Swanton',
    'Splash','Press','Powerbomb','Sitout','Brainbuster','DDT','Neckbreaker','Backbreaker','Backdrop',
    'Tombstone','Chokeslam','Pinfall','Finisher','Signature','Move','Maneuver','Technique','Skill','Ability',
    'Talent','Gift','Art','Craft','Mastery','Expertise','Proficiency','Dexterity','Agility','Reflex',
];

function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function generateWrestlerName() {
    var allParts = wrestlingFirstParts.concat(wrestlingLastParts);
    // 30% chance for 1-word name, 70% for 2-word name
    if (Math.random() < 0.3) {
        return pickRandom(allParts);
    }
    // 2-word name: pick 2 different words, each from either pool
    var word1 = pickRandom(allParts);
    var word2 = pickRandom(allParts);
    var attempts = 0;
    while (word2 === word1 && attempts < 20) {
        word2 = pickRandom(allParts);
        attempts++;
    }
    if (word2 === word1) {
        // Force different by picking from the opposite-leaning pool
        var otherPool = wrestlingFirstParts.indexOf(word1) >= 0 ? wrestlingLastParts : wrestlingFirstParts;
        word2 = pickRandom(otherPool);
    }
    return word1 + ' ' + word2;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        wrestlingFirstParts,
        wrestlingLastParts,
        pickRandom,
        generateWrestlerName,
    };
}

if (typeof window !== 'undefined') {
    window.WrestlingNames = {
        wrestlingFirstParts,
        wrestlingLastParts,
        pickRandom,
        generateWrestlerName,
    };
}



