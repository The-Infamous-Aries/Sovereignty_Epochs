const fs = require("fs");
const src = fs.readFileSync("entities/Nation.js", "utf8");

function extractMethod(name) {
  const start = src.search(new RegExp("\\n    " + name + "\\("));
  if (start < 0) throw new Error("not found: " + name);
  let i = src.indexOf("{", start), depth = 0, end = -1;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") { depth--; if (depth === 0) { end = j; break; } }
  }
  let body = src.substring(start, end + 1).trim();
  // "_pickDemand(kind) { ... }" -> "function (kind) { ... }"
  return body.replace(new RegExp("^" + name), "function");
}

const pickSrc = extractMethod("_pickDemand");
const checkSrc = extractMethod("checkDemands");

global.window = {
  GovernmentSystem: { governments: {
    a: { hints: ["hint-a1", "hint-a2"] },
    b: { hints: ["hint-b1"] },
    c: { hints: ["hint-c1"] }
  }},
  ReligionSystem: { religions: { x: { hints: ["hint-x1"] }, y: { hints: ["hint-y1"] } } }
};

const obj = {
  government: "a", religion: "x",
  demandTimer: {
    governmentDaysRemaining: 1, religionDaysRemaining: 20,
    isDemandingGovernment: false, isDemandingReligion: false,
    currentGovernmentHint: null, currentReligionHint: null,
    demandedGovernment: null, demandedReligion: null,
    governmentResponseDaysRemaining: 0, religionResponseDaysRemaining: 0
  },
  unrestPenalty: 0, activity: [],
  logActivity(t) { this.activity.push(t); }
};
obj._pickDemand = (new Function("return (" + pickSrc + ")"))();
const checkDemandsFn = (new Function("return (" + checkSrc + ")"))();
obj.checkDemands = checkDemandsFn;

let fails = 0;
function check(l, c) { if (c) console.log("PASS:", l); else { fails++; console.log("FAIL:", l); } }

obj.checkDemands();
check("demand triggered", obj.demandTimer.isDemandingGovernment === true);
check("hint set from demanded gov", typeof obj.demandTimer.currentGovernmentHint === "string" && obj.demandTimer.currentGovernmentHint.startsWith("hint-"));
check("demanded key is not current", ["b", "c"].includes(obj.demandTimer.demandedGovernment));
check("response window 7", obj.demandTimer.governmentResponseDaysRemaining === 7);
check("activity logged", obj.activity.some(a => a.includes("demands a new government")));

for (let i = 0; i < 6; i++) obj.checkDemands();
check("window decremented to 1", obj.demandTimer.governmentResponseDaysRemaining === 1);

obj.checkDemands();
check("demand cleared after window", obj.demandTimer.isDemandingGovernment === false);
check("hint cleared", obj.demandTimer.currentGovernmentHint === null);
check("demanded key cleared", obj.demandTimer.demandedGovernment === null);
check("timer reset to 30", obj.demandTimer.governmentDaysRemaining === 30);
check("unrest penalty applied", obj.unrestPenalty === 3);
check("unrest logged", obj.activity.some(a => a.includes("ignored")));

// religion demand path
obj.demandTimer.religionDaysRemaining = 1;
obj.checkDemands();
check("religion demand triggered", obj.demandTimer.isDemandingReligion === true);
check("religion hint from other religion", obj.demandTimer.currentReligionHint === "hint-y1");
check("religion demanded key y", obj.demandTimer.demandedReligion === "y");

// lock suppression: projectEffects.governmentApprovalLocked stops countdown
obj.demandTimer.governmentDaysRemaining = 5;
obj.projectEffects = { governmentApprovalLocked: true };
obj.demandTimer.isDemandingGovernment = false;
obj.checkDemands();
check("locked: no decrement", obj.demandTimer.governmentDaysRemaining === 5);

console.log(fails ? fails + " FAILURES" : "DEMAND SYSTEM TESTS PASSED");
process.exit(fails ? 1 : 0);

