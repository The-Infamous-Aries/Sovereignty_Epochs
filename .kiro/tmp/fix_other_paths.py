# sovereign-wheel: clear new fields
with open("systems/Casino/sovereign-wheel-system.js", "r", encoding="utf-8") as f:
    w = f.read()

w = w.replace("""        if (nation.demandTimer) {
            nation.demandTimer.religionDaysRemaining = 30;
            nation.demandTimer.isDemandingReligion = false;
            nation.demandTimer.currentReligionHint = null;
        }""", """        if (nation.demandTimer) {
            nation.demandTimer.religionDaysRemaining = 30;
            nation.demandTimer.isDemandingReligion = false;
            nation.demandTimer.currentReligionHint = null;
            nation.demandTimer.demandedReligion = null;
            nation.demandTimer.religionResponseDaysRemaining = 0;
        }""")

w = w.replace("""        if (nation.demandTimer) {
            nation.demandTimer.governmentDaysRemaining = 30;
            nation.demandTimer.isDemandingGovernment = false;
            nation.demandTimer.currentGovernmentHint = null;
        }""", """        if (nation.demandTimer) {
            nation.demandTimer.governmentDaysRemaining = 30;
            nation.demandTimer.isDemandingGovernment = false;
            nation.demandTimer.currentGovernmentHint = null;
            nation.demandTimer.demandedGovernment = null;
            nation.demandTimer.governmentResponseDaysRemaining = 0;
        }""")

with open("systems/Casino/sovereign-wheel-system.js", "w", encoding="utf-8") as f:
    f.write(w)
print("sovereign-wheel patched")

# nation-system: clear new fields
with open("systems/nation-system.js", "r", encoding="utf-8") as f:
    ns = f.read()

ns = ns.replace("""        nation.demandTimer.governmentDaysRemaining = 30;
        nation.demandTimer.isDemandingGovernment = false;
        nation.demandTimer.currentGovernmentHint = null;
""", """        nation.demandTimer.governmentDaysRemaining = 30;
        nation.demandTimer.isDemandingGovernment = false;
        nation.demandTimer.currentGovernmentHint = null;
        nation.demandTimer.demandedGovernment = null;
        nation.demandTimer.governmentResponseDaysRemaining = 0;
""")

ns = ns.replace("""        nation.demandTimer.religionDaysRemaining = 30;
        nation.demandTimer.isDemandingReligion = false;
        nation.demandTimer.currentReligionHint = null;
""", """        nation.demandTimer.religionDaysRemaining = 30;
        nation.demandTimer.isDemandingReligion = false;
        nation.demandTimer.currentReligionHint = null;
        nation.demandTimer.demandedReligion = null;
        nation.demandTimer.religionResponseDaysRemaining = 0;
""")

with open("systems/nation-system.js", "w", encoding="utf-8") as f:
    f.write(ns)
print("nation-system patched")
