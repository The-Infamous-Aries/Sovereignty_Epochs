global.window = global;
global.document = { getElementById: () => null };
const fs = require("fs");
const code = fs.readFileSync("ui/components/modals/nation-modals.js", "utf8").replace(/"use strict";/, "");
try { (0, eval)(code); } catch (e) { console.log("LOAD ERROR:", e.message, e.stack.split("\n")[1]); }
console.log("NationModals type:", typeof global.NationModals);
if (global.NationModals) console.log("keys:", Object.keys(global.NationModals).join(","));
