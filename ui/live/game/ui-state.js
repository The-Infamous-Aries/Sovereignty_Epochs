<<<<<<< HEAD
"use strict";
/* GameUI shared registry (Phase 0 of game-js-extraction-plan).
   Loaded before ui/live/game.js. Extracted module files under ui/live/game/
   register render functions and event handlers here; game.js binds its core
   functions into G.fn and delegates shared state through G.S (getters/setters
   installed by game.js) so extracted files can use S.* / G.fn.* safely.
   Every namespace carries a minimal fallback stub so the game still boots
   (with that surface degraded) if an extracted file fails to load. */
(function () {
  var G = (window.GameUI = window.GameUI || {});

  G.S = G.S || {};
  G.fn = G.fn || {};
  G.handlers = G.handlers || {
    click: [],
    dialog: [],
    postClick: [],
    dialogPostClick: [],
    input: [],
    inputAsync: [],
    dialogSubmit: [],
    change: [],
    changeAsync: [],
    dialogChange: [],
    submit: [],
    keydown: [],
  };
  G.on = function (list, handler) {
    if (!G.handlers[list]) G.handlers[list] = [];
    G.handlers[list].push(handler);
  };

  function stubString() {
    return "";
  }

  /* ── helpers (real implementations in ui-helpers.js) ── */
  var H = (G.helpers = G.helpers || {});
  H.esc = function (value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };
  H.human = function (value) {
    return String(value == null ? "" : value).replace(/([A-Z])/g, " $1").trim();
  };
  H.number = function (value) {
    var n = Number(value) || 0;
    return n.toLocaleString();
  };
  H.money = function (value) {
    return "$" + H.number(value);
  };
  H.date = function (value) {
    return new Date(value).toLocaleString();
  };
  H.attr = function (value) {
    return H.esc(JSON.stringify(value));
  };
  H.compact = stubString;
  H.icon = stubString;
  H.imageIcon = stubString;
  H.nationName = stubString;
  H.renderEliteName = function (name) {
    return H.esc(name || "");
  };
  H.empty = function (message) {
    return '<div class="empty">' + H.esc(message || "") + "</div>";
  };
  H.badge = function (value, style) {
    return '<span class="badge ' + H.esc(style || "") + '">' + H.esc(value) + "</span>";
  };
  H.heading = stubString;
  H.button = function (label, action, data, enabled, style) {
    return (
      '<button class="' + H.esc(style || "") + '" data-action="' + H.esc(action) +
      '" data-payload="' + H.attr(data || {}) + '">' + H.esc(label) + "</button>"
    );
  };
  H.cost = stubString;
  H.list = stubString;
  H.options = stubString;
  H.select = stubString;
  H.input = stubString;
  H.textarea = stubString;
  H.form = stubString;
  H.subnav = stubString;
  H.startKeyAnim = function () {};
  H.initSportsCyclingIcon = function () {};
  H._startTeamIconRotation = function () {};
  H.navIcon = stubString;

  /* ── theme-settings (real implementations in theme-settings.js) ── */
  var TH = (G.theme = G.theme || {});
  TH.eliteThemeEligible = function () {
    return false;
  };
  TH.resolveDisplayTheme = function (stored) {
    return stored || "standard";
  };
  TH.applyPreferences = function () {};
  TH.applyPlayerSettings = function () {};
  TH.SETTINGS_NAME_FONTS = [];

  /* ── notices-confirm (real implementations in notices-confirm.js) ── */
  var NT = (G.notices = G.notices || {});
  NT.notice = function () {};
  NT.confirmAction = function () {
    return Promise.resolve(false);
  };
  NT.confirmCommand = function () {
    return Promise.resolve(false);
  };
  NT.messages = {};

  /* ── topbar (real implementations in topbar.js) ── */
  var TB = (G.topbar = G.topbar || {});
  TB.updateUserBar = function () {};
  TB.UB_CURRENCY_DEF = {};
  TB.UB_ICONS = {};

  /* ── sidebar-tabs (real implementations in sidebar-tabs.js) ── */
  var SB = (G.sidebar = G.sidebar || {});
  SB.initTabButtonContent = function () {};
  SB.syncRightSidebar = function () {};
  SB.applyTabOrder = function () {};
  SB.saveTabOrder = function () {};
  SB.initTabDragDrop = function () {};
  SB.updateTabButtons = function () {};
  SB.switchTab = function () {};
  SB.tabs = [];

  /* ── clock-title (real implementations in clock-title.js) ── */
  var CK = (G.clock = G.clock || {});
  CK.updateTitle = function () {};
  CK.updateClock = function () {};
  CK.formatCountdown = function () {
    return "";
  };
  CK.startGoalCountdown = function () {};

  /* ── music-control (real implementations in music-control.js) ── */
  var MU = (G.musicCtl = G.musicCtl || {});
  MU.music = {
    resume: function () {},
    toggle: function () {},
    info: function () {
      return { playing: false, muted: false, volume: 0, track: null };
    },
  };
  MU.updateMusicStatus = function () {};
  MU.syncMusic = function () {};

  /* ── charts (real implementations in charts.js) ── */
  var CH = (G.charts = G.charts || {});
  CH.renderScratchOffPieChart = function () {};
  CH.renderWarUnitsPieChart = function () {};
  CH.renderVotePieChart = function () {};
  CH.renderWorldForumVotePieChart = function () {};
  CH.renderColorForumVotePieChart = function () {};
  CH.renderReactionsGivenPieChart = function () {};
  CH.renderReactionsReceivedPieChart = function () {};

  /* ── skills-editnation-modals (real implementations in
        skills-editnation-modals.js) ── */
  var MX = (G.modalsX = G.modalsX || {});
  MX.SKILL_COST_TABLE = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
  MX.cumulativeCostToLevel = function () {
    return 0;
  };
  MX.boostAtLevel = function () {
    return "";
  };
  MX.skillModalContent = function () {
    return "Modal loading.";
  };
  MX.editNationModalContent = function () {
    return "Modal loading.";
  };

  /* ── page-enhance (real implementations in page-enhance.js) ── */
  var PE = (G.enhance = G.enhance || {});
  PE.motionFields = function () {};
  PE.enhancePage = function () {};
  PE.filterCatalog = function () {};
  PE.updateCharacterCounts = function () {};
  PE.updateUnitButtons = function () {};

  /* ── form-validation (real implementations in form-validation.js) ── */
  var FV = (G.forms = G.forms || {});
  FV.formFeedback = function () {};
  FV.previewForm = function () {};
  FV.updateDynamicForms = function () {};
  FV.updateDeadlineButtons = function () {};
  FV.formData = function () {
    return {};
  };

  /* ── tutorial-modal (real implementations in tutorial-modal.js) ── */
  var TM = (G.tutorialModal = G.tutorialModal || {});
  TM._stub = true;
  TM.openForTab = function () {};
  TM.renderPageHtml = function () { return ""; };
  TM.next = function () {};
  TM.back = function () {};
  TM.finish = function () {};
  TM.dismiss = function () {};
  TM.resetSession = function () {};
  TM.isOpen = function () { return false; };
  TM.focusPrimary = function () {};

  /* ── dev-trade (real implementations in dev-trade.js) ── */
  var DT = (G.devTrade = G.devTrade || {});
  DT.clampDevQty = function (raw) {
    return Math.max(0, parseInt(raw, 10) || 0);
  };
  DT.isSellable = function () {
    return false;
  };
  DT.showDevError = function () {};
  DT.handleDevQtyInput = function () {};

  /* ── admin-actions (real implementations in admin-actions.js) ── */
  var AD = (G.admin = G.admin || {});
  AD.handleAdminAction = function () {
    return Promise.resolve(false);
  };
  AD.renderAdminBugsList = stubString;
  AD.renderAdminErrorsList = stubString;
  AD.renderAdminQueryLog = stubString;
  AD.renderAdminModHistory = stubString;
  AD.renderGrantLog = stubString;
  AD.renderMultiFlags = stubString;

  /* ── citizens-sync (real implementation in citizens-sync.js) ── */
  var CS = (G.citizens = G.citizens || {});
  CS.syncCitizens = function () {
    return Promise.resolve();
  };
})();
=======
"use strict";
/* GameUI shared registry (Phase 0 of game-js-extraction-plan).
   Loaded before ui/live/game.js. Extracted module files under ui/live/game/
   register render functions and event handlers here; game.js binds its core
   functions into G.fn and delegates shared state through G.S (getters/setters
   installed by game.js) so extracted files can use S.* / G.fn.* safely.
   Every namespace carries a minimal fallback stub so the game still boots
   (with that surface degraded) if an extracted file fails to load. */
(function () {
  var G = (window.GameUI = window.GameUI || {});

  G.S = G.S || {};
  G.fn = G.fn || {};
  G.handlers = G.handlers || {
    click: [],
    dialog: [],
    postClick: [],
    dialogPostClick: [],
    input: [],
    inputAsync: [],
    dialogSubmit: [],
    change: [],
    changeAsync: [],
    dialogChange: [],
    submit: [],
    keydown: [],
  };
  G.on = function (list, handler) {
    if (!G.handlers[list]) G.handlers[list] = [];
    G.handlers[list].push(handler);
  };

  function stubString() {
    return "";
  }

  /* ── helpers (real implementations in ui-helpers.js) ── */
  var H = (G.helpers = G.helpers || {});
  H.esc = function (value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };
  H.human = function (value) {
    return String(value == null ? "" : value).replace(/([A-Z])/g, " $1").trim();
  };
  H.number = function (value) {
    var n = Number(value) || 0;
    return n.toLocaleString();
  };
  H.money = function (value) {
    return "$" + H.number(value);
  };
  H.date = function (value) {
    return new Date(value).toLocaleString();
  };
  H.attr = function (value) {
    return H.esc(JSON.stringify(value));
  };
  H.compact = stubString;
  H.icon = stubString;
  H.imageIcon = stubString;
  H.nationName = stubString;
  H.renderEliteName = function (name) {
    return H.esc(name || "");
  };
  H.empty = function (message) {
    return '<div class="empty">' + H.esc(message || "") + "</div>";
  };
  H.badge = function (value, style) {
    return '<span class="badge ' + H.esc(style || "") + '">' + H.esc(value) + "</span>";
  };
  H.heading = stubString;
  H.button = function (label, action, data, enabled, style) {
    return (
      '<button class="' + H.esc(style || "") + '" data-action="' + H.esc(action) +
      '" data-payload="' + H.attr(data || {}) + '">' + H.esc(label) + "</button>"
    );
  };
  H.cost = stubString;
  H.list = stubString;
  H.options = stubString;
  H.select = stubString;
  H.input = stubString;
  H.textarea = stubString;
  H.form = stubString;
  H.subnav = stubString;
  H.startKeyAnim = function () {};
  H.initSportsCyclingIcon = function () {};
  H._startTeamIconRotation = function () {};
  H.navIcon = stubString;

  /* ── theme-settings (real implementations in theme-settings.js) ── */
  var TH = (G.theme = G.theme || {});
  TH.eliteThemeEligible = function () {
    return false;
  };
  TH.resolveDisplayTheme = function (stored) {
    return stored || "standard";
  };
  TH.applyPreferences = function () {};
  TH.applyPlayerSettings = function () {};
  TH.SETTINGS_NAME_FONTS = [];

  /* ── notices-confirm (real implementations in notices-confirm.js) ── */
  var NT = (G.notices = G.notices || {});
  NT.notice = function () {};
  NT.confirmAction = function () {
    return Promise.resolve(false);
  };
  NT.confirmCommand = function () {
    return Promise.resolve(false);
  };
  NT.messages = {};

  /* ── topbar (real implementations in topbar.js) ── */
  var TB = (G.topbar = G.topbar || {});
  TB.updateUserBar = function () {};
  TB.UB_CURRENCY_DEF = {};
  TB.UB_ICONS = {};

  /* ── sidebar-tabs (real implementations in sidebar-tabs.js) ── */
  var SB = (G.sidebar = G.sidebar || {});
  SB.initTabButtonContent = function () {};
  SB.syncRightSidebar = function () {};
  SB.applyTabOrder = function () {};
  SB.saveTabOrder = function () {};
  SB.initTabDragDrop = function () {};
  SB.updateTabButtons = function () {};
  SB.switchTab = function () {};
  SB.tabs = [];

  /* ── clock-title (real implementations in clock-title.js) ── */
  var CK = (G.clock = G.clock || {});
  CK.updateTitle = function () {};
  CK.updateClock = function () {};
  CK.formatCountdown = function () {
    return "";
  };
  CK.startGoalCountdown = function () {};

  /* ── music-control (real implementations in music-control.js) ── */
  var MU = (G.musicCtl = G.musicCtl || {});
  MU.music = {
    resume: function () {},
    toggle: function () {},
    info: function () {
      return { playing: false, muted: false, volume: 0, track: null };
    },
  };
  MU.updateMusicStatus = function () {};
  MU.syncMusic = function () {};

  /* ── charts (real implementations in charts.js) ── */
  var CH = (G.charts = G.charts || {});
  CH.renderScratchOffPieChart = function () {};
  CH.renderWarUnitsPieChart = function () {};
  CH.renderVotePieChart = function () {};
  CH.renderWorldForumVotePieChart = function () {};
  CH.renderColorForumVotePieChart = function () {};
  CH.renderReactionsGivenPieChart = function () {};
  CH.renderReactionsReceivedPieChart = function () {};

  /* ── skills-editnation-modals (real implementations in
        skills-editnation-modals.js) ── */
  var MX = (G.modalsX = G.modalsX || {});
  MX.SKILL_COST_TABLE = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
  MX.cumulativeCostToLevel = function () {
    return 0;
  };
  MX.boostAtLevel = function () {
    return "";
  };
  MX.skillModalContent = function () {
    return "Modal loading.";
  };
  MX.editNationModalContent = function () {
    return "Modal loading.";
  };

  /* ── page-enhance (real implementations in page-enhance.js) ── */
  var PE = (G.enhance = G.enhance || {});
  PE.motionFields = function () {};
  PE.enhancePage = function () {};
  PE.filterCatalog = function () {};
  PE.updateCharacterCounts = function () {};
  PE.updateUnitButtons = function () {};

  /* ── form-validation (real implementations in form-validation.js) ── */
  var FV = (G.forms = G.forms || {});
  FV.formFeedback = function () {};
  FV.previewForm = function () {};
  FV.updateDynamicForms = function () {};
  FV.updateDeadlineButtons = function () {};
  FV.formData = function () {
    return {};
  };

  /* ── tutorial-modal (real implementations in tutorial-modal.js) ── */
  var TM = (G.tutorialModal = G.tutorialModal || {});
  TM._stub = true;
  TM.openForTab = function () {};
  TM.renderPageHtml = function () { return ""; };
  TM.next = function () {};
  TM.back = function () {};
  TM.finish = function () {};
  TM.dismiss = function () {};
  TM.resetSession = function () {};
  TM.isOpen = function () { return false; };
  TM.focusPrimary = function () {};

  /* ── dev-trade (real implementations in dev-trade.js) ── */
  var DT = (G.devTrade = G.devTrade || {});
  DT.clampDevQty = function (raw) {
    return Math.max(0, parseInt(raw, 10) || 0);
  };
  DT.isSellable = function () {
    return false;
  };
  DT.showDevError = function () {};
  DT.handleDevQtyInput = function () {};

  /* ── admin-actions (real implementations in admin-actions.js) ── */
  var AD = (G.admin = G.admin || {});
  AD.handleAdminAction = function () {
    return Promise.resolve(false);
  };
  AD.renderAdminBugsList = stubString;
  AD.renderAdminErrorsList = stubString;
  AD.renderAdminQueryLog = stubString;
  AD.renderAdminModHistory = stubString;
  AD.renderGrantLog = stubString;
  AD.renderMultiFlags = stubString;

  /* ── citizens-sync (real implementation in citizens-sync.js) ── */
  var CS = (G.citizens = G.citizens || {});
  CS.syncCitizens = function () {
    return Promise.resolve();
  };
})();
>>>>>>> origin/main
