"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var SB = G.sidebar;

  // -- Task 2: Inject icon+label spans into tab buttons ----------------------
  function initTabButtonContent() {
    document.querySelectorAll('#bottom-tabs .tab-btn').forEach(function(btn) {
      if (btn.querySelector('.tab-icon')) return;
      var ico = btn.dataset.icon || '🌐';
      var label = btn.textContent.trim();
      btn.textContent = '';
      var iconSpan = document.createElement('span');
      iconSpan.className = 'tab-icon';
      iconSpan.setAttribute('aria-hidden', 'true');
      iconSpan.textContent = ico;
      var labelSpan = document.createElement('span');
      labelSpan.className = 'tab-label';
      labelSpan.textContent = label;
      btn.appendChild(iconSpan);
      btn.appendChild(labelSpan);
    });
  }

  // -- Sync right sidebar visibility to current tab -----------------------
  function syncRightSidebar() {
    var rs = document.getElementById('right-sidebar');
    var tp = document.getElementById('tab-panels');
    if (!rs) return;
    if (S.currentTab === 'map') {
      rs.style.display = '';
      if (tp) tp.style.right = '220px';
    } else {
      rs.style.display = 'none';
      if (tp) tp.style.right = '0';
    }
  }

var tabs = [
     ["ruler", "\uD83D\uDC51", "Ruler"],
     ["settings", "\u2699", "Settings"],
    ["nation", "\uD83C\uDFDB", "Nation"],
    ["alliance", "\uD83E\uDD1D", "Alliance"],
    ["news", "\uD83D\uDCF0", "News"],
    ["world", "\uD83C\uDF0D", "World"],
    ["wars", "\u2694", "Wars"],
    ["team", "\uD83C\uDFC6", "Team"],
    ["promotion", "\uD83E\uDD3C", "Promotion"],
    ["fortune", "\uD83C\uDF20", "Fortune"],
    ["buildings", "\uD83C\uDFD7", "Buildings"],
    ["market", "\uD83D\uDC8E", "Market"],
  ];

  /**
   * Apply saved tab order from preferences to the DOM.
   * Reorders .tab-btn elements inside #bottom-tabs to match preferences.tabOrder.
   * Tabs not in the saved order (e.g. newly added) go to the end.
   */
  function applyTabOrder() {
var order = S.preferences.tabOrder;
    if (!order || !Array.isArray(order)) return;
    // Migration: insert ruler first if absent; drop legacy user
    var rulerInOrder = order.indexOf('ruler');
    if (rulerInOrder === -1) {
      order = ['ruler'].concat(order.filter(function(k) { return k !== 'user'; }));
      S.preferences.tabOrder = order;
      try { localStorage.setItem('dominion-ui', JSON.stringify(S.preferences)); } catch(_) {}
    } else {
      order = order.filter(function(k) { return k !== 'user'; });
    }
var nav = document.getElementById("bottom-tabs");
    if (!nav) return;
var buttons = Array.from(nav.querySelectorAll(".tab-btn:not([data-tab='admin'])"));
    buttons.sort((a, b) => {
var aIdx = order.indexOf(a.dataset.tab);
var bIdx = order.indexOf(b.dataset.tab);
      if (aIdx === -1 && bIdx === -1) return 0;
      if (aIdx === -1) return 1;
      if (bIdx === -1) return -1;
      return aIdx - bIdx;
    });
    buttons.forEach((btn) => nav.appendChild(btn));
  }

  /**
   * Save current DOM tab order to preferences + localStorage.
   * Excludes the admin tab (hidden, not user-reorderable).
   */
  function saveTabOrder() {
var nav = document.getElementById("bottom-tabs");
    if (!nav) return;
var order = Array.from(nav.querySelectorAll(".tab-btn:not([data-tab='admin'])"))
      .map((btn) => btn.dataset.tab);
    S.preferences.tabOrder = order;
    try {
      localStorage.setItem("dominion-ui", JSON.stringify(S.preferences));
    } catch {
      // storage unavailable, in-memory only
    }
  }

  /**
   * Find which tab the dragged item should be inserted before,
   * based on vertical mouse position.
   */
  function getDragAfterElement(container, y) {
var draggableElements = [
      ...container.querySelectorAll(".tab-btn:not(.dragging):not([data-tab='admin'])"),
    ];
    return draggableElements.reduce(
      (closest, child) => {
var box = child.getBoundingClientRect();
var offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
          return { offset: offset, element: child };
        }
        return closest;
      },
      { offset: Number.NEGATIVE_INFINITY },
    ).element;
  }

  /**
   * Wire HTML5 drag & drop listeners on the bottom tab bar.
   * Dragging reorders tabs live; dropping persists to preferences.
   */
  function initTabDragDrop() {
var nav = document.getElementById("bottom-tabs");
    if (!nav) return;

    nav.addEventListener("dragstart", (e) => {
      if (e.target.classList.contains("tab-btn") && e.target.dataset.tab !== "admin") {
        e.target.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", e.target.dataset.tab);
      }
    });

    nav.addEventListener("dragend", (e) => {
      if (e.target.classList.contains("tab-btn")) {
        e.target.classList.remove("dragging");
      }
      document
        .querySelectorAll(".tab-btn.drag-over")
        .forEach((el) => el.classList.remove("drag-over"));
      saveTabOrder();
    });

    nav.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
var after = getDragAfterElement(nav, e.clientY);
var dragging = document.querySelector(".dragging");
      if (!dragging) return;
      if (after == null) {
        nav.appendChild(dragging);
      } else {
        nav.insertBefore(dragging, after);
      }
    });

    nav.addEventListener("dragenter", (e) => {
      if (e.target.classList.contains("tab-btn") && e.target.dataset.tab !== "admin") {
        e.target.classList.add("drag-over");
      }
    });

    nav.addEventListener("dragleave", (e) => {
      if (e.target.classList.contains("tab-btn")) {
        e.target.classList.remove("drag-over");
      }
    });
  }

  function updateTabButtons(visible) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
var t = btn.dataset.tab;
var show = visible[t] !== false;
      btn.style.display = show ? "flex" : "none";
      btn.classList.toggle("active", t === S.currentTab);
      btn.setAttribute("aria-current", t === S.currentTab ? "true" : "false");
    });
  }

  function switchTab(tabKey) {
    if (!S.state) return;
var panel = document.getElementById(`panel-${tabKey}`);
var currentPanel = document.getElementById(`panel-${S.currentTab}`);
    if (panel) panel.classList.remove("hidden");
    if (panel) panel.classList.add("active");
    if (currentPanel) currentPanel.classList.remove("active");
    if (currentPanel) currentPanel.classList.add("hidden");
    S.currentTab = tabKey;
    window.currentTab = tabKey; // Keep window.currentTab in sync for map system
    syncRightSidebar();
    G.topbar.updateUserBar();
    G.fn.render(false);
var btn = document.querySelector(`.tab-btn[data-tab="${tabKey}"]`);
    btn?.focus({ preventScroll: true });
    document.getElementById("workspace")?.focus({ preventScroll: true });
  }

  SB.initTabButtonContent = initTabButtonContent; SB.syncRightSidebar = syncRightSidebar; SB.tabs = tabs; SB.applyTabOrder = applyTabOrder; SB.saveTabOrder = saveTabOrder; SB.getDragAfterElement = getDragAfterElement; SB.initTabDragDrop = initTabDragDrop; SB.updateTabButtons = updateTabButtons; SB.switchTab = switchTab;
})();
