<<<<<<< HEAD
"use strict";
const { clone } = require("../rules");
const tutorialContent = require("../../systems/Tutorial/tutorial-content.js");
const tutorialTasks = require("../../systems/Tutorial/tutorial-tasks.js");
const ThemeRegistry = require("../../core/theme-registry.js");
const { EliteSystemInstance } = require("../../systems/Market/elite-system.js");
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}
function tutorialFindTask(taskId) {
  for (const t of tutorialTasks) {
    if (t.id === taskId) return t;
  }
  return null;
}
function tutorialStateFor(world, nationId) {
  const st = world.state.tutorialState || (world.state.tutorialState = {});
  return st[nationId] || (st[nationId] = { seen: {}, claimed: {}, taskProgress: {} });
}
function tutorialGetRandomReward() {
  const pool = tutorialTasks.randomRewardPool;
  return pool[Math.floor(Math.random() * pool.length)];
}
function tutorialGrantTaskReward(r, task) {
  const nation = r.nation;
  nation.money = (nation.money || 0) + 0; // no currency per task
  const rewardKey = tutorialGetRandomReward();
  if (rewardKey === "key1") {
    nation.equipment = nation.equipment || {};
    nation.equipment.keys = nation.equipment.keys || {};
    nation.equipment.keys.key1 = (nation.equipment.keys.key1 || 0) + 1;
  } else if (rewardKey === "chest1") {
    nation.equipment.chests = nation.equipment.chests || {};
    nation.equipment.chests.chest1 = (nation.equipment.chests.chest1 || 0) + 1;
  }
  if (r.player && typeof r.player._awardExperience === "function") {
    r.player._awardExperience(task.xp || 100, "Tutorial task: " + task.title);
  }
  return rewardKey;
}
function tutorialGrantCompletionReward(r) {
  const cr = tutorialTasks.completionReward;
  const nation = r.nation;
  if (cr.currency) nation.money = (nation.money || 0) + cr.currency;
  if (cr.xp && r.player && typeof r.player._awardExperience === "function") {
    r.player._awardExperience(cr.xp, "Tutorial Complete");
  }
  if (cr.resources) {
    nation.resources = nation.resources || {};
    for (const [key, amount] of Object.entries(cr.resources)) {
      nation.resources[key] = (nation.resources[key] || 0) + amount;
    }
  }
}
function tutorialTaskProgress(world, nationId, trigger, multiplier = 1) {
  const ts = tutorialStateFor(world, nationId);
  ts.taskProgress[trigger] = (ts.taskProgress[trigger] || 0) + multiplier;
  if (typeof world.markDirty === "function") world.markDirty("goals", nationId);
}
function tutorialAllTasksClaimed(world, nationId) {
  const ts = tutorialStateFor(world, nationId);
  return tutorialTasks.every((t) => !!ts.claimed[t.id]);
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}

function tutorialFindGoal(goalId) {
  for (const entry of tutorialContent) {
    if (entry.goal && entry.goal.id === goalId) return entry;
  }
  return null;
}
function tutorialStateFor(world, nationId) {
  const st = world.state.tutorialState || (world.state.tutorialState = {});
  const ts = st[nationId] || (st[nationId] = { seen: {}, claimed: {}, taskProgress: {} });
  ts.taskProgress ||= {};
  return ts;
}
function tutorialGrantReward(r, rewards) {
  const nation = r.nation;
  if (rewards.currency) {
    nation.money = (nation.money || 0) + rewards.currency;
  }
  if (rewards.keys) {
    nation.equipment = nation.equipment || {};
    nation.equipment.keys = nation.equipment.keys || {};
    nation.equipment.keys.key1 = (nation.equipment.keys.key1 || 0) + rewards.keys;
  }
  if (rewards.chests) {
    nation.equipment.chests = nation.equipment.chests || {};
    nation.equipment.chests.chest1 = (nation.equipment.chests.chest1 || 0) + rewards.chests;
  }
  if (rewards.resources) {
    nation.resources = nation.resources || {};
    for (const [key, amount] of Object.entries(rewards.resources)) {
      nation.resources[key] = (nation.resources[key] || 0) + amount;
    }
  }
}

class ActionDispatcher {
  constructor(world, categories) {
    this.world = world;
    this.categories = categories;
  }

  command(id, action, data = {}, requestId) {
    const world = this.world;
    world.advance(world.clock());
    check(typeof action === "string", "Action required");
    check(
      data && typeof data === "object" && !Array.isArray(data),
      "Invalid action data",
    );
    check(
      typeof requestId === "string" && /^[a-zA-Z0-9-]{8,80}$/.test(requestId),
      "Request id required",
    );
    const receiptKey = `${id}:${requestId}`;
    if (own(world.state.receipts, receiptKey)) return;
    return world.transact(() => {
      const r = world.nation(id),
        n = r.nation;
      const previousXP = r.player.totalExperience;
      const xpMultiplier = n.motionModifiers?.xp || 1;
      world.runAction(r, action, data);
      const earnedXP = r.player.totalExperience - previousXP;
      if (earnedXP > 0 && xpMultiplier > 1)
        r.player._awardExperience(
          Math.floor(earnedXP * (xpMultiplier - 1)),
          "Forum XP bonus",
        );
      for (const rule of world.rules.values()) world.refresh(rule);
      world.state.receipts[receiptKey] = world.clock();
      const receipts = Object.entries(world.state.receipts).sort(
        (a, b) => a[1] - b[1],
      );
      for (const [key] of receipts.slice(
        0,
        Math.max(0, receipts.length - 5000),
      ))
        delete world.state.receipts[key];
      world.markDirty("market", receiptKey);
      n.lastActive = world.clock();
    });
  }

  runAction(r, action, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id,
      now = world.clock();
    switch (action) {
      case "build":
      case "demolish": {
        world.markDirty("nations", id);
        const { category, key } = data,
          q = world.buildingMgr.buildingQuote(r, category, key),
          def = r[category][this.categories[category][1]][key];
        check(
          action === "build" ? q.canBuild : q.canDestroy,
          (action === "build" ? q.reasons : q.destroyReasons).join("; "),
        );
        if (action === "build") {
          world.pay(n, q.cost);
          n[category][key] = q.owned + 1;
          n.buildingBasis ||= {};
          n.buildingBasis[category] ||= {};
          n.buildingBasis[category][key] ||= [];
          n.buildingBasis[category][key].push(clone(q.cost));
          if (category === "wonders") {
            n.buildTimers ||= {};
            n.buildTimers.wonders = world.state.day;
          }
          r.player._onBuildingConstructed();
          tutorialTaskProgress(world, r.nation.id, category === "improvements" ? "buildImprovement" : category === "projects" ? "buildProject" : "buildWonder", 1);
        } else {
          const rate = n.projects.salvageYard
            ? { improvements: 0.33, projects: 0.25, wonders: 0.17 }[category] *
              (n.wonders.enhancedSalvage ? 2 : 1)
            : 0;
          const paid = n.buildingBasis?.[category]?.[key]?.pop() || def.cost;
          world.pay(
            n,
            Object.fromEntries(
              Object.entries(paid).map(([k, v]) => [k, Math.floor(v * rate)]),
            ),
            -1,
          );
          n[category][key]--;
        }
        break;
      }
      case "buyUnit":
        world.markDirty("nations", id);
        world.militaryMgr.buyUnit(r, data.type, quantity(data.amount));
        break;
      case "sellUnit":
        world.markDirty("nations", id);
        world.militaryMgr.sellUnit(r, data.type, quantity(data.amount));
        break;
      case "develop": {
        world.markDirty("nations", id);
        world.buildingMgr.develop(r, data);
        break;
      }
      case "developSell": {
        world.markDirty("nations", id);
        world.buildingMgr.developSell(r, data);
        break;
      }
      case "elect":
        world.markDirty("nations", id);
        world.markDirty("votes", id);
        world.electionMgr.elect(r, data);
        break;
      case "claim": {
        world.markDirty("nations", id);
        world.markDirty("map", `${data.x},${data.y}`);
        const result = world._mapSys.claim(world, r, data.x, data.y);
        if (!result.ok) throw new Error(result.reason);
        r.player._onTerritoryClaimed?.();
        tutorialTaskProgress(world, r.nation.id, "buyLand", 1);
        break;
      }
      case "moveNation": {
        world.markDirty("nations", id);
        world.markDirty("map", `${data.x},${data.y}`);
        const moveResult = world._moveSys.relocate(world, r, data.x, data.y);
        if (!moveResult.ok) throw new Error(moveResult.reason);
        break;
      }
      case "identity":
        world.markDirty("nations", id);
        world.markDirty("accounts", id);
        world.nationMgr.setIdentity(r, data);
        break;
      case "changeFaction":
        world.markDirty("nations", id);
        world.nationMgr.changeFaction(r, data);
        break;
      case "government":
        world.markDirty("nations", id);
        world.nationMgr.setGovernmentReligion(r, "government", data);
        break;
      case "religion":
        world.markDirty("nations", id);
        world.nationMgr.setGovernmentReligion(r, "religion", data);
        break;
      case "nationalFood":
        world.markDirty("nations", id);
        world.nationMgr.setNationalFood(r, data);
        break;
      case "nationalWater":
        world.markDirty("nations", id);
        world.nationMgr.setNationalWater(r, data);
        break;
      case "saveCitizens":
        // Citizen records keyed by citizen UUID
        world.markDirty("citizens");
        world.nationMgr.saveCitizens(r, data);
        break;
      case "manufacturing":
        world.markDirty("nations", id);
        if (!r.resources?.manufacturingRecipes) {
          throw new Error("No manufacturing recipes defined");
        }
        check(
          own(r.resources.manufacturingRecipes, data.product) &&
            typeof data.enabled === "boolean",
          "Invalid production setting",
        );
        n.manufacturing[data.product] = data.enabled;
        break;
      case "manufacture": {
        world.markDirty("nations", id);
        if (!r.resources?.manufacturingRecipes) {
          throw new Error("No manufacturing recipes defined");
        }
        check(
          own(r.resources.manufacturingRecipes, data.product),
          "Unknown recipe",
        );
        check(n.improvements.assemblyPlant > 0, "Assembly Plant required");
        const recipe = r.resources.manufacturingRecipes[data.product],
          amount = quantity(data.amount, 10000),
          cost = Object.fromEntries(
            Object.entries(recipe.inputs).map(([k, v]) => [k, v * amount]),
          );
        check(!world.affordability(n, cost).length, "Insufficient ingredients");
        world.pay(n, cost);
        n.resources[data.product] += recipe.output * amount;
        break;
      }
      case "startResearch":
        world.markDirty("nations", id);
        world.researchMgr.startResearch(r, data);
        break;
      case "cancelResearch":
        world.markDirty("nations", id);
        world.researchMgr.cancelResearch(r, data);
        break;
      case "skill":
        world.markDirty("nations", id);
        world.researchMgr.allocateSkill(r, data);
        break;
      case "legendary":
        world.markDirty("nations", id);
        world.researchMgr.goLegendary(r, data);
        break;
      case "legendarySkill":
        world.markDirty("nations", id);
        world.researchMgr.allocateLegendarySkill(r, data);
        break;
      case "teamCreate":
      case "teamUpgrade":
      case "teamStarter":
      case "teamRelease":
      case "teamSign":
      case "teamBet":
      case "teamSetSub":
      case "teamDraft":
      case "teamTrain":
      case "teamExtendContract":
        // Sports records are keyed by team/match/player ids (not nation id),
        // so mark the whole per-sport domains dirty to persist any change.
        world.markDirty("sports-basketball");
        world.markDirty("sports-hockey");
        world.markDirty("sports-soccer");
        world.markDirty("sports-football");
        world.markDirty("sports-meta");
        world.markDirty("nations", id);
        world.sportsMgr.teamAction(r, action, data);
        break;
      case "wrestlingCreatePromotion":
      case "wrestlingChangeAiringDay":
      case "wrestlingBookMatch":
      case "wrestlingRemoveMatch":
      case "wrestlingSetWeeklyCard":
      case "wrestlingUpgradeArena":
      case "wrestlingSetTicketPrice":
      case "wrestlingDraftWrestler":
      case "wrestlingReleaseWrestler":
      case "wrestlingExtendContract":
      case "wrestlingTrainWrestler":
      case "wrestlingChangeFeaturedMatch":
      case "wrestlingSetSignatureMove":
      case "wrestlingSetFinisherMove":
      case "wrestlingSetMoveSet":
      case "wrestlingCreateTagTeam":
      case "wrestlingDissolveTagTeam":
      case "wrestlingVacateTitle":
      case "wrestlingMassPpvRegisterWrestler":
        // Wrestling records keyed by wrestler/promotion ids (not nation id)
        world.markDirty("wrestling");
        world.markDirty("nations", id);
        if (action === "wrestlingCreatePromotion") {
          world.tutorialTaskProgress(r, 'ownWrestlingPromotion', 1);
        }
        if (action === "wrestlingDraftWrestler") {
          world.tutorialTaskProgress(r, 'draftPlayer', 1);
          world.tutorialTaskProgress(r, 'signWrestler', 1);
        }
        if (action === "wrestlingBookMatch" || action === "wrestlingSetWeeklyCard") {
          world.tutorialTaskProgress(r, 'doShow', 1);
        }
        world.sportsMgr.wrestlingAction(r, action, data);
        break;
      case "tradePropose":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.proposeTradeAction(r, data);
        break;
      case "tradeRespond":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToTradeAction(r, data);
        break;
      case "tradeCancel":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.trade(r, "cancelOffer", data);
        break;
      case "offer":
      case "acceptOffer":
      case "cancelOffer":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.trade(r, action, data);
        break;
      case "worldBankLoan":
      case "worldBankRepay":
      case "worldBankBuy":
      case "worldBankSell":
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        world.tradeMgr.worldBankAction(r, action, data);
        break;
      case "fundDiseaseCure":
        world.markDirty("global", "global_state");
        world.markDirty("nations", id);
        world.diseaseMgr.fundGlobalDiseaseCure(r, data.amount);
        break;
      case "currencyBuy":
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        world.tradeMgr.currencyBuy(r, data);
        break;
      case "currencySell":
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        world.tradeMgr.currencySell(r, data);
        break;
      case "lotteryPurchase": {
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        const count = Number(data.count);
        const picks = data.ticketPicks;
        world.lotteryMgr.lotteryPurchase(r, count, picks);
        break;
      }
      case "lotteryClaim": {
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        const ticketId = data.ticketId;
        world.lotteryMgr.lotteryClaim(r, ticketId);
        if (world.aiManager?.notifyEvent) world.aiManager.notifyEvent(world, "lotteryWon", { nationId: n.id });
        break;
      }
      case "casinoSetCardSet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardSet } = data;
        world.casinoMgr.casinoSetCardSet(r, cardSet);
        break;
      }
      case "casinoSpinWheel": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        return world.casinoMgr.casinoSpinWheel(r);
      }
      case "casinoBuyKeno": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { petIds, wager } = data;
        return world.casinoMgr.casinoBuyKeno(r, petIds, wager);
      }
      case "casinoDrawKeno": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        return world.casinoMgr.casinoDrawKeno(r);
      }
      case "casinoClaimKenoWin": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { ticketId } = data;
        return world.casinoMgr.casinoClaimKenoWin(r, ticketId);
      }
      case "casinoGetKenoStats": {
        return world.casinoMgr.casinoGetKenoStats(r);
      }
      case "casinoBuyScratchOff": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardId } = data;
        return world.casinoMgr.casinoBuyScratchOff(r, cardId);
      }
      case "casinoRevealScratchOff": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardId, tileIndex } = data;
        return world.casinoMgr.casinoRevealScratchOff(r, cardId, tileIndex);
      }
      case "casinoClaimScratchOffWin": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardId: claimCardId } = data;
        return world.casinoMgr.casinoClaimScratchOffWin(r, claimCardId);
      }
      case "casinoGetScratchOffStats": {
        return world.casinoMgr.casinoGetScratchOffStats(r);
      }
      case "casinoGetStats": {
        return world.casinoMgr.casinoGetStats(r);
      }
      case "casinoJoinTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex } = data;
        return world.casinoMgr.casinoJoinTable(r, tableId, seatIndex);
      }
      case "casinoLeaveTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoLeaveTable(r, tableId);
      }
      case "casinoListTables": {
        return world.casinoMgr.casinoListTables(r);
      }
      case "casinoPlaceBet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex, amount } = data;
        return world.casinoMgr.casinoPlaceBet(r, tableId, seatIndex, amount);
      }
      case "casinoBlackjackHit": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId } = data;
        return world.casinoMgr.casinoBlackjackHit(r, bjTableId);
      }
      case "casinoBlackjackStand": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId2 } = data;
        return world.casinoMgr.casinoBlackjackStand(r, bjTableId2);
      }
      case "casinoBlackjackDouble": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId3 } = data;
        return world.casinoMgr.casinoBlackjackDouble(r, bjTableId3);
      }
      case "casinoBlackjackSplit": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId4 } = data;
        return world.casinoMgr.casinoBlackjackSplit(r, bjTableId4);
      }
      case "casinoBlackjackSurrender": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId5 } = data;
        return world.casinoMgr.casinoBlackjackSurrender(r, bjTableId5);
      }
      case "casinoBlackjackInsurance": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId6, accept } = data;
        return world.casinoMgr.casinoBlackjackInsurance(r, bjTableId6, accept);
      }
      case "casinoResolveInsurance": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId6b } = data;
        return world.casinoMgr.casinoResolveInsurance(r, bjTableId6b);
      }
      case "casinoGetTableState": {
        return world.casinoMgr.casinoGetTableState(r, data.tableId);
      }
      case "casinoGetTableList": {
        return world.casinoMgr.casinoGetTableList(r);
      }
      case "casinoDealInitial": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId8 } = data;
        return world.casinoMgr.casinoDealInitial(r, bjTableId8);
      }
      case "casinoSettleBlackjack": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId9 } = data;
        return world.casinoMgr.casinoSettleBlackjack(r, bjTableId9);
      }
      case "casinoDiceCreateTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { dieSize, diceCount, minBet, maxBet, autoRoll } = data;
        return world.casinoMgr.casinoDiceCreateTable(
          r,
          dieSize,
          diceCount,
          minBet,
          maxBet,
          autoRoll,
        );
      }
      case "casinoDiceJoinTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex } = data;
        return world.casinoMgr.casinoDiceJoinTable(r, tableId, seatIndex);
      }
      case "casinoDiceLeaveTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoDiceLeaveTable(r, tableId);
      }
      case "casinoDiceListTables": {
        return world.casinoMgr.casinoDiceListTables(r);
      }
      case "casinoDicePlaceBet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex, betType, target, amount } = data;
        return world.casinoMgr.casinoDicePlaceBet(
          r,
          tableId,
          seatIndex,
          betType,
          target,
          amount,
        );
      }
      case "casinoDiceBackBet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex, betId, amount } = data;
        return world.casinoMgr.casinoDiceBackBet(r, tableId, seatIndex, betId, amount);
      }
      case "casinoDiceRoll": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoDiceRoll(r, tableId);
      }
      case "casinoDiceGetTableState": {
        return world.casinoMgr.casinoDiceGetTableState(r, data.tableId);
      }
      case "casinoDiceGetBetMenu": {
        return world.casinoMgr.casinoDiceGetBetMenu(r, data.dieSize, data.diceCount);
      }
      case "casinoDiceSetShooter": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex } = data;
        return world.casinoMgr.casinoDiceSetShooter(r, tableId, seatIndex);
      }
      case "casinoDiceResetTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoDiceResetTable(r, tableId);
      }
      case "casinoSetDiceSettings": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        // Canonical keys are diceType/diceStyle (ui settings). Legacy callers
        // Canonical keys are diceType/diceStyle (ui settings). Legacy callers
        // sent diceSet/diceColor ∈ {red,blue,green,gold,silver,obsidian};
        // gold/silver/obsidian map to the nearest Dice asset color.
        const legacyDiceColor = { gold: 'yellow', silver: 'white', obsidian: 'black' };
        let diceType = data.diceType || data.diceColor || data.diceSet;
        if (diceType && legacyDiceColor[diceType]) diceType = legacyDiceColor[diceType];
        let diceStyle = data.diceStyle;
        if (diceStyle === 'numbers') diceStyle = 'digits';
        return world.casinoMgr.casinoSetDiceSettings(r, diceType, diceStyle);
      }
      case "allianceCreate":
      case "allianceApply":
      case "allianceReview":
      case "allianceEditSettings":
      case "allianceSettings":
      case "allianceRole":
      case "allianceLeave":
      case "allianceKick":
      case "allianceTransfer":
      case "allianceDeposit":
      case "allianceWithdraw":
      case "allianceUpgradeSkill":
      case "allianceRemoveTreaty":
        // Alliance records keyed by alliance UUID (not nation id)
        world.markDirty("alliances");
        world.markDirty("nations", id);
        world.diplomacyMgr.allianceAction(r, action, data);
        break;
      case "proposeMotion":
      case "vote":
        // Motion records keyed by motion UUID
        world.markDirty("motions");
        world.markDirty("nations", id);
        world.forumMgr.forumAction(r, action, data);
        break;
      case "article":
        // Article/comment records keyed by UUID
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.createArticle(r, data);
        break;
      case "editArticle":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.editArticle(r, data);
        break;
      case "deleteArticle":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.deleteArticle(r, data);
        break;
      case "comment":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.addComment(r, data);
        break;
      case "react":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.addReaction(r, data);
        break;
      case "chatReact":
        // Message records keyed by message UUID
        world.markDirty("messages");
        world.markDirty("nations", id);
        world.chatMgr.addChatReaction(r, data);
        break;
      case "newsCommentEdit":
        world.chatMgr.editComment(r, data);
        break;
      case "newsCommentDelete":
        world.chatMgr.deleteComment(r, data);
        break;
      case "message":
        // Message records keyed by message UUID
        world.markDirty("messages");
        world.markDirty("nations", id);
        world.chatMgr.sendMessage(r, data);
        break;
       case "settings": {
         world.markDirty("accounts", id);
         world.markDirty("nations", id);
         const { group, key } = data;
         let value = data.value;
         try {
           const { ensureSettingsDefaults } = require('../../entities/Player');
           ensureSettingsDefaults(r.player);
         } catch (e) {}
        const UI_KEYS = new Set([
          'musicEnabled', 'musicVolume', 'theme', 'textSize', 'reduceMotion',
          'nameFont', 'nameColor', 'nameColorAccent', 'diceType', 'diceStyle', 'cardSet',
          'thematicMusic', 'musicThemes'
        ]);
        const TEXT_SIZES = new Set(['small', 'normal', 'large', 'larger']);
        const NAME_FONTS = new Set(['system', 'serif', 'monospace', 'cursive', 'fantasy', 'times', 'arial', 'verdana', 'trebuchet', 'gotham', 'palatino', 'garamond']);
        const DICE_TYPES = new Set(['white', 'black', 'blue', 'green', 'purple', 'red', 'yellow']);
        const DICE_STYLES = new Set(['dots', 'digits']);
        const CARD_SETS = new Set(['artistic', 'classic', 'dark', 'light', 'off-white', 'white-red']);
        const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
        const INVENTORY_KEYS = new Set(['reverseTierOrder', 'categoryOrder']);

        check(
          ['notifications', 'privacy', 'ui', 'inventory'].includes(group),
          'Invalid setting group'
        );

        if (group === 'notifications' || group === 'privacy') {
          // Key must already exist on the player's settings object
          // Support nested channel keys like "warDeclared.channels.inGame"
          const isChannelKey = key.includes('.channels.');
          check(
            r.player.settings?.[group] !== undefined &&
            (own(r.player.settings[group], key) || isChannelKey),
            'Invalid setting key'
          );
          check(typeof value === 'boolean', 'Invalid boolean setting');
        } else if (group === 'ui') {
          check(UI_KEYS.has(key), 'Invalid setting key');
          if (key === 'musicVolume') {
            check(
              Number.isInteger(value) && value >= 0 && value <= 100,
              'musicVolume must be an integer 0–100'
            );
          }
          if (key === 'textSize') {
            check(TEXT_SIZES.has(value), 'Invalid textSize');
          }
          if (key === 'nameColor' || key === 'nameColorAccent') {
            check(typeof value === 'string' && COLOR_RE.test(value), 'Invalid color');
          }
          if (key === 'nameFont') {
            check(NAME_FONTS.has(value), 'Invalid nameFont');
          }
          if (key === 'musicEnabled' || key === 'reduceMotion') {
            check(typeof value === 'boolean', 'Invalid boolean setting');
          }
          if (key === 'diceType') {
            check(DICE_TYPES.has(value), 'Invalid diceType');
          }
          if (key === 'diceStyle') {
            check(DICE_STYLES.has(value), 'Invalid diceStyle');
          }
          if (key === 'cardSet') {
            check(CARD_SETS.has(value), 'Invalid cardSet');
          }
          if (key === 'theme') {
            // Theme registry is the single source of truth. Elite themes
            // may be saved only while Elite is active or in 7-day grace;
            // legacy aliases (sea, cyberpunk, obsidian, aurum) migrate to
            // current keys and are persisted in migrated form.
            const accountId = r.nation.playerId || r.nation.id;
            const account = world.state.accounts && world.state.accounts[accountId];
            const elite = account ? account.elite : null;
            const now = Date.now();
            const eligible = EliteSystemInstance.isActive(elite, now) || EliteSystemInstance.inGrace(elite, now);
            const verdict = ThemeRegistry.validateThemeForSave(value, eligible);
            check(verdict.ok, verdict.error || 'Invalid theme');
            value = verdict.key;
          }
          if (key === 'thematicMusic') {
            check(typeof value === 'boolean', 'Invalid boolean setting');
          }
          if (key === 'musicThemes') {
            check(
              Array.isArray(value) && value.every((t) => typeof t === 'string'),
              'Invalid musicThemes'
            );
            check(value.length > 0, 'musicThemes must not be empty');
          }
        } else if (group === 'inventory') {
          check(INVENTORY_KEYS.has(key), 'Invalid setting key');
          if (key === 'reverseTierOrder') {
            check(typeof value === 'boolean', 'Invalid boolean setting');
          }
          if (key === 'categoryOrder') {
            check(value && typeof value === 'object' && !Array.isArray(value), 'categoryOrder must be an object');
            const categoryEntries = Object.entries(value);
            check(categoryEntries.length <= 32, 'categoryOrder has too many categories');
            for (const [cat, ids] of categoryEntries) {
              check(typeof cat === 'string' && cat.length > 0 && cat.length <= 64, 'Invalid categoryOrder category');
              check(Array.isArray(ids) && ids.length <= 512, 'categoryOrder values must be arrays of item ids');
              check(ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 128), 'Invalid categoryOrder item id');
            }
          }
        }

        // Route to correct location
        if (group === 'inventory') {
          r.player.settings.inventoryLayout = r.player.settings.inventoryLayout || {};
          r.player.settings.inventoryLayout[key] = value;
        } else {
          r.player.settings[group] = r.player.settings[group] || {};
          r.player.settings[group][key] = value;
        }
        
        // Also update nation privacy settings if group is 'privacy'
        if (group === 'privacy') {
          r.nation.privacy = r.nation.privacy || {
            showWarStats: true,
            showPoliticsStats: true,
            showCasinoStats: true,
            showSportsStats: true,
            showWrestlingStats: true,
            showOnLeaderboards: true,
          };
          r.nation.privacy[key] = value;
        }
        break;
      }
      case "treatyPropose":
      case "treatyRespond":
      case "treatyCancel":
      case "relationship":
      case "aid":
      case "aidRespond":
        // Treaty records keyed by treaty UUID; aid stored in trades domain
        world.markDirty("treaties");
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.diplomacyMgr.diplomacyAction(r, action, data);
        break;
      case "proposeAid":
        // Aid stored in trades domain (keyed by aid UUID)
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.proposeAidAction(r, data);
        break;
      case "respondToAid":
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToAidAction(r, data);
        break;
      case "proposeTrade":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.proposeTradeAction(r, data);
        break;
      case "respondToTrade":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToTradeAction(r, data);
        break;
      case "respondToCounter":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToCounterAction(r, data);
        break;
      case "warRespond":
        // War records keyed by war UUID
        world.markDirty("wars");
        world.markDirty("nations", id);
        world.warMgr.warRespond(r, id, data);
        break;
      case "joinWar":
        world.markDirty("wars");
        world.markDirty("nations", id);
        world.warMgr.joinWar(r, id, data);
        break;
      case "declareWar":
      case "attack":
      case "peace":
      case "setCounter":
        world.markDirty("wars");
        world.markDirty("nations", id);
        world.warMgr.warAction(r, action, data);
        break;
      case "setFlag":
        world.markDirty("nations", id);
        world.nationMgr.setFlagAction(r, data);
        break;
      case "resolveSituation":
        world.markDirty("nations", id);
        world.nationMgr.resolveSituationAction(r, data);
        break;
      case "setNationalPet":
        world.markDirty("nations", id);
        world.nationMgr.setNationalPetAction(r, data);
        break;
      case "setEdicts":
        world.markDirty("nations", id);
        world.nationMgr.setEdictsAction(r, data);
        break;
      case "cureDisease":
        world.markDirty("nations", id);
        world.markDirty("global", "global_state");
        world.diseaseMgr.cureDiseaseAction(r, data);
        break;
      case "openChest":
        world.markDirty("nations", id);
        world.equipmentMgr.openChestAction(r, data);
        break;
      case "equipItem":
        world.markDirty("nations", id);
        world.equipmentMgr.equipItemAction(r, data);
        break;
      case "unequipItem":
        world.markDirty("nations", id);
        world.equipmentMgr.unequipItemAction(r, data);
        break;
      case "useRepairItem":
        world.markDirty("nations", id);
        world.equipmentMgr.useRepairItemAction(r, data);
        break;
      case "buyKey":
        world.markDirty("nations", id);
        world.equipmentMgr.buyKeyAction(r, data);
        break;
      case "buyChest":
        world.markDirty("nations", id);
        world.equipmentMgr.buyChestAction(r, data);
        break;
      case "tokenSpend":
        // Market receipts keyed by composite id, so mark whole domain
        world.markDirty("market");
        world.markDirty("nations", id);
        return world.marketMgr.tokenSpendAction(r, data);
      case "changeName":
        world.markDirty("nations", id);
        world.markDirty("accounts", id);
        return world.nationMgr.changeName(r, data, r._requestId);
      case "setCosmetics": {
        const accountId = r.nation.playerId || r.nation.id;
        world.markDirty("accounts", accountId);
        world.markDirty("market");
        return world.marketMgr.setCosmetics(accountId, data.prefs || data);
      }
      case "claimGoal": {
        world.markDirty("goals", id);
        const { period, goalId } = data;
        check(
          ['daily', 'weekly', 'monthly'].includes(period),
          'Invalid period'
        );
        check(typeof goalId === 'string' && goalId.length > 0, 'Invalid goalId');
        const goalSys = world.goalSystems.get(r.nation.id);
        check(goalSys, 'Goal system not found for this account');
        goalSys.claimGoal(goalId, period);
        break;
      }
      case "tutorialRead": {
        world.markDirty("goals", id);
        const { entryId } = data;
        check(typeof entryId === 'string' && entryId.length > 0, 'Invalid entryId');
        const ts = tutorialStateFor(world, r.nation.id);
        ts.seen[entryId] = true;
        break;
      }
      case "tutorialClaimTask": {
        world.markDirty("goals", id);
        const { taskId } = data;
        check(typeof taskId === 'string' && taskId.length > 0, 'Invalid taskId');
        const task = tutorialFindTask(taskId);
        check(task, 'Tutorial task not found');
        const ts = tutorialStateFor(world, r.nation.id);
        check(!ts.claimed[taskId], 'Tutorial task already claimed');

        // Validate task completion
        let complete = false;
        if (task.trigger === "readTab") {
          const entries = tutorialContent.filter((e) => e.tab === task.tab);
          const ids = entries.map((e) => e.id);
          complete = ids.length > 0 && ids.every((id) => !!ts.seen[id]);
        } else if (task.trigger === "playCasinoGames") {
          complete = Array.isArray(ts.casinoGamesPlayed) && ts.casinoGamesPlayed.length >= 5;
        } else {
          complete = (ts.taskProgress[task.trigger] || 0) >= task.target;
        }
        check(complete, 'Tutorial task not yet complete');

        // Grant reward
        const rewardKey = tutorialGrantTaskReward(r, task);
        ts.claimed[taskId] = true;

        // Check if all tasks are now claimed -> grant completion reward
        if (tutorialAllTasksClaimed(world, r.nation.id)) {
          tutorialGrantCompletionReward(r);
          ts._completionRewardGranted = true;
          // Mark tutorial complete for award system
          n.statistics = n.statistics || {};
          n.statistics.tutorialComplete = 1;
        }

        break;
      }
      case "claimPeriodBonus": {
        world.markDirty("goals", id);
        const { period } = data;
        check(
          ['daily', 'weekly', 'monthly'].includes(period),
          'Invalid period'
        );
        const goalSys = world.goalSystems.get(r.nation.id);
        check(goalSys, 'Goal system not found for this account');
        goalSys.claimPeriodBonus(period);
        break;
      }
      case "refreshGoals": {
        world.markDirty("goals", id);
        const { period } = data;
        check(
          ['daily', 'weekly', 'monthly'].includes(period),
          'Invalid period'
        );
        const goalSys = world.goalSystems.get(r.nation.id);
        check(goalSys, 'Goal system not found for this account');
        goalSys.refreshGoals(period);
        break;
      }
      case "blockApiKey": {
        world.markDirty("accounts", data.targetNationId);
        // Admin command: block an API key for a target nation
        const { targetNationId } = data;
        check(typeof targetNationId === 'string' && targetNationId.length > 0, 'Invalid targetNationId');
        check(r.player.isAdmin === true || r.nation.adminLevel >= 1, 'Admin permission required');

        const { DatabaseManager_Instance } = require('../../core/database-manager');
        const accountDb = DatabaseManager_Instance.get('accounts');
        if (!accountDb) throw new Error('Account database not available');

        const account = accountDb.findById(targetNationId, ['admin']);
        if (!account) throw new Error('Account not found for target nation');
        if (!account.apiKey) throw new Error('Target account has no API key');

        account.apiKeyBlocked = true;
        accountDb.update(targetNationId, account).catch(() => {});
        break;
      }
      case "unblockApiKey": {
        world.markDirty("accounts", data.targetNationId);
        // Admin command: unblock an API key for a target nation
        const { targetNationId } = data;
        check(typeof targetNationId === 'string' && targetNationId.length > 0, 'Invalid targetNationId');
        check(r.player.isAdmin === true || r.nation.adminLevel >= 1, 'Admin permission required');

        const { DatabaseManager_Instance } = require('../../core/database-manager');
        const accountDb = DatabaseManager_Instance.get('accounts');
        if (!accountDb) throw new Error('Account database not available');

        const account = accountDb.findById(targetNationId, ['admin']);
        if (!account) throw new Error('Account not found for target nation');
        if (!account.apiKey) throw new Error('Target account has no API key');

        account.apiKeyBlocked = false;
        accountDb.update(targetNationId, account).catch(() => {});
        break;
      }
      case "revealApiKey": {
        const accountId = r.nation.playerId || r.nation.id;
        world.markDirty("accounts", accountId);
        // Set the showOnce flag so the full API key is returned in the next view
        const { DatabaseManager_Instance } = require('../../core/database-manager');
        const accountDb = DatabaseManager_Instance.get('accounts');
        if (!accountDb) throw new Error('Account database not available');

        const account = accountDb.findById(accountId, ['admin']);
        if (!account) throw new Error('Account not found');
        if (!account.apiKey) throw new Error('Account has no API key');

        account.apiKeyShowOnce = true;
        accountDb.update(accountId, account).catch(() => {});
        break;
      }
      default:
=======
"use strict";
const { clone } = require("../rules");
const tutorialContent = require("../../systems/Tutorial/tutorial-content.js");
const tutorialTasks = require("../../systems/Tutorial/tutorial-tasks.js");
const ThemeRegistry = require("../../core/theme-registry.js");
const { EliteSystemInstance } = require("../../systems/Market/elite-system.js");
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}
function tutorialFindTask(taskId) {
  for (const t of tutorialTasks) {
    if (t.id === taskId) return t;
  }
  return null;
}
function tutorialStateFor(world, nationId) {
  const st = world.state.tutorialState || (world.state.tutorialState = {});
  return st[nationId] || (st[nationId] = { seen: {}, claimed: {}, taskProgress: {} });
}
function tutorialGetRandomReward() {
  const pool = tutorialTasks.randomRewardPool;
  return pool[Math.floor(Math.random() * pool.length)];
}
function tutorialGrantTaskReward(r, task) {
  const nation = r.nation;
  nation.money = (nation.money || 0) + 0; // no currency per task
  const rewardKey = tutorialGetRandomReward();
  if (rewardKey === "key1") {
    nation.equipment = nation.equipment || {};
    nation.equipment.keys = nation.equipment.keys || {};
    nation.equipment.keys.key1 = (nation.equipment.keys.key1 || 0) + 1;
  } else if (rewardKey === "chest1") {
    nation.equipment.chests = nation.equipment.chests || {};
    nation.equipment.chests.chest1 = (nation.equipment.chests.chest1 || 0) + 1;
  }
  if (r.player && typeof r.player._awardExperience === "function") {
    r.player._awardExperience(task.xp || 100, "Tutorial task: " + task.title);
  }
  return rewardKey;
}
function tutorialGrantCompletionReward(r) {
  const cr = tutorialTasks.completionReward;
  const nation = r.nation;
  if (cr.currency) nation.money = (nation.money || 0) + cr.currency;
  if (cr.xp && r.player && typeof r.player._awardExperience === "function") {
    r.player._awardExperience(cr.xp, "Tutorial Complete");
  }
  if (cr.resources) {
    nation.resources = nation.resources || {};
    for (const [key, amount] of Object.entries(cr.resources)) {
      nation.resources[key] = (nation.resources[key] || 0) + amount;
    }
  }
}
function tutorialTaskProgress(world, nationId, trigger, multiplier = 1) {
  const ts = tutorialStateFor(world, nationId);
  ts.taskProgress[trigger] = (ts.taskProgress[trigger] || 0) + multiplier;
  if (typeof world.markDirty === "function") world.markDirty("goals", nationId);
}
function tutorialAllTasksClaimed(world, nationId) {
  const ts = tutorialStateFor(world, nationId);
  return tutorialTasks.every((t) => !!ts.claimed[t.id]);
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}

function tutorialFindGoal(goalId) {
  for (const entry of tutorialContent) {
    if (entry.goal && entry.goal.id === goalId) return entry;
  }
  return null;
}
function tutorialStateFor(world, nationId) {
  const st = world.state.tutorialState || (world.state.tutorialState = {});
  const ts = st[nationId] || (st[nationId] = { seen: {}, claimed: {}, taskProgress: {} });
  ts.taskProgress ||= {};
  return ts;
}
function tutorialGrantReward(r, rewards) {
  const nation = r.nation;
  if (rewards.currency) {
    nation.money = (nation.money || 0) + rewards.currency;
  }
  if (rewards.keys) {
    nation.equipment = nation.equipment || {};
    nation.equipment.keys = nation.equipment.keys || {};
    nation.equipment.keys.key1 = (nation.equipment.keys.key1 || 0) + rewards.keys;
  }
  if (rewards.chests) {
    nation.equipment.chests = nation.equipment.chests || {};
    nation.equipment.chests.chest1 = (nation.equipment.chests.chest1 || 0) + rewards.chests;
  }
  if (rewards.resources) {
    nation.resources = nation.resources || {};
    for (const [key, amount] of Object.entries(rewards.resources)) {
      nation.resources[key] = (nation.resources[key] || 0) + amount;
    }
  }
}

class ActionDispatcher {
  constructor(world, categories) {
    this.world = world;
    this.categories = categories;
  }

  command(id, action, data = {}, requestId) {
    const world = this.world;
    world.advance(world.clock());
    check(typeof action === "string", "Action required");
    check(
      data && typeof data === "object" && !Array.isArray(data),
      "Invalid action data",
    );
    check(
      typeof requestId === "string" && /^[a-zA-Z0-9-]{8,80}$/.test(requestId),
      "Request id required",
    );
    const receiptKey = `${id}:${requestId}`;
    if (own(world.state.receipts, receiptKey)) return;
    return world.transact(() => {
      const r = world.nation(id),
        n = r.nation;
      const previousXP = r.player.totalExperience;
      const xpMultiplier = n.motionModifiers?.xp || 1;
      world.runAction(r, action, data);
      const earnedXP = r.player.totalExperience - previousXP;
      if (earnedXP > 0 && xpMultiplier > 1)
        r.player._awardExperience(
          Math.floor(earnedXP * (xpMultiplier - 1)),
          "Forum XP bonus",
        );
      for (const rule of world.rules.values()) world.refresh(rule);
      world.state.receipts[receiptKey] = world.clock();
      const receipts = Object.entries(world.state.receipts).sort(
        (a, b) => a[1] - b[1],
      );
      for (const [key] of receipts.slice(
        0,
        Math.max(0, receipts.length - 5000),
      ))
        delete world.state.receipts[key];
      world.markDirty("market", receiptKey);
      n.lastActive = world.clock();
    });
  }

  runAction(r, action, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id,
      now = world.clock();
    switch (action) {
      case "build":
      case "demolish": {
        world.markDirty("nations", id);
        const { category, key } = data,
          q = world.buildingMgr.buildingQuote(r, category, key),
          def = r[category][this.categories[category][1]][key];
        check(
          action === "build" ? q.canBuild : q.canDestroy,
          (action === "build" ? q.reasons : q.destroyReasons).join("; "),
        );
        if (action === "build") {
          world.pay(n, q.cost);
          n[category][key] = q.owned + 1;
          n.buildingBasis ||= {};
          n.buildingBasis[category] ||= {};
          n.buildingBasis[category][key] ||= [];
          n.buildingBasis[category][key].push(clone(q.cost));
          if (category === "wonders") {
            n.buildTimers ||= {};
            n.buildTimers.wonders = world.state.day;
          }
          r.player._onBuildingConstructed();
          tutorialTaskProgress(world, r.nation.id, category === "improvements" ? "buildImprovement" : category === "projects" ? "buildProject" : "buildWonder", 1);
        } else {
          const rate = n.projects.salvageYard
            ? { improvements: 0.33, projects: 0.25, wonders: 0.17 }[category] *
              (n.wonders.enhancedSalvage ? 2 : 1)
            : 0;
          const paid = n.buildingBasis?.[category]?.[key]?.pop() || def.cost;
          world.pay(
            n,
            Object.fromEntries(
              Object.entries(paid).map(([k, v]) => [k, Math.floor(v * rate)]),
            ),
            -1,
          );
          n[category][key]--;
        }
        break;
      }
      case "buyUnit":
        world.markDirty("nations", id);
        world.militaryMgr.buyUnit(r, data.type, quantity(data.amount));
        break;
      case "sellUnit":
        world.markDirty("nations", id);
        world.militaryMgr.sellUnit(r, data.type, quantity(data.amount));
        break;
      case "develop": {
        world.markDirty("nations", id);
        world.buildingMgr.develop(r, data);
        break;
      }
      case "developSell": {
        world.markDirty("nations", id);
        world.buildingMgr.developSell(r, data);
        break;
      }
      case "elect":
        world.markDirty("nations", id);
        world.markDirty("votes", id);
        world.electionMgr.elect(r, data);
        break;
      case "claim": {
        world.markDirty("nations", id);
        world.markDirty("map", `${data.x},${data.y}`);
        const result = world._mapSys.claim(world, r, data.x, data.y);
        if (!result.ok) throw new Error(result.reason);
        r.player._onTerritoryClaimed?.();
        tutorialTaskProgress(world, r.nation.id, "buyLand", 1);
        break;
      }
      case "moveNation": {
        world.markDirty("nations", id);
        world.markDirty("map", `${data.x},${data.y}`);
        const moveResult = world._moveSys.relocate(world, r, data.x, data.y);
        if (!moveResult.ok) throw new Error(moveResult.reason);
        break;
      }
      case "identity":
        world.markDirty("nations", id);
        world.markDirty("accounts", id);
        world.nationMgr.setIdentity(r, data);
        break;
      case "changeFaction":
        world.markDirty("nations", id);
        world.nationMgr.changeFaction(r, data);
        break;
      case "government":
        world.markDirty("nations", id);
        world.nationMgr.setGovernmentReligion(r, "government", data);
        break;
      case "religion":
        world.markDirty("nations", id);
        world.nationMgr.setGovernmentReligion(r, "religion", data);
        break;
      case "nationalFood":
        world.markDirty("nations", id);
        world.nationMgr.setNationalFood(r, data);
        break;
      case "nationalWater":
        world.markDirty("nations", id);
        world.nationMgr.setNationalWater(r, data);
        break;
      case "saveCitizens":
        // Citizen records keyed by citizen UUID
        world.markDirty("citizens");
        world.nationMgr.saveCitizens(r, data);
        break;
      case "manufacturing":
        world.markDirty("nations", id);
        if (!r.resources?.manufacturingRecipes) {
          throw new Error("No manufacturing recipes defined");
        }
        check(
          own(r.resources.manufacturingRecipes, data.product) &&
            typeof data.enabled === "boolean",
          "Invalid production setting",
        );
        n.manufacturing[data.product] = data.enabled;
        break;
      case "manufacture": {
        world.markDirty("nations", id);
        if (!r.resources?.manufacturingRecipes) {
          throw new Error("No manufacturing recipes defined");
        }
        check(
          own(r.resources.manufacturingRecipes, data.product),
          "Unknown recipe",
        );
        check(n.improvements.assemblyPlant > 0, "Assembly Plant required");
        const recipe = r.resources.manufacturingRecipes[data.product],
          amount = quantity(data.amount, 10000),
          cost = Object.fromEntries(
            Object.entries(recipe.inputs).map(([k, v]) => [k, v * amount]),
          );
        check(!world.affordability(n, cost).length, "Insufficient ingredients");
        world.pay(n, cost);
        n.resources[data.product] += recipe.output * amount;
        break;
      }
      case "startResearch":
        world.markDirty("nations", id);
        world.researchMgr.startResearch(r, data);
        break;
      case "cancelResearch":
        world.markDirty("nations", id);
        world.researchMgr.cancelResearch(r, data);
        break;
      case "skill":
        world.markDirty("nations", id);
        world.researchMgr.allocateSkill(r, data);
        break;
      case "legendary":
        world.markDirty("nations", id);
        world.researchMgr.goLegendary(r, data);
        break;
      case "legendarySkill":
        world.markDirty("nations", id);
        world.researchMgr.allocateLegendarySkill(r, data);
        break;
      case "teamCreate":
      case "teamUpgrade":
      case "teamStarter":
      case "teamRelease":
      case "teamSign":
      case "teamBet":
      case "teamSetSub":
      case "teamDraft":
      case "teamTrain":
      case "teamExtendContract":
        // Sports records are keyed by team/match/player ids (not nation id),
        // so mark the whole per-sport domains dirty to persist any change.
        world.markDirty("sports-basketball");
        world.markDirty("sports-hockey");
        world.markDirty("sports-soccer");
        world.markDirty("sports-football");
        world.markDirty("sports-meta");
        world.markDirty("nations", id);
        world.sportsMgr.teamAction(r, action, data);
        break;
      case "wrestlingCreatePromotion":
      case "wrestlingChangeAiringDay":
      case "wrestlingBookMatch":
      case "wrestlingRemoveMatch":
      case "wrestlingSetWeeklyCard":
      case "wrestlingUpgradeArena":
      case "wrestlingSetTicketPrice":
      case "wrestlingDraftWrestler":
      case "wrestlingReleaseWrestler":
      case "wrestlingExtendContract":
      case "wrestlingTrainWrestler":
      case "wrestlingChangeFeaturedMatch":
      case "wrestlingSetSignatureMove":
      case "wrestlingSetFinisherMove":
      case "wrestlingSetMoveSet":
      case "wrestlingCreateTagTeam":
      case "wrestlingDissolveTagTeam":
      case "wrestlingVacateTitle":
      case "wrestlingMassPpvRegisterWrestler":
        // Wrestling records keyed by wrestler/promotion ids (not nation id)
        world.markDirty("wrestling");
        world.markDirty("nations", id);
        if (action === "wrestlingCreatePromotion") {
          world.tutorialTaskProgress(r, 'ownWrestlingPromotion', 1);
        }
        if (action === "wrestlingDraftWrestler") {
          world.tutorialTaskProgress(r, 'draftPlayer', 1);
          world.tutorialTaskProgress(r, 'signWrestler', 1);
        }
        if (action === "wrestlingBookMatch" || action === "wrestlingSetWeeklyCard") {
          world.tutorialTaskProgress(r, 'doShow', 1);
        }
        world.sportsMgr.wrestlingAction(r, action, data);
        break;
      case "tradePropose":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.proposeTradeAction(r, data);
        break;
      case "tradeRespond":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToTradeAction(r, data);
        break;
      case "tradeCancel":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.trade(r, "cancelOffer", data);
        break;
      case "offer":
      case "acceptOffer":
      case "cancelOffer":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.trade(r, action, data);
        break;
      case "worldBankLoan":
      case "worldBankRepay":
      case "worldBankBuy":
      case "worldBankSell":
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        world.tradeMgr.worldBankAction(r, action, data);
        break;
      case "fundDiseaseCure":
        world.markDirty("global", "global_state");
        world.markDirty("nations", id);
        world.diseaseMgr.fundGlobalDiseaseCure(r, data.amount);
        break;
      case "currencyBuy":
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        world.tradeMgr.currencyBuy(r, data);
        break;
      case "currencySell":
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        world.tradeMgr.currencySell(r, data);
        break;
      case "lotteryPurchase": {
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        const count = Number(data.count);
        const picks = data.ticketPicks;
        world.lotteryMgr.lotteryPurchase(r, count, picks);
        break;
      }
      case "lotteryClaim": {
        world.markDirty("worldbank", "world_bank");
        world.markDirty("nations", id);
        const ticketId = data.ticketId;
        world.lotteryMgr.lotteryClaim(r, ticketId);
        if (world.aiManager?.notifyEvent) world.aiManager.notifyEvent(world, "lotteryWon", { nationId: n.id });
        break;
      }
      case "casinoSetCardSet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardSet } = data;
        world.casinoMgr.casinoSetCardSet(r, cardSet);
        break;
      }
      case "casinoSpinWheel": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        return world.casinoMgr.casinoSpinWheel(r);
      }
      case "casinoBuyKeno": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { petIds, wager } = data;
        return world.casinoMgr.casinoBuyKeno(r, petIds, wager);
      }
      case "casinoDrawKeno": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        return world.casinoMgr.casinoDrawKeno(r);
      }
      case "casinoClaimKenoWin": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { ticketId } = data;
        return world.casinoMgr.casinoClaimKenoWin(r, ticketId);
      }
      case "casinoGetKenoStats": {
        return world.casinoMgr.casinoGetKenoStats(r);
      }
      case "casinoBuyScratchOff": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardId } = data;
        return world.casinoMgr.casinoBuyScratchOff(r, cardId);
      }
      case "casinoRevealScratchOff": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardId, tileIndex } = data;
        return world.casinoMgr.casinoRevealScratchOff(r, cardId, tileIndex);
      }
      case "casinoClaimScratchOffWin": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { cardId: claimCardId } = data;
        return world.casinoMgr.casinoClaimScratchOffWin(r, claimCardId);
      }
      case "casinoGetScratchOffStats": {
        return world.casinoMgr.casinoGetScratchOffStats(r);
      }
      case "casinoGetStats": {
        return world.casinoMgr.casinoGetStats(r);
      }
      case "casinoJoinTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex } = data;
        return world.casinoMgr.casinoJoinTable(r, tableId, seatIndex);
      }
      case "casinoLeaveTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoLeaveTable(r, tableId);
      }
      case "casinoListTables": {
        return world.casinoMgr.casinoListTables(r);
      }
      case "casinoPlaceBet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex, amount } = data;
        return world.casinoMgr.casinoPlaceBet(r, tableId, seatIndex, amount);
      }
      case "casinoBlackjackHit": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId } = data;
        return world.casinoMgr.casinoBlackjackHit(r, bjTableId);
      }
      case "casinoBlackjackStand": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId2 } = data;
        return world.casinoMgr.casinoBlackjackStand(r, bjTableId2);
      }
      case "casinoBlackjackDouble": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId3 } = data;
        return world.casinoMgr.casinoBlackjackDouble(r, bjTableId3);
      }
      case "casinoBlackjackSplit": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId4 } = data;
        return world.casinoMgr.casinoBlackjackSplit(r, bjTableId4);
      }
      case "casinoBlackjackSurrender": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId5 } = data;
        return world.casinoMgr.casinoBlackjackSurrender(r, bjTableId5);
      }
      case "casinoBlackjackInsurance": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId6, accept } = data;
        return world.casinoMgr.casinoBlackjackInsurance(r, bjTableId6, accept);
      }
      case "casinoResolveInsurance": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId6b } = data;
        return world.casinoMgr.casinoResolveInsurance(r, bjTableId6b);
      }
      case "casinoGetTableState": {
        return world.casinoMgr.casinoGetTableState(r, data.tableId);
      }
      case "casinoGetTableList": {
        return world.casinoMgr.casinoGetTableList(r);
      }
      case "casinoDealInitial": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId8 } = data;
        return world.casinoMgr.casinoDealInitial(r, bjTableId8);
      }
      case "casinoSettleBlackjack": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId: bjTableId9 } = data;
        return world.casinoMgr.casinoSettleBlackjack(r, bjTableId9);
      }
      case "casinoDiceCreateTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { dieSize, diceCount, minBet, maxBet, autoRoll } = data;
        return world.casinoMgr.casinoDiceCreateTable(
          r,
          dieSize,
          diceCount,
          minBet,
          maxBet,
          autoRoll,
        );
      }
      case "casinoDiceJoinTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex } = data;
        return world.casinoMgr.casinoDiceJoinTable(r, tableId, seatIndex);
      }
      case "casinoDiceLeaveTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoDiceLeaveTable(r, tableId);
      }
      case "casinoDiceListTables": {
        return world.casinoMgr.casinoDiceListTables(r);
      }
      case "casinoDicePlaceBet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex, betType, target, amount } = data;
        return world.casinoMgr.casinoDicePlaceBet(
          r,
          tableId,
          seatIndex,
          betType,
          target,
          amount,
        );
      }
      case "casinoDiceBackBet": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex, betId, amount } = data;
        return world.casinoMgr.casinoDiceBackBet(r, tableId, seatIndex, betId, amount);
      }
      case "casinoDiceRoll": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoDiceRoll(r, tableId);
      }
      case "casinoDiceGetTableState": {
        return world.casinoMgr.casinoDiceGetTableState(r, data.tableId);
      }
      case "casinoDiceGetBetMenu": {
        return world.casinoMgr.casinoDiceGetBetMenu(r, data.dieSize, data.diceCount);
      }
      case "casinoDiceSetShooter": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId, seatIndex } = data;
        return world.casinoMgr.casinoDiceSetShooter(r, tableId, seatIndex);
      }
      case "casinoDiceResetTable": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        const { tableId } = data;
        return world.casinoMgr.casinoDiceResetTable(r, tableId);
      }
      case "casinoSetDiceSettings": {
        world.markDirty("casino", "casino_state");
        world.markDirty("nations", id);
        // Canonical keys are diceType/diceStyle (ui settings). Legacy callers
        // Canonical keys are diceType/diceStyle (ui settings). Legacy callers
        // sent diceSet/diceColor ∈ {red,blue,green,gold,silver,obsidian};
        // gold/silver/obsidian map to the nearest Dice asset color.
        const legacyDiceColor = { gold: 'yellow', silver: 'white', obsidian: 'black' };
        let diceType = data.diceType || data.diceColor || data.diceSet;
        if (diceType && legacyDiceColor[diceType]) diceType = legacyDiceColor[diceType];
        let diceStyle = data.diceStyle;
        if (diceStyle === 'numbers') diceStyle = 'digits';
        return world.casinoMgr.casinoSetDiceSettings(r, diceType, diceStyle);
      }
      case "allianceCreate":
      case "allianceApply":
      case "allianceReview":
      case "allianceEditSettings":
      case "allianceSettings":
      case "allianceRole":
      case "allianceLeave":
      case "allianceKick":
      case "allianceTransfer":
      case "allianceDeposit":
      case "allianceWithdraw":
      case "allianceUpgradeSkill":
      case "allianceRemoveTreaty":
        // Alliance records keyed by alliance UUID (not nation id)
        world.markDirty("alliances");
        world.markDirty("nations", id);
        world.diplomacyMgr.allianceAction(r, action, data);
        break;
      case "proposeMotion":
      case "vote":
        // Motion records keyed by motion UUID
        world.markDirty("motions");
        world.markDirty("nations", id);
        world.forumMgr.forumAction(r, action, data);
        break;
      case "article":
        // Article/comment records keyed by UUID
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.createArticle(r, data);
        break;
      case "editArticle":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.editArticle(r, data);
        break;
      case "deleteArticle":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.deleteArticle(r, data);
        break;
      case "comment":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.addComment(r, data);
        break;
      case "react":
        world.markDirty("forum");
        world.markDirty("nations", id);
        world.chatMgr.addReaction(r, data);
        break;
      case "chatReact":
        // Message records keyed by message UUID
        world.markDirty("messages");
        world.markDirty("nations", id);
        world.chatMgr.addChatReaction(r, data);
        break;
      case "newsCommentEdit":
        world.chatMgr.editComment(r, data);
        break;
      case "newsCommentDelete":
        world.chatMgr.deleteComment(r, data);
        break;
      case "message":
        // Message records keyed by message UUID
        world.markDirty("messages");
        world.markDirty("nations", id);
        world.chatMgr.sendMessage(r, data);
        break;
       case "settings": {
         world.markDirty("accounts", id);
         world.markDirty("nations", id);
         const { group, key } = data;
         let value = data.value;
         try {
           const { ensureSettingsDefaults } = require('../../entities/Player');
           ensureSettingsDefaults(r.player);
         } catch (e) {}
        const UI_KEYS = new Set([
          'musicEnabled', 'musicVolume', 'theme', 'textSize', 'reduceMotion',
          'nameFont', 'nameColor', 'nameColorAccent', 'diceType', 'diceStyle', 'cardSet',
          'thematicMusic', 'musicThemes'
        ]);
        const TEXT_SIZES = new Set(['small', 'normal', 'large', 'larger']);
        const NAME_FONTS = new Set(['system', 'serif', 'monospace', 'cursive', 'fantasy', 'times', 'arial', 'verdana', 'trebuchet', 'gotham', 'palatino', 'garamond']);
        const DICE_TYPES = new Set(['white', 'black', 'blue', 'green', 'purple', 'red', 'yellow']);
        const DICE_STYLES = new Set(['dots', 'digits']);
        const CARD_SETS = new Set(['artistic', 'classic', 'dark', 'light', 'off-white', 'white-red']);
        const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
        const INVENTORY_KEYS = new Set(['reverseTierOrder', 'categoryOrder']);

        check(
          ['notifications', 'privacy', 'ui', 'inventory'].includes(group),
          'Invalid setting group'
        );

        if (group === 'notifications' || group === 'privacy') {
          // Key must already exist on the player's settings object
          // Support nested channel keys like "warDeclared.channels.inGame"
          const isChannelKey = key.includes('.channels.');
          check(
            r.player.settings?.[group] !== undefined &&
            (own(r.player.settings[group], key) || isChannelKey),
            'Invalid setting key'
          );
          check(typeof value === 'boolean', 'Invalid boolean setting');
        } else if (group === 'ui') {
          check(UI_KEYS.has(key), 'Invalid setting key');
          if (key === 'musicVolume') {
            check(
              Number.isInteger(value) && value >= 0 && value <= 100,
              'musicVolume must be an integer 0–100'
            );
          }
          if (key === 'textSize') {
            check(TEXT_SIZES.has(value), 'Invalid textSize');
          }
          if (key === 'nameColor' || key === 'nameColorAccent') {
            check(typeof value === 'string' && COLOR_RE.test(value), 'Invalid color');
          }
          if (key === 'nameFont') {
            check(NAME_FONTS.has(value), 'Invalid nameFont');
          }
          if (key === 'musicEnabled' || key === 'reduceMotion') {
            check(typeof value === 'boolean', 'Invalid boolean setting');
          }
          if (key === 'diceType') {
            check(DICE_TYPES.has(value), 'Invalid diceType');
          }
          if (key === 'diceStyle') {
            check(DICE_STYLES.has(value), 'Invalid diceStyle');
          }
          if (key === 'cardSet') {
            check(CARD_SETS.has(value), 'Invalid cardSet');
          }
          if (key === 'theme') {
            // Theme registry is the single source of truth. Elite themes
            // may be saved only while Elite is active or in 7-day grace;
            // legacy aliases (sea, cyberpunk, obsidian, aurum) migrate to
            // current keys and are persisted in migrated form.
            const accountId = r.nation.playerId || r.nation.id;
            const account = world.state.accounts && world.state.accounts[accountId];
            const elite = account ? account.elite : null;
            const now = Date.now();
            const eligible = EliteSystemInstance.isActive(elite, now) || EliteSystemInstance.inGrace(elite, now);
            const verdict = ThemeRegistry.validateThemeForSave(value, eligible);
            check(verdict.ok, verdict.error || 'Invalid theme');
            value = verdict.key;
          }
          if (key === 'thematicMusic') {
            check(typeof value === 'boolean', 'Invalid boolean setting');
          }
          if (key === 'musicThemes') {
            check(
              Array.isArray(value) && value.every((t) => typeof t === 'string'),
              'Invalid musicThemes'
            );
            const MUSIC_THEMES = new Set(['war', 'peace']);
            check(
              value.length > 0 && value.every((t) => MUSIC_THEMES.has(t)),
              'Invalid music theme'
            );
          }
        } else if (group === 'inventory') {
          check(INVENTORY_KEYS.has(key), 'Invalid setting key');
          if (key === 'reverseTierOrder') {
            check(typeof value === 'boolean', 'Invalid boolean setting');
          }
          if (key === 'categoryOrder') {
            check(value && typeof value === 'object' && !Array.isArray(value), 'categoryOrder must be an object');
            const categoryEntries = Object.entries(value);
            check(categoryEntries.length <= 32, 'categoryOrder has too many categories');
            for (const [cat, ids] of categoryEntries) {
              check(typeof cat === 'string' && cat.length > 0 && cat.length <= 64, 'Invalid categoryOrder category');
              check(Array.isArray(ids) && ids.length <= 512, 'categoryOrder values must be arrays of item ids');
              check(ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 128), 'Invalid categoryOrder item id');
            }
          }
        }

        // Route to correct location
        if (group === 'inventory') {
          r.player.settings.inventoryLayout = r.player.settings.inventoryLayout || {};
          r.player.settings.inventoryLayout[key] = value;
        } else {
          r.player.settings[group] = r.player.settings[group] || {};
          r.player.settings[group][key] = value;
        }
        
        // Also update nation privacy settings if group is 'privacy'
        if (group === 'privacy') {
          r.nation.privacy = r.nation.privacy || {
            showWarStats: true,
            showPoliticsStats: true,
            showCasinoStats: true,
            showSportsStats: true,
            showWrestlingStats: true,
            showOnLeaderboards: true,
          };
          r.nation.privacy[key] = value;
        }
        break;
      }
      case "treatyPropose":
      case "treatyRespond":
      case "treatyCancel":
      case "relationship":
      case "aid":
      case "aidRespond":
        // Treaty records keyed by treaty UUID; aid stored in trades domain
        world.markDirty("treaties");
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.diplomacyMgr.diplomacyAction(r, action, data);
        break;
      case "proposeAid":
        // Aid stored in trades domain (keyed by aid UUID)
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.proposeAidAction(r, data);
        break;
      case "respondToAid":
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToAidAction(r, data);
        break;
      case "proposeTrade":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.proposeTradeAction(r, data);
        break;
      case "respondToTrade":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToTradeAction(r, data);
        break;
      case "respondToCounter":
        // trades domain holds offers + aid (keyed by offer/aid UUID), so
        // mark the whole domain dirty to persist any trade/aid change.
        world.markDirty("trades");
        world.markDirty("nations", id);
        world.tradeMgr.respondToCounterAction(r, data);
        break;
      case "warRespond":
        // War records keyed by war UUID
        world.markDirty("wars");
        world.markDirty("nations", id);
        world.warMgr.warRespond(r, id, data);
        break;
      case "joinWar":
        world.markDirty("wars");
        world.markDirty("nations", id);
        world.warMgr.joinWar(r, id, data);
        break;
      case "declareWar":
      case "attack":
      case "peace":
      case "setCounter":
        world.markDirty("wars");
        world.markDirty("nations", id);
        world.warMgr.warAction(r, action, data);
        break;
      case "setFlag":
        world.markDirty("nations", id);
        world.nationMgr.setFlagAction(r, data);
        break;
      case "resolveSituation":
        world.markDirty("nations", id);
        world.nationMgr.resolveSituationAction(r, data);
        break;
      case "setNationalPet":
        world.markDirty("nations", id);
        world.nationMgr.setNationalPetAction(r, data);
        break;
      case "setEdicts":
        world.markDirty("nations", id);
        world.nationMgr.setEdictsAction(r, data);
        break;
      case "cureDisease":
        world.markDirty("nations", id);
        world.markDirty("global", "global_state");
        world.diseaseMgr.cureDiseaseAction(r, data);
        break;
      case "openChest":
        world.markDirty("nations", id);
        world.equipmentMgr.openChestAction(r, data);
        break;
      case "equipItem":
        world.markDirty("nations", id);
        world.equipmentMgr.equipItemAction(r, data);
        break;
      case "unequipItem":
        world.markDirty("nations", id);
        world.equipmentMgr.unequipItemAction(r, data);
        break;
      case "useRepairItem":
        world.markDirty("nations", id);
        world.equipmentMgr.useRepairItemAction(r, data);
        break;
      case "buyKey":
        world.markDirty("nations", id);
        world.equipmentMgr.buyKeyAction(r, data);
        break;
      case "buyChest":
        world.markDirty("nations", id);
        world.equipmentMgr.buyChestAction(r, data);
        break;
      case "tokenSpend":
        // Market receipts keyed by composite id, so mark whole domain
        world.markDirty("market");
        world.markDirty("nations", id);
        return world.marketMgr.tokenSpendAction(r, data);
      case "changeName":
        world.markDirty("nations", id);
        world.markDirty("accounts", id);
        return world.nationMgr.changeName(r, data, r._requestId);
      case "setCosmetics": {
        const accountId = r.nation.playerId || r.nation.id;
        world.markDirty("accounts", accountId);
        world.markDirty("market");
        return world.marketMgr.setCosmetics(accountId, data.prefs || data);
      }
      case "claimGoal": {
        world.markDirty("goals", id);
        const { period, goalId } = data;
        check(
          ['daily', 'weekly', 'monthly'].includes(period),
          'Invalid period'
        );
        check(typeof goalId === 'string' && goalId.length > 0, 'Invalid goalId');
        const goalSys = world.goalSystems.get(r.nation.id);
        check(goalSys, 'Goal system not found for this account');
        goalSys.claimGoal(goalId, period);
        break;
      }
      case "tutorialRead": {
        world.markDirty("goals", id);
        const { entryId } = data;
        check(typeof entryId === 'string' && entryId.length > 0, 'Invalid entryId');
        const ts = tutorialStateFor(world, r.nation.id);
        ts.seen[entryId] = true;
        break;
      }
      case "tutorialClaimTask": {
        world.markDirty("goals", id);
        const { taskId } = data;
        check(typeof taskId === 'string' && taskId.length > 0, 'Invalid taskId');
        const task = tutorialFindTask(taskId);
        check(task, 'Tutorial task not found');
        const ts = tutorialStateFor(world, r.nation.id);
        check(!ts.claimed[taskId], 'Tutorial task already claimed');

        // Validate task completion
        let complete = false;
        if (task.trigger === "readTab") {
          const entries = tutorialContent.filter((e) => e.tab === task.tab);
          const ids = entries.map((e) => e.id);
          complete = ids.length > 0 && ids.every((id) => !!ts.seen[id]);
        } else if (task.trigger === "playCasinoGames") {
          complete = Array.isArray(ts.casinoGamesPlayed) && ts.casinoGamesPlayed.length >= 5;
        } else {
          complete = (ts.taskProgress[task.trigger] || 0) >= task.target;
        }
        check(complete, 'Tutorial task not yet complete');

        // Grant reward
        const rewardKey = tutorialGrantTaskReward(r, task);
        ts.claimed[taskId] = true;

        // Check if all tasks are now claimed -> grant completion reward
        if (tutorialAllTasksClaimed(world, r.nation.id)) {
          tutorialGrantCompletionReward(r);
          ts._completionRewardGranted = true;
          // Mark tutorial complete for award system
          n.statistics = n.statistics || {};
          n.statistics.tutorialComplete = 1;
        }

        break;
      }
      case "claimPeriodBonus": {
        world.markDirty("goals", id);
        const { period } = data;
        check(
          ['daily', 'weekly', 'monthly'].includes(period),
          'Invalid period'
        );
        const goalSys = world.goalSystems.get(r.nation.id);
        check(goalSys, 'Goal system not found for this account');
        goalSys.claimPeriodBonus(period);
        break;
      }
      case "refreshGoals": {
        world.markDirty("goals", id);
        const { period } = data;
        check(
          ['daily', 'weekly', 'monthly'].includes(period),
          'Invalid period'
        );
        const goalSys = world.goalSystems.get(r.nation.id);
        check(goalSys, 'Goal system not found for this account');
        goalSys.refreshGoals(period);
        break;
      }
      case "blockApiKey": {
        world.markDirty("accounts", data.targetNationId);
        // Admin command: block an API key for a target nation
        const { targetNationId } = data;
        check(typeof targetNationId === 'string' && targetNationId.length > 0, 'Invalid targetNationId');
        check(r.player.isAdmin === true || r.nation.adminLevel >= 1, 'Admin permission required');

        const { DatabaseManager_Instance } = require('../../core/database-manager');
        const accountDb = DatabaseManager_Instance.get('accounts');
        if (!accountDb) throw new Error('Account database not available');

        const account = accountDb.findById(targetNationId, ['admin']);
        if (!account) throw new Error('Account not found for target nation');
        if (!account.apiKey) throw new Error('Target account has no API key');

        account.apiKeyBlocked = true;
        accountDb.update(targetNationId, account).catch(() => {});
        break;
      }
      case "unblockApiKey": {
        world.markDirty("accounts", data.targetNationId);
        // Admin command: unblock an API key for a target nation
        const { targetNationId } = data;
        check(typeof targetNationId === 'string' && targetNationId.length > 0, 'Invalid targetNationId');
        check(r.player.isAdmin === true || r.nation.adminLevel >= 1, 'Admin permission required');

        const { DatabaseManager_Instance } = require('../../core/database-manager');
        const accountDb = DatabaseManager_Instance.get('accounts');
        if (!accountDb) throw new Error('Account database not available');

        const account = accountDb.findById(targetNationId, ['admin']);
        if (!account) throw new Error('Account not found for target nation');
        if (!account.apiKey) throw new Error('Target account has no API key');

        account.apiKeyBlocked = false;
        accountDb.update(targetNationId, account).catch(() => {});
        break;
      }
      case "revealApiKey": {
        const accountId = r.nation.playerId || r.nation.id;
        world.markDirty("accounts", accountId);
        // Set the showOnce flag so the full API key is returned in the next view
        const { DatabaseManager_Instance } = require('../../core/database-manager');
        const accountDb = DatabaseManager_Instance.get('accounts');
        if (!accountDb) throw new Error('Account database not available');

        const account = accountDb.findById(accountId, ['admin']);
        if (!account) throw new Error('Account not found');
        if (!account.apiKey) throw new Error('Account has no API key');

        account.apiKeyShowOnce = true;
        accountDb.update(accountId, account).catch(() => {});
        break;
      }
      default:
>>>>>>> origin/main
        throw new Error("Unknown action");
    }
  }

  actionQuote(id, action, data = {}) {
    const world = this.world;
    const r = world.nation(id);
    const result = {
      revision: world.state.revision,
      canAct: false,
      reasons: [],
    };
    try {
      if (action === "develop") {
        quantity(data.amount, 1000);
        const simulated = createRules(world.state.day, r.snapshot());
        result.cost = { money: world.buildingMgr.develop(simulated, data, true) };
        check(
          r.nation.money >= result.cost.money,
          "Insufficient money for the full purchase",
        );
      } else if (action === "developSell") {
        quantity(data.amount, 1000);
        const kinds = { land: true, infra: true, tech: true };
        check(kinds[data.kind], 'Unknown development kind');
        const simulated = createRules(world.state.day, r.snapshot());
        const refund = world.buildingMgr.developSell(simulated, data, true);
        result.cost = { money: -refund };
        result.canAct = true;
      } else if (["government", "religion"].includes(action)) {
        world.nationMgr.choiceCheck(r, action, data);
      } else if (["declareWar", "attack"].includes(action)) {
        world.warMgr.warAction(r, action, data, true);
      } else if (action === "acceptOffer") {
        result.cost = world.tradeMgr.trade(r, action, data, true);
      } else if (action === "proposeMotion") {
        world.forumMgr.forumAction(r, action, data, true);
      } else if (action === "worldBankLoan") {
        const amount = quantity(data.amount, 1_000_000_000);
        check(
          Number.isSafeInteger(amount) && amount > 0,
          "Invalid loan amount",
        );
        const activeLoans = (r.nation.loans || []).filter(
          (l) => l.status === "active",
        );
        check(activeLoans.length < 3, "Maximum 3 active loans");
        check(
          amount <= Math.floor((r.nation.taxRevenue || 0) * 52),
          "Loan exceeds 1 year of tax revenue",
        );
      } else if (action === "worldBankBuy") {
        check(
          world.catalog().resources.includes(data.resource),
          "Unknown resource",
        );
        const amount = quantity(data.amount, 1_000_000);
        check(
          Number.isSafeInteger(amount) && amount > 0,
          "Invalid quantity",
        );
        const { buyPrice } = world.resourceSystem.getWorldBankPrice(
          data.resource,
          null,
          world.state.globalResources,
          r.nation,
          world.state.worldBank,
        );
        const inventory = world.state.worldBank.inventory[data.resource] || 0;
        check(inventory >= amount, "World Bank does not have enough stock");
        result.cost = { money: Math.floor(buyPrice * amount) };
        check(
          !world.affordability(r.nation, result.cost).length,
          "Insufficient funds",
        );
      } else if (action === "worldBankSell") {
        check(
          world.catalog().resources.includes(data.resource),
          "Unknown resource",
        );
        const amount = quantity(data.amount, 1_000_000);
        check(
          Number.isSafeInteger(amount) && amount > 0,
          "Invalid quantity",
        );
        check(
          world.resourceSystem.getResourceAmount(r.nation, data.resource) >=
            amount,
          "Not enough resources to sell",
        );
        const { sellPrice } = world.resourceSystem.getWorldBankPrice(
          data.resource,
          null,
          world.state.globalResources,
          r.nation,
          world.state.worldBank,
        );
        result.revenue = { money: Math.floor(sellPrice * amount) };
      } else throw new Error("This action has no preview");
      result.canAct = true;
    } catch (error) {
      result.reasons.push(error.message);
    }
    return result;
  }
}

module.exports = { ActionDispatcher, tutorialTaskProgress };

