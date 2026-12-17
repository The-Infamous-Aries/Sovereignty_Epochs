const fs = require("fs");
let s = fs.readFileSync("systems/XP/xp-goals-system.js", "utf8");

// Find all broken instances of the throw line
const brokenSig = "throw new Error('Insufficient funds. Cost: \r\n";
const locs = [];
let pos = 0;
while ((pos = s.indexOf(brokenSig, pos)) !== -1) { locs.push(pos); pos++; }
console.log("Broken throw occurrences:", locs.length, "at chars:", locs);

// For each broken instance, find the surrounding refreshGoals method and remove it
// We need to find the full method (from start of refreshGoals to its closing brace)
// and either replace it or remove it, keeping only the one correct copy

// Strategy: find ALL refreshGoals method starts
const methodSig = "    refreshGoals(period)";
const methodLocs = [];
pos = 0;
while ((pos = s.indexOf(methodSig, pos)) !== -1) { methodLocs.push(pos); pos++; }
console.log("refreshGoals method declarations:", methodLocs.length, "at:", methodLocs);

// If there's more than one, keep only the last one (which should be the fixed version)
// and remove all others
if (methodLocs.length > 1) {
  // Find the last one
  const lastMethodStart = methodLocs[methodLocs.length - 1];
  // Remove all but the last
  for (let i = methodLocs.length - 2; i >= 0; i--) {
    const ms = methodLocs[i];
    // Find the method end: the next method start or section header after ms
    let me = methodLocs[i+1] - 1;
    // Back up to skip whitespace and comments before the next method
    while (me > ms && (s[me] === "\r" || s[me] === "\n" || s[me] === " ")) me--;
    me++; // include the newline before next method
    // But actually we need to find the closing brace of this method
    // The method body ends at the next '    }' at the same indentation level
    // Count braces to find the matching closing
    let braceDepth = 0;
    let j = ms;
    let foundClose = -1;
    while (j < s.length && j < ms + 5000) {
      if (s[j] === "{") braceDepth++;
      else if (s[j] === "}") { braceDepth--; if (braceDepth === 0) { foundClose = j; break; } }
      j++;
    }
    if (foundClose > 0) {
      // Find the end of the closing line
      const closeLine = s.indexOf("\r\n", foundClose) + 2;
      // Remove from start of this method to end of closing line
      // Find the start including any preceding comments
      let realStart = ms;
      while (realStart > 2 && s[realStart-1] !== "}") {
        // Check for comment/doc block before the method
        const prevNewline = s.lastIndexOf("\r\n", realStart - 1);
        if (prevNewline >= 0) {
          const prevLine = s.slice(prevNewline, realStart).trim();
          if (prevLine === "" || prevLine.startsWith("//") || prevLine.startsWith("*") || prevLine.startsWith("/*") || prevLine.startsWith("/**")) {
            realStart = prevNewline;
          } else break;
        } else break;
      }
      s = s.slice(0, realStart) + s.slice(closeLine);
      console.log("Removed duplicate refreshGoals at", ms, "to", closeLine);
      break; // only remove one at a time, re-check
    }
  }
}

fs.writeFileSync("systems/XP/xp-goals-system.js", s, "utf8");
console.log("Done. Lines:", s.split("\n").length);
