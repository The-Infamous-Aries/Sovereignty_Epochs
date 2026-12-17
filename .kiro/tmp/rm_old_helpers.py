with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    mod = f.read()

old = """var MULTIPLIER_BONUS_KEYS = ['militaryStrength','happiness','gdp','populationGrowth',
  'militaryMorale','militaryGroundEfficiency','militaryAirEfficiency','militarySeaEfficiency'];
function formatBonusPct(key, val) {
  var label = humanizeBonus(key);
  if (MULTIPLIER_BONUS_KEYS.indexOf(key) >= 0) {
    var pct = Math.round((val - 1) * 100);
    return (pct >= 0 ? '+' : '') + pct + '% ' + label;
  }
  var pct2 = Math.round(val * 100);
  return (pct2 >= 0 ? '+' : '') + pct2 + '% ' + label;
}
function formatPenaltyPct(key, val) {
  var label = humanizeBonus(key);
  if (MULTIPLIER_BONUS_KEYS.indexOf(key) >= 0) {
    var pct = Math.round((1 - val) * 100);
    return '-' + pct + '% ' + label;
  }
  var pct2 = Math.round(val * 100);
  return '+' + pct2 + '% ' + label;
}

function govReligionModalContent(state, type) {"""

new = """function govReligionModalContent(state, type) {"""

count = mod.count(old)
print("old block occurrences:", count)
mod = mod.replace(old, new)

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(mod)
print("old helpers removed")
