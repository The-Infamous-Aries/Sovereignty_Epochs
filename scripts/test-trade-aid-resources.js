// Integration test for resource-system & trade-aid-system wiring fixes.
// Run: node scripts/test-trade-aid-resources.js
"use strict";
const path = require("path");
const { ResourceSystem } = require(path.join(__dirname, "..", "systems", "Resource", "resource-system.js"));
const { TradeAidSystem } = require(path.join(__dirname, "..", "systems", "Resource", "trade-aid-system.js"));

// Relic existence stub used by _validateTradeResources
globalThis.RelicSystem = { getRelic: () => ({ id: "stub" }) };
globalThis.relicSystem = globalThis.RelicSystem;

const rs = new ResourceSystem();
const ta = new TradeAidSystem();
ta.initialize();

function makeNation(id, currency) {
    const n = {
        id,
        currency: currency || "usd",
        resources: rs.getDefaultNationResources(),
        relics: [],
    };
    // Real Nation aliases n.money <-> n.resources.money via a getter; mirror that
    // so both the trade-aid system (n.money) and resource lookups agree.
    n.money = n.resources.money;
    return n;
}

let pass = 0, fail = 0;
function assert(cond, msg) {
    if (cond) { pass++; console.log("  PASS:", msg); }
    else { fail++; console.log("  FAIL:", msg); }
}
function amt(n, key) { return rs.getResourceAmount(n, key); }

function freshWorld() {
    return {
        state: { relics: { activeRelics: [] }, day: 0, worldBank: {} },
        resourceSystem: rs,
        getCurrencyRate: () => 100,
        nation: (id) => ({ nation: nations[id] }),
    };
}
let world, nations;

function reset() {
    nations = { A: makeNation("A"), B: makeNation("B") };
    nations.A.money = 1_000_000; nations.A.resources.money = 1_000_000;
    nations.B.money = 1_000_000; nations.B.resources.money = 1_000_000;
    nations.A.resources.steel.raw = 100;
    nations.A.resources.food = 50;
    nations.B.resources.steel.manufactured = 20;
    nations.B.resources.water = 30;
    nations.A.relics = [{ relicId: "RX", acquiredAtDay: 0, weeksTotal: 3, weeksRemaining: 3 }];
    nations.B.relics = [{ relicId: "RY", acquiredAtDay: 0, weeksTotal: 7, weeksRemaining: 7 }];
    world = freshWorld();
    ta.slots = {};
}

console.log("\n=== TEST 1: Trade accept — resources flow to correct nations, no duplication ===");
reset();
let r1 = ta.proposeTrade(world, "A", "B",
    { money: 0, resources: { steel: { raw: 10 } } },
    { money: 0, resources: { water: 5 } });
assert(r1.success, "proposeTrade succeeds");
assert(amt(nations.A, "steel-raw") === 90, "A escrowed 10 steel-raw (90 left)");
assert(amt(nations.B, "water") === 30, "B water untouched at propose (30)");
let r1a = ta.respondToTrade(world, r1.slotId, "B", true);
assert(r1a.success, "B accepts trade");
assert(amt(nations.A, "steel-raw") === 90, "A steel-raw stays 90 (sent away)");
assert(amt(nations.A, "water") === 5, "A receives 5 water");
assert(amt(nations.B, "steel-raw") === 10, "B receives 10 steel-raw");
assert(amt(nations.B, "water") === 25, "B sent 5 water (25 left) — no duplication");

console.log("\n=== TEST 2: Trade accept — receiver can't pay → fails, no state change ===");
reset();
nations.B.resources.water = 2; // not enough to send 5
let r2 = ta.proposeTrade(world, "A", "B",
    { money: 0, resources: { steel: { raw: 10 } } },
    { money: 0, resources: { water: 5 } });
let r2a = ta.respondToTrade(world, r2.slotId, "B", true);
assert(!r2a.success, "accept fails when receiver lacks resources");
assert(amt(nations.A, "steel-raw") === 90, "A still escrowed (rollback) — 90");
assert(amt(nations.B, "water") === 2, "B water unchanged (2) — no leak");

console.log("\n=== TEST 3: Trade accept with money both ways (same currency) ===");
reset();
let r3 = ta.proposeTrade(world, "A", "B",
    { money: 1000, resources: { steel: { raw: 10 } } },
    { money: 500, resources: { water: 5 } });
let r3a = ta.respondToTrade(world, r3.slotId, "B", true);
assert(r3a.success, "accept succeeds");
assert(nations.A.money === 1_000_000 - 1000 + 500, "A money: -1000 sent +500 received");
assert(nations.B.money === 1_000_000 + 1000 - 500, "B money: +1000 received -500 sent");
assert(amt(nations.A, "water") === 5 && amt(nations.B, "steel-raw") === 10, "resources swapped");

console.log("\n=== TEST 4: Trade reject — escrow returned including relics ===");
reset();
let r4 = ta.proposeTrade(world, "A", "B",
    { money: 0, resources: { steel: { raw: 10 }, relics: { RX: 1 } } },
    { money: 0, resources: {} });
assert(r4.success, "propose with relic succeeds");
assert(nations.A.relics.length === 0, "A relic escrowed (removed) at propose");
let r4r = ta.respondToTrade(world, r4.slotId, "B", false);
assert(r4r.success, "B rejects");
assert(amt(nations.A, "steel-raw") === 100, "A steel-raw refunded (100)");
assert(nations.A.relics.length === 1 && nations.A.relics[0].relicId === "RX", "A relic refunded");
assert(nations.A.relics[0].weeksRemaining === 3, "relic weeksRemaining preserved (3) on refund");

console.log("\n=== TEST 5: Counter offer with relic exchange — timers preserved ===");
reset();
// A proposes: send RX, want RY
let r5 = ta.proposeTrade(world, "A", "B",
    { money: 0, resources: { relics: { RX: 1 } } },
    { money: 0, resources: { relics: { RY: 1 } } });
assert(r5.success, "propose relic trade");
assert(nations.A.relics.length === 0, "A escrowed RX");
// B counters: send RY, want RX (same terms — confirms counter path)
let r5c = ta.respondToTrade(world, r5.slotId, "B", false,
    { sending: { money: 0, resources: { relics: { RY: 1 } } },
      receiving: { money: 0, resources: { relics: { RX: 1 } } } });
assert(r5c.success, "B counters");
assert(nations.B.relics.length === 0, "B escrowed RY on counter");
assert(ta._findSlot(r5.slotId).status === "countered", "slot is countered");
// A accepts counter
let r5a = ta.respondToCounter(world, r5.slotId, "A", true);
assert(r5a.success, "A accepts counter");
assert(nations.A.relics.length === 1 && nations.A.relics[0].relicId === "RY", "A now holds RY");
assert(nations.A.relics[0].weeksRemaining === 7, "RY timer preserved (7)");
assert(nations.B.relics.length === 1 && nations.B.relics[0].relicId === "RX", "B now holds RX");
assert(nations.B.relics[0].weeksRemaining === 3, "RX timer preserved (3)");

console.log("\n=== TEST 6: Counter reject — both escrows returned ===");
reset();
let r6 = ta.proposeTrade(world, "A", "B",
    { money: 0, resources: { steel: { raw: 10 }, relics: { RX: 1 } } },
    { money: 0, resources: {} });
ta.respondToTrade(world, r6.slotId, "B", false,
    { sending: { money: 0, resources: { water: 5, relics: { RY: 1 } } },
      receiving: { money: 0, resources: {} } });
assert(nations.B.relics.length === 0, "B escrowed RY on counter");
assert(amt(nations.B, "water") === 25, "B escrowed 5 water (25 left)");
let r6r = ta.respondToCounter(world, r6.slotId, "A", false);
assert(r6r.success, "A rejects counter");
assert(amt(nations.A, "steel-raw") === 100, "A steel refunded (100)");
assert(nations.A.relics.length === 1 && nations.A.relics[0].relicId === "RX" && nations.A.relics[0].weeksRemaining === 3, "A RX refunded with timer");
assert(amt(nations.B, "water") === 30, "B water returned (30)");
assert(nations.B.relics.length === 1 && nations.B.relics[0].relicId === "RY" && nations.B.relics[0].weeksRemaining === 7, "B RY returned with timer");

console.log("\n=== TEST 7: Aid — resources to receiver, reject refunds ===");
reset();
let r7 = ta.proposeAid(world, "A", "B", { money: 1000, resources: { steel: { raw: 10 } } });
assert(r7.success, "proposeAid succeeds");
assert(amt(nations.A, "steel-raw") === 90 && nations.A.money === 999000, "A escrowed");
let r7a = ta.respondToAid(world, r7.slotId, "B", true);
assert(r7a.success, "B accepts aid");
assert(amt(nations.B, "steel-raw") === 10, "B receives 10 steel-raw");
assert(nations.B.money === 1_001_000, "B receives 1000 money");
assert(amt(nations.A, "steel-raw") === 90, "A doesn't get resources back on accept");

console.log("\n=== TEST 8: World Bank price — compound mineral key uses stage multiplier ===");
reset();
let g = rs.computeGlobalResources(Object.values(nations));
let priceRaw = rs.getWorldBankPrice("steel-raw", null, g, nations.A, { targets: { steel: 10000 }, totalNations: 2 });
let priceManu = rs.getWorldBankPrice("steel-manufactured", null, g, nations.A, { targets: { steel: 10000 }, totalNations: 2 });
let priceFood = rs.getWorldBankPrice("food", null, g, nations.A, { targets: { food: 10000 }, totalNations: 2 });
console.log("  steel-raw buyPrice:", priceRaw.buyPrice, " preTax:", priceRaw.preTaxPrice);
console.log("  steel-manufactured buyPrice:", priceManu.buyPrice, " preTax:", priceManu.preTaxPrice);
console.log("  food buyPrice:", priceFood.buyPrice, " preTax:", priceFood.preTaxPrice);
assert(priceRaw.preTaxPrice < 5, "steel-raw preTax near base 1 (not 50)");
assert(priceManu.preTaxPrice > priceRaw.preTaxPrice, "manufactured > raw (stage multiplier 16x)");
assert(priceFood.preTaxPrice > 10, "food preTax near base 50");

console.log("\n=== TEST 9: World Bank price — bare mineral + stage still works ===");
let priceRawBare = rs.getWorldBankPrice("steel", "raw", g, nations.A, { targets: { steel: 10000 }, totalNations: 2 });
assert(priceRawBare.preTaxPrice === priceRaw.preTaxPrice, "bare 'steel'+'raw' == compound 'steel-raw'");

console.log("\n=== TEST 10: World Bank price - non-allied nation (totalNations 0) no NaN ===");
let nNoAlly = { id: "Z", currency: "usd", allianceNations: [] };
let pNoAlly = rs.getWorldBankPrice("steel-raw", null, g, nNoAlly, { targets: { steel: 10000 } });
assert(Number.isFinite(pNoAlly.preTaxPrice) && Number.isFinite(pNoAlly.buyPrice), "non-allied nation price is finite (no NaN), preTax=" + pNoAlly.preTaxPrice);
assert(pNoAlly.preTaxPrice < 5, "non-allied steel-raw still mineral-priced (<5)");

console.log(`\n===== RESULTS: ${pass} passed, ${fail} failed =====`);
process.exit(fail > 0 ? 1 : 0);
