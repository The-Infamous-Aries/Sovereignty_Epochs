"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Remove browser singleton (single-quote version)
const singletonA = "if (typeof window !== 'undefined') {\r\n    _global.XPGoalsSystem = new XPGoalsSystem();\r\n}";
if (s.includes(singletonA)) {
  s = s.replace(singletonA, "// Client singleton removed");
  console.log("Removed singleton");
} else {
  console.log("Singleton not found, checking double-quote version...");
  const singletonB = 'if (typeof window !== "undefined") {\r\n    _global.XPGoalsSystem = new XPGoalsSystem();\r\n}';
  if (s.includes(singletonB)) { s = s.replace(singletonB, "// Client singleton removed"); console.log("Removed (double-quote)"); }
}

// Remove 2nd+3rd SERIALIZATION duplicates
// All three are: positions 121914, 141459, 161001 (from previous check - may have shifted)
const ser1 = s.indexOf("// SERIALIZATION");
const ser2 = s.indexOf("// SERIALIZATION", ser1 + 20);
if (ser2 > ser1) {
  // Find the export line (last occurrence)
  const expLine = "if (typeof module !== 'undefined' && module.exports) {";
  const expIdx = s.lastIndexOf(expLine);
  if (expIdx > ser2) {
    // Find the boundary to cut: go backwards from ser2 to find a double newline
    let cutAt = ser2;
    while (cutAt > ser1 + 500 && s.slice(cutAt-2, cutAt) !== "\r\n") cutAt--;
    // Go back further to find the section separator (═══ line)
    while (cutAt > ser1 + 100 && !s.slice(cutAt, cutAt+8).includes("\u2550\u2550\u2550")) cutAt--;
    if (cutAt > ser1 + 100) cutAt -= 4; // back past the \r\n
    s = s.slice(0, cutAt) + "\r\n" + s.slice(expIdx - 2);
    console.log("Removed duplicate sections. Lines:", s.split("\n").length);
  }
}

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done.");
