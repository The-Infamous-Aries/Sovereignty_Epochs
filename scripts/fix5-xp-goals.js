"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Find the broken throw line by scanning character by character
const target = "throw new Error('Insufficient funds. Cost: ";
const idx = s.indexOf(target);
if (idx > 0) {
  // Find the end of this broken statement (next line ending)
  const lineEnd = s.indexOf("\n", idx);
  const brokenStmt = s.slice(idx, lineEnd);
  console.log("Broken line:", JSON.stringify(brokenStmt));
  // Replace from idx to end of broken section
  // The broken section ends at the next line that has content (} on its own)
  const nextContent = s.indexOf("}", lineEnd);
  console.log("Next } at:", nextContent, "gap content:", JSON.stringify(s.slice(lineEnd, nextContent+1)));
  // Replace the entire broken block
  const fixedThrow = "throw new Error('Insufficient funds. Cost: $' + cost.toLocaleString() + ', Have: $' + nationMoney.toLocaleString());";
  s = s.slice(0, idx) + fixedThrow + "\r\n        }" + s.slice(nextContent + 1);
  console.log("Fixed");
} else {
  console.log("Target not found");
}

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done");
