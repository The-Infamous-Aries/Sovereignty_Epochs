"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Find ALL occurrences of broken throw lines
const target = "throw new Error('Insufficient funds. Cost: ";
let idx = 0;
let count = 0;
while ((idx = s.indexOf(target, idx)) !== -1) {
  // Check if the line is broken (doesn't end with );)
  const lineEnd = s.indexOf("\n", idx);
  const line = s.slice(idx, lineEnd).trim();
  if (!line.endsWith(");")) {
    console.log("Broken at pos", idx, ":", JSON.stringify(line.slice(0, 60)));
    // Find the closing } for this if block
    const nextClose = s.indexOf("}", lineEnd);
    s = s.slice(0, idx) +
        "throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        }" +
        s.slice(nextClose + 1);
    count++;
    // Don't advance idx past the fixed section
  } else {
    idx += target.length;
  }
}
console.log("Fixed", count, "broken throw lines");
fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done");
