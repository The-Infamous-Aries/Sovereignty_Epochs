const fs = require("fs");
const s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");
const tgt = "throw new Error('Insufficient";
const locs = [];
let i = 0;
while ((i = s.indexOf(tgt, i)) !== -1) { locs.push(i); i++; }
console.log("throw occurrences:", locs.length, "at:", locs);
locs.forEach(function(l) { console.log("context:", JSON.stringify(s.slice(l, l+120))); });
