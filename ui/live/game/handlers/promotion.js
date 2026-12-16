"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "teamStarter") {
      var d = JSON.parse(target.dataset.payload);
      var select = target.closest(".lineup-slot")?.querySelector("select");
      var playerId = select ? select.value : (d.playerId || "");
      if (!playerId) return (G.fn.notice("Select a player for this position first.", true), true);
      await G.fn.command("teamStarter", { sport: d.sport, slot: d.slot, playerId });
      return true;
    }
    if (target.dataset.action === "teamSetSub") {
      var d = JSON.parse(target.dataset.payload);
      if (d.add === true || d.add === "true") {
        var select = target.closest(".lineup-slot")?.querySelector("select");
        var playerId = select ? select.value : "";
        if (!playerId) return (G.fn.notice("Select a player to add as a sub first.", true), true);
        d.playerId = playerId;
      }
      if (!d.playerId) return (G.fn.notice("Select a player first.", true), true);
      await G.fn.command("teamSetSub", d);
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.hasAttribute("data-save-ticket-price")) {
      var dlg = document.getElementById("nation-dialog");
      var f = dlg.querySelector("#promotion-ticket-price-form");
      if (!f || !f.reportValidity()) return true;
      var fd = G.fn.formData(f);
      // weekly and monthlyPPV are separate inputs; send both under showType=weekly and showType=monthlyPPV
      await G.fn.command("wrestlingSetTicketPrice", { showType: "weekly", price: Number(fd.weekly) });
      await G.fn.command("wrestlingSetTicketPrice", { showType: "monthlyPPV", price: Number(fd.monthlyPPV) });
      dlg.close();
      G.fn.render(false);
      return true;
    }
    if (target.hasAttribute("data-save-book-match")) {
      var dlg = document.getElementById("nation-dialog");
      var f = dlg.querySelector("#promotion-book-match-form");
      if (!f || !f.reportValidity()) return true;
      var fd = G.fn.formData(f);
      var participantIds = Array.from(f.querySelector('select[name="participantIds"]').selectedOptions).map((o) => o.value);
      await G.fn.command("wrestlingBookMatch", {
        matchType: fd.matchType,
        stipulation: fd.stipulation,
        titleKey: fd.titleKey || undefined,
        participantIds,
      });
      dlg.close();
      G.fn.render(false);
      return true;
    }
    return false;
  });
})();
