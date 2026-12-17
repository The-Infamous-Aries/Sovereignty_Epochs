COST_KEYS = ["researchCost", "techCost", "landCost", "infraCost", "improvementCost",
             "landUpkeep", "infraUpkeep", "militaryUpkeep"]

new_helpers = """// Format gov/rel bonus & penalty values using the real data conventions:
//   BONUSES: stat keys are additive (gdp 0.10 = +10% GDP); cost/upkeep keys are
//            additive reductions (researchCost 0.10 = -10% research cost).
//   PENALTIES: stat keys are multipliers below 1 (militaryStrength 0.90 = -10%);
//            cost/upkeep keys are additive increases (militaryUpkeep 0.10 = +10% cost).
var COST_BONUS_KEYS = ['researchCost','techCost','landCost','infraCost','improvementCost',
  'landUpkeep','infraUpkeep','militaryUpkeep'];
var formatGovBonus = function(key, val) {
  var label = humanizeBonus(key);
  var pct = Math.round(val * 100);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    return '-' + pct + '% ' + label;
  }
  return '+' + pct + '% ' + label;
};
var formatGovPenalty = function(key, val) {
  var label = humanizeBonus(key);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    var pct2 = Math.round(val * 100);
    return '+' + pct2 + '% ' + label;
  }
  if (val < 1) {
    var pct = Math.round((1 - val) * 100);
    return '-' + pct + '% ' + label;
  }
  var pct3 = Math.round(val * 100);
  return '+' + pct3 + '% ' + label;
};"""

# ── nation-tab.js: replace the old helper block ──
with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    tab = f.read()

import re
start = tab.find("// Format a bonus/penalty value correctly.")
if start < 0:
    start = tab.find("var MULTIPLIER_BONUS_KEYS")
end_marker = "formatGovPenalty = function"
if start >= 0:
    # find the end of the formatGovPenalty function (the closing "};\n" after it)
    pend = tab.find(end_marker, start)
    close = tab.find("};", pend)
    close_end = close + 2
    tab = tab[:start] + new_helpers + tab[close_end:]
    print("tab helpers replaced")
else:
    print("ERROR: tab helpers not found")

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(tab)

# ── nation-modals.js: replace formatBonusPct/formatPenaltyPct ──
with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    mod = f.read()

mod_helpers = """// Format gov/rel bonus & penalty values using the real data conventions
// (see nation-tab.js formatGovBonus/formatGovPenalty for the encoding rules).
var COST_BONUS_KEYS = ['researchCost','techCost','landCost','infraCost','improvementCost',
  'landUpkeep','infraUpkeep','militaryUpkeep'];
function formatBonusPct(key, val) {
  var label = humanizeBonus(key);
  var pct = Math.round(val * 100);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    return '-' + pct + '% ' + label;
  }
  return '+' + pct + '% ' + label;
}
function formatPenaltyPct(key, val) {
  var label = humanizeBonus(key);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    var pct2 = Math.round(val * 100);
    return '+' + pct2 + '% ' + label;
  }
  if (val < 1) {
    var pct = Math.round((1 - val) * 100);
    return '-' + pct + '% ' + label;
  }
  var pct3 = Math.round(val * 100);
  return '+' + pct3 + '% ' + label;
}"""

mstart = mod.find("var MULTIPLIER_BONUS_KEYS")
if mstart >= 0:
    # find the end: the formatPenaltyPct function closing brace
    fpend = mod.find("function formatPenaltyPct", mstart)
    fclose = mod.find("}", mod.find("return '+' + pct3", fpend)) if "pct3" in mod[fpend:fpend+2000] else -1
    # safer: find the second "}\\n" after formatPenaltyPct's last return
    last_ret = mod.find("return '+' + pct3", fpend)
    fclose = mod.find("}", last_ret) + 1
    mod = mod[:mstart] + mod_helpers + mod[fclose:]
    print("modal helpers replaced")
else:
    print("ERROR: modal helpers not found")

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(mod)
print("done")
