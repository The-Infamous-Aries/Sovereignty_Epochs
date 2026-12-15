"use strict";
/**
 * Buildings Tab - Sovereignty Epochs
 * Renders the dedicated Buildings tab with slot bar, category tabs,
 * and full Build/Demolish cards for Improvements, Projects, and Wonders.
 *
 * Exports: window.renderBuildingsTab(state) -> HTML string
 */

/* ---------------------------------------------------------------------------
   LOCAL UI HELPERS
   --------------------------------------------------------------------------- */

var esc = function(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
};
var human = function(value) {
  return String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, function(c) { return c.toUpperCase(); });
};
var number = function(value) {
  return Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
};
var money = function(value) { return "$" + number(value); };
var button = function(label, action, data, enabled, style) {
  if (enabled === undefined) enabled = true;
  if (style === undefined) style = "primary";
  return '<button class="' + esc(style) + '" data-action="' + esc(action) +
    '" data-payload="' + esc(JSON.stringify(data)) + '"' +
    (!enabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
};

/* ---------------------------------------------------------------------------
   CATEGORY STATE - persists across renders
   --------------------------------------------------------------------------- */

window._buildingsCat = window._buildingsCat || "improvements";

/* ---------------------------------------------------------------------------
   SLOT BAR
   --------------------------------------------------------------------------- */

var SLOT_RULES = {
  improvements: "1 slot per 50 infrastructure \u00b7 no cooldown",
  projects:     "1 slot per 1,000 land \u00b7 no cooldown \u00b7 Broadcasting project uses no slot",
  wonders:      "Unlimited slots \u00b7 28-turn cooldown after each wonder built"
};

function renderSlotBar(state, category) {
  var bldgs = state.buildings || {};
  var catQuotes = bldgs[category] || {};
  var keys = Object.keys(catQuotes);

  // Pull slot data from the first quote (all quotes in a category share slot fields)
  var q = keys.length > 0 ? catQuotes[keys[0]] : null;
  var available = q ? (q.available || 0) : 0;
  var used      = q ? (q.used      || 0) : 0;
  var capacity  = q ? (q.capacity  || 0) : 0;
  var cooldown  = (category === "improvements") ? 0 : (q ? (q.cooldown || 0) : 0);
  var cooldownWarn = cooldown > 0;

  if (category === "wonders") {
    // Wonders: no slot cap, only cooldown matters
    return (
      '<div class="btab-slot-bar">' +
        '<div class="btab-slot-item"><span class="btab-slot-val">' + used + '</span><span class="btab-slot-label">Built</span></div>' +
        '<div class="btab-slot-item' + (cooldownWarn ? ' warning' : '') + '">' +
          '<span class="btab-slot-val">' + cooldown + '</span>' +
          '<span class="btab-slot-label">Cooldown (turns)</span>' +
        '</div>' +
      '</div>' +
      '<div class="btab-slot-rule">' + esc(SLOT_RULES.wonders) + '</div>'
    );
  }

  return (
    '<div class="btab-slot-bar">' +
      '<div class="btab-slot-item"><span class="btab-slot-val">' + available + '</span><span class="btab-slot-label">Available Slots</span></div>' +
      '<div class="btab-slot-item"><span class="btab-slot-val">' + used + ' / ' + capacity + '</span><span class="btab-slot-label">Used / Capacity</span></div>' +
    '</div>' +
    '<div class="btab-slot-rule">' + esc(SLOT_RULES[category] || "") + '</div>'
  );
}

/* ---------------------------------------------------------------------------
   REFUND PREVIEW
   --------------------------------------------------------------------------- */

var BASE_RATES = { improvements: 0.33, projects: 0.25, wonders: 0.17 };

function computeRefund(state, category, key, catalogDef) {
  var n = state.nation || {};
  var hasSalvage  = ((n.projects || {}).salvageYard    || 0) > 0;
  var hasEnhanced = ((n.wonders  || {}).enhancedSalvage || 0) > 0;
  if (!hasSalvage) return {};

  var rate = BASE_RATES[category] * (hasEnhanced ? 2 : 1);

  var basisArr = ((n.buildingBasis || {})[category] || {})[key];
  var paidCost = (Array.isArray(basisArr) && basisArr.length > 0)
    ? basisArr[basisArr.length - 1]
    : ((catalogDef && catalogDef.cost) || {});

  if (!paidCost || Object.keys(paidCost).length === 0) return {};

  var refund = {};
  var entries = Object.entries(paidCost);
  for (var i = 0; i < entries.length; i++) {
    refund[entries[i][0]] = Math.floor(entries[i][1] * rate);
  }
  return refund;
}

function renderRefundPreview(state, category, key, catalogDef, quote) {
  var n = state.nation || {};
  var hasSalvage = ((n.projects || {}).salvageYard || 0) > 0;

  if (!hasSalvage) {
    return '<div class="build-refund no-salvage">No demolish refund \u2014 build Salvage Yard (project) to recover costs</div>';
  }

  var refund = computeRefund(state, category, key, catalogDef);
  if (!refund || Object.keys(refund).length === 0) {
    return '<div class="build-refund no-salvage">Refund: $0</div>';
  }

  var parts = [];
  var refundEntries = Object.entries(refund);
  for (var i = 0; i < refundEntries.length; i++) {
    var rk = refundEntries[i][0], rv = refundEntries[i][1];
    if (rv > 0) parts.push(rk === "money" ? money(rv) : number(rv) + " " + human(rk));
  }

  var hasEnhanced = ((n.wonders || {}).enhancedSalvage || 0) > 0;
  var rate = BASE_RATES[category] * (hasEnhanced ? 2 : 1);
  var pctLabel = Math.round(rate * 100) + "%";

  return '<div class="build-refund">Demolish refund (' + esc(pctLabel) + '): ' +
    esc(parts.join(" \u00b7 ") || "$0") + '</div>';
}

/* ---------------------------------------------------------------------------
   BUILD CARD
   --------------------------------------------------------------------------- */

function renderBuildCard(state, category, key, def, quote) {
  var owned      = quote.owned       || 0;
  var maxCount   = def.maxCount      || 1;
  var canBuild   = quote.canBuild    || false;
  var canDestroy = quote.canDestroy  || false;
  var cost       = quote.cost        || {};
  var reasons    = quote.reasons     || [];
  var destroyReasons = quote.destroyReasons || [];

  var statusClass = owned > 0 ? " owned" : (!canBuild ? " locked" : " available");

  // Cost display
  var costParts = [];
  var costEntries = Object.entries(cost);
  for (var i = 0; i < costEntries.length; i++) {
    var ck = costEntries[i][0], cv = costEntries[i][1];
    if (cv > 0) costParts.push(ck === "money" ? money(cv) : number(cv) + " " + human(ck));
  }
  var costDisplay = costParts.length > 0 ? costParts.join(" \u00b7 ") : "Free";

  // Requirements
  var reqs = [];
  if (def.techRequired) reqs.push("Tech " + def.techRequired + " required");
  if (def.requires) {
    var cat = window.catalog && window.catalog.buildings;
    var reqName = (cat && cat.projects && cat.projects[def.requires] && cat.projects[def.requires].name)
               || (cat && cat.wonders  && cat.wonders[def.requires]  && cat.wonders[def.requires].name)
               || human(def.requires);
    reqs.push("Requires: " + reqName);
  }
  if (def.bonusRequirement) reqs.push(human(def.bonusRequirement) + " resource bonus required");
  var reqDisplay = reqs.length > 0 ? reqs.join(" \u00b7 ") : "No prerequisites";

  // Permanence note
  if (def.permanent) reqs.push("Permanent \u2014 cannot be demolished");

  // Owned / max display
  var atMax = owned >= maxCount;
  var ownedDisplay = owned + " / " + maxCount +
    (atMax ? ' <span class="build-max-badge">MAX</span>' : "") +
    (def.permanent ? ' <span class="build-permanent-badge">Permanent</span>' : "");

  // Blocked reasons
  var buildReasonsHtml = reasons.length > 0
    ? '<div class="build-reasons">' + esc(reasons.join(" \u00b7 ")) + '</div>'
    : '';
  var destroyReasonsHtml = (!canDestroy && owned > 0 && destroyReasons.length > 0)
    ? '<div class="build-reasons">' + esc(destroyReasons.join(" \u00b7 ")) + '</div>'
    : '';

  var refundHtml = renderRefundPreview(state, category, key, def, quote);

  return (
    '<article class="build-card' + statusClass + '" data-key="' + esc(key) + '" data-category="' + esc(category) + '">' +
      '<div class="build-header">' +
        '<div class="build-info">' +
          '<div class="build-name">' + esc(def.name || human(key)) + '</div>' +
          '<div class="build-desc">' + esc(def.description || "") + '</div>' +
          '<div class="build-effect">' + esc(def.effect || "") + '</div>' +
        '</div>' +
        '<div class="build-meta">' +
          '<div class="build-count">' + ownedDisplay + '</div>' +
          '<div class="build-cost">Cost: ' + esc(costDisplay) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="build-requirements">' + esc(reqDisplay) + '</div>' +
      refundHtml +
      '<div class="build-actions">' +
        button("Build", "build", { category: category, key: key }, canBuild && !atMax) +
        button("Demolish", "demolish", { category: category, key: key }, canDestroy && owned > 0, "danger") +
      '</div>' +
      buildReasonsHtml +
      destroyReasonsHtml +
    '</article>'
  );
}

/* ---------------------------------------------------------------------------
   GROUPED GRID - groups cards by def.category within a building category
   --------------------------------------------------------------------------- */

function renderGroupedGrid(state, buildingCategory, defs, quotes) {
  // Group building keys by their def.category field
  var groups = {};
  var groupOrder = [];
  Object.keys(defs).forEach(function(key) {
    var def = defs[key];
    var grp = def.category ? human(def.category) : "General";
    if (!groups[grp]) { groups[grp] = []; groupOrder.push(grp); }
    groups[grp].push(key);
  });

  return groupOrder.map(function(grpLabel) {
    var keys = groups[grpLabel];
    var cards = keys.map(function(key) {
      var def = defs[key];
      var quote = quotes[key] || {
        owned: 0, canBuild: false, canDestroy: false,
        reasons: ["Building data not available"], destroyReasons: [],
        cost: def.cost || {}, available: 0, used: 0, capacity: 0, cooldown: 0
      };
      return renderBuildCard(state, buildingCategory, key, def, quote);
    }).join("");

    return (
      '<div class="btab-group">' +
        '<div class="btab-group-header">' + esc(grpLabel) + '</div>' +
        '<div class="btab-group-grid">' + cards + '</div>' +
      '</div>'
    );
  }).join("");
}

/* ---------------------------------------------------------------------------
   MAIN RENDERER
   --------------------------------------------------------------------------- */

function renderBuildingsTab(state) {
  if (!window.catalog || !window.catalog.buildings) {
    return '<div class="btab-empty"><p>Building catalog is loading, please wait.</p></div>';
  }

  var n       = state.nation || {};
  var bldgs   = state.buildings || {};
  var cat     = window._buildingsCat || "improvements";
  var catDefs = window.catalog.buildings;

  var impCount  = Object.values(n.improvements || {}).reduce(function(a, b) { return a + b; }, 0);
  var projCount = Object.values(n.projects     || {}).reduce(function(a, b) { return a + b; }, 0);
  var wonCount  = Object.values(n.wonders      || {}).reduce(function(a, b) { return a + b; }, 0);

  var categories = ["improvements", "projects", "wonders"];
  var catLabels  = { improvements: "Improvements", projects: "Projects", wonders: "Wonders" };
  var catCounts  = { improvements: impCount, projects: projCount, wonders: wonCount };

  var catTabsHtml = (
    '<div class="btab-cat-tabs">' +
      categories.map(function(c) {
        var active = c === cat ? " active" : "";
        var label = catLabels[c] + (catCounts[c] > 0 ? " (" + catCounts[c] + ")" : "");
        return '<button class="btab-cat-btn' + active + '" data-btab-cat="' + esc(c) + '">' + esc(label) + '</button>';
      }).join("") +
    '</div>'
  );

  var gridsHtml = categories.map(function(c) {
    var defs   = catDefs[c] || {};
    var quotes = bldgs[c]   || {};
    var hidden = c !== cat ? " hidden" : "";
    var slotBar = renderSlotBar(state, c);
    var content = Object.keys(defs).length > 0
      ? renderGroupedGrid(state, c, defs, quotes)
      : '<div class="btab-empty">No buildings available in this category.</div>';

    return (
      '<div class="btab-grid' + hidden + '" id="btab-grid-' + esc(c) + '">' +
        slotBar +
        content +
      '</div>'
    );
  }).join("");

  return (
    '<div id="buildings-tab-content">' +
      '<div class="nation-section">' +
        '<div class="section-title"><h2>&#127959; Construction</h2></div>' +
        catTabsHtml +
        gridsHtml +
      '</div>' +
    '</div>'
  );
}

window.renderBuildingsTab = renderBuildingsTab;