# ── nation-tab.js: true cooldown from governmentChangedDay/religionChangedDay ──
with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    tab = f.read()

old_cd = """var govCooldown = n.wonderEffects?.governmentCooldown || 0;
var relCooldown = n.wonderEffects?.religionCooldown || 0;"""

new_cd = """// True cooldown: server enforces 14 turns between gov/religion changes
// (7 with the matching Monument wonder). Computed from the changed-day stamps.
var govCdDays = n.wonders?.governmentMonument ? 7 : 14;
var relCdDays = n.wonders?.religiousMonument ? 7 : 14;
var dayNow = state.day || 0;
var govCooldown = 0;
if (n.governmentChangedDay !== undefined && n.governmentChangedDay !== null) {
  govCooldown = Math.max(0, govCdDays - (dayNow - n.governmentChangedDay));
}
govCooldown = Math.max(govCooldown, n.wonderEffects?.governmentCooldown || 0);
var relCooldown = 0;
if (n.religionChangedDay !== undefined && n.religionChangedDay !== null) {
  relCooldown = Math.max(0, relCdDays - (dayNow - n.religionChangedDay));
}
relCooldown = Math.max(relCooldown, n.wonderEffects?.religionCooldown || 0);"""

if old_cd in tab:
    tab = tab.replace(old_cd, new_cd)
    print("tab cooldown computed")
else:
    print("ERROR: tab cooldown anchor not found")

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(tab)

# ── nation-modals.js: same computation ──
with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    mod = f.read()

old_mcd = """var cooldown = isGov ? (n.wonderEffects?.governmentCooldown || 0) : (n.wonderEffects?.religionCooldown || 0);"""

new_mcd = """// True cooldown (matches server enforcement in world-nation.js)
var cdDays = isGov
  ? (n.wonders?.governmentMonument ? 7 : 14)
  : (n.wonders?.religiousMonument ? 7 : 14);
var changedDayKey = isGov ? 'governmentChangedDay' : 'religionChangedDay';
var dayNow = state.day || 0;
var cooldown = 0;
if (n[changedDayKey] !== undefined && n[changedDayKey] !== null) {
  cooldown = Math.max(0, cdDays - (dayNow - n[changedDayKey]));
}
var wonderCd = isGov ? (n.wonderEffects?.governmentCooldown || 0) : (n.wonderEffects?.religionCooldown || 0);
cooldown = Math.max(cooldown, wonderCd);"""

if old_mcd in mod:
    mod = mod.replace(old_mcd, new_mcd)
    print("modal cooldown computed")
else:
    print("ERROR: modal cooldown anchor not found")

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(mod)
print("saved")
