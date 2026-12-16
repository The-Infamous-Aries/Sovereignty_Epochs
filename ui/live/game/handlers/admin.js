"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action?.startsWith("admin")) {
      await G.fn.handleAdminAction(target.dataset.action, JSON.parse(target.dataset.payload));
      return true;
    }
    return false;
  });
})();
