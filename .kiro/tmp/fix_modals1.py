import re

with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    raw = f.read()

# ── 1. Add format helpers (shared logic with nation-tab.js) after humanizeBonus ──
anchor = """  return map[bonus] || bonus;
}

function govReligionModalContent(state, type) {"""

helpers = """  return map[bonus] || bonus;
}

var MULTIPLIER_BONUS_KEYS = ['militaryStrength','happiness','gdp','populationGrowth',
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

if anchor in raw:
    raw = raw.replace(anchor, helpers)
    print("Helpers inserted OK")
else:
    print("ERROR: helper anchor not found")

# ── 2. Fix the govReligionModalContent body: catalog guard + aligned cooldown ──
old_body = r"""function govReligionModalContent(state, type) {
var n = state.nation;
var catalog = state.catalog;
var isGov = type === 'government';
var current = isGov ? n.government : n.religion;
var defs = isGov ? catalog.governments : catalog.religions;
var def = defs?.[current];
var changeable = isGov
    ? (n.wonderEffects?.governmentChangeable && !n.projects?.governmentStatue) || (!n.projects?.governmentStatue)
    : (n.wonderEffects?.religionChangeable && !n.projects?.religiousStatue) || (!n.projects?.religiousStatue);
var cooldown = isGov ? (n.wonderEffects?.governmentCooldown || 0) : (n.wonderEffects?.religionCooldown || 0);
var daysRemaining = isGov ? (n.demandTimer?.governmentDaysRemaining || 0) : (n.demandTimer?.religionDaysRemaining || 0);
var isDemanding = isGov ? n.demandTimer?.isDemandingGovernment : n.demandTimer?.isDemandingReligion;
var hint = isGov ? n.demandTimer?.currentGovernmentHint : n.demandTimer?.currentReligionHint;
var lockedByStatue = isGov ? !!n.projects?.governmentStatue : !!n.projects?.religiousStatue;
var monumentUnlocked = isGov ? !!n.wonders?.governmentMonument : !!n.wonders?.religiousMonument;
var canChange = changeable && cooldown <= 0;
  if (lockedByStatue && !monumentUnlocked) canChange = false;"""

new_body = r"""function govReligionModalContent(state, type) {
var n = state.nation;
var catalog = state.catalog;
var isGov = type === 'government';
var current = isGov ? n.government : n.religion;
var defs = isGov ? catalog?.governments : catalog?.religions;
var def = (defs && defs[current]) || null;
// Guard: catalog not loaded yet (previously crashed here with
// "Cannot read properties of undefined (reading 'governments')")
if (!defs || !Object.keys(defs).length) {
  return `<form method="dialog" id="${type}-modal-form">
    <div class="modal-eyebrow">${isGov ? 'Government' : 'Religion'}</div>
    <h2 id="nation-dialog-title">Change ${isGov ? 'Government' : 'Religion'}</h2>
    <p class="muted">The game catalog is still loading. Please close this dialog and try again in a moment.</p>
    <div class="row dialog-actions"><button type="button" value="cancel">Close</button></div>
  </form>`;
}
var cooldown = isGov ? (n.wonderEffects?.governmentCooldown || 0) : (n.wonderEffects?.religionCooldown || 0);
var daysRemaining = isGov ? (n.demandTimer?.governmentDaysRemaining || 0) : (n.demandTimer?.religionDaysRemaining || 0);
var isDemanding = isGov ? n.demandTimer?.isDemandingGovernment : n.demandTimer?.isDemandingReligion;
var hint = isGov ? n.demandTimer?.currentGovernmentHint : n.demandTimer?.currentReligionHint;
var lockedByStatue = isGov ? !!n.projects?.governmentStatue : !!n.projects?.religiousStatue;
var monumentUnlocked = isGov ? !!n.wonders?.governmentMonument : !!n.wonders?.religiousMonument;
// Same logic as the nation tab cards
var canChange = (!lockedByStatue || monumentUnlocked) && cooldown <= 0;"""

if old_body in raw:
    raw = raw.replace(old_body, new_body)
    print("Modal body fixed OK")
else:
    print("ERROR: modal body anchor not found")

# ── 3. Fix option card bonus/penalty rendering ──
old_opt = r"""var defHint = d.hints && d.hints.length > 0 ? d.hints[0] : null;
var bonusesHtml = d.bonuses ? `<div class="govrel-bonuses">+${Object.entries(d.bonuses).map(([k, v]) => {
  var sign = v > 0 ? '+' : '';
  var pct = (v * 100).toFixed(0) + '%';
  return `${sign}${pct} ${humanizeBonus(k)}`;
}).join(', ')}</div>` : '';
var penaltiesHtml = d.penalties ? `<div class="govrel-penalties">-${Object.entries(d.penalties).map(([k, v]) => {
  var pct = (v * 100).toFixed(0) + '%';
  return `-${pct} ${humanizeBonus(k)}`;
}).join(', ')}</div>` : '';"""

new_opt = r"""var defHint = d.hints && d.hints.length > 0 ? d.hints[0] : null;
var bonusesHtml = d.bonuses && Object.keys(d.bonuses).length ? '<div class="govrel-bonuses">' + Object.entries(d.bonuses).map(function(pair){ return formatBonusPct(pair[0], pair[1]); }).join(' &bull; ') + '</div>' : '';
var penaltiesHtml = d.penalties && Object.keys(d.penalties).length ? '<div class="govrel-penalties">' + Object.entries(d.penalties).map(function(pair){ return formatPenaltyPct(pair[0], pair[1]); }).join(' &bull; ') + '</div>' : '';"""

if old_opt in raw:
    raw = raw.replace(old_opt, new_opt)
    print("Option card effects fixed OK")
else:
    print("ERROR: option card anchor not found")

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("Stage 1 modal fixes saved")
