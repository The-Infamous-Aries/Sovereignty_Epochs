/**
 * Wrestler System - Wrestler Generation, Skills, Types, Draft, Tag Teams
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Handles:
 * - Wrestler generation with independent skills (strength, agility, endurance, charisma)
 * - Wrestler types (brawler, highflyer, tank, showboat, icon) with base stat spreads
 * - Featured match, personas/gimmicks, alignment, crowd reaction
 * - Happiness, contracts, individual fans
 * - Moves & finishers (signature, finisher, move set)
 * - Tag team management
 * - Draft integration with Sports DraftSystem (wrestling sport type)
 * - Skills are COMPLETELY INDEPENDENT of sports player skills
 */

class WrestlerSystem {
    constructor(wrestlingSystem) {
        this.wrestling = wrestlingSystem;

        // ── Import Sports names (same generator as sports players) ──
var sportsNameData = null;
        if (typeof require !== 'undefined') {
            try { sportsNameData = require('../../../assets/data/Sports/names.js'); } catch(e) {}
        }
        if (!sportsNameData && typeof window !== 'undefined') {
            sportsNameData = window.SportsNames || {
                maleFirstNames: typeof maleFirstNames !== 'undefined' ? maleFirstNames : [],
                femaleFirstNames: typeof femaleFirstNames !== 'undefined' ? femaleFirstNames : [],
                middleNames: typeof middleNames !== 'undefined' ? middleNames : [],
                lastNames: typeof lastNames !== 'undefined' ? lastNames : [],
                pickRandom: typeof pickRandom !== 'undefined' ? pickRandom : (arr) => arr[Math.floor(Math.random() * arr.length)],
                generateName: typeof generateName !== 'undefined' ? generateName : null,
            };
        }
        sportsNameData = sportsNameData || {
            maleFirstNames: [],
            femaleFirstNames: [],
            middleNames: [],
            lastNames: [],
            pickRandom: (arr) => arr[Math.floor(Math.random() * arr.length)],
        };
        this.maleFirstNames = sportsNameData.maleFirstNames || [];
        this.femaleFirstNames = sportsNameData.femaleFirstNames || [];
        this.middleNames = sportsNameData.middleNames || [];
        this.lastNames = sportsNameData.lastNames || [];
        this._pickRandom = sportsNameData.pickRandom || ((arr) => arr[Math.floor(Math.random() * arr.length)]);

        // ── Ethnic/cultural name pools for wrestler real names ──
var POOL_KEYS = ['anglo-american','african-american','french-quebecois','hispanic-latino','brazilian','nordic','finnish','east-slavic','west-south-slavic','germanic-dutch','italian','west-african','east-asian','polynesian','mena','south-asian'];
        this.namePools = new Map();
        for (var k = 0; k < POOL_KEYS.length; k++) {
            var poolKey = POOL_KEYS[k];
            var poolData = null;
            if (typeof require !== 'undefined') {
                try { poolData = require('../../assets/data/Sports/pools/pool-' + poolKey + '.js'); } catch(e) {}
            }
            if (!poolData && typeof window !== 'undefined') {
                var windowKey = 'POOL_' + poolKey.toUpperCase().replace(/-/g, '_');
                poolData = window[windowKey] || null;
            }
            if (poolData && poolData.maleFirstNames && poolData.lastNames) {
                this.namePools.set(poolKey, poolData);
            }
        }

var SPORT_WEIGHTS_DATA = null;
        if (typeof require !== 'undefined') {
            try { SPORT_WEIGHTS_DATA = require('../../assets/data/Sports/pools/config.js'); } catch(e) {}
        }
        if (!SPORT_WEIGHTS_DATA && typeof window !== 'undefined') {
            SPORT_WEIGHTS_DATA = window.SPORT_POOL_WEIGHTS || null;
        }
        this.sportPoolWeights = SPORT_WEIGHTS_DATA && SPORT_WEIGHTS_DATA.SPORT_POOL_WEIGHTS ? SPORT_WEIGHTS_DATA.SPORT_POOL_WEIGHTS : null;

        // ── Import Wrestling name generator (wrestling-style names like {The Axe}, {Loco Polo}, {Ol' Psycho}) ──
var wrestlingNameData = null;
        if (typeof require !== 'undefined') {
            try { wrestlingNameData = require('../../../assets/data/wrestling/names.js'); } catch(e) {}
        }
        if (!wrestlingNameData && typeof window !== 'undefined') {
            wrestlingNameData = window.WrestlingNames || {
                wrestlingFirstParts: typeof wrestlingFirstParts !== 'undefined' ? wrestlingFirstParts : [],
                wrestlingLastParts: typeof wrestlingLastParts !== 'undefined' ? wrestlingLastParts : [],
                pickRandom: typeof pickRandom !== 'undefined' ? pickRandom : (arr) => arr[Math.floor(Math.random() * arr.length)],
                generateWrestlerName: typeof generateWrestlerName !== 'undefined' ? generateWrestlerName : null,
            };
        }
        wrestlingNameData = wrestlingNameData || {
            wrestlingFirstParts: [],
            wrestlingLastParts: [],
            pickRandom: (arr) => arr[Math.floor(Math.random() * arr.length)],
        };
        this.wrestlingFirstParts = wrestlingNameData.wrestlingFirstParts || [];
        this.wrestlingLastParts = wrestlingNameData.wrestlingLastParts || [];
        this._wrestlingPickRandom = wrestlingNameData.pickRandom || ((arr) => arr[Math.floor(Math.random() * arr.length)]);

        // ── Import Signature Moves ──
var signatureData = null;
        if (typeof require !== 'undefined') {
            try { signatureData = require('../../../assets/data/wrestling/signatures.js'); } catch(e) {}
        }
        if (!signatureData && typeof window !== 'undefined') {
            signatureData = window.WrestlingSignatures || { signatureMoves: typeof signatureMoves !== 'undefined' ? signatureMoves : [] };
        }
        signatureData = signatureData || { signatureMoves: [] };
        this.signatureMovesData = signatureData.signatureMoves || [];

        // ── Import Finisher Moves ──
var finisherData = null;
        if (typeof require !== 'undefined') {
            try { finisherData = require('../../../assets/data/wrestling/finishers.js'); } catch(e) {}
        }
        if (!finisherData && typeof window !== 'undefined') {
            finisherData = window.WrestlingFinishers || { finisherMoves: typeof finisherMoves !== 'undefined' ? finisherMoves : [] };
        }
        finisherData = finisherData || { finisherMoves: [] };
        this.finisherMovesData = finisherData.finisherMoves || [];

        this.wrestlerTypes = ['brawler', 'highflyer', 'tank', 'showboat', 'icon'];
        this.genders = ['men', 'women'];
        this.demographics = ['teen', 'youngAdult', 'adult', 'middleAged', 'older'];
        this.alignments = ['face', 'heel'];
        this.gimmicks = ['hardcore', 'technical', 'highflyer', 'powerhouse', 'charismatic', 'monster', 'comedic'];

        this.matchTypes = ['singles', 'tagteam', 'trickytrio', 'fatalfour'];
        this.stipulations = [
            '1fall', '2of3falls', 'insanity', 'ladder', 'table', 'cage',
            'deathmatch', 'firstblood', 'lastmanstanding', 'ironman',
            'submissiononly', 'knockout', 'nocountout', 'nodq',
        ];

        // Type matchups - fight synergy (opponent style advantage)
        // Icon is neutral with ALL types except Icon vs Icon (well) - balance fixer
        this.fightSynergy = {
            'brawler': { 'highflyer': 'well', 'tank': 'poor', 'showboat': 'neutral', 'icon': 'neutral', 'brawler': 'neutral' },
            'highflyer': { 'brawler': 'well', 'tank': 'neutral', 'showboat': 'poor', 'icon': 'neutral', 'highflyer': 'neutral' },
            'tank': { 'showboat': 'well', 'brawler': 'poor', 'highflyer': 'neutral', 'icon': 'neutral', 'tank': 'neutral' },
            'showboat': { 'tank': 'well', 'highflyer': 'poor', 'brawler': 'neutral', 'icon': 'neutral', 'showboat': 'neutral' },
            'icon': { 'brawler': 'neutral', 'highflyer': 'neutral', 'tank': 'neutral', 'showboat': 'neutral', 'icon': 'well' },
        };

        // Team synergy (tag team / trio partners)
        // Icon is neutral with ALL types except Icon vs Icon (good) - balance fixer
        this.teamSynergy = {
            'brawler': { 'highflyer': 'poor', 'tank': 'good', 'showboat': 'poor', 'icon': 'neutral', 'brawler': 'neutral' },
            'highflyer': { 'brawler': 'poor', 'tank': 'neutral', 'showboat': 'good', 'icon': 'neutral', 'highflyer': 'neutral' },
            'tank': { 'brawler': 'good', 'highflyer': 'neutral', 'showboat': 'poor', 'icon': 'neutral', 'tank': 'neutral' },
            'showboat': { 'brawler': 'poor', 'highflyer': 'good', 'tank': 'poor', 'icon': 'neutral', 'showboat': 'neutral' },
            'icon': { 'brawler': 'neutral', 'highflyer': 'neutral', 'tank': 'neutral', 'showboat': 'neutral', 'icon': 'good' },
        };

        // Base stat spreads per wrestler type
        this.typeStatSpreads = {
            brawler: { primary: 'strength', primaryRange: [75, 90], otherRange: [40, 65] },
            highflyer: { primary: 'agility', primaryRange: [75, 90], otherRange: [40, 65] },
            tank: { primary: 'endurance', primaryRange: [75, 90], otherRange: [40, 65] },
            showboat: { primary: 'charisma', primaryRange: [75, 90], otherRange: [40, 65] },
            icon: { primary: null, primaryRange: [55, 75], otherRange: [55, 75] },
        };

        // Gimmick stipulation bonuses
        this.gimmickStipulationBonus = {
            hardcore: ['insanity', 'deathmatch', 'firstblood', 'lastmanstanding', 'nodq'],
            technical: ['submissiononly', '1fall', '2of3falls'],
            highflyer: ['ladder', 'cage', 'table'],
            powerhouse: ['cage', 'deathmatch', '1fall'],
            charismatic: ['2of3falls', 'ironman', 'nocountout'],
            monster: ['deathmatch', 'insanity', 'cage'],
            comedic: ['nocountout', 'nodq', '2of3falls'],
        };
    }

    // ════════════════════════════════════════════════════════════════════════════
    // WRESTLER GENERATION
    // ════════════════════════════════════════════════════════════════════════════

    generateWrestler(data = {}) {
        const {
            gender = this.genders[Math.floor(Math.random() * this.genders.length)],
            wrestlerType = this.wrestlerTypes[Math.floor(Math.random() * this.wrestlerTypes.length)],
            demographic = this.demographics[Math.floor(Math.random() * this.demographics.length)],
            name = null,
            isDrafted = false,
            contractWeeksRemaining = null,
            salary = null,
        } = data;
var age = this.getAgeForDemographic(demographic);
var stats = this.generateStats(wrestlerType, demographic);
var potential = this.generatePotential(demographic);
var alignment = this.alignments[Math.floor(Math.random() * this.alignments.length)];
var gimmick = this.gimmicks[Math.floor(Math.random() * this.gimmicks.length)];
var featuredMatch = this.generateFeaturedMatch();
var signatureMove = this.signatureMovesData.length > 0
            ? this.signatureMovesData[Math.floor(Math.random() * this.signatureMovesData.length)]
            : { id: 'sig_001', name: 'Suplex', type: 'grappling', damage: 25, fanImpact: 5 };
var finisherMove = this.finisherMovesData.length > 0
            ? this.finisherMovesData[Math.floor(Math.random() * this.finisherMovesData.length)]
            : { id: 'fin_001', name: 'Finishing Blow', type: 'strike', damage: 50, fanImpact: 15, finisherRating: 70 };
var moveSet = this.generateMoveSet(signatureMove, finisherMove);
var crowdReaction = Math.floor(Math.random() * 41) - 20; // -20 to +20
var morale = Math.min(100, Math.max(0, 70 + Math.floor(Math.random() * 30)));
var happiness = Math.min(100, Math.max(0, 70 + Math.floor(Math.random() * 30)));
var contractSeasons = contractWeeksRemaining || (1 + Math.floor(Math.random() * 12));
var generatedSalary = salary || this.generateSalary(demographic, potential, contractSeasons);
var realName = name || this.generateName({ sport: 'wrestling', gender: gender });
var ringName = this.generateRingName();
var displayName = ringName ? `"${ringName}" ${realName}` : realName;
var wrestler = {
            id: this.wrestling.generateId(),
            name: name || displayName,
            realName: realName,
            ringName: ringName,
            gender,
            wrestlerType,
            featuredMatch,

            strength: stats.strength,
            agility: stats.agility,
            endurance: stats.endurance,
            charisma: stats.charisma,

            level: 1,
            xp: 0,
            potential,

            morale,
            happiness,

            matchesWrestled: 0,
            wins: 0,
            losses: 0,
            fansGainedTotal: 0,
            personalFans: 0,
            titleReigns: [],
            injuries: [],
            isInjured: false,
            injuryWeeksLeft: 0,
            injuryType: null,
            isRetired: false,

            contractWeeksRemaining: contractSeasons,
            salary: generatedSalary,
            signingBonus: Math.floor(generatedSalary * 0.5),

            isDrafted,
            draftRate: 0,
            demographic,
            age,

            tagTeamId: null,

            alignment,
            gimmick,
            crowdReaction,

            signatureMove: { ...signatureMove },
            finisherMove: { ...finisherMove },
            moveSet,

            rivalries: [],
        };

        return wrestler;
    }

    getAgeForDemographic(demographic) {
var ranges = {
            teen: [15, 19],
            youngAdult: [20, 25],
            adult: [26, 32],
            middleAged: [33, 39],
            older: [40, 45],
        };
        const [min, max] = ranges[demographic] || [20, 25];
        return min + Math.floor(Math.random() * (max - min + 1));
    }

    generateStats(wrestlerType, demographic) {
var spread = this.typeStatSpreads[wrestlerType];
        if (!spread) throw new Error(`Unknown wrestler type: ${wrestlerType}`);
        const [otherMin, otherMax] = spread.otherRange;
var stats = {
            strength: otherMin + Math.floor(Math.random() * (otherMax - otherMin + 1)),
            agility: otherMin + Math.floor(Math.random() * (otherMax - otherMin + 1)),
            endurance: otherMin + Math.floor(Math.random() * (otherMax - otherMin + 1)),
            charisma: otherMin + Math.floor(Math.random() * (otherMax - otherMin + 1)),
        };

        if (spread.primary) {
            const [pMin, pMax] = spread.primaryRange;
            stats[spread.primary] = pMin + Math.floor(Math.random() * (pMax - pMin + 1));
        } else {
            // Icon - all stats in mid-high range
            const [pMin, pMax] = spread.primaryRange;
            Object.keys(stats).forEach(key => {
                stats[key] = pMin + Math.floor(Math.random() * (pMax - pMin + 1));
            });
        }

        return stats;
    }

    generatePotential(demographic) {
var ranges = {
            teen: [75, 95],
            youngAdult: [65, 85],
            adult: [55, 75],
            middleAged: [45, 65],
            older: [35, 55],
        };
        const [min, max] = ranges[demographic] || [55, 75];
        return min + Math.floor(Math.random() * (max - min + 1));
    }

    generateFeaturedMatch() {
var matchType = this.matchTypes[Math.floor(Math.random() * this.matchTypes.length)];
var stipulation = this.stipulations[Math.floor(Math.random() * this.stipulations.length)];
        return { matchType, stipulation };
    }

    generateMoveSet(signatureMove, finisherMove) {
var moveCount = 5 + Math.floor(Math.random() * 6); // 5-10 moves
var moveSet = [];

        // Use imported signature move or pick random from data
var sig = signatureMove || (this.signatureMovesData.length > 0
            ? this._pickRandom(this.signatureMovesData)
            : { id: 'sig_001', name: 'Suplex', type: 'grappling', damage: 25, fanImpact: 5 });
        moveSet.push({ ...sig, learnedAtLevel: 1 });

        // Use imported finisher move or pick random from data
var fin = finisherMove || (this.finisherMovesData.length > 0
            ? this._pickRandom(this.finisherMovesData)
            : { id: 'fin_001', name: 'Finishing Blow', type: 'strike', damage: 50, fanImpact: 15, finisherRating: 70 });
        if (fin.id !== sig.id) {
            moveSet.push({ ...fin, learnedAtLevel: 1 });
        }

        // Add filler moves
var fillerNames = ['Punch', 'Kick', 'Body Slam', 'Suplex', 'Elbow Drop', 'Leg Drop', 'Backbreaker',
                             'DDT', 'Neckbreaker', 'Headbutt', 'Forearm', 'Chop', 'Knee Strike', 'Running Forearm'];
        for (let i = moveSet.length; i < moveCount; i++) {
            moveSet.push({
                id: `move_${i}`,
                name: fillerNames[Math.floor(Math.random() * fillerNames.length)],
                type: 'standard',
                damage: 10 + Math.floor(Math.random() * 15),
                fanImpact: 2,
                learnedAtLevel: 1 + Math.floor(Math.random() * 5),
            });
        }

        return moveSet;
    }

    generateSalary(demographic, potential, seasons) {
var baseByDemo = {
            teen: 30000,
            youngAdult: 60000,
            adult: 90000,
            middleAged: 70000,
            older: 40000,
        };
var base = baseByDemo[demographic] || 50000;
var potentialBonus = Math.floor((potential - 50) * 2000);
        return Math.floor(base + potentialBonus + Math.random() * 20000);
    }

    generateName(opts = {}) {
        var sport = opts.sport || 'wrestling';
        var gender = opts.gender || (Math.random() < 0.5 ? 'male' : 'female');
        var poolKey = opts.pool || null;

        // Determine pool: explicit > sport-weighted (wrestling) > default
        if (!poolKey && this.sportPoolWeights && this.sportPoolWeights[sport]) {
            var table = this.sportPoolWeights[sport];
            var totalWeight = 0;
            for (var i = 0; i < table.length; i++) {
                totalWeight += table[i].weight;
            }
            if (totalWeight > 0) {
                var roll = Math.random() * totalWeight;
                var cumulative = 0;
                for (var j = 0; j < table.length; j++) {
                    cumulative += table[j].weight;
                    if (roll < cumulative) {
                        poolKey = table[j].pool;
                        break;
                    }
                }
            }
        }
        if (!poolKey || !this.namePools.has(poolKey)) {
            poolKey = 'anglo-american';
        }

        var pool = this.namePools.get(poolKey) || {
            maleFirstNames: this.maleFirstNames,
            femaleFirstNames: this.femaleFirstNames,
            lastNames: this.lastNames,
        };

        // Wrestler genders are 'men'/'women'; pool arrays use 'male'/'female'
        var genderKey = gender === 'men' ? 'male' : gender === 'women' ? 'female' : gender;
        var firstLists = { male: pool.maleFirstNames, female: pool.femaleFirstNames };
        var first = this._pickRandom(firstLists[genderKey]) || this._pickRandom(this.maleFirstNames) || 'Wrestler';
        var middle = Math.random() < 0.3 ? (this._pickRandom(this.middleNames) || '') + ' ' : '';
        var last = this._pickRandom(pool.lastNames) || this._pickRandom(this.lastNames) || 'One';

        return `${first} ${middle}${last}`.trim();
    }

    /**
     * Generate a wrestling ring name / nickname.
     * Can be 1 word (from either pool) or 2 words (2 different words, each from either pool).
     * Examples: {The Axe}, {Loco Polo}, {Tiger}, {Dragon Flame}
     */
    generateRingName() {
        if (Math.random() < 0.7 && this.wrestlingFirstParts.length > 0 && this.wrestlingLastParts.length > 0) {
            var allParts = this.wrestlingFirstParts.concat(this.wrestlingLastParts);
            // 30% chance for 1-word name
            if (Math.random() < 0.3) {
                return this._wrestlingPickRandom(allParts);
            }
            // 2-word name: pick 2 different words, each from either pool
            var word1 = this._wrestlingPickRandom(allParts);
            var word2 = this._wrestlingPickRandom(allParts);
            var attempts = 0;
            while (word2 === word1 && attempts < 20) {
                word2 = this._wrestlingPickRandom(allParts);
                attempts++;
            }
            if (word2 === word1) {
                var otherPool = this.wrestlingFirstParts.indexOf(word1) >= 0 ? this.wrestlingLastParts : this.wrestlingFirstParts;
                word2 = this._wrestlingPickRandom(otherPool);
            }
            return word1 + ' ' + word2;
        }
        return null;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // TYPE MATCHUPS
    // ════════════════════════════════════════════════════════════════════════════

    getFightSynergy(typeA, typeB) {
        return this.fightSynergy[typeA]?.[typeB] || 'neutral';
    }

    getTeamSynergy(typeA, typeB) {
        return this.teamSynergy[typeA]?.[typeB] || 'neutral';
    }

    getSynergyModifier(synergy) {
        switch (synergy) {
            case 'good': return 0.1;
            case 'poor': return -0.1;
            default: return 0;
        }
    }

    // ════════════════════════════════════════════════════════════════════════════
    // GIMMICK & PERSONA
    // ════════════════════════════════════════════════════════════════════════════

    getGimmickStipulationBonus(gimmick, stipulation) {
var bonuses = this.gimmickStipulationBonus[gimmick] || [];
        return bonuses.includes(stipulation) ? 0.05 : 0;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // TAG TEAM MANAGEMENT
    // ════════════════════════════════════════════════════════════════════════════

    createTagTeam(tagTeamId, name, wrestlerIdA, wrestlerIdB, wrestlers, tagTeams) {
var wrestlerA = wrestlers.get(wrestlerIdA);
var wrestlerB = wrestlers.get(wrestlerIdB);

        if (!wrestlerA || !wrestlerB) throw new Error('One or both wrestlers not found');
        if (wrestlerA.gender !== wrestlerB.gender) throw new Error('Tag team wrestlers must be same gender');
        if (wrestlerA.tagTeamId || wrestlerB.tagTeamId) throw new Error('One or both wrestlers already in a tag team');
var tagTeam = {
            id: tagTeamId,
            name,
            wrestlerIdA,
            wrestlerIdB,
            chemistry: 50,
            createdDay: this.wrestling.getCurrentDay ? this.wrestling.getCurrentDay() : 0,
        };

        wrestlerA.tagTeamId = tagTeamId;
        wrestlerB.tagTeamId = tagTeamId;
        tagTeams.push(tagTeam);

        return tagTeam;
    }

    dissolveTagTeam(tagTeamId, wrestlers, tagTeams) {
var tagTeam = tagTeams.find(t => t.id === tagTeamId);
        if (!tagTeam) throw new Error('Tag team not found');
var wrestlerA = wrestlers.get(tagTeam.wrestlerIdA);
var wrestlerB = wrestlers.get(tagTeam.wrestlerIdB);

        if (wrestlerA) wrestlerA.tagTeamId = null;
        if (wrestlerB) wrestlerB.tagTeamId = null;
var idx = tagTeams.indexOf(tagTeam);
        if (idx !== -1) tagTeams.splice(idx, 1);

        return true;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // HAPPINESS & MORALE
    // ════════════════════════════════════════════════════════════════════════════

    adjustHappiness(wrestler, change, reason) {
        if (!wrestler) return;
        wrestler.happiness = Math.min(100, Math.max(0, wrestler.happiness + change));
    }

    adjustMorale(wrestler, change, reason) {
        if (!wrestler) return;
        wrestler.morale = Math.min(100, Math.max(0, wrestler.morale + change));
    }

    shouldRequestRelease(wrestler) {
        return wrestler.happiness < 20;
    }

    canWrestle(wrestler) {
        if (!wrestler) return false;
        if (wrestler.isRetired) return false;
        if (wrestler.isInjured) return false;
        if (wrestler.happiness < 20) return false;
        return true;
    }

    getRivalryIntensity(wrestler, rivalId) {
        if (!wrestler || !wrestler.rivalries) return 0;
var r = wrestler.rivalries.find((x) => x.targetId === rivalId);
        return r ? r.intensity || 0 : 0;
    }

    setRivalryIntensity(wrestler, rivalId, intensity) {
        if (!wrestler) return;
        if (!wrestler.rivalries) wrestler.rivalries = [];
var r = wrestler.rivalries.find((x) => x.targetId === rivalId);
        if (!r) {
            r = { targetId: rivalId, intensity: 0, type: "Ongoing", startedDay: 0 };
            wrestler.rivalries.push(r);
        }
        r.intensity = Math.max(0, Math.min(100, Number(intensity || 0)));
        if (r.intensity >= 70) r.type = "Heated";
        else if (r.intensity >= 40) r.type = "Rivalry";
        else r.type = "Ongoing";
    }

    // ════════════════════════════════════════════════════════════════════════════
    // INDIVIDUAL FANS
    // ════════════════════════════════════════════════════════════════════════════

    adjustPersonalFans(wrestler, change) {
        if (!wrestler) return 0;
        wrestler.personalFans = Math.max(0, wrestler.personalFans + change);
        wrestler.fansGainedTotal = Math.max(0, (wrestler.fansGainedTotal || 0) + Math.max(0, change));
        return wrestler.personalFans;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // MOVES & FINISHERS
    // ════════════════════════════════════════════════════════════════════════════

    setSignatureMove(wrestler, move) {
        wrestler.signatureMove = { ...move };
    }

    setFinisherMove(wrestler, move) {
        wrestler.finisherMove = { ...move };
    }

    addMoveToSet(wrestler, move) {
        if (!wrestler.moveSet) wrestler.moveSet = [];
        wrestler.moveSet.push({ ...move });
    }

    setMoveSet(wrestler, moveSet) {
        wrestler.moveSet = moveSet.map(m => ({ ...m }));
    }

    // ════════════════════════════════════════════════════════════════════════════
    // TRAINING
    // ════════════════════════════════════════════════════════════════════════════

    trainWrestler(wrestlerId, attribute, nation, gymLevel = 0) {
var wrestler = this.wrestling.wrestlers.get(wrestlerId);
        if (!wrestler) throw new Error('Wrestler not found');
        if (wrestler.isRetired) throw new Error('Wrestler is retired');
var validAttrs = ['strength', 'agility', 'endurance', 'charisma'];
        if (!validAttrs.includes(attribute)) throw new Error('Invalid attribute for wrestling');
var currentValue = wrestler[attribute] || 0;
var potential = wrestler.potential || 50;
        if (currentValue >= potential) throw new Error('Wrestler has reached potential in this attribute');
var cost = 50000 * Math.pow(1.2, Math.floor(currentValue / 10));
var actualCost = Math.floor(cost * (1 - gymLevel * 0.05));

        if (nation.money < actualCost) throw new Error('Insufficient nation funds');

        nation.money -= actualCost;
var gain = 1 + Math.floor(gymLevel * 0.5);
        wrestler[attribute] = Math.min(potential, currentValue + gain);

        return { cost: actualCost, gain, newValue: wrestler[attribute], gymLevel };
    }

    changeFeaturedMatch(wrestler, matchType, stipulation) {
        if (!this.matchTypes.includes(matchType)) throw new Error('Invalid match type');
        if (!this.stipulations.includes(stipulation)) throw new Error('Invalid stipulation');
        wrestler.featuredMatch = { matchType, stipulation };
    }

    // ════════════════════════════════════════════════════════════════════════════
    // CONTRACTS
    // ════════════════════════════════════════════════════════════════════════════

    extendContract(wrestler, weeks, nation) {
        if (wrestler.isRetired) throw new Error('Wrestler is retired');
        if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) throw new Error('Contract must be 1-52 weeks');
var costPerWeek = wrestler.salary;
var totalCost = costPerWeek * weeks;
        if (nation.money < totalCost) throw new Error('Insufficient nation funds');

        nation.money -= totalCost;
        wrestler.contractWeeksRemaining += weeks;

        return { cost: totalCost, newWeeksRemaining: wrestler.contractWeeksRemaining };
    }

    decrementContracts(wrestlers) {
var expired = [];
        for (const [id, wrestler] of wrestlers) {
            if (wrestler.isRetired) continue;
            wrestler.contractWeeksRemaining = Math.max(0, wrestler.contractWeeksRemaining - 1);
            if (wrestler.contractWeeksRemaining <= 0 && !wrestler.isRetired) {
                expired.push(wrestler);
            }
        }
        return expired;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // INJURIES (wrestling-adapted, weeks-based)
    // ════════════════════════════════════════════════════════════════════════════

    calculateInjuryRisk(wrestler, stipulation, consecutiveMatches) {
var endurance = wrestler.endurance || 50;
var age = wrestler.age || 25;
var ageModifier = age > 35 ? 0.15 : age > 30 ? 0.10 : age > 25 ? 0.05 : 0;
var stipulationRisk = {
            '1fall': 0.0,
            '2of3falls': 0.05,
            'insanity': 0.15,
            'ladder': 0.10,
            'table': 0.10,
            'cage': 0.15,
            'deathmatch': 0.30,
            'firstblood': 0.15,
            'lastmanstanding': 0.15,
            'ironman': 0.10,
            'submissiononly': 0.08,
            'knockout': 0.15,
            'nocountout': 0.05,
            'nodq': 0.10,
        }[stipulation] || 0.05;
var fatigueModifier = consecutiveMatches * 0.02;
var enduranceReduction = endurance * 0.001;
var risk = ageModifier + stipulationRisk + fatigueModifier - enduranceReduction;
        if (wrestler.injuries && wrestler.injuries.length > 0) risk += 0.05;

        return Math.max(0, Math.min(1, risk));
    }

    determineInjurySeverity(riskScore) {
        if (riskScore < 0.20) return 0; // No injury
        if (riskScore < 0.40) return 1; // Minor - 0 weeks
        if (riskScore < 0.55) return 2; // Mild - 1 week
        if (riskScore < 0.75) return 3; // Moderate - 2-3 weeks
        if (riskScore < 0.90) return 4; // Major - 4-8 weeks
        return 5; // Career ending
    }

    inflictInjury(wrestler, matchId, stipulation, consecutiveMatches) {
        if (wrestler.isInjured || wrestler.isRetired) return false;
var riskScore = this.calculateInjuryRisk(wrestler, stipulation, consecutiveMatches);
var severity = this.determineInjurySeverity(riskScore);

        if (severity === 0) return false;
var injuryTypes = {
            1: 'Minor Strain',
            2: 'Sprained Ankle',
            3: 'Concussion',
            4: 'Torn ACL',
            5: 'Career Ending Injury',
        };
var weeksOutMap = { 1: 0, 2: 1, 3: Math.floor(2 + Math.random() * 2), 4: Math.floor(4 + Math.random() * 5), 5: 999 };
var weeksOut = weeksOutMap[severity];
var injuryType = injuryTypes[severity] || 'Unknown Injury';
var medicalCenterLevel = 0; // Would come from arena, passed separately if needed
var actualWeeks = weeksOut;
        if (actualWeeks > 0 && medicalCenterLevel > 0) {
            actualWeeks = Math.max(1, Math.floor(actualWeeks * (1 - medicalCenterLevel * 0.1)));
        }

        if (severity === 5) {
            wrestler.isRetired = true;
            wrestler.isInjured = false;
            actualWeeks = 999;
        } else if (severity === 1) {
            // Minor injury - no time missed, not flagged as injured for gameplay
            wrestler.isInjured = false;
            wrestler.injuryWeeksLeft = 0;
            wrestler.injuryType = injuryType;
        } else {
            wrestler.isInjured = true;
            wrestler.injuryWeeksLeft = actualWeeks;
            wrestler.injuryType = injuryType;
        }

        wrestler.injuries.push({
            type: injuryType,
            severity,
            weeksOut: actualWeeks,
            date: this.wrestling.getCurrentDay ? this.wrestling.getCurrentDay() : 0,
            matchId,
        });

        return {
            injured: true,
            type: injuryType,
            severity,
            weeksOut: actualWeeks,
            riskScore,
        };
    }

    healInjuries(wrestlers, medicalCenterLevel = 0) {
var returned = [];
        for (const [id, wrestler] of wrestlers) {
            if (!wrestler.isInjured) continue;
            if (wrestler.injuryWeeksLeft > 0 && wrestler.injuryWeeksLeft !== 999) {
                wrestler.injuryWeeksLeft--;
                if (wrestler.injuryWeeksLeft <= 0) {
                    wrestler.isInjured = false;
                    wrestler.injuryWeeksLeft = 0;
                    wrestler.injuryType = null;
                    returned.push(wrestler);
                }
            }
        }
        return returned;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // RETIREMENT
    // ════════════════════════════════════════════════════════════════════════════

    checkRetirement(wrestler) {
        if (wrestler.isRetired) return false;
var retirementChance = {
            teen: 0,
            youngAdult: 0,
            adult: 0.001,
            middleAged: 0.005,
            older: 0.02,
        }[wrestler.demographic] || 0;

        if (wrestler.demographic === 'older' && (wrestler.matchesWrestled || 0) > 50) {
            retirementChance += 0.01;
        }

        if (Math.random() < retirementChance) {
            wrestler.isRetired = true;
            return true;
        }
        return false;
    }

    // ════════════════════════════════════════════════════════════════════════════
    // UTILITY
    // ════════════════════════════════════════════════════════════════════════════

    calculateRating(wrestler) {
var avgStat = (wrestler.strength + wrestler.agility + wrestler.endurance + wrestler.charisma) / 4;
var moraleFactor = wrestler.morale / 100;
var happinessFactor = wrestler.happiness / 100;
        return avgStat * moraleFactor * happinessFactor;
    }

    isWrestlerAvailable(wrestler) {
        return this.canWrestle(wrestler);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = WrestlerSystem;
} else if (typeof window !== 'undefined') {
    window.WrestlerSystem = WrestlerSystem;
}

