with open("server/world-nation.js", "r", encoding="utf-8") as f:
    raw = f.read()

old = """  setGovernmentReligion(r, action, data) {
    const world = this.world;
    const n = r.nation;
    const key = this.choiceCheck(r, action, data);
    n[action] = key;"""

new = """  setGovernmentReligion(r, action, data) {
    const world = this.world;
    const n = r.nation;
    const key = this.choiceCheck(r, action, data);
    // Statue lock: once the corresponding statue project is built, changes are
    // locked until the matching Monument wonder is completed.
    const isGov = action === "government";
    const statueKey = isGov ? "governmentStatue" : "religiousStatue";
    const monumentKey = isGov ? "governmentMonument" : "religiousMonument";
    const locked = !!n.projects?.[statueKey] && !n.wonders?.[monumentKey];
    check(
      !locked,
      isGov
        ? "Government is locked by the Government Statue. Build the Government Monument wonder to unlock changes."
        : "Religion is locked by the Religious Statue. Build the Religious Monument wonder to unlock changes.",
    );
    // Cooldown: 14 turns between changes (7 with the matching Monument wonder).
    const changedDayKey = `${action}ChangedDay`;
    const last = n[changedDayKey];
    const cooldownDays = n.wonders?.[monumentKey] ? 7 : 14;
    if (last !== undefined) {
      const elapsed = world.state.day - last;
      check(
        elapsed >= cooldownDays,
        `${isGov ? "Government" : "Religion"} can only be changed once every ${cooldownDays} game turns (${cooldownDays - elapsed} remaining).`,
      );
    }
    n[action] = key;"""

if old in raw:
    raw = raw.replace(old, new)
    print("cooldown+lock enforcement added")
else:
    print("ERROR: setGovernmentReligion anchor not found")

# Also clear the hint and demanded key on change
old_reset = """    if (n.demandTimer) {
      n.demandTimer[`${action}DaysRemaining`] = 30;
      n.demandTimer[
        `isDemanding${action[0].toUpperCase() + action.slice(1)}`
      ] = false;
    }"""

new_reset = """    if (n.demandTimer) {
      n.demandTimer[`${action}DaysRemaining`] = 30;
      n.demandTimer[
        `isDemanding${action[0].toUpperCase() + action.slice(1)}`
      ] = false;
      n.demandTimer[
        `current${isGov ? "Government" : "Religion"}Hint`
      ] = null;
      n.demandTimer[
        `demanded${isGov ? "Government" : "Religion"}`
      ] = null;
      n.demandTimer[
        `${action}ResponseDaysRemaining`
      ] = 0;
    }"""

if old_reset in raw:
    raw = raw.replace(old_reset, new_reset)
    print("hint clearing on change added")
else:
    print("ERROR: demand reset anchor not found")

with open("server/world-nation.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("world-nation.js saved")
