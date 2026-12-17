const path = "c:/Users/codyr/DiscordBots/Empire.2";
const { saveNation, loadNation } = require(path + "/core/data-persistence");
(async () => {
  let fails = 0;
  try {
    await saveNation({
      id: "test-nation-xyz", serialize() {
        return {
          id: "test-nation-xyz", playerId: "p1", name: "Test", leader: "Rex",
          government: "liberalDemocracy", religion: "monotheism",
          territories: [], cities: [], treaties: [], wars: [], alliances: [],
          technologies: [], achievements: [], eventHistory: [],
          edictSynergies: [], discoveredSynergies: [], activeResourceBonuses: [],
          demandTimer: { governmentDaysRemaining: 30 }
        };
      }
    });
    console.log("PASS: nation save with array fields");
  } catch (e) {
    fails++;
    console.log("FAIL: nation save -", e.message);
  }
  const n = await loadNation("test-nation-xyz");
  if (n && Array.isArray(n.territories)) console.log("PASS: nation round-trip");
  else { fails++; console.log("FAIL: nation round-trip", n && typeof n.territories); }
  console.log(fails ? fails + " FAILURES" : "NATION DB TESTS PASSED");
  process.exit(fails ? 1 : 0);
})();

