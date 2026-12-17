with open("server/world.js", "r", encoding="utf-8") as f:
    raw = f.read()

old = """    if (n.projects.governmentStatue) {
      n.demandTimer.governmentDaysRemaining = 30;
      n.demandTimer.isDemandingGovernment = false;
    }
    // Resources removed
    if (n.projects.religiousStatue) {
      n.demandTimer.religionDaysRemaining = 30;
      n.demandTimer.isDemandingReligion = false;
    }"""

new = """    if (n.projects.governmentStatue) {
      n.demandTimer.governmentDaysRemaining = 30;
      n.demandTimer.isDemandingGovernment = false;
      n.demandTimer.currentGovernmentHint = null;
      n.demandTimer.demandedGovernment = null;
      n.demandTimer.governmentResponseDaysRemaining = 0;
    }
    // Resources removed
    if (n.projects.religiousStatue) {
      n.demandTimer.religionDaysRemaining = 30;
      n.demandTimer.isDemandingReligion = false;
      n.demandTimer.currentReligionHint = null;
      n.demandTimer.demandedReligion = null;
      n.demandTimer.religionResponseDaysRemaining = 0;
    }"""

if old in raw:
    raw = raw.replace(old, new)
    print("world.js statue suppression fixed")
else:
    print("ERROR: world.js anchor not found")

with open("server/world.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("world.js saved")
