const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");
const tgt = "throw new Error('Insufficient funds. Cost: \r\n";
const idx = s.indexOf(tgt);
if (idx < 0) { console.log("not found"); process.exit(0); }
// Find where the broken statement ends (at next non-empty line)
let endIdx = idx + tgt.length;
// Skip blank lines
while (endIdx < s.length && (s[endIdx] === "\r" || s[endIdx] === "\n")) endIdx++;
// Read the next content to understand what follows
const after = s.slice(endIdx, endIdx + 80);
console.log("After broken line:", JSON.stringify(after));
// The broken throw should be replaced with the full correct body
// Everything from the if(nationMoney < cost) block through the throw should become:
const throwStart = s.lastIndexOf("if (nationMoney < cost) {", idx);
const beforeThrow = s.slice(0, throwStart);
const afterBroken = s.slice(endIdx);
const fixedBlock = "if (nationMoney < cost) {\r\n            throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        }\r\n\r\n        // Deduct cost\r\n        nation.money -= cost;\r\n\r\n        // Regenerate goals\r\n        this.generateGoalsForPeriod(period);\r\n        if (this.completedGoalIds[period]) this.completedGoalIds[period].clear();\r\n        this.completionBonusAwarded[period] = false;\r\n\r\n        // Increment refresh count\r\n        this.refreshCounts[period].count = periodData.count + 1;\r\n\r\n        return { success: true, cost };\r\n    }\r\n";
s = beforeThrow + fixedBlock + afterBroken;
fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Fixed. Lines:", s.split("\n").length);
