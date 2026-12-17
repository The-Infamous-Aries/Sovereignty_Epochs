"use strict";
const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Find the export signature 
const expSig = "if (typeof module !== 'undefined' && module.exports) {";
const expIdx = s.indexOf(expSig);
console.log("Export at:", expIdx, "total length:", s.length);

// Everything after the closing of the class (after the last }) + exports is junk
// Find the class closing brace: last standalone } before the exports
let classClose = expIdx - 1;
while (classClose > 0 && s[classClose] !== "}") classClose--;
console.log("Class close at:", classClose, "char:", JSON.stringify(s.slice(classClose-2, classClose+5)));

// Good ending: everything up to and including the class closing brace
// + newline + exports
const goodTail = "\r\n\r\nif (typeof module !== 'undefined' && module.exports) {\r\n    module.exports = XPGoalsSystem;\r\n    module.exports.getNextResetInstant = getNextResetInstant;\r\n}\r\n";
s = s.slice(0, classClose + 1) + goodTail;

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done. Lines:", s.split("\n").length);
