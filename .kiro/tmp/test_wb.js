const { WorldBankDatabase } = require("c:/Users/codyr/DiscordBots/Empire.2/core/databases/worldbank-database");
const db = new WorldBankDatabase();

(async () => {
  try {
    await db.insert("world_bank", {
      id: "world_bank",
      prices: {},
      targets: {},
      inventory: {},
      globalResources: {},
      foodWaterPurchaseHistory: {},
      seeded: true,
      loanRate: 0.02,
      loans: [],
      lottery: { pool: 1000 },
      currencyRates: { aurel: 100000 },
      version: 1
    });
    console.log("INSERT OK");
  } catch (e) {
    console.log("INSERT FAILED:", e.message);
  }
  try {
    await db.update("world_bank", { loans: [] });
    console.log("UPDATE OK");
  } catch (e) {
    console.log("UPDATE FAILED:", e.message);
  }
  try {
    await db.update("world_bank", { loans: [{ id: "l1", owed: 100 }] });
    console.log("UPDATE with loan OK");
  } catch (e) {
    console.log("UPDATE with loan FAILED:", e.message);
  }
})();

