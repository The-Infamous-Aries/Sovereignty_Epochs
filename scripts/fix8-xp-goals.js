"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Fix refreshGoals — the body is truncated after the throw
// Find the truncated end:
const truncated = "            throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        };\r\n    }";
const fixedBody  = "            throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        }\r\n\r\n        // Deduct cost\r\n        nation.money -= cost;\r\n\r\n        // Regenerate goals\r\n        this.generateGoalsForPeriod(period);\r\n        if (this.completedGoalIds[period]) this.completedGoalIds[period].clear();\r\n        this.completionBonusAwarded[period] = false;\r\n\r\n        // Increment refresh count\r\n        this.refreshCounts[period].count = periodData.count + 1;\r\n\r\n        return { success: true, cost };\r\n    }";

if (s.includes(truncated)) {
  s = s.replace(truncated, fixedBody);
  console.log("Fixed refreshGoals body");
} else {
  console.log("Pattern not found, trying alternate...");
  // Try without the trailing }
  const t2 = "            throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        };";
  const idx = s.indexOf(t2);
  if (idx > 0) {
    const after = s.slice(idx + t2.length, idx + t2.length + 30);
    console.log("After truncated:", JSON.stringify(after));
    s = s.slice(0, idx) +
      "            throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        }\r\n\r\n        nation.money -= cost;\r\n        this.generateGoalsForPeriod(period);\r\n        if (this.completedGoalIds[period]) this.completedGoalIds[period].clear();\r\n        this.completionBonusAwarded[period] = false;\r\n        this.refreshCounts[period].count = periodData.count + 1;\r\n        return { success: true, cost };\r\n    }" +
      s.slice(idx + t2.length + 6); // skip the trailing "    }" if present
    console.log("Fixed via alternate");
  } else {
    console.log("FAILED");
  }
}

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done");
