# ── nation-tab.js: use response window for the demand countdown ──
with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    tab = f.read()

old_days = """var govDaysRemaining = n.demandTimer?.governmentDaysRemaining || 0;
var relDaysRemaining = n.demandTimer?.religionDaysRemaining || 0;"""
new_days = """var govDaysRemaining = n.demandTimer?.governmentResponseDaysRemaining || n.demandTimer?.governmentDaysRemaining || 0;
var relDaysRemaining = n.demandTimer?.religionResponseDaysRemaining || n.demandTimer?.religionDaysRemaining || 0;"""
if old_days in tab:
    tab = tab.replace(old_days, new_days)
    print("tab days fixed")
else:
    print("ERROR: tab days anchor not found")

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(tab)

# ── nation-modals.js: response window + demanded option highlight ──
with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    mod = f.read()

old_d = """var daysRemaining = isGov ? (n.demandTimer?.governmentDaysRemaining || 0) : (n.demandTimer?.religionDaysRemaining || 0);
var isDemanding = isGov ? n.demandTimer?.isDemandingGovernment : n.demandTimer?.isDemandingReligion;
var hint = isGov ? n.demandTimer?.currentGovernmentHint : n.demandTimer?.currentReligionHint;"""
new_d = """var daysRemaining = isGov
  ? (n.demandTimer?.governmentResponseDaysRemaining || 0)
  : (n.demandTimer?.religionResponseDaysRemaining || 0);
var isDemanding = isGov ? n.demandTimer?.isDemandingGovernment : n.demandTimer?.isDemandingReligion;
var hint = isGov ? n.demandTimer?.currentGovernmentHint : n.demandTimer?.currentReligionHint;
var demandedKey = isGov ? n.demandTimer?.demandedGovernment : n.demandTimer?.demandedReligion;
var demandedDef = demandedKey && defs && defs[demandedKey] ? defs[demandedKey] : null;"""
if old_d in mod:
    mod = mod.replace(old_d, new_d)
    print("modal demand vars fixed")
else:
    print("ERROR: modal demand vars not found")

# Add a demanded banner above the grid in the status area
old_status = """  if (isDemanding) {
    statusHtml = `<div class="govrel-demand"><strong>Public Demand:</strong> The people want a change!<br><em>${esc(hint || 'Change your ' + type)}</em><br><small>${Math.ceil(daysRemaining)} days to respond</small></div>`;
  } else if (cooldown > 0) {"""
new_status = """  if (isDemanding) {
    statusHtml = `<div class="govrel-demand"><strong>&#9888; Public Demand:</strong> The people want a change!<br><em>${esc(hint || 'Change your ' + type)}</em>${demandedDef ? '<br><small>The population favors <strong>' + esc(demandedDef.name) + '</strong></small>' : ''}<br><small>${Math.ceil(daysRemaining)} day${Math.ceil(daysRemaining) === 1 ? '' : 's'} to respond</small></div>`;
  } else if (cooldown > 0) {"""
if old_status in mod:
    mod = mod.replace(old_status, new_status)
    print("demand banner enriched")
else:
    print("ERROR: demand banner not found")

# Mark the demanded option in the option loop
old_opt_class = """    optionsHtml += `
      <div class="govrel-option ${key === current ? 'current' : ''}" data-key="${esc(key)}">"""
new_opt_class = """    optionsHtml += `
      <div class="govrel-option ${key === current ? 'current' : ''} ${isDemanding && key === demandedKey ? 'suggested' : ''}" data-key="${esc(key)}">"""
if old_opt_class in mod:
    mod = mod.replace(old_opt_class, new_opt_class)
    print("suggested class added")
else:
    print("ERROR: option class anchor not found")

# Add a "Favored" badge inside the option when suggested (append to icon area)
old_badge = """        ${key === current ? '<span class="govrel-badge">Current</span>' : ''}
      </div>`;"""
new_badge = """        ${isDemanding && key === demandedKey ? '<span class="govrel-favored-badge">&#9733; Favored</span>' : ''}
      </div>`;"""
if old_badge in mod:
    mod = mod.replace(old_badge, new_badge)
    print("favored badge added")
else:
    print("ERROR: badge anchor not found")

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(mod)
print("modals updated")
