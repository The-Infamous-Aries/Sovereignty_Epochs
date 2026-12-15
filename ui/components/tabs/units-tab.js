"use strict";
/**
 * Units Tab - Sovereignty Epochs
 * Renders the dedicated Military Units tab with per-unit cost/upkeep cards,
 * efficiency breakdown, and buy/sell controls.
 *
 * Exports: window.renderUnitsTab(state) -> HTML string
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
   UNIT TYPE CONSTANTS
   --------------------------------------------------------------------------- */

var UNIT_TYPES = ["soldiers", "tanks", "aircraft", "ships", "spies", "missiles", "nukes"];
var UNIT_LABELS = {
  soldiers: "Soldiers", tanks: "Tanks", aircraft: "Aircraft", ships: "Ships",
  spies: "Spies", missiles: "Missiles", nukes: "Nukes"
};

/** Maps unit type to the improvementEffects key that boosts its effectiveness. */
var EFFECTIVENESS_KEY = {
  soldiers: "soldierEffectiveness",
  tanks:    "tankEffectiveness",
  aircraft: "aircraftEffectiveness",
  ships:    "shipEffectiveness",
  spies:    null,
  missiles: null,
  nukes:    null
};

/* ---------------------------------------------------------------------------
   EFFICIENCY HELPERS
   --------------------------------------------------------------------------- */

function effClass(type, n) {
  var v = (n && n.nationStats && n.nationStats.militaryEfficiency && n.nationStats.militaryEfficiency[type]) || 0;
  return v >= 1.0 ? "green" : v >= 0.75 ? "yellow" : "red";
}

function effPct(type, n) {
  var v = (n && n.nationStats && n.nationStats.militaryEfficiency && n.nationStats.militaryEfficiency[type]) || 0;
  return Math.round(v * 100);
}

/* ---------------------------------------------------------------------------
   ICON HELPER
   --------------------------------------------------------------------------- */

function unitIcon(type, state) {
  // If the owner has active Elite with a custom icon for this unit type, use it
  var custom = state && state.market && state.market.elite &&
    state.market.elite.active &&
    state.market.elite.cosmeticPrefs &&
    state.market.elite.cosmeticPrefs.militaryIcons &&
    state.market.elite.cosmeticPrefs.militaryIcons[type];
  if (custom) {
    return '<img class="game-icon" src="' + esc(custom) + '" alt="' + esc(type) + '" width="36" height="36" loading="lazy" decoding="async">';
  }
  if (!window.EmpiresAssets) return "";
  var src = window.EmpiresAssets.icon("Military", type);
  if (!src) return "";
  return '<img class="game-icon" src="' + esc(src) + '" alt="' + esc(type) + '" width="36" height="36" loading="lazy" decoding="async">';
}

/* ---------------------------------------------------------------------------
   DEFICIT BANNER
   --------------------------------------------------------------------------- */

function renderDeficitBanner(n) {
  if (!n || !n.militaryMaintenanceDeficit) return "";
  return '<div class="utab-deficit-banner">' +
    '&#9888;&#65039; Maintenance could not be paid last turn. ' +
    'Military strength is reduced by 50% until upkeep is paid.' +
    '</div>';
}

/* ---------------------------------------------------------------------------
   COST CHIPS
   --------------------------------------------------------------------------- */

function renderCostChips(cost) {
  if (!cost || typeof cost !== "object") return '<span class="utab-cost-chip">Free</span>';
  var entries = Object.entries(cost).filter(function(pair) { return Number(pair[1] || 0) > 0; });
  if (entries.length === 0) return '<span class="utab-cost-chip">Free</span>';
  return entries.map(function(pair) {
    var k = pair[0], v = pair[1];
    var label = k === "money" ? money(v) : number(v) + " " + esc(human(k));
    return '<span class="utab-cost-chip">' + label + '</span>';
  }).join("");
}

function renderUpkeepChips(type, n, catalog) {
  var upkeepDef = (catalog && catalog.unitUpkeep && catalog.unitUpkeep[type]) || {};
  var multiplier = (n && n.motionModifiers && n.motionModifiers.upkeep) || 1;
  var adjustedMoney = Math.floor((upkeepDef.money || 0) * multiplier);
  var group = upkeepDef.group || 1;
  if (adjustedMoney === 0) return '<span class="utab-cost-chip">$0 / turn</span>';
  return '<span class="utab-cost-chip">' + money(adjustedMoney) + ' per ' + esc(String(group)) + ' / turn</span>';
}

/* ---------------------------------------------------------------------------
   UNIT CARD
   --------------------------------------------------------------------------- */

function renderUnitCard(type, q, n, catalog, state) {
  var owned    = q.owned    || 0;
  var capacity = q.capacity || 0;
  var fillPct  = capacity > 0 ? Math.min(100, Math.round(owned / capacity * 100)) : 0;
  var techReq  = q.techRequired || 0;
  var reasons  = q.reasons || [];
  var canBuy   = q.canBuy  || false;
  var canSell  = q.canSell || false;
  var eClass   = effClass(type, n);
  var ePct     = effPct(type, n);
  var isLocked = reasons.length > 0 && !canBuy;

  return (
    '<article class="utab-unit-card' + (isLocked ? ' locked' : '') + '" data-unit-type="' + esc(type) + '">' +
      /* Header */
      '<div class="utab-card-header">' +
        unitIcon(type, state) +
        '<div class="utab-unit-info">' +
          '<div class="utab-unit-name">' + esc(UNIT_LABELS[type]) + '</div>' +
          '<div class="utab-unit-count">' + number(owned) + ' / ' + number(capacity) + '</div>' +
        '</div>' +
        '<span class="utab-eff-badge utab-eff-' + esc(eClass) + '">' + ePct + '% eff</span>' +
      '</div>' +
      /* Fill bar */
      '<div class="utab-fill-bar">' +
        '<div class="utab-fill-bar-inner" style="width:' + fillPct + '%"></div>' +
      '</div>' +
      /* Body */
      '<div class="utab-card-body">' +
        '<div class="utab-costs">' +
          '<span class="utab-cost-label">Cost per unit</span>' +
          '<div class="utab-cost-chips">' + renderCostChips(q.cost) + '</div>' +
        '</div>' +
        '<div class="utab-costs">' +
          '<span class="utab-cost-label">Upkeep / group / turn</span>' +
          '<div class="utab-cost-chips">' + renderUpkeepChips(type, n, catalog) + '</div>' +
        '</div>' +
        '<div class="utab-tech-req' + (techReq > 0 && (n && (n.effectiveTech || n.tech || 0)) < techReq ? ' unmet' : '') + '">' +
          (techReq > 0 ? '&#128270; Technology ' + techReq + ' required' : '&#10003; No technology requirement') +
        '</div>' +
        (reasons.length > 0
          ? '<div class="utab-reasons">&#9888; ' + esc(reasons.join(' · ')) + '</div>'
          : '') +
      '</div>' +
      /* Controls */
      '<div class="utab-controls">' +
        '<div class="utab-stepper">' +
          '<button class="utab-step-btn" data-step-type="' + esc(type) + '" data-step-delta="-10">&#8722;10</button>' +
          '<button class="utab-step-btn" data-step-type="' + esc(type) + '" data-step-delta="-1">&#8722;1</button>' +
          '<span class="utab-stepper-val" id="unit-stepper-display-' + esc(type) + '">1</span>' +
          '<button class="utab-step-btn" data-step-type="' + esc(type) + '" data-step-delta="1">+1</button>' +
          '<button class="utab-step-btn" data-step-type="' + esc(type) + '" data-step-delta="10">+10</button>' +
        '</div>' +
        '<input class="utab-qty-input" type="number"' +
          ' name="unitAmount-' + esc(type) + '"' +
          ' id="utab-qty-' + esc(type) + '"' +
          ' value="1" min="1" max="1000000" step="1">' +
        '<div class="utab-buy-sell">' +
          '<button class="primary" data-action="buyUnit"' +
            ' data-payload="' + esc(JSON.stringify({ type: type })) + '"' +
            (!canBuy ? ' disabled' : '') + '>Buy</button>' +
          '<button class="danger" data-action="sellUnit"' +
            ' data-payload="' + esc(JSON.stringify({ type: type })) + '"' +
            (!canSell || owned === 0 ? ' disabled' : '') + '>Sell</button>' +
        '</div>' +
      '</div>' +
      /* Live total (written by updateUnitButtons in game.js) */
      '<div id="unit-total-' + esc(type) + '" class="utab-total"></div>' +
      '<small class="utab-sell-note">Sell returns 50% of paid money. No resource refund.</small>' +
    '</article>'
  );
}

/* ---------------------------------------------------------------------------
   EFFICIENCY BREAKDOWN
   --------------------------------------------------------------------------- */

function renderEfficiencyRow(type, n, q) {
  var effKey     = EFFECTIVENESS_KEY[type];
  var improvBonus = effKey && n && n.improvementEffects ? (n.improvementEffects[effKey] || 0) : 0;
  var morale      = (n && n.nationStats && n.nationStats.militaryMorale) || 1;
  var finalEff    = (n && n.nationStats && n.nationStats.militaryEfficiency && n.nationStats.militaryEfficiency[type]) || 0;
  var eClass      = effClass(type, n);
  var bonusStr    = improvBonus > 0
    ? "+" + (improvBonus * 100).toFixed(1) + "%"
    : improvBonus < 0
      ? (improvBonus * 100).toFixed(1) + "%"
      : "none";

  return (
    '<div class="utab-eff-row">' +
      '<span class="utab-eff-unit">' + esc(UNIT_LABELS[type]) + '</span>' +
      '<span class="utab-eff-col">Base: 100%</span>' +
      '<span class="utab-eff-col">Improvement: ' + esc(bonusStr) + '</span>' +
      '<span class="utab-eff-col">Morale: &times;' + number(morale) + '</span>' +
      '<span class="utab-eff-badge utab-eff-' + esc(eClass) + '">Final: ' + Math.round(finalEff * 100) + '%</span>' +
    '</div>'
  );
}

function renderEfficiencySection(state) {
  var n = state.nation;
  var units = state.units || {};
  var rows = UNIT_TYPES.map(function(type) {
    return renderEfficiencyRow(type, n, units[type] || {});
  }).join("");

  return (
    '<details class="utab-eff-section nation-section" id="utab-eff-details">' +
      '<summary>&#9881;&#65039; Unit Efficiency Breakdown</summary>' +
      '<p class="utab-eff-note">' +
        'Efficiency is multiplied into every combat calculation. ' +
        'Improve it by building Barracks and Factories (improvements), ' +
        'raising national happiness, and advancing technology.' +
      '</p>' +
      '<div class="utab-eff-grid">' + rows + '</div>' +
    '</details>'
  );
}

/* ---------------------------------------------------------------------------
   MAIN RENDERER
   --------------------------------------------------------------------------- */

function renderUnitsTab(state) {
  if (!state || !state.units) {
    return '<div class="utab-empty">&#9876; Military units data is loading&hellip;</div>';
  }

  var n       = state.nation   || {};
  var units   = state.units    || {};
  var catalog = state.catalog  || {};

  var cards = UNIT_TYPES.map(function(type) {
    return renderUnitCard(type, units[type] || {
      owned: 0, capacity: 0, cost: {}, reasons: ["Data unavailable"],
      canBuy: false, canSell: false, refund: 0, techRequired: 0
    }, n, catalog, state);
  }).join("");

  return (
    '<div class="utab-wrapper">' +
      /* Page header */
      '<div class="nation-section">' +
        '<div class="utab-header">' +
          '<h1>&#9876;&#65039; Military Units</h1>' +
          '<span class="utab-balance">Treasury: <strong>' + (money(n.money || 0)) + '</strong></span>' +
        '</div>' +
        renderDeficitBanner(n) +
        '<div class="utab-grid">' + cards + '</div>' +
        renderEfficiencySection(state) +
      '</div>' +
    '</div>'
  );
}

window.renderUnitsTab = renderUnitsTab;
