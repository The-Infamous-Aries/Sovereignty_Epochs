<<<<<<< HEAD
"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var esc = G.helpers.esc;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "warBack") {
      window.warsCurrentWarId = null;
      window.warsStatRank = "damage";
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "warWatch") {
      const { id } = JSON.parse(target.dataset.payload);
      window.warsCurrentWarId = id;
      window.warsStatRank = "damage";
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "warAttack") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      const tSelect = document.getElementById("warAttackTarget");
      const finalTarget = tSelect ? tSelect.value : null;
      if (!finalTarget) return G.fn.notice("Select a target nation", true);
      const unitTypes = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
      const units = {};
      for (const t of unitTypes) {
        const inp = document.getElementById(`war-unit-${t}`);
        units[t] = inp ? (parseInt(inp.value) || 0) : 0;
      }
      if (Object.values(units).reduce((s, v) => s + v, 0) < 1)
        return G.fn.notice("Select at least 1 unit to deploy", true);
      await G.fn.command("attack", { id: warId, target: finalTarget, units });
      // Trigger canvas battle animation if server returned battleResult
      try {
        const state = S.state;
        const war = (state.wars || []).find((w) => w.id === warId);
        if (war?.lastBattleResult) {
          const canvas = document.getElementById("war-brawl-stage");
          if (canvas && window.WarAnimator) {
            new window.WarAnimator(canvas, war, state, state.nation.id).playBattle(war.lastBattleResult);
          }
        }
      } catch (e) {
        console.error("War animation failed:", e.message);
      }
      return true;
    }
    if (target.dataset.action === "warUnitStep") {
      const { type, delta } = JSON.parse(target.dataset.payload);
      const inp = document.getElementById(`war-unit-${type}`);
      if (!inp) return true;
      const max = parseInt(inp.getAttribute("max")) || 0;
      inp.value = Math.max(0, Math.min(max, (parseInt(inp.value) || 0) + delta));
      return true;
    }
    if (target.dataset.action === "warCounterStep") {
      const { type, delta } = JSON.parse(target.dataset.payload);
      const inp = document.getElementById(`counter-unit-${type}`);
      if (!inp) return true;
      const max = parseInt(inp.getAttribute("max")) || 0;
      inp.value = Math.max(0, Math.min(max, (parseInt(inp.value) || 0) + delta));
      return true;
    }
    if (target.dataset.action === "warSetCounter") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      const counterTypes = ["soldiers", "tanks", "aircraft", "ships"];
      const units = {};
      for (const t of counterTypes) {
        const inp = document.getElementById(`counter-unit-${t}`);
        units[t] = inp ? (parseInt(inp.value) || 0) : 0;
      }
      if (Object.values(units).reduce((s, v) => s + v, 0) < 1)
        return G.fn.notice("Select at least 1 unit to assign to Counter Mode", true);
      await G.fn.command("setCounter", { id: warId, units });
      return true;
    }
    if (target.dataset.action === "warClearCounter") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      await G.fn.command("setCounter", { id: warId, clear: true });
      return true;
    }
    if (target.dataset.action === "warJoin") {
      const { id: warId, side } = JSON.parse(target.dataset.payload);
      await G.fn.command("joinWar", { id: warId, side });
      return true;
    }
    if (target.dataset.action === "warFilter") {
      const cat = target.dataset.warFilter;
      window.warsFilter = cat;
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "warStat") {
      const stat = target.dataset.warStat;
      window.warsStatRank = stat;
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("input", async (event, target, G) => {
    if (target.id === "warFilterType") {
      window.warsFilterType = target.value;
      window.warsFilterValue = "";
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (target.id === "warFilterValue") {
      window.warsFilterValue = target.value;
      G.fn.render(false);
      return true;
    }
    return false;
  });
})();
=======
"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var esc = G.helpers.esc;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "warBack") {
      window.warsCurrentWarId = null;
      window.warsStatRank = "damage";
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "warWatch") {
      const { id } = JSON.parse(target.dataset.payload);
      window.warsCurrentWarId = id;
      window.warsStatRank = "damage";
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "warAttack") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      const tSelect = document.getElementById("warAttackTarget");
      const finalTarget = tSelect ? tSelect.value : null;
      if (!finalTarget) return G.fn.notice("Select a target nation", true);
      const unitTypes = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
      const units = {};
      for (const t of unitTypes) {
        const inp = document.getElementById(`war-unit-${t}`);
        units[t] = inp ? (parseInt(inp.value) || 0) : 0;
      }
      if (Object.values(units).reduce((s, v) => s + v, 0) < 1)
        return G.fn.notice("Select at least 1 unit to deploy", true);
      await G.fn.command("attack", { id: warId, target: finalTarget, units });
      // Trigger canvas battle animation if server returned battleResult
      try {
        const state = S.state;
        const war = (state.wars || []).find((w) => w.id === warId);
        if (war?.lastBattleResult) {
          const canvas = document.getElementById("war-brawl-stage");
          if (canvas && window.WarAnimator) {
            new window.WarAnimator(canvas, war, state, state.nation.id).playBattle(war.lastBattleResult);
          }
        }
      } catch (e) {
        console.error("War animation failed:", e.message);
      }
      return true;
    }
    if (target.dataset.action === "warUnitStep") {
      const { type, delta } = JSON.parse(target.dataset.payload);
      const inp = document.getElementById(`war-unit-${type}`);
      if (!inp) return true;
      const max = parseInt(inp.getAttribute("max")) || 0;
      inp.value = Math.max(0, Math.min(max, (parseInt(inp.value) || 0) + delta));
      return true;
    }
    if (target.dataset.action === "warCounterStep") {
      const { type, delta } = JSON.parse(target.dataset.payload);
      const inp = document.getElementById(`counter-unit-${type}`);
      if (!inp) return true;
      const max = parseInt(inp.getAttribute("max")) || 0;
      inp.value = Math.max(0, Math.min(max, (parseInt(inp.value) || 0) + delta));
      return true;
    }
    if (target.dataset.action === "warSetCounter") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      const counterTypes = ["soldiers", "tanks", "aircraft", "ships"];
      const units = {};
      for (const t of counterTypes) {
        const inp = document.getElementById(`counter-unit-${t}`);
        units[t] = inp ? (parseInt(inp.value) || 0) : 0;
      }
      if (Object.values(units).reduce((s, v) => s + v, 0) < 1)
        return G.fn.notice("Select at least 1 unit to assign to Counter Mode", true);
      await G.fn.command("setCounter", { id: warId, units });
      return true;
    }
    if (target.dataset.action === "warClearCounter") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      await G.fn.command("setCounter", { id: warId, clear: true });
      return true;
    }
    if (target.dataset.action === "warJoin") {
      const { id: warId, side } = JSON.parse(target.dataset.payload);
      await G.fn.command("joinWar", { id: warId, side });
      return true;
    }
    if (target.dataset.action === "warFilter") {
      const cat = target.dataset.warFilter;
      window.warsFilter = cat;
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "warStat") {
      const stat = target.dataset.warStat;
      window.warsStatRank = stat;
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("input", async (event, target, G) => {
    if (target.id === "warFilterType") {
      window.warsFilterType = target.value;
      window.warsFilterValue = "";
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (target.id === "warFilterValue") {
      window.warsFilterValue = target.value;
      G.fn.render(false);
      return true;
    }
    return false;
  });
})();
>>>>>>> origin/main
