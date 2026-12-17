// Smoke test: verifies the resource-system & trade-aid-system are correctly
// WIRED into the real World (instances, catalog, persistence shape, pricing,
// full register+trade end-to-end). Run: node scripts/test-world-wiring-smoke.js
"use strict";
const path = require("path");
const os = require("os");
const fs = require("fs");
const tmpFile = path.join(os.tmpdir(), `empire_smoke_${Date.now()}.json`);

const { World } = require(path.join(__dirname, "..", "server", "world.js"));
const { ResourceSystem } = require(path.join(__dirname, "..", "systems", "Resource", "resource-system.js"));
const { TradeAidSystem } = require(path.join(__dirname, "..", "systems", "Resource", "trade-aid-system.js"));

let pass = 0, fail = 0;
function assert(cond, msg) {
    if (cond) { pass++; console.log("  PASS:", msg); }
    else { fail++; console.log("  FAIL:", msg); }
}

const fixedNow = 1700000000000;
const world = new World({ file: tmpFile, now: () => fixedNow });

console.log("=== 1. System instances wired onto World ===");
assert(world.resourceSystem instanceof ResourceSystem, "world.resourceSystem is ResourceSystem");
assert(world.tradeAidSystem instanceof TradeAidSystem, "world.tradeAidSystem is TradeAidSystem");

console.log("=== 2. Catalog exposes the 37 staged resources ===");
const catalog = world.catalog();
assert(Array.isArray(catalog.resources), "catalog.resources is an array");
assert(catalog.resources.includes("steel-raw") && catalog.resources.includes("steel-manufactured"), "catalog includes steel stage compound keys");
assert(catalog.resources.includes("food") && catalog.resources.includes("water"), "catalog includes food & water");
assert(catalog.resources.length === 37, "catalog has 37 resources, got " + catalog.resources.length);

console.log("=== 3. Persistence shape — tradeAidSlots + globalResources present ===");
const snap = world.snapshot();
assert(snap && typeof snap.tradeAidSlots === "object", "snapshot() includes tradeAidSlots object");
assert(typeof snap.globalResources === "object", "snapshot() includes globalResources");
assert(snap.worldBank && typeof snap.worldBank.inventory === "object", "snapshot worldBank.inventory present");

console.log("=== 4. World Bank pricing through real world state (no NaN for non-allied) ===");
const g = world.state.globalResources;
const nationLike = { currency: "usd", allianceNations: [] };
const p = world.resourceSystem.getWorldBankPrice("steel-raw", null, g, nationLike, world.state.worldBank);
assert(Number.isFinite(p.preTaxPrice), "steel-raw preTax finite (no NaN): " + p.preTaxPrice);
assert(p.preTaxPrice < 5, "steel-raw mineral-priced (<5), not food/water base 50");
const pFood = world.resourceSystem.getWorldBankPrice("food", null, g, nationLike, world.state.worldBank);
assert(Number.isFinite(pFood.preTaxPrice) && pFood.preTaxPrice > 10, "food priced near base 50: " + pFood.preTaxPrice);

console.log("=== 5. Slot lifecycle helpers present & functional ===");
assert(typeof world.tradeAidSystem.proposeAid === "function", "proposeAid wired");
assert(typeof world.tradeAidSystem.proposeTrade === "function", "proposeTrade wired");
assert(typeof world.tradeAidSystem.respondToTrade === "function", "respondToTrade wired");
assert(typeof world.tradeAidSystem.respondToCounter === "function", "respondToCounter wired");
assert(typeof world.tradeAidSystem.processFalloffs === "function", "processFalloffs wired");
assert(world.tradeAidSystem.getAvailableSlotCount("nobody") === 5, "getAvailableSlotCount returns 5 for unknown nation");

console.log("=== 6. Resource system compound-key helpers ===");
const n = { resources: { steel: { raw: 5, manufactured: 0 }, food: 3 } };
assert(world.resourceSystem.getResourceAmount(n, "steel-raw") === 5, "getResourceAmount steel-raw");
assert(world.resourceSystem.getResourceAmount(n, "food") === 3, "getResourceAmount food");
assert(world.resourceSystem.parseCompoundKey("steel-manufactured").stage === "manufactured", "parseCompoundKey staged");
assert(world.resourceSystem.parseCompoundKey("food").stage === null, "parseCompoundKey flat");

console.log("=== 7. world-core.js diplomacy fix — refresh() no longer throws ===");
// Register two nations (requires refresh() to work, which needs the diplomacy fix)
const colors = Object.keys(world.base.colors);
const govKey = Object.keys(world.base.governments)[0];
const relKey = Object.keys(world.base.religions)[0];
const nd = (name) => ({ name, factionKey: colors[0], government: govKey, religion: relKey, currency: "usd", nationalPet: "none", nationalFood: "burger", nationalWater: "water" });
let idA, idB, regErr;
try { idA = world.register("testa", "hash", nd("Alpha")); } catch (e) { regErr = e.message; }
try { idB = world.register("testb", "hash", nd("Bravo")); } catch (e) { regErr = e.message; }
if (regErr) console.log("  register error:", regErr);
assert(!!idA && !!idB, "register() works with diplomacy fix applied");

console.log("=== 8. Full trade end-to-end through real World wiring ===");
if (idA && idB) {
    const nA = world.nation(idA).nation;
    const nB = world.nation(idB).nation;
    nA.resources.steel.raw = 100;
    nB.resources.water = 50;
    nA.money = 1_000_000; nB.money = 1_000_000;

    const slot = world.tradeAidSystem.proposeTrade(world, idA, idB,
        { money: 0, resources: { steel: { raw: 10 } } },
        { money: 0, resources: { water: 5 } });
    assert(slot.success, "proposeTrade through wired World succeeds");
    const accept = world.tradeAidSystem.respondToTrade(world, slot.slotId, idB, true);
    assert(accept.success, "respondToTrade accept succeeds");
    assert(world.resourceSystem.getResourceAmount(nA, "water") === 5, "A received 5 water");
    assert(world.resourceSystem.getResourceAmount(nB, "steel-raw") === 10, "B received 10 steel-raw");
    assert(world.resourceSystem.getResourceAmount(nB, "water") === 45, "B sent 5 water (45 left), no duplication");

    console.log("=== 9. processTurn() runs fully end-to-end ===");
    let turnOk = true, turnErr;
    try { world.processTurn(world.nation(idA)); } catch (e) { turnOk = false; turnErr = e.message; }
    if (!turnOk) console.log("  processTurn error:", turnErr);
    assert(turnOk, "processTurn() completes without error (processTemporaryEffects + calculateDailyMaintenanceCosts + checkDemands all defined)");
} else {
    console.log("  SKIP: nations not registered, skipping trade and turn tests");
    fail += 7; // count as failures
}

console.log(`\n===== SMOKE RESULTS: ${pass} passed, ${fail} failed =====`);
try { fs.unlinkSync(tmpFile); } catch (e) {}
process.exit(fail > 0 ? 1 : 0);
