const fs = require("fs");
const lines = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8").split("\n");
for (let i = 1825; i < 1840; i++) {
  console.log("L" + (i+1) + ":", JSON.stringify(lines[i]));
}
