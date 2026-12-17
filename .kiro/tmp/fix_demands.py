with open("entities/Nation.js", "r", encoding="utf-8") as f:
    raw = f.read()

# ── 1. Extend demandTimer init with response windows + demanded keys ──
old_init = """        this.demandTimer = {
            governmentDaysRemaining: 0,
            religionDaysRemaining:   0,
            isDemandingGovernment:   false,
            isDemandingReligion:     false,
            currentGovernmentHint:   null,
            currentReligionHint:     null
        };"""

new_init = """        this.demandTimer = {
            governmentDaysRemaining: 0,
            religionDaysRemaining:   0,
            isDemandingGovernment:   false,
            isDemandingReligion:     false,
            currentGovernmentHint:   null,
            currentReligionHint:     null,
            demandedGovernment:      null,
            demandedReligion:        null,
            governmentResponseDaysRemaining: 0,
            religionResponseDaysRemaining:   0
        };"""

if old_init in raw:
    raw = raw.replace(old_init, new_init)
    print("demandTimer init extended")
else:
    print("ERROR: demandTimer init not found")

# ── 2. Rewrite checkDemands with hint generation + 7-day response window + unrest penalty ──
old_check = """    checkDemands() {
        const govLocked = this.projectEffects?.governmentApprovalLocked || false;
        const relLocked = this.projectEffects?.religionApprovalLocked || false;

        if (!govLocked && this.demandTimer.governmentDaysRemaining > 0) {
            this.demandTimer.governmentDaysRemaining--;
            if (this.demandTimer.governmentDaysRemaining <= 0 && !this.demandTimer.isDemandingGovernment) {
                this.demandTimer.isDemandingGovernment = true;
            }
        }

        if (!relLocked && this.demandTimer.religionDaysRemaining > 0) {
            this.demandTimer.religionDaysRemaining--;
            if (this.demandTimer.religionDaysRemaining <= 0 && !this.demandTimer.isDemandingReligion) {
                this.demandTimer.isDemandingReligion = true;
            }
        }
    }"""

new_check = """    // Pick a random government/religion other than the current one and derive
    // a hint from its hint list (server-side hint generation).
    _pickDemand(kind) {
        const sys = kind === 'government' ? (window.GovernmentSystem) : (window.ReligionSystem);
        const currentKey = kind === 'government' ? this.government : this.governmentType;
        const defs = sys && sys[kind === 'government' ? 'governments' : 'religions'];
        if (!defs) return { key: null, hint: null };
        const keys = Object.keys(defs).filter(k => k !== currentKey);
        if (keys.length === 0) return { key: null, hint: null };
        const key = keys[Math.floor(Math.random() * keys.length)];
        const hints = (defs[key] && defs[key].hints) || [];
        const hint = hints.length ? hints[Math.floor(Math.random() * hints.length)] : null;
        return { key, hint };
    }

    checkDemands() {
        const govLocked = this.projectEffects?.governmentApprovalLocked || false;
        const relLocked = this.projectEffects?.religionApprovalLocked || false;

        // Government: countdown phase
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
        if (this.demandTimer.isDemandingGovernment) {
            if (this.demandTimer.governmentResponseDaysRemaining > 0) {
                this.demandTimer.governmentResponseDaysRemaining--;
            }
            if (this.demandTimer.governmentResponseDaysRemaining <= 0) {
                // Demand ignored: population unrest
                this.demandTimer.isDemandingGovernment = false;
                this.demandTimer.currentGovernmentHint = null;
                this.demandTimer.demandedGovernment = null;
                this.demandTimer.governmentDaysRemaining = 30;
                this.demandTimer.governmentResponseDaysRemaining = 0;
                this.unrestPenalty = (this.unrestPenalty || 0) + 3;
                if (this.logActivity) {
                    this.logActivity('The population is angry - their government demand was ignored. Happiness suffers.');
                }
            }
        }

        // Religion: countdown phase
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
        if (this.demandTimer.isDemandingReligion) {
            if (this.demandTimer.religionResponseDaysRemaining > 0) {
                this.demandTimer.religionResponseDaysRemaining--;
            }
            if (this.demandTimer.religionResponseDaysRemaining <= 0) {
                this.demandTimer.isDemandingReligion = false;
                this.demandTimer.currentReligionHint = null;
                this.demandTimer.demandedReligion = null;
                this.demandTimer.religionDaysRemaining = 30;
                this.demandTimer.religionResponseDaysRemaining = 0;
                this.unrestPenalty = (this.unrestPenalty || 0) + 3;
                if (this.logActivity) {
                    this.logActivity('The population is disappointed - their religion demand was ignored. Happiness suffers.');
                }
            }
        }
    }"""

if old_check in raw:
    raw = raw.replace(old_check, new_check)
    print("checkDemands rewritten")
else:
    print("ERROR: checkDemands body not found")

with open("entities/Nation.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("Nation.js saved")
