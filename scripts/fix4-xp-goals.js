"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Find and fix the broken throw line
const brokenLine = "            throw new Error('Insufficient funds. Cost: \r\n        }";
const fixedThrow = "            throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());\r\n        }";
if (s.includes(brokenLine)) {
  s = s.replace(brokenLine, fixedThrow);
  console.log("Fixed broken throw line");
} else {
  // Try alternate - the error might be in different form
  const idx = s.indexOf("throw new Error('Insufficient funds. Cost: \r\n");
  if (idx > 0) {
    const lineEnd = s.indexOf("\r\n", idx);
    s = s.slice(0, idx) + "throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());" + s.slice(lineEnd);
    console.log("Fixed via indexOf");
  } else {
    console.log("Pattern not found, searching...");
    const throwIdx = s.indexOf("throw new Error('Insufficient");
    if (throwIdx > 0) console.log("throwIdx:", throwIdx, "context:", JSON.stringify(s.slice(throwIdx, throwIdx+80)));
  }
}

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done");
