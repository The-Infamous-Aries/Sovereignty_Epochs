const path = "c:/Users/codyr/DiscordBots/Empire.2";
const { saveWorldBank, loadWorldBank } = require(path + "/core/data-persistence");
const { worldBankRecord } = require(path + "/server/world-currency");

// Mock world shaped like the real one
const world = {
  state: {
    day: 42,
    lottery: { pool: 12_500_000, tickets: { t1: { numbers: [1,2,3,4,5] } }, drawings: [], seeded10M: true },
    worldBank: {
      prices: { oil: 120 },
      targets: { oil: 100 },
      inventory: { oil: 5000 },
      globalResources: { steel: 900 },
      seeded: true,
      loanRate: 0.02,
      loans: [{ id: "L1", nationId: "n1", owed: 240000, rate: 0.2, status: "active" }],
      foodWaterPurchaseHistory: { day41: { wheat: 30 } },
      currencyRates: { aurel: 100000, mark: 99500, yen: 100800 },
      currencyHistory: { aurel: [{ day: 40, rate: 100000 }] },
      spending: { aurel: 2500 },
      dominance: { yen: 3 },
      investPressure: { mark: 1 },
      currencyRates100k: true
    }
  }
};

(async () => {
  let fails = 0;
  const check = (l, c) => { if (c) console.log("PASS:", l); else { fails++; console.log("FAIL:", l); } };

  const rec = worldBankRecord(world);
  console.log("record has dominance:", rec.dominance !== undefined, "| globalResources:", rec.globalResources !== undefined);

  try {
    await saveWorldBank(rec);
    console.log("PASS: saveWorldBank (no 'loans must be array' error)");
  } catch (e) {
    fails++;
    console.log("FAIL: saveWorldBank -", e.message);
  }

  const loaded = await loadWorldBank("world_bank");
  check("loaded record exists", !!loaded);
  check("loans round-trip", Array.isArray(loaded.loans) && loaded.loans.length === 1 && loaded.loans[0].owed === 240000);
  check("currencyRates round-trip", loaded.currencyRates && loaded.currencyRates.aurel === 100000);
  check("currencyHistory round-trip", loaded.currencyHistory && loaded.currencyHistory.aurel[0].day === 40);
  check("spending round-trip", loaded.spending && loaded.spending.aurel === 2500);
  check("dominance round-trip", loaded.dominance && loaded.dominance.yen === 3);
  check("investPressure round-trip", loaded.investPressure && loaded.investPressure.mark === 1);
  check("currencyRates100k round-trip", loaded.currencyRates100k === true);
  check("globalResources round-trip", loaded.globalResources && loaded.globalResources.steel === 900);
  check("lottery round-trip", loaded.lottery && loaded.lottery.pool === 12500000);
  check("prices round-trip", loaded.prices && loaded.prices.oil === 120);

  // repeat saves (the error fired on every turn)
  try {
    for (let i = 0; i < 3; i++) await saveWorldBank(worldBankRecord(world));
    console.log("PASS: 3 repeat saves OK");
  } catch (e) {
    fails++;
    console.log("FAIL: repeat saves -", e.message);
  }

  console.log(fails ? fails + " FAILURES" : "WORLDBANK ROUND-TRIP PASSED");
  process.exit(fails ? 1 : 0);
})();
