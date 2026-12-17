const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// The file has valid code up through the exports block at line 1830
// Everything after that is garbage from the duplicate section
// Find the exports block and cut everything after it
const exportEnd = "    module.exports.getNextResetInstant = getNextResetInstant;\r\n}\r\n";
const idx = s.indexOf(exportEnd);
if (idx > 0) {
  s = s.slice(0, idx + exportEnd.length);
  console.log("Cut at exports end. Lines:", s.split("\n").length);
  fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
} else {
  console.log("Export end not found, trying alternate...");
  const alt = "    module.exports.getNextResetInstant = getNextResetInstant;\r\n}";
  const idx2 = s.indexOf(alt);
  if (idx2 > 0) {
    s = s.slice(0, idx2 + alt.length) + "\r\n";
    console.log("Cut at alternate. Lines:", s.split("\n").length);
    fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
  } else {
    console.log("FAILED: could not find export end");
  }
}
