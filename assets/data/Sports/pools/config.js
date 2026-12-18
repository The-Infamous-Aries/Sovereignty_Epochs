/**
 * Sports Name Pool Configuration
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Defines the 16 ethnic/cultural name pools and per-sport weight tables
 * used by the sophisticated sports/wrestler name generator.
 *
 * EVERY pool has at least a small weight for EVERY sport, so any pool
 * can appear anywhere — but thematic pools are weighted much higher.
 * Weights are relative integers; they are normalized internally at runtime.
 */

var NAME_POOLS = [
    'anglo-american',
    'african-american',
    'french-quebecois',
    'hispanic-latino',
    'brazilian',
    'nordic',
    'finnish',
    'east-slavic',
    'west-south-slavic',
    'germanic-dutch',
    'italian',
    'west-african',
    'east-asian',
    'polynesian',
    'mena',
    'south-asian',
];

// Low weight so any pool can appear in any sport (thematic correctness preserved)
var SMALL = 2;

var SPORT_POOL_WEIGHTS = {
    // Hockey: Anglo/Canadian, Québécois, Nordic, Finnish, East Slavic, West Slavic
    hockey: [
        { pool: 'anglo-american', weight: 25 },
        { pool: 'french-quebecois', weight: 20 },
        { pool: 'nordic', weight: 20 },
        { pool: 'finnish', weight: 10 },
        { pool: 'east-slavic', weight: 15 },
        { pool: 'west-south-slavic', weight: 10 },
        { pool: 'african-american', weight: SMALL },
        { pool: 'hispanic-latino', weight: SMALL },
        { pool: 'brazilian', weight: SMALL },
        { pool: 'germanic-dutch', weight: SMALL },
        { pool: 'italian', weight: SMALL },
        { pool: 'west-african', weight: SMALL },
        { pool: 'east-asian', weight: SMALL },
        { pool: 'polynesian', weight: SMALL },
        { pool: 'mena', weight: SMALL },
        { pool: 'south-asian', weight: SMALL },
    ],
    // Soccer: Hispanic, Brazilian, West African, Germanic/Dutch, French, Italian, Anglo, MENA, East Asian
    soccer: [
        { pool: 'hispanic-latino', weight: 20 },
        { pool: 'brazilian', weight: 15 },
        { pool: 'west-african', weight: 15 },
        { pool: 'germanic-dutch', weight: 10 },
        { pool: 'french-quebecois', weight: 10 },
        { pool: 'italian', weight: 10 },
        { pool: 'anglo-american', weight: 10 },
        { pool: 'mena', weight: 5 },
        { pool: 'east-asian', weight: 5 },
        { pool: 'african-american', weight: SMALL },
        { pool: 'finnish', weight: SMALL },
        { pool: 'nordic', weight: SMALL },
        { pool: 'east-slavic', weight: SMALL },
        { pool: 'west-south-slavic', weight: SMALL },
        { pool: 'polynesian', weight: SMALL },
        { pool: 'south-asian', weight: SMALL },
    ],
    // Football: African-American, Anglo-American, Polynesian, West African
    football: [
        { pool: 'african-american', weight: 40 },
        { pool: 'anglo-american', weight: 30 },
        { pool: 'polynesian', weight: 20 },
        { pool: 'west-african', weight: 10 },
        { pool: 'hispanic-latino', weight: SMALL },
        { pool: 'brazilian', weight: SMALL },
        { pool: 'french-quebecois', weight: SMALL },
        { pool: 'nordic', weight: SMALL },
        { pool: 'finnish', weight: SMALL },
        { pool: 'east-slavic', weight: SMALL },
        { pool: 'west-south-slavic', weight: SMALL },
        { pool: 'germanic-dutch', weight: SMALL },
        { pool: 'italian', weight: SMALL },
        { pool: 'east-asian', weight: SMALL },
        { pool: 'mena', weight: SMALL },
        { pool: 'south-asian', weight: SMALL },
    ],
    // Basketball: African-American, Anglo-American, West/South Slavic, French, West African, Hispanic
    basketball: [
        { pool: 'african-american', weight: 35 },
        { pool: 'anglo-american', weight: 25 },
        { pool: 'west-south-slavic', weight: 15 },
        { pool: 'french-quebecois', weight: 10 },
        { pool: 'west-african', weight: 10 },
        { pool: 'hispanic-latino', weight: 5 },
        { pool: 'brazilian', weight: SMALL },
        { pool: 'nordic', weight: SMALL },
        { pool: 'finnish', weight: SMALL },
        { pool: 'east-slavic', weight: SMALL },
        { pool: 'germanic-dutch', weight: SMALL },
        { pool: 'italian', weight: SMALL },
        { pool: 'east-asian', weight: SMALL },
        { pool: 'polynesian', weight: SMALL },
        { pool: 'mena', weight: SMALL },
        { pool: 'south-asian', weight: SMALL },
    ],
    // Wrestling: Anglo-American, African-American, Hispanic (Lucha), Japanese (Puroresu), Polynesian
    wrestling: [
        { pool: 'anglo-american', weight: 25 },
        { pool: 'african-american', weight: 25 },
        { pool: 'hispanic-latino', weight: 20 },
        { pool: 'east-asian', weight: 15 },
        { pool: 'polynesian', weight: 15 },
        { pool: 'brazilian', weight: SMALL },
        { pool: 'french-quebecois', weight: SMALL },
        { pool: 'nordic', weight: SMALL },
        { pool: 'finnish', weight: SMALL },
        { pool: 'east-slavic', weight: SMALL },
        { pool: 'west-south-slavic', weight: SMALL },
        { pool: 'germanic-dutch', weight: SMALL },
        { pool: 'italian', weight: SMALL },
        { pool: 'west-african', weight: SMALL },
        { pool: 'mena', weight: SMALL },
        { pool: 'south-asian', weight: SMALL },
    ],
};

/**
 * Select a pool key for a given sport using weighted random selection.
 * Falls back to 'anglo-american' if sport has no weight table.
 */
function selectPoolForSport(sport) {
    var table = SPORT_POOL_WEIGHTS[sport];
    if (!table || table.length === 0) return 'anglo-american';

    var totalWeight = 0;
    for (var i = 0; i < table.length; i++) {
        totalWeight += table[i].weight;
    }
    if (totalWeight <= 0) return 'anglo-american';

    var roll = Math.random() * totalWeight;
    var cumulative = 0;
    for (var j = 0; j < table.length; j++) {
        cumulative += table[j].weight;
        if (roll < cumulative) return table[j].pool;
    }
    return table[table.length - 1].pool;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        SPORT_POOL_WEIGHTS: SPORT_POOL_WEIGHTS,
        NAME_POOLS: NAME_POOLS,
        selectPoolForSport: selectPoolForSport,
    };
}
