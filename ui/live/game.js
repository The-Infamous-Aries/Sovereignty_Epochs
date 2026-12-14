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
var SKILL_COST_TABLE = [1,1,2,2,2,3,3,3,4,4,5,5,5,5,5,5,5,5,5,5];
var draftsByRoute = new Map();
var pageTools = {};
var helpQuery = "";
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
      }[currentTab] || "",
    ].join(":");
var saveDraft = () => {
    if (state) draftsByRoute.set(routeKey(), capture());
  };
  /* Theme resolution via the shared registry (core/theme-registry.js).
     Elite themes are usable while Elite is active or in 7-day grace;
     otherwise display falls back to Standard (the stored preference
     is preserved and restores automatically on renewal). */
  function eliteThemeEligible(st) {
    var s = st || state;
    var e = s && s.market && s.market.elite;
    return !!(e && (e.active || e.grace || e.inGrace));
  }
  function resolveDisplayTheme(stored, st) {
    var reg = window.ThemeRegistry;
    return reg ? reg.resolveTheme(stored, eliteThemeEligible(st)) : "standard";
  }
  window.resolveDisplayTheme = resolveDisplayTheme;
  window.eliteThemeEligible = eliteThemeEligible;
  function applyPreferences() {
    document.documentElement.dataset.theme = resolveDisplayTheme(preferences.theme);
    document.documentElement.classList.toggle(
      "comfortable",
      preferences.textSize === "large",
    );
    document.documentElement.classList.toggle(
      "reduce-motion",
      !!preferences.reduceMotion,
    );
  }
  applyPreferences();
  applyTabOrder();
  initTabDragDrop();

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
  initTabButtonContent();

  // -- Sync right sidebar visibility to current tab -----------------------
  function syncRightSidebar() {
    var rs = document.getElementById('right-sidebar');
    var tp = document.getElementById('tab-panels');
    if (!rs) return;
    if (currentTab === 'map') {
      rs.style.display = '';
      if (tp) tp.style.right = '220px';
    } else {
      rs.style.display = 'none';
      if (tp) tp.style.right = '0';
    }
  }

  // -- Task 2: Sidebar expand toggle -----------------------------------------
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

var tabs = [
    ["ruler", "\uD83D\uDC51", "Ruler"],
    ["nation", "\uD83C\uDFDB", "Nation"],
    ["alliance", "\uD83E\uDD1D", "Alliance"],
    ["news", "\uD83D\uDCF0", "News"],
    ["world", "\uD83C\uDF0D", "World"],
    ["wars", "\u2694", "Wars"],
    ["team", "\uD83C\uDFC6", "Team"],
    ["promotion", "\uD83E\uDD3C", "Promotion"],
    ["fortune", "\uD83C\uDF20", "Fortune"],
    ["population", "\uD83D\uDC65", "Population"],
    ["buildings", "\uD83C\uDFD7", "Buildings"],
    ["market", "\uD83D\uDC8E", "Market"],
  ];
var esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
var human = (value) =>
    String(value)
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/_/g, " ")
      .replace(/^./, (c) => c.toUpperCase());
var number = (value) =>
    Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
var money = (value) => "$" + number(value);
var renderEliteName = function(name, nationId, nationsOrMap) {
  // Resolve cosmetics from either an array of nation objects (state.nations)
  // or an eliteCosmetics map keyed by nation id.
  var c = null;
  if (nationsOrMap && nationId) {
    if (Array.isArray(nationsOrMap)) {
      var entry = nationsOrMap.find(function(n) { return n.id === nationId; });
      c = entry && entry.elite && entry.elite.cosmetics ? entry.elite.cosmetics : null;
    } else {
      var raw = nationsOrMap[nationId];
      c = raw && raw.cosmetics ? raw.cosmetics : (raw && (raw.nameFont || raw.nameColor) ? raw : null);
    }
  }
  if (!c || (!c.nameFont && !c.nameColor)) return esc(name);
  var style = '';
  if (c.nameFont)  style += 'font-family:' + esc(c.nameFont) + ';';
  if (c.nameColor) style += 'color:' + esc(c.nameColor) + ';';
  return '<span class="elite-name" style="' + style + '">' + esc(name) + '</span>';
};
window.renderEliteName = renderEliteName;
var imageIcon = (src, style = "", alt = "") =>
    src
      ? `<img class="game-icon ${style}" src="${esc(src)}" alt="${esc(alt)}" width="40" height="40" loading="lazy" decoding="async">`
      : "";
var icon = (group, key, style = "") => {
var src = Assets.icon(group, key) || Assets.keys(key);
    if (!src) return "";
var info = Assets.keyInfo(key);
    if (info && info.animated) {
      return `<img class="game-icon ${style} key-anim" src="${esc(src)}" alt="${esc(key)}" width="40" height="40" data-key-id="${esc(key)}" data-key-color="silver" loading="lazy" decoding="async">`;
    }
    return `<img class="game-icon ${style}" src="${esc(src)}" alt="${esc(key)}" width="40" height="40" loading="lazy" decoding="async">`;
  };

  // -- Animated key icon controller (cycles frame PNGs) --
var keyAnimRaf = null;
  function startKeyAnim() {
    if (keyAnimRaf) return;
var step = () => {
var now = Date.now();
var speed = 90;
var reduce = !!(preferences && preferences.reduceMotion);
var imgs = document.querySelectorAll("img.key-anim[data-key-id]");
      if (imgs.length) {
        imgs.forEach((el) => {
var id = el.dataset.keyId;
var color = el.dataset.keyColor || "silver";
var frames = Assets.keyFramePaths(id, color);
          if (!frames || frames.length === 0) return;
var idx = reduce ? 0 : Math.floor((now / speed) % frames.length);
var cur = Number(el.dataset.keyIndex || 0);
          if (idx !== cur) {
            el.dataset.keyIndex = idx;
            el.src = frames[idx];
          }
        });
      }
      keyAnimRaf = requestAnimationFrame(step);
    };
    keyAnimRaf = requestAnimationFrame(step);
  }
  startKeyAnim();
var music = new window.EmpiresMusic.Music({
    tracks: Assets.music,
    createAudio: () => document.getElementById("background-music"),
    onChange: updateMusicStatus,
  });
  function syncMusic() {
var ui = state ? state.player.settings.ui : null;
    music.sync(state, {
      enabled: ui ? !!ui.musicEnabled : !!preferences.musicEnabled,
      volume: ui ? ui.musicVolume : (preferences.musicVolume ?? 0.35),
    });
  }
  function applyPlayerSettings(st) {
var ui = st?.player?.settings?.ui;
    if (!ui) return;
var root = document.documentElement;
    if (ui.theme) root.dataset.theme = resolveDisplayTheme(ui.theme, st);
    if (ui.textSize) {
var scale = { small: 0.875, normal: 1, large: 1.125, larger: 1.25 }[ui.textSize] || 1;
      root.style.setProperty("--text-size-base", (14 * scale) + "px");
    }
    if (ui.nameFont) {
var font = SETTINGS_NAME_FONTS.find(f => f.key === ui.nameFont) || SETTINGS_NAME_FONTS[0];
      root.style.setProperty("--name-font", font.css);
    }
    if (ui.nameColor) root.style.setProperty("--name-color", ui.nameColor);
    if (ui.nameColorAccent) root.style.setProperty("--name-color-accent", ui.nameColorAccent);
  }
  function updateMusicStatus() {
var info = music.info(),
      status = document.getElementById("music-status");
var labels = {
      off: "Music is off.",
      loading: "Loading soundtrack?",
      playing: `Playing the ${info.mode} playlist.`,
      blocked:
        "Your browser needs a click to start music. Select Resume music.",
      unavailable:
        "The soundtrack could not load. Select Resume music to retry.",
    };
    if (status) status.textContent = labels[info.status];
var resume = document.getElementById("music-resume");
    if (resume)
      resume.hidden = !["blocked", "unavailable"].includes(info.status);
var track = document.getElementById("music-track");
    if (track)
      track.textContent = info.track
        ? info.track.split("/").pop().replace(".mp3", "")
        : "No track playing";
  }
  function saveMusicPreferences() {
var f = document.getElementById("music-form");
    preferences.musicEnabled = f.elements.musicEnabled.checked;
    preferences.musicVolume = Number(f.elements.musicVolume.value) / 100;
    try {
      localStorage.setItem("dominion-ui", JSON.stringify(preferences));
    } catch {
      notice(
        "Music updated for this session; browser storage is unavailable.",
        true,
      );
    }
    syncMusic();
var volume = document.getElementById("music-volume-value");
    if (volume)
      volume.textContent = Math.round(preferences.musicVolume * 100) + "%";
  }
  // Rotating team-icon support: cycles through unlocked sport icons every 2 s.
var _teamIconIndex = 0;
var _teamIconTimer = null;
  function _startTeamIconRotation() {
    if (_teamIconTimer) return;
    _teamIconTimer = setInterval(() => {
      if (!state || !catalog) return;
var unlockedSports = (catalog.sports?.types || []).filter(
        (s) => !!state.nation.wonders[`${s}Stadium`],
      );
      if (unlockedSports.length > 1) {
        _teamIconIndex = (_teamIconIndex + 1) % unlockedSports.length;
        // Only repaint the team nav icon, not the whole page.
var teamBtn = document.querySelector('.nav-button[data-tab="team"] .nav-icon');
        if (teamBtn) {
var sport = unlockedSports[_teamIconIndex];
var src = Assets.icon("Sports", sport);
          teamBtn.innerHTML = src ? imageIcon(src, "nav-image") : "?";
        }
      }
    }, 2000);
  }
var navIcon = (key, fallback) => {
    // Nation tab: player's faction color icon.
    if (key === "nation") {
var src = Assets.icon("Colors", state?.nation.factionKey);
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // Alliance tab: handshake icon.
    if (key === "alliance") {
var src = Assets.icon("Menu", "alliance");
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // News tab: newspaper icon.
    if (key === "news") {
var src = Assets.icon("Menu", "news");
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // World tab: globe icon.
    if (key === "world") {
var src = Assets.icon("Menu", "map");
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // Wars tab: swords icon.
    if (key === "wars") {
var src = Assets.icon("Military", "war");
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // World Bank tab: coins icon.
    if (key === "worldbank") {
var src = Assets.icon("Military", "coins") || Assets.icon("Menu", "trade");
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // Team tab: cycle through the Sports icons for each unlocked sport stadium.
    if (key === "team") {
var unlockedSports = state && catalog
        ? (catalog.sports?.types || []).filter(
            (s) => !!state.nation.wonders[`${s}Stadium`],
          )
        : [];
      if (unlockedSports.length > 1) _startTeamIconRotation();
var sport = unlockedSports.length
        ? unlockedSports[_teamIconIndex % unlockedSports.length]
        : teamSport;
var src = Assets.icon("Sports", sport);
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // Fortune tab: chip icon.
    if (key === "fortune") {
var src = Assets.icon("Casino", "chip") || Assets.icon("Menu", "trade");
      return src ? imageIcon(src, "nav-image") : esc(fallback);
    }
    // Fallback: look up in the Menu group.
var menuSrc = Assets.icon("Menu", key);
    if (menuSrc) return imageIcon(menuSrc, "nav-image");
    return esc(fallback);
  };
var compact = (value) =>
    Math.abs(value) >= 1e9
      ? Number(value).toLocaleString(undefined, {
          notation: "compact",
          maximumFractionDigits: 1,
        })
      : number(value);
var date = (value) => new Date(value).toLocaleString();
var attr = (value) => esc(JSON.stringify(value));
var nationName = (id) =>
    state?.nations.find((n) => n.id === id)?.name || "Unknown nation";
var empty = (message) => `<div class="empty">${esc(message)}</div>`;
var badge = (value, style = "") =>
    `<span class="badge ${style}">${esc(value)}</span>`;
var heading = (title, subtitle, kicker = "Nation command") =>
    `<header class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>${currentTab !== "help" ? `<button data-help-topic="${currentTab}">Help with this page</button>` : badge("Player guide", "good")}</header>`;
var button = (
    label,
    action,
    data = {},
    enabled = true,
    style = "primary",
  ) =>
    `<button class="${style}" data-action="${esc(action)}" data-payload="${attr(data)}" ${!enabled || pending || !online ? "disabled" : ""}>${esc(label)}</button>`;
var cost = (object) =>
    `<div class="cost">${
      Object.entries(object || {})
        .filter(([, v]) => v > 0)
        .map(
          ([key, value]) =>
            `<span class="${state && (key === "money" ? state.nation.money : state.nation.resources[key] || 0) < value ? "short" : ""}">${key === "money" ? money(value) : number(value) + " " + human(key)}</span>`,
        )
        .join("") || "<span>None</span>"
    }</div>`;
var list = (object) =>
    `<dl class="data-list">${Object.entries(object)
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
      .join("")}</dl>`;
var options = (items, selected) =>
    Object.entries(items)
      .map(
        ([key, value]) =>
          `<option value="${esc(key)}" ${(Array.isArray(selected) ? selected.includes(key) : key === selected) ? "selected" : ""}>${esc(typeof value === "object" ? value.name : value)}</option>`,
      )
      .join("");
var select = (label, name, items, selected, disabled = false) =>
    `<label>${esc(label)}<select name="${esc(name)}" ${disabled ? "disabled" : ""}>${options(items, selected)}</select></label>`;
var input = (label, name, value = "", type = "text", extra = "") =>
    `<label>${esc(label)}<input name="${esc(name)}" type="${type}" value="${esc(value)}" ${extra}></label>`;
var textarea = (label, name, value = "", extra = "") =>
    `<label>${esc(label)}<textarea name="${esc(name)}" ${extra}>${esc(value)}</textarea></label>`;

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
var form = (
    id,
    action,
    fields,
    label = "Save",
    enabled = true,
    extra = "",
  ) =>
    `<form id="${id}" data-command="${action}" data-allowed="${!!enabled}" ${extra}><div class="form-stack">${fields}</div><div class="form-footer"><button class="primary" ${enabled && !pending && online ? "" : "disabled"}>${esc(label)}</button></div></form>`;
var subnav = (name, items, active) =>
    `<div class="subnav" role="group" aria-label="${esc(name)}">${Object.entries(
      items,
    )
      .map(
        ([value, label]) =>
          `<button aria-pressed="${value === active}" data-view="${name}" data-value="${value}" class="${value === active ? "active" : ""}">${esc(label)}</button>`,
      )
      .join("")}</div>`;
var messages = {
    build: "Construction complete.",
    demolish: "Building demolished. Your capacity and effects are updated.",
    buyUnit: "Units recruited.",
    sellUnit: "Units sold. Your treasury is updated.",
    article: "Your article is published.",
    editArticle: "Article updated.",
    comment: "Comment posted.",
    newsComment: "Comment posted.",
    newsArticle: "Article published.",
    message: "Message sent.",
    settings: "Preference saved.",
    claim: "Territory claimed.",
    startResearch: "Research started.",
    cancelResearch: "Research cancelled.",
    vote: "Your vote is recorded.",
    identity: "National identity updated.",
    government: "Government changed.",
    religion: "Religion changed.",
    skill: "Skill upgraded.",
    legendarySkill: "Legendary point allocated.",
    policy: "Policy updated.",
    changeFaction: "Color faction changed.",
    allianceCreate: "Alliance founded.",
    allianceEditSettings: "Alliance settings updated.",
    allianceUpgradeSkill: "Alliance skill upgraded.",
    allianceKick: "Member removed.",
    allianceLeave: "Left alliance.",
    collectTaxes: "Taxes collected.",
    payBills: "Bills paid.",
  };
  function confirmAction(title, body, label = "Confirm", danger = false) {
    return new Promise((resolve) => {
var dialog = document.getElementById("action-dialog");
      dialog.innerHTML = `<form method="dialog"><div class="eyebrow">Review action</div><h2 id="action-title">${esc(title)}</h2><div class="dialog-body">${body}</div><div class="row dialog-actions"><button value="cancel" autofocus>Cancel</button><button value="confirm" class="${danger ? "danger" : "primary"}">${esc(label)}</button></div></form>`;
      dialog.returnValue = "";
      dialog.onclose = () => resolve(dialog.returnValue === "confirm");
      dialog.showModal();
    });
  }
  async function confirmCommand(action, data) {
    if (action === "warRespond" && data.accept === false) {
var call = state.diplomacy.calls.find((c) => c.id === data.obligation);
      if (call?.mandatory) {
var penalty = catalog.treatyTypes[call.type].failurePenalty;
        return confirmAction(
          "Decline mandatory assistance?",
          `<p>This applies ${Math.abs(penalty.happiness)} lost happiness for 7 game days${penalty.compensation ? ` and ${money(call.compensation)} compensation` : ""}. Unpaid compensation remains a debt.</p>`,
          "Decline call",
          true,
        );
      }
    }
var destructive = {
      demolish: [
        "Demolish building?",
        "The building?s effects and capacity will be removed. Any salvage follows your current recovery rate.",
      ],
      deleteArticle: [
        "Delete this article?",
        "The article and its discussion will be removed.",
      ],
      newsArticleDelete: [
        "Delete this article?",
        "The article and its discussion will be removed.",
      ],
      newsCommentDelete: [
        "Delete this comment?",
        "The comment will be removed.",
      ],
      allianceLeave: [
        "Leave your alliance?",
        "You will lose access to the alliance channel and member controls.",
      ],
      allianceKick: [
        "Remove this member?",
        "The nation will lose alliance membership and access.",
      ],
      allianceTransfer: [
        "Transfer alliance leadership?",
        "You will hand leadership to the selected nation.",
      ],
      legendary: [
        "Begin legendary progression?",
        "Your normal leader skills reset in exchange for permanent progression.",
      ],
      teamRelease: [
        "Release this player?",
        "The player becomes a free agent and can sign with another club.",
      ],
      wrestlingReleaseWrestler: [
        "Release this wrestler?",
        "The wrestler will be released, any titles they hold will be vacated, and they will return to the draft board.",
      ],
      wrestlingVacateTitle: [
        "Vacate this championship?",
        "The title will become vacant and can be contested in future title matches.",
      ],
      wrestlingDissolveTagTeam: [
        "Dissolve this tag team?",
        "Both wrestlers will be removed from the tag team and become singles competitors.",
      ],
      wrestlingRemoveMatch: [
        "Remove this match?",
        "The match will be removed from this week's card.",
      ],
      declareWar: [
        "Declare war?",
        "A 15-minute preparation period begins, followed by four-hour rounds. The world keeps running.",
      ],
      cancelResearch: [
        "Cancel this research?",
        "Progress will be lost and 50% of the amount paid will return to your treasury.",
      ],
    };
    if (!destructive[action]) return true;
    const [title, body] = destructive[action];
    return confirmAction(
      title,
      `<p>${esc(body)}</p>`,
      action === "declareWar" ? "Declare war" : "Confirm",
      true,
    );
  }
  function notice(message, error = false) {
var node = document.getElementById("notice");
    node.textContent = message;
    node.className = error ? "error" : "";
    clearTimeout(notice.timer);
    notice.timer = setTimeout(() => {
      node.textContent = "";
    }, 7000);
  }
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
  async function syncCitizens() {
    if (!state || !window.PopulationSystem) return;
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
  function connect() {
    stream?.close();
    stream = new EventSource("/api/events");
    stream.addEventListener("state", (event) => {
      online = true;
      receive(JSON.parse(event.data));
    });
    stream.addEventListener("clock", (event) => {
var reconnecting = !online;
      online = true;
      clockOffset = JSON.parse(event.data).serverTime - Date.now();
      if (reconnecting) render();
      updateClock();
    });
    stream.onerror = () => {
      online = false;
      render();
    };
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

  /**
   * Admin action handler � fetches data from admin API endpoints and
   * updates the admin tab UI in place. Does not modify game state.
   */
  async function handleAdminAction(action, data) {
    if (!state) return;
    try {
      if (action === "adminRefreshBugs") {
var res = await fetch("/api/admin/bug-reports", { credentials: "same-origin" });
var json = await res.json();
        var data = Array.isArray(json) ? json : (json.reports || json);
        renderAdminBugsList(Array.isArray(data) ? data : []);
      } else if (action === "adminRefreshErrors") {
var res = await fetch("/api/admin/debug-errors", { credentials: "same-origin" });
var json = await res.json();
        renderAdminErrorsList(json.errors || []);
      } else if (action === "adminRefreshQueryLog") {
var res = await fetch("/api/query/audit?limit=100", { credentials: "same-origin" });
var json = await res.json();
        renderAdminQueryLog(json.data || []);
      } else if (action === "adminModerate") {
        // Read moderation form values from the DOM (the admin-tab renders a
        // static button with an empty payload, so the fields must be gathered
        // live from the form inputs).
var form = document.querySelector(".admin-moderation-form");
var modData = {
          target:      form?.querySelector('input[name="modTarget"]')?.value || "",
          action:      form?.querySelector('select[name="modAction"]')?.value || "warn_minor",
          reason:      form?.querySelector('input[name="modReason"]')?.value || "",
          durationDays: parseInt(form?.querySelector('input[name="modDuration"]')?.value || "1", 10),
        };
var res = await fetch("/api/admin/moderate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(modData),
        });
var json = await res.json();
        if (json.ok) {
          notice("Moderation action applied. Active points: " + json.activePoints + " (Tier " + json.tier + ")");
          renderAdminModHistory(json.history || []);
        } else {
          alert(json.error || "Moderation action failed.");
        }
      } else if (action === "adminExportBugs") {
var res = await fetch("/api/admin/bug-reports?export=1", { credentials: "same-origin" });
var blob = await res.blob();
var url = URL.createObjectURL(blob);
var a = document.createElement("a");
        a.href = url;
        a.download = "bug-reports.json";
        a.click();
        URL.revokeObjectURL(url);
      } else if (action === "adminExportQueryLog") {
var res = await fetch("/api/query/audit?limit=1000&export=1", { credentials: "same-origin" });
var blob = await res.blob();
var url = URL.createObjectURL(blob);
var a = document.createElement("a");
        a.href = url;
        a.download = "query-log.json";
        a.click();
        URL.revokeObjectURL(url);
      } else if (action === "adminClearResolved") {
var res = await fetch("/api/admin/bug-reports?clear=resolved", {
          method: "DELETE",
          credentials: "same-origin",
        });
var json = await res.json();
        if (json.success) {
          renderAdminBugsList(json.reports || []);
          alert("Resolved reports cleared.");
        } else {
          alert(json.error || "Failed to clear reports.");
        }
      } else if (action === "adminLoadMarketAccounts") {
var res = await api("/api/admin/market/accounts");
        if (res && res.accounts) {
          state.adminMarket = state.adminMarket || {};
          state.adminMarket.accounts = res.accounts;
          render();
        }
      } else if (action === "adminLoadMarketLog") {
var res = await api("/api/admin/market/log");
        if (res && res.log) {
          state.adminMarket = state.adminMarket || {};
          state.adminMarket.log = res.log;
          render();
        }

      } else if (action === "adminSubTab") {
        // data-tab attribute carries the sub-tab key
        var tabKey = (data && data.tab) || document.activeElement?.dataset?.tab || '';
        if (tabKey) { adminSubTab = tabKey; render(); }

      } else if (action === "adminGrantSubmit") {
        var gForm = document.querySelector(".admin-moderation-form");
        var grantPayload = {
          targetId:  gForm?.querySelector('input[name="grantTarget"]')?.value || "",
          grantType: gForm?.querySelector('select[name="grantType"]')?.value || "currency",
          itemKey:   gForm?.querySelector('input[name="grantItem"]')?.value || "",
          amount:    parseInt(gForm?.querySelector('input[name="grantAmount"]')?.value || "1", 10),
          reason:    gForm?.querySelector('input[name="grantReason"]')?.value || "",
        };
        var gRes = await fetch("/api/admin/grant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(grantPayload),
        });
        var gJson = await gRes.json();
        if (gJson.ok) {
          notice("Granted " + grantPayload.amount + " " + grantPayload.grantType + " to " + (gJson.targetName || grantPayload.targetId));
        } else {
          alert(gJson.error || "Grant failed.");
        }

      } else if (action === "adminLoadGrantLog") {
        var glRes = await fetch("/api/admin/grant-log", { credentials: "same-origin" });
        var glJson = await glRes.json();
        renderGrantLog(glJson.log || glJson || []);

      } else if (action === "adminLoadUserHistory") {
        var uhTarget = (data && data.target) ||
          document.querySelector('input[name="modHistoryTarget"]')?.value ||
          document.querySelector('input[name="userSearch"]')?.value || "";
        if (!uhTarget) { alert("Enter a username or ID."); return; }
        var uhRes = await fetch("/api/admin/moderation/user/" + encodeURIComponent(uhTarget), { credentials: "same-origin" });
        var uhJson = await uhRes.json();
        if (uhRes.ok) {
          renderAdminModHistory(uhJson.records || []);
          document.getElementById("admin-user-detail") && (document.getElementById("admin-user-detail").innerHTML =
            '<div class="admin-report-meta">Active Points: <strong>' + (uhJson.activePoints || 0) + '</strong> — Tier ' + (uhJson.tier || 0) + '</div>');
        } else {
          alert(uhJson.error || "User not found.");
        }

      } else if (action === "adminLoadMultiFlags") {
        var mfRes = await fetch("/api/admin/multi-account-flags", { credentials: "same-origin" });
        var mfJson = await mfRes.json();
        renderMultiFlags(mfJson.flags || mfJson || []);

      } else if (action === "adminDismissFlag") {
        var flagId = data && data.id;
        if (!flagId) return;
        var dfRes = await fetch("/api/admin/multi-account-flags/" + encodeURIComponent(flagId) + "/dismiss", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
        });
        var dfJson = await dfRes.json();
        if (dfJson.ok) {
          notice("Flag dismissed.");
          handleAdminAction("adminLoadMultiFlags", {});
        } else {
          alert(dfJson.error || "Could not dismiss flag.");
        }

      } else if (action === "adminSetRole") {
        var srForm = document.querySelector(".admin-moderation-form") || document.body;
        var srPayload = {
          targetId: srForm.querySelector('input[name="roleTarget"]')?.value || "",
          level:    parseInt(srForm.querySelector('select[name="roleLevel"]')?.value || "3", 10),
        };
        var srRes = await fetch("/api/admin/roles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(srPayload),
        });
        var srJson = await srRes.json();
        if (srJson.ok) {
          notice("Role assigned: " + srJson.role + " (Level " + srJson.adminLevel + ") to " + srJson.targetId);
        } else {
          alert(srJson.error || "Role assignment failed.");
        }

      } else if (action === "adminKarenTag" || action === "adminKarenRemove") {
        var kForm = document.querySelector(".admin-moderation-form") || document.body;
        var kTarget = kForm.querySelector('input[name="karenTarget"]')?.value || "";
        var kNote   = kForm.querySelector('input[name="karenNote"]')?.value || "";
        if (!kTarget) { alert("Enter a target username or ID."); return; }
        if (action === "adminKarenTag") {
          var kRes = await fetch("/api/admin/karen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ targetId: kTarget, note: kNote }),
          });
          var kJson = await kRes.json();
          if (kJson.ok) { notice("⭐ Karen badge assigned."); } else { alert(kJson.error || "Failed."); }
        } else {
          var krRes = await fetch("/api/admin/karen/" + encodeURIComponent(kTarget), {
            method: "DELETE",
            credentials: "same-origin",
          });
          var krJson = await krRes.json();
          if (krJson.ok) { notice("Karen badge removed."); } else { alert(krJson.error || "Failed."); }
        }

      } else if (action === "adminResolveBug") {
        var rbId     = data && data.id;
        var rbStatus = data && data.status || "resolved";
        if (!rbId) return;
        var rbRes = await fetch("/api/admin/bug-reports/" + encodeURIComponent(rbId), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ status: rbStatus }),
        });
        var rbJson = await rbRes.json();
        if (rbJson.ok) {
          notice("Bug report status updated to: " + rbStatus);
          handleAdminAction("adminRefreshBugs", {});
        } else {
          alert(rbJson.error || "Could not update report.");
        }

      } else if (action === "adminNotifRead") {
        var nrRes = await fetch("/api/admin/notifications/read", {
          method: "POST",
          credentials: "same-origin",
        });
        await nrRes.json();
        _prevAdminNotifCount = 0;
        notice("Admin notifications cleared.");

      } else if (action === "adminLoadFileList") {
        var escAttr = esc;
        var flRes = await fetch("/api/admin/file-list", { credentials: "same-origin" });
        var flJson = await flRes.json();
        var flPaths = Array.isArray(flJson) ? flJson : (flJson.files || []);
        var flSel = document.getElementById("sandbox-file-select");
        if (flSel) {
          flSel.innerHTML = '<option value="">— Select a file —</option>' +
            flPaths.map(function(p) {
              return '<option value="' + escAttr(p) + '">' + escAttr(p) + '</option>';
            }).join('');
          flSel.onchange = function() {
            if (flSel.value) handleAdminAction("adminReadFile", { path: flSel.value });
          };
          notice("Loaded " + flPaths.length + " files.");
        }

      } else if (action === "adminReadFile") {
        var rfPath = (data && data.path) ||
          document.getElementById("sandbox-file-select")?.value || "";
        if (!rfPath) return;
        var rfRes = await fetch("/api/admin/read-file?path=" + encodeURIComponent(rfPath), { credentials: "same-origin" });
        var rfJson = await rfRes.json();
        if (rfRes.ok && rfJson.content !== undefined) {
          var rfView = document.getElementById("sandbox-file-view");
          var rfPatch = document.getElementById("sandbox-patch");
          if (rfView) rfView.value = rfJson.content;
          if (rfPatch) rfPatch.value = rfJson.content;
          document.getElementById("sandbox-diff-output") && (document.getElementById("sandbox-diff-output").innerHTML = '');
        } else {
          alert(rfJson.error || "Could not read file.");
        }

      } else if (action === "adminSandboxPreview") {
        var spOrigEl  = document.getElementById("sandbox-file-view");
        var spPatchEl = document.getElementById("sandbox-patch");
        var spOutEl   = document.getElementById("sandbox-diff-output");
        if (!spOrigEl || !spPatchEl || !spOutEl) return;
        var spOriginal = spOrigEl.value || "";
        var spPatch    = spPatchEl.value || "";
        if (!spOriginal) { alert("Load a file first."); return; }
        if (!window.AdminDiff) { alert("Diff module not loaded."); return; }
        try {
          var spPatched;
          if (spPatch.includes("\n@@") || spPatch.startsWith("@@") || spPatch.startsWith("---")) {
            spPatched = AdminDiff.applyDiff(spOriginal, spPatch);
          } else {
            spPatched = spPatch;
          }
          spOutEl.innerHTML = AdminDiff.renderDiffHtml(spOriginal, spPatched);
        } catch (diffErr) {
          spOutEl.innerHTML = '<p style="color:var(--danger);">❌ Diff error: ' + esc(diffErr.message) + '</p>';
        }
      }
    } catch (err) {
      alert("Admin action failed \u2014 check your connection.");
      console.error("Admin action error:", err);
    }
  }

  function renderAdminBugsList(reports) {
var wrap = document.getElementById("admin-bugs-list");
    if (!wrap) return;
    if (!reports || reports.length === 0) {
      wrap.innerHTML = '<div class="empty">No bug reports.</div>';
      return;
    }
    wrap.innerHTML = reports
      .map(
        (r) => `
        <div class="admin-report-row">
          <div class="admin-report-info">
            <strong>#${esc(r.id?.slice(-6))}</strong> ${esc(r.title)}
            <span class="admin-badge admin-type-${esc(r.reportType)}">${esc(human(r.reportType))}</span>
            <span class="admin-badge admin-status-${esc(r.status || "open")}">${esc(r.status || "open")}</span>
          </div>
          <div class="admin-report-meta">
            <div>${esc(r.player?.username || "�")} � ${date(r.timestamp)}</div>
            <div class="bug-url">${esc(r.pageUrl || "")}</div>
            <div>${esc(r.description?.slice(0, 120))}${r.description?.length > 120 ? "�" : ""}</div>
          </div>
        </div>
      `,
      )
      .join("");
  }

  function renderAdminErrorsList(errors) {
var wrap = document.getElementById("admin-errors-list");
    if (!wrap) return;
    if (!errors || errors.length === 0) {
      wrap.innerHTML = '<div class="empty">No debug errors.</div>';
      return;
    }
    wrap.innerHTML = errors
      .map(
        (e) => `
        <div class="admin-error-row">
          <div class="admin-error-message">${esc(e.message || "Unknown error")}</div>
          <div class="admin-error-meta">
            <span>${esc(e.source || "client")}</span>
            <span>${esc(e.file || "")}:${esc(e.line || "")}</span>
            <span>${date(e.timestamp)}</span>
          </div>
        </div>
      `,
      )
      .join("");
  }

  function renderAdminQueryLog(records) {
var wrap = document.getElementById("admin-query-log-list");
    if (!wrap) return;
    if (!records || records.length === 0) {
      wrap.innerHTML = '<div class="empty">No query history.</div>';
      return;
    }
    wrap.innerHTML = records
      .map(
        (r) => `
        <div class="admin-query-row">
          <div class="admin-query-meta">
            <span>${esc(r.nationId || "�")}</span>
            <span>${date(r.timestamp)}</span>
          </div>
          <div class="admin-query-text">${esc(r.query || "").slice(0, 200)}</div>
        </div>
      `,
      )
      .join("");
  }

  function renderAdminModHistory(history) {
var wrap = document.getElementById("admin-mod-history");
    if (!wrap) return;
    if (!history || history.length === 0) {
      wrap.innerHTML = '<div class="empty">No moderation history.</div>';
      return;
    }
    wrap.innerHTML = history
      .map(
        (h) => `
        <div class="admin-mod-row">
          <div class="admin-mod-info">
            <strong>${esc(h.targetUsername || h.targetId)}</strong>
            <span class="admin-badge admin-mod-${esc(h.action)}">${esc(h.action)}</span>
          </div>
          <div class="admin-mod-meta">
            <div>${esc(h.reason || "�")}</div>
            <div>${esc(h.moderator || "�")} � ${date(h.timestamp)}</div>
          </div>
        </div>
      `,
      )
      .join("");
  }

  function renderGrantLog(entries) {
    var wrap = document.getElementById("admin-grant-log");
    if (!wrap) return;
    if (!entries || entries.length === 0) { wrap.innerHTML = '<div class="empty">No grant log entries.</div>'; return; }
    wrap.innerHTML = entries.slice(0, 100).map(function(e) {
      return '<div class="admin-mod-row"><div class="admin-mod-info"><strong>' + esc(e.targetName || e.targetId) +
        '</strong> received <strong>' + esc(String(e.amount)) + '</strong> ' + esc(e.grantType) +
        (e.itemKey ? ' (' + esc(e.itemKey) + ')' : '') +
        ' from ' + esc(e.adminName || e.adminId) + '</div>' +
        '<div class="admin-mod-meta"><div>' + esc(e.reason) + '</div><div>' + (e.timestamp ? new Date(e.timestamp).toLocaleString() : '') + '</div></div></div>';
    }).join('');
  }

  function renderMultiFlags(flags) {
    var wrap = document.getElementById("admin-multi-flags") || document.getElementById("admin-multi-flags-main");
    if (!wrap) return;
    if (!flags || flags.length === 0) { wrap.innerHTML = '<div class="empty">No multi-account flags.</div>'; return; }
    wrap.innerHTML = flags.map(function(f) {
      return '<div class="admin-mod-row"><div class="admin-mod-info">' +
        '<strong>' + esc(f.accountIds?.join(', ') || '—') + '</strong>' +
        '<span class="admin-badge">IP: ' + esc(f.ipHash?.slice(0, 12)) + '…</span></div>' +
        '<div class="admin-mod-meta"><div>Detected: ' + (f.detectedAt ? new Date(f.detectedAt).toLocaleString() : '—') + '</div>' +
        '<button class="admin-btn" data-action="adminDismissFlag" data-payload=\'{"id":"' + esc(f.id) + '"}\'>Dismiss</button></div></div>';
    }).join('');
  }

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
      fortune: true,
      population: true,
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
      var canvasEl = document.getElementById("game-map");
      if (currentTab === "map" && canvasEl && !mapToggleType) {
        // Plain map view: the canvas map owns the panel.
        canvasEl.style.display = "";
        if (panel.firstElementChild !== canvasEl || panel.children.length > 1) {
          panel.innerHTML = "";
          panel.appendChild(canvasEl);
        }
      } else if (currentTab === "map" && canvasEl && mapToggleType) {
        // Nation/alliance profile toggled from the map: show profile content,
        // keep the canvas in the DOM but hidden so it can be restored.
        canvasEl.style.display = "none";
        panel.innerHTML = "";
        panel.appendChild(canvasEl);
        panel.insertAdjacentHTML("beforeend", getHtml());
      } else {
        panel.innerHTML = getHtml();
      }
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
    filterHelp();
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

  /* --------------------------------------------------------------------
     USER BAR � population, currency, account (wired to server state)
     ------------------------------------------------------------------- */

  // ── Top bar constants ──
  var UB_CURRENCY_DEF = {
    epoch:    { name: 'Epoch'     },
    imperium: { name: 'Imperium'  },
    accord:   { name: 'Accord'    },
    tally:    { name: 'Tally'     },
    aegis:    { name: 'Aegis'     },
    demesne:  { name: 'Demesne'   },
  };
  var UB_FOOD_TYPES  = ['burger','cake','cookie','donut','hotdog','pizza','ramen','salad','steak','sushi','taco'];
  var UB_WATER_TYPES = ['beer','coffee','energy-drink','juice','liquor','milk','milkshake','smoothie','soda','water','wine'];
  var UB_KEY_COLORS  = { 'key-1':'BRONZE', 'key-2':'GREY', 'key-3':'SILVER', 'key-4':'GOLD', 'key-5':'GOLD' };
  var _ubInited = false;

  function updateUserBar() {
    var n = state.nation;
    var p = state.player;

    // ── Init once: dropdown toggle handlers ──────────────────────────────
    if (!_ubInited) {
      _ubInited = true;
      document.addEventListener('click', function(e) {
        if (!e.target.closest('.ub-slot--toggle')) {
          document.querySelectorAll('.ub-dropdown.open').forEach(function(d) {
            d.classList.remove('open');
            var s = d.closest('.ub-slot--toggle');
            if (s) s.classList.remove('open');
          });
        }
      });
      ['ub-currency','ub-food','ub-water','ub-keys','ub-chests'].forEach(function(slotId) {
        var slot = document.getElementById(slotId);
        if (!slot) return;
        var drop = slot.querySelector('.ub-dropdown');
        if (!drop) return;
        slot.addEventListener('click', function(e) {
          e.stopPropagation();
          var isOpen = drop.classList.contains('open');
          document.querySelectorAll('.ub-dropdown.open').forEach(function(d) {
            d.classList.remove('open');
            var s = d.closest('.ub-slot--toggle');
            if (s) s.classList.remove('open');
          });
          if (!isOpen) {
            drop.classList.add('open');
            slot.classList.add('open');
          }
        });
      });
    }

    var factionHex = catalog?.colors?.[n.factionKey]?.hex || '';

    // ── Slot 1: Nation flag + name ────────────────────────────────────────
    var flagCanvas = document.getElementById('ub-flag');
    if (flagCanvas) {
      var ctx = flagCanvas.getContext('2d');
      if (n.flag && window.FlagDisplay) {
        if (!flagCanvas._fd) {
          flagCanvas._fd = new FlagDisplay(null, { width: 24, height: 16, canvas: flagCanvas });
        }
        flagCanvas._fd.updateFlag(n.flag);
      } else {
        ctx.clearRect(0, 0, 24, 16);
        ctx.fillStyle = factionHex || '#1e293b';
        ctx.fillRect(0, 0, 24, 16);
      }
    }
    var nationNameEl = document.getElementById('ub-nation-name');
    if (nationNameEl) nationNameEl.innerHTML = renderEliteName(n.name || '', state.nation.id, state.nations);

    // ── Slot 2: Ruler name (faction color) + XP bar ──────────────────────
    var rulerNameEl = document.getElementById('ub-ruler-name');
    if (rulerNameEl) {
      rulerNameEl.innerHTML = renderEliteName(n.leader || '', state.nation.id, state.nations);
      rulerNameEl.style.color = factionHex;
    }
    var xpFill = document.getElementById('ub-xp-fill');
    if (xpFill) {
      var xpPct = p.experienceToNext > 0
        ? Math.min(100, Math.max(0, (p.experience / p.experienceToNext) * 100))
        : 0;
      xpFill.style.width      = xpPct + '%';
      xpFill.style.background = factionHex || 'var(--gold)';
    }

    // ── Slot 3: Population ───────────────────────────────────────────────
    var popEl = document.getElementById('ub-pop-val');
    if (popEl) popEl.textContent = compact(n.population);

    // ── Slot 4: Currency type rate (colored by movement from base 100) ───
    var currencyKey = n.currency || 'epoch';
    var rates       = state.worldBank?.currencyRates || {};
    var nationRate  = rates[currencyKey] ?? 100;
    var currIcon    = document.getElementById('ub-currency-icon');
    var currVal     = document.getElementById('ub-currency-val');
    if (currIcon) {
      currIcon.src = Assets.icon('Currency', currencyKey) || '';
      currIcon.alt = (UB_CURRENCY_DEF[currencyKey] || {}).name || currencyKey;
    }
    if (currVal) {
      currVal.textContent = nationRate;
      currVal.className   = 'ub-val ' + (nationRate > 100 ? 'ub-val--above' : nationRate < 100 ? 'ub-val--below' : 'ub-val--base');
    }
    var currDrop = document.getElementById('ub-currency-drop');
    if (currDrop) {
      var currRows = '<div class="ub-drop-header">Currency Rates</div>';
      ['epoch','imperium','accord','tally','aegis','demesne'].forEach(function(k) {
        var r    = rates[k] ?? 100;
        var cls  = r > 100 ? 'ub-val--above' : r < 100 ? 'ub-val--below' : 'ub-val--base';
        var best = k === currencyKey ? ' ub-drow--best' : '';
        var star = k === currencyKey ? ' \u2605' : '';
        currRows += '<div class="ub-drow' + best + '">'
          + '<img src="' + esc(Assets.icon('Currency', k) || '') + '" alt="' + esc(k) + '">'
          + '<span class="ub-drow-label">' + esc(((UB_CURRENCY_DEF[k] || {}).name || k) + star) + '</span>'
          + '<span class="ub-drow-val ' + cls + '">' + r + '</span>'
          + '</div>';
      });
      currDrop.innerHTML = currRows;
    }

    // ── Slot 5: Total money ──────────────────────────────────────────────
    var moneyIcon = document.getElementById('ub-money-icon');
    var moneyVal  = document.getElementById('ub-money-val');
    if (moneyIcon) {
      moneyIcon.src = Assets.icon('Currency', currencyKey) || '';
      moneyIcon.alt = (UB_CURRENCY_DEF[currencyKey] || {}).name || currencyKey;
    }
    if (moneyVal) moneyVal.textContent = compact(n.money ?? 0);

    // ── Slot 6: Food (most-held type drives icon) ────────────────────────
    var foodCounts  = n.resources?.foodTypes || {};
    var totalFood   = n.resources?.food ?? 0;
    var bestFoodKey = UB_FOOD_TYPES.reduce(function(best, k) {
      return (foodCounts[k] || 0) > (foodCounts[best] || 0) ? k : best;
    }, (n.customImages && n.customImages.nationalFood && n.customImages.nationalFood.type) || 'pizza');
    var foodIcon = document.getElementById('ub-food-icon');
    var foodVal  = document.getElementById('ub-food-val');
    if (foodIcon) { foodIcon.src = Assets.icon('Food', bestFoodKey) || ''; foodIcon.alt = bestFoodKey; }
    if (foodVal)  foodVal.textContent = compact(totalFood);
    var foodDrop = document.getElementById('ub-food-drop');
    if (foodDrop) {
      var foodRows = '<div class="ub-drop-header">Food Inventory</div>';
      UB_FOOD_TYPES.forEach(function(k) {
        var cnt  = foodCounts[k] || 0;
        var best = (k === bestFoodKey && cnt > 0) ? ' ub-drow--best' : '';
        var dim  = cnt === 0 ? ' ub-val--dim' : '';
        foodRows += '<div class="ub-drow' + best + '">'
          + '<img src="' + esc(Assets.icon('Food', k) || '') + '" alt="' + esc(k) + '">'
          + '<span class="ub-drow-label">' + esc(human(k)) + (best ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      foodDrop.innerHTML = foodRows;
    }

    // ── Slot 7: Water (most-held type drives icon) ───────────────────────
    var waterCounts  = n.resources?.waterTypes || {};
    var totalWater   = n.resources?.water ?? 0;
    var bestWaterKey = UB_WATER_TYPES.reduce(function(best, k) {
      return (waterCounts[k] || 0) > (waterCounts[best] || 0) ? k : best;
    }, (n.customImages && n.customImages.nationalWater && n.customImages.nationalWater.type) || 'water');
    var waterIcon = document.getElementById('ub-water-icon');
    var waterVal  = document.getElementById('ub-water-val');
    if (waterIcon) { waterIcon.src = Assets.icon('Water', bestWaterKey) || ''; waterIcon.alt = bestWaterKey; }
    if (waterVal)  waterVal.textContent = compact(totalWater);
    var waterDrop = document.getElementById('ub-water-drop');
    if (waterDrop) {
      var waterRows = '<div class="ub-drop-header">Water Inventory</div>';
      UB_WATER_TYPES.forEach(function(k) {
        var cnt  = waterCounts[k] || 0;
        var best = (k === bestWaterKey && cnt > 0) ? ' ub-drow--best' : '';
        var dim  = cnt === 0 ? ' ub-val--dim' : '';
        waterRows += '<div class="ub-drow' + best + '">'
          + '<img src="' + esc(Assets.icon('Water', k) || '') + '" alt="' + esc(k) + '">'
          + '<span class="ub-drow-label">' + esc(human(k)) + (best ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      waterDrop.innerHTML = waterRows;
    }

    // ── Slot 8: Keys (most-held drives animated slot icon) ───────────────
    var keyData      = n.equipment && n.equipment.keys ? n.equipment.keys : {};
    var totalKeys    = Object.values(keyData).reduce(function(a,b){return a+b;},0);
    var bestGameKey  = ['key1','key2','key3','key4','key5'].reduce(function(best, k) {
      return (keyData[k] || 0) > (keyData[best] || 0) ? k : best;
    }, 'key1');
    var bestAssetId  = bestGameKey.replace('key', 'key-');
    var bestKeyColor = UB_KEY_COLORS[bestAssetId] || 'GOLD';
    var keySlotImg   = document.getElementById('ub-key-icon');
    if (keySlotImg) {
      keySlotImg.dataset.keyId    = bestAssetId;
      keySlotImg.dataset.keyColor = bestKeyColor;
      keySlotImg.dataset.keyIndex = '0';
      var kf0 = Assets.keys(bestAssetId, bestKeyColor);
      if (kf0) keySlotImg.src = kf0;
    }
    var keysVal = document.getElementById('ub-keys-val');
    if (keysVal) keysVal.textContent = compact(totalKeys);

    var KEY_DEFS = [
      { gameKey: 'key1', assetId: 'key-1', color: 'BRONZE', name: 'Frontier Key'  },
      { gameKey: 'key2', assetId: 'key-2', color: 'GREY',   name: 'Kingdom Key'   },
      { gameKey: 'key3', assetId: 'key-3', color: 'SILVER', name: 'Empire Key'    },
      { gameKey: 'key4', assetId: 'key-4', color: 'GOLD',   name: 'Sovereign Key' },
      { gameKey: 'key5', assetId: 'key-5', color: 'GOLD',   name: 'Skeleton Key'  },
    ];
    var keysDrop = document.getElementById('ub-keys-drop');
    if (keysDrop) {
      var keyRows = '<div class="ub-drop-header">Key Inventory</div>';
      KEY_DEFS.forEach(function(kd) {
        var cnt    = keyData[kd.gameKey] || 0;
        var isBest = kd.gameKey === bestGameKey && cnt > 0;
        var frame0 = Assets.keys(kd.assetId, kd.color) || '';
        var dim    = cnt === 0 ? ' ub-val--dim' : '';
        keyRows += '<div class="ub-drow' + (isBest ? ' ub-drow--best' : '') + '">'
          + '<img class="ub-drow-key key-anim" src="' + esc(frame0) + '" alt="' + esc(kd.name) + '"'
          + ' data-key-id="' + esc(kd.assetId) + '" data-key-color="' + esc(kd.color) + '" data-key-index="0">'
          + '<span class="ub-drow-label">' + esc(kd.name) + (isBest ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      keysDrop.innerHTML = keyRows;
    }

    // ── Slot 9: Chests (most-held drives icon) ────────────────────────────
    var chestData   = n.equipment && n.equipment.chests ? n.equipment.chests : {};
    var totalChests = Object.values(chestData).reduce(function(a,b){return a+b;},0);
    var CHEST_DEFS  = [
      { key: 'chest1', name: 'Frontier Cache'    },
      { key: 'chest2', name: 'Kingdom Vault'      },
      { key: 'chest3', name: 'Empire Chest'       },
      { key: 'chest4', name: 'Sovereign Treasury' },
    ];
    var bestChestKey = CHEST_DEFS.map(function(c){return c.key;}).reduce(function(best,k){
      return (chestData[k] || 0) > (chestData[best] || 0) ? k : best;
    }, 'chest1');
    var chestSlotImg = document.getElementById('ub-chest-icon');
    if (chestSlotImg) {
      chestSlotImg.src = 'assets/images/Equipment/' + bestChestKey + '.png';
      chestSlotImg.alt = bestChestKey;
    }
    var chestsVal = document.getElementById('ub-chests-val');
    if (chestsVal) chestsVal.textContent = compact(totalChests);
    var chestsDrop = document.getElementById('ub-chests-drop');
    if (chestsDrop) {
      var chestRows = '<div class="ub-drop-header">Chest Inventory</div>';
      CHEST_DEFS.forEach(function(cd) {
        var cnt    = chestData[cd.key] || 0;
        var isBest = cd.key === bestChestKey && cnt > 0;
        var dim    = cnt === 0 ? ' ub-val--dim' : '';
        chestRows += '<div class="ub-drow' + (isBest ? ' ub-drow--best' : '') + '">'
          + '<img src="assets/images/Equipment/' + esc(cd.key) + '.png" alt="' + esc(cd.name) + '">'
          + '<span class="ub-drow-label">' + esc(cd.name) + (isBest ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      chestsDrop.innerHTML = chestRows;
    }

    // ── Faction-color left border on active tab ──────────────────────────
    var fHexTab = catalog?.colors?.[n.factionKey]?.hex || '';
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
      btn.style.borderLeftColor = btn.classList.contains('active') && fHexTab ? fHexTab : '';
    });

    // ── Admin tab visibility ─────────────────────────────────────────────
    var isAdminMod = (n?.adminLevel >= 1 && n?.adminLevel <= 4)
                  || n?.isAdmin === true || n?.role === 'admin' || n?.role === 'moderator'
                  || p?.isAdmin === true || p?.role === 'admin' || p?.role === 'moderator';
    var adminBtn = document.querySelector('.tab-btn[data-tab="admin"]');
    if (adminBtn) adminBtn.style.display = isAdminMod ? 'flex' : 'none';
  }
  /* ------------------------------------------------------------------------------------------
     TAB DRAG & DROP REORDERING
     ------------------------------------------------------------------------------------------ */

  /**
   * Apply saved tab order from preferences to the DOM.
   * Reorders .tab-btn elements inside #bottom-tabs to match preferences.tabOrder.
   * Tabs not in the saved order (e.g. newly added) go to the end.
   */
  function applyTabOrder() {
var order = preferences.tabOrder;
    if (!order || !Array.isArray(order)) return;
    // Migration: insert ruler first if absent; drop legacy user
    var rulerInOrder = order.indexOf('ruler');
    if (rulerInOrder === -1) {
      order = ['ruler'].concat(order.filter(function(k) { return k !== 'user'; }));
      preferences.tabOrder = order;
      try { localStorage.setItem('dominion-ui', JSON.stringify(preferences)); } catch(_) {}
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
    preferences.tabOrder = order;
    try {
      localStorage.setItem("dominion-ui", JSON.stringify(preferences));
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
      btn.classList.toggle("active", t === currentTab);
      btn.setAttribute("aria-current", t === currentTab ? "true" : "false");
    });
  }

  function switchTab(tabKey) {
    if (!state) return;
var panel = document.getElementById(`panel-${tabKey}`);
var currentPanel = document.getElementById(`panel-${currentTab}`);
    if (panel) panel.classList.remove("hidden");
    if (panel) panel.classList.add("active");
    if (currentPanel) currentPanel.classList.remove("active");
    if (currentPanel) currentPanel.classList.add("hidden");
    currentTab = tabKey;
    window.currentTab = tabKey; // Keep window.currentTab in sync for map system
    syncRightSidebar();
    updateUserBar();
    render(false);
var btn = document.querySelector(`.tab-btn[data-tab="${tabKey}"]`);
    btn?.focus({ preventScroll: true });
    document.getElementById("workspace")?.focus({ preventScroll: true });
  }

  function activePanel() {
    return document.getElementById(`panel-${currentTab}`);
  }

  /* --------------------------------------------------------------------
     WARS PAGE � placeholder (built next, one tab at a time)
     ------------------------------------------------------------------- */

  function warsPage() {
var n = state.nation;
var activeWars = (state.wars || []).filter((w) => w.status !== "ended");
var allies = activeWars.filter((w) => {
var rels = n.relationships || {};
var participants = w.participants || [w.attacker, w.defender];
      return participants.some(
        (pid) =>
          pid !== n.id &&
          (rels[pid] === "friend" || rels[pid] === "bestFriend"),
      );
    });
var opposition = activeWars.filter((w) => {
var rels = n.relationships || {};
var participants = w.participants || [w.attacker, w.defender];
      return participants.some(
        (pid) =>
          pid !== n.id &&
          (rels[pid] === "foe" || rels[pid] === "nemesis"),
      );
    });
var nonTies = activeWars.filter(
      (w) => !allies.includes(w) && !opposition.includes(w),
    );
var section = (title, rows) => `<section class="card section"><h3>${title}</h3>${rows.length ? rows.map(w => `<article class="section"><div class="row spread"><h4>${esc(nationName(w.attacker))} vs ${esc(nationName(w.defender))}</h4>${badge(w.status)}</div><p>${esc(w.reason)}</p><p>Round ${w.round} � ${w.status === "ended" ? "Result: " + esc(nationName(w.result)) : `<span data-deadline="${w.endsAt}"></span>`}</p></article>`).join("") : '<p class="muted">No wars in this category.</p>'}</section>`;
    return `${heading("Active Wars", "All wars in the living world, grouped by your relationships.", "Global conflict")}${section("Allies", allies)}${section("Opposition", opposition)}${section("Non-Ties", nonTies)}`;
  }

  /* --------------------------------------------------------------------
  /* -----------------------------------------------------------------------------------
     USER PAGE
     ---------------------------------------------------------------------------------- */

  function renderGoals(period, xpSys) {
    if (!xpSys) return '<p class="muted">XP system not available.</p>';
var goals = xpSys.getGoals(period) || [];
var player = _global.Player;
var playerLevel = player ? player.level : 1;

    if (goals.length === 0) return '<p class="muted">No goals available.</p>';

    return goals.map(goal => {
var pct = xpSys.getGoalProgress(goal) * 100;
var locked = goal.levelRequirement > playerLevel;
var completed = goal.completed;
      return `
        <div class="goal-card ${locked ? "locked" : ""} ${completed ? "completed" : ""}">
          <div class="goal-header">
            <span class="goal-title">${esc(goal.title)}</span>
            <span class="goal-xp">+${number(goal.xpReward)} XP</span>
          </div>
          <p class="goal-desc">${esc(goal.description)}</p>
          <div class="goal-progress">
            <div class="goal-progress-bar" style="width: ${pct}%"></div>
          </div>
          <span class="goal-count">${goal.current} / ${goal.target}</span>
          ${locked ? `<span class="goal-lock">Requires Level ${goal.levelRequirement}</span>` : ""}
          ${completed ? `<span class="goal-done">Completed</span>` : ""}
        </div>
      `;
    }).join("");
  }

  /* -----------------------------------------------------------------------------------
     WORLD BANK PAGE
     ------------------------------------------------------------------- */

function updateTitle() {
  var tabName = tabs.find(([k]) => k === currentTab)?.[2] || "Nation";
  var datePart = "";
    if (window.TimeSystem) {
  var t = window.TimeSystem.getTime();
  var monthName = window.TimeSystem.getMonthName(t.month);
    datePart = ` � ${monthName} ${t.day}, Year ${t.year}`;
  }
  document.title = `Sovereignty Epochs � ${tabName}${datePart}`;
}

function initSportsCyclingIcon() {
  var icons = ['basketball.png', 'hockey.png', 'soccer.png', 'football.png'];
  var idx = 0;
  var iconSpan = document.getElementById('sports-cycling-icon');
  if (!iconSpan) return;
  var img = iconSpan.querySelector('img');
  if (!img) return;
  
  // Clear any existing interval
  if (window._sportsCyclingInterval) {
    clearInterval(window._sportsCyclingInterval);
  }
  
  window._sportsCyclingInterval = setInterval(function() {
    if (!img || !document.body.contains(img)) {
      if (window._sportsCyclingInterval) {
        clearInterval(window._sportsCyclingInterval);
        window._sportsCyclingInterval = null;
      }
      return;
    }
    idx = (idx + 1) % icons.length;
    img.style.opacity = '0';
    img.style.transition = 'opacity 0.3s ease';
    setTimeout(function() {
      if (img && document.body.contains(img)) {
        img.src = 'assets/images/Sports/' + icons[idx];
        img.style.opacity = '1';
      }
    }, 300);
  }, 4000);
}

function updateClock() {
    updateTitle();
    if (!state) return;
var remaining = Math.max(0, state.nextTurnAt - Date.now() - clockOffset),
      seconds = Math.floor(remaining / 1000);
var el = document.getElementById("next-turn");
    if (el)
      el.textContent = `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    for (const progress of document.querySelectorAll("progress[data-work]")) {
var elapsed = Math.max(
        0,
        Date.now() + clockOffset - Number(progress.dataset.updated),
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
          Date.now() + clockOffset - Number(progress.dataset.started),
        ),
      );
    updateDeadlineButtons();
    for (const e of document.querySelectorAll("[data-deadline]")) {
var left = Math.max(
        0,
        Number(e.dataset.deadline) - Date.now() - clockOffset,
      );
      e.textContent = `${Math.floor(left / 3600000)}h ${Math.floor(left / 60000) % 60}m remaining`;
    }
  }
  function cumulativeCostToLevel(level) {
var total = 0;
    for (let i = 0; i < level && i < SKILL_COST_TABLE.length; i++)
      total += SKILL_COST_TABLE[i];
    return total;
  }
  function boostAtLevel(def, level) {
var raw = level * def.perLevel;
    return def.unit === "%" ? `+${raw}%` : `+${raw}`;
  }
  function skillModalContent() {
var p = state.player;
var categories = {};
    for (const [key, def] of Object.entries(catalog.skills)) {
var cat = def.category || "combat";
      (categories[cat] ||= []).push([key, def]);
    }
var skillCards = Object.entries(categories)
      .map(
        ([cat, skills]) =>
          `<div class="skill-modal-group"><h3>${human(cat)} skills</h3>${skills
            .map(([key, def]) => {
var skill = p.skills[key];
var totalLevels = skill.level + skill.legendaryBonusPts;
var slots = Array.from(
                { length: def.maxLevels },
                (_, i) => {
var lvl = i + 1;
var filled = i < skill.level;
var legendary =
                    i >= skill.level && i < totalLevels;
var tooltip = `Level ${lvl} � ${cumulativeCostToLevel(
                    lvl,
                  )} SP total � Boost: ${boostAtLevel(def, lvl)}`;
                  return `<span class="skill-slot${
                    filled ? " filled" : ""
                  }${legendary ? " legendary" : ""}" title="${esc(
                    tooltip,
                  )}"></span>`;
                },
              ).join("");
var canUpgrade =
                state.skills[key].cost !== null &&
                p.unallocatedSkillPoints >= state.skills[key].cost;
var canLegendary = p.unallocatedLegendarySkillPoints > 0;
              return `<article class="card skill-modal-card"><div class="skill-modal-header"><span class="skill-icon-lg">${esc(
                def.icon || "",
              )}</span><div><h4>${esc(def.name)}</h4><small>${esc(
                def.description,
              )}</small></div><span class="skill-level-badge">Lv ${totalLevels}/${
                def.maxLevels
              }</span></div><div class="skill-slots-row">${slots}</div><div class="skill-modal-footer"><div class="skill-boost-line"><span>Current boost:</span><strong>${esc(
                state.skills[key].value,
              )}</strong>${
                skill.legendaryBonusPts
                  ? `<small class="legendary-pip">?${skill.legendaryBonusPts} legendary</small>`
                  : ""
              }</div><div class="row">${
                canUpgrade
                  ? button(
                      `Upgrade � ${state.skills[key].cost} SP`,
                      "skill",
                      { key },
                      true,
                      "primary",
                    )
                  : state.skills[key].cost !== null
                    ? `<button disabled title="Not enough skill points">Upgrade � ${state.skills[key].cost} SP</button>`
                    : `<span class="badge good">Max level</span>`
              }${
                canLegendary
                  ? button("Legendary +1", "legendarySkill", { key }, true, "")
                  : ""
              }</div></div></article>`;
            })
            .join("")}</div>`,
      )
      .join("");
    return `<form method="dialog" id="skill-modal-form"><div class="modal-eyebrow">Leader progression</div><h2 id="nation-dialog-title">Leader skills</h2><div class="modal-stats-row"><div class="modal-stat"><small>Skill points</small><strong>${number(
      p.unallocatedSkillPoints,
    )}</strong></div><div class="modal-stat"><small>Legendary points</small><strong>${number(
      p.unallocatedLegendarySkillPoints,
    )}</strong></div><div class="modal-stat"><small>Level</small><strong>${number(
      p.level,
    )}</strong></div><div class="modal-stat"><small>Legendary cycle</small><strong>${number(
      p.legendaryLevel,
    )}</strong></div></div><div class="modal-body">${skillCards}</div>${
      p.level === 100
        ? `<div class="modal-legendary-action">${button(
            "Go legendary � reset normal skills, gain permanent progression",
            "legendary",
            {},
            true,
            "danger",
          )}</div>`
        : ""
    }<div class="row dialog-actions"><button value="close" autofocus>Close</button></div></form>`;
  }
  function editNationModalContent() {
var n = state.nation;
var foodOptions = {
      pizza: 'Pizza',
      steak: 'Steak',
      cake: 'Cake',
      cookie: 'Cookie',
      burger: 'Burger',
      donut: 'Donut',
      hotdog: 'Hotdog',
      ramen: 'Ramen',
      salad: 'Salad',
      sushi: 'Sushi',
      taco: 'Taco',
    };
var waterOptions = {
      juice: 'Juices',
      milk: 'Milk',
      'energy-drink': 'Energy Drink',
      smoothie: 'Smoothie',
      beer: 'Beer',
      coffee: 'Coffee',
      liquor: 'Liquor',
      milkshake: 'Milkshake',
      soda: 'Soda',
      water: 'Water',
      wine: 'Wine',
    };
var govDefs = catalog.governments;
var relDefs = catalog.religions;
var govStatue = !!n.projects.governmentStatue;
var govMonument = !!n.wonders.governmentMonument;
var govLocked = govStatue && !govMonument;
var govCooldownLeft =
      govMonument && n.governmentChangedDay !== undefined && state.day - n.governmentChangedDay < 14
        ? 14 - (state.day - n.governmentChangedDay)
        : 0;
var govDisabled = govLocked || govCooldownLeft > 0;
var relStatue = !!n.projects.religiousStatue;
var relMonument = !!n.wonders.religiousMonument;
var relLocked = relStatue && !relMonument;
var relCooldownLeft =
      relMonument && n.religionChangedDay !== undefined && state.day - n.religionChangedDay < 14
        ? 14 - (state.day - n.religionChangedDay)
        : 0;
var relDisabled = relLocked || relCooldownLeft > 0;
var factionLastChanged = n.factionChangedDay;
var factionCooldownLeft =
      factionLastChanged !== undefined && state.day - factionLastChanged < 28
        ? 28 - (state.day - factionLastChanged)
        : 0;
var factionDisabled = factionCooldownLeft > 0;
    return `<form method="dialog" id="edit-nation-form"><div class="modal-eyebrow">National identity</div><h2 id="nation-dialog-title">Edit nation</h2><div class="modal-body"><div class="form-stack">${input("Capital city", "capital", n.capitalCity, "text", 'required maxlength="60"')}${input("National motto", "motto", n.motto, "text", 'maxlength="160"')}</div><div class="modal-section"><h3>Color faction</h3><div class="choice-image-sm">${icon("Colors", n.factionKey, "portrait-icon")}</div>${select("Faction color", "factionKey", catalog.colors, n.factionKey, factionDisabled)}${
      factionCooldownLeft > 0
        ? `<p class="locked">Cooldown active: ${factionCooldownLeft} turns until you can change faction again.</p>`
        : `<p class="help">You may change your color faction once every 28 game turns. This updates your icon, forum membership, and congress seat.</p>`
    }</div><div class="modal-section"><h3>Government</h3><div class="choice-image-sm">${icon("Government", n.government, "portrait-icon")}</div>${select("Government", "government", govDefs, n.government, govDisabled)}${
      govLocked
        ? `<p class="locked">Locked by Government Statue. Build the Government Monument wonder to unlock changes.</p>`
        : govCooldownLeft > 0
          ? `<p class="locked">Cooldown active: ${govCooldownLeft} turns until you can change again.</p>`
          : govMonument
            ? `<p class="help">Free to change. A 14-turn cooldown applies after each change.</p>`
            : `<p class="help">Free to change.</p>`
    }</div><div class="modal-section"><h3>Religion</h3><div class="choice-image-sm">${icon("Religion", n.religion, "portrait-icon")}</div>${select("Religion", "religion", relDefs, n.religion, relDisabled)}${
      relLocked
        ? `<p class="locked">Locked by Religion Statue. Build the Religious Monument wonder to unlock changes.</p>`
        : relCooldownLeft > 0
          ? `<p class="locked">Cooldown active: ${relCooldownLeft} turns until you can change again.</p>`
          : relMonument
            ? `<p class="help">Free to change. A 14-turn cooldown applies after each change.</p>`
            : `<p class="help">Free to change.</p>`
    }</div><div class="modal-section"><h3>National Food</h3><div class="choice-image-sm">${icon("Food", n.nationalFood)}</div>${select(
      "National Food",
      "nationalFood",
      foodOptions,
      n.nationalFood,
    )}<p class="help">Cosmetic only � shown on your nation profile. No gameplay effect.</p></div><div class="modal-section"><h3>National Water</h3><div class="choice-image-sm">${icon("Water", n.nationalWater)}</div>${select(
      "National Water",
      "nationalWater",
      waterOptions,
      n.nationalWater,
    )}<p class="help">Cosmetic only � shown on your nation profile. No gameplay effect.</p></div></div><div class="row dialog-actions"><button value="cancel">Cancel</button><button value="save" class="primary" data-save-edit-nation>Save changes</button></div></form>`;
  }
  function openModal(mode, situation) {
    modalMode = mode;
    modalSituation = situation || null;
    renderModal();
  }
  // Exposed globally for admin-init.js keyboard shortcut and bug icon button
  window.openBugReport = function() { openModal("bugReport"); };
  window.openSettings = function() { openModal("settings"); };
  window.openEliteMarket = function() {
    closeModal();
    marketSubTab = "cosmetics";
    switchTab("market");
  };
  function closeModal() {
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
    if (modalMode === "skills") {
      dialog.innerHTML = skillModalContent();
    } else if (modalMode === "playerSkill") {
      dialog.innerHTML = window.PlayerSkillModal
        ? window.PlayerSkillModal.render(state)
        : '<div class="empty">Modal loading.</div>';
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
    } else if (modalMode === "settings") {
      dialog.innerHTML = window.SettingsModal
        ? window.SettingsModal.render(state)
        : '<div class="empty">Settings loading.</div>';
      wireSettingsModal(dialog, state);
    } else if (modalMode === "fortune") {
      dialog.innerHTML = window.FortuneModals
        ? window.FortuneModals.renderModal(state, catalog, modalFortuneGame)
        : '<div class="empty">Fortune modal loading.</div>';
      wireFortuneModal(dialog, state);
    }
    if (!dialog.open) dialog.showModal();
    if (modalMode === "newsEditor") initNewsEditor();
  }
  /* -------------------------------------------------------------------------
     SETTINGS MODAL WIRING
     ------------------------------------------------------------------------- */
  function wireSettingsModal(dialog, state) {
var sm = window.SettingsModal;
    if (!sm) return;

    /* Close / discard */
var close = () => closeModal();
    dialog.querySelector("#settings-close")?.addEventListener("click", close, { once: true });
    dialog.querySelector("#settings-overlay")?.addEventListener("click", close, { once: true });
    dialog.querySelector("#settings-discard")?.addEventListener("click", close, { once: true });
    /* Restore the pre-preview theme unless the user kept changes.
       Wired once per dialog (this fn runs on every modal render;
       duplicate close listeners would consume the committed flag
       and then wrongly restore the old theme after Keep). */
    if (!dialog.dataset.themeRestoreWired) {
      dialog.dataset.themeRestoreWired = "1";
      dialog.addEventListener("close", () => {
        delete dialog.dataset.themeRestoreWired;
        if (sm.restoreThemePreview) sm.restoreThemePreview();
      }, { once: true });
    }

    /* Section tabs */
    dialog.querySelectorAll(".settings-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        dialog.querySelectorAll(".settings-tab").forEach(t => t.classList.remove("active"));
        dialog.querySelectorAll(".settings-tab-pane").forEach(p => p.classList.remove("active"));
        tab.classList.add("active");
var pane = dialog.getElementById("settings-pane-" + tab.dataset.section);
        if (pane) pane.classList.add("active");
      });
    });

    /* Theme radio — live-preview the pick (Elite themes preview only
       for eligible players; locked cards never reach this handler). */
    dialog.querySelectorAll('input[name="settings-theme"]').forEach(r => {
      r.addEventListener("change", () => {
        sm.pending.theme = r.value;
        if (sm.applyThemeLive) sm.applyThemeLive();
        dialog.querySelectorAll(".theme-option").forEach(el => {
          el.classList.toggle("selected", el.dataset.themeKey === r.value);
        });
      });
    });

    /* Locked Elite cards — upsell instead of selecting. */
    dialog.querySelectorAll(".theme-option.locked").forEach(el => {
      el.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (sm.showEliteUpsell) sm.showEliteUpsell(el.dataset.themeKey);
      });
    });

    /* Text size radio */
    dialog.querySelectorAll('input[name="settings-text-size"]').forEach(r => {
      r.addEventListener("change", () => { sm.pending.textSize = r.value; });
    });

    /* Name font */
var fontSel = dialog.getElementById("settings-name-font");
    if (fontSel) fontSel.addEventListener("change", () => { sm.pending.nameFont = fontSel.value; updateNamePreview(sm); });

    /* Name color swatches */
    dialog.querySelectorAll(".color-swatch").forEach(sw => {
      sw.addEventListener("click", () => {
var field = sw.dataset.field;
var color = sw.dataset.color;
        sm.pending[field] = color;
        dialog.querySelectorAll(`.color-swatch[data-field="${esc(field)}"]`).forEach(s => s.classList.remove("selected"));
        sw.classList.add("selected");
        updateNamePreview(sm);
      });
    });

    /* Music toggle + volume */
var musicEnabled = dialog.getElementById("settings-music-enabled");
var musicVol = dialog.getElementById("settings-music-volume");
var musicVolOut = dialog.getElementById("settings-music-volume-value");
    if (musicEnabled) musicEnabled.addEventListener("change", () => { sm.pending.musicEnabled = musicEnabled.checked; });
    if (musicVol) {
      musicVol.addEventListener("input", () => {
        sm.pending.musicVolume = Number(musicVol.value) / 100;
        if (musicVolOut) musicVolOut.textContent = Math.round(sm.pending.musicVolume * 100) + "%";
      });
    }

    /* Dice style toggle */
var diceDigits = dialog.getElementById("settings-dice-digits");
    if (diceDigits) diceDigits.addEventListener("change", () => { sm.pending.diceStyle = diceDigits.checked ? "digits" : "dots"; });

    /* Card set selector */
var cardSetSel = dialog.getElementById("settings-card-set");
    if (cardSetSel) cardSetSel.addEventListener("change", () => { sm.pending.cardSet = cardSetSel.value; });

    /* File upload readers */
var readFile = (input, setter) => {
var file = input.files && input.files[0];
      if (!file) return;
var reader = new FileReader();
      reader.onload = (e) => {
var dataUrl = e.target.result;
        setter(dataUrl, file);
        input.value = "";
      };
      reader.readAsDataURL(file);
    };

    dialog.querySelectorAll("input[type='file']").forEach(input => {
      input.addEventListener("change", () => {
var key = input.dataset.key;
var unit = input.dataset.unit;
var culture = input.dataset.culture;
        if (key) {
          readFile(input, (dataUrl, file) => {
            sm.pending.flagImage = dataUrl;
            sm.files.flagImage = file;
var prev = dialog.getElementById("settings-flag-preview");
            if (prev) prev.innerHTML = `<img src="${esc(dataUrl)}" alt="Flag">`;
          });
        } else if (unit) {
          readFile(input, (dataUrl, file) => {
            if (!sm.pending.militaryUnits) sm.pending.militaryUnits = {};
            sm.pending.militaryUnits[unit] = { image: dataUrl };
            sm.files["mu-" + unit] = file;
var prev = dialog.getElementById("settings-mu-preview-" + esc(unit));
            if (prev) prev.innerHTML = `<img src="${esc(dataUrl)}" alt="${unit} unit icon">`;
          });
        } else if (culture) {
          readFile(input, (dataUrl, file) => {
var cur = sm.pending[culture] || { type: "", text: "" };
            sm.pending[culture] = { ...cur, image: dataUrl };
            sm.files[culture + "-image"] = file;
          });
        }
      });
    });

    /* Culture text inputs */
    ["nationalFood", "nationalWater", "nationalPet"].forEach(k => {
var ti = dialog.getElementById("settings-" + k + "-text");
      if (ti) {
        ti.value = (sm.pending[k] && sm.pending[k].text) || "";
        ti.addEventListener("input", () => {
          if (!sm.pending[k]) sm.pending[k] = { type: "", text: "" };
          sm.pending[k].text = ti.value;
        });
      }
      /* Culture type radios */
      dialog.querySelectorAll(`input[name="settings-${k}-type"]`).forEach(r => {
        r.addEventListener("change", () => {
          if (!sm.pending[k]) sm.pending[k] = { type: "", text: "" };
          sm.pending[k].type = r.value;
        });
      });
    });

    /* Clear buttons */
    dialog.querySelectorAll('[data-action="clear-flag"]').forEach(b => b.addEventListener("click", () => {
      sm.pending.flagImage = null;
      delete sm.files.flagImage;
var prev = dialog.getElementById("settings-flag-preview");
      if (prev) prev.innerHTML = '<div class="settings-muted">No flag</div>';
    }));
    dialog.querySelectorAll('[data-action="clear-mu"]').forEach(b => b.addEventListener("click", () => {
var unit = b.dataset.unit;
      if (!sm.pending.militaryUnits) sm.pending.militaryUnits = {};
      sm.pending.militaryUnits[unit] = null;
      delete sm.files["mu-" + unit];
var prev = dialog.getElementById("settings-mu-preview-" + esc(unit));
      if (prev) prev.innerHTML = '<div class="settings-muted" style="font-size:0.62rem;">None</div>';
    }));
    dialog.querySelectorAll('[data-action="clear-culture"]').forEach(b => b.addEventListener("click", () => {
var key = b.dataset.key;
      if (!sm.pending[key]) sm.pending[key] = { type: "", text: "" };
      sm.pending[key].image = null;
      delete sm.files[key + "-image"];
    }));

    /* Keep Changes */
    dialog.getElementById("settings-keep")?.addEventListener("click", async () => {
      sm.applyLive();
var cmds = sm.changes();
      for (const c of cmds) {
        try { await command("settings", c); } catch (err) { /* server may not persist all keys; live apply already happened */ }
      }
      /* Push music to music.js live */
      if (window.EmpiresMusic && window.EmpiresMusic.Music && state) {
var ui = state.player.settings.ui || {};
        music.sync(state, { enabled: sm.pending.musicEnabled, volume: sm.pending.musicVolume });
      }
      notice("Settings kept.");
      closeModal();
    });
  }


var SETTINGS_NAME_FONTS = [
    { key: "system", css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
    { key: "serif", css: 'Georgia, "Times New Roman", Times, serif' },
    { key: "monospace", css: '"Courier New", Courier, monospace' },
    { key: "cursive", css: '"Comic Sans MS", "Chalkboard SE", cursive' },
    { key: "fantasy", css: 'Impact, Charcoal, sans-serif' },
    { key: "times", css: '"Times New Roman", Times, serif' },
    { key: "arial", css: 'Arial, Helvetica, sans-serif' },
    { key: "verdana", css: 'Verdana, Geneva, sans-serif' },
    { key: "trebuchet", css: '"Trebuchet MS", sans-serif' },
    { key: "gotham", css: '"Segoe UI", "Helvetica Neue", sans-serif' },
    { key: "palatino", css: 'Palatino, "Book Antiqua", serif' },
    { key: "garamond", css: 'Garamond, "Times New Roman", serif' },
  ];

  function updateNamePreview(sm) {
var dlg = document.getElementById("nation-dialog");
    if (!dlg) return;
var preview = dlg.querySelector("#settings-name-preview");
var root = document.documentElement;
var font = SETTINGS_NAME_FONTS.find(f => f.key === sm.pending.nameFont) || SETTINGS_NAME_FONTS[0];
    if (preview) {
      preview.style.fontFamily = font.css;
      preview.style.color = sm.pending.nameColor;
    }
    root.style.setProperty("--name-font", font.css);
    root.style.setProperty("--name-color", sm.pending.nameColor);
    root.style.setProperty("--name-color-accent", sm.pending.nameColorAccent);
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
  function buildPage() {
var definitions = catalog.buildings[category],
      quotes = state.buildings[category],
      first = Object.values(quotes)[0];
    return `${heading("Construction & development", "Choose your next investment. Requirements and availability update with your nation.", "Build your future")}${subnav("build", { improvements: "Improvements", projects: "Projects", wonders: "Wonders" }, category)}<section class="slots"><div><strong>${first.available}</strong><small>available slots</small></div><div><strong>${first.used} / ${first.capacity}</strong><small>slots occupied</small></div><div><strong>${first.cooldown}</strong><small>turns until next construction</small></div><small>${category === "improvements" ? "1 slot per land block." : category === "projects" ? "1 slot per 10 blocks. Broadcasting uses no slot. 14-turn cooldown." : "1 slot per 20 blocks. 28-turn cooldown."}</small></section><div class="grid">${Object.entries(
      definitions,
    )
      .map(([key, def]) => {
var q = quotes[key];
        return `<article class="card building-card" data-list-item data-status="${q.canBuild ? "available" : q.owned ? "owned" : "locked"}" data-owned="${q.owned}" data-money-cost="${q.cost.money || 0}" data-search="${esc(def.name + " " + def.description + " " + def.effect)}"><div class="card-title"><div><div class="eyebrow">${esc(def.category)}</div><h3>${esc(def.name)}</h3></div>${badge(`${q.owned} / ${def.maxCount} owned`, q.owned ? "good" : "")}</div><p class="description">${esc(def.description)}</p><div class="effect">${esc(def.effect)}</div><div><h4>Construction cost</h4><div style="margin-top:9px">${cost(q.cost)}</div></div><div class="requirements"><strong>Requirements:</strong> ${esc([def.techRequired ? `Technology ${def.techRequired}` : "", def.requires ? `Requires ${catalog.buildings.projects[def.requires]?.name || catalog.buildings.wonders[def.requires]?.name || human(def.requires)}` : "", def.bonusRequirement ? `${human(def.bonusRequirement)} bonus` : ""].filter(Boolean).join(" ? ") || "No technology or building prerequisites")}<br>${def.permanent ? "Permanent ? cannot be demolished." : "Can be demolished. Salvage Yard enables cost recovery."}${def.special ? `<br>${esc(def.special)}` : ""}</div><footer><div class="reasons">${esc(q.reasons.join(" ? ") || "Ready to build")}</div><div class="actions">${button("Build", "build", { category, key }, q.canBuild)}${button("Demolish", "demolish", { category, key }, q.canDestroy, "")}</div>${!q.canDestroy && q.owned ? `<div class="reasons">${esc(q.destroyReasons.join(" ? "))}</div>` : ""}</footer></article>`;
      })
      .join("")}</div>`;
  }
  function battleIcon(entry) {
    if (entry.type === "missiles" && !entry.damage) {
var colors = Object.keys(Assets.paths.Misses);
var index = Math.abs(Math.floor(entry.at)) % colors.length;
      return icon("Military", "blocked-bombs") + icon("Misses", colors[index]);
    }
    return entry.type === "nukes"
      ? icon("Military", "hit-nuke")
      : entry.type === "missiles"
        ? icon("Military", "missiles")
        : "";
  }
  function militaryPage() {
var n = state.nation;
var percent = (v) => number((v || 0) * 100) + "%";
var effects = list({
      "Soldier effectiveness from improvements": percent(
        n.improvementEffects.soldierEffectiveness,
      ),
      "Tank effectiveness from improvements": percent(
        n.improvementEffects.tankEffectiveness,
      ),
      "Aircraft effectiveness from improvements": percent(
        n.improvementEffects.aircraftEffectiveness,
      ),
      "Ship effectiveness from improvements": percent(
        n.improvementEffects.shipEffectiveness,
      ),
      "National attack multiplier (government, policy, Arms Pile & research)":
        number(n.combatMultiplier) + "?",
      "World attack multiplier": number(n.motionModifiers.military) + "?",
      "World defense multiplier": number(n.motionModifiers.defense) + "?",
      "World damage received multiplier":
        number(n.motionModifiers.damageTaken ?? 1) + "?",
      "Research defense bonus": number(n.researchModifiers.defense) + "%",
      "Research critical damage addition":
        number(n.researchModifiers.criticalDamage) + " damage",
      "Research casualty reduction": number(n.researchModifiers.recovery) + "%",
      "Research morale bonus": number(n.researchModifiers.morale) + "%",
      "Wonder soldier loss reduction": percent(
        n.wonderEffects.soldierLossReduction,
      ),
      "Vehicle resource salvage": percent(
        n.wonderEffects.enhancedSalvageRate ||
          n.projectEffects.militarySalvageRate,
      ),
      "Effective upkeep multiplier (world & research)":
        number(n.motionModifiers.upkeep) + "?",
      "Energy per operation": number(
        Math.ceil(10 * n.motionModifiers.energyCost),
      ),
      "Energy recovery multiplier": number(n.motionModifiers.energyRegen) + "?",
      "Unit money discount (skills & Arms Pile)": percent(
        1 - state.units.soldiers.moneyMultiplier,
      ),
      "World unit capacity multiplier":
        number(n.motionModifiers.militaryLimit ?? 1) + "?",
      "World nuclear ban": n.motionModifiers.nuclearBan ? "Active" : "Inactive",
      "World peace enforcement": n.motionModifiers.peace
        ? "Active"
        : "Inactive",
      "Offensive / defensive war capacity":
        number(2 + (n.projects.commandCenter || 0)) + " each",
      "Missile interception chance": percent(
        Math.min(0.45, (n.projects.ironCurtain || 0) * 0.15),
      ),
    });
    return `${heading("Armed forces", "Recruit, maintain, and command your military. All costs and capacity limits are enforced at purchase.", "National defense")}<div class="metrics">${[
      ["Strength", number(n.militaryStrength)],
      ["Conventional attack", number(n.conventionalAttack)],
      ["Morale", number(n.nationStats.militaryMorale) + "?"],
      ["Energy", number(state.player.currentEnergy)],
      ["Upkeep / turn", money(state.upkeep.money)],
    ]
      .map(
        ([k, v]) =>
          `<div class="metric"><small>${k}</small><strong>${v}</strong></div>`,
      )
      .join(
        "",
      )}</div>${n.militaryMaintenanceDeficit ? '<div class="locked">Maintenance could not be paid last turn. Military strength is reduced by 50% until upkeep is paid on a later turn.</div>' : ""}<div class="two-column section"><section class="card"><h3>${icon("Military", window.EmpiresMusic.modeFor(state))}Upkeep & readiness</h3>${cost({ money: state.upkeep.money, ...state.upkeep.resources })}<p class="help">Conventional attack includes morale, buildings, research and national modifiers. Target defense, critical hits and relationship bonuses are resolved per attack. Upkeep is charged every game day (one real hour). Soldier upkeep rounds up per 100 units; tank upkeep rounds up per 10.</p>${list({ Intuition: number(state.player.currentIntuition), "Maintenance penalty": n.militaryMaintenanceDeficit ? "-50%" : "None", "Population efficiency": number(n.nationStats.populationEfficiency) + "?", "Temporary workforce reduction": number((n.temporaryEffects || []).filter((e) => e.type === "populationReduction").reduce((s, e) => s + e.amount, 0)) })}</section><section class="card"><h3>Active boosts & deductions</h3>${effects || '<p class="muted">No military building effects yet.</p>'}<details id="military-leader-skills" class="section"><summary>Leader combat skills</summary>${list(Object.fromEntries(["attack", "defense", "aim", "luck", "criticalChance", "criticalDamage", "block", "evade", "energy", "intuition", "taxation", "intelligence", "diplomacy", "production", "stewardship", "discipline"].map((key) => [human(key), state.skills[key].value])))}</details></section></div><div class="grid section">${Object.entries(
      state.units,
    )
      .map(
        ([type, q]) =>
          `<article class="card building-card"><div class="card-title"><h3>${icon("Military", type)}${human(type)}</h3>${badge(`${number(q.owned)} / ${number(q.capacity)}`)}</div><p class="muted">${esc(q.description)}</p><div><h4>Cost per unit</h4>${cost(q.cost)}</div><div><h4>Effective upkeep per ${catalog.unitUpkeep[type].group} / turn</h4>${cost(
            Object.fromEntries(
              Object.entries(catalog.unitUpkeep[type])
                .filter(([key]) => key !== "group")
                .map(([key, value]) => [key, value * n.motionModifiers.upkeep]),
            ),
          )}</div><div class="requirements">${q.techRequired ? `Technology ${q.techRequired}` : "No technology requirement"}${q.prerequisite ? ` ? Requires ${human(q.prerequisite)}` : ""}</div><footer><form class="unit-form" id="unit-${type}" data-command="buyUnit"><input type="hidden" name="type" value="${type}">${input("Quantity", "amount", 1, "number", 'min="1" max="1000000" step="1" required')}<button class="primary" data-buy-unit="${type}">Buy</button><button type="button" data-sell-unit="${type}">Sell</button></form><div id="unit-total-${type}" class="transaction-quote"></div><p class="reasons" id="unit-reason-${type}">${esc(q.reasons.join(" ? ") || "Ready to recruit")}</p><small>Sell for 50% of paid money. No resource refund. Automatic production has no sale value.</small></footer></article>`,
      )
      .join(
        "",
      )}</div><section class="card section"><h2>Intelligence reports</h2>${
      Object.entries(n.intelligence || {})
        .map(
          ([id, report]) =>
            `<article class="section"><h3>${esc(nationName(id))}</h3><small>Observed ${date(report.at)}${report.sharedBy ? ` ? Shared by ${esc(nationName(report.sharedBy))}` : ""} ? Information reflects the time of the mission.</small>${list({ Treasury: money(report.money), ...Object.fromEntries(Object.entries(report.units).map(([key, value]) => [human(key), number(value)])) })}</article>`,
        )
        .join("") ||
      '<p class="muted">Successful spy missions reveal military inventories and treasury balances here.</p>'
    }</section>${treatyCalls()}<section class="section"><div class="section-title"><h2>Active wars</h2><small>15-minute preparation ? 4-hour rounds ? best of 3</small></div>${
      state.wars.length
        ? state.wars
            .map(
              (w) =>
                `<article class="card section"><div class="row spread"><h3>${esc(nationName(w.attacker))} vs ${esc(nationName(w.defender))}</h3>${badge(w.status)}</div><p>${esc(w.reason)}</p><p>Round ${w.round} ? ${w.status === "ended" ? `Result: ${esc(nationName(w.result) === "Unknown nation" ? w.result : nationName(w.result))}` : `<span data-deadline="${w.endsAt}"></span>`}</p><div class="row section">${warControls(w)}</div><details id="war-${w.id}" class="section"><summary>Battle reports</summary>${w.log.map((e) => `<p>${battleIcon(e)}${esc(nationName(e.actor))} ? ${human(e.type)} ? ${e.type === "spies" ? "Intelligence report obtained" : number(e.damage) + (e.type === "conventional" ? " combat" : " infrastructure") + " damage"}${e.units ? ` ? ${Object.entries(e.units).filter(([,v])=>v>0).map(([k,v])=>`${number(v)} ${esc(k)}`).join(", ")}` : ""}${e.infraDamage > 0 ? ` ? ${number(Math.floor(e.infraDamage))} infra` : ""} ? Target: ${esc(nationName(e.target))} ? ${date(e.at)}</p>`).join("") || "No engagements yet."}${
                  w.casualties
                    ? `<h4 class="section">${icon("Military", "casualties")}Units lost</h4>${Object.entries(
                        w.casualties,
                      )
                        .map(
                          ([id, units]) =>
                            `<p>${esc(nationName(id))}: ${
                              Object.entries(units)
                                .map(
                                  ([key, value]) =>
                                    number(value) + " " + human(key),
                                )
                                .join(", ") || "None"
                            }</p>`,
                        )
                        .join("")}`
                    : ""
                }</details></article>`,
            )
            .join("")
        : empty(
            "No current wars. Use Diplomacy to view other nations and declare a war.",
          )
    }</section>`;
  }
  function updateUnitButtons() {
    if (!state) return;
    for (const [type, q] of Object.entries(state.units)) {
      // --- Legacy military page (form#unit-${type}) ---
var f = document.getElementById(`unit-${type}`);
      if (f) {
var amount = Number(f.elements.amount.value);
var quote = UI.unitTotals(state.nation, q, amount);
        var buyBtnLeg  = f.querySelector("[data-buy-unit]");
        var sellBtnLeg = f.querySelector("[data-sell-unit]");
        if (buyBtnLeg)  buyBtnLeg.disabled  = pending || !online || !quote.canBuy;
        if (sellBtnLeg) sellBtnLeg.disabled = pending || !online || !quote.canSell;
        var reasonEl = document.getElementById(`unit-reason-${type}`);
        if (reasonEl) reasonEl.textContent = quote.reasons.join(" · ") || "Ready to recruit";
      }
      // --- Units tab (panel-units) ---
var panel = document.getElementById("panel-units");
      if (panel) {
var qtyInput = panel.querySelector(`input[name="unitAmount-${type}"]`);
var amt = qtyInput ? Number(qtyInput.value || 1) : 1;
var uq = UI.unitTotals(state.nation, q, amt);
var buyBtn2  = panel.querySelector(`[data-action="buyUnit"][data-payload*="${type}"]`);
var sellBtn2 = panel.querySelector(`[data-action="sellUnit"][data-payload*="${type}"]`);
        if (buyBtn2)  buyBtn2.disabled  = pending || !online || !uq.canBuy;
        if (sellBtn2) sellBtn2.disabled = pending || !online || !uq.canSell;
      }
      // --- Shared total display ---
var totalEl = document.getElementById(`unit-total-${type}`);
      if (totalEl) {
var refPanel = document.getElementById("panel-units");
var refInput = refPanel ? refPanel.querySelector(`input[name="unitAmount-${type}"]`) : null;
var legacyForm = document.getElementById(`unit-${type}`);
var refAmt = legacyForm
          ? Number(legacyForm.elements.amount?.value || 1)
          : refInput ? Number(refInput.value || 1) : 1;
var tq = UI.unitTotals(state.nation, q, refAmt);
        totalEl.innerHTML =
          `<small>Purchase total</small>${cost({ money: tq.money, ...tq.resources })}<small>Happiness reduction: ${number(tq.happinessImpact)} (one turn)</small><small>Sale return: ${money(tq.refund)}${tq.canSell ? "" : " · Not enough units to sell"}</small>`;
      }
    }
  }
  function researchSummary() {
    return `<details class="card section" id="research-summary"><summary>Active research bonuses</summary><p>Advanced bonuses use diminishing returns. Further contributions still help, but each adds less as the bonus approaches its limit. Existing direct bonuses add separately. Research speed changes preserve completed work.</p>${list(
      Object.fromEntries(
        Object.entries(state.nation.researchModifiers || {})
          .filter(([, v]) => v)
          .map(([key, v]) => [
            catalog.researchStats[key][0],
            "+" + number(v) + catalog.researchStats[key][1],
          ]),
      ),
    )}</details>`;
  }
  function treatyCalls() {
var calls = state.diplomacy?.calls || [];
    return `<section class="card section"><h2>Treaty war calls</h2><p class="help">Respond during the 15-minute preparation window. Mandatory refusals apply the listed treaty penalty for 7 game days and agreed compensation; optional calls can be declined freely.</p>${calls.map((o) => `<article class="section"><h3>${esc(catalog.treatyTypes[o.type].name)} ? ${esc(nationName(o.beneficiary))}</h3><p>Requested from ${esc(nationName(o.nation))}${o.mandatory ? ` ? Refusal: -${Math.abs(catalog.treatyTypes[o.type].failurePenalty.happiness)} happiness${catalog.treatyTypes[o.type].failurePenalty.compensation ? ` and ${money(o.compensation)}` : ""}` : " ? No refusal penalty"}</p><p>${esc(human(o.side))} side ? ${o.mandatory ? "Mandatory" : "Optional"} ? ${esc(human(o.status))}${o.status === "pending" ? ` ? <span data-deadline="${o.endsAt}"></span>` : ""}</p>${o.nation === state.nation.id && o.status === "pending" ? `<div class="row">${button("Join war", "warRespond", { id: o.warId, obligation: o.id, accept: true }, o.canJoin)}${button("Decline call", "warRespond", { id: o.warId, obligation: o.id, accept: false }, true, "")}</div><p class="reasons">${esc(o.reasons.join(" ? "))}</p>` : ""}${o.debt || o.paid ? `<p>Compensation paid: ${money(o.paid || 0)} ? Outstanding: ${money(o.debt || 0)}</p>` : ""}</article>`).join("") || '<p class="muted">No treaty war calls.</p>'}${(state.nation.diplomaticPenalties || []).map((p) => `<p>-${number(p.happiness)} happiness ? <span data-deadline="${p.endsAt}"></span></p>`).join("")}</section>`;
  }
  function warCounterPanel(w, n) {
    const counterTypes = ['soldiers', 'tanks', 'aircraft', 'ships'];
    const pool = (w.counterUnits && w.counterUnits[n.id]) || {};
    const hasPool = counterTypes.some(t => (pool[t] || 0) > 0);
    const poolDisplay = hasPool
      ? `<p class="help">Current counter pool: ${counterTypes.filter(t => (pool[t] || 0) > 0).map(t => `${number(pool[t])} ${esc(t)}`).join(', ')}</p>`
      : `<p class="help muted">No units assigned to counter pool.</p>`;
    const counterRows = counterTypes.map(t => {
      const avail = n.militaryUnits?.[t] || 0;
      if (avail === 0) return '';
      return `<div class="unit-row"><label>${esc(t.charAt(0).toUpperCase() + t.slice(1))} (${number(avail)} available)<input id="counter-unit-${t}" type="number" min="0" max="${avail}" value="0"></label><div class="row"><button type="button" data-action="warCounterStep" data-payload='{"type":"${t}","delta":-10}'>-10</button><button type="button" data-action="warCounterStep" data-payload='{"type":"${t}","delta":-1}'>-1</button><button type="button" data-action="warCounterStep" data-payload='{"type":"${t}","delta":1}'>+1</button><button type="button" data-action="warCounterStep" data-payload='{"type":"${t}","delta":10}'>+10</button></div></div>`;
    }).join('');
    return `<div class="section"><h4>Counter Mode</h4><p class="help">Pre-assign units to auto-defend. Units in counter mode are deducted now and absorb incoming damage proportionally. All counter units are destroyed when the war ends.</p>${poolDisplay}${counterRows}<div class="row">${button("Assign to Counter Mode", "warSetCounter", { id: w.id }, w.status !== "ended")}${w.status === "preparing" ? button("Clear Counter Pool", "warClearCounter", { id: w.id }, true, "") : ""}</div></div>`;
  }
  function warControls(w) {
    const n = state.nation,
      side = (w.sides?.attacker || [w.attacker]).includes(n.id)
        ? "attacker"
        : "defender";
    const enemies = w.sides?.[
      side === "attacker" ? "defender" : "attacker"
    ] || [side === "attacker" ? w.defender : w.attacker];
    const unitTypes = ['soldiers', 'tanks', 'aircraft', 'ships', 'missiles', 'nukes'];
    const unitRows = unitTypes.map(t => {
      const avail = n.militaryUnits?.[t] || 0;
      if (avail === 0) return '';
      const label = t.charAt(0).toUpperCase() + t.slice(1);
      return `<div class="unit-row"><label>${esc(label)} (${number(avail)} available)<input id="war-unit-${t}" type="number" min="0" max="${avail}" value="0"></label><div class="row"><button type="button" data-action="warUnitStep" data-payload='{"type":"${t}","delta":-10}'>-10</button><button type="button" data-action="warUnitStep" data-payload='{"type":"${t}","delta":-1}'>-1</button><button type="button" data-action="warUnitStep" data-payload='{"type":"${t}","delta":1}'>+1</button><button type="button" data-action="warUnitStep" data-payload='{"type":"${t}","delta":10}'>+10</button></div></div>`;
    }).join('');
    const targetSelect = `<label>Target<select id="warAttackTarget">${enemies.map(id => `<option value="${esc(id)}">${esc(nationName(id))}</option>`).join('')}</select></label>`;
    return `<p>Attackers: ${esc((w.sides?.attacker || [w.attacker]).map(nationName).join(", "))}<br>Defenders: ${esc((w.sides?.defender || [w.defender]).map(nationName).join(", "))}<br>Your relationship combat bonus: +${number((state.diplomacy.combatBonuses[w.id] || 0) * 100)}%</p><div class="section">${targetSelect}${unitRows}${button("Launch attack", "warAttack", { id: w.id }, w.status === "active")}</div>${warCounterPanel(w, n)}${button("Offer white peace", "peace", { id: w.id }, w.status !== "ended" && !w.peace.includes(n.id) && [w.attacker, w.defender].includes(n.id), "")}`;
  }
  function researchPage() {
var n = state.nation;
    return `${heading("Research bureau", "Advance through the technology tree. Research continues while you are away.", "Knowledge is power")}${researchSummary()}<section class="card"><div class="row spread"><h2>Research queue</h2>${badge(`${n.activeResearch.length} / ${n.wonders.great_library ? 2 : 1} slots`)}</div>${n.activeResearch.length ? n.activeResearch.map((task) => `<div class="section"><div class="row spread"><strong>${esc(catalog.research[task.key].name)}</strong><span data-deadline="${task.endsAt}"></span>${button("Cancel ? 50% refund", "cancelResearch", { key: task.key }, true, "")}</div><progress data-work="${task.totalWork - task.remainingWork}" data-updated="${task.updatedAt}" data-rate="${task.rate}" value="${task.totalWork - task.remainingWork}" max="${task.totalWork}" aria-label="Research progress"></progress></div>`).join("") : '<p class="muted">Your researchers are ready for their next project.</p>'}</section><div class="section">${subnav("research", { economy: "Economy", healthcare: "Healthcare", production: "Production", war: "War" }, researchCategory)}</div><div class="grid">${Object.entries(
      catalog.research,
    )
      .filter(([, d]) => d.category === researchCategory)
      .map(([key, d]) => {
var q = state.research[key];
        return `<article class="card building-card" data-list-item data-status="${n.completedResearch.includes(key) ? "completed" : n.activeResearch.some((a) => a.key === key) ? "active" : q.canStart ? "available" : "locked"}" data-search="${esc(d.name + " " + d.description)}"><div class="row spread"><div class="eyebrow">Tier ${d.tier}</div>${badge(n.completedResearch.includes(key) ? "Completed" : `${number(q.duration / 3600000)} hours`, n.completedResearch.includes(key) ? "good" : "")}</div><h3>${esc(d.name)}</h3><p class="description">${esc(d.description)}</p>${cost({ money: d.cost })}<div class="requirements">Technology ${d.requirements.tech_level}${d.requirements.prerequisites?.length ? " ? " + esc(d.requirements.prerequisites.map((id) => catalog.research[id]?.name || id).join(", ")) : ""}</div><details id="research-effects-${key}"><summary>Research effects</summary>${(d.appliedEffects || []).map((e) => `<p><strong>${esc(human(e.key))}</strong>: +${number(e.contribution)} ${esc(e.label.toLowerCase())} ${esc(e.unit)}${e.bounded ? ` contribution (diminishing returns, approaches +${e.cap}${esc(e.unit)})` : ""}</p>`).join("")}</details><footer><p class="reasons">${esc(q.reasons.join(" ? ") || "Available to research")}</p>${button("Start research", "startResearch", { key }, q.canStart)}</footer></article>`;
      })
      .join("")}</div>`;
  }
  function teamPage() {
var n = state.nation,
      s = state.sports;
var teamName = (id) =>
      s.teams.find((t) => t.id === id)?.name || "Unknown team";
var sportCards = catalog.sports.types
      .filter((sport) => sport === teamSport)
      .map((sport) => {
var team = s.own[sport],
          unlocked = !!n.wonders[`${sport}Stadium`];
        if (!team)
          return `<section class="card"><h2>${icon("Sports", sport)}${human(sport)}</h2><p class="muted">Requires the ${human(sport)} Stadium wonder. Create a club with a starting roster, coach, and ${money(catalog.sports.creationCost)} club budget.</p>${form(`team-create-${sport}`, "teamCreate", `<input type="hidden" name="sport" value="${sport}">${input("Club name", "name", "", "text", 'required minlength="3" maxlength="60"')}`, `Create club ? ${money(catalog.sports.creationCost)}`, unlocked && n.money >= catalog.sports.creationCost)}</section>`;
        return `<section class="card section"><div class="row spread"><h2>${icon("Sports", sport)}${esc(team.name)}</h2>${badge(human(sport))}</div><div class="metrics section">${[
          ["Club budget", money(team.budget)],
          ["Revenue / turn", money(team.revenue)],
          ["Expenses / turn", money(team.expenses)],
          [
            "Record",
            `${team.stats.wins} W ? ${team.stats.losses} L ? ${team.stats.draws} D`,
          ],
        ]
          .map(
            ([k, v]) =>
              `<div class="metric"><small>${k}</small><strong>${v}</strong></div>`,
          )
          .join(
            "",
          )}</div><p>Coach: ${esc(team.coach.name)} ? Stadium capacity: ${number(team.stadium.capacity)} ? Championships: ${team.stats.championships}</p><details id="facilities-${sport}" class="section"><summary>Stadium facilities</summary><div class="grid section">${catalog.sports.upgrades.map((key) => `<article class="card"><h3>${esc(key)}</h3><p>Level ${team.stadium.upgrades[key]} / 10</p>${button("Upgrade ? " + money(team.upgradeCosts[key]), "teamUpgrade", { sport, upgradeType: key }, team.stadium.upgrades[key] < 10 && n.money >= team.upgradeCosts[key])}</article>`).join("")}</div></details><details id="lineup-${sport}" class="section"><summary>Starting lineup & roster</summary><div class="grid section">${catalog.sports.positions[sport].map((position, slot) => form(`starter-${sport}-${slot}`, "teamStarter", `<input type="hidden" name="sport" value="${sport}"><input type="number" name="slot" value="${slot}" hidden>${select(position, "playerId", Object.fromEntries(team.players.filter((p) => p.position === position && !p.isInjured && !p.isRetired).map((p) => [p.id, p.name + " ? " + number(p.rating)])), team.roster.find(([key]) => String(key) === String(slot))?.[1])}`, "Set starter")).join("")}</div><div class="table-wrap section"><table><thead><tr><th>Player</th><th>Position</th><th>Rating</th><th>Age</th><th>Salary / year</th><th>Status</th><th></th></tr></thead><tbody>${team.players.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.position)}</td><td>${number(p.rating)}</td><td>${p.age}</td><td>${money(p.salary)}</td><td>${p.isInjured ? icon("Sports", "injured") + p.injuryDaysLeft + " turns injured" : team.roster.some(([, key]) => key === p.id) ? "Starting" : "Bench"}</td><td>${button("Release", "teamRelease", { sport, playerId: p.id }, team.players.length > catalog.sports.positions[sport].length, "")}</td></tr>`).join("")}</tbody></table></div></details><details id="agents-${sport}" class="section"><summary>Free agents</summary>${
          s.freeAgents
            .filter((p) => p.sport === sport)
            .map(
              (p) =>
                `<div class="row spread section"><span>${esc(p.name)} ? ${esc(p.position)}</span>${button("Sign ? " + money(p.salary), "teamSign", { sport, playerId: p.id }, team.budget >= p.salary && team.players.length < 40)}</div>`,
            )
            .join("") ||
          '<p class="muted">Released players will appear here.</p>'
        }</details><details id="competition-create-${sport}" class="section"><summary>Organize a competition</summary><p class="help">Fund a $10M prize from your nation. Registration closes in 3 real days; play begins in 7. The prize returns if fewer than two teams register. Matches are scheduled one hour apart; knockout draws advance the stronger team.</p>${form(`tournament-create-${sport}`, "teamTournament", `<input type="hidden" name="sport" value="${sport}">${select("Format", "type", { league: "League (home and away)", cup: "Knockout cup", championship: "Championship" }, "league")}`, "Organize ? $10M", n.money >= catalog.sports.tournamentPrize && !s.tournaments.some((t) => t.sport === sport && ["registration", "active"].includes(t.status)))}</details></section>`;
      })
      .join("");
    return `${heading("National sports clubs", "Manage your squads, improve facilities, and compete with other nations.", "Team management")}${subnav("sport", Object.fromEntries(catalog.sports.types.map((key) => [key, human(key)])), teamSport)}${sportCards}<section class="section"><h2>Competitions</h2>${s.tournaments.map((t) => `<article class="card section"><div class="row spread"><h3>${icon("Sports", t.sport + "-trophy")}${esc(t.name)}</h3>${badge(t.status)}</div><p>${t.participants.length} teams ? Prize ${money(t.prize.money)}${t.winner ? " ? Winner: " + esc(teamName(t.winner)) : ""}</p>${t.status === "registration" ? `<p>Registration closes ${date(t.registrationDeadline)} ? Starts ${date(t.startDate)}</p>${button("Register team", "teamRegister", { sport: t.sport, tournamentId: t.id }, !!s.own[t.sport] && !t.participants.some((p) => p.nationId === n.id) && t.registrationDeadline > state.serverTime)}` : ""}<details id="standings-${t.id}" class="section"><summary>Standings</summary>${t.standings.map(([id, v]) => `<p>${esc(teamName(id))} ? ${v.points} points ? ${v.wins} W / ${v.draws} D / ${v.losses} L</p>`).join("")}</details></article>`).join("") || empty("No competitions yet. Club owners can organize one above.")}</section><section class="section"><h2>Fixtures & results</h2><div class="grid section">${
      s.matches
        .slice()
        .reverse()
        .map(
          (m) =>
            `<article class="card"><div class="row spread"><strong>${esc(teamName(m.team1))} vs ${esc(teamName(m.team2))}</strong>${badge(m.status)}</div><p>${date(m.date)} ? ${human(m.sport)}</p>${m.status === "completed" ? `<h3>${m.score1} ? ${m.score2}</h3><details id="match-events-${m.id}" class="section"><summary>Match report</summary>${m.events.map((e) => `<p>${e.minute}' ${esc(teamName(e.team))} ? ${esc(e.type)}</p>`).join("") || "No scoring events."}</details>` : form(`bet-${m.id}`, "teamBet", `<input type="hidden" name="matchId" value="${m.id}">${select("Predicted winner", "prediction", { [m.team1]: teamName(m.team1), [m.team2]: teamName(m.team2), draw: "Draw" }, m.team1)}${input("Stake ($)", "amount", 100, "number", 'min="1" max="1000000" required')}`, "Place bet", !!n.projects.sportsBetting && !s.bets.some((b) => b.matchId === m.id) && ![m.team1, m.team2].some((id) => s.teams.find((t) => t.id === id)?.nationId === n.id))}</article>`,
        )
        .join("") ||
      empty("Registered competitions schedule matches when play begins.")
    }</div><p class="help">Sports Betting unlocks one winner bet per fixture. Club owners cannot bet on their own fixtures. Stakes are deducted immediately and winning returns settle when the match completes.</p></section><section class="card section"><h3>Your bets</h3>${s.bets.map((b) => `<p>${money(b.amount)} at ${number(b.odds)}? ? ${esc(b.status)}${b.winnings ? " ? Return " + money(b.winnings) : ""}</p>`).join("") || '<p class="muted">No bets placed.</p>'}</section>`;
  }
  function tradePage() {
var n = state.nation,
      loans = state.loans || [],
      worldBank = state.worldBank || {},
      prices = worldBank.prices || {},
      inventory = worldBank.inventory || {};
    return `${heading("World Bank", "Borrow from the World Bank, buy and sell resources at dynamic prices.", "Commerce & production")}<div class="tabs">${subnav("tradeView", { worldBank: "World Bank" }, tradeView)}<div class="two-column">${tradeView === "worldBank" ? worldBankPanel(n, loans, worldBank, prices, inventory) : listedTradesPanel(n)}</div></div>`;
  }
  function worldBankPanel(n, loans, worldBank, prices, inventory) {
var activeLoans = loans.filter((l) => l.status === "active");
var totalOwed = loans.reduce((s, l) => s + l.owed, 0);
var activePrincipal = activeLoans.reduce((s, l) => s + l.principal, 0);
var limit = Math.floor((n.taxRevenue || 0) * 52);
var canBorrow = n.loans.filter((l) => l.status === "active").length < 3;
var stockRows = catalog.resources
      .map(
        (resource) => {
var price = prices[resource] !== undefined ? prices[resource] : 100;
var stock = inventory[resource] || 0;
          return `<tr><td>${human(resource)}</td><td>${number(stock)}</td><td>${money(price)}</td><td>${button(
            "Buy",
            "worldBankBuy",
            { resource, amount: 1 },
            stock > 0 && n.money >= price,
            stock > 0 && n.money >= price ? "" : "danger",
          )}${button("Sell", "worldBankSell", { resource, amount: 1 }, (n.resources[resource] || 0) > 0, "")}</td></tr>`;
        },
      )
      .join("");
    return `<section class="card section"><div class="metrics"><div class="metric"><small>Active loans</small><strong>${activeLoans.length} / 3</strong></div><div class="metric"><small>Principal owed</small><strong>${money(activePrincipal)}</strong></div><div class="metric"><small>Total owed (incl. interest)</small><strong>${money(totalOwed)}</strong></div><div class="metric"><small>Loan limit (1yr revenue)</small><strong>${money(limit)}</strong></div></div>${activeLoans.length ? `<div class="table-wrap section"><table><thead><tr><th>Principal</th><th>Owed</th><th>Rate</th><th>Action</th></tr></thead><tbody>${loans.map((l) => l.status === "active" ? `<tr><td>${money(l.principal)}</td><td>${money(l.owed)}</td><td>${(l.rate * 100).toFixed(0)}%</td><td>${form(`repay-${l.id}`, "worldBankRepay", `<input type="hidden" name="loanId" value="${l.id}">${input("Repay ($)", "amount", Math.min(l.owed, n.money), "number", 'required min="1" max="999999999999"')}`, "Repay loan", n.money > 0)}</td></tr>` : "").join("")}</tbody></table></div>` : '<p class="muted">No active World Bank loans.</p>'}<div class="section">${form("loan-form", "worldBankLoan", input("Amount ($)", "amount", Math.min(limit, Math.max(1, n.money)), "number", 'required min="1"'), "Take loan", canBorrow && limit > 0 && n.money > 0)}<p class="help">Borrow up to one year of tax revenue. Repay with interest over time. Loans do not accrue interest between turns.</p></div></section><section class="card section"><h3>World Bank market</h3><p class="muted">Prices move with stock levels: low stock raises prices, high stock lowers them. The World Bank buys and sells at the same listed price.</p><div class="table-wrap"><table><thead><tr><th>Resource</th><th>Stock</th><th>Price / unit</th><th>Action</th></tr></thead><tbody>${stockRows || '<tr><td colspan="4" class="muted">No market data.</td></tr>'}</tbody></table></div><p class="help">Buying adds stock to your nation; selling removes stock and credits money. Both update World Bank inventory and shift future prices.</p></section>`;
  }
  function diplomacyPage() {
var n = state.nation,
      nations = state.nations.filter((other) => other.id !== n.id),
      enabled = !!n.improvements.foreignAffairsOffice;
    return `${heading("Diplomatic service", "Build relationships, negotiate treaties, send aid, and manage conflicts.", "Foreign affairs")}${treatyCalls()}<section class="card section"><h2>Relationships & intelligence</h2>${list({ "Friend slots": `${n.diplomaticRelations.friends.length} / ${n.diplomaticRelations.maxFriends}`, "Foe slots": `${n.diplomaticRelations.foes.length} / ${n.diplomaticRelations.maxFoes}`, "Best friend": n.diplomaticRelations.bestFriend ? nationName(n.diplomaticRelations.bestFriend) : "None", Nemesis: n.diplomaticRelations.nemesis ? nationName(n.diplomaticRelations.nemesis) : "None", "Owned technology": number(n.tech), "Shared technology": number(n.sharedTechnology), "Effective technology": number(n.effectiveTech) })}<p class="help">Friends in a war add 5% each; best friend adds 15%. Foe designations add 5% to both parties, nemesis 15%; total relationship bonus is capped at 125%. Intelligence partners share reports. With Financial Assistance, borrow 20% of the strongest partner?s owned technology while the pact is active.</p></section>${!enabled ? '<div class="locked">Build a Foreign Affairs Office to unlock diplomatic relationships, treaties, and aid.</div>' : ""}<section class="section"><h2>Foreign aid</h2>${state.aid.length ? state.aid.map((a) => `<article class="card section"><div class="row spread"><strong>${esc(nationName(a.from))} ? ${esc(nationName(a.to))}</strong>${badge(a.status)}</div><p>${number(a.amount)} ${human(a.type)} ? ${["pending", "accepted", "returning"].includes(a.status) ? `<span data-deadline="${a.endsAt}"></span>` : "Settled"}</p>${a.status === "pending" && a.to === n.id ? `<div class="row section">${button("Accept aid", "aidRespond", { id: a.id, accept: true })}${button("Decline", "aidRespond", { id: a.id, accept: false }, true, "")}</div>` : ""}</article>`).join("") : empty("No pending aid. Proposals occupy one of three slots and expire after 7 real days.")}</section><section class="section"><h2>Treaties & proposals</h2>${state.treaties.length ? state.treaties.map((t) => `<article class="card section"><div class="row spread"><h3>${esc(catalog.treatyTypes[t.type].name)}</h3>${badge(t.status)}</div><p>${esc(nationName(t.from))} ? ${esc(nationName(t.to))}</p><p class="muted">${esc(catalog.treatyTypes[t.type].description)}</p><p class="reasons">${esc((state.diplomacy.treatyAcceptance[t.id] || []).join(" ? "))}</p><small>Agreed compensation: ${money(t.compensation)}${t.endsAt && t.status === "active" ? ` ? Expires ${date(t.endsAt)}` : ""}</small><div class="row section">${t.status === "pending" && t.to === n.id ? button("Accept", "treatyRespond", { id: t.id, accept: true }, enabled && !state.diplomacy.treatyAcceptance[t.id]?.length) + button("Decline", "treatyRespond", { id: t.id, accept: false }, enabled, "") : ""}${["active", "pending"].includes(t.status) ? button("Cancel treaty", "treatyCancel", { id: t.id }, enabled && !(t.status === "active" && catalog.treatyTypes[t.type].cannotBreakEarly), "") : ""}</div></article>`).join("") : empty("No treaties or proposals yet.")}</section><section class="section"><h2>Nations of the world</h2><div class="grid section">${nations.length ? nations.map((other) => `<article class="card" data-list-item data-status="${other.allianceId === n.allianceId && n.allianceId ? "allies" : n.relationships[other.id] || "neutral"}" data-search="${esc(other.name + " " + other.leader + " " + catalog.colors[other.factionKey].name)}"><div class="eyebrow">${esc(catalog.colors[other.factionKey].name)}</div><h3>${icon("Colors", other.factionKey)}${esc(other.name)}</h3>${list({ Leader: other.leader, Population: other.population === null ? "Private" : number(other.population), "Last activity": other.lastActive ? date(other.lastActive) : "Private", "Military strength": other.militaryStrength === null ? "Private" : number(other.militaryStrength), Relationship: human(n.relationships[other.id] || "neutral") })}<details id="diplomacy-${other.id}" class="section"><summary>Diplomatic actions</summary><div class="stack">${form(`relationship-${other.id}`, "relationship", `<input type="hidden" name="target" value="${other.id}">${select("Relationship", "relationship", { friend: "Friend", bestFriend: "Best friend", foe: "Foe", nemesis: "Nemesis", neutral: "Neutral" }, n.relationships[other.id] || "neutral")}`, "Set relationship", enabled)}${form(`treaty-${other.id}`, "treatyPropose", `<input type="hidden" name="target" value="${other.id}">${select("Treaty", "type", catalog.treatyTypes, "peace")}${input("Compensation ($)", "compensation", 0, "number", 'min="0" max="1000000000"')}${input("Peace duration (real days)", "duration", 30, "number", 'min="1" max="30"')}`, "Propose treaty", enabled)}${form(`aid-${other.id}`, "aid", `<input type="hidden" name="target" value="${other.id}">${select("Aid type", "type", { money: "Money", tech: "Technology (20% of current level)" }, "money")}${input("Financial aid ($)", "amount", 1000, "number", 'min="1" max="1000000000" required')}`, "Propose aid", enabled && !!n.projects.financialAssistanceOffice)}</div></details><details id="war-declare-${other.id}" class="section"><summary>Military actions</summary>${form(`war-${other.id}`, "declareWar", `<input type="hidden" name="target" value="${other.id}">${input("Reason for war", "reason", "Territorial dispute", "text", 'required maxlength="300"')}`, "Declare war", !n.motionModifiers.peace)}</details></article>`).join("") : empty("No other nations have joined yet. New nations appear here in real time.")}</div></section>`;
  }
  function alliancePage() {
var n = state.nation,
      a = state.alliances.find((a) => a.id === n.allianceId);
    if (!a)
      return `${heading("Alliance hall", "Find your people. Coordinate diplomacy, pool resources, and build lasting partnerships.", "Stronger together")}<div class="two-column"><section class="stack">${state.alliances.length ? state.alliances.map((a) => `<article class="card"><div class="row spread"><h2>${esc(a.name)}</h2>${badge(a.open ? "Recruiting" : "Closed")}</div><p>${esc(a.description)}</p><p class="muted">${esc(catalog.allianceTemplates[a.government].name)} ? ${Object.keys(a.members).length} / 6 members</p><div class="section">${button(a.applications.includes(n.id) ? "Application pending" : "Apply to join", "allianceApply", { id: a.id }, a.open && !a.applications.includes(n.id))}</div></article>`).join("") : empty("No alliances have formed yet.")}</section><section class="card"><h2>Found an alliance</h2><p class="help">Requires the Alliance Headquarters wonder, or a best friend and five friends with the qualifying mutual treaties.</p>${form("alliance-create", "allianceCreate", input("Alliance name", "name", "", "text", 'required minlength="3" maxlength="60"') + select("Government", "government", Object.fromEntries(Object.entries(catalog.allianceTemplates).filter(([key]) => key !== "custom")), "democratic") + textarea("Charter & description", "description", "", 'maxlength="2000"'), "Found alliance", state.canFoundAlliance)}</section></div>`;
var can = (permission) =>
        a.permissions.includes("all") || a.permissions.includes(permission),
      roles = catalog.allianceTemplates[a.government].roles;
    return `${heading(a.name, a.description || "Your alliance headquarters.", catalog.allianceTemplates[a.government].name)}<div class="metrics"><div class="metric"><small>Members</small><strong>${Object.keys(a.members).length} / 6</strong></div><div class="metric"><small>Treasury</small><strong>${money(a.treasury)}</strong></div><div class="metric"><small>Your role</small><strong style="font-size:18px">${esc(roles.find((r) => r.id === a.members[n.id])?.name)}</strong></div><div class="metric"><small>Recruitment</small><strong>${a.open ? "Open" : "Closed"}</strong></div></div><div class="two-column"><section class="card"><h2>Member roster</h2><div class="table-wrap"><table><thead><tr><th>Nation</th><th>Role</th><th>Management</th></tr></thead><tbody>${Object.entries(
      a.members,
    )
      .map(
        ([id, role]) =>
          `<tr><td>${esc(nationName(id))}${id === a.founder ? " ? Founder" : ""}</td><td>${esc(roles.find((r) => r.id === role)?.name || role)}</td><td>${can("all") && id !== a.founder ? form(`role-${id}`, "allianceRole", `<input type="hidden" name="target" value="${id}">${select("Assign role", "role", Object.fromEntries(roles.filter((r) => r.id === role || Object.values(a.members).filter((value) => value === r.id).length < (r.unique ? 1 : r.maxCount || 999)).map((r) => [r.id, r.name])), role)}`, "Assign") : ""}${n.id === a.founder && id !== n.id ? button("Transfer leadership", "allianceTransfer", { target: id }, true, "") : ""}${can("members") && id !== a.founder && id !== n.id && !roles.find((r) => r.id === role)?.permissions.includes("all") ? button("Remove", "allianceKick", { target: id }, true, "danger") : ""}</td></tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><div class="section"><h3>Your permissions</h3><div class="pill-row">${a.permissions.map((p) => badge(human(p))).join("")}</div></div>${can("members") ? `<div class="section"><h3>Membership applications</h3>${a.applications.length ? a.applications.map((id) => `<div class="row spread section"><strong>${esc(nationName(id))}</strong><div>${button("Accept", "allianceReview", { target: id, accept: true }, Object.keys(a.members).length < 6 && !state.nations.find((n) => n.id === id)?.allianceId)}${button("Decline", "allianceReview", { target: id, accept: false }, true, "")}</div></div>`).join("") : '<p class="muted">No pending applications.</p>'}</div>` : ""}</section><div class="stack"><section class="card"><h3>Alliance treasury</h3>${form("alliance-deposit", "allianceDeposit", input("Contribution ($)", "amount", 1000, "number", 'required min="1" max="1000000000"'), "Contribute")}${can("resources") ? `<div class="section">${form("alliance-withdraw", "allianceWithdraw", input("Withdrawal ($)", "amount", 1000, "number", 'required min="1" max="1000000000"'), "Withdraw")}</div>` : '<p class="help">Your role does not grant withdrawal permissions.</p>'}</section>${can("domestic") ? `<section class="card"><h3>Alliance settings</h3>${form("alliance-settings", "allianceSettings", textarea("Charter & description", "description", a.description, 'maxlength="2000"') + `<label class="checkbox"><input name="open" type="checkbox" ${a.open ? "checked" : ""}>Accept membership applications</label>`, "Save settings")}</section>` : ""}<section class="card"><h3>Membership</h3><p class="muted">Founders must transfer leadership before leaving an alliance with other members.</p><div class="section">${button("Leave alliance", "allianceLeave", {}, a.founder !== n.id || Object.keys(a.members).length === 1, "danger")}</div></section></div></div><section class="card section"><h3>Alliance activity</h3>${
      a.log
        .slice()
        .reverse()
        .map(
          (log) =>
            `<p><small>${date(log.at)}</small> ? ${esc(nationName(log.actor))} ? ${esc(human(log.action.replace("alliance", "")))}</p>`,
        )
        .join("") || '<p class="muted">Your alliance story starts here.</p>'
    }</section>`;
  }
  function worldTabPage(state) {
    state.worldView = worldView;
    return window.renderWorldTab ? window.renderWorldTab(state, catalog) : '<div class="empty">The world tab is loading.</div>';
  }
  function renderFortuneTab(state) {
    return window.renderFortuneTab ? window.renderFortuneTab(state, catalog) : '<div class="empty">The fortune tab is loading.</div>';
  }
  
  function renderScratchOffPieChart() {
    const canvas = document.getElementById('scratchOffPieChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Get the legend data from the DOM
    const legendItems = document.querySelectorAll('.pie-legend div');
    if (legendItems.length === 0) return;
    
    const data = [];
    const colors = ['#3b82f6', '#22c55e', '#f97316', '#a855f7', '#ec4899', '#06b6d4'];
    
    legendItems.forEach((item, i) => {
      const text = item.textContent.trim();
      const match = text.match(/: ([\d,]+) \((\d+\.?\d*)%\)/);
      if (match) {
        const value = parseInt(match[1].replace(/,/g, ''), 10);
        const pct = parseFloat(match[2]);
        data.push({ value, pct, color: colors[i % colors.length], label: text.split(':')[0] });
      }
    });
    
    if (data.length === 0) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    
    let startAngle = -Math.PI / 2; // Start at top
    
    data.forEach((slice, i) => {
      const sliceAngle = (slice.pct / 100) * 2 * Math.PI;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      
      // Draw label on slice if large enough
      if (slice.pct > 5) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(midAngle) * (radius * 0.6);
        const labelY = centerY + Math.sin(midAngle) * (radius * 0.6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${slice.pct}%`, labelX, labelY);
      }
      
      startAngle += sliceAngle;
    });
  }
  
  function renderWarUnitsPieChart() {
    const canvas = document.getElementById('warUnitsPieChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Get the legend data from the DOM
    const legendItems = document.querySelectorAll('#warUnitsPieChart + .pie-legend div') || 
                         document.querySelectorAll('.accordion-content .pie-legend div');
    // Filter to only war units legend (soldiers, tanks, aircraft, ships)
    const warLegendItems = Array.from(legendItems).filter(item => {
      const text = item.textContent.trim();
      return text.startsWith('Soldiers:') || text.startsWith('Tanks:') || 
             text.startsWith('Aircraft:') || text.startsWith('Ships:');
    });
    if (warLegendItems.length === 0) return;
    
    const data = [];
    // Colors matching nation-tab.js: Soldiers=green, Tanks=blue, Aircraft=orange, Ships=purple
    const colors = ['#22c55e', '#3b82f6', '#f97316', '#a855f7'];
    
    warLegendItems.forEach((item, i) => {
      const text = item.textContent.trim();
      const match = text.match(/: ([\d,]+) \((\d+\.?\d*)%\)/);
      if (match) {
        const value = parseInt(match[1].replace(/,/g, ''), 10);
        const pct = parseFloat(match[2]);
        data.push({ value, pct, color: colors[i % colors.length], label: text.split(':')[0] });
      }
    });
    
    if (data.length === 0) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    
    let startAngle = -Math.PI / 2; // Start at top
    
    data.forEach((slice, i) => {
      const sliceAngle = (slice.pct / 100) * 2 * Math.PI;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      
      // Draw label on slice if large enough
      if (slice.pct > 5) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(midAngle) * (radius * 0.6);
        const labelY = centerY + Math.sin(midAngle) * (radius * 0.6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${slice.pct}%`, labelX, labelY);
      }
      
      startAngle += sliceAngle;
    });
  }
  
  function renderVotePieChart(canvasId, legendSelector, colors) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const legendItems = document.querySelectorAll(legendSelector);
    if (legendItems.length === 0) return;
    
    const data = [];
    
    legendItems.forEach((item, i) => {
      const text = item.textContent.trim();
      const match = text.match(/: ([\d,]+) \((\d+\.?\d*)%\)/);
      if (match) {
        const value = parseInt(match[1].replace(/,/g, ''), 10);
        const pct = parseFloat(match[2]);
        data.push({ value, pct, color: colors[i % colors.length], label: text.split(':')[0] });
      }
    });
    
    if (data.length === 0) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    
    let startAngle = -Math.PI / 2;
    
    data.forEach((slice, i) => {
      const sliceAngle = (slice.pct / 100) * 2 * Math.PI;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      
      if (slice.pct > 5) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(midAngle) * (radius * 0.6);
        const labelY = centerY + Math.sin(midAngle) * (radius * 0.6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${slice.pct}%`, labelX, labelY);
      }
      
      startAngle += sliceAngle;
    });
  }
  
  function renderWorldForumVotePieChart() {
    renderVotePieChart(
      'worldForumVotePieChart',
      '#worldForumVotePieChart + .pie-legend div',
      ['#22c55e', '#ef4444', '#f59e0b']
    );
  }
  
  function renderColorForumVotePieChart() {
    renderVotePieChart(
      'colorForumVotePieChart',
      '#colorForumVotePieChart + .pie-legend div',
      ['#22c55e', '#ef4444', '#f59e0b']
    );
  }
  
  function renderReactionsGivenPieChart() {
    renderVotePieChart(
      'reactionsGivenPieChart',
      '#reactionsGivenPieChart + .pie-legend div',
      ['#a855f7', '#f59e0b', '#ef4444', '#22c55e']
    );
  }
  
  function renderReactionsReceivedPieChart() {
    renderVotePieChart(
      'reactionsReceivedPieChart',
      '#reactionsReceivedPieChart + .pie-legend div',
      ['#a855f7', '#f59e0b', '#ef4444', '#22c55e']
    );
  }
  
  function newsPage() {
    return window.renderNewsTab ? window.renderNewsTab(state) : '<div class="empty">The news tab is loading.</div>';
  }
  function messagesPage() {
var n = state.nation,
      others = state.nations.filter((other) => other.id !== n.id);
    if (!others.some((other) => other.id === privateRecipient))
      privateRecipient = others[0]?.id || "";
var messages = state.messages.filter(
      (m) =>
        m.channel === messageChannel &&
        (messageChannel !== "private" ||
          [m.author, m.target].includes(privateRecipient)),
    );
    return `${heading("Communications", "Talk with the world, coordinate with your alliance, or send a private message.", "Dispatches")}${subnav("messages", { world: "World", alliance: "Alliance", private: "Private" }, messageChannel)}<div class="communications-layout">${messageChannel === "private" ? `<aside class="card conversation-list"><h2>Direct messages</h2><p class="muted">Choose a nation to view your conversation.</p>${others.map((other) => `<button class="conversation ${privateRecipient === other.id ? "active" : ""}" data-recipient="${other.id}" aria-pressed="${privateRecipient === other.id}"><strong>${esc(other.name)}</strong><small>${esc(other.leader)}</small></button>`).join("") || empty("Other nations will appear here when they join.")}</aside>` : ""}<section class="card chat-panel"><div class="row spread"><h2>${messageChannel === "private" ? (privateRecipient ? esc(nationName(privateRecipient)) : "Direct messages") : messageChannel === "alliance" ? "Alliance dispatches" : "World channel"}</h2>${badge(messageChannel === "private" ? "Private conversation" : messageChannel === "alliance" ? "Members only" : "Public")}</div>${messageChannel === "alliance" && !n.allianceId ? empty("Join an alliance to use its private channel.") : `<div class="chat-log" role="log" aria-label="${esc(human(messageChannel))} messages" tabindex="0">${messages.map((m) => `<div class="chat-bubble ${m.author === n.id ? "mine" : ""}"><small>${renderEliteName(nationName(m.author), m.author, state.nations)} ? ${date(m.createdAt)}</small><p>${esc(m.body)}</p></div>`).join("") || empty("No messages yet. Start the conversation below.")}</div><div class="section">${form("message-form", "message", `<input type="hidden" name="channel" value="${messageChannel}">${messageChannel === "private" ? `<input type="hidden" name="target" value="${esc(privateRecipient)}">` : ""}${textarea("Message", "body", "", 'required maxlength="2000" placeholder="Write your dispatch?"')}`, "Send message", messageChannel !== "private" || !!others.find((n) => n.id === privateRecipient)?.acceptsMessages)}<small>Up to 2,000 characters. ${messageChannel === "world" ? "Visible to every nation." : "Only participants can read this channel. Recipients can disable private messages in Settings."}</small></div>`}</section></div>`;
  }
  function mapPage() {
    // Map toggle views (preserved for MapModals compatibility)
    if (mapToggleType === "nation" && mapToggleTarget) {
      const t = state.nations.find((x) => x.id === mapToggleTarget);
      if (t) {
        return `<header class="page-heading"><div><div class="eyebrow">Nation Profile</div><h1>${esc(t.name)}</h1><p>Map interaction for ${esc(t.name)}</p></div><button data-map-toggle-close class="section">Back to Map</button></header>${window.MapModals ? window.MapModals.nationToggleContent(state, t, catalog) : '<div class="empty">Map modals loading.</div>'}`;
      }
    }
    if (mapToggleType === "alliance" && mapToggleTarget) {
      const a = state.alliances?.find((x) => x.id === mapToggleTarget);
      if (a) {
        return `<header class="page-heading"><div><div class="eyebrow">Alliance Profile</div><h1>${esc(a.name)}</h1><p>Map interaction for ${esc(a.name)}</p></div><button data-map-toggle-close class="section">Back to Map</button></header>${window.MapModals ? window.MapModals.allianceToggleContent(state, a, catalog) : '<div class="empty">Map modals loading.</div>'}`;
      }
    }
    if (mapToggleType === "currency") {
      worldView = "bank";
      mapToggleType = null;
      mapToggleTarget = null;
      return worldTabPage(state);
    }

    // Canvas-based map renderer mount point
    if (!window._mapRenderer) {
      window._mapRenderer = new window.MapRenderer();
    }
    // Defer mount until after render returns (next tick)
    setTimeout(() => {
      const mount = document.getElementById('map-canvas-mount');
      if (mount && !mount._mounted) {
        mount._mounted = true;
        window._mapRenderer.mount(mount, state);
        window._mapRenderer.onTileClick((tileKey, terr) => {
          const [x, y] = tileKey.split(',').map(Number);
          selectedTile = [x, y];
          // If own territory, show zone picker; if foreign, open nation toggle
          if (terr.ownerId === state.nation.id) {
            // Zone picker will be handled by map-renderer's click
            // For now, we can trigger a UI update
            render();
          } else {
            mapToggleType = 'nation';
            mapToggleTarget = terr.ownerId;
            render();
          }
        });
        window._mapRenderer.onLootClick((lootId, tileKey) => {
          command('map:claimLoot', { lootId });
        });
        window._mapRenderer.onNationClick((nation) => {
          mapToggleType = 'nation';
          mapToggleTarget = nation.id;
          render();
        });
        window._mapRenderer.setLevel(window._mapRenderer.level);
      }
      if (window._mapRenderer) {
        window._mapRenderer.syncState(state);
      }
    }, 0);

    return `${heading("World atlas", "All territories are visible to all nations. Claim adjacent unclaimed tiles using your land blocks (1 block per 100 land).", "Territory & influence")}
<div class="map-layout">
  <div class="map-toolbar">
    <h2>World Map</h2>
    <div class="row">
      <button data-map-level="nation" class="${window._mapRenderer?.level === 'nation' ? 'active' : ''}">Nation</button>
      <button data-map-level="surrounding" class="${window._mapRenderer?.level === 'surrounding' ? 'active' : ''}">Surrounding</button>
      <button data-map-level="world" class="${window._mapRenderer?.level === 'world' ? 'active' : ''}">World</button>
      <button data-map-home>My Nation</button>
    </div>
  </div>
  <div id="map-canvas-mount" class="map-canvas-mount" tabindex="0" aria-label="World map canvas"></div>
  <aside class="stack">
    <section class="card">
      <div class="eyebrow">Zone Queue</div>
      <div id="zone-queue-display" class="zone-queue-display"></div>
    </section>
    <section class="card">
      <h3>Your Borders</h3>
      ${list({ "Placed land blocks": number(state.nation.territories.length), "Unplaced land blocks": number(state.nation.mapBlocks - state.nation.territories.length), "World nations": state.nations.length })}
      <button class="section" data-jump-tab="nation">Buy more land ?</button>
    </section>
  </aside>
</div>`;
  }
  function leaderboardPage() {
var definitions = catalog.rankings.metrics;
var metric = definitions[rankingMetric];
var score = (record) =>
      rankingPeriod === "total"
        ? record.total[rankingMetric]
        : record.periods[rankingPeriod][rankingMode]?.[rankingMetric];
var rows = state.rankings.nations
      .map((r) => ({ ...r, score: score(r) }))
      .filter((r) => Number.isFinite(r.score))
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.name.localeCompare(b.name) ||
          a.id.localeCompare(b.id),
      );
var position = 0;
    rows.forEach((r, i) => {
      if (!i || r.score !== rows[i - 1].score) position = i + 1;
      r.rank = position;
    });
var mine = rows.find((r) => r.id === state.nation.id);
var scoreText = (value) =>
      metric.unit === "money" ? money(value) : number(value);
var periodLabel =
      rankingPeriod === "total"
        ? "Total"
        : catalog.rankings.periods[rankingPeriod] + " ? " + human(rankingMode);
var bounds = rows[0]?.periods[rankingPeriod];
    return `${heading("World leaderboard", "National achievements, measured by the living world. Equal scores share a rank.", "Hall of distinction")}
    <section class="card"><div class="form-grid">${select("Ranking", "rankingMetric", Object.fromEntries(Object.entries(definitions).map(([key, d]) => [key, d.name])), rankingMetric)}${select("Period", "rankingPeriod", { ...catalog.rankings.periods, total: "Total" }, rankingPeriod)}${rankingPeriod !== "total" ? select("Result", "rankingMode", { current: "Current", average: "Average", best: "Best" }, rankingMode) : ""}</div>
    <p class="help">Real UTC calendar periods: weeks start Monday. Current shows ${metric.kind === "peak" ? "the highest recorded value in this period" : "achievements earned this period"}. Average and Best use completed periods since tracking began; a first partial period counts when it closes. Total shows ${metric.kind === "peak" ? "the all-time recorded peak" : "the lifetime achievement count"}.</p>
    ${bounds ? `<small>Current period: ${date(bounds.start)} ? ${date(bounds.end)} (displayed in your local time).</small>` : ""}</section>
    <div class="metrics leaderboard-metrics section"><div class="metric"><small>${esc(periodLabel)}</small><strong>${esc(metric.name)}</strong><span>${rows.length} public nations with results</span></div><div class="metric"><small>Your rank</small><strong>${mine ? "#" + mine.rank : "?"}</strong><span>${mine ? scoreText(mine.score) + " " + (metric.unit === "money" ? "" : metric.unit) : state.rankings.ownStatisticsPublic ? "No completed period yet" : "Enable public statistics in Settings to join"}</span></div><div class="metric"><small>Award collection</small><strong>${imageIcon(Assets.award(1, metric.set), "award-icon")}${imageIcon(Assets.award(2, metric.set), "award-icon")}${imageIcon(Assets.award(3, metric.set), "award-icon")}</strong><span>${metric.set === 1 ? "Prestige awards ? strength & war wins" : "Distinction set " + metric.set}</span></div></div>
    <section class="card section"><h2>${esc(metric.name)} ? ${esc(periodLabel)}</h2>${rows.length ? `<div class="table-wrap section"><table><thead><tr><th>Rank</th><th>Nation</th><th>${metric.kind === "peak" ? "Recorded peak" : "Achievements"}${rankingMode === "average" && rankingPeriod !== "total" ? " / completed period" : ""}</th><th>History</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.id === state.nation.id ? "own-ranking" : ""}"><td><span class="rank-cell">${r.rank <= 3 && r.score > 0 ? imageIcon(Assets.award(r.rank, metric.set), "award-icon", `${r.rank === 1 ? "First" : r.rank === 2 ? "Second" : "Third"} place award`) : ""}<strong>#${r.rank}</strong></span></td><td>${icon("Colors", r.factionKey)}${esc(r.name)}${r.id === state.nation.id ? badge("You", "good") : ""}</td><td>${scoreText(r.score)}${metric.unit === "money" ? "" : " " + esc(metric.unit)}</td><td>Since ${date(r.since)}${rankingPeriod !== "total" ? `<br>${r.periods[rankingPeriod].samples} completed ${rankingPeriod}${r.periods[rankingPeriod].samples === 1 ? "" : "s"}` : ""}</td></tr>`).join("")}</tbody></table></div>` : empty("No completed periods to rank yet. Choose Current or Total to see recorded results.")}<p class="help">Historical period results begin when tracking is introduced to a save. Existing lifetime counts appear in Total. Nations with private statistics are excluded. Awards recognize current standings; zero scores receive no medal.</p></section>`;
  }
  function settingsPage() {
var labels = {
      battles: ["Battle updates", "New engagements and changes to your wars."],
      trade: ["Trade updates", "Changes to the world exchange."],
      diplomacy: ["Diplomatic proposals", "New treaties from other nations."],
      research: [
        "Research completion",
        "When your researchers complete a project.",
      ],
      general: [
        "Messages & general updates",
        "New messages and activity in the world.",
      ],
      showOnline: [
        "Show recent activity",
        "Let other nations see your last active time.",
      ],
      allowMessages: [
        "Accept private messages",
        "Allow other nations to send direct messages.",
      ],
      showStatistics: [
        "Publish national statistics",
        "Publish national statistics and participate in public leaderboards.",
      ],
    };
    return `${heading("Preferences", "Make your command center work for you. Preferences never pause the world.", "Your account")}<div class="grid settings-grid"><section class="card"><h2>Background music</h2><p class="muted">Peace songs play outside war. War songs play during preparation and active wars. This preference is saved in this browser.</p><form id="music-form" data-local="music"><label class="checkbox"><input name="musicEnabled" type="checkbox" ${preferences.musicEnabled ? "checked" : ""}>Enable background music</label><label class="section">Volume <output id="music-volume-value">${Math.round((preferences.musicVolume ?? 0.35) * 100)}%</output><input type="range" name="musicVolume" min="0" max="100" step="1" value="${Math.round((preferences.musicVolume ?? 0.35) * 100)}"></label></form><p id="music-status" class="help" role="status"></p><small id="music-track"></small><button id="music-resume" class="section" hidden>Resume music</button></section><section class="card"><h2>Display & accessibility</h2><p class="muted">These display choices are saved in this browser.</p><form id="appearance-form" data-local="appearance"><div class="form-stack"><div><label>Color theme</label><div class="muted">Current: <strong>${(window.ThemeRegistry ? window.ThemeRegistry.getTheme(resolveDisplayTheme(preferences.theme)).label : "Standard")}</strong> — Standard, Light and Dark are free; 10 more themes are Elite.</div><button type="button" class="section" onclick="window.openSettings&&window.openSettings()">Change theme in Settings</button></div>${select("Text size", "textSize", { normal: "Standard", large: "Larger text" }, preferences.textSize || "normal")}<label class="checkbox"><input type="checkbox" name="reduceMotion" ${preferences.reduceMotion ? "checked" : ""}>Reduce animations</label></div><button class="primary section">Save display preferences</button></form></section>${[
      "notifications",
      "privacy",
    ]
      .map(
        (group) =>
          `<section class="card"><h2>${human(group)}</h2><p class="muted">${group === "notifications" ? "Choose which live notices appear while you play." : "Control what other nations can see and send."}</p><div class="stack section">${Object.entries(
            state.player.settings[group],
          )
            .map(
              ([key, value]) =>
                `<div class="setting-row">${form(`setting-${key}`, "settings", `<input type="hidden" name="group" value="${group}"><input type="hidden" name="key" value="${key}"><label class="checkbox"><input name="value" type="checkbox" ${value ? "checked" : ""}>${esc(labels[key]?.[0] || human(key))}</label><small>${esc(labels[key]?.[1] || "")}</small>`, "Save preference")}</div>`,
            )
            .join("")}</div></section>`,
      )
      .join(
        "",
      )}<section class="card"><h2>Your session</h2>${list({ Player: state.player.username, Nation: state.nation.name, Connection: online ? "Connected" : "Reconnecting", World: state.worldName })}<p class="help">Successful actions save automatically. Your nation continues running after you leave.</p><button id="logout" class="danger">Sign out</button></section></div>`;
  }
  function helpPage() {
    return `${heading("Field guide", "Learn the mechanics, find practical tips, and return to your nation ready to act.", "Help & tips")}
    <section class="card"><h2>Tips for your nation</h2><div class="grid section">${window.EmpiresHelp.tips(
      state,
    )
      .map(
        (t) =>
          `<div><p>${esc(t.text)}</p><button data-jump-tab="${t.page}">Open ${esc(human(t.page))}</button></div>`,
      )
      .join("")}</div></section>
    <section class="section"><label>Search the player guide<input type="search" id="help-search" value="${esc(helpQuery)}" placeholder="Try upkeep, technology, votes?"></label><p class="muted" id="help-count" role="status"></p>
    <div class="stack">${window.EmpiresHelp.topics.map((t) => `<details class="card help-topic" id="help-${t.id}" data-help-search="${esc(t.title + " " + t.tips.join(" "))}"><summary>${esc(t.title)}</summary><ul class="help-tips">${t.tips.map((text) => `<li>${esc(text)}</li>`).join("")}</ul><button data-jump-tab="${t.id}">Open ${esc(human(t.id))}</button></details>`).join("")}</div><p id="help-empty" class="empty" hidden>No matching topics. Try a broader term or clear your search.</p></section>`;
  }
  function filterHelp() {
var search = document.getElementById("help-search");
    if (!search) return;
    helpQuery = search.value;
var visible = 0;
    for (const topic of document.querySelectorAll(".help-topic")) {
      topic.hidden = !UI.matches(topic.dataset.helpSearch, helpQuery);
      if (!topic.hidden) visible++;
    }
    document.getElementById("help-count").textContent =
      `${visible} topics found`;
    document.getElementById("help-empty").hidden = visible > 0;
  }
var pages = {
    nation: window.renderNationTab ? window.renderNationTab : (state) => '<div class="empty">Nation tab is loading.</div>',
    buildings: (state) => window.renderBuildingsTab ? window.renderBuildingsTab(state) : '<div class="empty">Buildings tab is loading.</div>',
    units: (state) => window.renderUnitsTab ? window.renderUnitsTab(state) : '<div class="empty">Units tab is loading.</div>',
    alliance: window.renderAllianceTab ? window.renderAllianceTab : alliancePage,
    news: newsPage,
    world: worldTabPage,
    wars: window.renderWarsTab ? window.renderWarsTab : warsPage,
    team: (state) => window.TeamTab?.render?.(state, teamSport, catalog) || '<div class="empty">Team tab is loading.</div>',
    promotion: (state) => window.PromotionTab?.render?.(state, catalog, promotionSubTab) || '<div class="empty">Promotion tab is loading.</div>',
    ruler: (state) => window.RulerTab?.render?.(state, catalog, rulerSubTab) || '<div class="empty">Ruler tab is loading.</div>',
    fortune: renderFortuneTab,
    market: (state) => window.MarketTab?.render?.(state, catalog, marketSubTab) || '<div class="empty">Market loading.</div>',
    population: (state) => window.renderPopulationTab?.(state) || '<div class="empty">Population tab loading.</div>',
    build: buildPage,
    military: militaryPage,
    research: researchPage,
    diplomacy: diplomacyPage,
    messages: messagesPage,
    map: mapPage,
    settings: settingsPage,
    leaderboard: leaderboardPage,
    help: helpPage,
    admin: (state) => window.AdminTab?.render?.(state, adminSubTab) || '<div class="empty">Admin tab is loading.</div>',
  };
  // -- Goal countdown helpers --------------------------------------------------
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
    if (_goalCountdownInterval) {
      clearInterval(_goalCountdownInterval);
      _goalCountdownInterval = null;
    }
    _goalCountdownInterval = setInterval(function() {
      var spans = document.querySelectorAll('.goal-countdown[data-expires-at]');
      if (spans.length === 0) {
        clearInterval(_goalCountdownInterval);
        _goalCountdownInterval = null;
        return;
      }
      spans.forEach(function(el) {
        var expiresAt = Number(el.dataset.expiresAt);
        if (expiresAt) el.textContent = formatCountdown(expiresAt);
      });
    }, 60000);
  }
  // -- Development inline buy/sell helpers ----------------------------------
  function clampDevQty(raw) {
    var n = parseInt(String(raw), 10);
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(1000, n));
  }

  var DEV_SELL_RATES = { land: 0.50, infra: 0.33, tech: 0.75 };

  function isSellable(kind, qty, st) {
    if (!st || !st.nation) return false;
    var n = st.nation;
    if (kind === 'land') {
      var terr = st.territories || {};
      var myId = n.id;
      var owned = Object.values(terr).filter(function(id) { return id === myId; }).length;
      var floor = Math.max(n.startingLand || 0, owned * 100);
      return qty > 0 && qty <= Math.max(0, n.land - floor);
    }
    if (kind === 'infra') return qty > 0 && qty <= (n.infra || 0);
    if (kind === 'tech')  return qty > 0 && qty <= (n.tech  || 0);
    return false;
  }

  function showDevError(card, message) {
    if (!card) return;
    var existing = card.querySelector('.dev-error');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.className = 'dev-error';
    el.textContent = message;
    card.appendChild(el);
    setTimeout(function() { if (el.parentNode) el.remove(); }, 4500);
  }

  var _devDebounceTimers = {};
  function handleDevQtyInput(input) {
    var kind = input.dataset.kind;
    if (!kind || !['land','infra','tech'].includes(kind)) return;
    var card = input.closest('.dev-card');
    if (!card) return;
    var qty = clampDevQty(input.value);
    var dev = state ? (state.development || {}) : {};
    var costPerLevel = (dev[kind] || 0);

    // -- Instant rough estimate --
    var roughCost   = costPerLevel * qty;
    var roughRefund = Math.floor((DEV_SELL_RATES[kind] || 0) * costPerLevel * qty);

    var totalEl   = card.querySelector('[data-dev-total="'  + kind + '"]');
    var refundEl  = card.querySelector('[data-dev-refund="' + kind + '"]');
    var buyBtn    = card.querySelector('[data-action="developBuy"][data-kind="'  + kind + '"]');
    var sellBtn   = card.querySelector('[data-action="developSell"][data-kind="' + kind + '"]');
    var rateLabel = { land: '50%', infra: '33%', tech: '75%' }[kind] || '';

    var moneyOk = state && state.nation && state.nation.money >= roughCost;
    if (totalEl)  totalEl.textContent  = '$' + roughCost.toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (refundEl) refundEl.textContent = '$' + roughRefund.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '�back�(' + rateLabel + ')';
    if (buyBtn)   buyBtn.disabled  = !moneyOk || roughCost <= 0;
    if (sellBtn)  sellBtn.disabled = !isSellable(kind, qty, state);

    // -- Debounced server quote (200 ms) --
    clearTimeout(_devDebounceTimers[kind]);
    _devDebounceTimers[kind] = setTimeout(async function() {
      if (!state) return;
      try {
        var buyQ = await api('/api/quote', { action: 'develop',     data: { kind: kind, amount: qty } });
        if (buyQ && buyQ.cost && totalEl)  {
          var exact = Math.abs(buyQ.cost.money || roughCost);
          totalEl.textContent = '$' + exact.toLocaleString(undefined, { maximumFractionDigits: 2 });
          if (buyBtn) buyBtn.disabled = !state.nation || state.nation.money < exact;
        }
      } catch(_) {}
      try {
        var sellQ = await api('/api/quote', { action: 'developSell', data: { kind: kind, amount: qty } });
        if (sellQ && sellQ.cost && refundEl) {
          var exactR = Math.abs(sellQ.cost.money || roughRefund);
          refundEl.textContent = '$' + exactR.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '�back�(' + rateLabel + ')';
        }
        if (sellBtn) sellBtn.disabled = !isSellable(kind, qty, state) || (sellQ && !sellQ.canAct);
      } catch(_) {}
    }, 200);
  }

  function motionFields() {
var f = document.getElementById("motion-form"),
      container = document.getElementById("motion-parameters");
    if (!f || !container) return;
var def = catalog.motionTypes[f.elements.type.value];
var defaults = {
      duration: 7,
      resourceType: "all",
      newWorldName: "Epochus",
      timeMultiplier: 1,
      dayLength: 1,
      monthLength: 30,
      yearLength: 360,
      resetCalendar: false,
      penaltyType: "immediate_disarmament",
      tradeRestrictions: "none",
      resourceTypes: "uranium",
      exemptFactions: "",
      exemptions: "",
      exceptions: "",
      projectType: "infrastructure",
      costPerNation: 1000,
      benefits: 1,
    };
    container.innerHTML = `<p class="help">${esc(def.description)} Duration is in real days. Numeric effects are percentages unless named otherwise.</p><div class="form-grid">${(def.parameters || []).map((key) => (key === "resetCalendar" ? '<input type="hidden" name="param-resetCalendar" value="false">' : input(human(key), "param-" + key, defaults[key] ?? 10, typeof defaults[key] === "string" ? "text" : "number", typeof defaults[key] === "string" ? 'maxlength="80"' : `min="0" max="${key === "costPerNation" ? 1000000 : key === "techThreshold" ? 10000 : key === "yearLength" ? 360 : 100}"`))).join("")}</div>`;
  }
  function enhancePage() {
var workspace = activePanel();
    if (!workspace) return;
    // Every table can scroll within its card, without pushing the entire page sideways.
    for (const table of workspace.querySelectorAll(".table-wrap")) {
      table.tabIndex = 0;
      table.setAttribute("role", "region");
      table.setAttribute("aria-label", "Scrollable data table");
    }
    for (const text of workspace.querySelectorAll("textarea[maxlength]")) {
var hint = document.createElement("small");
      hint.className = "character-count";
      hint.dataset.countFor = text.name;
      text.after(hint);
    }
    updateCharacterCounts();
var entries = [...workspace.querySelectorAll("[data-list-item]")];
    if (
      entries.length ||
      (["build", "research", "news", "diplomacy"].includes(currentTab) &&
        (currentTab !== "news" || !articleId))
    ) {
var key =
        currentTab +
        ":" +
        (currentTab === "build"
          ? category
          : currentTab === "research"
            ? researchCategory
            : currentTab === "world"
              ? forumScope
              : "");
var value = pageTools[key] || {
        query: "",
        status: "all",
        sort: "default",
      };
var statuses = {
        all: "All entries",
        ...(currentTab === "build"
          ? {
              available: "Ready to build",
              owned: "Owned",
              locked: "Unavailable",
            }
          : currentTab === "research"
            ? {
                available: "Available",
                active: "In progress",
                completed: "Completed",
                locked: "Locked",
              }
            : currentTab === "news"
              ? {
                  mine: "My articles",
                  ...Object.fromEntries(
                    [...new Set(state.articles.map((a) => a.category))].map(
                      (c) => ["section:" + c, c],
                    ),
                  ),
                }
              : currentTab === "world"
                ? {
                    active: "Voting now",
                    passed: "Passed",
                    failed: "Failed",
                    expired: "Expired",
                  }
                : {
                    allies: "Alliance members",
                    bestFriend: "Best friends",
                    friend: "Friends",
                    neutral: "Neutral",
                    enemy: "Enemies",
                  }),
      };
var bar = document.createElement("section");
      bar.className = "catalog-tools";
      bar.dataset.toolKey = key;
      bar.innerHTML = `<label class="search-field">Search ${esc(currentTab === "build" ? category : currentTab === "news" ? "the newsroom" : currentTab)}<input type="search" data-catalog-search value="${esc(value.query)}" placeholder="Search by name or description?" autocomplete="off"></label><label>Show<select data-catalog-status>${options(statuses, value.status)}</select></label><label>Sort<select data-catalog-sort>${options({ default: "Recommended order", name: "Name A?Z", ...(currentTab === "build" ? { cost: "Lowest money cost" } : {}) }, value.sort)}</select></label><div class="filter-count" role="status" aria-live="polite"></div>`;
var parent = entries[0]?.parentElement;
      if (parent) parent.before(bar);
      else workspace.querySelector(".page-heading,.news-masthead")?.after(bar);
var noResults = document.createElement("div");
      noResults.className = "empty filter-empty";
      noResults.hidden = true;
      noResults.innerHTML =
        "No entries match these filters. <button data-clear-filters>Clear filters</button>";
      bar.after(noResults);
      entries.forEach((entry, index) => {
        entry.dataset.order = index;
      });
      filterCatalog();
    }
    if (currentTab === "nation") {
      // Legacy sheet navigation (keep for now, harmless if no headings match)
      var navLegacy = document.createElement("nav");
      navLegacy.className = "sheet-navigation";
      navLegacy.setAttribute("aria-label", "Nation sheet sections");
      var names = ["National record","Development","People & quality of life","Budget per turn","Domestic policies","Leader skills"];
      for (const title of names) {
        var h = [...workspace.querySelectorAll("h2,h3")].find((h) => h.textContent === title);
        if (!h) continue;
        h.id = "sheet-" + title.toLowerCase().replace(/[^a-z]+/g, "-");
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = title;
        navLegacy.append(a);
      }
      var ph = workspace.querySelector(".page-heading");
      if (ph) ph.after(navLegacy);

      // Task 4: IntersectionObserver for sub-nav active state
      var nationPanel = document.getElementById('panel-nation');
      if (nationPanel && !nationPanel._subNavObserver) {
        var subNavSecs = ['overview','military','economy','people'];
        if (typeof IntersectionObserver === "function") {
        var subNavObs = new IntersectionObserver(function(entries) {
          entries.forEach(function(entry) {
            if (entry.isIntersecting) {
              var id = entry.target.id;
              document.querySelectorAll('.sub-nav-btn').forEach(function(b) {
                try {
                  var p = JSON.parse(b.dataset.payload || '{}');
                  b.classList.toggle('active', p.section === id);
                } catch(e) {}
              });
            }
          });
        }, { root: nationPanel, threshold: 0.05, rootMargin: '-44px 0px -50% 0px' });
        subNavSecs.forEach(function(id) {
          var el = document.getElementById(id);
          if (el) subNavObs.observe(el);
        });
        nationPanel._subNavObserver = subNavObs;
      } else {
        nationPanel._subNavObserver = true;
      }
      }
    }
    for (const button of workspace.querySelectorAll("button[data-action]")) {
      if (button.disabled && !button.title)
        button.title =
          "Requirements or permissions are not met. See the information in this section.";
    }
    if (currentTab === "map") {
var tile = document.querySelector(
        `[data-map-tile="${selectedTile.join(",")}"]`,
      );
var shell = document.querySelector(".map-shell");
      if (tile && !shell.scrollLeft) {
        shell.scrollLeft =
          tile.offsetLeft - shell.offsetLeft - shell.clientWidth / 2;
        shell.scrollTop =
          tile.offsetTop - shell.offsetTop - shell.clientHeight / 2;
      }
    }
  }
  function filterCatalog() {
var bar = document.querySelector(".catalog-tools");
    if (!bar) return;
var value = {
      query: bar.querySelector("input").value,
      status: bar.querySelector("[data-catalog-status]").value,
      sort: bar.querySelector("[data-catalog-sort]").value,
    };
    pageTools[bar.dataset.toolKey] = value;
var entries = [...document.querySelectorAll("[data-list-item]")];
var count = 0;
    for (const entry of entries) {
var status =
        value.status === "all" ||
        (value.status === "owned" && Number(entry.dataset.owned) > 0) ||
        (value.status.startsWith("section:") &&
          entry.dataset.section === value.status.slice(8)) ||
        entry.dataset.status === value.status;
      entry.hidden = !(status && UI.matches(entry.dataset.search, value.query));
      if (!entry.hidden) count++;
    }
    if (entries.length) {
var parent = entries[0].parentElement;
      entries
        .sort((a, b) =>
          value.sort === "name"
            ? a
                .querySelector("h2,h3")
                .textContent.localeCompare(b.querySelector("h2,h3").textContent)
            : value.sort === "cost"
              ? Number(a.dataset.moneyCost) - Number(b.dataset.moneyCost)
              : Number(a.dataset.order) - Number(b.dataset.order),
        )
        .forEach((entry) => parent.append(entry));
    }
    bar.querySelector(".filter-count").textContent =
      `${count} of ${entries.length} shown`;
var empty = document.querySelector(".filter-empty");
    if (empty) empty.hidden = !!count || !entries.length;
  }
  function updateCharacterCounts() {
var scope = activePanel() || app;
    for (const text of scope.querySelectorAll("textarea[maxlength]")) {
var hint = text.nextElementSibling;
      if (hint?.classList.contains("character-count"))
        hint.textContent = `${number(text.value.length)} / ${number(text.maxLength)} characters`;
    }
  }
  function formFeedback(f, message, blocked = false) {
var hint = f.querySelector(".eligibility");
    if (!hint) {
      hint = document.createElement("p");
      hint.className = "eligibility reasons";
      f.append(hint);
    }
    hint.textContent = message;
var b = f.querySelector('button[type="submit"],.form-footer button');
    if (b) b.disabled = pending || !online || blocked || !f.checkValidity();
  }
var previewActions = new Set([
    "develop",
    "government",
    "religion",
    "declareWar",
    "attack",
    "tradePropose",
    "proposeMotion",
  ]);
  function previewForm(f) {
var action = f.dataset.command,
      data = formData(f),
      revision = state.revision;
var key = JSON.stringify([revision, action, data]);
var apply = (q) =>
      formFeedback(
        f,
        [
          q.cost ? "Full purchase: " + money(q.cost.money) : "",
          ...q.reasons,
          q.canAct ? "Ready ? checked against current world rules" : "",
        ]
          .filter(Boolean)
          .join(" ? "),
        !q.canAct,
      );
    if (quoteRevision !== revision) {
      quoteCache.clear();
      quoteRevision = revision;
    }
    clearTimeout(quoteTimers.get(f.getAttribute("id")));
    if (f.closest("details:not([open]),[hidden]")) {
      formFeedback(f, "Open this action to check current availability.", true);
      return;
    }
    if (!f.checkValidity()) {
      formFeedback(f, "Complete the fields using the displayed limits.", true);
      return;
    }
    if (!online || pending) {
      formFeedback(
        f,
        "Waiting for the world connection or current action?",
        true,
      );
      return;
    }
    if (quoteCache.has(key)) {
      apply(quoteCache.get(key));
      return;
    }
    formFeedback(f, "Checking current cost and availability?", true);
    quoteTimers.set(
      f.getAttribute("id"),
      setTimeout(async () => {
        quoteTimers.delete(f.getAttribute("id"));
        if (!f.isConnected) return;
        try {
var quote = await api("/api/quote", { action, data });
          if (
            !f.isConnected ||
            state.revision !== revision ||
            JSON.stringify([state.revision, action, formData(f)]) !== key
          )
            return;
          if (quote.revision !== state.revision) {
            formFeedback(f, "World updated; refreshing availability?", true);
            receive(await api("/api/state"));
            return;
          }
          if (quoteCache.size >= 100) quoteCache.clear();
          quoteCache.set(key, quote);
          apply(quote);
        } catch (error) {
          if (
            f.isConnected &&
            state.revision === revision &&
            JSON.stringify([revision, action, formData(f)]) === key
          )
            formFeedback(
              f,
              `${error.message} ? Change a field or reopen this page to retry.`,
              true,
            );
        }
      }, 300),
    );
  }
  function updateDynamicForms() {
    if (!state) return;
var scope = activePanel() || app;
    for (const f of scope.querySelectorAll("form[data-command]")) {
var action = f.dataset.command,
        data = formData(f),
        n = state.nation;
      if (!f.classList.contains("unit-form")) {
var submit = f.querySelector(".form-footer button");
        if (submit)
          submit.disabled =
            pending ||
            !online ||
            f.dataset.allowed !== "true" ||
            !f.checkValidity();
      }
      if (action === "allianceRole") {
var alliance = state.alliances.find((a) => a.id === n.allianceId);
        formFeedback(
          f,
          "Choose an available role to change this member?s permissions.",
          alliance?.members[data.target] === data.role,
        );
      }
      if (action === "comment") {
var article = state.articles.find((a) => a.id === data.id);
        formFeedback(
          f,
          `${article?.comments.length || 0} / 500 comments`,
          !article || article.comments.length >= 500,
        );
      }
      if (action === "article") {
var recent = state.articles.filter(
          (a) =>
            a.author === n.id &&
            a.createdAt > Date.now() + clockOffset - 3600000,
        ).length;
        formFeedback(
          f,
          `${recent} / 10 articles published this hour`,
          recent >= 10,
        );
      }
      if (action === "manufacture") {
var recipe = catalog.recipes[data.product],
          valid =
            Number.isSafeInteger(data.amount) &&
            data.amount > 0 &&
            data.amount <= 10000;
var ingredients = Object.fromEntries(
          Object.entries(recipe.inputs).map(([key, value]) => [
            key,
            value * (valid ? data.amount : 0),
          ]),
        );
        formFeedback(
          f,
          `Requires ${Object.entries(ingredients)
            .map(([key, value]) => number(value) + " " + human(key))
            .join(
              ", ",
            )} ? Produces ${number(recipe.output * (valid ? data.amount : 0))} ${human(data.product)}`,
          !valid ||
            !n.improvements.assemblyPlant ||
            Object.entries(ingredients).some(
              ([key, value]) => (n.resources[key] || 0) < value,
            ),
        );
      }
      if (action === "relationship") {
var q =
          state.diplomacy.relationships[data.target]?.[data.relationship];
        formFeedback(
          f,
          q?.reasons.join(" ? ") || "Ready to set relationship",
          !q?.canSet,
        );
      }
      if (action === "teamBet") {
var match = state.sports.matches.find((m) => m.id === data.matchId);
        formFeedback(
          f,
          "Stakes are paid from your national treasury.",
          !match ||
            match.status !== "scheduled" ||
            match.date <= Date.now() + clockOffset ||
            !n.projects.sportsBetting ||
            state.sports.bets.some((b) => b.matchId === data.matchId) ||
            [match.team1, match.team2].some(
              (id) =>
                state.sports.teams.find((t) => t.id === id)?.nationId === n.id,
            ) ||
            !Number.isSafeInteger(data.amount) ||
            data.amount < 1 ||
            data.amount > 1000000 ||
            data.amount > n.money,
        );
      }
      if (action === "offer") {
var valid =
            Number.isSafeInteger(data.amount) &&
            data.amount > 0 &&
            data.amount <= 1000000 &&
            Number.isSafeInteger(data.price) &&
            data.price > 0 &&
            data.price <= 1000000000 &&
            Number.isSafeInteger(data.amount * data.price),
          value = valid ? data.amount * data.price : 0;
var offerLimit =
          state.offers.filter((o) => o.owner === n.id).length >= 100;
var blocked =
          !valid ||
          offerLimit ||
          n.motionModifiers.embargo.includes(data.resource) ||
          (data.side === "buy"
            ? n.money < value
            : (n.resources[data.resource] || 0) < data.amount);
        formFeedback(
          f,
          valid
            ? `${data.side === "buy" ? "Money" : human(data.resource)} held in escrow: ${data.side === "buy" ? money(value) : number(data.amount)} ? Offer value ${money(value)}${blocked ? " ? Insufficient stock, funds, or embargo restriction" : ""}`
            : "Enter a positive whole quantity and price.",
          blocked,
        );
      }
      if (["allianceDeposit", "allianceWithdraw"].includes(action)) {
var available =
          action === "allianceDeposit"
            ? n.money
            : state.alliances.find((a) => a.id === n.allianceId)?.treasury || 0;
        formFeedback(
          f,
          `Available: ${money(available)}`,
          !Number.isSafeInteger(data.amount) ||
            data.amount < 1 ||
            data.amount > available,
        );
      }
      if (action === "aid") {
var tech = data.type === "tech";
        f.elements.amount.closest("label").hidden = tech;
var available = tech ? Math.floor(n.tech * 0.2) : n.money;
var occupied = state.aid.filter(
          (a) =>
            a.from === n.id &&
            ["pending", "accepted", "returning"].includes(a.status),
        ).length;
        formFeedback(
          f,
          `${occupied} / 3 aid slots occupied ? ${tech ? number(available) + " technology will be shared" : "Available " + money(available)}`,
          !n.improvements.foreignAffairsOffice ||
            !n.projects.financialAssistanceOffice ||
            occupied >= 3 ||
            (tech
              ? available < 1
              : !Number.isSafeInteger(data.amount) ||
                data.amount < 1 ||
                data.amount > available),
        );
      }
      if (action === "treatyPropose") {
        f.elements.duration.closest("label").hidden = data.type !== "peace";
var def = catalog.treatyTypes[data.type];
var reasons = [
          ...(state.diplomacy.treaties[data.target]?.[data.type] || [
            "Choose a treaty",
          ]),
        ];
        if (
          !Number.isSafeInteger(data.compensation) ||
          data.compensation < 0 ||
          data.compensation > 1e9
        )
          reasons.push(
            "Compensation must be a whole amount from 0 to 1 billion",
          );
        if (
          data.type === "peace" &&
          (!Number.isSafeInteger(data.duration) ||
            data.duration < 1 ||
            data.duration > 30)
        )
          reasons.push("Peace duration must be 1?30 real days");
        formFeedback(
          f,
          [def.description, ...reasons].join(" ? "),
          !!reasons.length,
        );
      }
      if (["government", "religion"].includes(action)) {
var definitions =
            action === "government" ? catalog.governments : catalog.religions,
          def = definitions[data.value];
        if (def) {
var p = f.querySelector("p.muted");
          if (p) p.textContent = def.description;
var preview = f.querySelector("[data-choice-image]");
          if (preview)
            preview.innerHTML = icon(
              action === "government" ? "Government" : "Religion",
              data.value,
              "portrait-icon",
            );
var details = f.querySelector("details");
          if (details)
            details.innerHTML = `<summary>Benefits & deductions</summary>${list(UI.choiceEffects(def, action))}`;
        }
      }
    }
    for (const f of scope.querySelectorAll("form[data-command]")) {
      if (previewActions.has(f.dataset.command)) previewForm(f);
    }
    for (const b of scope.querySelectorAll('[data-action="acceptOffer"]')) {
var offer = state.offers.find(
        (o) => o.id === JSON.parse(b.dataset.payload).id,
      );
var q = offer?.acceptance;
      b.disabled = pending || !online || !q?.canAct;
      b.title = q?.canAct
        ? "Required, including tariff: " +
          Object.entries(q.cost)
            .map(([k, v]) =>
              k === "money" ? money(v) : number(v) + " " + human(k),
            )
            .join(", ")
        : q?.reasons.join(" ? ") || "Offer unavailable";
    }
    updateDeadlineButtons();
  }
  function updateDeadlineButtons() {
var now = Date.now() + clockOffset;
var scope = activePanel() || app;
    for (const b of scope.querySelectorAll('[data-action="vote"]')) {
var m = state.motions.find(
        (m) => m.id === JSON.parse(b.dataset.payload).id,
      );
      b.disabled =
        pending ||
        !online ||
        !m ||
        m.status !== "faction_voting" ||
        m.endsAt <= now ||
        !!m.votes[state.nation.id] ||
        now - state.nation.factionJoinedAt < 86400000;
    }
var f = document.getElementById("election-form");
    if (f) {
var data = formData(f),
        c = state.congress[state.nation.factionKey];
var eligible =
        state.election.status === "voting" &&
        state.election.endsAt > now &&
        state.nation.projects.broadcasting &&
        now - state.nation.factionJoinedAt >= 86400000;
      formFeedback(
        f,
        `Select 1?${c.seats} eligible candidates while voting is open.`,
        !eligible ||
          !data.targets.length ||
          data.targets.length > c.seats ||
          new Set(data.targets).size !== data.targets.length ||
          data.targets.some((id) => !c.eligible.includes(id)),
      );
    }
  }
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
  function formData(f) {
var values = new FormData(f);
var data = Object.fromEntries(values);
    if (f.dataset.command === "elect") data.targets = values.getAll("targets");
    for (const el of f.elements) {
      if (!el.name) continue;
      if (el.type === "number") data[el.name] = Number(el.value);
      if (el.type === "checkbox") data[el.name] = el.checked;
    }
    if (f.dataset.command === "proposeMotion") {
      data.parameters = {};
      for (const [key, value] of Object.entries(data))
        if (key.startsWith("param-")) {
          data.parameters[key.slice(6)] =
            key === "param-resetCalendar" ? false : value;
          delete data[key];
        }
    }
    return data;
  }
  document.body.addEventListener("click", async (event) => {
var target = event.target.closest("button, [data-action]");
    if (!target || target.disabled) return;
    if (target.hasAttribute("data-clear-filters")) {
var bar = document.querySelector(".catalog-tools");
      bar.querySelector("input").value = "";
      bar.querySelector("[data-catalog-status]").value = "all";
      filterCatalog();
      return;
    }
    if (target.dataset.helpTopic) {
var topic = target.dataset.helpTopic;
      helpQuery = "";
      draftsByRoute.delete("help:");
      document.querySelector('[data-tab="help"]').click();
var section = document.getElementById(`help-${topic}`);
      if (section) {
        section.open = true;
        section.querySelector("summary").focus();
        section.scrollIntoView({ block: "start" });
      }
      return;
    }
    if (target.dataset.jumpTab) {
      document.querySelector(`[data-tab="${target.dataset.jumpTab}"]`).click();
      return;
    }
    if (target.hasAttribute("data-preview-article")) {
var f = document.getElementById("article-form"),
        data = formData(f);
      await confirmAction(
        "Article preview",
        `<div class="eyebrow">${esc(data.category)}</div><h2 class="section">${esc(data.title || "Untitled article")}</h2><div class="article-meta">By ${esc(state.nation.name)}</div><div class="article-body">${esc(data.body || "Your article text will appear here.")}</div>`,
        "Back to editor",
      );
      return;
    }
    if (target.dataset.recipient) {
      saveDraft();
      privateRecipient = target.dataset.recipient;
      render(false);
var scope = activePanel() || app;
      [...scope.querySelectorAll("[data-recipient]")]
        .find((b) => b.dataset.recipient === privateRecipient)
        ?.focus({ preventScroll: true });
      return;
    }
    if (target.dataset.mapTile) {
      const [x, y] = target.dataset.mapTile.split(",").map(Number);
var id = state.territories[`${x},${y}`];
      if (id && id !== n.id) {
        // Toggle nation view when clicking an owned tile
        mapToggleType = "nation";
        mapToggleTarget = id;
        selectedTile = [x, y];
        render();
        return;
      }
      selectMapTile(x, y, true);
      return;
    }
    if (target.dataset.mapToggleClose) {
      mapToggleType = null;
      mapToggleTarget = null;
      render();
      return;
    }
    if (target.dataset.mapToggleCurrency) {
      mapToggleType = "currency";
      mapToggleTarget = target.dataset.mapToggleCurrency;
      render();
      return;
    }
    if (target.closest('[data-tab-switch]')) {
      currentTab = target.closest('[data-tab-switch]').dataset.tabSwitch;
      render();
      return;
    }
    if (target.dataset.action === "openNationToggle") {
      mapToggleType = "nation";
      mapToggleTarget = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : null);
      render();
      return;
    }
    if (target.dataset.action === "openAllianceToggle") {
      mapToggleType = "alliance";
      mapToggleTarget = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : null);
      render();
      return;
    }
    if (target.dataset.action === "declareWar") {
      // Pick up target from data-payload (set by game.js button() helper) or data-target (set by map-modals button())
var _actionPayload = target.dataset.payload ? JSON.parse(target.dataset.payload) : {};
      if (_actionPayload.target) mapToggleTarget = _actionPayload.target;
      else if (target.dataset.target) mapToggleTarget = target.dataset.target;
      openModal("declareWar", null);
      return;
    }
    if (target.dataset.action === "proposeTreaty") {
var _actionPayload = target.dataset.payload ? JSON.parse(target.dataset.payload) : {};
      if (_actionPayload.target) mapToggleTarget = _actionPayload.target;
      else if (target.dataset.target) mapToggleTarget = target.dataset.target;
      openModal("proposeTreaty", null);
      return;
    }
    if (target.dataset.action === "openMessage") {
      messageChannel = "private";
      privateRecipient = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : "");
      render(false);
      return;
    }
    if (target.dataset.action === "setRelationship") {
      await command("relationship", {
        target: target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : ""),
        type: target.dataset.type || (target.dataset.payload ? JSON.parse(target.dataset.payload).type : ""),
      });
      render(false);
      return;
    }
    if (target.dataset.mapZoom) {
      mapZoom = Math.max(
        16,
        Math.min(40, mapZoom + Number(target.dataset.mapZoom)),
      );
      render();
      return;
    }
    if (target.hasAttribute("data-map-home")) {
      var key = state.nation.territories[0] || "0,0";
      selectMapTile(...key.split(",").map(Number), true);
      return;
    }
    if (target.dataset.mapLevel) {
      if (window._mapRenderer) {
        window._mapRenderer.setLevel(target.dataset.mapLevel);
      }
      render();
      return;
    }
if (target.dataset.tab) {
      switchTab(target.dataset.tab);
      return;
    }
    // Accordion toggle for statistics tab
    if (target.hasAttribute("data-accordion")) {
      const accordionId = target.dataset.accordion;
      const content = document.querySelector(`.accordion-section [data-accordion="${accordionId}"] + .accordion-content`) ||
                       target.nextElementSibling;
      if (content && content.classList.contains("accordion-content")) {
        const isOpen = content.classList.toggle("open");
        target.setAttribute("aria-expanded", isOpen);
        // Render scratch-off pie chart when casino accordion opens
        if (isOpen && accordionId === 'casino') {
          setTimeout(() => renderScratchOffPieChart(), 0);
        }
        // Render war units pie chart when war accordion opens
        if (isOpen && accordionId === 'war') {
          setTimeout(() => renderWarUnitsPieChart(), 0);
        }
        // Render forum vote pie charts when politics accordion opens
        if (isOpen && accordionId === 'politics') {
          setTimeout(() => renderWorldForumVotePieChart(), 0);
          setTimeout(() => renderColorForumVotePieChart(), 0);
        }
        // Render reaction pie charts when social accordion opens
        if (isOpen && accordionId === 'social') {
          setTimeout(() => renderReactionsGivenPieChart(), 0);
          setTimeout(() => renderReactionsReceivedPieChart(), 0);
        }
      }
      return;
    }
    if (target.dataset.rulerSubTab) {
      rulerSubTab = target.dataset.rulerSubTab;
      render();
      return;
    }
    if (target.dataset.action === "openSituation") {
      var situationId = target.dataset.situationId;
var situationType = target.dataset.situationType;
var definitionId = target.dataset.definitionId;
var situation = state.notifications?.find((n) => n.id === situationId) || {
        id: situationId,
        situationType,
        definitionId,
        title: "Situation",
        description: "",
      };
      openModal("situation", situation);
      return;
    }
    if (target.dataset.view) {
      saveDraft();
      const { view, value } = target.dataset;
      if (view === "auth") authMode = value;
      if (view === "build") category = value;
      if (view === "research") researchCategory = value;
      if (view === "forum") forumScope = value;
      if (view === "worldView") worldView = value;
      if (view === "article") articleId = value || null;
      if (view === "messages") messageChannel = value;
      if (view === "tradeView") tradeView = value;
      if (view === "sport") teamSport = value;
      if (view === "promotion") promotionSubTab = value;
      if (view === "market") marketSubTab = value;
      if (view === "allianceSubtab") sessionStorage.setItem("allianceSubtab", value);
      render(false);
var scope = activePanel() || app;
var nextControl = [...scope.querySelectorAll("[data-view]")].find(
        (b) => b.dataset.view === view && b.dataset.value === value,
      );
      (nextControl || document.getElementById("workspace"))?.focus({
        preventScroll: true,
      });
      return;
    }
    if (target.dataset.action === "openSkills") {
      openModal("playerSkill");
      return;
    }
    if (target.dataset.action === "openBugReport") {
      openModal("bugReport");
      return;
    }
    if (target.dataset.action === "openEditNation") {
      openModal("editNation");
      return;
    }
    if (target.dataset.action === "openLoanModal") {
      openModal("loan");
      return;
    }
    if (target.dataset.action === "openFundDiseaseCure") {
      openModal("fundDiseaseCure");
      return;
    }
    if (target.dataset.action === "openCurrencyInvest") {
      currencyInvestCurrency = JSON.parse(target.dataset.payload).currency;
      openModal("currencyInvest");
      return;
    }
    if (target.dataset.action === "openLotteryPicker") {
      openModal("lotteryPicker");
      return;
    }
    if (target.dataset.action === "openProposeMotion") {
      proposeMotionScope = JSON.parse(target.dataset.payload).scope;
      openModal("proposeMotion");
      return;
    }
    if (target.dataset.action === "openTeamDraft") {
      teamDraftSport = JSON.parse(target.dataset.payload).sport;
      openModal("teamDraft");
      return;
    }
    if (target.dataset.action === "openTeamPlayer") {
var d = JSON.parse(target.dataset.payload);
      teamPlayerSport = d.sport;
      teamPlayerId = d.playerId;
      teamPlayerTab = d.tab || "profile";
      openModal("teamPlayer");
      return;
    }
    if (target.dataset.action === "openTeamStadium") {
      teamStadiumSport = JSON.parse(target.dataset.payload).sport;
      openModal("teamStadium");
      return;
    }
    if (target.dataset.action === "openPromotionTicketPrice") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionTicketPriceModalContent(state, catalog);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPromotionDraft") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionDraftModalContent(state, catalog);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPromotionBookMatch") {
var d = JSON.parse(target.dataset.payload || '{}');
var availableWrestlers = d.availableWrestlersJson ? JSON.parse(d.availableWrestlersJson) : [];
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionBookMatchModalContent(state, catalog, availableWrestlers);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPromotionWrestler") {
var d = JSON.parse(target.dataset.payload || '{}');
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionWrestlerModalContent(state, d.wrestlerId, d.tab);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPromotionMassPpv") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionMassPpvModalContent(state, catalog);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPromotionCreateTagTeam") {
var d = JSON.parse(target.dataset.payload || '{}');
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionCreateTagTeamModalContent(state, d.wrestlerId);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openFortuneModal") {
var d = JSON.parse(target.dataset.payload || '{}');
      modalFortuneGame = d.game;
      openModal("fortune");
      return;
    }
    if (target.dataset.action === "closeFortuneModal") {
      closeModal();
      return;
    }
    if (target.dataset.action && target.dataset.action.startsWith("fortune:")) {
      const [, game, action] = target.dataset.action.split(":");
var payload = JSON.parse(target.dataset.payload || '{}');

      // Client-only actions have no server handler � update local state only, do not POST.
var clientOnly = {
        keno: ["togglePet", "autoSelect", "clear", "updateBet"],
        gamblerDice: ["setDiceStyle"],
        tarot: ["shuffle", "deal", "newReading", "setType", "setMode"],
      };
var isClientOnly = (clientOnly[game] || []).includes(action);

      if (isClientOnly) {
var handled = false;
        if (game === "keno") {
          if (action === "togglePet") { await window.KenoModalHandlers.togglePet(payload.pet); handled = true; }
          else if (action === "autoSelect") { await window.KenoModalHandlers.autoSelect(payload.count); handled = true; }
          else if (action === "clear") { await window.KenoModalHandlers.clear(); handled = true; }
          else if (action === "updateBet") { await window.KenoModalHandlers.updateBet(payload.bet); handled = true; }
        } else if (game === "gamblerDice" && action === "setDiceStyle") {
          await window.GamblerDiceModalHandlers.setDiceStyle(payload.diceStyle); handled = true;
        } else if (game === "tarot") {
          if (action === "shuffle") { await window.TarotModalHandlers.shuffle(); handled = true; }
          else if (action === "deal") { await window.TarotModalHandlers.deal(); handled = true; }
          else if (action === "newReading") { await window.TarotModalHandlers.newReading(); handled = true; }
          else if (action === "setType") { await window.TarotModalHandlers.setType(payload.type); handled = true; }
          else if (action === "setMode") { await window.TarotModalHandlers.setMode(payload.mode); handled = true; }
        }
        if (modalMode === "fortune" && modalFortuneGame === game && handled) renderModal();
        return;
      }

      // Server-handled actions: fortuneApi performs the single POST + re-render.
      // Handlers are invoked with the server result to sync client-side state (no duplicate POST).
var result = await fortuneApi(game, action, payload);
      if (!result || !result.ok) return;

      if (game === "wheel" && action === "spin" && result.physics) {
        window.WheelModalAnimate(result.physics, result.slice);
      }
      if (game === "wheel" && action === "stop") {
        window.WheelModalStop();
      }
      if (game === "keno" && action === "buyTicket") {
        await window.KenoModalHandlers.buyTicketFromResult(payload.bet, result);
      }
      if (game === "blackjack") {
        if (action === "joinTable") await window.BlackjackModalHandlers.joinTableFromResult(result);
        else if (action === "placeBet") await window.BlackjackModalHandlers.placeBetFromResult(payload.amount, result);
        else if (action === "rebet") await window.BlackjackModalHandlers.rebetFromResult(result);
        else if (action === "dealInitial") await window.BlackjackModalHandlers.dealInitialFromResult(result);
        else if (action === "hit") await window.BlackjackModalHandlers.hitFromResult(result);
        else if (action === "stand") await window.BlackjackModalHandlers.standFromResult(result);
        else if (action === "doubleDown") await window.BlackjackModalHandlers.doubleDownFromResult(result);
        else if (action === "split") await window.BlackjackModalHandlers.splitFromResult(result);
        else if (action === "surrender") await window.BlackjackModalHandlers.surrenderFromResult(result);
        else if (action === "leaveTable") await window.BlackjackModalHandlers.leaveTableFromResult(result);
        else if (action === "refresh") await window.BlackjackModalHandlers.refreshFromResult(result);
      }
      if (game === "gamblerDice") {
        if (action === "joinTable") await window.GamblerDiceModalHandlers.joinTableFromResult(result);
        else if (action === "placeBet") await window.GamblerDiceModalHandlers.placeBetFromResult(result);
        else if (action === "rollDice") await window.GamblerDiceModalHandlers.rollDiceFromResult(result);
        else if (action === "passDice") await window.GamblerDiceModalHandlers.passDiceFromResult(result);
        else if (action === "leaveTable") await window.GamblerDiceModalHandlers.leaveTableFromResult(result);
        else if (action === "refresh") await window.GamblerDiceModalHandlers.refreshFromResult(result);
        else if (action === "setDieSize") await window.GamblerDiceModalHandlers.setDieSizeFromResult(payload.dieSize, result);
        else if (action === "setDiceCount") await window.GamblerDiceModalHandlers.setDiceCountFromResult(payload.diceCount, result);
        else if (action === "getBetMenu") await window.GamblerDiceModalHandlers.getBetMenuFromResult(payload.dieSize, payload.diceCount, result);
      }
      return;
    }
    // -- FlagDesigner inline-action buttons ------------------------------
    if (target.dataset.action === "flagClearPattern") {
      const dlg = document.getElementById("nation-dialog");
      const designer = dlg?._flagDesigner;
      if (designer) {
        const { slot } = JSON.parse(target.dataset.payload || '{}');
        designer.clearPattern(slot);
      }
      return;
    }
    if (target.dataset.action === "flagClearSymbol") {
      const dlg = document.getElementById("nation-dialog");
      const designer = dlg?._flagDesigner;
      if (designer) designer.clearSymbol();
      return;
    }
    if (target.dataset.action === "flagRandomColors") {
      const dlg = document.getElementById("nation-dialog");
      const designer = dlg?._flagDesigner;
      if (designer) designer.generateRandomColors();
      return;
    }
    if (target.dataset.action === "flagHarmoniousColors") {
      const dlg = document.getElementById("nation-dialog");
      const designer = dlg?._flagDesigner;
      if (designer) designer.generateHarmoniousColors();
      return;
    }
    if (target.dataset.action === "flagResetColors") {
      const dlg = document.getElementById("nation-dialog");
      const designer = dlg?._flagDesigner;
      if (designer) designer.resetColors();
      return;
    }
    // -- Bug report screenshot drop-zone click ----------------------------
    if (target.dataset.action === "bugDropZoneClick") {
      const fileInput = document.querySelector('#bug-report-form input[name=screenshot]');
      if (fileInput) fileInput.click();
      return;
    }
    if (target.dataset.action === "teamStarter") {
var d = JSON.parse(target.dataset.payload);
var select = target.closest(".lineup-slot")?.querySelector("select");
var playerId = select ? select.value : (d.playerId || "");
      if (!playerId) return notice("Select a player for this position first.", true);
      await command("teamStarter", { sport: d.sport, slot: d.slot, playerId });
      return;
    }
    if (target.dataset.action === "teamSetSub") {
var d = JSON.parse(target.dataset.payload);
      if (d.add === true || d.add === "true") {
var select = target.closest(".lineup-slot")?.querySelector("select");
var playerId = select ? select.value : "";
        if (!playerId) return notice("Select a player to add as a sub first.", true);
        d.playerId = playerId;
      }
      if (!d.playerId) return notice("Select a player first.", true);
      await command("teamSetSub", d);
      return;
    }
    if (target.dataset.action === "fundDiseaseCure") {
var f = document.getElementById("fund-disease-form");
var amount = Number(f?.elements.amount?.value || 0);
      if (!amount || amount <= 0) return;
      await command("fundDiseaseCure", { amount });
      return;
    }
    if (target.dataset.action === "currencyInvest") {
var f = document.getElementById("currency-invest-form");
var currencyKey = currencyInvestCurrency;
var buy = Number(f?.elements.buy?.value || 0);
var sell = Number(f?.elements.sell?.value || 0);
      if (!currencyKey || (!buy && !sell)) return;
      if (buy > 0) await command("currencyBuy", { currencyKey, points: buy });
      else if (sell > 0) await command("currencySell", { currencyKey, points: sell });
      return;
    }
    if (target.dataset.action === "worldBankLoan") {
var f = document.getElementById("loan-modal-form");
var amount = Number(f?.elements.amount?.value || 0);
      if (!amount || amount <= 0) return;
      await command("worldBankLoan", { amount });
      return;
    }
    if (target.dataset.action === "lotteryPurchaseCustom") {
var f = document.getElementById("lottery-picker-form");
var count = Number(f?.elements.count?.value || 0);
var picks = [];
      for (let i = 0; i < count; i++) {
var nums = [];
        for (let k = 1; k <= 5; k++) nums.push(f.elements[`pick${i}-n${k}`]?.value);
var mult = f.elements[`pick${i}-m`]?.value;
var allSix = [...nums, mult];
        if (new Set(allSix).size !== 6) return notice("All 6 pets must be unique", true);
        picks.push({ numbers: nums, multiplier: mult });
      }
      await command("lotteryPurchase", { count, ticketPicks: picks });
      return;
    }
    if (target.dataset.action === "proposeMotion") {
var f = document.getElementById("world-propose-motion-form");
var data = formData(f);
      data.parameters = {};
      for (const [key, value] of Object.entries(data))
        if (key.startsWith("param-")) {
          data.parameters[key.slice(6)] = value;
          delete data[key];
        }
      await command("proposeMotion", data);
      return;
    }
    if (target.dataset.action === "lotteryQuickPick") {
      const { index } = JSON.parse(target.dataset.payload);
var f = document.getElementById("lottery-picker-form");
      if (!f) return;
var icons = window.PET_ICONS_UNIQUE || [];
var shuffled = [...icons].sort(() => 0.5 - Math.random());
var picks = shuffled.slice(0, 6);
      for (let k = 1; k <= 5; k++) {
var el = f.elements[`pick${index}-n${k}`];
        if (el) el.value = picks[k - 1];
      }
var m = f.elements[`pick${index}-m`];
      if (m) m.value = picks[5];
      return;
    }
    if (target.dataset.action === "lotteryPurchaseQuick") {
var f = document.getElementById("lottery-form");
var count = Number(f?.elements.count?.value || 1);
      if (!count || count < 1) return;
      await command("lotteryPurchase", { count });
      return;
    }
    if (target.dataset.action === "newsCreate") {
      newsModalArticle = null;
      newsModalArticleId = null;
      newsReactionDraft = null;
      modalMode = "newsEditor";
      renderModal();
      initNewsEditor();
      return;
    }
    if (target.dataset.action === "newsEdit") {
      const { id } = JSON.parse(target.dataset.payload);
      newsModalArticle = state.articles.find((a) => a.id === id) || null;
      newsModalArticleId = id;
      newsReactionDraft = null;
      modalMode = "newsEditor";
      renderModal();
      initNewsEditor();
      return;
    }
    if (target.dataset.action === "newsDelete") {
      const { id } = JSON.parse(target.dataset.payload);
var confirmed = await confirmCommand("newsArticleDelete", { id });
      if (!confirmed) return;
      await command("deleteArticle", { id });
      return;
    }
    if (target.dataset.action === "newsReact") {
      const { id } = JSON.parse(target.dataset.payload);
var article = state.articles.find((a) => a.id === id);
      if (!article) return;
      newsModalArticleId = id;
      newsModalCommentId = null;
      newsModalTargetType = "article";
      newsReactionDraft = article.reactions?.[state.nation.id] || {
        sentiment: null,
        reaction: null,
        emojis: {},
      };
      modalMode = "newsReaction";
      renderModal();
      return;
    }
    if (target.dataset.action === "newsCommentReact") {
      const { articleId, commentId } = JSON.parse(target.dataset.payload);
var article = state.articles.find((a) => a.id === articleId);
var comment = article && article.comments.find((c) => c.id === commentId);
      if (!comment) return;
      newsModalArticleId = articleId;
      newsModalCommentId = commentId;
      newsModalTargetType = "comment";
      newsReactionDraft = comment.reactions?.[state.nation.id] || {
        sentiment: null,
        reaction: null,
        emojis: {},
      };
      modalMode = "newsReaction";
      renderModal();
      return;
    }
    if (target.dataset.action === "newsEditComment") {
      const { commentId } = JSON.parse(target.dataset.payload);
var foundArticleId = null;
var comment = null;
      for (const a of state.articles) {
var c = a.comments.find((x) => x.id === commentId);
        if (c) {
          foundArticleId = a.id;
          comment = c;
          break;
        }
      }
      if (!comment) return;
      newsModalArticleId = foundArticleId;
      newsModalCommentId = commentId;
      newsReactionDraft = null;
      modalMode = "newsComment";
      renderModal();
      return;
    }
    /* --------------------------------------------------------------------
       NATION TAB ACTIONS
       ------------------------------------------------------------------ */

    if (target.dataset.action === "openFlagModal") {
      // Old stripe-based flag modal removed — the full FlagDesigner is the only path now.
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.flagDesignerModalContent(state);
      if (!dlg.open) dlg.showModal();
      if (window.FlagDesigner) {
var root = document.getElementById("flag-designer-root");
        if (root && !root.querySelector('.flag-designer')) {
var designer = new window.FlagDesigner();
          root.appendChild(designer.element);
          dlg._flagDesigner = designer;
          try {
            if (state.nation.flag) designer.loadFlagData(state.nation.flag);
          } catch (e) {}
          designer.updatePreview();
        }
      }
      return;
    }
    if (target.dataset.action === "openFlagDesigner") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.flagDesignerModalContent(state);
      if (!dlg.open) dlg.showModal();
      // Initialize FlagDesigner after the modal is rendered
      if (window.FlagDesigner) {
var root = document.getElementById("flag-designer-root");
        if (root && !root.querySelector('.flag-designer')) {
var designer = new window.FlagDesigner();
          root.appendChild(designer.element);
          dlg._flagDesigner = designer;
          try {
            if (state.nation.flag) {
              designer.loadFlagData(state.nation.flag);
            }
          } catch (e) {}
          designer.updatePreview();
        }
      }
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "editNationName") {
var name = prompt("Enter new nation name:", state.nation.name);
      if (name && name.trim()) {
        await command("identity", {
          capital: state.nation.capitalCity,
          motto: state.nation.motto,
          name: name.trim(),
        });
      }
      return;
    }
    if (target.dataset.action === "editRulerName") {
var name = prompt("Enter new ruler name:", state.nation.leader);
      if (name && name.trim()) {
        await command("identity", {
          capital: state.nation.capitalCity,
          motto: state.nation.motto,
          leader: name.trim(),
        });
      }
      return;
    }
    if (target.dataset.action === "openGovModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.govReligionModalContent(state, "government");
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openRelModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.govReligionModalContent(state, "religion");
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openCultureModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.cultureModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPetModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.petModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openFoodTypeModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.foodTypeModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openWaterTypeModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.waterTypeModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "developBuy") {
      var kind = target.dataset.kind;
      if (!kind || !["land","infra","tech"].includes(kind)) return;
      var qInput = document.querySelector(".dev-qty[data-kind=" + JSON.stringify(kind) + "]");
      var amt = clampDevQty(qInput ? qInput.value : 1);
      if (target._devPending) return;
      target._devPending = true; target.disabled = true;
      var _reBuy = setTimeout(function() { target._devPending = false; target.disabled = false; }, 10000);
      try { await command("develop", { kind: kind, amount: amt }); }
      finally { target._devPending = false; target.disabled = false; clearTimeout(_reBuy); }
      return;
    }
    if (target.dataset.action === "developSell") {
      var kind = target.dataset.kind;
      if (!kind || !["land","infra","tech"].includes(kind)) return;
      var qInput = document.querySelector(".dev-qty[data-kind=" + JSON.stringify(kind) + "]");
      var amt = clampDevQty(qInput ? qInput.value : 1);
      if (target._devPending) return;
      target._devPending = true; target.disabled = true;
      var _reSell = setTimeout(function() { target._devPending = false; target.disabled = false; }, 5000);
      try { await command("developSell", { kind: kind, amount: amt }); }
      catch(e) { showDevError(target.closest(".dev-card"), e.message || "Sell failed"); }
      finally { target._devPending = false; target.disabled = false; clearTimeout(_reSell); }
      return;
    }
    if (target.classList.contains("dev-qty-minus") || target.classList.contains("dev-qty-plus")) {
      var kind = target.dataset.kind;
      var qInput = document.querySelector(".dev-qty[data-kind=" + JSON.stringify(kind) + "]");
      if (qInput) {
        var v = clampDevQty(qInput.value);
        qInput.value = target.classList.contains("dev-qty-minus") ? Math.max(1, v - 1) : Math.min(1000, v + 1);
        qInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }
    if (target.dataset.action === "switchTab") {
      var stPayload = JSON.parse(target.dataset.payload || "{}");
      if (stPayload.tab) switchTab(stPayload.tab);
      return;
    }
    if (target.dataset.btabCat) {
      window._buildingsCat = target.dataset.btabCat;
      render(false);
      return;
    }
    if (target.dataset.action === "openEdictsModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.edictsModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openDiplomacyModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.diplomacyModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPopDetailedModal") {
      currentTab = "population";
      render();
      return;
    }
    /* ---------------------------------------------------------------------------
       ALLIANCE TAB MODALS
       -------------------------------------------------------------------------- */
    if (target.dataset.action === "openAllianceCreateModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = AllianceModals.allianceCreateModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openAllianceSettingsModal") {
var dlg = document.getElementById("nation-dialog");
var alliance = state.alliances?.find((x) => x.id === state.nation.allianceId);
      dlg.innerHTML = AllianceModals.allianceSettingsModalContent(state, alliance);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openAllianceSkillsModal") {
var dlg = document.getElementById("nation-dialog");
var alliance = state.alliances?.find((x) => x.id === state.nation.allianceId);
      dlg.innerHTML = AllianceModals.allianceSkillsModalContent(state, alliance);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openAllianceMemberModal") {
var dlg = document.getElementById("nation-dialog");
var alliance = state.alliances?.find((x) => x.id === state.nation.allianceId);
      dlg.innerHTML = AllianceModals.allianceMemberBreakdownModalContent(state, alliance);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openDiseaseModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.diseaseModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "toggleStatsDetails" ||
        target.dataset.action === "toggleGovRelDetails" ||
        target.dataset.action === "toggleCultureDetails") {
      // Details are shown inline; just render to refresh
      render(false);
      return;
    }
    if (target.dataset.action === "save-flag") {
var dlg = document.getElementById("nation-dialog");
var fileInput = dlg.querySelector('input[name="flagFile"]');
var file = fileInput?.files?.[0];
      if (file) {
var reader = new FileReader();
        reader.onload = async () => {
          await command("setFlag", { type: "uploaded", data: reader.result, name: file.name });
          dlg.close();
          render(false);
        };
        reader.readAsDataURL(file);
      } else {
        // Check for flag builder design
var stripeCount = dlg.querySelector('select[name="stripeCount"]')?.value;
var stripeOrientation = dlg.querySelector('select[name="stripeOrientation"]')?.value;
        if (stripeCount && stripeOrientation) {
          await command("setFlag", { type: "designed", stripeCount, stripeOrientation });
          dlg.close();
          render(false);
        }
      }
      return;
    }
    if (target.dataset.action === "flagDesignerSave") {
var dlg = document.getElementById("nation-dialog");
var designer = dlg._flagDesigner;
      if (!designer) {
        alert("Flag designer not initialized.");
        return;
      }
var flagData = designer.getFlagData();
      if (flagData.type === 'uploaded') {
        await command("setFlag", { type: "uploaded", data: flagData.data, name: "custom-flag.png" });
      } else {
var d = flagData.data;
        await command("setFlag", {
          type: "designed",
          stripeCount: d.stripeCount || 1,
          stripeOrientation: d.stripeOrientation || "horizontal",
          colors: d.colors || [],
          background: d.background,
          pattern1: d.pattern1,
          pattern1Color: d.pattern1Color,
          pattern2: d.pattern2,
          pattern2Color: d.pattern2Color,
          symbol: d.symbol,
          symbolColor: d.symbolColor,
          symbolSize: d.symbolSize,
          layers: d.layers,
          hiddenLayers: d.hiddenLayers || [],
        });
      }
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-government") {
var dlg = document.getElementById("nation-dialog");
var selected = dlg.querySelector('.govrel-option.current')?.dataset.key;
      if (selected) {
        await command("government", { value: selected });
        dlg.close();
        render(false);
      }
      return;
    }
    if (target.dataset.action === "save-religion") {
var dlg = document.getElementById("nation-dialog");
var selected = dlg.querySelector('.govrel-option.current')?.dataset.key;
      if (selected) {
        await command("religion", { value: selected });
        dlg.close();
        render(false);
      }
      return;
    }
    if (target.dataset.action === "save-culture") {
var dlg = document.getElementById("nation-dialog");
var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
var updates = [];
      if (food !== undefined) updates.push(command("nationalFood", { value: food }));
      if (water !== undefined) updates.push(command("nationalWater", { value: water }));
      if (pet && pet !== "none") updates.push(command("setNationalPet", { petIcon: pet }));
      await Promise.all(updates);
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-pet") {
var dlg = document.getElementById("nation-dialog");
var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
      if (pet !== undefined) {
        if (pet === "none") {
          await command("setNationalPet", { petIcon: null });
        } else {
          await command("setNationalPet", { petIcon: pet });
        }
      }
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-food-type") {
var dlg = document.getElementById("nation-dialog");
var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
      if (food !== undefined) await command("nationalFood", { value: food });
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-water-type") {
var dlg = document.getElementById("nation-dialog");
var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
      if (water !== undefined) await command("nationalWater", { value: water });
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-edicts") {
var n = state.nation;
      if (!n.improvementEffects?.canSetPolicies) {
var dlg = document.getElementById("nation-dialog");
        dlg.innerHTML = '<div class="locked">Internal Affairs Office required to set edicts. Build it in the Build tab.</div><button value="close">Close</button>';
        return;
      }
var dlg = document.getElementById("nation-dialog");
var edicts = {};
      dlg.querySelectorAll('input[name^="edict-"]:checked').forEach((inp) => {
var cat = inp.name.replace("edict-", "");
        edicts[cat] = inp.value;
      });
      await command("setEdicts", { edicts });
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "setRelation") {
var payload = JSON.parse(target.dataset.payload);
      await command("relationship", { target: payload.target, relationship: payload.relationship });
var dlg = document.getElementById("nation-dialog");
      if (dlg && dlg.open) {
        dlg.innerHTML = NationModals.diplomacyModalContent(state);
      }
      return;
    }
    if (target.dataset.action === "cureDisease") {
var payload = JSON.parse(target.dataset.payload);
      await command("cureDisease", { outbreakId: payload.outbreakId });
var dlg = document.getElementById("nation-dialog");
      if (dlg && dlg.open) {
        dlg.innerHTML = NationModals.diseaseModalContent(state);
      }
      return;
    }

    /* -- Modal tab switching -- */
    if (target.dataset.popTab) {
var dlg = document.getElementById("nation-dialog");
      dlg.querySelectorAll(".pop-tab").forEach((b) => b.classList.remove("active"));
      dlg.querySelectorAll(".pop-tab-panel").forEach((p) => p.classList.remove("active"));
      target.classList.add("active");
var panel = dlg.querySelector(`#pop-tab-${target.dataset.popTab}`);
      if (panel) panel.classList.add("active");
      return;
    }

    /* -- Gov/Rel option selection -- */
    if (target.closest(".govrel-option")) {
var dlg = document.getElementById("nation-dialog");
      dlg.querySelectorAll(".govrel-option").forEach((o) => o.classList.remove("current"));
      target.closest(".govrel-option").classList.add("current");
      return;
    }

    /* -- Culture item selection -- */
    if (target.closest(".culture-item")) {
var dlg = document.getElementById("nation-dialog");
      dlg.querySelectorAll(".culture-item").forEach((o) => o.classList.remove("selected"));
      target.closest(".culture-item").classList.add("selected");
var radio = target.closest(".culture-item").querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
      return;
    }

    /* -- Nation tab section toggles -- */
    if (target.dataset.toggle) {
var content = document.getElementById(`toggle-${target.dataset.toggle}`);
      if (content) {
var nowHidden = !content.classList.contains("hidden");
        content.classList.toggle("hidden");
        target.textContent = nowHidden ? "^" : "?";
      }
      return;
    }
    /* -- Nation tab unit buy/sell (respect amount input) -- */
    if (target.dataset.action === "buyUnit" || target.dataset.action === "sellUnit") {
var payload = JSON.parse(target.dataset.payload || "{}");
var type = target.dataset.unitType || payload.type;
var input = document.querySelector(`input[name="unitAmount-${type}"]`);
var amt = input ? Number(input.value || 1) : (payload.amount || 1);
      if (!amt || amt < 1) return;
      await command(target.dataset.action, { type, amount: amt });
      return;
    }

    /* -- Nation tab citizen dialog preview -- */
    if (target.dataset.action === "openCitizenDialog") {
var citizenId = target.dataset.citizenId;
var popSys = window.PopulationSystem;
var citizenSys = window.CitizenDialogSystem;
      if (!citizenSys || !popSys) {
        alert("Citizen systems not available.");
        return;
      }
var citizen = popSys.citizens?.get(citizenId);
      if (!citizen) {
        alert("Citizen not found.");
        return;
      }
var content = document.getElementById("citizen-dialog-content");
      if (content) {
var conv = citizenSys.generateConversation(citizen, state.nation);
        content.innerHTML = `
          <div class="dialog-ruler">Ruler asks: ${esc(conv.rulerQuestion)}</div>
          <div class="dialog-citizen">${esc(citizen.name)} answers: ${esc(conv.citizenAnswer)}</div>
          <div class="dialog-reason">${esc(conv.fullDialog)}</div>
        `;
      }
      return;
    }

    /* --------------------------------------------------------------------
       OVERHAUL ACTIONS (Tasks 4, 7, 8, 9)
       ------------------------------------------------------------------- */

    // Task 7: unit stepper data-step-type/data-step-delta
    if (target.dataset.stepType) {
      var sType = target.dataset.stepType;
      var sDelta = parseInt(target.dataset.stepDelta) || 1;
      var sEl = document.getElementById('unit-stepper-display-'+sType);
      if (sEl) {
        var sVal = parseInt((sEl.textContent||'1').replace(/,/g,'')) || 1;
        sEl.textContent = Math.max(1, sVal+sDelta).toLocaleString();
      }
      return;
    }
    // Task 4: Scroll to Nation tab section anchor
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
      return;
    }

    // Task 7: � stepper for unit cards
    if (target.dataset.action === "adjustUnitInput") {
      try {
        var stepPayload = JSON.parse(target.dataset.payload || '{}');
        var displayEl = document.getElementById('unit-stepper-display-' + stepPayload.type);
        if (displayEl) {
          var cur = parseInt((displayEl.textContent || '1').replace(/,/g,'')) || 1;
          var next = Math.max(1, cur + (stepPayload.delta || 0));
          displayEl.textContent = next.toLocaleString();
        }
      } catch(e) {}
      return;
    }

    // Task 8: News category filter
    if (target.dataset.action === "filterNewsCat") {
      try {
        var filterPayload = JSON.parse(target.dataset.payload || '{}');
        sessionStorage.setItem('newsCategoryFilter', filterPayload.cat || 'all');
        render(false);
      } catch(e) {}
      return;
    }

    // Task 8: Article click from grid card (data-action-article-id)
    if (target.dataset.articleId) {
      saveDraft();
      articleId = target.dataset.articleId;
      render(false);
      return;
    }

    // Task 9: Ranking metric change
    if (target.dataset.view === "rankingMetric") {
      rankingMetric = target.value || "militaryStrength";
      render(false);
      return;
    }

    /* --------------------------------------------------------------------
       WARS TAB ACTIONS
       ------------------------------------------------------------------- */

    if (target.dataset.action === "warBack") {
      window.warsCurrentWarId = null;
      window.warsStatRank = "damage";
      render(false);
      return;
    }
    if (target.dataset.action === "warWatch") {
      const { id } = JSON.parse(target.dataset.payload);
      window.warsCurrentWarId = id;
      window.warsStatRank = "damage";
      render(false);
      return;
    }
    if (target.dataset.action === "warAttack") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      const tSelect = document.getElementById("warAttackTarget");
      const finalTarget = tSelect ? tSelect.value : null;
      if (!finalTarget) return notice("Select a target nation", true);
      const unitTypes = ['soldiers','tanks','aircraft','ships','missiles','nukes'];
      const units = {};
      for (const t of unitTypes) {
        const inp = document.getElementById(`war-unit-${t}`);
        units[t] = inp ? (parseInt(inp.value) || 0) : 0;
      }
      if (Object.values(units).reduce((s,v)=>s+v,0) < 1)
        return notice("Select at least 1 unit to deploy", true);
      await command("attack", { id: warId, target: finalTarget, units });
      return;
    }
    if (target.dataset.action === "warUnitStep") {
      const { type, delta } = JSON.parse(target.dataset.payload);
      const inp = document.getElementById(`war-unit-${type}`);
      if (!inp) return;
      const max = parseInt(inp.getAttribute('max')) || 0;
      inp.value = Math.max(0, Math.min(max, (parseInt(inp.value)||0) + delta));
      return;
    }
    if (target.dataset.action === "warCounterStep") {
      const { type, delta } = JSON.parse(target.dataset.payload);
      const inp = document.getElementById(`counter-unit-${type}`);
      if (!inp) return;
      const max = parseInt(inp.getAttribute('max')) || 0;
      inp.value = Math.max(0, Math.min(max, (parseInt(inp.value)||0) + delta));
      return;
    }
    if (target.dataset.action === "warSetCounter") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      const counterTypes = ['soldiers','tanks','aircraft','ships'];
      const units = {};
      for (const t of counterTypes) {
        const inp = document.getElementById(`counter-unit-${t}`);
        units[t] = inp ? (parseInt(inp.value)||0) : 0;
      }
      if (Object.values(units).reduce((s,v)=>s+v,0) < 1)
        return notice("Select at least 1 unit to assign to Counter Mode", true);
      await command("setCounter", { id: warId, units });
      return;
    }
    if (target.dataset.action === "warClearCounter") {
      const { id: warId } = JSON.parse(target.dataset.payload);
      await command("setCounter", { id: warId, clear: true });
      return;
    }
    if (target.dataset.action === "warJoin") {
      const { id: warId, side } = JSON.parse(target.dataset.payload);
      await command("joinWar", { id: warId, side });
      return;
    }
    if (target.dataset.action === "warFilter") {
var cat = target.dataset.warFilter;
      window.warsFilter = cat;
      render(false);
      return;
    }
    if (target.dataset.action === "warStat") {
var stat = target.dataset.warStat;
      window.warsStatRank = stat;
      render(false);
      return;
    }

    /* -------------------------------------------------------------------- */

    if (target.dataset.goalPeriod) {
      goalPeriod = target.dataset.goalPeriod;
      window._goalPeriod = goalPeriod;
      render(false);
      return;
    }

    if (target.dataset.action === "settingsToggle") {
      var payload = JSON.parse(target.dataset.payload || '{}');
      payload.value = target.checked;
      await command("settings", payload);
      return;
    }

    /* --- Market tab actions -------------------------------------------- */

    if (target.dataset.action === "marketCheckout") {
      var mcPayload = JSON.parse(target.dataset.payload || '{}');
      try {
        var mcResult = await api('/api/market/checkout', mcPayload);
        if (mcResult && mcResult.url) {
          window.open(mcResult.url, '_blank');
        } else {
          notice('Checkout session created. Check the new tab.', false);
        }
      } catch (err) {
        notice('Checkout failed: ' + (err.message || 'Unknown error'), true);
      }
      return;
    }

    if (target.dataset.action === "marketCancelSub") {
      var mcsPayload = JSON.parse(target.dataset.payload || '{}');
      try {
        await api('/api/market/cancel-sub', mcsPayload);
        notice('Subscription cancellation requested. It remains active until the billing period ends.');
        try { receive(await api('/api/state')); } catch(e) {}
      } catch (err) {
        notice('Cancel failed: ' + (err.message || 'Unknown error'), true);
      }
      return;
    }

    if (target.dataset.action === "openMarketSpendConfirm") {
      var spendActionId = target.dataset.actionId || '';
      var spendCard = target.closest('.market-spend-card');
      var choice = null;
      if (spendCard) {
        var resourceSel = spendCard.querySelector('.market-resource-select');
        if (resourceSel) choice = resourceSel.value || null;
        var nameInputs = spendCard.querySelectorAll('input[type="text"]');
        if (nameInputs.length >= 2) {
          // name change action � open name-change modal instead
          var dlg = document.getElementById('nation-dialog');
          if (dlg && window.MarketModals) {
            dlg.innerHTML = window.MarketModals.nameChangeModal(state);
            if (!dlg.open) dlg.showModal();
          }
          return;
        }
      }
      var dlg = document.getElementById('nation-dialog');
      if (dlg && window.MarketModals) {
        dlg.innerHTML = window.MarketModals.tokenSpendConfirm(state, spendActionId, choice);
        if (!dlg.open) dlg.showModal();
      }
      return;
    }

    if (target.dataset.action === "submitNameChange") {
      var dlg = document.getElementById('nation-dialog');
      var nationNameEl = dlg && dlg.querySelector('#nc-nation-name');
      var rulerNameEl  = dlg && dlg.querySelector('#nc-ruler-name');
      var nationErr = dlg && dlg.querySelector('#nc-nation-err');
      var rulerErr  = dlg && dlg.querySelector('#nc-ruler-err');
      var valid = true;
      var nationName = nationNameEl ? nationNameEl.value.trim() : '';
      var rulerName  = rulerNameEl  ? rulerNameEl.value.trim()  : '';
      if (nationErr) nationErr.textContent = '';
      if (rulerErr)  rulerErr.textContent  = '';
      if (!nationName || nationName.length < 3 || nationName.length > 60) {
        if (nationErr) nationErr.textContent = 'Nation name must be 3�60 characters.';
        valid = false;
      }
      if (!rulerName || rulerName.length < 3 || rulerName.length > 60) {
        if (rulerErr) rulerErr.textContent = 'Ruler name must be 3�60 characters.';
        valid = false;
      }
      if (!valid) return;
      if (dlg && dlg.open) dlg.close();
      await command('tokenSpend', { actionId: 'changeName', choice: null, name: nationName, leader: rulerName });
      return;
    }

    if (target.dataset.action === "saveCosmeticFont") {
      var fontPanel = document.querySelector('.market-tab-body');
      var fontSel = fontPanel && fontPanel.querySelector('select[name="nameFont"]');
      if (fontSel) {
        await command('setCosmetics', { nameFont: fontSel.value });
      }
      return;
    }

    if (target.dataset.action === "saveCosmeticColors") {
      var colPanel = document.querySelector('.market-tab-body');
      var nameColorEl = colPanel && colPanel.querySelector('input[name="nameColor"]');
      var chatColorEl = colPanel && colPanel.querySelector('input[name="chatColor"]');
      await command('setCosmetics', {
        nameColor: nameColorEl ? nameColorEl.value : undefined,
        chatColor: chatColorEl ? chatColorEl.value : undefined,
      });
      return;
    }

    /* Market Cosmetics theme gallery pick (card click) */
    var themePickEl = target.closest && target.closest("[data-theme-pick]");
    if (themePickEl && !themePickEl.disabled) {
      document.querySelectorAll("[data-theme-pick]").forEach(function(b) {
        b.classList.toggle("selected", b === themePickEl);
      });
      var pickHidden = document.querySelector('input[name="eliteThemePicked"]');
      if (pickHidden) pickHidden.value = themePickEl.dataset.themePick;
      return;
    }

    if (target.dataset.action === "saveCosmeticTheme") {
      var themePanel = document.querySelector('.market-tab-body');
      var pickHidden2 = themePanel && themePanel.querySelector('input[name="eliteThemePicked"]');
      var themeSel = themePanel && themePanel.querySelector('select[name="eliteTheme"]');
      var themeKey = (pickHidden2 && pickHidden2.value) || (themeSel && themeSel.value);
      if (themeKey) {
        await command('setCosmetics', { theme: themeKey });
      }
      return;
    }

    /* --- Market file uploads ------------------------------------------- */
    // Note: file input changes are handled via the 'change' event listener below.

    if (target.dataset.action) {
      await command(target.dataset.action, JSON.parse(target.dataset.payload || '{}'));
      return;
    }

    // User tab drag-inventory-item reorder ? client-side state update
    if (target.dataset.action === "dragInventoryItem") {
var payload = JSON.parse(target.dataset.payload || '{}');
      const { category, fromIndex, toIndex } = payload;
var p = state.player;
      if (p && p.settings) {
var layout = p.settings.inventoryLayout || {};
var orders = layout.categoryOrder || {};
var order = orders[category] || [];
var item = order.splice(fromIndex, 1)[0];
        order.splice(toIndex, 0, item);
        orders[category] = order;
        layout.categoryOrder = orders;
        p.settings.inventoryLayout = layout;
      }
      render(false);
      return;
    }

    // User tab buy key/chest ? read qty from DOM input at click time
    if (target.dataset.action === "buyKey" || target.dataset.action === "buyChest") {
var payload = JSON.parse(target.dataset.payload || '{}');
var input = document.querySelector(`input[name="qty-${payload.itemId}"]`);
      if (input) payload.qty = parseInt(input.value) || 1;
      await command(target.dataset.action, payload);
      return;
    }
    if (target.dataset.sellUnit) {
var type = target.dataset.sellUnit;
      await command("sellUnit", {
        type,
        amount: Number(
          document.getElementById(`unit-${type}`).elements.amount.value,
        ),
      });
      return;
    }
    if (target.id === "music-resume") {
      music.resume();
      return;
    }
    if (target.id === "logout" || target.id === "logout-btn") {
      try {
        await api("/api/logout", {});
        stream?.close();
        state = null;
        document.getElementById("user-bar")?.setAttribute("hidden", "");
        syncMusic();
        draftsByRoute.clear();
        online = true;
        render(false);
      } catch (error) {
        notice(error.message, true);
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
  document.body.addEventListener("input", (event) => {
    if (event.target.form?.getAttribute("id") === "music-form") {
    if (event.target.classList && event.target.classList.contains('dev-qty')) {
      handleDevQtyInput(event.target);
      return;
    }
      saveMusicPreferences();
      return;
    }
    if (event.target.id === "help-search") filterHelp();
    if (event.target.closest(".unit-form") || event.target.closest("#panel-units")) updateUnitButtons();
    if (event.target.matches("[data-catalog-search]")) filterCatalog();
    if (event.target.id === "warFilterType") {
      window.warsFilterType = event.target.value;
      window.warsFilterValue = "";
      render(false);
      return;
    }
    updateCharacterCounts();
    if (
      event.target.form?.dataset.command &&
      !event.target.closest(".unit-form")
    )
      updateDynamicForms();
  });
  document.body.addEventListener("keydown", (event) => {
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
        syncRightSidebar();
      }
      return;
    }
    // Only handle map tile navigation when actually on the map tab
    if (currentTab !== "map") return;
    if (!event.target.matches("[data-map-tile]")) return;
var delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (delta) {
      event.preventDefault();
      selectMapTile(
        selectedTile[0] + delta[0],
        selectedTile[1] + delta[1],
        true,
      );
    }
  });
  document.body.addEventListener("change", (event) => {
    if (
      ["rankingMetric", "rankingPeriod", "rankingMode"].includes(
        event.target.name,
      )
    ) {
      if (event.target.name === "rankingMetric")
        rankingMetric = event.target.value;
      if (event.target.name === "rankingPeriod")
        rankingPeriod = event.target.value;
      if (event.target.name === "rankingMode") rankingMode = event.target.value;
      render(false);
      document.body.querySelector(`[name="${event.target.name}"]`)?.focus();
      return;
    }
    if (event.target.form?.getAttribute("id") === "music-form") {
      saveMusicPreferences();
      return;
    }
    if (event.target.id === "news-editor-file") {
var file = event.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        notice("Please select an image file.", true);
        return;
      }
var reader = new FileReader();
      reader.onload = () => {
var dlg = document.getElementById("nation-dialog");
var editor = dlg.querySelector("#news-editor");
        if (!editor) return;
        editor.focus({ preventScroll: true });
        document.execCommand("insertImage", false, reader.result);
      };
      reader.readAsDataURL(file);
      return;
    }
    if (event.target.id === "warFilterValue") {
      window.warsFilterValue = event.target.value;
      render(false);
      return;
    }
    if (event.target.matches("[data-editor]")) {
var dlg = document.getElementById("nation-dialog");
var editor = dlg.querySelector("#news-editor");
      if (!editor) return;
      editor.focus({ preventScroll: true });
var target = event.target;
      if (target.matches('select[data-editor="fontName"]'))
        document.execCommand("fontName", false, target.value);
      else if (target.matches('select[data-editor="fontSize"]'))
        document.execCommand("fontSize", false, target.value);
      else if (target.matches('input[data-editor="foreColor"]'))
        document.execCommand("foreColor", false, target.value);
      return;
    }
    if (event.target.matches("[data-mobile-nav]")) {
      document.querySelector(`[data-tab="${event.target.value}"]`).click();
      return;
    }
    if (event.target.matches("[data-catalog-status],[data-catalog-sort]"))
      filterCatalog();
    updateDynamicForms();
    if (
      event.target.form?.getAttribute("id") === "motion-form" &&
      event.target.name === "type"
    ) {
      motionFields();
      updateDynamicForms();
    }
    // -- Tarot selects (fortune tab inline controls) ---------------------
    if (event.target.matches("[data-tarot-type-select],[data-tarot-type]")) {
      if (window.TarotModalHandlers) {
        window.TarotModalHandlers.setType(event.target.value);
        if (window.TarotModalRender) window.TarotModalRender();
      }
      return;
    }
    if (event.target.matches("[data-tarot-deck-select],[data-tarot-deck]")) {
      if (window.TarotModalHandlers) {
        window.TarotModalHandlers.setMode(event.target.value);
        if (window.TarotModalRender) window.TarotModalRender();
      }
      return;
    }
    // -- Gambler Dice selects ---------------------------------------------
    if (event.target.matches("[data-gd-die-size]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.setDieSize(event.target.value);
      return;
    }
    if (event.target.matches("[data-gd-dice-count]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.setDiceCount(event.target.value);
      return;
    }
    if (event.target.matches("[data-gd-dice-style]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.setDiceStyle(event.target.value);
      return;
    }
    if (event.target.matches("[data-gd-bet-type]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.updateBetType(event.target.value);
      return;
    }
    if (event.target.matches("[data-gd-bet-target]")) {
      if (window.GamblerDiceModalHandlers) window.GamblerDiceModalHandlers.updateTarget(event.target.value);
      return;
    }
    // -- Keno bet input ---------------------------------------------------
    if (event.target.matches("[data-keno-bet]")) {
      if (window.KenoModalHandlers) window.KenoModalHandlers.updateBet(event.target.value);
      return;
    }
    // -- Scratch-off card type --------------------------------------------
    if (event.target.matches("[data-scratch-card-type]")) {
      if (window.ScratchOffModalHandlers) window.ScratchOffModalHandlers.setCardType(event.target.value);
      return;
    }
    // -- Bug report screenshot file input ---------------------------------
    if (event.target.matches("[data-bug-screenshot]")) {
      if (window.BugReportModal) window.BugReportModal.handleScreenshot(event.target.files);
      return;
    }
    // -- Market cosmetic file uploads -------------------------------------
    if (event.target.matches(".market-file-input[data-upload-type]")) {
      var uploadType = event.target.dataset.uploadType;
      var uploadFile = event.target.files && event.target.files[0];
      var uploadErrEl = document.getElementById('upload-err-' + (uploadType.replace('unit-', '')));
      if (!uploadFile) return;
      var allowed = ['image/png', 'image/jpeg', 'image/gif'];
      if (!allowed.includes(uploadFile.type)) {
        if (uploadErrEl) uploadErrEl.textContent = 'Only PNG, JPG, or GIF files are accepted.';
        return;
      }
      if (uploadFile.size > 5 * 1024 * 1024) {
        if (uploadErrEl) uploadErrEl.textContent = 'File exceeds 5 MB limit.';
        return;
      }
      if (uploadErrEl) uploadErrEl.textContent = '';
      var uploadReader = new FileReader();
      uploadReader.onload = async function() {
        try {
          await api('/api/market/upload', { iconType: uploadType, dataUrl: uploadReader.result });
          notice('Upload saved.');
          try { receive(await api('/api/state')); } catch(e) {}
        } catch(uploadErr) {
          if (uploadErrEl) uploadErrEl.textContent = uploadErr.message || 'Upload failed.';
          else notice('Upload failed: ' + (uploadErr.message || 'Unknown error'), true);
        }
      };
      uploadReader.readAsDataURL(uploadFile);
      return;
    }
  });
  document.body.addEventListener("submit", async (event) => {
    event.preventDefault();
var f = event.target;
    if (pending) return;
    if (f.dataset.local === "map") {
var data = formData(f);
      selectMapTile(data.x, data.y, true);
      return;
    }
    if (f.getAttribute("id") === "auth-form") {
var data = formData(f);
      pending = true;
      f.querySelector("button").disabled = true;
      try {
var payload =
          authMode === "register"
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
        online = true;
        receive(await api(`/api/${authMode}`, payload));
        connect();
      } catch (error) {
        notice(error.message, true);
      } finally {
        pending = false;
        if (!state) f.querySelector("button").disabled = false;
        else render();
      }
      return;
    }
    if (f.dataset.local === "appearance") {
      preferences = { ...preferences, ...formData(f) };
  applyPreferences();
  applyTabOrder();
  initTabDragDrop();
      try {
        localStorage.setItem("dominion-ui", JSON.stringify(preferences));
        notice("Display preferences saved for this browser.");
      } catch {
        notice(
          "Display updated for this session. This browser could not save it.",
          true,
        );
      }
      return;
    }
    if (f.dataset.command === "adminMarketGrant") {
      if (!f.reportValidity()) return;
var fd = formData(f);
      try {
var res = await api("/api/admin/market/grant", { targetId: fd.targetId, grantType: fd.grantType, amount: Number(fd.amount) });
        if (res && res.success) {
          notice("Grant applied successfully.");
          f.reset();
        } else {
          notice((res && res.error) || "Grant failed.", true);
        }
      } catch (err) {
        notice(err.message || "Grant failed.", true);
      }
      return;
    }
    if (
      f.dataset.command &&
      !f.querySelector(".form-footer button, [data-buy-unit]")?.disabled &&
      f.reportValidity()
    )
      await command(f.dataset.command, formData(f), f.getAttribute("id"));
  });
  // Browsers may block saved music preferences until the next real interaction.
  document.addEventListener("pointerdown", () => music.resume(), {
    passive: true,
  });
  document.addEventListener("keydown", () => music.resume());
  // Nation dialog (skills & edit-nation modals) event handling.
var nationDialog = document.getElementById("nation-dialog");
  nationDialog.addEventListener("click", async (event) => {
var target = event.target.closest("button");
    if (!target || target.disabled) return;
    if (target.hasAttribute("data-save-edit-nation")) {
      await saveEditNation();
      return;
    }
    if (target.dataset.action === "closeModal" || target.value === "close" || target.value === "cancel") {
      closeModal();
      return;
    }
    if (target.hasAttribute("data-save-ticket-price")) {
var dlg = document.getElementById("nation-dialog");
var f = dlg.querySelector("#promotion-ticket-price-form");
      if (!f || !f.reportValidity()) return;
var fd = formData(f);
      // weekly and monthlyPPV are separate inputs; send both under showType=weekly and showType=monthlyPPV
      await command("wrestlingSetTicketPrice", { showType: "weekly", price: Number(fd.weekly) });
      await command("wrestlingSetTicketPrice", { showType: "monthlyPPV", price: Number(fd.monthlyPPV) });
      dlg.close();
      render(false);
      return;
    }
    if (target.hasAttribute("data-save-book-match")) {
var dlg = document.getElementById("nation-dialog");
var f = dlg.querySelector("#promotion-book-match-form");
      if (!f || !f.reportValidity()) return;
var fd = formData(f);
var participantIds = Array.from(f.querySelector('select[name="participantIds"]').selectedOptions).map((o) => o.value);
      await command("wrestlingBookMatch", {
        matchType: fd.matchType,
        stipulation: fd.stipulation,
        titleKey: fd.titleKey || undefined,
        participantIds,
      });
      dlg.close();
      render(false);
      return;
    }
    if (target.hasAttribute("data-save-featured-match")) {
var dlg = document.getElementById("nation-dialog");
var f = dlg.querySelector("#promotion-featured-match-form");
      if (!f || !f.reportValidity()) return;
var fd = formData(f);
      await command("wrestlingChangeFeaturedMatch", {
        wrestlerId: fd.wrestlerId,
        matchType: fd.matchType,
        stipulation: fd.stipulation,
      });
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "buyUnit" || target.dataset.action === "sellUnit") {
      // Support both dialog input (input[name="unitAmount"]) and main tab input (input[name="unitAmount-${type}"])
var amt = 1;
var dlgInput = document.getElementById("nation-dialog")?.querySelector('input[name="unitAmount"]');
var mainInput = document.querySelector(`input[name="unitAmount-${target.dataset.unitType || JSON.parse(target.dataset.payload || '{}').type}"]`);
      if (dlgInput) amt = Number(dlgInput.value || 1);
      else if (mainInput) amt = Number(mainInput.value || 1);
      if (!amt || amt < 1) return;
      await command(target.dataset.action, { type: target.dataset.unitType || JSON.parse(target.dataset.payload || '{}').type, amount: amt });
      return;
    }
    if (target.dataset.toggle) {
var content = document.getElementById(`toggle-${target.dataset.toggle}`);
      if (content) {
        content.classList.toggle("hidden");
var btn = target;
        btn.textContent = content.classList.contains("hidden") ? "^" : "?";
      }
      return;
    }
    if (target.dataset.action === "openCitizenDialog") {
var citizenId = target.dataset.citizenId;
var popSys = window.PopulationSystem;
var citizenSys = window.CitizenDialogSystem;
      if (!citizenSys || !popSys) {
        alert("Citizen systems not available.");
        return;
      }
var citizen = popSys.citizens?.get(citizenId);
      if (!citizen) {
        alert("Citizen not found.");
        return;
      }
var nation = state.nation;
var conv = citizenSys.generateConversation(citizen, nation);
var dlgContent = document.getElementById("citizen-dialog-content");
      if (dlgContent) {
        dlgContent.innerHTML = `
          <div class="dialog-ruler">Ruler asks: ${esc(conv.rulerQuestion)}</div>
          <div class="dialog-citizen">${esc(citizen.name)} answers: ${esc(conv.citizenAnswer)}</div>
          <div class="dialog-reason">${esc(conv.fullDialog)}</div>
        `;
      }
      return;
    }
    if (target.dataset.action === "openNationToggle") {
      mapToggleType = "nation";
      mapToggleTarget = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : null);
      render();
      return;
    }
    if (target.dataset.action === "openAllianceToggle") {
      mapToggleType = "alliance";
      mapToggleTarget = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : null);
      render();
      return;
    }
    if (target.dataset.action === "declareWar") {
var f = document.getElementById("declare-war-modal-form");
      if (!f || !f.reportValidity()) return;
var data = new FormData(f);
      await command("declareWar", {
        target: data.get("target"),
        reason: data.get("reason"),
        warType: data.get("warType"),
        casusBelli: data.get("casusBelli"),
      });
      closeModal();
      mapToggleType = null;
      mapToggleTarget = null;
      return;
    }
    if (target.dataset.action === "proposeTreaty") {
var f = document.getElementById("propose-treaty-modal-form");
      if (!f || !f.reportValidity()) return;
var data = new FormData(f);
      await command("treatyPropose", {
        target: data.get("target"),
        type: data.get("type"),
        compensation: Number(data.get("compensation") || 0),
        duration: Number(data.get("duration") || 7),
      });
      closeModal();
      mapToggleType = null;
      mapToggleTarget = null;
      return;
    }
    if (target.dataset.action === "openMessage") {
      closeModal();
      mapToggleType = null;
      mapToggleTarget = null;
      messageChannel = "private";
      privateRecipient = target.dataset.target || (target.dataset.payload ? JSON.parse(target.dataset.payload).target : "");
      render(false);
      return;
    }
    if (target.dataset.action === "setRelationship") {
var _srPayload = target.dataset.payload ? JSON.parse(target.dataset.payload) : {};
      await command("relationship", {
        target: target.dataset.target || _srPayload.target,
        type: target.dataset.type || _srPayload.type,
      });
      render(false);
      return;
    }
    if (target.dataset.action === "flagDesignPreview") {
var dlg = document.getElementById("nation-dialog");
var count = Number(dlg.querySelector('select[name="stripeCount"]')?.value || 3);
var orientation = dlg.querySelector('select[name="stripeOrientation"]')?.value || 'horizontal';
var colors = [];
      dlg.querySelectorAll('input[name^="flagColor"]').forEach((inp) => colors.push(inp.value));
var flag = { type: 'designed', stripeCount: count, stripeOrientation: orientation, colors };
      dlg.querySelector('#flag-builder-canvas').innerHTML = designedFlagPreviewHTML(flag);
      return;
    }
    if (target.dataset.action === "flagRemove") {
var dlg = document.getElementById("nation-dialog");
      await command("setFlag", { type: "designed", stripeCount: 1, stripeOrientation: "horizontal", colors: [] });
      dlg.innerHTML = NationModals.flagModalContent(state);
      return;
    }
    if (target.dataset.action === "save-flag") {
var dlg = document.getElementById("nation-dialog");
var fileInput = dlg.querySelector('input[name="flagFile"]');
var file = fileInput?.files?.[0];
      if (file) {
var reader = new FileReader();
        reader.onload = async () => {
          await command("setFlag", { type: "uploaded", data: reader.result, name: file.name });
          dlg.close();
          render(false);
        };
        reader.readAsDataURL(file);
        return;
      }
var stripeCount = dlg.querySelector('select[name="stripeCount"]')?.value;
var stripeOrientation = dlg.querySelector('select[name="stripeOrientation"]')?.value;
var colors = [];
      dlg.querySelectorAll('input[name^="flagColor"]').forEach((inp) => colors.push(inp.value));
      if (stripeCount && stripeOrientation) {
        await command("setFlag", { type: "designed", stripeCount, stripeOrientation, colors });
        dlg.close();
        render(false);
      }
      return;
    }
    if (target.dataset.action === "newsReactSetSentiment") {
      const { type } = JSON.parse(target.dataset.payload);
var d = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (d.sentiment?.type === type) d.sentiment = null;
      else d.sentiment = { type, rating: 1 };
      newsReactionDraft = d;
      renderModal();
      return;
    }
    if (target.dataset.action === "newsReactSetReaction") {
      const { type } = JSON.parse(target.dataset.payload);
var d = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (d.reaction?.type === type) d.reaction = null;
      else d.reaction = { type, rating: 1 };
      newsReactionDraft = d;
      renderModal();
      return;
    }
    if (target.dataset.action === "newsReactClearSentiment") {
var d = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      d.sentiment = null;
      newsReactionDraft = d;
      renderModal();
      return;
    }
    if (target.dataset.action === "newsReactSetLevel") {
      const { group, type, level } = JSON.parse(target.dataset.payload);
var key = group === "reaction" ? "reaction" : "sentiment";
var d = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (d[key]?.type === type) d[key].rating = Number(level);
      else d[key] = { type, rating: Number(level) };
      newsReactionDraft = d;
      renderModal();
      return;
    }
    if (target.dataset.action === "newsReactClearReaction") {
var d = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      d.reaction = null;
      newsReactionDraft = d;
      renderModal();
      return;
    }
    if (target.dataset.action === "newsReactToggleEmoji") {
      const { emoji } = JSON.parse(target.dataset.payload);
var d = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      d.emojis = d.emojis || {};
      if (d.emojis[emoji]) delete d.emojis[emoji];
      else d.emojis[emoji] = true;
      newsReactionDraft = d;
      renderModal();
      return;
    }
    if (target.dataset.action === "newsReactSave") {
var dlg = document.getElementById("nation-dialog");
var id = dlg.querySelector('input[name="id"]').value;
var targetType = dlg.querySelector('input[name="targetType"]').value;
var commentId = dlg.querySelector('input[name="commentId"]');
var reaction = newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (targetType === "comment") {
        await command("react", { id, commentId: commentId.value, targetType: "comment", reaction });
      } else {
        await command("react", { id, targetType: "article", reaction });
      }
      closeModal();
      return;
    }
    if (target.dataset.action === "newsArticleSave") {
var dlg = document.getElementById("nation-dialog");
var editor = dlg.querySelector("#news-editor");
var idField = dlg.querySelector('input[name="id"]');
var titleField = dlg.querySelector('input[name="title-field"]');
var categoryField = dlg.querySelector('select[name="category-field"]');
var isEdit = !!idField.value;
      if (isEdit) {
        await command("editArticle", {
          id: idField.value,
          title: titleField.value,
          body: editor.innerHTML,
        });
      } else {
        await command("article", {
          title: titleField.value,
          body: editor.innerHTML,
          category: categoryField.value,
        });
      }
      closeModal();
      return;
    }
    if (target.dataset.action === "newsArticleDelete") {
var dlg = document.getElementById("nation-dialog");
var id = dlg.querySelector('input[name="id"]').value;
var confirmed = await confirmCommand("newsArticleDelete", { id });
      if (!confirmed) return;
      await command("deleteArticle", { id });
      closeModal();
      return;
    }
    if (target.dataset.action === "newsCommentSave") {
var dlg = document.getElementById("nation-dialog");
var bodyField = dlg.querySelector('textarea[name="body-field"]');
var idField = dlg.querySelector('input[name="id"]');
var commentIdField = dlg.querySelector('input[name="commentId"]');
var isEdit = !!commentIdField?.value;
      if (isEdit) {
        await command("newsCommentEdit", {
          articleId: idField.value,
          commentId: commentIdField.value,
          body: bodyField.value,
        });
      } else {
        await command("comment", { id: idField.value, body: bodyField.value });
      }
      closeModal();
      return;
    }
    if (target.dataset.action === "newsCommentDelete") {
      const { commentId } = JSON.parse(target.dataset.payload);
var article = state.articles.find((a) => a.comments.some((c) => c.id === commentId));
var articleId = article?.id;
var confirmed = await confirmCommand("newsCommentDelete", { commentId });
      if (!confirmed) return;
      await command("newsCommentDelete", { articleId, commentId });
      closeModal();
      return;
    }
    if (target.dataset.editor) {
var dlg = document.getElementById("nation-dialog");
var editor = dlg.querySelector("#news-editor");
      if (!editor) return;
      editor.focus({ preventScroll: true });
var cmd = target.dataset.editor;
      if (cmd === "foreColorPicker") {
var picker = dlg.querySelector('input[data-editor="foreColor"]');
        document.execCommand("foreColor", false, picker.value);
      } else if (cmd === "insertImage") {
var fileInput = dlg.querySelector("#news-editor-file");
        fileInput.value = "";
        fileInput.click();
        return;
      } else {
        document.execCommand(cmd, false, undefined);
      }
      return;
    }
    if (target.dataset.action === "openTeamDraft") {
      teamDraftSport = JSON.parse(target.dataset.payload).sport;
      openModal("teamDraft");
      return;
    }
    if (target.dataset.action === "openTeamPlayer") {
var d = JSON.parse(target.dataset.payload);
      teamPlayerSport = d.sport;
      teamPlayerId = d.playerId;
      teamPlayerTab = d.tab || "profile";
      openModal("teamPlayer");
      return;
    }
    if (target.dataset.action === "openTeamStadium") {
      teamStadiumSport = JSON.parse(target.dataset.payload).sport;
      openModal("teamStadium");
      return;
    }
    if (target.dataset.action?.startsWith("admin")) {
      await handleAdminAction(target.dataset.action, JSON.parse(target.dataset.payload));
      return;
    }
    if (target.dataset.action) {
      await command(target.dataset.action, JSON.parse(target.dataset.payload || '{}'));
      return;
    }

  });

  document.body.addEventListener("input", async (event) => {
    var target = event.target;
    if (target.dataset.action === "settingsRange") {
      var payload = JSON.parse(target.dataset.payload || '{}');
      payload.value = Number(target.value);
      await command("settings", payload);
    } else if (target.dataset.action === "settingsText") {
      clearTimeout(target._settingsDebounce);
      target._settingsDebounce = setTimeout(async () => {
        var payload = JSON.parse(target.dataset.payload || '{}');
        payload.value = target.value;
        await command("settings", payload);
      }, 500);
    }
  });

  document.body.addEventListener("change", async (event) => {
    var target = event.target;
    if (target.dataset.action === "settingsSelect") {
      var payload = JSON.parse(target.dataset.payload || '{}');
      payload.value = target.value;
      await command("settings", payload);
    }
  });

  nationDialog.addEventListener("change", (event) => {
    if (event.target.name === "situationChoice") {
var index = Number(event.target.value);
var btn = nationDialog.querySelector('[data-action="resolveSituation"]');
      if (btn) {
        btn.dataset.payload = JSON.stringify({
          situationId: modalSituation ? modalSituation.id : "",
          choiceIndex: index,
        });
      }
    }
  });
  nationDialog.addEventListener("submit", async (event) => {
    event.preventDefault();
var f = event.target;
    if (!f.dataset.command) return;
    if (f.dataset.command === "policy") {
var fd = new FormData(f);
      await command("policy", { policy: fd.get("policy"), value: fd.get("value") });
      return;
    }
    if (f.dataset.command === "allianceCreate" || f.dataset.command === "allianceEditSettings") {
      await command(f.dataset.command, formData(f));
var dlg = document.getElementById("nation-dialog");
      if (dlg.open) dlg.close();
      return;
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
      online = true;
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

  boot();
})();
