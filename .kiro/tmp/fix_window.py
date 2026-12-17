with open("entities/Nation.js", "r", encoding="utf-8") as f:
    raw = f.read()

old_gov_win = """        // Government: countdown phase
        if (!govLocked && this.demandTimer.governmentDaysRemaining > 0) {
            this.demandTimer.governmentDaysRemaining--;
            if (this.demandTimer.governmentDaysRemaining <= 0 && !this.demandTimer.isDemandingGovernment) {
                const demand = this._pickDemand('government');
                this.demandTimer.isDemandingGovernment = true;
                this.demandTimer.demandedGovernment = demand.key;
                this.demandTimer.currentGovernmentHint = demand.hint;
                this.demandTimer.governmentResponseDaysRemaining = 7;
                if (this.logActivity) {
                    this.logActivity('The population demands a new government! ' + (demand.hint || ''));
                }
            }
        }

        // Government: response window phase (7 days to act)
        if (this.demandTimer.isDemandingGovernment) {"""

new_gov_win = """        // Government: countdown phase
        const wasDemandingGov = this.demandTimer.isDemandingGovernment;
        if (!govLocked && this.demandTimer.governmentDaysRemaining > 0) {
            this.demandTimer.governmentDaysRemaining--;
            if (this.demandTimer.governmentDaysRemaining <= 0 && !this.demandTimer.isDemandingGovernment) {
                const demand = this._pickDemand('government');
                this.demandTimer.isDemandingGovernment = true;
                this.demandTimer.demandedGovernment = demand.key;
                this.demandTimer.currentGovernmentHint = demand.hint;
                this.demandTimer.governmentResponseDaysRemaining = 7;
                if (this.logActivity) {
                    this.logActivity('The population demands a new government! ' + (demand.hint || ''));
                }
            }
        }

        // Government: response window phase (7 days to act, not counting the
        // trigger day itself)
        if (wasDemandingGov && this.demandTimer.isDemandingGovernment) {"""

if old_gov_win in raw:
    raw = raw.replace(old_gov_win, new_gov_win)
    print("gov window guard added")
else:
    print("ERROR: gov window not found")

old_rel_win = """        // Religion: countdown phase
        if (!relLocked && this.demandTimer.religionDaysRemaining > 0) {
            this.demandTimer.religionDaysRemaining--;
            if (this.demandTimer.religionDaysRemaining <= 0 && !this.demandTimer.isDemandingReligion) {
                const demand = this._pickDemand('religion');
                this.demandTimer.isDemandingReligion = true;
                this.demandTimer.demandedReligion = demand.key;
                this.demandTimer.currentReligionHint = demand.hint;
                this.demandTimer.religionResponseDaysRemaining = 7;
                if (this.logActivity) {
                    this.logActivity('The population demands a new state religion! ' + (demand.hint || ''));
                }
            }
        }

        // Religion: response window phase
        if (this.demandTimer.isDemandingReligion) {"""

new_rel_win = """        // Religion: countdown phase
        const wasDemandingRel = this.demandTimer.isDemandingReligion;
        if (!relLocked && this.demandTimer.religionDaysRemaining > 0) {
            this.demandTimer.religionDaysRemaining--;
            if (this.demandTimer.religionDaysRemaining <= 0 && !this.demandTimer.isDemandingReligion) {
                const demand = this._pickDemand('religion');
                this.demandTimer.isDemandingReligion = true;
                this.demandTimer.demandedReligion = demand.key;
                this.demandTimer.currentReligionHint = demand.hint;
                this.demandTimer.religionResponseDaysRemaining = 7;
                if (this.logActivity) {
                    this.logActivity('The population demands a new state religion! ' + (demand.hint || ''));
                }
            }
        }

        // Religion: response window phase
        if (wasDemandingRel && this.demandTimer.isDemandingReligion) {"""

if old_rel_win in raw:
    raw = raw.replace(old_rel_win, new_rel_win)
    print("rel window guard added")
else:
    print("ERROR: rel window not found")

with open("entities/Nation.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("saved")
