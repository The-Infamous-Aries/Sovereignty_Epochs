"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var Assets = window.EmpiresAssets;
  var H = G.helpers;
  var keyAnimRaf = null;
  var _teamIconIndex = 0;
  var _teamIconTimer = null;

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
  function startKeyAnim() {
    if (keyAnimRaf) return;
    var step = () => {
      var now = Date.now();
      var speed = 90;
      var reduce = document.documentElement.classList.contains("reduce-motion");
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
    S.state?.nations.find((n) => n.id === id)?.name || "Unknown nation";
  var empty = (message) => `<div class="empty">${esc(message)}</div>`;
  var badge = (value, style = "") =>
    `<span class="badge ${style}">${esc(value)}</span>`;
  var heading = (title, subtitle, kicker = "Nation command") =>
    `<header class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div></header>`;
  var button = (
    label,
    action,
    data = {},
    enabled = true,
    style = "primary",
  ) =>
    `<button class="${style}" data-action="${esc(action)}" data-payload="${attr(data)}" ${!enabled || S.pending || !S.online ? "disabled" : ""}>${esc(label)}</button>`;
  var cost = (object) =>
    `<div class="cost">${
      Object.entries(object || {})
        .filter(([, v]) => v > 0)
        .map(
          ([key, value]) =>
            `<span class="${S.state && (key === "money" ? S.state.nation.money : S.state.nation.resources[key] || 0) < value ? "short" : ""}">${key === "money" ? money(value) : number(value) + " " + human(key)}</span>`,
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
  var form = (
    id,
    action,
    fields,
    label = "Save",
    enabled = true,
    extra = "",
  ) =>
    `<form id="${id}" data-command="${action}" data-allowed="${!!enabled}" ${extra}><div class="form-stack">${fields}</div><div class="form-footer"><button class="primary" ${enabled && !S.pending && S.online ? "" : "disabled"}>${esc(label)}</button></div></form>`;
  var subnav = (name, items, active) =>
    `<div class="subnav" role="group" aria-label="${esc(name)}">${Object.entries(
      items,
    )
      .map(
        ([value, label]) =>
          `<button aria-pressed="${value === active}" data-view="${name}" data-value="${value}" class="${value === active ? "active" : ""}">${esc(label)}</button>`,
      )
      .join("")}</div>`;
  var navIcon = (key, fallback) => {
    // Nation tab: player's faction color icon.
    if (key === "nation") {
      var src = Assets.icon("Colors", S.state?.nation.factionKey);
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
      var unlockedSports = S.state && S.catalog
        ? (S.catalog.sports?.types || []).filter(
            (s) => !!S.state.nation.wonders[`${s}Stadium`],
          )
        : [];
      if (unlockedSports.length > 1) _startTeamIconRotation();
      var sport = unlockedSports.length
        ? unlockedSports[_teamIconIndex % unlockedSports.length]
        : S.teamSport;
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
  function _startTeamIconRotation() {
    if (_teamIconTimer) return;
    _teamIconTimer = setInterval(() => {
      if (!S.state || !S.catalog) return;
      var unlockedSports = (S.catalog.sports?.types || []).filter(
        (s) => !!S.state.nation.wonders[`${s}Stadium`],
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

  H.esc = esc;
  H.human = human;
  H.number = number;
  H.money = money;
  H.renderEliteName = renderEliteName;
  H.imageIcon = imageIcon;
  H.icon = icon;
  H.startKeyAnim = startKeyAnim;
  H.compact = compact;
  H.date = date;
  H.attr = attr;
  H.nationName = nationName;
  H.empty = empty;
  H.badge = badge;
  H.heading = heading;
  H.button = button;
  H.cost = cost;
  H.list = list;
  H.options = options;
  H.select = select;
  H.input = input;
  H.textarea = textarea;
  H.form = form;
  H.subnav = subnav;
  H.navIcon = navIcon;
  H.initSportsCyclingIcon = initSportsCyclingIcon;
  H._startTeamIconRotation = _startTeamIconRotation;
})();
