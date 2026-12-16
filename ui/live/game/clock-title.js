"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var CK = G.clock;
  function updateTitle() {
  var tabName = S.tabs.find(([k]) => k === S.currentTab)?.[2] || "Nation";
  var datePart = "";
    if (window.TimeSystem) {
  var t = window.TimeSystem.getTime();
  var monthName = window.TimeSystem.getMonthName(t.month);
    datePart = ` � ${monthName} ${t.day}, Year ${t.year}`;
  }
  document.title = `Sovereignty Epochs � ${tabName}${datePart}`;
}

function updateClock() {
    updateTitle();
    if (!S.state) return;
var remaining = Math.max(0, S.state.nextTurnAt - Date.now() - S.clockOffset),
      seconds = Math.floor(remaining / 1000);
var el = document.getElementById("next-turn");
    if (el)
      el.textContent = `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    for (const progress of document.querySelectorAll("progress[data-work]")) {
var elapsed = Math.max(
        0,
        Date.now() + S.clockOffset - Number(progress.dataset.updated),
      );
      progress.value = Math.min(
        Number(progress.max),
        Number(progress.dataset.work) + elapsed * Number(progress.dataset.rate),
      );
    }
    for (const progress of document.querySelectorAll("progress[data-started]"))
      progress.value = Math.min(
        Number(progress.max),
        Math.max(
          0,
          Date.now() + S.clockOffset - Number(progress.dataset.started),
        ),
      );
    G.fn.updateDeadlineButtons();
    for (const e of document.querySelectorAll("[data-deadline]")) {
var left = Math.max(
        0,
        Number(e.dataset.deadline) - Date.now() - S.clockOffset,
      );
      e.textContent = `${Math.floor(left / 3600000)}h ${Math.floor(left / 60000) % 60}m remaining`;
    }
  }
  function formatCountdown(expiresAtMs) {
    var diff = Math.max(0, expiresAtMs - Date.now());
    var h = Math.floor(diff / 3600000);
    var m = Math.floor((diff % 3600000) / 60000);
    var s = Math.floor((diff % 60000) / 1000);
    if (h > 0) return h + 'h ' + m + 'm';
    if (m > 0) return m + 'm ' + s + 's';
    return s + 's';
  }

  function startGoalCountdown() {
    if (S._goalCountdownInterval) {
      clearInterval(S._goalCountdownInterval);
      S._goalCountdownInterval = null;
    }
    S._goalCountdownInterval = setInterval(function() {
      var spans = document.querySelectorAll('.goal-countdown[data-expires-at]');
      if (spans.length === 0) {
        clearInterval(S._goalCountdownInterval);
        S._goalCountdownInterval = null;
        return;
      }
      spans.forEach(function(el) {
        var expiresAt = Number(el.dataset.expiresAt);
        if (expiresAt) el.textContent = formatCountdown(expiresAt);
      });
    }, 60000);
  }
  CK.updateTitle = updateTitle; CK.updateClock = updateClock; CK.formatCountdown = formatCountdown; CK.startGoalCountdown = startGoalCountdown;
})();
