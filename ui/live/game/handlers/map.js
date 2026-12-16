"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "declareWar") {
      var f = document.getElementById("declare-war-modal-form");
      if (!f || !f.reportValidity()) return true;
      var data = new FormData(f);
      await G.fn.command("declareWar", {
        target: data.get("target"),
        reason: data.get("reason"),
        warType: data.get("warType"),
        casusBelli: data.get("casusBelli"),
      });
      G.fn.closeModal();
      S.mapToggleType = null;
      S.mapToggleTarget = null;
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "proposeTreaty") {
      var f = document.getElementById("propose-treaty-modal-form");
      if (!f || !f.reportValidity()) return true;
      var data = new FormData(f);
      await G.fn.command("treatyPropose", {
        target: data.get("target"),
        type: data.get("type"),
        compensation: Number(data.get("compensation") || 0),
        duration: Number(data.get("duration") || 7),
      });
      G.fn.closeModal();
      S.mapToggleType = null;
      S.mapToggleTarget = null;
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "openMessage") {
      G.fn.closeModal();
      S.mapToggleType = null;
      S.mapToggleTarget = null;
      S.messageChannel = "private";
      S.privateRecipient = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : "");
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "setRelationship") {
      var _srPayload = target.dataset.payload ? JSON.parse(target.dataset.payload) : {};
      await G.fn.command("relationship", {
        target: target.dataset.target || _srPayload.target,
        type: target.dataset.type || _srPayload.type,
      });
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("keydown", async (event, target, G) => {
    if (S.currentTab !== "map") return false;
    if (!event.target.matches("[data-map-tile]")) return false;
    var delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (!delta) return false;
    event.preventDefault();
    G.fn.selectMapTile(
      S.selectedTile[0] + delta[0],
      S.selectedTile[1] + delta[1],
      true,
    );
    return true;
  });
})();
