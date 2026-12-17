const fs = require("fs");
let src = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");
const orig = src;

// 1. Add getNextResetInstant before class
const classMark = "class XPGoalsSystem {";
if (!src.includes("function getNextResetInstant")) {
  const fn = `\nfunction getNextResetInstant(period, since) {\n    var d = new Date(since != null ? since : Date.now());\n    if (period === "daily") {\n        return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);\n    }\n    if (period === "weekly") {\n        var dow = d.getUTCDay();\n        var dtm = dow === 1 ? 7 : (8 - dow) % 7;\n        return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + dtm);\n    }\n    if (period === "monthly") {\n        return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);\n    }\n    return (since != null ? since : Date.now()) + 86400000;\n}\n\n`;
  src = src.replace(classMark, fn + classMark);
  console.log("1. Added getNextResetInstant");
}

// 2. Add _player/_nation/lastReset and remove bindEvents call
const bindCallOld = "        // ── Bind events ──\n        this.bindEvents();";
const bindCallNew = "        // ── Injected refs ──\n        this._player = null;\n        this._nation = null;\n\n        // ── Shared UTC reset tracking ──\n        this.lastReset = { daily: 0, weekly: 0, monthly: 0 };\n        // bindEvents() removed — resets driven by World.advance()";
if (src.includes(bindCallOld)) { src = src.replace(bindCallOld, bindCallNew); console.log("2. Added _player/_nation/lastReset"); }

// 3. Remove bindEvents() method body
const beStart = "\n    bindEvents() {";
const beEnd   = "        this.isInitialized = true;\n        this.generateAllGoals();\n    }\n";
if (src.includes(beStart) && src.includes(beEnd)) {
  const s = src.indexOf(beStart);
  const e = src.indexOf(beEnd, s) + beEnd.length;
  src = src.slice(0,s) + "\n    // bindEvents() removed: resets now driven by checkPeriodResets()\n" + src.slice(e);
  console.log("3. Removed bindEvents() method");
}

// 4. Add setRefs after setEquipmentSystem
const setEqBlock = "    setEquipmentSystem(equipmentSystem) {\n        this.equipmentSystem = equipmentSystem;\n    }";
if (src.includes(setEqBlock) && !src.includes("setRefs(player")) {
  src = src.replace(setEqBlock, setEqBlock + "\n\n    setRefs(player, nation) {\n        this._player = player;\n        this._nation = nation;\n    }");
  console.log("4. Added setRefs()");
}

// 5. Replace _global.Player reads
const gpPat = /var player = _global\.Player \|\| \(typeof globalThis !== 'undefined' \? globalThis\.Player : undefined\);/g;
const gnPat = /var nation = _global\.Nation \|\| \(typeof globalThis !== 'undefined' \? globalThis\.Nation : undefined\);/g;
const pc = (src.match(gpPat)||[]).length;
const nc = (src.match(gnPat)||[]).length;
src = src.replace(gpPat, "var player = this._player;");
src = src.replace(gnPat, "var nation = this._nation;");
console.log("5. Replaced " + pc + " player + " + nc + " nation global reads");

// 6. Remove EventBus emits (multi-line pattern)
let ebCount = 0;
// Match: var _ebN = ...; if (_ebN) _ebN.emit(...);  (possibly multiline)
const ebRe = /\s*var _eb\d+ = _global\.EventBus;[^\n]*\n[^\n]*if \(_eb\d+\)[^\n]*\n[^}]*\}\);/g;
src = src.replace(ebRe, () => { ebCount++; return ""; });
// Also single-line forms
const ebRe2 = /\s*var _eb\d+ = _global\.EventBus; if \(_eb\d+\) _eb\d+\.emit\([^;]+\);/g;
src = src.replace(ebRe2, () => { ebCount++; return ""; });
console.log("6. Removed " + ebCount + " EventBus emits");

// 7. Fix _getExpiryTime
const etStart = "    _getExpiryTime(period, now) {";
if (src.includes(etStart)) {
  const s = src.indexOf(etStart);
  const e = src.indexOf("\n    }", s) + "\n    }".length;
  src = src.slice(0,s) + "    _getExpiryTime(period, now) {\n        return getNextResetInstant(period, now);\n    }" + src.slice(e);
  console.log("7. Fixed _getExpiryTime");
}

// 8. Fix !== 7
const ne7 = /if \(completedCount !== 7\)/g;
const c8 = (src.match(ne7)||[]).length;
src = src.replace(ne7, "if (completedCount < 7)");
console.log("8. Fixed " + c8 + " '!== 7' -> '< 7'");

// 9. Fix refreshGoals
const insuf = "return { success: false, reason: `Insufficient funds. Cost: $${cost.toLocaleString()}, Have: $${nationMoney.toLocaleString()}` };";
if (src.includes(insuf)) {
  src = src.replace(insuf, "throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());");
  console.log("9a. refreshGoals now throws on insufficient funds");
}
src = src.replace("        this.refreshCounts[period] = periodData.count + 1;", "        this.refreshCounts[period].count = periodData.count + 1;");
// Add clears after generateGoalsForPeriod (in refreshGoals context)
src = src.replace(
  "        this.generateGoalsForPeriod(period);\n\n        // Increment refresh count",
  "        this.generateGoalsForPeriod(period);\n        if (this.completedGoalIds[period]) this.completedGoalIds[period].clear();\n        this.completionBonusAwarded[period] = false;\n\n        // Increment refresh count"
);
console.log("9b. refreshGoals clears added");

// 10. Add lastReset to serialize
src = src.replace(
  "            treatyCooldowns: this.treatyCooldowns || {},\n        };",
  "            treatyCooldowns: this.treatyCooldowns || {},\n            lastReset: this.lastReset,\n        };"
);
console.log("10. Added lastReset to serialize()");

// 11. Update deserialize
src = src.replace(
  "        if (data.treatyCooldowns) system.treatyCooldowns = data.treatyCooldowns;\n        return system;",
  "        if (data.treatyCooldowns) system.treatyCooldowns = data.treatyCooldowns;\n        if (data.lastReset) system.lastReset = data.lastReset;\n        return system;"
);
console.log("11. Updated deserialize()");

// 12. Remove browser singleton
const singletonOld = "if (typeof window !== 'undefined') {\n    _global.XPGoalsSystem = new XPGoalsSystem();\n}";
if (src.includes(singletonOld)) {
  src = src.replace(singletonOld, "// Client singleton removed: goals are served from the view payload");
  console.log("12. Removed browser singleton");
}

// 13. Add getNextResetInstant to exports
src = src.replace(
  "if (typeof module !== 'undefined' && module.exports) {\n    module.exports = XPGoalsSystem;\n}",
  "if (typeof module !== 'undefined' && module.exports) {\n    module.exports = XPGoalsSystem;\n    module.exports.getNextResetInstant = getNextResetInstant;\n}"
);
console.log("13. Added getNextResetInstant to exports");

// 14. Add new methods before SERIALIZATION section
const serMark = "    // ═══════════════════════════════════════════════════════════════════════════════════\n    // SERIALIZATION";
const newMethods = `
    // ═════════════════════════════════════════════════
    // PERIOD RESETS
    // ═════════════════════════════════════════════════

    checkPeriodResets(now) {
        var periods = ["daily", "weekly", "monthly"];
        var sk = { daily: "dailyStreak", weekly: "weeklyStreak", monthly: "monthlyStreak" };
        for (var i = 0; i < periods.length; i++) {
            var period = periods[i];
            var last = this.lastReset[period] != null ? this.lastReset[period] : 0;
            var next = getNextResetInstant(period, last);
            if (now >= next) {
                var cc = this.completedGoalIds[period] ? this.completedGoalIds[period].size : 0;
                if (cc < 7) { this[sk[period]] = 0; }
                this.completedGoalIds[period] = new Set();
                this.completionBonusAwarded[period] = false;
                if (this.refreshCounts[period]) this.refreshCounts[period].count = 0;
                else this.refreshCounts[period] = { count: 0 };
                this.lastReset[period] = next;
                this.generateGoalsForPeriod(period);
            }
        }
    }

    // ═════════════════════════════════════════════════
    // CLAIM ACTIONS
    // ═════════════════════════════════════════════════

    claimGoal(goalId, period) {
        var goals = this.goals[period];
        if (!goals) throw new Error("Invalid period: " + period);
        var goal = null;
        for (var i = 0; i < goals.length; i++) { if (goals[i].id === goalId) { goal = goals[i]; break; } }
        if (!goal) throw new Error("Goal not found: " + goalId);
        if (!goal.completed) throw new Error("Goal not yet completed");
        if (goal.claimed) throw new Error("Goal already claimed");
        if (this._player) this._player._awardExperience(goal.xpReward, "Goal: " + goal.title);
        if (this.playerXP) this.playerXP.totalXP = (this.playerXP.totalXP || 0) + goal.xpReward;
        goal.claimed = true;
        return goal.xpReward;
    }

    claimPeriodBonus(period) {
        if (!["daily","weekly","monthly"].includes(period)) throw new Error("Invalid period: " + period);
        var cc = this.completedGoalIds[period] ? this.completedGoalIds[period].size : 0;
        if (cc < 7) throw new Error("Need at least 7 completed goals (have " + cc + ")");
        if (this.completionBonusAwarded[period]) throw new Error("Period bonus already claimed for " + period);
        var ba = { daily: 500, weekly: 2500, monthly: 10000 };
        var bonusXP = ba[period] || 0;
        var sk = { daily: "dailyStreak", weekly: "weeklyStreak", monthly: "monthlyStreak" };
        var streak = this[sk[period]] || 0;
        var totalXP = bonusXP + bonusXP * streak;
        if (this._player) this._player._awardExperience(totalXP, "Period bonus: " + period);
        if (this.playerXP) this.playerXP.totalXP = (this.playerXP.totalXP || 0) + totalXP;
        this.completionBonusAwarded[period] = true;
        this[sk[period]] = streak + 1;
        var cg = 0;
        var n = this._nation;
        if (n) {
            if (period === "daily") cg = this._grantChests(n, "chest1", this[sk[period]]);
            else if (period === "weekly") cg = this._grantChests(n, "chest2", this[sk[period]]);
            else if (period === "monthly") cg = this._grantMonthlyChestStack();
        }
        return { xpAwarded: totalXP, chestsGranted: cg };
    }

    _grantChests(nation, chestKey, count) {
        if (!nation || count <= 0) return 0;
        nation.equipment = nation.equipment || {};
        nation.equipment.chests = nation.equipment.chests || {};
        if (this.equipmentSystem) {
            for (var i = 0; i < count; i++) this.equipmentSystem.grantChest(nation, chestKey);
        } else {
            nation.equipment.chests[chestKey] = (nation.equipment.chests[chestKey] || 0) + count;
        }
        return count;
    }

`;
if (src.includes(serMark)) {
  src = src.replace(serMark, newMethods + serMark);
  console.log("14. Added checkPeriodResets / claimGoal / claimPeriodBonus / _grantChests");
} else {
  console.log("14. FAILED: serialization marker not found");
}

fs.writeFileSync("systems/XP/xp-goals-system.js", src, "utf8");
console.log("Done. File size:", src.length);
