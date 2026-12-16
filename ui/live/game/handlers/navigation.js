"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.hasAttribute("data-clear-filters")) {
      var bar = document.querySelector(".catalog-tools");
      bar.querySelector("input").value = "";
      bar.querySelector("[data-catalog-status]").value = "all";
      G.fn.filterCatalog();
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.jumpTab) {
      document.querySelector(`[data-tab="${target.dataset.jumpTab}"]`).click();
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.tab) {
      G.fn.switchTab(target.dataset.tab);
      return true;
    }
    return false;
  });

  // Accordion toggle for statistics tab
  G.on("click", async (event, target, G) => {
    if (target.hasAttribute("data-accordion")) {
      const accordionId = target.dataset.accordion;
      const content = document.querySelector(`.accordion-section [data-accordion="${accordionId}"] + .accordion-content`) ||
                       target.nextElementSibling;
      if (content && content.classList.contains("accordion-content")) {
        const isOpen = content.classList.toggle("open");
        target.setAttribute("aria-expanded", isOpen);
        // Render scratch-off pie chart when casino accordion opens
        if (isOpen && accordionId === 'casino') {
          setTimeout(() => G.charts.renderScratchOffPieChart(), 0);
        }
        // Render war units pie chart when war accordion opens
        if (isOpen && accordionId === 'war') {
          setTimeout(() => G.charts.renderWarUnitsPieChart(), 0);
        }
        // Render forum vote pie charts when politics accordion opens
        if (isOpen && accordionId === 'politics') {
          setTimeout(() => G.charts.renderWorldForumVotePieChart(), 0);
          setTimeout(() => G.charts.renderColorForumVotePieChart(), 0);
        }
        // Render reaction pie charts when social accordion opens
        if (isOpen && accordionId === 'social') {
          setTimeout(() => G.charts.renderReactionsGivenPieChart(), 0);
          setTimeout(() => G.charts.renderReactionsReceivedPieChart(), 0);
        }
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.rulerSubTab) {
      S.rulerSubTab = target.dataset.rulerSubTab;
      G.fn.render();
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.settingsSubTab) {
      S.settingsSubTab = target.dataset.settingsSubTab;
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.view) {
      G.fn.saveDraft();
      const { view, value } = target.dataset;
      if (view === "auth") S.authMode = value;
      if (view === "build") S.category = value;
      if (view === "research") S.researchCategory = value;
      if (view === "forum") S.forumScope = value;
      if (view === "worldView") S.worldView = value;
      if (view === "article") S.articleId = value || null;
      if (view === "messages") S.messageChannel = value;
      if (view === "tradeView") S.tradeView = value;
      if (view === "sport") S.teamSport = value;
      if (view === "promotion") S.promotionSubTab = value;
      if (view === "market") S.marketSubTab = value;
      if (view === "allianceSubtab") sessionStorage.setItem("allianceSubtab", value);
      G.fn.render(false);
      var scope = G.fn.activePanel() || document.getElementById("app");
      var nextControl = [...scope.querySelectorAll("[data-view]")].find(
        (b) => b.dataset.view === view && b.dataset.value === value,
      );
      (nextControl || document.getElementById("workspace"))?.focus({
        preventScroll: true,
      });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "switchTab") {
      var stPayload = JSON.parse(target.dataset.payload || "{}");
      if (stPayload.tab) G.fn.switchTab(stPayload.tab);
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.btabCat) {
      window._buildingsCat = target.dataset.btabCat;
      G.fn.render(false);
      return true;
    }
    return false;
  });

  // Modal tab switching
  G.on("click", async (event, target, G) => {
    if (target.dataset.popTab) {
      var dlg = document.getElementById("nation-dialog");
      dlg.querySelectorAll(".pop-tab").forEach((b) => b.classList.remove("active"));
      dlg.querySelectorAll(".pop-tab-panel").forEach((p) => p.classList.remove("active"));
      target.classList.add("active");
      var panel = dlg.querySelector(`#pop-tab-${target.dataset.popTab}`);
      if (panel) panel.classList.add("active");
      return true;
    }
    return false;
  });

  // Task 4: Scroll to Nation tab section anchor
  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "scrollToSection") {
      try {
        var scrollPayload = JSON.parse(target.dataset.payload || '{}');
        var sectionEl = document.getElementById(scrollPayload.section);
        var nationPanel = document.getElementById('panel-nation');
        if (sectionEl && nationPanel) {
          var offset = sectionEl.offsetTop - 48;
          nationPanel.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
        }
        document.querySelectorAll('.sub-nav-btn').forEach(function(b) {
          try {
            var p = JSON.parse(b.dataset.payload || '{}');
            b.classList.toggle('active', p.section === scrollPayload.section);
          } catch(e) {}
        });
      } catch(e) {}
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.goalPeriod) {
      S.goalPeriod = target.dataset.goalPeriod;
      window._goalPeriod = S.goalPeriod;
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("keydown", async (event, target, G) => {
    if ((event.ctrlKey || event.metaKey) && event.key === '[') {
      event.preventDefault();
      var sb = document.getElementById('left-sidebar');
      if (sb) {
        var expanded = sb.classList.toggle('expanded');
        var expandIcon = document.getElementById('expand-icon');
        var panels = document.getElementById('tab-panels');
        var bar = document.querySelector('.user-bar');
        if (expandIcon) expandIcon.innerHTML = expanded ? '&laquo;' : '&raquo;';
        if (panels) {
          panels.style.left = expanded ? '180px' : '52px';
          if (panels) panels.style.width = '';
        }
        if (bar) bar.style.paddingLeft = expanded ? 'calc(180px + 8px)' : 'calc(52px + 8px)';
        try { localStorage.setItem('se-sidebar-expanded', String(expanded)); } catch(e) {}
        setTimeout(function() { window.dispatchEvent(new Event('resize')); }, 220);
        G.fn.syncRightSidebar();
      }
      return true;
    }
    return false;
  });

  // Notification click handler - navigate to relevant tab and highlight entity
  G.on("click", async (event, target, G) => {
    var row = target.closest('[data-entity-type][data-entity-id]');
    if (row && row.closest('#ub-notifications-drop')) {
      var entityType = row.dataset.entityType;
      var entityId = row.dataset.entityId;

      // Mark as read if unread
      if (row.classList.contains('ub-drow--unread')) {
        try {
          await fetch('/api/notifications/read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: row.dataset.notificationId })
          });
          row.classList.remove('ub-drow--unread');
          var badge = document.getElementById('ub-bell-badge');
          if (badge) {
            var count = parseInt(badge.textContent) - 1;
            badge.textContent = Math.max(0, count);
            badge.style.display = count > 0 ? 'inline-flex' : 'none';
          }
        } catch(e) {}
      }

      var tabMap = {
        war: 'wars',
        treaty: 'nation',
        aid: 'nation',
        situation: 'nation',
        research: 'ruler',
        election: 'news',
        alliance: 'alliance',
        message: 'alliance',
      };
      var targetTab = tabMap[entityType] || 'nation';

      var tabBtn = document.querySelector('[data-tab="' + targetTab + '"]');
      if (tabBtn) tabBtn.click();

      return true;
    }
    return false;
  });
})();
