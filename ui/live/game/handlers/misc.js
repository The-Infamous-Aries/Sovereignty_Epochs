"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "bugDropZoneClick") {
      var fileInput = document.querySelector('#bug-report-form input[name=screenshot]');
      if (fileInput) fileInput.click();
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.id === "music-resume") {
      G.fn.music.resume();
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.id === "logout" || target.id === "logout-btn") {
      try {
        await G.fn.api("/api/logout", {});
        S.stream?.close();
        S.state = null;
        document.getElementById("user-bar")?.setAttribute("hidden", "");
        G.fn.syncMusic();
        S.draftsByRoute.clear();
        S.online = true;
        G.fn.render(false);
      } catch (error) {
        G.fn.notice(error.message, true);
      }
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (
      ["rankingMetric", "rankingPeriod", "rankingMode"].includes(
        event.target.name,
      )
    ) {
      if (event.target.name === "rankingMetric")
        S.rankingMetric = event.target.value;
      if (event.target.name === "rankingPeriod")
        S.rankingPeriod = event.target.value;
      if (event.target.name === "rankingMode") S.rankingMode = event.target.value;
      G.fn.render(false);
      document.body.querySelector(`[name="${event.target.name}"]`)?.focus();
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-catalog-status],[data-catalog-sort]")) {
      G.fn.filterCatalog();
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-bug-screenshot]")) {
      if (window.BugReportModal) window.BugReportModal.handleScreenshot(event.target.files);
      return true;
    }
    return false;
  });

  G.on("submit", async (event, f, G) => {
    if (f.getAttribute("id") === "auth-form") {
      var data = G.fn.formData(f);
      S.pending = true;
      f.querySelector("button").disabled = true;
      try {
        var payload =
          S.authMode === "register"
            ? {
                username: data.username,
                password: data.password,
                nation: {
                  name: data.name,
                  government: data.government,
                  religion: data.religion,
                  factionKey: data.factionKey,
                  primaryResource: data.primaryResource,
                },
              }
            : data;
        S.online = true;
        G.fn.receive(await G.fn.api("/api/" + S.authMode, payload));
        G.fn.connect();
      } catch (error) {
        G.fn.notice(error.message, true);
      } finally {
        S.pending = false;
        if (!S.state) f.querySelector("button").disabled = false;
        else G.fn.render();
      }
      return true;
    }
    return false;
  });

  G.on("dialogChange", async (event, target, G) => {
    if (event.target.name === "situationChoice") {
      var index = Number(event.target.value);
      var btn = document.getElementById("nation-dialog").querySelector('[data-action="resolveSituation"]');
      if (btn) {
        btn.dataset.payload = JSON.stringify({
          situationId: S.modalSituation ? S.modalSituation.id : "",
          choiceIndex: index,
        });
      }
      return true;
    }
    return false;
  });
})();
