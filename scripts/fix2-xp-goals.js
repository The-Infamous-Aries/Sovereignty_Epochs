"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");
const nl = "\r\n";

// Step A: Remove duplicate SERIALIZATION sections (keep first, remove 2nd+3rd)
// Find the SECOND occurrence of the section header
const marker = "// SERIALIZATION";
const first  = s.indexOf(marker);
const second = s.indexOf(marker, first + marker.length);
if (second > first) {
    const exportSig = "if (typeof module !== \"undefined\" && module.exports)";
    const exportIdx = s.lastIndexOf(exportSig);
    if (exportIdx > second) {
        s = s.slice(0, second - 100) + s.slice(exportIdx);
        console.log("A. Removed duplicate SERIALIZATION sections");
    }
}

// Step B: Remove bindEvents() call from constructor
const bcOld = "        // \u2500\u2500 Bind events \u2500\u2500\r\n        this.bindEvents();";
if (s.includes(bcOld)) {
    s = s.replace(bcOld, "        // bindEvents() removed \u2014 use checkPeriodResets() instead");
    console.log("B. Removed bindEvents() call");
}

// Step C: Remove bindEvents() method definition
const bmStart = "\r\n    bindEvents() {";
if (s.includes(bmStart)) {
    const si = s.indexOf(bmStart);
    const ei = s.indexOf("\r\n    }", si) + "\r\n    }".length;
    s = s.slice(0, si) + "\r\n    // bindEvents() removed\r\n" + s.slice(ei);
    console.log("C. Removed bindEvents() method");
}

// Step D: Add _player/_nation/lastReset to constructor (after loginStreak)
const lsEnd = "            totalLoginXPEarned: 0, // Total XP earned from logins this session\r\n        };";
const extraState = "\r\n\r\n        // \u2500\u2500 Injected player/nation refs \u2500\u2500\r\n        this._player = null;\r\n        this._nation = null;\r\n\r\n        // \u2500\u2500 Shared UTC reset tracking \u2500\u2500\r\n        this.lastReset = { daily: 0, weekly: 0, monthly: 0 };";
if (s.includes(lsEnd) && !s.includes("this._player = null")) {
    s = s.replace(lsEnd, lsEnd + extraState);
    console.log("D. Added _player/_nation/lastReset to constructor");
} else {
    console.log("D. Skipped: already present:", s.includes("this._player = null"));
}

// Step E: Add setRefs() after setEquipmentSystem()
const seOld = "    setEquipmentSystem(equipmentSystem) {\r\n        this.equipmentSystem = equipmentSystem;\r\n    }";
const seNew = seOld + "\r\n\r\n    setRefs(player, nation) {\r\n        this._player = player;\r\n        this._nation = nation;\r\n    }";
if (s.includes(seOld) && !s.includes("setRefs(player")) {
    s = s.replace(seOld, seNew);
    console.log("E. Added setRefs()");
} else {
    console.log("E. Skipped: setRefs already present:", s.includes("setRefs(player"));
}

// Step F: Remove browser singleton
const bsOld = "if (typeof window !== \"undefined\") {\r\n    _global.XPGoalsSystem = new XPGoalsSystem();\r\n}";
if (s.includes(bsOld)) {
    s = s.replace(bsOld, "// Client singleton removed: goals are served from the view payload");
    console.log("F. Removed browser singleton");
}

// Step G: Add new methods before the SERIALIZATION section
const serMark = "// SERIALIZATION\r\n    // ══";
if (s.includes(serMark) && !s.includes("claimGoal(goalId")) {
    const idx = s.indexOf(serMark);
    const methodSrc = "checkPeriodResets(now) {\r\n        var periods = [\"daily\", \"weekly\", \"monthly\"];\r\n        var sk = { daily: \"dailyStreak\", weekly: \"weeklyStreak\", monthly: \"monthlyStreak\" };\r\n        for (var i = 0; i < periods.length; i++) {\r\n            var period = periods[i];\r\n            var last = this.lastReset[period] != null ? this.lastReset[period] : 0;\r\n            var next = getNextResetInstant(period, last);\r\n            if (now >= next) {\r\n                var cc = this.completedGoalIds[period] ? this.completedGoalIds[period].size : 0;\r\n                if (cc < 7) { this[sk[period]] = 0; }\r\n                this.completedGoalIds[period] = new Set();\r\n                this.completionBonusAwarded[period] = false;\r\n                if (this.refreshCounts[period]) this.refreshCounts[period].count = 0;\r\n                else this.refreshCounts[period] = { count: 0 };\r\n                this.lastReset[period] = next;\r\n                this.generateGoalsForPeriod(period);\r\n            }\r\n        }\r\n    }\r\n\r\n    claimGoal(goalId, period) {\r\n        var goals = this.goals[period];\r\n        if (!goals) throw new Error(\"Invalid period: \" + period);\r\n        var goal = null;\r\n        for (var i = 0; i < goals.length; i++) { if (goals[i].id === goalId) { goal = goals[i]; break; } }\r\n        if (!goal) throw new Error(\"Goal not found: \" + goalId);\r\n        if (!goal.completed) throw new Error(\"Goal not yet completed\");\r\n        if (goal.claimed) throw new Error(\"Goal already claimed\");\r\n        if (this._player) this._player._awardExperience(goal.xpReward, \"Goal: \" + goal.title);\r\n        if (this.playerXP) this.playerXP.totalXP = (this.playerXP.totalXP || 0) + goal.xpReward;\r\n        goal.claimed = true;\r\n        return goal.xpReward;\r\n    }\r\n\r\n    claimPeriodBonus(period) {\r\n        if ([\"daily\",\"weekly\",\"monthly\"].indexOf(period) === -1) throw new Error(\"Invalid period: \" + period);\r\n        var cc = this.completedGoalIds[period] ? this.completedGoalIds[period].size : 0;\r\n        if (cc < 7) throw new Error(\"Need at least 7 completed goals (have \" + cc + \")\");\r\n        if (this.completionBonusAwarded[period]) throw new Error(\"Period bonus already claimed for \" + period);\r\n        var ba = { daily: 500, weekly: 2500, monthly: 10000 };\r\n        var bonusXP = ba[period] || 0;\r\n        var sk = { daily: \"dailyStreak\", weekly: \"weeklyStreak\", monthly: \"monthlyStreak\" };\r\n        var streak = this[sk[period]] || 0;\r\n        var totalXP = bonusXP + bonusXP * streak;\r\n        if (this._player) this._player._awardExperience(totalXP, \"Period bonus: \" + period);\r\n        if (this.playerXP) this.playerXP.totalXP = (this.playerXP.totalXP || 0) + totalXP;\r\n        this.completionBonusAwarded[period] = true;\r\n        this[sk[period]] = streak + 1;\r\n        var cg = 0, n = this._nation;\r\n        if (n) {\r\n            if (period === \"daily\") cg = this._grantChests(n, \"chest1\", this[sk[period]]);\r\n            else if (period === \"weekly\") cg = this._grantChests(n, \"chest2\", this[sk[period]]);\r\n            else if (period === \"monthly\") cg = this._grantMonthlyChestStack();\r\n        }\r\n        return { xpAwarded: totalXP, chestsGranted: cg };\r\n    }\r\n\r\n    _grantChests(nation, chestKey, count) {\r\n        if (!nation || count <= 0) return 0;\r\n        nation.equipment = nation.equipment || {};\r\n        nation.equipment.chests = nation.equipment.chests || {};\r\n        if (this.equipmentSystem) {\r\n            for (var i = 0; i < count; i++) this.equipmentSystem.grantChest(nation, chestKey);\r\n        } else {\r\n            nation.equipment.chests[chestKey] = (nation.equipment.chests[chestKey] || 0) + count;\r\n        }\r\n        return count;\r\n    }\r\n\r\n    // ═══════════════════════\r\n    // ";
    s = s.slice(0, idx) + methodSrc + s.slice(idx);
    console.log("G. Added checkPeriodResets/claimGoal/claimPeriodBonus/_grantChests");
} else {
    console.log("G. Skipped: claimGoal already present:", s.includes("claimGoal(goalId"));
}

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done. Lines:", s.split("\n").length);
