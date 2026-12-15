"use strict";
(function (root) {
  var STORAGE_KEY = "empireTutorial";
  var content = root.EmpiresTutorialContent || [];
  var tasks = root.EmpiresTutorialTasks || [];

  // Group entries by tab
  function entriesByTab() {
    var map = {};
    content.forEach(function (e) {
      if (!e.tab) return;
      if (!map[e.tab]) map[e.tab] = { tab: null, sections: [] };
      if (e.section) map[e.tab].sections.push(e);
      else map[e.tab].tab = e;
    });
    return map;
  }
  function tabSections(tab) { return (entriesByTab()[tab] || {}).sections || []; }
  function tabEntry(tab) { return (entriesByTab()[tab] || {}).tab || null; }

  // Client state
  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch (e) { return { seen: {} }; }
  }
  function saveState(s) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) {} }
  var state = loadState();
  state.seen = state.seen || {};

  // Task progress synced from server (set via setTaskProgress / setTasksData)
  var taskProgress = {}; // trigger -> count
  var claimedTasks = {};   // taskId -> true
  var tutorialComplete = false;

  // ── Escape HTML ──
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  // ── Popup: Ok button marks read, dismisses ──
  function showPopup(entry) {
    if (!entry || state.seen[entry.id]) return;
    var popup = entry.popup || {};
    var modal = document.createElement("div");
    modal.className = "tutorial-popup-overlay";
    var bulletsHtml = (popup.bullets || []).map(function (b) {
      return '<li>' + escapeHtml(b) + '</li>';
    }).join("");
    modal.innerHTML =
      '<div class="tutorial-popup">' +
      '<button class="tutorial-close" aria-label="Close">&#215;</button>' +
      '<h2 class="tutorial-title">' + escapeHtml(popup.title || entry.id) + '</h2>' +
      (bulletsHtml ? '<ul class="tutorial-bullets">' + bulletsHtml + '</ul>' : '') +
      (popup.tryThis ? '<p class="tutorial-try"><strong>Try this:</strong> ' + escapeHtml(popup.tryThis) + '</p>' : '') +
      '<button class="tutorial-ok" data-entry-id="' + escapeHtml(entry.id) + '">Ok</button>' +
      '</div>';
    document.body.appendChild(modal);
    state.seen[entry.id] = true;
    saveState(state);
    // Notify server that this entry was read
    if (typeof root.command === "function") {
      root.command("tutorialRead", { entryId: entry.id }).catch(function () {});
    }
    var closeBtn = modal.querySelector(".tutorial-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () { modal.remove(); });
    }
    var okBtn = modal.querySelector(".tutorial-ok");
    if (okBtn) {
      okBtn.addEventListener("click", function () { modal.remove(); });
    }
  }

  function showTabPopups(tab) {
    var group = entriesByTab()[tab];
    if (!group) return;
    var te = group.tab;
    if (te) showPopup(te);
    group.sections.forEach(function (s) { showPopup(s); });
  }

  // ── Task helpers ──
  function findTask(taskId) {
    return tasks.find(function (t) { return t.id === taskId; }) || null;
  }
  function taskCurrentProgress(task) {
    if (task.trigger === "readTab") {
      // Reading task: complete when all sections of the tab are seen
      var secs = tabSections(task.tab);
      if (secs.length === 0) return state.seen[task.id] ? 1 : 0;
      var seenCount = secs.filter(function (s) { return !!state.seen[s.id]; }).length;
      return seenCount >= secs.length ? 1 : 0;
    }
    return taskProgress[task.trigger] || 0;
  }
  function taskIsComplete(task) {
    return taskCurrentProgress(task) >= task.target;
  }
  function taskIsClaimed(taskId) { return !!claimedTasks[taskId]; }
  function allTasksComplete() {
    return tasks.every(function (t) { return taskIsClaimed(t.id); });
  }
  function allTasksFinished() {
    return tasks.every(function (t) { return taskIsComplete(t); });
  }

  // ── Expose trigger for server/client wiring ──
  function trigger(action, multiplier) {
    if (!action) return;
    multiplier = multiplier || 1;
    taskProgress[action] = (taskProgress[action] || 0) + multiplier;
  }

  // ── Set data from server (task progress, claimed, complete) ──
  function setTasksData(data) {
    if (!data) return;
    if (data.taskProgress) taskProgress = data.taskProgress;
    if (data.claimed) claimedTasks = data.claimed;
    if (data.seen) state.seen = { ...state.seen, ...data.seen };
    if (data.tutorialComplete !== undefined) tutorialComplete = data.tutorialComplete;
  }

  // ── Set full tutorial state from server view ──
  function setTutorialState(tutorialTasks) {
    if (!tutorialTasks) return;
    setTasksData(tutorialTasks);
  }

  // ── Public API ──
  root.EmpiresTutorial = {
    showTabPopups: showTabPopups,
    trigger: trigger,
    setTasksData: setTasksData,
    setTutorialState: setTutorialState,
    tasks: tasks,
    taskIsComplete: taskIsComplete,
    taskIsClaimed: taskIsClaimed,
    taskCurrentProgress: taskCurrentProgress,
    allTasksComplete: allTasksComplete,
    allTasksFinished: allTasksFinished,
    state: state,
  };

  // ── Auto-show popups on tab click ──
  function init() {
    document.addEventListener("click", function (ev) {
      var btn = ev.target.closest && ev.target.closest("[data-tab]");
      if (!btn) return;
      var tab = btn.getAttribute("data-tab");
      setTimeout(function () { showTabPopups(tab); }, 60);
    });
    setTimeout(function () {
      var active = document.querySelector(".tab-btn.active");
      if (active) {
        showTabPopups(active.getAttribute("data-tab"));
      }
    }, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(globalThis);
