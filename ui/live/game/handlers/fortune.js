"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action && target.dataset.action.startsWith("fortune:")) {
      const [, game, action] = target.dataset.action.split(":");
      var payload = JSON.parse(target.dataset.payload || "{}");

      // Client-only actions have no server handler - update local state only, do not POST.
      var clientOnly = {
        keno: ["togglePet", "autoSelect", "clear", "updateBet"],
        gamblerDice: ["setDiceStyle"],
        tarot: ["shuffle", "deal", "newReading", "setType", "setMode"],
      };
      var isClientOnly = (clientOnly[game] || []).includes(action);

      if (isClientOnly) {
        var handled = false;
        if (game === "keno") {
          if (action === "togglePet") { await window.KenoModalHandlers.togglePet(payload.pet); handled = true; }
          else if (action === "autoSelect") { await window.KenoModalHandlers.autoSelect(payload.count); handled = true; }
          else if (action === "clear") { await window.KenoModalHandlers.clear(); handled = true; }
          else if (action === "updateBet") { await window.KenoModalHandlers.updateBet(payload.bet); handled = true; }
        } else if (game === "gamblerDice" && action === "setDiceStyle") {
          await window.GamblerDiceModalHandlers.setDiceStyle(payload.diceStyle); handled = true;
        } else if (game === "tarot") {
          if (action === "shuffle") { await window.TarotModalHandlers.shuffle(); handled = true; }
          else if (action === "deal") { await window.TarotModalHandlers.deal(); handled = true; }
          else if (action === "newReading") { await window.TarotModalHandlers.newReading(); handled = true; }
          else if (action === "setType") { await window.TarotModalHandlers.setType(payload.type); handled = true; }
          else if (action === "setMode") { await window.TarotModalHandlers.setMode(payload.mode); handled = true; }
        }
        if (S.modalMode === "fortune" && S.modalFortuneGame === game && handled) G.fn.renderModal();
        return true;
      }

      // Server-handled actions: fortuneApi performs the single POST + re-render.
      // Handlers are invoked with the server result to sync client-side state (no duplicate POST).
      var result = await G.fn.fortuneApi(game, action, payload);
      if (!result || !result.ok) return true;

      if (game === "wheel" && action === "spin" && result.physics) {
        window.WheelModalAnimate(result.physics, result.slice);
      }
      if (game === "wheel" && action === "stop") {
        window.WheelModalStop();
      }
      if (game === "keno" && action === "buyTicket") {
        await window.KenoModalHandlers.buyTicketFromResult(payload.bet, result);
      }
      if (game === "blackjack") {
        if (action === "joinTable") await window.BlackjackModalHandlers.joinTableFromResult(result);
        else if (action === "placeBet") await window.BlackjackModalHandlers.placeBetFromResult(payload.amount, result);
        else if (action === "rebet") await window.BlackjackModalHandlers.rebetFromResult(result);
        else if (action === "dealInitial") await window.BlackjackModalHandlers.dealInitialFromResult(result);
        else if (action === "hit") await window.BlackjackModalHandlers.hitFromResult(result);
        else if (action === "stand") await window.BlackjackModalHandlers.standFromResult(result);
        else if (action === "doubleDown") await window.BlackjackModalHandlers.doubleDownFromResult(result);
        else if (action === "split") await window.BlackjackModalHandlers.splitFromResult(result);
        else if (action === "surrender") await window.BlackjackModalHandlers.surrenderFromResult(result);
        else if (action === "leaveTable") await window.BlackjackModalHandlers.leaveTableFromResult(result);
        else if (action === "refresh") await window.BlackjackModalHandlers.refreshFromResult(result);
      }
      if (game === "gamblerDice") {
        if (action === "joinTable") await window.GamblerDiceModalHandlers.joinTableFromResult(result);
        else if (action === "placeBet") await window.GamblerDiceModalHandlers.placeBetFromResult(result);
        else if (action === "rollDice") await window.GamblerDiceModalHandlers.rollDiceFromResult(result);
        else if (action === "passDice") await window.GamblerDiceModalHandlers.passDiceFromResult(result);
        else if (action === "leaveTable") await window.GamblerDiceModalHandlers.leaveTableFromResult(result);
        else if (action === "refresh") await window.GamblerDiceModalHandlers.refreshFromResult(result);
        else if (action === "setDieSize") await window.GamblerDiceModalHandlers.setDieSizeFromResult(payload.dieSize, result);
        else if (action === "setDiceCount") await window.GamblerDiceModalHandlers.setDiceCountFromResult(payload.diceCount, result);
        else if (action === "getBetMenu") await window.GamblerDiceModalHandlers.getBetMenuFromResult(payload.dieSize, payload.diceCount, result);
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "fundDiseaseCure") {
      var f = document.getElementById("fund-disease-form");
      var amount = Number(f?.elements.amount?.value || 0);
      if (!amount || amount <= 0) return true;
      await G.fn.command("fundDiseaseCure", { amount });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "currencyInvest") {
      var f = document.getElementById("currency-invest-form");
      var currencyKey = S.currencyInvestCurrency;
      var buy = Number(f?.elements.buy?.value || 0);
      var sell = Number(f?.elements.sell?.value || 0);
      if (!currencyKey || (!buy && !sell)) return true;
      if (buy > 0) await G.fn.command("currencyBuy", { currencyKey, points: buy });
      else if (sell > 0) await G.fn.command("currencySell", { currencyKey, points: sell });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "worldBankLoan") {
      var f = document.getElementById("loan-modal-form");
      var amount = Number(f?.elements.amount?.value || 0);
      if (!amount || amount <= 0) return true;
      await G.fn.command("worldBankLoan", { amount });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "lotteryPurchaseCustom") {
      var f = document.getElementById("lottery-picker-form");
      var count = Number(f?.elements.count?.value || 0);
      var picks = [];
      for (let i = 0; i < count; i++) {
        var nums = [];
        for (let k = 1; k <= 5; k++) nums.push(f.elements[`pick${i}-n${k}`]?.value);
        var mult = f.elements[`pick${i}-m`]?.value;
        var allSix = [...nums, mult];
        if (new Set(allSix).size !== 6) return (G.fn.notice("All 6 pets must be unique", true), true);
        picks.push({ numbers: nums, multiplier: mult });
      }
      await G.fn.command("lotteryPurchase", { count, ticketPicks: picks });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "lotteryQuickPick") {
      const { index } = JSON.parse(target.dataset.payload);
      var f = document.getElementById("lottery-picker-form");
      if (!f) return true;
      var icons = window.PET_ICONS_UNIQUE || [];
      var shuffled = [...icons].sort(() => 0.5 - Math.random());
      var picks = shuffled.slice(0, 6);
      for (let k = 1; k <= 5; k++) {
        var el = f.elements[`pick${index}-n${k}`];
        if (el) el.value = picks[k - 1];
      }
      var m = f.elements[`pick${index}-m`];
      if (m) m.value = picks[5];
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "lotteryPurchaseQuick") {
      var f = document.getElementById("lottery-form");
      var count = Number(f?.elements.count?.value || 1);
      if (!count || count < 1) return true;
      await G.fn.command("lotteryPurchase", { count });
      return true;
    }
    return false;
  });

  G.on("postClick", async (event, target, G) => {
    if (target.dataset.action === "buyKey" || target.dataset.action === "buyChest") {
      var payload = JSON.parse(target.dataset.payload || "{}");
      var input = document.querySelector(`input[name="qty-${payload.itemId}"]`);
      if (input) payload.qty = parseInt(input.value) || 1;
      await G.fn.command(target.dataset.action, payload);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-tarot-type-select],[data-tarot-type]")) {
      if (window.TarotModalHandlers) {
        window.TarotModalHandlers.setType(event.target.value);
        if (window.TarotModalRender) window.TarotModalRender();
      }
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-tarot-deck-select],[data-tarot-deck]")) {
      if (window.TarotModalHandlers) {
        window.TarotModalHandlers.setMode(event.target.value);
        if (window.TarotModalRender) window.TarotModalRender();
      }
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-gd-die-size]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.setDieSize(event.target.value);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-gd-dice-count]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.setDiceCount(event.target.value);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-gd-dice-style]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.setDiceStyle(event.target.value);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-gd-bet-type]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.updateBetType(event.target.value);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-gd-bet-target]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.updateTarget(event.target.value);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-keno-bet]")) {
      if (window.KenoModalHandlers) window.KenoModalHandlers.updateBet(event.target.value);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-scratch-card-type]")) {
      if (window.ScratchOffModalHandlers) window.ScratchOffModalHandlers.setCardType(event.target.value);
      return true;
    }
    return false;
  });
})();
