"use strict";
(() => {
var UI = window.EmpiresUI;
var Assets = window.EmpiresAssets;
var app = document.getElementById("app");
var catalog,
    state,
    stream,
    pending = false,
    confirming = false,
    online = false,
    loadingOverlay = null,
    loadingBarFill = null,
    loadingMessageEl = null,
    reconnectAttempts = 0,
    maxReconnectAttempts = 5,
    reconnectTimer = null,
    currentTab = "nation",
    // Expose currentTab globally so map system can check it
    _ = (window.currentTab = currentTab),
    authMode = "login",
    category = "improvements",
    researchCategory = "economy",
    forumScope = "color",
    articleId = null,
    messageChannel = "world",
    worldView = "global",
    tradeView = "economy",
    clockOffset = 0,
    privateRecipient = "",
    teamSport = "soccer",
    promotionSubTab = "overview",
     rulerSubTab = "inventory",
     settingsSubTab = "display",
    marketSubTab = "overview",
    goalPeriod = "daily",
    _goalCountdownInterval = null,
    selectedTile = [0, 0],
    mapToggleType = null,    // 'nation' | 'alliance' | 'currency' | null
    mapToggleTarget = null,  // nationId or allianceId or currencyKey
    mapZoom = 24,
    rankingMetric = "strength",
    rankingPeriod = "week",
    rankingMode = "current";
var modalMode = null;
var adminSubTab = "overview";
var modalFortuneGame = null;
var teamDraftSport = null;
var teamPlayerSport = null;
var teamPlayerId = null;
var teamPlayerTab = "profile";
var teamStadiumSport = null;
var newsReactionDraft = null;
var newsModalArticleId = null;
var newsModalArticle = null;
var newsModalCommentId = null;
var newsModalTargetType = "article";
var currencyInvestCurrency = null;
var proposeMotionScope = "color";
var modalSituation = null;
var _prevAdminNotifCount = 0;
var draftsByRoute = new Map();
  var pageTools = {};
  var quoteCache = new Map();
var quoteTimers = new Map();
var quoteRevision;
var preferences;
  try {
    preferences = JSON.parse(localStorage.getItem("dominion-ui") || "{}");
  } catch {
    preferences = {};
  }
  if (
    !preferences ||
    typeof preferences !== "object" ||
    Array.isArray(preferences)
  )
    preferences = {};
  /* GameUI shared state (Phase 0): delegate every closure variable above
     (plus tabs below) onto window.GameUI.S so extracted files under
     ui/live/game/ can read/write S.* while core code keeps bare names. */
  var G = window.GameUI;
  var S = G.S;
  [
    "catalog", "state", "stream", "pending", "confirming", "online",
    "currentTab", "authMode", "category", "researchCategory", "forumScope",
    "articleId", "messageChannel", "worldView", "tradeView", "clockOffset",
    "privateRecipient", "teamSport", "promotionSubTab", "rulerSubTab",
    "settingsSubTab", "marketSubTab", "goalPeriod", "_goalCountdownInterval",
    "selectedTile", "mapToggleType", "mapToggleTarget", "mapZoom",
    "rankingMetric", "rankingPeriod", "rankingMode", "modalMode",
    "adminSubTab", "modalFortuneGame", "teamDraftSport", "teamPlayerSport",
    "teamPlayerId", "teamPlayerTab", "teamStadiumSport", "newsReactionDraft",
    "newsModalArticleId", "newsModalArticle", "newsModalCommentId",
    "newsModalTargetType", "currencyInvestCurrency", "proposeMotionScope",
    "modalSituation", "_prevAdminNotifCount", "SKILL_COST_TABLE",
    "draftsByRoute", "pageTools", "quoteCache", "quoteTimers",
    "quoteRevision", "preferences", "tabs",
  ].forEach(function (name) {
    Object.defineProperty(S, name, {
      configurable: true,
      enumerable: true,
      get: function () { return eval(name); },
      set: function (v) { eval(name + " = v"); },
    });
  });
  /* Extracted: ui/live/game/theme-settings.js */
  var eliteThemeEligible = G.theme.eliteThemeEligible, resolveDisplayTheme = G.theme.resolveDisplayTheme, applyPreferences = G.theme.applyPreferences, applyPlayerSettings = G.theme.applyPlayerSettings, SETTINGS_NAME_FONTS = G.theme.SETTINGS_NAME_FONTS;
  /* Extracted: ui/live/game/ui-helpers.js */
  /* Extracted: ui/live/game/notices-confirm.js */
  var messages = G.notices.messages, confirmAction = G.notices.confirmAction, confirmCommand = G.notices.confirmCommand, notice = G.notices.notice;
  /* Extracted: ui/live/game/music-control.js */
  var music = G.musicCtl.music, syncMusic = G.musicCtl.syncMusic, updateMusicStatus = G.musicCtl.updateMusicStatus;
  /* Extracted: ui/live/game/topbar.js */
  var updateUserBar = G.topbar.updateUserBar, UB_CURRENCY_DEF = G.topbar.UB_CURRENCY_DEF, UB_FOOD_TYPES = G.topbar.UB_FOOD_TYPES, UB_WATER_TYPES = G.topbar.UB_WATER_TYPES, UB_KEY_COLORS = G.topbar.UB_KEY_COLORS;
  /* Extracted: ui/live/game/sidebar-tabs.js */
  var initTabButtonContent = G.sidebar.initTabButtonContent, syncRightSidebar = G.sidebar.syncRightSidebar, tabs = G.sidebar.tabs, applyTabOrder = G.sidebar.applyTabOrder, saveTabOrder = G.sidebar.saveTabOrder, getDragAfterElement = G.sidebar.getDragAfterElement, initTabDragDrop = G.sidebar.initTabDragDrop, updateTabButtons = G.sidebar.updateTabButtons, switchTab = G.sidebar.switchTab;
  /* Extracted: ui/live/game/clock-title.js */
  var updateTitle = G.clock.updateTitle, updateClock = G.clock.updateClock, formatCountdown = G.clock.formatCountdown, startGoalCountdown = G.clock.startGoalCountdown;
  /* Extracted: ui/live/game/charts.js */
  var renderScratchOffPieChart = G.charts.renderScratchOffPieChart, renderWarUnitsPieChart = G.charts.renderWarUnitsPieChart, renderVotePieChart = G.charts.renderVotePieChart, renderWorldForumVotePieChart = G.charts.renderWorldForumVotePieChart, renderColorForumVotePieChart = G.charts.renderColorForumVotePieChart, renderReactionsGivenPieChart = G.charts.renderReactionsGivenPieChart, renderReactionsReceivedPieChart = G.charts.renderReactionsReceivedPieChart;
  /* Extracted: ui/live/game/skills-editnation-modals.js */
  var SKILL_COST_TABLE = G.modalsX.SKILL_COST_TABLE, cumulativeCostToLevel = G.modalsX.cumulativeCostToLevel, boostAtLevel = G.modalsX.boostAtLevel, skillModalContent = G.modalsX.skillModalContent, editNationModalContent = G.modalsX.editNationModalContent;
  /* Extracted: ui/live/game/citizens-sync.js */
  var syncCitizens = G.citizens.syncCitizens;
  /* Extracted: ui/live/game/admin-actions.js */
  var handleAdminAction = G.admin.handleAdminAction, renderAdminBugsList = G.admin.renderAdminBugsList, renderAdminErrorsList = G.admin.renderAdminErrorsList, renderAdminQueryLog = G.admin.renderAdminQueryLog, renderAdminModHistory = G.admin.renderAdminModHistory, renderGrantLog = G.admin.renderGrantLog, renderMultiFlags = G.admin.renderMultiFlags;
  /* Extracted: ui/live/game/dev-trade.js */
  var clampDevQty = G.devTrade.clampDevQty, DEV_SELL_RATES = G.devTrade.DEV_SELL_RATES, isSellable = G.devTrade.isSellable, showDevError = G.devTrade.showDevError, handleDevQtyInput = G.devTrade.handleDevQtyInput;
  /* Extracted: ui/live/game/page-enhance.js */
  var motionFields = G.enhance.motionFields, enhancePage = G.enhance.enhancePage, filterCatalog = G.enhance.filterCatalog, updateCharacterCounts = G.enhance.updateCharacterCounts, updateUnitButtons = G.enhance.updateUnitButtons;
  /* Extracted: ui/live/game/form-validation.js */
  var formFeedback = G.forms.formFeedback, previewActions = G.forms.previewActions, previewForm = G.forms.previewForm, updateDynamicForms = G.forms.updateDynamicForms, updateDeadlineButtons = G.forms.updateDeadlineButtons, formData = G.forms.formData;
  var esc = G.helpers.esc, human = G.helpers.human, number = G.helpers.number, money = G.helpers.money, renderEliteName = G.helpers.renderEliteName, imageIcon = G.helpers.imageIcon, icon = G.helpers.icon, startKeyAnim = G.helpers.startKeyAnim, compact = G.helpers.compact, date = G.helpers.date, attr = G.helpers.attr, nationName = G.helpers.nationName, empty = G.helpers.empty, badge = G.helpers.badge, heading = G.helpers.heading, button = G.helpers.button, cost = G.helpers.cost, list = G.helpers.list, options = G.helpers.options, select = G.helpers.select, input = G.helpers.input, textarea = G.helpers.textarea, form = G.helpers.form, subnav = G.helpers.subnav, navIcon = G.helpers.navIcon, initSportsCyclingIcon = G.helpers.initSportsCyclingIcon, _startTeamIconRotation = G.helpers._startTeamIconRotation;
var routeKey = () =>
    [
      currentTab,
      {
        build: category,
        research: researchCategory,
        world: forumScope + ":" + worldView,
        news: articleId,
        messages: messageChannel + ":" + privateRecipient,
        team: teamSport,
        settings: settingsSubTab,
      }[currentTab] || "",
    ].join(":");
var saveDraft = () => {
    if (state) draftsByRoute.set(routeKey(), capture());
  };
  applyPreferences();
  applyTabOrder();
  initTabDragDrop();
  initTabButtonContent();

  // -- Sync right sidebar visibility to current tab -----------------------
  (function initSidebarExpand() {
    var btn = document.getElementById('sidebar-expand-btn');
    if (!btn) return;
    var sb = document.getElementById('left-sidebar');
    var expandIcon = document.getElementById('expand-icon');
    var panels = document.getElementById('tab-panels');
    var bar = document.querySelector('.user-bar');
    // Restore persisted state
    try {
      if (localStorage.getItem('se-sidebar-expanded') === 'true') {
        sb.classList.add('expanded');
        if (expandIcon) expandIcon.innerHTML = '&laquo;';
        if (panels) { panels.style.left = '180px'; panels.style.width = ''; }
        if (bar) bar.style.paddingLeft = 'calc(180px + 8px)';
      }
    } catch(e) {}
    btn.addEventListener('click', function() {
      var expanded = sb.classList.toggle('expanded');
      if (expandIcon) expandIcon.innerHTML = expanded ? '&laquo;' : '&raquo;';
      if (panels) {
        panels.style.left = expanded ? '180px' : '52px';
        panels.style.width = '';
      }
      if (bar) bar.style.paddingLeft = expanded ? 'calc(180px + 8px)' : 'calc(52px + 8px)';
      try { localStorage.setItem('se-sidebar-expanded', String(expanded)); } catch(e) {}
      setTimeout(function() { window.dispatchEvent(new Event('resize')); }, 220);
      syncRightSidebar();
    });
  })();

  // Expose shared UI helpers so component files (tabs/modals) can use them.
  window.UIHelpers = {
    esc,
    human,
    number,
    money,
    button,
    select,
    input,
    textarea,
    icon,
    imageIcon,
  };

  async function api(url, body) {
var response = await fetch(url, {
      credentials: "same-origin",
      ...(body === undefined
        ? {}
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });
var value = await response.json();
    if (response.status === 401 && state) {
      stream?.close();
      state = null;
      document.getElementById("user-bar")?.setAttribute("hidden", "");
      syncMusic();
      draftsByRoute.clear();
      online = true;
      render(false);
    }
    if (!response.ok) throw new Error(value.error || "Request failed");
    return value;
  }
  async function fortuneApi(game, action, data = {}) {
    if (pending || !online) return;
    pending = true;
    render();
    try {
var result = await api("/api/fortune", { game, action, data });
      if (modalMode === "fortune") renderModal();
      return result;
    } catch (err) {
      notice(err.message || "Fortune action failed", true);
    } finally {
      pending = false;
      render();
    }
  }
  function receive(next) {
    if (state && next.revision < state.revision) return;
    if (state && next.revision > state.revision && !pending) {
var preferences = next.player.settings.notifications;
      if (
        preferences.research &&
        next.nation.completedResearch.length >
          state.nation.completedResearch.length
      )
        notice("Research completed. Your nation has new knowledge.");
      else if (
        preferences.diplomacy &&
        (next.diplomacy?.calls || []).some(
          (call) =>
            call.nation === next.nation.id &&
            call.status === "pending" &&
            !(state.diplomacy?.calls || []).some((old) => old.id === call.id),
        )
      )
        notice(
          "A treaty partner has called for military assistance. Respond in Diplomacy before preparation ends.",
        );
      else if (
        preferences.battles &&
        JSON.stringify(next.wars) !== JSON.stringify(state.wars)
      )
        notice("A battle report has been updated.");
      else if (
        preferences.diplomacy &&
        next.treaties.length > state.treaties.length
      )
        notice("A new diplomatic proposal has arrived.");
      else if (
        preferences.general &&
        next.messages.length > state.messages.length
      )
        notice("A new message has arrived.");
      else if (preferences.trade && next.offers.length !== state.offers.length)
        notice("The trade exchange has been updated.");
    }
    state = next;
    // Sync tutorial state from server
    if (window.EmpiresTutorial && next.tutorialTasks) {
      window.EmpiresTutorial.setTutorialState(next.tutorialTasks);
    }
    // Admin notification toast (admin-moderation-system, Req 12.3)
    if (next.adminNotificationCount > 0 && next.adminNotificationCount > _prevAdminNotifCount) {
      notice('🔔 ' + next.adminNotificationCount + ' unread admin notification' + (next.adminNotificationCount === 1 ? '' : 's') + ' — check the Admin panel.');
    }
    _prevAdminNotifCount = next.adminNotificationCount || 0;
    // ── Server-authoritative currency rates (spec world-bank-fix Task 2.4) ──
    // Push the world view's currency rates/history into any live game-system
    // instances so panels, modals, and legacy readers see server values.
    // The client never computes rates; it only renders what the server sent.
    const wbView = next.worldBank;
    if (wbView && (wbView.currencyRates || wbView.currencyHistory)) {
      const es = window.EconomySystem;
      if (es && typeof es === "object" && typeof es.applyServerRates === "function") {
        try {
          es.applyServerRates(wbView.currencyRates, wbView.currencyHistory);
        } catch (e) {
          console.error("EconomySystem.applyServerRates failed:", e.message);
        }
      }
      const wbSys =
        (window.GameEngine && window.GameEngine.systems && window.GameEngine.systems.worldBank) ||
        window.WorldBank;
      if (wbSys && typeof wbSys.applyServerRates === "function") {
        try {
          wbSys.applyServerRates(wbView);
        } catch (e) {
          console.error("WorldBankSystem.applyServerRates failed:", e.message);
        }
      }
    }
    // -- Favicon: always reflect the most recently spawned relic ----------
    const fav = document.getElementById('favicon');
    if (fav) {
      const relicIcon = next.latestRelic?.icon || '';
      if (fav.getAttribute('href') !== relicIcon) {
        if (relicIcon) {
          fav.setAttribute('href', relicIcon);
        } else {
          fav.removeAttribute('href');
        }
      }
    }
    // -- Sync AI nations helper with fresh state ---------------------------
    if (window.aiNations?.updateFromState) {
      window.aiNations.updateFromState(next);
    }
    document.getElementById("user-bar")?.removeAttribute("hidden");
    // Load persisted citizens into the PopulationSystem so names, ties, and jobs survive restarts
    if (state.citizens) {
      if (typeof window.PopulationSystem === 'function') {
        window.PopulationSystem = new window.PopulationSystem();
      }
      if (window.PopulationSystem && window.PopulationSystem.setState) {
        try {
          window.PopulationSystem.setState({ citizens: state.citizens });
        } catch (e) {
          console.error('Failed to load citizens into PopulationSystem:', e.message);
        }
      }
    }
    // Apply the player's faction color as the UI trim (--faction-color).
var fKey = state?.nation?.factionKey;
    if (catalog?.colors?.[fKey]?.hex) {
        document.documentElement.style.setProperty('--faction-color', catalog.colors[fKey].hex);
    }
    // Apply saved player settings (theme, text size, name font/color, music) live.
    applyPlayerSettings(state);
    syncMusic();
    clockOffset = next.serverTime - Date.now();
    render();
    // Initialize notifications dropdown
    if (window.GameUI?.topbar?.initNotifications) {
      window.GameUI.topbar.initNotifications();
    }
    // Lazily initialize the floating messaging bubble on first state load.
    if (!window._messagingBubbleInit && window.MessagingBubble && window.MessagingSystem) {
      window._messagingBubbleInit = true;
      if (!window.messagingSystem) window.messagingSystem = new window.MessagingSystem();
      window.messagingBubble = new window.MessagingBubble();
      window.messagingBubble.init(window.messagingSystem);
    }
  }

  /**
   * Push the client's citizen population to the server so names, family
   * ties, jobs, and relationships survive server restarts and page refreshes.
   */

  // ═════════════════════════════════════════════════════════════════════════════
  // Connection loading overlay (bar + funny messages)
  // ═════════════════════════════════════════════════════════════════════════════
  function showLoadingOverlay(message) {
    if (!loadingOverlay) {
      loadingOverlay = document.createElement("div");
      loadingOverlay.className = "loading-screen";
      loadingOverlay.id = "loading-screen";
      loadingOverlay.innerHTML =
        '<div class="loading-content">' +
        '<div class="loading-spinner"></div>' +
        '<h1>Sovereignty Epochs</h1>' +
        '<div class="loading-bar"><div class="loading-bar-fill" id="loading-bar-fill"></div></div>' +
        '<p class="loading-message" id="loading-message">' +
        (typeof esc === "function" ? esc(message) : message) +
        "</p>" +
        "</div>";
      document.getElementById("app")?.appendChild(loadingOverlay);
      loadingBarFill = document.getElementById("loading-bar-fill");
      loadingMessageEl = document.getElementById("loading-message");
    }
    if (loadingMessageEl) loadingMessageEl.textContent = message;
    loadingOverlay.style.display = "flex";
    app.style.display = "none";
  }

  function setLoadingProgress(pct) {
    if (loadingBarFill) {
      loadingBarFill.style.width = Math.min(100, Math.max(0, pct)) + "%";
    }
  }

  function hideLoadingOverlay() {
    if (loadingOverlay) loadingOverlay.style.display = "none";
    app.style.display = "";
  }

  function pickLoadingMessage() {
    var list = window.LOADING_MESSAGES || [];
    if (!list.length) return "Connecting to the world…";
    return list[Math.floor(Math.random() * list.length)];
  }

  function connect() {
    stream?.close();
    online = false;
    reconnectAttempts = 0;
    showLoadingOverlay(pickLoadingMessage());
    setLoadingProgress(10);
    stream = new EventSource("/api/events");
    stream.addEventListener("state", (event) => {
      online = true;
      reconnectAttempts = 0;
      hideLoadingOverlay();
      setLoadingProgress(100);
      receive(JSON.parse(event.data));
    });
    stream.addEventListener("clock", (event) => {
      var reconnecting = !online;
      online = true;
      reconnectAttempts = 0;
      hideLoadingOverlay();
      setLoadingProgress(100);
      clockOffset = JSON.parse(event.data).serverTime - Date.now();
      if (reconnecting) render();
      updateClock();
    });
    stream.addEventListener("notification", (event) => {
      var data = JSON.parse(event.data);
      if (data.notification) {
        // New notification received
        var badge = document.getElementById('ub-bell-badge');
        if (badge) {
          var count = parseInt(badge.textContent || '0') + 1;
          badge.textContent = count;
          badge.style.display = 'inline-flex';
        }
        // If dropdown is open, refresh it
        var drop = document.getElementById('ub-notifications-drop');
        if (drop && drop.classList.contains('open')) {
          fetch('/api/notifications?limit=50')
            .then(function(r) { return r.json(); })
            .then(function(data) {
              if (window.GameUI?.topbar?.renderNotificationsDropdown) {
                window.GameUI.topbar.renderNotificationsDropdown(data.notifications || []);
              }
            });
        }
      } else if (data.type === 'count') {
        // Unread count update
        var badge = document.getElementById('ub-bell-badge');
        if (badge) {
          badge.textContent = data.count;
          badge.style.display = data.count > 0 ? 'inline-flex' : 'none';
        }
      }
    });
    stream.onerror = () => {
      online = false;
      scheduleReconnect();
    };
  }

  function scheduleReconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    reconnectAttempts++;
    if (reconnectAttempts >= maxReconnectAttempts) {
      showServerUnavailable();
      return;
    }
    showLoadingOverlay("Reconnecting… (" + reconnectAttempts + "/" + maxReconnectAttempts + ")");
    setLoadingProgress(50);
    var delay = Math.min(1000 * Math.pow(2, reconnectAttempts - 1), 30000);
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function showServerUnavailable() {
    showLoadingOverlay("Game server unavailable");
    setLoadingProgress(100);
    var bar = document.querySelector(".loading-bar");
    if (bar) bar.style.display = "none";
    if (loadingMessageEl && loadingMessageEl.parentNode) {
      var existing = loadingMessageEl.parentNode.querySelector(".retry-btn");
      if (!existing) {
        var btn = document.createElement("button");
        btn.className = "retry-btn primary";
        btn.textContent = "Try again";
        btn.onclick = function () {
          reconnectAttempts = 0;
          hideLoadingOverlay();
          boot();
        };
        loadingMessageEl.parentNode.appendChild(btn);
      }
    }
    render();
  }
  function downscaleFlagImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error || new Error("Could not read flag file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Could not load flag image"));
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 300;
          canvas.height = 200;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, 300, 200);
          ctx.drawImage(img, 0, 0, 300, 200);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  async function command(action, data, formId) {
    if (pending || confirming || !online) return;
    confirming = true;
var confirmed;
    try {
      confirmed = await confirmCommand(action, data);
    } finally {
      confirming = false;
    }
    if (!confirmed || pending || !online) return;
    pending = true;
    render();
    try {
      receive(
        await api("/api/action", {
          action,
          data,
          requestId: crypto.randomUUID(),
        }),
      );
      if (
        formId &&
        ["message", "comment", "article", "proposeMotion", "newsComment"].includes(action)
      ) {
var f = document.getElementById(formId);
        if (f)
          for (const el of f.elements)
            if (["title", "body"].includes(el.name)) el.value = "";
      }
      if (
        formId &&
        ["message", "comment", "article", "proposeMotion", "newsComment", "newsArticle"].includes(action)
      )
        saveDraft();
      if (action === "deleteArticle" || action === "newsArticleDelete") articleId = null;
      if (action === "article" || action === "newsArticle")
        articleId =
          state.articles.find(
            (a) => a.author === state.nation.id && a.title === data.title,
          )?.id || null;
      if (action === "message")
        requestAnimationFrame(() => {
var log = document.querySelector(".chat-log");
          if (log) log.scrollTop = log.scrollHeight;
        });
      notice(messages[action] || "Changes saved.");
      // Persist citizen changes to server so they survive restarts
      if (window.PopulationSystem && window.PopulationSystem.citizens.size) {
        syncCitizens();
      }
    } catch (error) {
      notice(error.message, true);
      try {
        receive(await api("/api/state"));
      } catch {
        online = false;
      }
    } finally {
      pending = false;
      render();
    }
  }
  function auth() {
    // Delegates to the unified AccountCreation system (login / register / OAuth /
    // nation setup). AccountCreation renders directly into `app`.
    document.getElementById("user-bar")?.setAttribute("hidden", "");
    if (window.AccountCreation) {
      // Only do a full render if the AccountCreation shell isn't already in the
      // DOM. Re-rendering would destroy inputs mid-typing (e.g. on SSE reconnects).
      if (!document.getElementById("ac-body")) {
        window.AccountCreation.render(app);
      }
    } else {
      app.innerHTML = `<main class="loading"><div class="crest">DW</div><h1>Auth system loading</h1><p>Please refresh the page.</p></main>`;
    }
  }

  /**
   * Called by AccountCreation once a session cookie + game state are ready
   * (email login / email register / nation creation). Enters the game.
   */
  window.receiveGameState = (statePayload) => {
    receive(statePayload);
    connect();
  };

  function capture() {
var scope = activePanel() || app;
var drafts = [];
    for (const element of scope.querySelectorAll("input,select,textarea"))
      if (element.form?.getAttribute("id") && element.name)
        drafts.push([
          element.form.getAttribute("id"),
          element.name,
          element.multiple
            ? [...element.selectedOptions].map((o) => o.value)
            : element.value,
          element.checked,
        ]);
var focused = document.activeElement;
var controlFocus =
      focused && scope.contains(focused)
        ? {
            tag: focused.tagName,
            attrs: [...focused.attributes]
              .filter((a) => a.name.startsWith("data-") || a.name === "id")
              .map((a) => [a.name, a.value]),
          }
        : null;
    return {
      drafts,
      controlFocus,
      focus: focused?.form?.getAttribute("id")
        ? [
            focused.form.getAttribute("id"),
            focused.name,
            focused.selectionStart,
            focused.selectionEnd,
          ]
        : null,
      details: [...scope.querySelectorAll("details[open][id]")].map((d) => d.id),
      scroll: document.querySelector(".chat-log")?.scrollTop,
      mapScroll: (() => {
var e = document.querySelector(".map-shell");
        return e ? [e.scrollLeft, e.scrollTop] : null;
      })(),
      pageScroll: window.scrollY,
      navScroll: document.querySelector(".sidebar")?.scrollLeft,
    };
  }
  function restore(saved) {
    for (const [id, name, value, checked] of saved.drafts) {
var e = document.getElementById(id)?.elements.namedItem(name);
      if (e) {
        if (Array.isArray(value) && e.multiple) {
          for (const option of e.options)
            option.selected = value.includes(option.value);
        } else e.value = value;
        if (e.type === "checkbox") e.checked = checked;
      }
    }
    for (const id of saved.details) {
var d = document.getElementById(id);
      if (d) d.open = true;
    }
    if (saved.focus) {
      const [id, name, start, end] = saved.focus,
        e = document.getElementById(id)?.elements.namedItem(name);
      if (e) {
        e.focus({ preventScroll: true });
        if (
          e.setSelectionRange &&
          start !== null &&
          ["text", "password", "search", "textarea"].includes(e.type)
        )
          e.setSelectionRange(start, end);
      }
    }
var log = document.querySelector(".chat-log");
    if (log && saved.scroll !== undefined) log.scrollTop = saved.scroll;
var map = document.querySelector(".map-shell");
    if (map && saved.mapScroll) {
      map.scrollLeft = saved.mapScroll[0];
      map.scrollTop = saved.mapScroll[1];
    }
var nav = document.querySelector(".sidebar");
    if (nav && saved.navScroll !== undefined) nav.scrollLeft = saved.navScroll;
  }
function render(preserve = true) {
    if (!state) {
      app.style.display = "grid";
      auth();
      return;
    }
    app.style.display = "none";
    var saved = preserve ? capture() : draftsByRoute.get(routeKey()),
      n = state.nation;

    // Visibility rules for the bottom tabs.
    var hasTeam = catalog?.sports?.types?.some((s) => !!n.wonders[`${s}Stadium`]);
    var hasWrestling = !!(n.wonders?.wrestlingArena > 0 || state.wrestling?.promotion);
    var canFound = state.canFoundAlliance === true;
    var visibleTabs = {
      nation: true,
      alliance: !!n.allianceId || canFound,
      news: true,
      world: true,
      wars: true,
      team: hasTeam,
      promotion: hasWrestling,
        ruler: true,
        settings: true,
       fortune: true,
       buildings: true,
       units: true,
      market: true,
      admin: (n?.adminLevel >= 1 && n?.adminLevel <= 4) || n?.isAdmin === true || n?.role === 'admin' || n?.role === 'moderator',
    };

    if (!visibleTabs[currentTab]) currentTab = "nation";

    // Initialize MapRenderer on map tab if needed
    if (currentTab === "map" && !window._mapRenderer) {
      window._mapRenderer = new window.MapRenderer();
    }

    // Wire user bar stats from server state.
    updateUserBar();

    // Render current tab content into its panel.
    var panel = document.getElementById(`panel-${currentTab}`);
    if (panel) {
      // The enhanced canvas map (created by map-integration.js) lives inside
      // #panel-map. It must survive every re-render, so the panel is rebuilt
      // around the preserved canvas node instead of via a blind innerHTML write.
      var pageFn = pages[currentTab];
      var getHtml = () => pageFn ? pageFn(state) : '<div class="empty">This tab is being built next.</div>';
      panel.innerHTML = getHtml();
    }
    // Update bottom tab buttons.
    updateTabButtons(visibleTabs);

    // Initialize sports header cycling icon
    if (currentTab === 'nation') {
      initSportsCyclingIcon();
    }

    if (panel && window.FlagRenderer) {
      panel.querySelectorAll('canvas.designed-flag-canvas[data-flag]').forEach(function (flagCanvas) {
        try {
          var flagData = JSON.parse(flagCanvas.dataset.flag);
          var fctx = flagCanvas.getContext('2d');
          if (fctx) window.FlagRenderer.draw(fctx, flagData, flagCanvas.width, flagCanvas.height);
        } catch (e) {}
      });
    }

    if (saved) restore(saved);
    motionFields();
    if (saved) restore(saved);
    updateClock();
    updateUnitButtons();
    enhancePage();
    updateMusicStatus();
    updateDynamicForms();
    if (saved?.controlFocus?.attrs.length) {
      const { tag, attrs } = saved.controlFocus;
var scope = activePanel() || app;
      [...scope.querySelectorAll(tag)]
        .find((e) => attrs.every(([k, v]) => e.getAttribute(k) === v))
        ?.focus({ preventScroll: true });
    }
    renderModal();
    syncRightSidebar();
    updateTitle();
    // Start/stop goal countdown timer
    if (currentTab === 'ruler' && rulerSubTab === 'goals') {
      startGoalCountdown();
    } else {
      if (_goalCountdownInterval) {
        clearInterval(_goalCountdownInterval);
        _goalCountdownInterval = null;
      }
    }
  }

  function activePanel() {
    return document.getElementById(`panel-${currentTab}`);
  }

  function openModal(mode, situation) {
    modalMode = mode;
    modalSituation = situation || null;
    renderModal();
  }
  // Exposed globally for admin-init.js keyboard shortcut and bug icon button
  window.openBugReport = function() { openModal("bugReport"); };
  window.openTutorial = function() { G.tutorialModal.openForTab(window.currentTab || S.currentTab); openModal("tutorial"); };
  window.openSettings = function() { closeModal(); switchTab("settings"); };
  window.openEliteMarket = function() {
    closeModal();
    marketSubTab = "cosmetics";
    switchTab("market");
  };
  function closeModal() {
    if (G.tutorialModal && typeof G.tutorialModal.resetSession === "function") {
      G.tutorialModal.resetSession();
    }
    modalMode = null;
    modalFortuneGame = null;
    modalSituation = null;
    if (typeof window.WheelModalReset === "function") window.WheelModalReset();
    newsReactionDraft = null;
    newsModalArticleId = null;
    newsModalArticle = null;
    newsModalCommentId = null;
    newsModalTargetType = "article";
    currencyInvestCurrency = null;
    proposeMotionScope = "color";
  var dialog = document.getElementById("nation-dialog");
    if (dialog.open) dialog.close();
  }
  function renderModal() {
  var dialog = document.getElementById("nation-dialog");
    if (!state || !modalMode) {
      if (dialog.open) dialog.close();
      return;
    }
    if (dialog.open && modalMode === "editNation") return;
    if (dialog.open && modalMode === "tutorial" && G.tutorialModal.isOpen() && G.tutorialModal.hasPainted()) return;
    if (modalMode === "tutorial") {
      dialog.innerHTML = G.tutorialModal && !G.tutorialModal._stub
        ? G.tutorialModal.renderPageHtml()
        : '<div class="empty"><button type="button" class="primary" data-action="closeModal">Close</button></div>';
    } else if (modalMode === "skills") {
      dialog.innerHTML = skillModalContent();
    } else if (modalMode === "editNation") {
      dialog.innerHTML = editNationModalContent();
    }     else if (modalMode === "newsReaction") {
      dialog.innerHTML = newsReactionModalContent(state, newsModalArticleId, {
        targetType: newsModalTargetType,
        commentId: newsModalCommentId,
      });
    } else if (modalMode === "newsEditor") {
      dialog.innerHTML = newsEditorModalContent(state, newsModalArticle);
    } else if (modalMode === "newsComment") {
var comment = newsModalCommentId
        ? state.articles
            .flatMap((a) => a.comments)
            .find((c) => c.id === newsModalCommentId)
        : null;
      dialog.innerHTML = newsCommentEditorContent(
        state,
        newsModalArticleId,
        comment || null,
      );
    } else if (modalMode === "fundDiseaseCure") {
      dialog.innerHTML = window.fundDiseaseCureModalContent
        ? window.fundDiseaseCureModalContent(state)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "loan") {
      dialog.innerHTML = window.loanModalContent
        ? window.loanModalContent(state)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "currencyInvest") {
      dialog.innerHTML = window.currencyInvestModalContent
        ? window.currencyInvestModalContent(state, currencyInvestCurrency)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "lotteryPicker") {
      dialog.innerHTML = window.lotteryPickerModalContent
        ? window.lotteryPickerModalContent(state)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "proposeMotion") {
      dialog.innerHTML = window.proposeMotionModalContent
        ? window.proposeMotionModalContent(state, catalog, proposeMotionScope)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "teamDraft") {
      dialog.innerHTML = window.TeamModals
        ? window.TeamModals.teamDraftModalContent(state, teamDraftSport, catalog)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "teamPlayer") {
      dialog.innerHTML = window.TeamModals
        ? window.TeamModals.teamPlayerModalContent(state, teamPlayerSport, teamPlayerId, catalog)
        : '<div class="empty">Modal loading.</div>';
    } else     if (modalMode === "teamStadium") {
      dialog.innerHTML = window.TeamModals
        ? window.TeamModals.teamStadiumModalContent(state, teamStadiumSport, catalog)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "bugReport") {
      dialog.innerHTML = window.BugReportModal
        ? window.BugReportModal.render(state)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "situation") {
      dialog.innerHTML = window.SituationsModal
        ? window.SituationsModal.render(modalSituation, state.catalog)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "declareWar") {
      dialog.innerHTML = window.MapModals
        ? window.MapModals.declareWarModalContent(state, mapToggleTarget, catalog)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "proposeTreaty") {
      dialog.innerHTML = window.MapModals
        ? window.MapModals.proposeTreatyModalContent(state, mapToggleTarget, catalog)
        : '<div class="empty">Modal loading.</div>';
    } else if (modalMode === "fortune") {
      dialog.innerHTML = window.FortuneModals
        ? window.FortuneModals.renderModal(state, catalog, modalFortuneGame)
        : '<div class="empty">Fortune modal loading.</div>';
      wireFortuneModal(dialog, state);
    }
    if (!dialog.open) dialog.showModal();
    if (modalMode === "newsEditor") initNewsEditor();
  }

  function initNewsEditor() {
var dlg = document.getElementById("nation-dialog");
    if (!dlg || !dlg.open) return;
var editor = dlg.querySelector("#news-editor");
    if (editor)
      editor.innerHTML = newsModalArticle ? newsModalArticle.body : "";
var titleField = dlg.querySelector('input[name="title-field"]');
    if (titleField)
      titleField.value = newsModalArticle ? newsModalArticle.title : "";
var categoryField = dlg.querySelector('select[name="category-field"]');
    if (categoryField && newsModalArticle)
      categoryField.value = newsModalArticle.category;
  }
  async function saveEditNation() {
var f = document.getElementById("edit-nation-form");
    if (!f || pending || !online) return;
var fd = new FormData(f);
var capital = fd.get("capital");
var motto = fd.get("motto");
var government = fd.get("government");
var religion = fd.get("religion");
var factionKey = fd.get("factionKey");
var nationalFood = fd.get("nationalFood");
var nationalWater = fd.get("nationalWater");
var n = state.nation;
    modalMode = null;
var dialog = document.getElementById("nation-dialog");
    if (dialog.open) dialog.close();
var changed = false;
var identityChanged =
      (capital && capital !== n.capitalCity) ||
      (motto !== undefined && motto !== n.motto);
    if (identityChanged) {
      await command("identity", {
        capital: capital || n.capitalCity,
        motto: motto ?? n.motto,
      });
      changed = true;
    }
var govNow = state.nation.government;
    if (government && government !== govNow) {
      await command("government", { value: government });
      changed = true;
    }
var relNow = state.nation.religion;
    if (religion && religion !== relNow) {
      await command("religion", { value: religion });
      changed = true;
    }
    if (factionKey && factionKey !== state.nation.factionKey) {
      await command("changeFaction", { factionKey });
      changed = true;
    }
var foodNow = state.nation.nationalFood;
    if (nationalFood !== undefined && nationalFood !== foodNow) {
      await command("nationalFood", { value: nationalFood || null });
      changed = true;
    }
var waterNow = state.nation.nationalWater;
    if (nationalWater !== undefined && nationalWater !== waterNow) {
      await command("nationalWater", { value: nationalWater || null });
      changed = true;
    }
    if (!changed) notice("No changes to save.");
  }

  function worldTabPage(state) {
    state.worldView = worldView;
    return window.renderWorldTab ? window.renderWorldTab(state, catalog) : '<div class="empty">The world tab is loading.</div>';
  }
  function renderFortuneTab(state) {
    return window.renderFortuneTab ? window.renderFortuneTab(state, catalog) : '<div class="empty">The fortune tab is loading.</div>';
  }

  function newsPage() {
    return window.renderNewsTab ? window.renderNewsTab(state) : '<div class="empty">The news tab is loading.</div>';
  }
var pages = {
    nation: window.renderNationTab ? window.renderNationTab : (state) => '<div class="empty">Nation tab is loading.</div>',
    buildings: (state) => window.renderBuildingsTab ? window.renderBuildingsTab(state) : '<div class="empty">Buildings tab is loading.</div>',
    units: (state) => window.renderUnitsTab ? window.renderUnitsTab(state) : '<div class="empty">Units tab is loading.</div>',
    alliance: window.renderAllianceTab ? window.renderAllianceTab : (state) => '<div class="empty">Alliance tab is loading.</div>',
    news: newsPage,
    world: worldTabPage,
    wars: window.renderWarsTab ? window.renderWarsTab : (state) => '<div class="empty">Wars tab is loading.</div>',
    team: (state) => window.TeamTab?.render?.(state, teamSport, catalog) || '<div class="empty">Team tab is loading.</div>',
    promotion: (state) => window.PromotionTab?.render?.(state, catalog, promotionSubTab) || '<div class="empty">Promotion tab is loading.</div>',
     ruler: (state) => window.RulerTab?.render?.(state, catalog, rulerSubTab) || '<div class="empty">Ruler tab is loading.</div>',
     settings: (state) => window.SettingsTab?.render?.(state, catalog, settingsSubTab) || '<div class="empty">Settings tab is loading.</div>',
    fortune: renderFortuneTab,
    market: (state) => window.MarketTab?.render?.(state, catalog, marketSubTab) || '<div class="empty">Market loading.</div>',
    admin: (state) => window.AdminTab?.render?.(state, adminSubTab) || '<div class="empty">Admin tab is loading.</div>',
  };

  function selectMapTile(x, y, focus = false) {
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      Math.abs(x) > 25 ||
      Math.abs(y) > 25
    )
      return;
    selectedTile = [x, y];
    render();
var tile = document.querySelector(`[data-map-tile="${x},${y}"]`);
    if (focus) tile?.focus({ preventScroll: true });
    tile?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  document.body.addEventListener("click", async (event) => {
var target = event.target.closest("button, [data-action]");
    if (!target || target.disabled) return;
    // Dispatched handlers registered by extracted files (ui/live/game/*.js)
    for (const handler of G.handlers.click) {
      try {
        if (await handler(event, target, G)) return;
      } catch (err) {
        console.error("click handler error", err);
      }
    }

    if (target.dataset.action) {
      await command(target.dataset.action, JSON.parse(target.dataset.payload || '{}'));
      return;
    }
    for (const handler of G.handlers.postClick) {
      try {
        if (await handler(event, target, G)) return;
      } catch (err) {
        console.error("postClick handler error", err);
      }
    }

  });
  document.body.addEventListener("mousedown", (event) => {
    if (event.target.closest("[data-editor]")) event.preventDefault();
  });
document.body.addEventListener(
    "toggle",
    (event) => {
      if (event.target.matches("details") && event.target.open)
        updateDynamicForms();
    },
    true,
  );
  document.body.addEventListener("input", async (event) => {
    for (const handler of G.handlers.input) {
      try {
        if (await handler(event, event.target, G)) return;
      } catch (err) {
        console.error("input handler error", err);
      }
    }
    if (event.target.matches("[data-catalog-search]")) filterCatalog();
    updateCharacterCounts();
    if (
      event.target.form?.dataset.command &&
      !event.target.closest(".unit-form")
    )
      updateDynamicForms();
  });
  document.body.addEventListener("keydown", async (event) => {
    var target = event.target;
    // Dispatched handlers registered by extracted files (ui/live/game/*.js)
    for (const handler of G.handlers.keydown) {
      try {
        if (await handler(event, target, G)) return;
      } catch (err) {
        console.error("keydown handler error", err);
      }
    }
  });
  document.body.addEventListener("change", async (event) => {
    for (const handler of G.handlers.change) {
      try {
        if (await handler(event, event.target, G)) return;
      } catch (err) {
        console.error("change handler error", err);
      }
    }
    updateDynamicForms();
  });
  document.body.addEventListener("submit", async (event) => {
    event.preventDefault();
var f = event.target;
    if (pending) return;
    for (const handler of G.handlers.submit) {
      try {
        if (await handler(event, f, G)) return;
      } catch (err) {
        console.error("submit handler error", err);
      }
    }
    if (
      f.dataset.command &&
      !f.querySelector(".form-footer button, [data-buy-unit]")?.disabled &&
      f.reportValidity()
    )
      await command(f.dataset.command, formData(f), f.getAttribute("id"));
  });

  // Nation dialog (skills & edit-nation modals) event handling.
var nationDialog = document.getElementById("nation-dialog");
  nationDialog.addEventListener("click", async (event) => {
var target = event.target.closest("button");
    if (!target || target.disabled) return;
    for (const handler of G.handlers.dialog) {
      try {
        if (await handler(event, target, G)) return;
      } catch (err) {
        console.error("dialog handler error", err);
      }
    }
    if (target.dataset.action) {
      await command(target.dataset.action, JSON.parse(target.dataset.payload || '{}'));
      return;
    }

  });

  document.body.addEventListener("input", async (event) => {
    var target = event.target;
    for (const handler of G.handlers.inputAsync) {
      try {
        if (await handler(event, target, G)) return;
      } catch (err) {
        console.error("inputAsync handler error", err);
      }
    }
  });

  document.body.addEventListener("change", async (event) => {
    var target = event.target;
    for (const handler of G.handlers.changeAsync) {
      try {
        if (await handler(event, target, G)) return;
      } catch (err) {
        console.error("changeAsync handler error", err);
      }
    }
  });

  nationDialog.addEventListener("change", async (event) => {
    for (const handler of G.handlers.dialogChange) {
      try {
        if (await handler(event, event.target, G)) return;
      } catch (err) {
        console.error("dialogChange handler error", err);
      }
    }
  });
  nationDialog.addEventListener("submit", async (event) => {
    event.preventDefault();
var f = event.target;
    if (!f.dataset.command) return;
    for (const handler of G.handlers.dialogSubmit) {
      try {
        if (await handler(event, f, G)) return;
      } catch (err) {
        console.error("dialogSubmit handler error", err);
      }
    }
  });
  nationDialog.addEventListener("close", () => {
    if (modalMode && nationDialog.returnValue === "") modalMode = null;
  });

  async function boot() {
    try {
      catalog = await api("/api/catalog");
window.catalog = catalog;
var initialTab = location.hash.slice(1);
      if (tabs.some(([key]) => key === initialTab)) currentTab = initialTab;
      online = false;
      // Handle OAuth callback: /auth/google and /auth/discord redirect back
      // to /?token=<jwt>. Exchange it for a cookie session then strip the URL.
var oauthParams = new URLSearchParams(location.search);
var oauthToken = oauthParams.get("token");
      if (oauthToken) {
        history.replaceState({}, "", location.pathname + location.hash);
        try {
var oauthRes = await fetch("/api/login-oauth", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: oauthToken }),
          });
          if (oauthRes.ok) {
var json = await oauthRes.json();
            // OAuth account exists but has no nation yet ? nation setup flow.
            if (json.hasNation === false) {
              if (window.AccountCreation) {
                // auth() renders the AccountCreation shell into #app.
                // showNationSetup() then switches to the nation-setup mode.
                auth();
                window.AccountCreation.showNationSetup(
                  json.token || oauthToken,
                  json.user || { username: json.username }
                );
              }
              return;
            }
            receive(json);
            connect();
            return;
          }
        } catch { /* fall through to normal auth */ }
      }
var response = await fetch("/api/state", { credentials: "same-origin" });
      if (response.ok) {
var json = await response.json();
        // Logged in but no nation yet ? nation setup flow.
        if (json.hasNation === false) {
          if (window.AccountCreation) {
            auth();
            window.AccountCreation.showNationSetup(null, json.user);
          }
          return;
        }
        // Ensure PopulationSystem exists so citizens can be loaded from server state
        if (typeof window.PopulationSystem === 'function') {
          window.PopulationSystem = new window.PopulationSystem();
        }
        receive(json);
        connect();
      } else if (response.status === 401) {
        // Not logged in - show auth form
        auth();
      } else {
        // Other error - try to parse error message
        try {
var error = await response.json();
          console.error("Failed to load state:", error);
        } catch {
          console.error("Failed to load state:", response.status);
        }
        auth();
      }
    } catch (error) {
      console.error("Boot failed:", error);
      app.innerHTML = `<main class="loading"><div class="crest">DW</div><h1>World connection unavailable</h1><p>The game server must be running to enter this persistent world.</p><button id="retry-connect">Try again</button></main>`;
      document.getElementById("retry-connect").onclick = boot;
    }
  }
  window.addEventListener("hashchange", () => {
var key = location.hash.slice(1);
    if (state && tabs.some(([id]) => id === key) && key !== currentTab) {
      saveDraft();
      switchTab(key);
    }
  });
  setInterval(updateClock, 1000);
  // Periodically sync citizens to server so auto-simulated births/deaths/relationships persist
  setInterval(() => {
    if (state && window.PopulationSystem && window.PopulationSystem.citizens.size)
      syncCitizens();
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state)
      api("/api/state")
        .then(receive)
        .catch(() => {
          online = false;
          render();
        });
  });
  // Persist citizens before page unload so names, ties, and jobs survive refreshes
  window.addEventListener("beforeunload", () => {
    if (state && window.PopulationSystem && window.PopulationSystem.citizens.size) {
      navigator.sendBeacon(
        "/api/citizens",
        JSON.stringify({ citizens: Array.from(window.PopulationSystem.citizens.values()) })
      );
    }
  });
  function wireFortuneModal(dialog, state) {
    // Wired per-game in Phase 3 when individual game modals are created.
    dialog.querySelectorAll('[data-action="closeFortuneModal"]').forEach((b) => {
      b.addEventListener("click", () => closeModal(), { once: true });
    });
  }
  window.TarotModalRender = () => {
    if (modalMode === "fortune") renderModal();
  };
  window.GamblerDiceModalRender = () => {
    if (modalMode === "fortune") renderModal();
  };
  window.KenoModalRender = () => {
    if (modalMode === "fortune") renderModal();
  };
  window.ScratchOffModalRender = () => {
    if (modalMode === "fortune") renderModal();
  };

  // Expose for tutorial system (systems/Tutorial/tutorial.js)
  window.command = command;
  window._awardExperience = function (amount, reason) {
    if (!state || !state.player) return;
    state.player.totalExperience = (state.player.totalExperience || 0) + amount;
    render();
  };
  window.addCurrency = function (amount) {
    if (!state || !state.nation) return;
    state.nation.money = (state.nation.money || 0) + amount;
    render();
  };

  /* GameUI core bindings (Phase 0): expose core functions to extracted
     files under ui/live/game/ as G.fn.*. When a function is extracted to a
     new file, repoint its entry below at the new namespace (G.<ns>.name)
     instead of deleting the entry. */
  var _fn = G.fn;
  _fn.routeKey = routeKey;
  _fn.saveDraft = saveDraft;
  _fn.api = api;
  _fn.fortuneApi = fortuneApi;
  _fn.receive = receive;
  _fn.syncCitizens = G.citizens.syncCitizens;
  _fn.connect = connect;
  _fn.downscaleFlagImage = downscaleFlagImage;
  _fn.command = command;
  _fn.auth = auth;
  _fn.receiveGameState = window.receiveGameState;
  _fn.handleAdminAction = G.admin.handleAdminAction;
  _fn.renderAdminBugsList = G.admin.renderAdminBugsList;
  _fn.renderAdminErrorsList = G.admin.renderAdminErrorsList;
  _fn.renderAdminQueryLog = G.admin.renderAdminQueryLog;
  _fn.renderAdminModHistory = G.admin.renderAdminModHistory;
  _fn.renderGrantLog = G.admin.renderGrantLog;
  _fn.renderMultiFlags = G.admin.renderMultiFlags;
  _fn.capture = capture;
  _fn.restore = restore;
  _fn.render = render;
  _fn.activePanel = activePanel;
  _fn.selectMapTile = selectMapTile;
  _fn.initNewsEditor = initNewsEditor;
  _fn.saveEditNation = saveEditNation;
  _fn.updateUnitButtons = G.enhance.updateUnitButtons;
  _fn.wireFortuneModal = wireFortuneModal;
  _fn.subnav = G.helpers.subnav;
  _fn.motionFields = G.enhance.motionFields;
  _fn.enhancePage = G.enhance.enhancePage;
  _fn.filterCatalog = G.enhance.filterCatalog;
  _fn.updateCharacterCounts = G.enhance.updateCharacterCounts;
  _fn.formFeedback = G.forms.formFeedback;
  _fn.previewForm = G.forms.previewForm;
  _fn.updateDynamicForms = G.forms.updateDynamicForms;
  _fn.updateDeadlineButtons = G.forms.updateDeadlineButtons;
  _fn.formData = G.forms.formData;
  _fn.clampDevQty = G.devTrade.clampDevQty;
  _fn.isSellable = G.devTrade.isSellable;
  _fn.showDevError = G.devTrade.showDevError;
  _fn.handleDevQtyInput = G.devTrade.handleDevQtyInput;
  _fn.updateUserBar = G.topbar.updateUserBar;
  _fn.applyTabOrder = G.sidebar.applyTabOrder;
  _fn.saveTabOrder = G.sidebar.saveTabOrder;
  _fn.initTabDragDrop = G.sidebar.initTabDragDrop;
  _fn.updateTabButtons = G.sidebar.updateTabButtons;
  _fn.switchTab = G.sidebar.switchTab;
  _fn.initTabButtonContent = G.sidebar.initTabButtonContent;
  _fn.syncRightSidebar = G.sidebar.syncRightSidebar;
  _fn.updateTitle = G.clock.updateTitle;
  _fn.updateClock = G.clock.updateClock;
  _fn.formatCountdown = G.clock.formatCountdown;
  _fn.startGoalCountdown = G.clock.startGoalCountdown;
  _fn.initSportsCyclingIcon = G.helpers.initSportsCyclingIcon;
  _fn.cumulativeCostToLevel = G.modalsX.cumulativeCostToLevel;
  _fn.boostAtLevel = G.modalsX.boostAtLevel;
  _fn.skillModalContent = G.modalsX.skillModalContent;
  _fn.editNationModalContent = G.modalsX.editNationModalContent;
  _fn.openModal = openModal;
  _fn.closeModal = closeModal;
  _fn.renderModal = renderModal;
  _fn.notice = G.notices.notice;
  _fn.confirmAction = G.notices.confirmAction;
  _fn.confirmCommand = G.notices.confirmCommand;
  _fn.messages = G.notices.messages;
  _fn.eliteThemeEligible = G.theme.eliteThemeEligible;
  _fn.resolveDisplayTheme = G.theme.resolveDisplayTheme;
  _fn.applyPreferences = G.theme.applyPreferences;
  _fn.applyPlayerSettings = G.theme.applyPlayerSettings;
  _fn.SETTINGS_NAME_FONTS = G.theme.SETTINGS_NAME_FONTS;
  _fn.updateMusicStatus = G.musicCtl.updateMusicStatus;
  _fn.music = G.musicCtl.music;
  _fn.syncMusic = G.musicCtl.syncMusic;
  _fn.command = command;
  _fn.renderScratchOffPieChart = G.charts.renderScratchOffPieChart;
  _fn.renderWarUnitsPieChart = G.charts.renderWarUnitsPieChart;
  _fn.renderVotePieChart = G.charts.renderVotePieChart;
  _fn.renderWorldForumVotePieChart = G.charts.renderWorldForumVotePieChart;
  _fn.renderColorForumVotePieChart = G.charts.renderColorForumVotePieChart;
  _fn.renderReactionsGivenPieChart = G.charts.renderReactionsGivenPieChart;
  _fn.renderReactionsReceivedPieChart = G.charts.renderReactionsReceivedPieChart;
  _fn.esc = G.helpers.esc;
  _fn.human = G.helpers.human;
  _fn.number = G.helpers.number;
  _fn.money = G.helpers.money;
  _fn.date = G.helpers.date;
  _fn.attr = G.helpers.attr;
  _fn.compact = G.helpers.compact;
  _fn.icon = G.helpers.icon;
  _fn.imageIcon = G.helpers.imageIcon;
  _fn.nationName = G.helpers.nationName;
  _fn.renderEliteName = G.helpers.renderEliteName;
  _fn.empty = G.helpers.empty;
  _fn.badge = G.helpers.badge;
  _fn.heading = G.helpers.heading;
  _fn.button = G.helpers.button;
  _fn.cost = G.helpers.cost;
  _fn.list = G.helpers.list;
  _fn.options = G.helpers.options;
  _fn.select = G.helpers.select;
  _fn.input = G.helpers.input;
  _fn.textarea = G.helpers.textarea;
  _fn.form = G.helpers.form;
  _fn.startKeyAnim = G.helpers.startKeyAnim;

  boot();
})();
