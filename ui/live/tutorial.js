"use strict";
(function (root) {
  var STORAGE_KEY = "empireTutorial";
  var content = root.EmpiresTutorialContent || [];
  var tasks = root.EmpiresTutorialTasks || [];

  var _entriesByTabCache = null;
  function entriesByTab() {
    if (_entriesByTabCache) return _entriesByTabCache;
    var map = {};
    content.forEach(function (e) {
      if (!e.tab) return;
      if (!map[e.tab]) map[e.tab] = { tab: null, sections: [] };
      if (e.section) map[e.tab].sections.push(e);
      else map[e.tab].tab = e;
    });
    _entriesByTabCache = map;
    return map;
  }
  function tabSections(tab) { return (entriesByTab()[tab] || {}).sections || []; }
  function tabEntry(tab) { return (entriesByTab()[tab] || {}).tab || null; }

  function buildSequence(tab) {
    var group = entriesByTab()[tab];
    if (!group) return [];
    var seq = [];
    if (group.tab) seq.push(group.tab);
    group.sections.forEach(function (s) { seq.push(s); });
    return seq;
  }

  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch (e) { return { seen: {} }; }
  }
  function saveState(s) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) {} }
  var state = loadState();
  state.seen = state.seen || {};

  var taskProgress = {};
  var claimedTasks = {};
  var tutorialComplete = false;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function markSeen(entryId) {
    if (!entryId || state.seen[entryId]) return;
    state.seen[entryId] = true;
    saveState(state);
    if (typeof root.command === "function") {
      var p = root.command("tutorialRead", { entryId: entryId });
      if (p && typeof p.catch === "function") p.catch(function () {});
    }
  }

  function hasSeen(entryId) {
    return !!state.seen[entryId];
  }

  function findTask(taskId) {
    return tasks.find(function (t) { return t.id === taskId; }) || null;
  }

  function taskCurrentProgress(task) {
    if (task.trigger === "readTab") {
      var group = entriesByTab()[task.tab];
      if (!group) return 0;
      var ids = [];
      if (group.tab) ids.push(group.tab.id);
      group.sections.forEach(function (s) { ids.push(s.id); });
      if (ids.length === 0) return 0;
      var seenCount = ids.filter(function (id) { return !!state.seen[id]; }).length;
      return seenCount >= ids.length ? 1 : 0;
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

  function trigger(action, multiplier) {
    if (!action) return;
    multiplier = multiplier || 1;
    taskProgress[action] = (taskProgress[action] || 0) + multiplier;
  }

  function setTasksData(data) {
    if (!data) return;
    if (data.taskProgress) taskProgress = data.taskProgress;
    if (data.claimed) claimedTasks = data.claimed;
    if (data.seen) state.seen = { ...state.seen, ...data.seen };
    if (data.tutorialComplete !== undefined) tutorialComplete = data.tutorialComplete;
  }

  function setTutorialState(tutorialTasks) {
    if (!tutorialTasks) return;
    setTasksData(tutorialTasks);
  }

  root.EmpiresTutorial = {
    buildSequence: buildSequence,
    markSeen: markSeen,
    hasSeen: hasSeen,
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
})(globalThis);