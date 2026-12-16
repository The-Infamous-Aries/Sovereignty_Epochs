"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var CS = G.citizens;
  async function syncCitizens() {
    if (!S.state || !window.PopulationSystem) return;
var citizens = Array.from(window.PopulationSystem.citizens.values());
    if (!citizens.length) return;
    try {
      await fetch("/api/citizens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ citizens }),
      });
    } catch (e) {
      // Silently fail � server may be temporarily unavailable
    }
  }
  CS.syncCitizens = syncCitizens;
})();
