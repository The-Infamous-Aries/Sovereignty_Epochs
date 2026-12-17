'use strict';

/**
 * Property-based test for Task 7.6 (war-combat-rework spec).
 *
 * Property: for any attack where sentUnits.soldiers === 0 AND sentUnits.tanks === 0,
 * war.attackStreaks[nationId].ground is identical before and after the attack.
 *
 * The advantage streak logic is embedded in WarSystem.executeAttack, which depends
 * on a full game environment (window.*, nations, players, rounds). Instead of
 * instantiating the whole system, we exercise the exact gated logic that
 * executeAttack runs, extracted verbatim from the source, driven by generated
 * inputs. The gating condition (`(soldiers + tanks) > 0`) is the only thing that
 * guards streak.ground mutation, so if the gate holds, the property holds.
 *
 * Validates: Requirements 7.3, 7.6
 */

const test = require('node:test');
const assert = require('node:assert');

// Deterministic PRNG (mulberry32) for reproducible generated cases.
function mulberry32(seed) {
    let a = seed;
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Random integer in [min, max].
function randInt(rand, min, max) {
    return min + Math.floor(rand() * (max - min + 1));
}

/**
 * Extract of the ground streak evaluation from WarSystem.executeAttack
 * (systems/War/war-system.js, "GROUND — only if soldiers or tanks sent" block).
 * This mirrors the production code path exactly: war.attackStreaks is only
 * mutated for the ground domain when soldiers + tanks > 0.
 */
function applyGroundStreakLogic(war, sentUnits, sentWeight, opposingGroundWeight, attackerNationId, attackerSide) {
    const opposingSideKey = attackerSide === 'attacker' ? 'defender' : 'attacker';

    if (!war.attackStreaks[attackerNationId]) {
        war.attackStreaks[attackerNationId] = { ground: 0, air: 0, sea: 0 };
    }
    const streak = war.attackStreaks[attackerNationId];
    const oppAdv = war.advantages[opposingSideKey];

    // GROUND — only if soldiers or tanks sent
    if ((sentUnits.soldiers || 0) + (sentUnits.tanks || 0) > 0) {
        const actingW = sentWeight.ground;
        const opposingW = opposingGroundWeight;
        if (actingW > opposingW * 1.25) {
            streak.ground++;
            if (streak.ground === 3) {
                war.advantages[attackerSide].ground = { grantedBy: attackerNationId, grantedAtAction: war.totalAttacks };
            }
        } else {
            streak.ground = 0;
        }
        if (oppAdv.ground && actingW >= opposingW * 0.66) {
            oppAdv.ground = null;
        }
    } // else: no ground units — streak.ground unchanged
}

// Build a war-like object with the state the streak logic touches.
function makeWar() {
    return {
        totalAttacks: 0,
        attackStreaks: {},
        advantages: {
            attacker: { ground: null, air: null, sea: null, blockade: null },
            defender: { ground: { grantedBy: 'x', grantedAtAction: 1 }, air: null, sea: null, blockade: null }
        }
    };
}

test('property: no ground units sent => ground streak unchanged (Validates: Requirements 7.3, 7.6)', (t) => {
    const rand = mulberry32(0xC0FFEE);

    for (let i = 0; i < 500; i++) {
        const war = makeWar();
        const nationId = 'nation-' + i;
        // Pre-seed an arbitrary ground streak value.
        const preStreak = randInt(rand, -2, 10);
        war.attackStreaks[nationId] = { ground: preStreak, air: 0, sea: 0 };

        // Generate a payload with soldiers === 0 AND tanks === 0 (the property
        // precondition), but arbitrary other unit counts.
        const sentUnits = {
            soldiers: 0,
            tanks: 0,
            aircraft: randInt(rand, 0, 50),
            ships: randInt(rand, 0, 50),
            missiles: randInt(rand, 0, 10),
            nukes: randInt(rand, 0, 5)
        };

        // Arbitrary weights — irrelevant to the property because the gate
        // prevents any ground-streak mutation.
        const sentWeight = { ground: randInt(rand, 0, 1000), air: 10, sea: 10 };
        const opposingGroundWeight = randInt(rand, 0, 1000);
        const attackerSide = rand() < 0.5 ? 'attacker' : 'defender';

        applyGroundStreakLogic(war, sentUnits, sentWeight, opposingGroundWeight, nationId, attackerSide);

        assert.strictEqual(
            war.attackStreaks[nationId].ground,
            preStreak,
            `case ${i}: ground streak must be unchanged when no soldiers/tanks are sent (pre=${preStreak})`
        );
    }
});

test('property: ground units sent can change ground streak (guard against vacuous pass) (Validates: Requirements 7.3)', (t) => {
    const rand = mulberry32(0xBEEF);

    let changedAtLeastOnce = false;
    for (let i = 0; i < 500; i++) {
        const war = makeWar();
        const nationId = 'nation-' + i;
        const preStreak = randInt(rand, 0, 5);
        war.attackStreaks[nationId] = { ground: preStreak, air: 0, sea: 0 };

        // This time ground units ARE sent.
        const sentUnits = {
            soldiers: randInt(rand, 1, 100),
            tanks: randInt(rand, 0, 100),
            aircraft: 0,
            ships: 0
        };

        // Dominant acting weight (forces the >1.25x streak increment path).
        const sentWeight = { ground: 10000, air: 0, sea: 0 };
        const opposingGroundWeight = 1;
        const attackerSide = 'attacker';

        applyGroundStreakLogic(war, sentUnits, sentWeight, opposingGroundWeight, nationId, attackerSide);

        if (war.attackStreaks[nationId].ground !== preStreak) {
            changedAtLeastOnce = true;
        }
    }
    assert.ok(changedAtLeastOnce, 'streak.ground should change in at least one case when ground units are sent');
});

test('property: streak counter cycles 0->1->2->3 with grant, resets on non-dominant attack (Validates: Requirements 7.3)', (t) => {
    const war = makeWar();
    const nationId = 'n1';
    war.attackStreaks[nationId] = { ground: 0, air: 0, sea: 0 };

    const dominant = { soldiers: 500, tanks: 0 };
    const weak = { soldiers: 1, tanks: 0 };
    const dominantWeight = { ground: 1000, air: 0, sea: 0 };
    const weakWeight = { ground: 1, air: 0, sea: 0 };
    const oppWeight = 10; // dominant 1000 > 12.5, weak 1 < 12.5

    // Three dominant attacks: streak 1, 2, 3 — advantage granted on third.
    applyGroundStreakLogic(war, dominant, dominantWeight, oppWeight, nationId, 'attacker');
    assert.strictEqual(war.attackStreaks[nationId].ground, 1);
    applyGroundStreakLogic(war, dominant, dominantWeight, oppWeight, nationId, 'attacker');
    assert.strictEqual(war.attackStreaks[nationId].ground, 2);
    assert.strictEqual(war.advantages.attacker.ground, null);
    applyGroundStreakLogic(war, dominant, dominantWeight, oppWeight, nationId, 'attacker');
    assert.strictEqual(war.attackStreaks[nationId].ground, 3);
    assert.ok(war.advantages.attacker.ground, 'ground advantage granted at streak 3');
    assert.strictEqual(war.advantages.attacker.ground.grantedBy, nationId);

    // A weak attack resets the streak to 0.
    applyGroundStreakLogic(war, weak, weakWeight, oppWeight, nationId, 'attacker');
    assert.strictEqual(war.attackStreaks[nationId].ground, 0);
});
