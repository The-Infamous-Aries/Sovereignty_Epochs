<<<<<<< HEAD
"use strict";
const { randomUUID } = require("node:crypto");
const { saveWar } = require("../../core/data-persistence");
const { clone } = require("../rules");
const HOUR = 3600000;
const DAY = 86_400_000;
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}–${max} characters`,
  );
  return value.trim();
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}
function sum(obj) {
  return Object.values(obj).reduce((a, b) => a + b, 0);
}
/**
 * Unit deduction is exact:
 *   After calling deductUnits(n, units), for every unit type T:
 *     n.militaryUnits[T] === pre_attack_value[T] - units[T]
 *   world.core.removeUnits handles internal MilitaryUnit entity sync.
 *   This is called BEFORE any damage/interception resolution so the deduction
 *   is permanent regardless of outcome (intercepted missiles still consume
 *   inventory).
 *
 * Infra damage monotonic:
 *   sentUnitInfraDamage is applied independently to every target-side nation,
 *   so each nation's infra can only decrease (never increase) per attack,
 *   and is floored at 0.
 *
 * Infra formula equal per nation:
 *   The same formula value is subtracted from each target-side nation; the
 *   damage is NOT split between them.
 *
 * Missile/nuke inventory decremented by exactly sent qty regardless of
 *   interception:
 *   deductUnits runs first; the per-missile/per-nuke loops only affect
 *   statistics and happiness — NOT inventory.
 */
function deductUnits(world, n, units) {
  const types = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
  for (const type of types) {
    const qty = units[type] || 0;
    if (qty > 0) world.core.removeUnits(n, type, qty);
  }
}

/**
 * Conventional damage from a mix of sent units.
 * Missiles and nukes do NOT contribute here.
 */
function sentUnitConventionalDamage(units, attackSkill, morale, multipliers) {
  const conventional = (units.soldiers || 0) * 0.01
    + (units.tanks || 0) * 0.1
    + (units.aircraft || 0) * 0.3
    + (units.ships || 0) * 0.5;
  return Math.floor((attackSkill + conventional) * morale * multipliers);
}

/**
 * Per-nation infrastructure damage from sent units.
 * Applied identically to every nation on the opposing side.
 */
function sentUnitInfraDamage(units) {
  return (units.soldiers || 0) * 0.001
    + (units.tanks || 0) * 0.05
    + (units.aircraft || 0) * 0.1
    + (units.ships || 0) * 0.2;
}

// Properties:
// - R is always in [0, 1]
// - reducedDamage is in [0, incomingDamage]
// - pool values never go below 0
// - consumed quantity equals floor(pool[type] * R) for each type
// - attackerWeight = 0: returns incomingDamage unchanged (missiles/nukes-only attack)
function resolveCounterMode(w, defenderNationIds, incomingDamage, sentUnits) {
  // Compute attacker weight (conventional units only — missiles/nukes don't trigger counter)
  const attackerWeight = (sentUnits.soldiers || 0) * 0.01
    + (sentUnits.tanks || 0) * 0.1
    + (sentUnits.aircraft || 0) * 0.3
    + (sentUnits.ships || 0) * 0.5;

  if (attackerWeight === 0) return incomingDamage; // weapons-only attack; counter pool does not engage

  // Compute counter pool weight across all defending nations
  let counterWeight = 0;
  for (const nationId of defenderNationIds) {
    const pool = w.counterUnits?.[nationId] || {};
    counterWeight += (pool.soldiers || 0) * 0.01
      + (pool.tanks || 0) * 0.1
      + (pool.aircraft || 0) * 0.3
      + (pool.ships || 0) * 0.5;
  }

  if (counterWeight === 0) return incomingDamage; // no counter units; pass through

  const R = Math.min(1.0, counterWeight / attackerWeight);
  const reducedDamage = Math.floor(incomingDamage * (1 - R));

  // Consume counter units proportionally
  for (const nationId of defenderNationIds) {
    const pool = w.counterUnits?.[nationId];
    if (!pool) continue;
    for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
      const consumed = Math.floor((pool[type] || 0) * R);
      pool[type] = Math.max(0, (pool[type] || 0) - consumed);
    }
  }

  return reducedDamage;
}

// Property: any payload with sum < 1, negative values, or quantities
// exceeding stock is rejected with zero state changes.
function validateUnitsPayload(units, nation) {
  if (!units || typeof units !== "object") throw new Error("Units payload required");
  const types = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
  let total = 0;
  for (const type of types) {
    const qty = units[type] || 0;
    if (!Number.isSafeInteger(qty) || qty < 0)
      throw new Error(`Invalid quantity for ${type}`);
    if (qty > (nation.militaryUnits[type] || 0))
      throw new Error(`Insufficient ${type}`);
    total += qty;
  }
  if (total < 1) throw new Error("At least 1 unit must be sent");
}
function ensure(w) {
  w.sides ||= { attacker: [w.attacker], defender: [w.defender] };
  w.obligations ||= [];
  // War Advantages state (initialized for existing wars)
  if (!w.advantages) {
    w.advantages = {
      attacker: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 },
      defender: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 },
    };
  }
  if (!w.attackStreaks) w.attackStreaks = {};
  if (!w.sabotageStrikes) w.sabotageStrikes = { attacker: { missiles: 0, nukes: 0 }, defender: { missiles: 0, nukes: 0 } };
  if (!w.lossOfFaith) w.lossOfFaith = { attacker: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 }, defender: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 } };
  if (w.nextRoundAttrition === undefined) w.nextRoundAttrition = null;
  if (w.nextRoundFortification === undefined) w.nextRoundFortification = false;
  w.counterUnits ||= {};
  // Participant stats userStatuses for all participants
  if (w.participants) {
    for (const pid of w.participants) {
      if (!w.participantStats) w.participantStats = new Map();
      if (!w.participantStats.has(pid)) {
        w.participantStats.set(pid, {
          attacks: 0,
          damage: 0,
          roundDamage: 0,
          damageReceived: 0,
          criticalHits: 0,
          blocks: 0,
          parries: 0,
          unitsLost: {},
          unitsKilled: {},
          infraDestroyed: 0,
          infraReceived: 0,
          lootGained: 0,
          roundLootGained: 0,
          lootLost: 0,
          userStatuses: {
            tableTurner: false,
            damageLeader: false,
            scavenger: false,
          }
        });
      } else {
        const s = w.participantStats.get(pid);
        if (!s.userStatuses) {
          s.userStatuses = {
            tableTurner: false,
            damageLeader: false,
            scavenger: false,
          };
        }
        if (s.roundDamage === undefined) s.roundDamage = 0;
        if (s.roundLootGained === undefined) s.roundLootGained = 0;
      }
    }
  }
  return w;
}
function sideOf(w, id) {
  ensure(w);
  return w.sides.attacker.includes(id)
    ? "attacker"
    : w.sides.defender.includes(id)
      ? "defender"
      : null;
}
function opposing(w, id) {
  return w.sides[sideOf(w, id) === "attacker" ? "defender" : "attacker"];
}
function sidesDamage(w) {
  ensure(w);
  return Object.fromEntries(
    Object.entries(w.sides).map(([side, ids]) => [
      side,
      ids.reduce((sum, id) => sum + (w.damage[id] || 0), 0),
    ]),
  );
}
function joinReasons(world, w, id, side) {
  ensure(w);
  const n = world.nation(id).nation,
    reasons = [];
  if (!["attacker", "defender"].includes(side)) return ["Choose a war side"];
  if (w.status !== "preparing")
    reasons.push("The preparation window has ended");
  if (w.participants.includes(id))
    reasons.push("Already participating in this war");
  if (n.motionModifiers.peace)
    reasons.push("World peace enforcement is active");
  const enemies = w.sides[side === "attacker" ? "defender" : "attacker"];
  for (const enemy of enemies) {
    const other = world.nation(enemy).nation;
    if (other.motionModifiers.peace)
      reasons.push("World peace enforcement protects an opponent");
    if (n.allianceId && n.allianceId === other.allianceId)
      reasons.push("Cannot fight an alliance member");
    if (
      Object.values(world.state.treaties).some(
        (t) =>
          t.status === "active" &&
          t.type === "peace" &&
          [t.from, t.to].includes(id) &&
          [t.from, t.to].includes(enemy),
      )
    )
      reasons.push("A peace treaty prevents joining this side");
    if (
      Object.values(world.state.wars).some(
        (otherWar) =>
          otherWar.id !== w.id &&
          otherWar.status !== "ended" &&
          otherWar.participants.includes(id) &&
          otherWar.participants.includes(enemy),
      )
    )
      reasons.push("Already sharing another war with an opponent");
  }
  if (
    Object.values(world.state.wars).filter(
      (other) => other.status !== "ended" && sideOf(other, id) === side,
    ).length >=
    2 + (n.projects.commandCenter || 0)
  )
    reasons.push(
      `No ${side === "attacker" ? "offensive" : "defensive"} war slots`,
    );
  return reasons;
}
function invite(world, w) {
  ensure(w);
  for (const [side, principal] of [
    ["attacker", w.attacker],
    ["defender", w.defender],
  ])
    for (const t of Object.values(world.state.treaties)) {
      if (t.status !== "active" || ![t.from, t.to].includes(principal))
        continue;
      const partner = t.from === principal ? t.to : t.from;
      const applies =
        t.type === "extension" ||
        (t.type === "protectorate" && t.to === principal) ||
        (side === "attacker" &&
          ["mutualAggression", "optionalAggression"].includes(t.type)) ||
        (side === "defender" &&
          ["mutualDefense", "optionalDefense"].includes(t.type));
      if (!applies || w.sides[side].includes(partner)) continue;
      w.obligations.push({
        id: randomUUID(),
        treatyId: t.id,
        type: t.type,
        nation: partner,
        beneficiary: principal,
        side,
        mandatory: !t.type.startsWith("optional"),
        status: "pending",
        endsAt: w.endsAt,
        compensation: t.compensation || 0,
      });
    }
}
function settleDebt(world, obligation) {
  const payer = world.nation(obligation.nation).nation,
    recipient = world.nation(obligation.beneficiary).nation;
  const amount = Math.min(Math.max(0, payer.money), obligation.debt || 0);
  payer.money -= amount;
  recipient.money += amount;
  obligation.debt -= amount;
  obligation.paid = (obligation.paid || 0) + amount;
}
function fail(world, obligation, at, status = "declined") {
  if (obligation.status !== "pending") return;
  obligation.status = status;
  if (!obligation.mandatory) return;
  const def = world.base.treaties[obligation.type];
  const r = world.rules.get(obligation.nation);
  if (!r) return; // nation no longer exists — skip penalty
  const n = r.nation;
  n.diplomaticPenalties ||= [];
  n.diplomaticPenalties.push({
    obligation: obligation.id,
    happiness: Math.abs(def.failurePenalty?.happiness || 0),
    endsAt: at + (def.failurePenalty?.duration || 7) * HOUR,
  });
  if (def.failurePenalty?.compensation) {
    obligation.debt = obligation.compensation;
    settleDebt(world, obligation);
  }
}
function respond(world, id, data) {
  const w = world.state.wars[data.id];
  if (!w) throw Error("War not found");
  ensure(w);
  const obligation = w.obligations.find(
    (o) => o.id === data.obligation && o.nation === id,
  );
  if (
    w.status !== "preparing" ||
    !obligation ||
    obligation.status !== "pending" ||
    obligation.endsAt <= world.clock()
  )
    throw Error("No pending treaty call");
  if (data.accept !== true) {
    fail(world, obligation, world.clock());
    return;
  }
  const reasons = joinReasons(world, w, id, obligation.side);
  if (reasons.length) throw Error(reasons.join("; "));
  w.sides[obligation.side].push(id);
  w.participants.push(id);
  w.damage[id] = 0;
  for (const call of w.obligations.filter(
    (o) => o.nation === id && o.status === "pending",
  )) {
    if (call.side === obligation.side) call.status = "joined";
    else fail(world, call, world.clock(), "conflict");
  }
}
function joinWar(world, id, data) {
  const w = world.state.wars[data.id];
  if (!w) throw Error("War not found");
  ensure(w);
  const { side } = data;
  if (!["attacker", "defender"].includes(side))
    throw Error("Choose a war side");
  if (w.status !== "preparing") throw Error("The preparation window has ended");

  const n = world.nation(id).nation;
  if (!n.allianceId) throw Error("You are not in an alliance");

  const alliance = world.state.alliances[n.allianceId];
  if (!alliance) throw Error("Alliance not found");
  if (alliance.founder !== id) {
    const memberRoleId = alliance.members[id];
    const roles = world.base.allianceTemplates[alliance.government]?.roles || [];
    const role = roles.find((r) => r.id === memberRoleId);
    if (!role || !role.permissions?.includes("all"))
      throw Error("Only alliance government can join alliance wars");
  }

  const allianceMemberIds = Object.keys(alliance.members || {});

  for (const mid of allianceMemberIds) {
    if (w.participants.includes(mid))
      throw Error("Alliance already participating in this war");
  }

  for (const mid of allianceMemberIds) {
    const reasons = joinReasons(world, w, mid, side);
    if (reasons.length) throw Error(`Member ${mid}: ${reasons.join("; ")}`);
  }

  for (const mid of allianceMemberIds) {
    w.sides[side].push(mid);
    w.participants.push(mid);
    w.damage[mid] = 0;
  }

  return w;
}
function process(world, at) {
  for (const w of Object.values(world.state.wars)) {
    ensure(w);
    for (const o of w.obligations) {
      if (o.status === "pending" && w.status === "ended")
        o.status = "cancelled";
      else if (o.status === "pending" && o.endsAt <= at)
        fail(world, o, at, "expired");
    }
  }
  for (const { nation: n } of world.rules.values())
    n.diplomaticPenalties = (n.diplomaticPenalties || []).filter(
      (p) => p.endsAt > at,
    );
}
function collectDebts(world) {
  for (const w of Object.values(world.state.wars))
    for (const o of w.obligations || []) if (o.debt > 0) settleDebt(world, o);
}
function view(world, id) {
  return Object.values(world.state.wars).flatMap((w) =>
    (w.obligations || [])
      .filter((o) => o.nation === id || o.beneficiary === id)
      .map((o) => ({
        ...o,
        warId: w.id,
        canJoin:
          o.nation === id &&
          o.status === "pending" &&
          !joinReasons(world, w, id, o.side).length,
        reasons: o.nation === id ? joinReasons(world, w, id, o.side) : [],
      })),
  );
}

class WarManager {
  constructor(world) {
    this.world = world;
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // WAR ACTIONS (declareWar, attack, peace)
  // ══════════════════════════════════════════════════════════════════════════════

  warAction(r, action, d, preview = false) {
    const world = this.world;
    const n = r.nation,
      now = world.clock();
    if (action === "declareWar") {
      const target = world.nation(d.target).nation;
      world.check(target.id !== n.id, "Choose another nation");
      world.check(
        !n.motionModifiers.peace && !target.motionModifiers.peace,
        "World peace enforcement is active",
      );
      world.check(
        !n.allianceId || target.allianceId !== n.allianceId,
        "Cannot attack an ally",
      );
      world.check(
        !Object.values(world.state.treaties).some(
          (t) =>
            t.status === "active" &&
            t.type === "peace" &&
            [t.from, t.to].includes(n.id) &&
            [t.from, t.to].includes(target.id),
        ),
        "A peace treaty prevents this war",
      );
      const active = Object.values(world.state.wars).filter(
        (w) => w.status !== "ended",
      );
      world.check(
        !active.some(
          (w) =>
            w.participants.includes(n.id) && w.participants.includes(target.id),
        ),
        "Already at war",
      );
      world.check(
        active.filter((w) => sideOf(w, n.id) === "attacker").length <
          2 + (n.projects.commandCenter || 0),
        "No offensive war slots",
      );
      world.check(
        active.filter((w) => sideOf(w, target.id) === "defender").length <
          2 + (target.projects.commandCenter || 0),
        "Target has no defensive slots",
      );
      const reason = text(d.reason || "Territorial dispute", "Reason", 300);
      const casusBelliId = d.casusBelliId || "general_dispute";
      const VALID_CASUS_BELLI = new Set([
        "general_dispute", "land_grab", "destruction", "cash_raid",
        "tech_raid", "show_of_force", "free_looting", "humiliation", "relic_liberation",
      ]);
      world.check(VALID_CASUS_BELLI.has(casusBelliId), "Invalid casus belli");

      // Relic: Candle of Peace — defender holding candle cannot be declared on
      if (target.relics && target.relics.some(r => r.relicId === 'candle-of-peace')) {
        world.check(false, "Cannot declare war on a nation holding the Candle of Peace");
      }

      // Relic: Relic Liberation — defender must hold ≥1 relic, attacker must hold <2
      if (casusBelliId === 'relic_liberation') {
        const defenderRelics = target.relics || [];
        world.check(defenderRelics.length > 0, "Target nation holds no relics to liberate");
        const attackerRelics = n.relics || [];
        world.check(attackerRelics.length < 2, "Attacker already holds 2 relics");
      }

      if (preview) return;
      const id = randomUUID();
      world.state.wars[id] = {
        id,
        attacker: n.id,
        defender: target.id,
        participants: [n.id, target.id],
        reason,
        casusBelliId,
        status: "preparing",
        round: 0,
        wins: { [n.id]: 0, [target.id]: 0 },
        damage: { [n.id]: 0, [target.id]: 0 },
        endsAt: now + 15 * 60_000,
        log: [],
        peace: [],
        peaceTerms: null,
        result: null,
        endedAt: null,
        declared: now,
        version: 1,
      };
      try {
        world.awardXP(r, 'warAttack', 1, { warId: id, target: target.id });
        const targetR = world.rules.get(target.id);
        if (targetR) world.awardXP(targetR, 'warDefend', 1, { warId: id, target: target.id });
      } catch (e) {
        console.error("War: XP award failed:", e.message);
      }
      invite(world, world.state.wars[id]);
      
      // Create war declared notification for defender
      if (world.notificationService) {
        const targetAccount = world.state.accounts?.[target.id];
        if (targetAccount) {
          world.notificationService.create(targetAccount.id, 'warDeclared', {
            title: 'War Declared Against You',
            body: `${n.name} has declared war on your nation!`,
            entityType: 'war',
            entityId: id
          });
        }
      }
      
      return;
    }
    const w = preview
      ? clone(world.state.wars[d.id] || null)
      : world.state.wars[d.id];
    world.check(
      w && w.participants.includes(n.id) && w.status !== "ended",
      "War not found",
    );
    ensure(w);
    if (action === "peace") {
      world.check(
        [w.attacker, w.defender].includes(n.id),
        "Only the principal nations can negotiate white peace",
      );
      if (!w.peace.includes(n.id)) w.peace.push(n.id);
      if (w.peace.length === 2) {
        w.status = "ended";
        w.result = "White peace";
        // Zero all counter pool entries on war end (units are destroyed, not returned)
        for (const nationId of (w.participants || [])) {
          if (w.counterUnits && w.counterUnits[nationId]) {
            for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
              w.counterUnits[nationId][type] = 0;
            }
          }
        }
        process(world, now);
      }
      return;
    }
    if (action === "setCounter") {
      /**
       * Counter Mode pool invariant (property-based):
       *   For each eligible type (soldiers, tanks, aircraft, ships) and
       *   for every participant nationId, the following holds at all times:
       *
       *     nation.militaryUnits[type] + war.counterUnits[nationId][type]
       *       === pre-assignment value
       *
       * This invariant is preserved:
       *   - After assignment: n.militaryUnits[type] decreases by qty,
       *       w.counterUnits[n.id][type] increases by qty → sum unchanged.
       *   - After consumption (Counter-Mode pre-roll reduces pool by floor(pool*R)):
       *       consumed units are destroyed, so the invariant shifts down by the
       *       consumed amount on both sides (nation stock unchanged, pool reduced).
       *   - After war end: pool is zeroed; units are destroyed (not returned).
       *       The invariant no longer applies once the war has ended.
       */
      if (d.clear === true) {
        world.check(
          w.status === "preparing",
          "Can only clear counter pool during preparation",
        );
        for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
          n.militaryUnits[type] =
            (n.militaryUnits[type] || 0) +
            (w.counterUnits[n.id]?.[type] || 0);
        }
        w.counterUnits[n.id] = { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
        return;
      }
      world.check(
        w.status === "active" || w.status === "preparing",
        "War not found",
      );
      const units = d.units || {};
      for (const forbidden of ["missiles", "nukes", "spies"]) {
        world.check(
          units[forbidden] === undefined,
          "Only soldiers/tanks/aircraft/ships eligible for Counter Mode",
        );
      }
      const eligibleTypes = ["soldiers", "tanks", "aircraft", "ships"];
      for (const type of eligibleTypes) {
        const qty = units[type] || 0;
        world.check(
          Number.isSafeInteger(qty) && qty >= 0,
          `Invalid quantity for ${type}`,
        );
        world.check(
          qty <= (n.militaryUnits[type] || 0),
          `Insufficient ${type}`,
        );
      }
      world.check(
        eligibleTypes.reduce((s, t) => s + (units[t] || 0), 0) >= 1,
        "At least 1 unit must be assigned to Counter Mode",
      );
      w.counterUnits[n.id] ||= { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
      for (const type of eligibleTypes) {
        n.militaryUnits[type] -= units[type] || 0;
        w.counterUnits[n.id][type] += units[type] || 0;
      }
      return;
    }
    world.check(w.status === "active", "War is still preparing");
    const opponents = opposing(w, n.id);
    const targetId = d.target || opponents[0];
    world.check(opponents.includes(targetId), "Choose a nation on the opposing side");
    const target = world.nation(targetId),
      t = target.nation;
    world.check(
      !n.motionModifiers.peace && !t.motionModifiers.peace,
      "World peace enforcement is active",
    );
    // Routing: in-war unit-selection path vs. legacy out-of-war path.
    // Property: For any out-of-war missile action with currentIntuition < 25, the action is
    // rejected with zero state changes; with >= 25, it succeeds and deducts exactly 25.
    // Same for nukes (50) and spies (operation cost). In-war attacks (d.units present)
    // require no Energy and no Intuition; Intuition gates apply ONLY when d.units is absent.
    world.check(n.militaryStrength > 0, "Recruit military units first");
    if (d.units != null && typeof d.units === "object") {
      // ─── IN-WAR UNIT-SELECTION PATH (Tasks 4.1–4.8) ───────────────────────────
      // No Energy, no Intuition required here — validation only.
      // Property: unit deduction is exact and permanent regardless of outcome.
      validateUnitsPayload(d.units, n);

      // Nuclear ban check before any state changes
      world.check(
        !(d.units.nukes > 0) || !n.motionModifiers.nuclearBan,
        "World nuclear ban",
      );

      if (preview) return;

      // 4.1 — Deduct units permanently BEFORE any damage/interception resolution.
      // Intercepted missiles/nukes are still consumed (inventory decremented by
      // exactly the sent quantity regardless of interception).
      deductUnits(world, n, d.units);

      // 4.4 — Conventional damage computed from sent units only.
      // Missiles and nukes do NOT contribute to conventional damage.
      const attackSkill = r.player.getSkillValue('attack') || 0;
      const morale = (n.nationStats?.militaryMorale || 100) / 100;
      const multipliers = n.motionModifiers.military
        * (n.militaryMaintenanceDeficit ? 0.5 : 1)
        * n.combatMultiplier;
      let damage = sentUnitConventionalDamage(d.units, attackSkill, morale, multipliers);

      // Existing crit roll applies on top of the sent-unit damage
      let critApplied = false;
      if (r.combat.rollCriticalHit(r.player)) {
        critApplied = true;
        damage +=
          r.combat.calculateCriticalDamage(damage, r.player) +
          (n.researchModifiers?.critical || 0);
      }

      // 5.2 — Counter-mode pre-roll: reduce conventional damage before defense rolls.
      // Missiles/nukes in d.units do NOT contribute to attackerWeight and bypass counter.
      damage = resolveCounterMode(w, opponents, damage, d.units);

      // Per-defender defense roll with parry tennis (replaces legacy processDefense)
      r.combat.getNationById = (id) => world.nation(id).nation;
      r.combat.getPlayerByNationId = (id) => world.nation(id).player;
      const damageBeforeCounter = damage;
      const incomingDamage = Math.floor(
        (damage * (t.motionModifiers.damageTaken || 1)) /
          (t.motionModifiers.defense *
            (1 + (t.researchModifiers?.defense || 0) / 100)),
      );
      const tennisResult = r.combat.executeParryTennis(n.id, t.id, incomingDamage, w);
      damage = tennisResult.damageToDefender;
      w.damage[t.id] += tennisResult.damageToAttacker;
      const counterModeEngaged = damageBeforeCounter !== damage || (tennisResult.damageToAttacker || 0) > 0;
      const parryCount = tennisResult.parryCount || 0;

      // Local missile/nuke interception counters for battleResult
      let missilesBlocked = 0;
      let missilesHit = 0;
      let nukesBlocked = 0;
      let nukesHit = 0;

      // Equipment durability + loot (mirror legacy conventional behaviour)
      world.equipmentSystem.applyWarActionDurabilityLoss(n, false);
      if (damage > 0) {
        world.equipmentSystem.applyWarActionDurabilityLoss(t, true);
      }
      this._rollWarLoot(n, r.player);
      if (damage > 0) {
        this._rollWarLoot(t, target.player);
      }

      // 4.5 — Infra damage applied to ALL nations on the opposing side.
      // Property: same formula value subtracted from each (not split); infra is
      // monotonically decreasing per attack and floored at 0.
      const infraDmg = sentUnitInfraDamage(d.units);
      for (const defenderId of opponents) {
        const defRule = world.nation(defenderId);
        if (defRule) {
          const dn = defRule.nation;
          dn.infra = Math.max(0, (dn.infra || 0) - infraDmg);
        }
      }

      // 4.8 — Conventional damage accumulated into attacker's war damage
      w.damage[n.id] += damage;
      let totalDamage = damage;

      // 4.6 — Per-missile interception loop. NO Intuition deducted for in-war
      // missiles; inventory was already decremented by deductUnits.
      for (let i = 0; i < (d.units.missiles || 0); i++) {
        const interceptionChance = Math.min(0.45, (t.projects.ironCurtain || 0) * 0.15);
        const intercepted = Math.random() < interceptionChance;
        if (intercepted) {
          n.statistics.missileMisses = (n.statistics.missileMisses || 0) + 1;
          missilesBlocked++;
          // Track defensive missile blocks for each defender
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              dn.statistics.missilesBlocked = (dn.statistics.missilesBlocked || 0) + 1;
            }
          }
          // Attacker happiness penalty (mirrors applyMissileInterceptionEffects)
          n.applyTemporaryHappinessReduction(5);
        } else {
          const missileDmg = r.combat.calculateMissileDamage(n, r.player);
          // Apply missile infra damage to ALL nations on the opposing side
          // (mirrors the legacy single-target missiles branch, looped)
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              const inflicted = Math.min(dn.infra || 0, missileDmg);
              dn.infra -= inflicted;
              dn.applyTemporaryHappinessReduction(5);
            }
          }
          n.statistics.missileHits = (n.statistics.missileHits || 0) + 1;
          missilesHit++;
          w.damage[n.id] += missileDmg;
          totalDamage += missileDmg;
        }
      }

      // 4.7 — Per-nuke interception loop (×0.7 interception multiplier).
      // NO Intuition deducted for in-war nukes. Nuclear ban checked pre-deduction.
      for (let i = 0; i < (d.units.nukes || 0); i++) {
        const interceptionChance = Math.min(0.45, (t.projects.ironCurtain || 0) * 0.15);
        const intercepted = Math.random() < (interceptionChance * 0.7);
        if (intercepted) {
          n.statistics.nukeMisses = (n.statistics.nukeMisses || 0) + 1;
          nukesBlocked++;
          // Track defensive nuke blocks for each defender
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              dn.statistics.nukesBlocked = (dn.statistics.nukesBlocked || 0) + 1;
            }
          }
          n.applyTemporaryHappinessReduction(15);
        } else {
          const nukeDmg = r.combat.calculateNukeDamage(n, r.player);
          // Apply nuke infra damage to ALL nations on the opposing side,
          // happiness penalty 15
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              const inflicted = Math.min(dn.infra || 0, nukeDmg);
              dn.infra -= inflicted;
              dn.applyTemporaryHappinessReduction(15);
            }
          }
          n.statistics.nukeHits = (n.statistics.nukeHits || 0) + 1;
          nukesHit++;
          w.damage[n.id] += nukeDmg;
          totalDamage += nukeDmg;
        }
      }

      // Build battleResult for client-side canvas animation
      const battleResult = {
        actorId: n.id,
        targetId: t.id,
        unitsSent: { ...d.units },
        damageDealt: totalDamage,
        damageReceived: tennisResult.damageToAttacker || 0,
        parried: parryCount > 0,
        parryCount,
        counterModeEngaged,
        unitsSurviving: {
          attacker: {
            soldiers: n.militaryUnits?.soldiers || 0,
            tanks: n.militaryUnits?.tanks || 0,
            aircraft: n.militaryUnits?.aircraft || 0,
            ships: n.militaryUnits?.ships || 0,
          },
          defender: {
            soldiers: t.militaryUnits?.soldiers || 0,
            tanks: t.militaryUnits?.tanks || 0,
            aircraft: t.militaryUnits?.aircraft || 0,
            ships: t.militaryUnits?.ships || 0,
          },
        },
        missiles: { sent: d.units.missiles || 0, blocked: missilesBlocked, hits: missilesHit },
        nukes: { sent: d.units.nukes || 0, blocked: nukesBlocked, hits: nukesHit },
        spies: { sent: 0, caught: 0, success: false, damage: 0 },
        criticalHit: critApplied,
        at: now,
      };
      w.lastBattleResult = battleResult;

      // 4.8 — Extended battle log entry
      w.log.push({ actor: n.id, target: targetId, type: 'conventional', units: d.units, damage: totalDamage, infraDamage: infraDmg, at: now });
      w.log = w.log.slice(-100);
      // Track war statistics
      // Attacker stats
      n.statistics.totalOutgoingWarDamage = (n.statistics.totalOutgoingWarDamage || 0) + totalDamage;
      n.statistics.soldiersUsedInWars = (n.statistics.soldiersUsedInWars || 0) + (d.units.soldiers || 0);
      n.statistics.tanksUsedInWars = (n.statistics.tanksUsedInWars || 0) + (d.units.tanks || 0);
      n.statistics.aircraftUsedInWars = (n.statistics.aircraftUsedInWars || 0) + (d.units.aircraft || 0);
      n.statistics.shipsUsedInWars = (n.statistics.shipsUsedInWars || 0) + (d.units.ships || 0);
      n.statistics.totalMissilesSent = (n.statistics.totalMissilesSent || 0) + (d.units.missiles || 0);
      n.statistics.totalNukesSent = (n.statistics.totalNukesSent || 0) + (d.units.nukes || 0);

      // Defender stats (for each defender)
      for (const defenderId of opponents) {
        const defRule = world.nation(defenderId);
        if (defRule) {
          const dn = defRule.nation;
          dn.statistics.totalIncomingWarDamage = (dn.statistics.totalIncomingWarDamage || 0) + totalDamage;
        }
      }

      // Notify AI system of attack
      if (world.aiManager?.notifyEvent) {
        world.aiManager.notifyEvent(world, 'attackReceived', { targetId: targetId, attackerId: n.id });
        world.aiManager.notifyEvent(world, 'attackDelivered', { attackerId: n.id, targetId: targetId });
      }

      return;
    }

    // ─── LEGACY OUT-OF-WAR PATH (Intuition-gated) ──────────────────────────────
    const type = d.type || "conventional";
    world.check(
      ["conventional", "missiles", "nukes", "spies"].includes(type),
      "Invalid attack",
    );
    if (type === "conventional") {
      // Legacy callers must send a units payload for conventional attacks now
      world.check(false, "Units payload required");
    }
    if (type === "missiles" || type === "nukes") {
      world.check(n.militaryUnits[type] > 0, "No weapons available");
      world.check(
        type !== "nukes" || !n.motionModifiers.nuclearBan,
        "World nuclear ban",
      );
    } else if (type === "spies") {
      world.check(n.militaryUnits.spies > 0, "Spies required");
    }
    if (preview) return;
    let damage;
    if (type === "missiles" || type === "nukes") {
      world.core.removeUnits(n, type, 1);
      damage =
        type === "nukes"
          ? r.combat.calculateNukeDamage(n, r.player)
          : r.combat.calculateMissileDamage(n, r.player);
      const interceptionChance = Math.min(
        0.45,
        (t.projects.ironCurtain || 0) * 0.15,
      );
      const intercepted =
        type === "nukes"
          ? Math.random() < interceptionChance * 0.7
          : Math.random() < interceptionChance;
      if (intercepted) damage = 0;
      const statKey =
        type === "missiles"
          ? intercepted
            ? "missileMisses"
            : "missileHits"
          : intercepted
            ? "nukeMisses"
            : "nukeHits";
      n.statistics[statKey] = (n.statistics[statKey] || 0) + 1;

      // Track sent missiles/nukes
      if (type === "missiles") {
        n.statistics.totalMissilesSent = (n.statistics.totalMissilesSent || 0) + 1;
        if (intercepted) {
          t.statistics.missilesBlocked = (t.statistics.missilesBlocked || 0) + 1;
        }
      } else if (type === "nukes") {
        n.statistics.totalNukesSent = (n.statistics.totalNukesSent || 0) + 1;
        if (intercepted) {
          t.statistics.nukesBlocked = (t.statistics.nukesBlocked || 0) + 1;
        }
      }
    } else if (type === "spies") {
      world.check(n.militaryUnits.spies > 0, "Spies required");
      damage = 0;
      n.intelligence ||= {};
      n.intelligence[t.id] = {
        units: clone(t.militaryUnits),
        money: t.money,
        at: now,
      };
    }
    const inflicted = Math.min(t.infra, damage);
    if (type === "missiles" || type === "nukes") {
      t.infra -= inflicted;
      t.applyTemporaryHappinessReduction(type === "nukes" ? 15 : 5);
    }
    w.damage[n.id] += inflicted;
    w.log.push({ actor: n.id, target: t.id, type, damage: inflicted, at: now });
    w.log = w.log.slice(-100);
    // Notify AI system of attack (legacy path)
    if (world.aiManager?.notifyEvent) {
      world.aiManager.notifyEvent(world, 'attackReceived', { targetId: t.id, attackerId: n.id });
      world.aiManager.notifyEvent(world, 'attackDelivered', { attackerId: n.id, targetId: t.id });
    }
  }

  _rollWarLoot(nation, player) {
    if (!nation.equipment) return;
    const luck = player.getSkillValue("luck") || 0;
    const drops = {
      key1: { base: 10, mult: 1.0 },
      key2: { base: 7.5, mult: 0.75 },
      key3: { base: 5, mult: 0.5 },
      key4: { base: 1, mult: 0.25 },
      key5: { base: 0.5, mult: 0.05 },
      chest1: { base: 1, mult: 0.1 },
      chest2: { base: 0.5, mult: 0.05 },
      chest3: { base: 0.1, mult: 0.01 },
      chest4: { base: 0.01, mult: 0.005 },
    };
    nation.equipment.keys = nation.equipment.keys || { key1: 0, key2: 0, key3: 0, key4: 0, key5: 0 };
    nation.equipment.chests = nation.equipment.chests || {
      chest1: 0,
      chest2: 0,
      chest3: 0,
      chest4: 0,
    };
    for (const [drop, def] of Object.entries(drops)) {
      const chance = Math.min(Math.max(def.base + def.mult * luck, 0), 100);
      if (Math.random() * 100 < chance) {
        if (drop.startsWith("key")) {
          nation.equipment.keys[drop] =
            (nation.equipment.keys[drop] || 0) + 1;
        } else {
          nation.equipment.chests[drop] =
            (nation.equipment.chests[drop] || 0) + 1;
        }
      }
    }
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // WAR RESPONSE / JOIN (treaty calls & alliance joins)
  // ══════════════════════════════════════════════════════════════════════════════

  warRespond(r, id, data) {
    return respond(this.world, id, data);
  }

  joinWar(r, id, data) {
    return joinWar(this.world, id, data);
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // TICK / DEBT PROCESSING
  // ══════════════════════════════════════════════════════════════════════════════

  process(at) {
    process(this.world, at);
  }

  collectDebts() {
    collectDebts(this.world);
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // VIEW
  // ══════════════════════════════════════════════════════════════════════════════

  view(id) {
    return view(this.world, id);
  }
}

module.exports = {
  WarManager,
  ensure,
  sideOf,
  opposing,
  sidesDamage,
  invite,
  respond,
  joinWar,
  process,
  collectDebts,
  view,
};
=======
"use strict";
const { randomUUID } = require("node:crypto");
const { saveWar } = require("../../core/data-persistence");
const { clone } = require("../rules");
const HOUR = 3600000;
const DAY = 86_400_000;
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}–${max} characters`,
  );
  return value.trim();
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}
function sum(obj) {
  return Object.values(obj).reduce((a, b) => a + b, 0);
}
/**
 * Unit deduction is exact:
 *   After calling deductUnits(n, units), for every unit type T:
 *     n.militaryUnits[T] === pre_attack_value[T] - units[T]
 *   world.core.removeUnits handles internal MilitaryUnit entity sync.
 *   This is called BEFORE any damage/interception resolution so the deduction
 *   is permanent regardless of outcome (intercepted missiles still consume
 *   inventory).
 *
 * Infra damage monotonic:
 *   sentUnitInfraDamage is applied independently to every target-side nation,
 *   so each nation's infra can only decrease (never increase) per attack,
 *   and is floored at 0.
 *
 * Infra formula equal per nation:
 *   The same formula value is subtracted from each target-side nation; the
 *   damage is NOT split between them.
 *
 * Missile/nuke inventory decremented by exactly sent qty regardless of
 *   interception:
 *   deductUnits runs first; the per-missile/per-nuke loops only affect
 *   statistics and happiness — NOT inventory.
 */
function deductUnits(world, n, units) {
  const types = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
  for (const type of types) {
    const qty = units[type] || 0;
    if (qty > 0) world.core.removeUnits(n, type, qty);
  }
}

/**
 * Conventional damage from a mix of sent units.
 * Missiles and nukes do NOT contribute here.
 */
function sentUnitConventionalDamage(units, attackSkill, morale, multipliers) {
  const conventional = (units.soldiers || 0) * 0.01
    + (units.tanks || 0) * 0.1
    + (units.aircraft || 0) * 0.3
    + (units.ships || 0) * 0.5;
  return Math.floor((attackSkill + conventional) * morale * multipliers);
}

/**
 * Per-nation infrastructure damage from sent units.
 * Applied identically to every nation on the opposing side.
 */
function sentUnitInfraDamage(units) {
  return (units.soldiers || 0) * 0.001
    + (units.tanks || 0) * 0.05
    + (units.aircraft || 0) * 0.1
    + (units.ships || 0) * 0.2;
}

// Properties:
// - R is always in [0, 1]
// - reducedDamage is in [0, incomingDamage]
// - pool values never go below 0
// - consumed quantity equals floor(pool[type] * R) for each type
// - attackerWeight = 0: returns incomingDamage unchanged (missiles/nukes-only attack)
function resolveCounterMode(w, defenderNationIds, incomingDamage, sentUnits) {
  // Compute attacker weight (conventional units only — missiles/nukes don't trigger counter)
  const attackerWeight = (sentUnits.soldiers || 0) * 0.01
    + (sentUnits.tanks || 0) * 0.1
    + (sentUnits.aircraft || 0) * 0.3
    + (sentUnits.ships || 0) * 0.5;

  if (attackerWeight === 0) return incomingDamage; // weapons-only attack; counter pool does not engage

  // Compute counter pool weight across all defending nations
  let counterWeight = 0;
  for (const nationId of defenderNationIds) {
    const pool = w.counterUnits?.[nationId] || {};
    counterWeight += (pool.soldiers || 0) * 0.01
      + (pool.tanks || 0) * 0.1
      + (pool.aircraft || 0) * 0.3
      + (pool.ships || 0) * 0.5;
  }

  if (counterWeight === 0) return incomingDamage; // no counter units; pass through

  const R = Math.min(1.0, counterWeight / attackerWeight);
  const reducedDamage = Math.floor(incomingDamage * (1 - R));

  // Consume counter units proportionally
  for (const nationId of defenderNationIds) {
    const pool = w.counterUnits?.[nationId];
    if (!pool) continue;
    for (const type of ['soldiers', 'tanks', 'aircraft', 'ships']) {
      const consumed = Math.floor((pool[type] || 0) * R);
      pool[type] = Math.max(0, (pool[type] || 0) - consumed);
    }
  }

  return reducedDamage;
}

// Property: any payload with sum < 1, negative values, or quantities
// exceeding stock is rejected with zero state changes.
function validateUnitsPayload(units, nation) {
  if (!units || typeof units !== "object") throw new Error("Units payload required");
  const types = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
  let total = 0;
  for (const type of types) {
    const qty = units[type] || 0;
    if (!Number.isSafeInteger(qty) || qty < 0)
      throw new Error(`Invalid quantity for ${type}`);
    if (qty > (nation.militaryUnits[type] || 0))
      throw new Error(`Insufficient ${type}`);
    total += qty;
  }
  if (total < 1) throw new Error("At least 1 unit must be sent");
}
function ensure(w) {
  w.sides ||= { attacker: [w.attacker], defender: [w.defender] };
  w.obligations ||= [];
  // War Advantages state (initialized for existing wars)
  if (!w.advantages) {
    w.advantages = {
      attacker: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 },
      defender: { ground: null, air: null, sea: null, blockade: null, missileStack: 0, nukeStack: 0 },
    };
  }
  if (!w.attackStreaks) w.attackStreaks = {};
  if (!w.sabotageStrikes) w.sabotageStrikes = { attacker: { missiles: 0, nukes: 0 }, defender: { missiles: 0, nukes: 0 } };
  if (!w.lossOfFaith) w.lossOfFaith = { attacker: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 }, defender: { consecutiveMisses: 0, consecutiveHits: 0, interceptionBonus: 0 } };
  if (w.nextRoundAttrition === undefined) w.nextRoundAttrition = null;
  if (w.nextRoundFortification === undefined) w.nextRoundFortification = false;
  w.counterUnits ||= {};
  // Participant stats userStatuses for all participants
  if (w.participants) {
    for (const pid of w.participants) {
      if (!w.participantStats) w.participantStats = new Map();
      if (!w.participantStats.has(pid)) {
        w.participantStats.set(pid, {
          attacks: 0,
          damage: 0,
          roundDamage: 0,
          damageReceived: 0,
          criticalHits: 0,
          blocks: 0,
          parries: 0,
          unitsLost: {},
          unitsKilled: {},
          infraDestroyed: 0,
          infraReceived: 0,
          lootGained: 0,
          roundLootGained: 0,
          lootLost: 0,
          userStatuses: {
            tableTurner: false,
            damageLeader: false,
            scavenger: false,
          }
        });
      } else {
        const s = w.participantStats.get(pid);
        if (!s.userStatuses) {
          s.userStatuses = {
            tableTurner: false,
            damageLeader: false,
            scavenger: false,
          };
        }
        if (s.roundDamage === undefined) s.roundDamage = 0;
        if (s.roundLootGained === undefined) s.roundLootGained = 0;
      }
    }
  }
  return w;
}
function sideOf(w, id) {
  ensure(w);
  return w.sides.attacker.includes(id)
    ? "attacker"
    : w.sides.defender.includes(id)
      ? "defender"
      : null;
}
function opposing(w, id) {
  return w.sides[sideOf(w, id) === "attacker" ? "defender" : "attacker"];
}
function sidesDamage(w) {
  ensure(w);
  return Object.fromEntries(
    Object.entries(w.sides).map(([side, ids]) => [
      side,
      ids.reduce((sum, id) => sum + (w.damage[id] || 0), 0),
    ]),
  );
}
function joinReasons(world, w, id, side) {
  ensure(w);
  const n = world.nation(id).nation,
    reasons = [];
  if (!["attacker", "defender"].includes(side)) return ["Choose a war side"];
  if (w.status !== "preparing")
    reasons.push("The preparation window has ended");
  if (w.participants.includes(id))
    reasons.push("Already participating in this war");
  if (n.motionModifiers.peace)
    reasons.push("World peace enforcement is active");
  const enemies = w.sides[side === "attacker" ? "defender" : "attacker"];
  for (const enemy of enemies) {
    const other = world.nation(enemy).nation;
    if (other.motionModifiers.peace)
      reasons.push("World peace enforcement protects an opponent");
    if (n.allianceId && n.allianceId === other.allianceId)
      reasons.push("Cannot fight an alliance member");
    if (
      Object.values(world.state.treaties).some(
        (t) =>
          t.status === "active" &&
          t.type === "peace" &&
          [t.from, t.to].includes(id) &&
          [t.from, t.to].includes(enemy),
      )
    )
      reasons.push("A peace treaty prevents joining this side");
    if (
      Object.values(world.state.wars).some(
        (otherWar) =>
          otherWar.id !== w.id &&
          otherWar.status !== "ended" &&
          otherWar.participants.includes(id) &&
          otherWar.participants.includes(enemy),
      )
    )
      reasons.push("Already sharing another war with an opponent");
  }
  if (
    Object.values(world.state.wars).filter(
      (other) => other.status !== "ended" && sideOf(other, id) === side,
    ).length >=
    2 + (n.projects.commandCenter || 0)
  )
    reasons.push(
      `No ${side === "attacker" ? "offensive" : "defensive"} war slots`,
    );
  return reasons;
}
function invite(world, w) {
  ensure(w);
  for (const [side, principal] of [
    ["attacker", w.attacker],
    ["defender", w.defender],
  ])
    for (const t of Object.values(world.state.treaties)) {
      if (t.status !== "active" || ![t.from, t.to].includes(principal))
        continue;
      const partner = t.from === principal ? t.to : t.from;
      const applies =
        t.type === "extension" ||
        (t.type === "protectorate" && t.to === principal) ||
        (side === "attacker" &&
          ["mutualAggression", "optionalAggression"].includes(t.type)) ||
        (side === "defender" &&
          ["mutualDefense", "optionalDefense"].includes(t.type));
      if (!applies || w.sides[side].includes(partner)) continue;
      w.obligations.push({
        id: randomUUID(),
        treatyId: t.id,
        type: t.type,
        nation: partner,
        beneficiary: principal,
        side,
        mandatory: !t.type.startsWith("optional"),
        status: "pending",
        endsAt: w.endsAt,
        compensation: t.compensation || 0,
      });
    }
}
function settleDebt(world, obligation) {
  const payer = world.nation(obligation.nation).nation,
    recipient = world.nation(obligation.beneficiary).nation;
  const amount = Math.min(Math.max(0, payer.money), obligation.debt || 0);
  payer.money -= amount;
  recipient.money += amount;
  obligation.debt -= amount;
  obligation.paid = (obligation.paid || 0) + amount;
}
function fail(world, obligation, at, status = "declined") {
  if (obligation.status !== "pending") return;
  obligation.status = status;
  if (!obligation.mandatory) return;
  const def = world.base.treaties[obligation.type];
  const r = world.rules.get(obligation.nation);
  if (!r) return; // nation no longer exists — skip penalty
  const n = r.nation;
  n.diplomaticPenalties ||= [];
  n.diplomaticPenalties.push({
    obligation: obligation.id,
    happiness: Math.abs(def.failurePenalty?.happiness || 0),
    endsAt: at + (def.failurePenalty?.duration || 7) * HOUR,
  });
  if (def.failurePenalty?.compensation) {
    obligation.debt = obligation.compensation;
    settleDebt(world, obligation);
  }
}
function respond(world, id, data) {
  const w = world.state.wars[data.id];
  if (!w) throw Error("War not found");
  ensure(w);
  const obligation = w.obligations.find(
    (o) => o.id === data.obligation && o.nation === id,
  );
  if (
    w.status !== "preparing" ||
    !obligation ||
    obligation.status !== "pending" ||
    obligation.endsAt <= world.clock()
  )
    throw Error("No pending treaty call");
  if (data.accept !== true) {
    fail(world, obligation, world.clock());
    return;
  }
  const reasons = joinReasons(world, w, id, obligation.side);
  if (reasons.length) throw Error(reasons.join("; "));
  w.sides[obligation.side].push(id);
  w.participants.push(id);
  w.damage[id] = 0;
  for (const call of w.obligations.filter(
    (o) => o.nation === id && o.status === "pending",
  )) {
    if (call.side === obligation.side) call.status = "joined";
    else fail(world, call, world.clock(), "conflict");
  }
}
function joinWar(world, id, data) {
  const w = world.state.wars[data.id];
  if (!w) throw Error("War not found");
  ensure(w);
  const { side } = data;
  if (!["attacker", "defender"].includes(side))
    throw Error("Choose a war side");
  if (w.status !== "preparing") throw Error("The preparation window has ended");

  const n = world.nation(id).nation;
  if (!n.allianceId) throw Error("You are not in an alliance");

  const alliance = world.state.alliances[n.allianceId];
  if (!alliance) throw Error("Alliance not found");
  if (alliance.founder !== id) {
    const memberRoleId = alliance.members[id];
    const roles = world.base.allianceTemplates[alliance.government]?.roles || [];
    const role = roles.find((r) => r.id === memberRoleId);
    if (!role || !role.permissions?.includes("all"))
      throw Error("Only alliance government can join alliance wars");
  }

  const allianceMemberIds = Object.keys(alliance.members || {});

  for (const mid of allianceMemberIds) {
    if (w.participants.includes(mid))
      throw Error("Alliance already participating in this war");
  }

  for (const mid of allianceMemberIds) {
    const reasons = joinReasons(world, w, mid, side);
    if (reasons.length) throw Error(`Member ${mid}: ${reasons.join("; ")}`);
  }

  for (const mid of allianceMemberIds) {
    w.sides[side].push(mid);
    w.participants.push(mid);
    w.damage[mid] = 0;
  }

  return w;
}
function process(world, at) {
  for (const w of Object.values(world.state.wars)) {
    ensure(w);
    for (const o of w.obligations) {
      if (o.status === "pending" && w.status === "ended")
        o.status = "cancelled";
      else if (o.status === "pending" && o.endsAt <= at)
        fail(world, o, at, "expired");
    }
  }
  for (const { nation: n } of world.rules.values())
    n.diplomaticPenalties = (n.diplomaticPenalties || []).filter(
      (p) => p.endsAt > at,
    );
}
function collectDebts(world) {
  for (const w of Object.values(world.state.wars))
    for (const o of w.obligations || []) if (o.debt > 0) settleDebt(world, o);
}
function view(world, id) {
  return Object.values(world.state.wars).flatMap((w) =>
    (w.obligations || [])
      .filter((o) => o.nation === id || o.beneficiary === id)
      .map((o) => ({
        ...o,
        warId: w.id,
        canJoin:
          o.nation === id &&
          o.status === "pending" &&
          !joinReasons(world, w, id, o.side).length,
        reasons: o.nation === id ? joinReasons(world, w, id, o.side) : [],
      })),
  );
}

class WarManager {
  constructor(world) {
    this.world = world;
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // WAR ACTIONS (declareWar, attack, peace)
  // ══════════════════════════════════════════════════════════════════════════════

  warAction(r, action, d, preview = false) {
    const world = this.world;
    const n = r.nation,
      now = world.clock();
    if (action === "declareWar") {
      const target = world.nation(d.target).nation;
      world.check(target.id !== n.id, "Choose another nation");
      world.check(
        !n.motionModifiers.peace && !target.motionModifiers.peace,
        "World peace enforcement is active",
      );
      world.check(
        !n.allianceId || target.allianceId !== n.allianceId,
        "Cannot attack an ally",
      );
      world.check(
        !Object.values(world.state.treaties).some(
          (t) =>
            t.status === "active" &&
            t.type === "peace" &&
            [t.from, t.to].includes(n.id) &&
            [t.from, t.to].includes(target.id),
        ),
        "A peace treaty prevents this war",
      );
      const active = Object.values(world.state.wars).filter(
        (w) => w.status !== "ended",
      );
      world.check(
        !active.some(
          (w) =>
            w.participants.includes(n.id) && w.participants.includes(target.id),
        ),
        "Already at war",
      );
      world.check(
        active.filter((w) => sideOf(w, n.id) === "attacker").length <
          2 + (n.projects.commandCenter || 0),
        "No offensive war slots",
      );
      world.check(
        active.filter((w) => sideOf(w, target.id) === "defender").length <
          2 + (target.projects.commandCenter || 0),
        "Target has no defensive slots",
      );
      const reason = text(d.reason || "Territorial dispute", "Reason", 300);
      const casusBelliId = d.casusBelliId || "general_dispute";
      const VALID_CASUS_BELLI = new Set([
        "general_dispute", "land_grab", "destruction", "cash_raid",
        "tech_raid", "show_of_force", "free_looting", "humiliation", "relic_liberation",
      ]);
      world.check(VALID_CASUS_BELLI.has(casusBelliId), "Invalid casus belli");

      // Relic: Candle of Peace — defender holding candle cannot be declared on
      if (target.relics && target.relics.some(r => r.relicId === 'candle-of-peace')) {
        world.check(false, "Cannot declare war on a nation holding the Candle of Peace");
      }

      // Relic: Relic Liberation — defender must hold ≥1 relic, attacker must hold <2
      if (casusBelliId === 'relic_liberation') {
        const defenderRelics = target.relics || [];
        world.check(defenderRelics.length > 0, "Target nation holds no relics to liberate");
        const attackerRelics = n.relics || [];
        world.check(attackerRelics.length < 2, "Attacker already holds 2 relics");
      }

      if (preview) return;
      const id = randomUUID();
      world.state.wars[id] = {
        id,
        attacker: n.id,
        defender: target.id,
        participants: [n.id, target.id],
        reason,
        casusBelliId,
        status: "preparing",
        round: 0,
        wins: { [n.id]: 0, [target.id]: 0 },
        damage: { [n.id]: 0, [target.id]: 0 },
        endsAt: now + 15 * 60_000,
        log: [],
        peace: [],
        peaceTerms: null,
        result: null,
        endedAt: null,
        declared: now,
        version: 1,
      };
      try {
        world.awardXP(r, 'warAttack', 1, { warId: id, target: target.id });
        const targetR = world.rules.get(target.id);
        if (targetR) world.awardXP(targetR, 'warDefend', 1, { warId: id, target: target.id });
      } catch (e) {
        console.error("War: XP award failed:", e.message);
      }
      invite(world, world.state.wars[id]);
      
      // Create war declared notification for defender
      if (world.notificationService) {
        const targetAccount = world.state.accounts?.[target.id];
        if (targetAccount) {
          world.notificationService.create(targetAccount.id, 'warDeclared', {
            title: 'War Declared Against You',
            body: `${n.name} has declared war on your nation!`,
            entityType: 'war',
            entityId: id
          });
        }
      }
      
      return;
    }
    const w = preview
      ? clone(world.state.wars[d.id] || null)
      : world.state.wars[d.id];
    world.check(
      w && w.participants.includes(n.id) && w.status !== "ended",
      "War not found",
    );
    ensure(w);
    if (action === "peace") {
      world.check(
        [w.attacker, w.defender].includes(n.id),
        "Only the principal nations can negotiate white peace",
      );
      if (!w.peace.includes(n.id)) w.peace.push(n.id);
      if (w.peace.length === 2) {
        w.status = "ended";
        w.result = "White peace";
        // Zero all counter pool entries on war end (units are destroyed, not returned)
        for (const nationId of (w.participants || [])) {
          if (w.counterUnits && w.counterUnits[nationId]) {
            for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
              w.counterUnits[nationId][type] = 0;
            }
          }
        }
        process(world, now);
      }
      return;
    }
    if (action === "setCounter") {
      /**
       * Counter Mode pool invariant (property-based):
       *   For each eligible type (soldiers, tanks, aircraft, ships) and
       *   for every participant nationId, the following holds at all times:
       *
       *     nation.militaryUnits[type] + war.counterUnits[nationId][type]
       *       === pre-assignment value
       *
       * This invariant is preserved:
       *   - After assignment: n.militaryUnits[type] decreases by qty,
       *       w.counterUnits[n.id][type] increases by qty → sum unchanged.
       *   - After consumption (Counter-Mode pre-roll reduces pool by floor(pool*R)):
       *       consumed units are destroyed, so the invariant shifts down by the
       *       consumed amount on both sides (nation stock unchanged, pool reduced).
       *   - After war end: pool is zeroed; units are destroyed (not returned).
       *       The invariant no longer applies once the war has ended.
       */
      if (d.clear === true) {
        world.check(
          w.status === "preparing",
          "Can only clear counter pool during preparation",
        );
        for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
          n.militaryUnits[type] =
            (n.militaryUnits[type] || 0) +
            (w.counterUnits[n.id]?.[type] || 0);
        }
        w.counterUnits[n.id] = { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
        return;
      }
      world.check(
        w.status === "active" || w.status === "preparing",
        "War not found",
      );
      const units = d.units || {};
      for (const forbidden of ["missiles", "nukes", "spies"]) {
        world.check(
          units[forbidden] === undefined,
          "Only soldiers/tanks/aircraft/ships eligible for Counter Mode",
        );
      }
      const eligibleTypes = ["soldiers", "tanks", "aircraft", "ships"];
      for (const type of eligibleTypes) {
        const qty = units[type] || 0;
        world.check(
          Number.isSafeInteger(qty) && qty >= 0,
          `Invalid quantity for ${type}`,
        );
        world.check(
          qty <= (n.militaryUnits[type] || 0),
          `Insufficient ${type}`,
        );
      }
      world.check(
        eligibleTypes.reduce((s, t) => s + (units[t] || 0), 0) >= 1,
        "At least 1 unit must be assigned to Counter Mode",
      );
      w.counterUnits[n.id] ||= { soldiers: 0, tanks: 0, aircraft: 0, ships: 0 };
      for (const type of eligibleTypes) {
        n.militaryUnits[type] -= units[type] || 0;
        w.counterUnits[n.id][type] += units[type] || 0;
      }
      return;
    }
    world.check(w.status === "active", "War is still preparing");
    const opponents = opposing(w, n.id);
    const targetId = d.target || opponents[0];
    world.check(opponents.includes(targetId), "Choose a nation on the opposing side");
    const target = world.nation(targetId),
      t = target.nation;
    world.check(
      !n.motionModifiers.peace && !t.motionModifiers.peace,
      "World peace enforcement is active",
    );
    // Routing: in-war unit-selection path vs. legacy out-of-war path.
    // Property: For any out-of-war missile action with currentIntuition < 25, the action is
    // rejected with zero state changes; with >= 25, it succeeds and deducts exactly 25.
    // Same for nukes (50) and spies (operation cost). In-war attacks (d.units present)
    // require no Energy and no Intuition; Intuition gates apply ONLY when d.units is absent.
    world.check(n.militaryStrength > 0, "Recruit military units first");
    if (d.units != null && typeof d.units === "object") {
      // ─── IN-WAR UNIT-SELECTION PATH (Tasks 4.1–4.8) ───────────────────────────
      // No Energy, no Intuition required here — validation only.
      // Property: unit deduction is exact and permanent regardless of outcome.
      validateUnitsPayload(d.units, n);

      // Nuclear ban check before any state changes
      world.check(
        !(d.units.nukes > 0) || !n.motionModifiers.nuclearBan,
        "World nuclear ban",
      );

      if (preview) return;

      // 4.1 — Deduct units permanently BEFORE any damage/interception resolution.
      // Intercepted missiles/nukes are still consumed (inventory decremented by
      // exactly the sent quantity regardless of interception).
      deductUnits(world, n, d.units);

      // 4.4 — Conventional damage computed from sent units only.
      // Missiles and nukes do NOT contribute to conventional damage.
      const attackSkill = r.player.getSkillValue('attack') || 0;
      const morale = (n.nationStats?.militaryMorale || 100) / 100;
      const multipliers = n.motionModifiers.military
        * (n.militaryMaintenanceDeficit ? 0.5 : 1)
        * n.combatMultiplier;
      let damage = sentUnitConventionalDamage(d.units, attackSkill, morale, multipliers);

      // Existing crit roll applies on top of the sent-unit damage
      let critApplied = false;
      if (r.combat.rollCriticalHit(r.player)) {
        critApplied = true;
        damage +=
          r.combat.calculateCriticalDamage(damage, r.player) +
          (n.researchModifiers?.critical || 0);
      }

      // 5.2 — Counter-mode pre-roll: reduce conventional damage before defense rolls.
      // Missiles/nukes in d.units do NOT contribute to attackerWeight and bypass counter.
      damage = resolveCounterMode(w, opponents, damage, d.units);

      // Per-defender defense roll with parry tennis (replaces legacy processDefense)
      r.combat.getNationById = (id) => world.nation(id).nation;
      r.combat.getPlayerByNationId = (id) => world.nation(id).player;
      const damageBeforeCounter = damage;
      const incomingDamage = Math.floor(
        (damage * (t.motionModifiers.damageTaken || 1)) /
          (t.motionModifiers.defense *
            (1 + (t.researchModifiers?.defense || 0) / 100)),
      );
      const tennisResult = r.combat.executeParryTennis(n.id, t.id, incomingDamage, w);
      damage = tennisResult.damageToDefender;
      w.damage[t.id] += tennisResult.damageToAttacker;
      const counterModeEngaged = damageBeforeCounter !== damage || (tennisResult.damageToAttacker || 0) > 0;
      const parryCount = tennisResult.parryCount || 0;

      // Local missile/nuke interception counters for battleResult
      let missilesBlocked = 0;
      let missilesHit = 0;
      let nukesBlocked = 0;
      let nukesHit = 0;

      // Equipment durability + loot (mirror legacy conventional behaviour)
      world.equipmentSystem.applyWarActionDurabilityLoss(n, false);
      if (damage > 0) {
        world.equipmentSystem.applyWarActionDurabilityLoss(t, true);
      }
      this._rollWarLoot(n, r.player);
      if (damage > 0) {
        this._rollWarLoot(t, target.player);
      }

      // 4.5 — Infra damage applied to ALL nations on the opposing side.
      // Property: same formula value subtracted from each (not split); infra is
      // monotonically decreasing per attack and floored at 0.
      const infraDmg = sentUnitInfraDamage(d.units);
      for (const defenderId of opponents) {
        const defRule = world.nation(defenderId);
        if (defRule) {
          const dn = defRule.nation;
          dn.infra = Math.max(0, (dn.infra || 0) - infraDmg);
        }
      }

      // 4.8 — Conventional damage accumulated into attacker's war damage
      w.damage[n.id] += damage;
      let totalDamage = damage;

      // 4.6 — Per-missile interception loop. NO Intuition deducted for in-war
      // missiles; inventory was already decremented by deductUnits.
      for (let i = 0; i < (d.units.missiles || 0); i++) {
        const interceptionChance = Math.min(0.45, (t.projects.ironCurtain || 0) * 0.15);
        const intercepted = Math.random() < interceptionChance;
        if (intercepted) {
          n.statistics.missileMisses = (n.statistics.missileMisses || 0) + 1;
          missilesBlocked++;
          // Track defensive missile blocks for each defender
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              dn.statistics.missilesBlocked = (dn.statistics.missilesBlocked || 0) + 1;
            }
          }
          // Attacker happiness penalty (mirrors applyMissileInterceptionEffects)
          n.applyTemporaryHappinessReduction(5);
        } else {
          const missileDmg = r.combat.calculateMissileDamage(n, r.player);
          // Apply missile infra damage to ALL nations on the opposing side
          // (mirrors the legacy single-target missiles branch, looped)
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              const inflicted = Math.min(dn.infra || 0, missileDmg);
              dn.infra -= inflicted;
              dn.applyTemporaryHappinessReduction(5);
            }
          }
          n.statistics.missileHits = (n.statistics.missileHits || 0) + 1;
          missilesHit++;
          w.damage[n.id] += missileDmg;
          totalDamage += missileDmg;
        }
      }

      // 4.7 — Per-nuke interception loop (×0.7 interception multiplier).
      // NO Intuition deducted for in-war nukes. Nuclear ban checked pre-deduction.
      for (let i = 0; i < (d.units.nukes || 0); i++) {
        const interceptionChance = Math.min(0.45, (t.projects.ironCurtain || 0) * 0.15);
        const intercepted = Math.random() < (interceptionChance * 0.7);
        if (intercepted) {
          n.statistics.nukeMisses = (n.statistics.nukeMisses || 0) + 1;
          nukesBlocked++;
          // Track defensive nuke blocks for each defender
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              dn.statistics.nukesBlocked = (dn.statistics.nukesBlocked || 0) + 1;
            }
          }
          n.applyTemporaryHappinessReduction(15);
        } else {
          const nukeDmg = r.combat.calculateNukeDamage(n, r.player);
          // Apply nuke infra damage to ALL nations on the opposing side,
          // happiness penalty 15
          for (const defenderId of opponents) {
            const defRule = world.nation(defenderId);
            if (defRule) {
              const dn = defRule.nation;
              const inflicted = Math.min(dn.infra || 0, nukeDmg);
              dn.infra -= inflicted;
              dn.applyTemporaryHappinessReduction(15);
            }
          }
          n.statistics.nukeHits = (n.statistics.nukeHits || 0) + 1;
          nukesHit++;
          w.damage[n.id] += nukeDmg;
          totalDamage += nukeDmg;
        }
      }

      // Build battleResult for client-side canvas animation
      const battleResult = {
        actorId: n.id,
        targetId: t.id,
        unitsSent: { ...d.units },
        damageDealt: totalDamage,
        damageReceived: tennisResult.damageToAttacker || 0,
        parried: parryCount > 0,
        parryCount,
        counterModeEngaged,
        unitsSurviving: {
          attacker: {
            soldiers: n.militaryUnits?.soldiers || 0,
            tanks: n.militaryUnits?.tanks || 0,
            aircraft: n.militaryUnits?.aircraft || 0,
            ships: n.militaryUnits?.ships || 0,
          },
          defender: {
            soldiers: t.militaryUnits?.soldiers || 0,
            tanks: t.militaryUnits?.tanks || 0,
            aircraft: t.militaryUnits?.aircraft || 0,
            ships: t.militaryUnits?.ships || 0,
          },
        },
        missiles: { sent: d.units.missiles || 0, blocked: missilesBlocked, hits: missilesHit },
        nukes: { sent: d.units.nukes || 0, blocked: nukesBlocked, hits: nukesHit },
        spies: { sent: 0, caught: 0, success: false, damage: 0 },
        criticalHit: critApplied,
        at: now,
      };
      w.lastBattleResult = battleResult;

      // 4.8 — Extended battle log entry
      w.log.push({ actor: n.id, target: targetId, type: 'conventional', units: d.units, damage: totalDamage, infraDamage: infraDmg, at: now });
      w.log = w.log.slice(-100);
      // Track war statistics
      // Attacker stats
      n.statistics.totalOutgoingWarDamage = (n.statistics.totalOutgoingWarDamage || 0) + totalDamage;
      n.statistics.soldiersUsedInWars = (n.statistics.soldiersUsedInWars || 0) + (d.units.soldiers || 0);
      n.statistics.tanksUsedInWars = (n.statistics.tanksUsedInWars || 0) + (d.units.tanks || 0);
      n.statistics.aircraftUsedInWars = (n.statistics.aircraftUsedInWars || 0) + (d.units.aircraft || 0);
      n.statistics.shipsUsedInWars = (n.statistics.shipsUsedInWars || 0) + (d.units.ships || 0);
      n.statistics.totalMissilesSent = (n.statistics.totalMissilesSent || 0) + (d.units.missiles || 0);
      n.statistics.totalNukesSent = (n.statistics.totalNukesSent || 0) + (d.units.nukes || 0);

      // Defender stats (for each defender)
      for (const defenderId of opponents) {
        const defRule = world.nation(defenderId);
        if (defRule) {
          const dn = defRule.nation;
          dn.statistics.totalIncomingWarDamage = (dn.statistics.totalIncomingWarDamage || 0) + totalDamage;
        }
      }

      // Notify AI system of attack
      if (world.aiManager?.notifyEvent) {
        world.aiManager.notifyEvent(world, 'attackReceived', { targetId: targetId, attackerId: n.id });
        world.aiManager.notifyEvent(world, 'attackDelivered', { attackerId: n.id, targetId: targetId });
      }

      return;
    }

    // ─── LEGACY OUT-OF-WAR PATH (Intuition-gated) ──────────────────────────────
    const type = d.type || "conventional";
    world.check(
      ["conventional", "missiles", "nukes", "spies"].includes(type),
      "Invalid attack",
    );
    if (type === "conventional") {
      // Legacy callers must send a units payload for conventional attacks now
      world.check(false, "Units payload required");
    }
    if (type === "missiles" || type === "nukes") {
      world.check(n.militaryUnits[type] > 0, "No weapons available");
      world.check(
        type !== "nukes" || !n.motionModifiers.nuclearBan,
        "World nuclear ban",
      );
    } else if (type === "spies") {
      world.check(n.militaryUnits.spies > 0, "Spies required");
    }
    if (preview) return;
    let damage;
    if (type === "missiles" || type === "nukes") {
      world.core.removeUnits(n, type, 1);
      damage =
        type === "nukes"
          ? r.combat.calculateNukeDamage(n, r.player)
          : r.combat.calculateMissileDamage(n, r.player);
      const interceptionChance = Math.min(
        0.45,
        (t.projects.ironCurtain || 0) * 0.15,
      );
      const intercepted =
        type === "nukes"
          ? Math.random() < interceptionChance * 0.7
          : Math.random() < interceptionChance;
      if (intercepted) damage = 0;
      const statKey =
        type === "missiles"
          ? intercepted
            ? "missileMisses"
            : "missileHits"
          : intercepted
            ? "nukeMisses"
            : "nukeHits";
      n.statistics[statKey] = (n.statistics[statKey] || 0) + 1;

      // Track sent missiles/nukes
      if (type === "missiles") {
        n.statistics.totalMissilesSent = (n.statistics.totalMissilesSent || 0) + 1;
        if (intercepted) {
          t.statistics.missilesBlocked = (t.statistics.missilesBlocked || 0) + 1;
        }
      } else if (type === "nukes") {
        n.statistics.totalNukesSent = (n.statistics.totalNukesSent || 0) + 1;
        if (intercepted) {
          t.statistics.nukesBlocked = (t.statistics.nukesBlocked || 0) + 1;
        }
      }
    } else if (type === "spies") {
      world.check(n.militaryUnits.spies > 0, "Spies required");
      damage = 0;
      n.intelligence ||= {};
      n.intelligence[t.id] = {
        units: clone(t.militaryUnits),
        money: t.money,
        at: now,
      };
    }
    const inflicted = Math.min(t.infra, damage);
    if (type === "missiles" || type === "nukes") {
      t.infra -= inflicted;
      t.applyTemporaryHappinessReduction(type === "nukes" ? 15 : 5);
    }
    w.damage[n.id] += inflicted;
    w.log.push({ actor: n.id, target: t.id, type, damage: inflicted, at: now });
    w.log = w.log.slice(-100);
    // Notify AI system of attack (legacy path)
    if (world.aiManager?.notifyEvent) {
      world.aiManager.notifyEvent(world, 'attackReceived', { targetId: t.id, attackerId: n.id });
      world.aiManager.notifyEvent(world, 'attackDelivered', { attackerId: n.id, targetId: t.id });
    }
  }

  _rollWarLoot(nation, player) {
    if (!nation.equipment) return;
    const luck = player.getSkillValue("luck") || 0;
    const drops = {
      key1: { base: 10, mult: 1.0 },
      key2: { base: 7.5, mult: 0.75 },
      key3: { base: 5, mult: 0.5 },
      key4: { base: 1, mult: 0.25 },
      key5: { base: 0.5, mult: 0.05 },
      chest1: { base: 1, mult: 0.1 },
      chest2: { base: 0.5, mult: 0.05 },
      chest3: { base: 0.1, mult: 0.01 },
      chest4: { base: 0.01, mult: 0.005 },
    };
    nation.equipment.keys = nation.equipment.keys || { key1: 0, key2: 0, key3: 0, key4: 0, key5: 0 };
    nation.equipment.chests = nation.equipment.chests || {
      chest1: 0,
      chest2: 0,
      chest3: 0,
      chest4: 0,
    };
    for (const [drop, def] of Object.entries(drops)) {
      const chance = Math.min(Math.max(def.base + def.mult * luck, 0), 100);
      if (Math.random() * 100 < chance) {
        if (drop.startsWith("key")) {
          nation.equipment.keys[drop] =
            (nation.equipment.keys[drop] || 0) + 1;
        } else {
          nation.equipment.chests[drop] =
            (nation.equipment.chests[drop] || 0) + 1;
        }
      }
    }
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // WAR RESPONSE / JOIN (treaty calls & alliance joins)
  // ══════════════════════════════════════════════════════════════════════════════

  warRespond(r, id, data) {
    return respond(this.world, id, data);
  }

  joinWar(r, id, data) {
    return joinWar(this.world, id, data);
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // TICK / DEBT PROCESSING
  // ══════════════════════════════════════════════════════════════════════════════

  process(at) {
    process(this.world, at);
  }

  collectDebts() {
    collectDebts(this.world);
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // VIEW
  // ══════════════════════════════════════════════════════════════════════════════

  view(id) {
    return view(this.world, id);
  }
}

module.exports = {
  WarManager,
  ensure,
  sideOf,
  opposing,
  sidesDamage,
  invite,
  respond,
  joinWar,
  process,
  collectDebts,
  view,
};
>>>>>>> origin/main
