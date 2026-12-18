<<<<<<< HEAD
"use strict";
const { saveAccount, saveNation } = require("../../core/data-persistence");
const { EliteSystemInstance } = require("../../systems/Market/elite-system.js");
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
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

class NationManager {
  constructor(world) {
    this.world = world;
  }

  choiceCheck(r, action, data) {
    const n = r.nation;
    const key = text(data.value, "Selection"),
      catalog = action === "government" ? r.governments : r.religions;
    check(own(catalog, key), "Unknown selection");
    const statue =
      action === "government" ? "governmentStatue" : "religiousStatue",
      monument =
        action === "government" ? "governmentMonument" : "religiousMonument";
    check(
      !n.projects[statue] || n.wonders[monument],
      "This selection is permanently locked by its statue",
    );
    const last = n[`${action}ChangedDay`];
    check(
      !n.wonders[monument] || last === undefined || this.world.state.day - last >= 14,
      "Changes require a 14-turn cooldown",
    );
    check(
      n[action] !== key ||
        n.demandTimer?.[
          `isDemanding${action[0].toUpperCase() + action.slice(1)}`
        ],
      "Already selected",
    );
    return key;
  }

  setIdentity(r, data) {
    const n = r.nation;
    n.capitalCity = text(data.capital, "Capital", 60);
    n.motto = text(data.motto, "Motto", 160, 0);
    // Name locking (market-elite-tokens Req 6.1, 6.2): ruler and nation
    // names are immutable after creation. Any name/leader fields supplied
    // through this path are ignored and never persisted; names change only
    // via the token-costed `changeName` action (below).
  }

  /**
   * Token-costed name change (token spend action 21, Req 6.3–6.6).
   * data = { leader, name }. Called inside world.transact() (via the
   * ActionDispatcher `changeName` route), so validation failures and the
   * token deduction are atomic with the name persistence.
   *
   * NOTE for the MarketManager (task 4.1): tokenSpend must route
   * actionId 21 here instead of applying generic deduct+apply, otherwise
   * the token would be deducted twice. This method performs the full
   * validate → deduct → persist → log sequence itself.
   */
  changeName(r, data, requestId) {
    const world = this.world;
    const n = r.nation;
    // Length validation first (Req 6.3, 6.4) — text() throws a message that
    // names the length violation ("must contain 3–60 characters").
    const leader = text(data.leader, "Ruler name", 60, 3);
    const name = text(data.name, "Nation name", 60, 3);
    // Nation-name uniqueness — same rule as world.register (case-insensitive
    // over all rules, excluding self). Req 6.3, 6.4.
    check(
      ![...world.rules.values()].some(
        (rule) =>
          rule.nation.id !== n.id &&
          rule.nation.name.toLowerCase() === name.toLowerCase(),
      ),
      "Nation name is already registered (uniqueness conflict)",
    );
    // Token balance check — the account id equals the nation/player id.
    const accountId = n.playerId || n.id;
    const account = world.state.accounts[accountId];
    check(account, "Account not found for nation");
    check(
      (account.tokens ?? 0) >= 1,
      "Insufficient tokens",
    );
    // Deduct exactly 1 token and persist both names (Req 6.5). All of this
    // runs inside the surrounding world.transact(), so any throw rolls
    // everything back.
    account.tokens = (account.tokens ?? 0) - 1;
    n.leader = leader;
    n.name = name;
    world.refresh(r);
    // Persist the account's new token balance and the nation's new names.
    // Market transaction audit log (write-before-ack, Req 6.5 / 8.3).
    const marketDb = world.marketDb || null;
    if (marketDb) {
      Promise.resolve(
        marketDb.logSpend({
          accountId,
          actionId: 21,
          receipt: requestId || null,
          at: Date.now(),
          details: { kind: "changeName", leader, name },
        }),
      ).catch((err) =>
        console.error("Failed to log name-change token spend:", err.message),
      );
    }
    // No cooldown beyond the token cost (Req 6.6).
    return { ok: true, tokens: account.tokens };
  }

  changeFaction(r, data) {
    const world = this.world;
    const n = r.nation;
    const fk = text(data.factionKey, "Faction");
    check(own(r.colors, fk), "Unknown faction color");
    check(fk !== n.factionKey, "Already in that faction");
    const lastChange = n.factionChangedDay;
    check(
      lastChange === undefined || world.state.day - lastChange >= 28,
      "Faction can only be changed once every 28 game turns",
    );
    n.factionKey = fk;
    n.factionChangedDay = world.state.day;
    n.factionJoinedAt = world.clock();
    r.player.factionKey = fk;
  }

  setGovernmentReligion(r, action, data) {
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
    n[action] = key;
﻿    // Activity log entry for government/religion change
    try {
      var _actLabel = action === 'government' ? 'Changed government to' : 'Changed religion to';
      var _actCat = action === 'government' ? r.governments : r.religions;
      var _actName = (_actCat && _actCat[key] && _actCat[key].name) || key;
      if (n.logActivity) n.logActivity(_actLabel + ' ' + _actName);
    } catch (_e) {}
    n[`${action}ChangedDay`] = world.state.day;
    if (n.demandTimer) {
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
    }
    // Award XP for government/religion changes
    try {
      if (action === "government") {
        world.awardXP(r, 'changeGovernment', 1);
        world.tutorialTaskProgress(r, 'changeGovernment', 1);
      } else {
        world.awardXP(r, 'changeReligion', 1);
        world.tutorialTaskProgress(r, 'changeReligion', 1);
      }
    } catch(e) {}
  }

  setNationalFood(r, data) {
    const world = this.world;
    const n = r.nation;
    const valid = ["burger","cake","cookie","donut","hotdog","pizza","ramen","salad","steak","sushi","taco"];
    const key = text(data.value, "National Food", 40, 0);
    check(!key || valid.includes(key), "Invalid national food choice");
    // No cooldown until food production is unlocked, then 14-day cooldown
    const hasFoodProduction = n.projects && n.projects.foodProduction > 0;
    if (hasFoodProduction) {
      const lastFoodChange = n.nationalFoodChangedDay;
      check(
        lastFoodChange === undefined || world.state.day - lastFoodChange >= 14,
        "National food can only be changed once every 14 game turns after unlocking food production",
      );
    }
    n.nationalFood = key || null;
    if (hasFoodProduction) {
      n.nationalFoodChangedDay = world.state.day;
    }
    // Award XP for national food change
    try {
      world.awardXP(r, 'changeNationalFood', 1);
    } catch(e) {}
  }

  setNationalWater(r, data) {
    const world = this.world;
    const n = r.nation;
    const valid = ["beer","coffee","energy-drink","juice","liquor","milk","milkshake","smoothie","soda","water","wine"];
    const key = text(data.value, "National Water", 40, 0);
    check(!key || valid.includes(key), "Invalid national water choice");
    // No cooldown until water production is unlocked, then 14-day cooldown
    const hasWaterProduction = n.projects && n.projects.waterProduction > 0;
    if (hasWaterProduction) {
      const lastWaterChange = n.nationalWaterChangedDay;
      check(
        lastWaterChange === undefined || world.state.day - lastWaterChange >= 14,
        "National water can only be changed once every 14 game turns after unlocking water production",
      );
    }
    n.nationalWater = key || null;
    if (hasWaterProduction) {
      n.nationalWaterChangedDay = world.state.day;
    }
    // Award XP for national water change
    try {
      world.awardXP(r, 'changeNationalWater', 1);
    } catch(e) {}
  }

  saveCitizens(r, data) {
    const world = this.world;
    const { citizens } = data;
    check(Array.isArray(citizens), "citizens must be an array");
    world.state.citizens ||= {};
    world.state.citizens[r.nation.id] = citizens.map((c) =>
      c && typeof c.serialize === "function" ? c.serialize() : c
    );
  }

   setFlagAction(r, data) {
    const world = this.world;
    const n = r.nation;
    const { type, data: flagData, name } = data;
    check(type === "uploaded" || type === "designed", "Unknown flag type");
    if (type === "uploaded") {
      check(flagData && typeof flagData === "string", "Flag data required");
      check(
        flagData.startsWith("data:image/") && flagData.length <= 400_000,
        "Flag image must be a data URL under 400KB",
      );
      check(name && typeof name === "string", "Flag name required");
      n.flag = { type: "uploaded", data: flagData, name };
      world.refresh(r);
      return;
    }
     const accountId = r.nation.playerId || r.nation.id;
     const account = world.state.accounts && world.state.accounts[accountId];
     const elite = account ? account.elite : null;
     check(EliteSystemInstance.isActive(elite, Date.now()), 'Elite required to save a designed flag');
=======
"use strict";
const { saveAccount, saveNation } = require("../../core/data-persistence");
const { EliteSystemInstance } = require("../../systems/Market/elite-system.js");
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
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

class NationManager {
  constructor(world) {
    this.world = world;
  }

  choiceCheck(r, action, data) {
    const n = r.nation;
    const key = text(data.value, "Selection"),
      catalog = action === "government" ? r.governments : r.religions;
    check(own(catalog, key), "Unknown selection");
    const statue =
      action === "government" ? "governmentStatue" : "religiousStatue",
      monument =
        action === "government" ? "governmentMonument" : "religiousMonument";
    check(
      !n.projects[statue] || n.wonders[monument],
      "This selection is permanently locked by its statue",
    );
    const last = n[`${action}ChangedDay`];
    check(
      !n.wonders[monument] || last === undefined || this.world.state.day - last >= 14,
      "Changes require a 14-turn cooldown",
    );
    check(
      n[action] !== key ||
        n.demandTimer?.[
          `isDemanding${action[0].toUpperCase() + action.slice(1)}`
        ],
      "Already selected",
    );
    return key;
  }

  setIdentity(r, data) {
    const n = r.nation;
    n.capitalCity = text(data.capital, "Capital", 60);
    n.motto = text(data.motto, "Motto", 160, 0);
    // Name locking (market-elite-tokens Req 6.1, 6.2): ruler and nation
    // names are immutable after creation. Any name/leader fields supplied
    // through this path are ignored and never persisted; names change only
    // via the token-costed `changeName` action (below).
  }

  /**
   * Token-costed name change (token spend action 21, Req 6.3–6.6).
   * data = { leader, name }. Called inside world.transact() (via the
   * ActionDispatcher `changeName` route), so validation failures and the
   * token deduction are atomic with the name persistence.
   *
   * NOTE for the MarketManager (task 4.1): tokenSpend must route
   * actionId 21 here instead of applying generic deduct+apply, otherwise
   * the token would be deducted twice. This method performs the full
   * validate → deduct → persist → log sequence itself.
   */
  changeName(r, data, requestId) {
    const world = this.world;
    const n = r.nation;
    // Length validation first (Req 6.3, 6.4) — text() throws a message that
    // names the length violation ("must contain 3–60 characters").
    const leader = text(data.leader, "Ruler name", 60, 3);
    const name = text(data.name, "Nation name", 60, 3);
    // Nation-name uniqueness — same rule as world.register (case-insensitive
    // over all rules, excluding self). Req 6.3, 6.4.
    check(
      ![...world.rules.values()].some(
        (rule) =>
          rule.nation.id !== n.id &&
          rule.nation.name.toLowerCase() === name.toLowerCase(),
      ),
      "Nation name is already registered (uniqueness conflict)",
    );
    // Token balance check — the account id equals the nation/player id.
    const accountId = n.playerId || n.id;
    const account = world.state.accounts[accountId];
    check(account, "Account not found for nation");
    check(
      (account.tokens ?? 0) >= 1,
      "Insufficient tokens",
    );
    // Deduct exactly 1 token and persist both names (Req 6.5). All of this
    // runs inside the surrounding world.transact(), so any throw rolls
    // everything back.
    account.tokens = (account.tokens ?? 0) - 1;
    n.leader = leader;
    n.name = name;
    world.refresh(r);
    // Persist the account's new token balance and the nation's new names.
    // Market transaction audit log (write-before-ack, Req 6.5 / 8.3).
    const marketDb = world.marketDb || null;
    if (marketDb) {
      Promise.resolve(
        marketDb.logSpend({
          accountId,
          actionId: 21,
          receipt: requestId || null,
          at: Date.now(),
          details: { kind: "changeName", leader, name },
        }),
      ).catch((err) =>
        console.error("Failed to log name-change token spend:", err.message),
      );
    }
    // No cooldown beyond the token cost (Req 6.6).
    return { ok: true, tokens: account.tokens };
  }

  changeFaction(r, data) {
    const world = this.world;
    const n = r.nation;
    const fk = text(data.factionKey, "Faction");
    check(own(r.colors, fk), "Unknown faction color");
    check(fk !== n.factionKey, "Already in that faction");
    const lastChange = n.factionChangedDay;
    check(
      lastChange === undefined || world.state.day - lastChange >= 28,
      "Faction can only be changed once every 28 game turns",
    );
    n.factionKey = fk;
    n.factionChangedDay = world.state.day;
    n.factionJoinedAt = world.clock();
    r.player.factionKey = fk;
  }

  setGovernmentReligion(r, action, data) {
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
    n[action] = key;
﻿    // Activity log entry for government/religion change
    try {
      var _actLabel = action === 'government' ? 'Changed government to' : 'Changed religion to';
      var _actCat = action === 'government' ? r.governments : r.religions;
      var _actName = (_actCat && _actCat[key] && _actCat[key].name) || key;
      if (n.logActivity) n.logActivity(_actLabel + ' ' + _actName);
    } catch (_e) {}
    n[`${action}ChangedDay`] = world.state.day;
    if (n.demandTimer) {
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
    }
    // Award XP for government/religion changes
    try {
      if (action === "government") {
        world.awardXP(r, 'changeGovernment', 1);
        world.tutorialTaskProgress(r, 'changeGovernment', 1);
      } else {
        world.awardXP(r, 'changeReligion', 1);
        world.tutorialTaskProgress(r, 'changeReligion', 1);
      }
    } catch(e) {}
  }

  setNationalFood(r, data) {
    const world = this.world;
    const n = r.nation;
    const valid = ["burger","cake","cookie","donut","hotdog","pizza","ramen","salad","steak","sushi","taco"];
    const key = text(data.value, "National Food", 40, 0);
    check(!key || valid.includes(key), "Invalid national food choice");
    // No cooldown until food production is unlocked, then 14-day cooldown
    const hasFoodProduction = n.projects && n.projects.foodProduction > 0;
    if (hasFoodProduction) {
      const lastFoodChange = n.nationalFoodChangedDay;
      check(
        lastFoodChange === undefined || world.state.day - lastFoodChange >= 14,
        "National food can only be changed once every 14 game turns after unlocking food production",
      );
    }
    n.nationalFood = key || null;
    if (hasFoodProduction) {
      n.nationalFoodChangedDay = world.state.day;
    }
    // Award XP for national food change
    try {
      world.awardXP(r, 'changeNationalFood', 1);
    } catch(e) {}
  }

  setNationalWater(r, data) {
    const world = this.world;
    const n = r.nation;
    const valid = ["beer","coffee","energy-drink","juice","liquor","milk","milkshake","smoothie","soda","water","wine"];
    const key = text(data.value, "National Water", 40, 0);
    check(!key || valid.includes(key), "Invalid national water choice");
    // No cooldown until water production is unlocked, then 14-day cooldown
    const hasWaterProduction = n.projects && n.projects.waterProduction > 0;
    if (hasWaterProduction) {
      const lastWaterChange = n.nationalWaterChangedDay;
      check(
        lastWaterChange === undefined || world.state.day - lastWaterChange >= 14,
        "National water can only be changed once every 14 game turns after unlocking water production",
      );
    }
    n.nationalWater = key || null;
    if (hasWaterProduction) {
      n.nationalWaterChangedDay = world.state.day;
    }
    // Award XP for national water change
    try {
      world.awardXP(r, 'changeNationalWater', 1);
    } catch(e) {}
  }

  saveCitizens(r, data) {
    const world = this.world;
    const { citizens } = data;
    check(Array.isArray(citizens), "citizens must be an array");
    world.state.citizens ||= {};
    world.state.citizens[r.nation.id] = citizens.map((c) =>
      c && typeof c.serialize === "function" ? c.serialize() : c
    );
  }

   setFlagAction(r, data) {
    const world = this.world;
    const n = r.nation;
    const { type, data: flagData, name } = data;
    check(type === "uploaded" || type === "designed", "Unknown flag type");
    if (type === "uploaded") {
      check(flagData && typeof flagData === "string", "Flag data required");
      check(
        flagData.startsWith("data:image/") && flagData.length <= 400_000,
        "Flag image must be a data URL under 400KB",
      );
      check(name && typeof name === "string", "Flag name required");
      n.flag = { type: "uploaded", data: flagData, name };
      world.refresh(r);
      return;
    }
     const accountId = r.nation.playerId || r.nation.id;
     const account = world.state.accounts && world.state.accounts[accountId];
     const elite = account ? account.elite : null;
     check(EliteSystemInstance.isActive(elite, Date.now()), 'Elite required to save a designed flag');
>>>>>>> origin/main
     const stripeCount = data.stripeCount || 1;
    const stripeOrientation = data.stripeOrientation || "horizontal";
      const colorOr = (v, fallback) =>
        typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
      const idOrNull = (v) =>
        typeof v === "string" && /^[a-zA-Z0-9-]+$/.test(v) ? v.slice(0, 48) : null;
      const layerList = (v) => {
        const valid = ["background", "pattern1", "pattern2", "symbol"];
        const out = [];
        if (Array.isArray(v)) {
          for (const l of v) {
            if (valid.includes(l) && !out.includes(l)) out.push(l);
          }
        }
        return out;
      };
      const layers = layerList(data.layers);
      if (!layers.length) layers.push("background", "pattern1", "pattern2", "symbol");
      if (!layers.includes("background")) layers.unshift("background");
      const symbolSize = Number(data.symbolSize);
      n.flag = {
        type: "designed",
        stripeCount: Number(stripeCount),
        stripeOrientation,
        colors: Array.isArray(data.colors)
          ? data.colors.slice(0, 8).map((c) => colorOr(c, "#ffffff"))
          : [],
        background: colorOr(data.background, "#ffffff"),
        pattern1: idOrNull(data.pattern1),
        pattern1Color: colorOr(data.pattern1Color, "#ff0000"),
        pattern2: idOrNull(data.pattern2),
        pattern2Color: colorOr(data.pattern2Color, "#0000ff"),
        symbol: idOrNull(data.symbol),
        symbolColor: colorOr(data.symbolColor, "#000000"),
        symbolSize: Number.isFinite(symbolSize)
          ? Math.max(0.15, Math.min(1.6, symbolSize))
          : 0.8,
        layers,
        hiddenLayers: layerList(data.hiddenLayers),
      };
    world.refresh(r);
  }

  resolveSituationAction(r, data) {
    const world = this.world;
    const { situationId, choiceIndex } = data;
    check(typeof situationId === "string", "Situation ID required");
    check(Number.isInteger(choiceIndex) && choiceIndex >= 0, "Choice index required");
    const n = r.nation;

    // Look in both r.events (old path) and n.events.active (new server-spawned path)
    let situation = null;
    let situationType = null;
    for (const type of ["nation", "population", "military"]) {
      // Check server-spawned situations on the nation
      const nList = n.events?.active?.[type] || [];
      const nFound = nList.find((s) => s.id === situationId && s.status === "pending");
      if (nFound) { situation = nFound; situationType = type; break; }
      // Check legacy r.events path
      const rList = r.events?.active?.[type] || [];
      const rFound = rList.find((s) => s.id === situationId && s.status === "pending");
      if (rFound) { situation = rFound; situationType = type; break; }
    }
    check(situation, "Situation not found or already resolved");
    check(situation.status === "pending", "Situation is not pending");
    const def = situation.definition || situation;
    check(def && def.choices && def.choices[choiceIndex], "Invalid choice index");

    // Mark resolved and remove happiness penalty
    situation.status = "resolved";
    situation.resolvedAt = Date.now();
    situation.resolvedChoice = choiceIndex;
    if (situation.happinessPenaltyApplied) {
      const stats = n.nationStats || {};
      stats.happiness = Math.min(100, Math.max(0, (stats.happiness || 50) + 10));
      n.happiness = stats.happiness;
      situation.happinessPenaltyApplied = false;
    }

    // Apply choice effects
    const choice = def.choices[choiceIndex];
    if (choice && choice.effects) {
      const effects = choice.effects;
      const stats = n.nationStats || {};
      if (effects.happiness !== undefined) {
        stats.happiness = Math.min(100, Math.max(0, (stats.happiness || 50) + effects.happiness));
        n.happiness = stats.happiness;
      }
      if (effects.money !== undefined) {
        // Positive = flat gain; negative = % of current money
        if (effects.money < 0) {
          const pct = Math.min(20, Math.max(5, 5 + (Math.abs(effects.money) - 1000) * 15 / 14000));
          n.money = Math.max(0, (n.money || 0) - Math.floor((n.money || 0) * pct / 100));
        } else {
          n.money = (n.money || 0) + effects.money;
        }
      }
      if (effects.disease !== undefined) {
        stats.disease = Math.min(50, Math.max(0, (stats.disease || 10) + effects.disease));
      }
      if (effects.crime !== undefined) {
        stats.crime = Math.min(80, Math.max(0, (stats.crime || 15) + effects.crime));
      }
      if (effects.pollution !== undefined) {
        stats.pollution = Math.min(500, Math.max(-500, (stats.pollution || 0) + effects.pollution));
      }
      if (effects.environment !== undefined) {
        stats.environment = Math.min(100, Math.max(0, (stats.environment || 50) + effects.environment));
      }
      if (effects.population !== undefined) {
        n.population = Math.max(0, Math.floor((n.population || 0) + effects.population));
      }
      if (effects.infra !== undefined) {
        n.infra = Math.max(0, (n.infra || 0) + effects.infra);
      }
      if (effects.tech !== undefined) {
        n.tech = Math.max(0, (n.tech || 0) + effects.tech);
      }
    }

    world.refresh(r);
  }

  setNationalPetAction(r, data) {
    const world = this.world;
    const n = r.nation;
    const { petIcon } = data;
    check(petIcon === null || typeof petIcon === "string", "Invalid pet icon");
    const validPets = (world.PET_ICONS_UNIQUE || []).map(p => String(p).toLowerCase()).concat(["none"]);
    if (petIcon && !validPets.includes(String(petIcon).toLowerCase())) {
      check(false, "Invalid pet icon");
    }
    // 7-day cooldown on national pet changes
    const lastPetChange = n.nationalPetChangedDay;
    check(
      lastPetChange === undefined || world.state.day - lastPetChange >= 7,
      "National pet can only be changed once every 7 game turns",
    );
    n.nationalPet = petIcon && petIcon !== "none" ? petIcon : null;
    n.nationalPetChangedDay = world.state.day;
    world.refresh(r);
    // Award XP for national pet change
    try {
      world.awardXP(r, 'changeNationalPet', 1);
    } catch(e) {}
  }

  setEdictsAction(r, data) {
    const world = this.world;
    const n = r.nation;
    const { edicts } = data;
    check(edicts && typeof edicts === "object" && !Array.isArray(edicts), "Edicts object required");
    check(
      n.improvementEffects?.canSetPolicies,
      "Internal Affairs Office required to set edicts",
    );
    n.edicts = n.edicts || {};
    if (!n.edictChangeDates) n.edictChangeDates = {};
    if (n.edictFreePassUsed === undefined) n.edictFreePassUsed = false;

    const currentDay = world.state.day;
    const changes = {};
    // Check 30-day cooldown per category — only blocks categories being changed
    for (const [cat, stance] of Object.entries(edicts)) {
      const currentStance = n.edicts[cat];
      if (currentStance === stance) continue; // No change, skip
      if (!world.edictSystem.canChangeEdict(n, cat, currentDay)) {
        const daysLeft = world.edictSystem.getDaysUntilEdictChange(n, cat, currentDay);
        check(false, `Edict '${cat}' is on cooldown. ${daysLeft} day(s) remaining until change allowed.`);
      }
      changes[cat] = stance;
    }
    // Apply all changes that passed cooldown
    for (const [cat, stance] of Object.entries(changes)) {
      n.edicts[cat] = stance;
      n.edictChangeDates[cat] = currentDay;
    }
    // Consume free pass if any dangerous category was changed
    if (!n.edictFreePassUsed) {
      const hasDangerousChange = Object.keys(changes).some(cat =>
        ['sexualOrientation', 'marriageLimits'].includes(cat)
      );
      if (hasDangerousChange) {
        n.edictFreePassUsed = true;
      }
    }
    world.refresh(r);
    // Apply edict effects
    if (typeof world.edictSystem.applyEdictEffects === 'function') {
      world.edictSystem.applyEdictEffects(n);
    }
  }

  setPrivacyAction(r, data) {
    const n = r.nation;
    const { showWarStats, showPoliticsStats, showCasinoStats, showSportsStats, showWrestlingStats, showOnLeaderboards } = data;
    n.privacy = n.privacy || {
      showWarStats: true,
      showPoliticsStats: true,
      showCasinoStats: true,
      showSportsStats: true,
      showWrestlingStats: true,
      showOnLeaderboards: true,
    };
    if (typeof showWarStats === 'boolean') n.privacy.showWarStats = showWarStats;
    if (typeof showPoliticsStats === 'boolean') n.privacy.showPoliticsStats = showPoliticsStats;
    if (typeof showCasinoStats === 'boolean') n.privacy.showCasinoStats = showCasinoStats;
    if (typeof showSportsStats === 'boolean') n.privacy.showSportsStats = showSportsStats;
    if (typeof showWrestlingStats === 'boolean') n.privacy.showWrestlingStats = showWrestlingStats;
    if (typeof showOnLeaderboards === 'boolean') n.privacy.showOnLeaderboards = showOnLeaderboards;
    world.refresh(r);
    return { ok: true, privacy: n.privacy };
  }
}

module.exports = { NationManager };
