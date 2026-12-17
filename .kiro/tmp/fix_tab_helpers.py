with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    tab = f.read()

anchor = "// Icon helper using Assets"
helpers = """// Format gov/rel bonus & penalty values using the real data conventions:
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
};

// Icon helper using Assets"""

if anchor in tab:
    tab = tab.replace(anchor, helpers, 1)
    print("helpers inserted into tab")
else:
    print("ERROR: icon helper anchor not found")

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(tab)
print("saved")
