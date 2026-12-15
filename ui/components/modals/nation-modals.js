"use strict";
/**
 * Nation Modals - Popup modals for the Nation tab
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * All modals are pure HTML generators. They receive state/catalog and return
 * HTML strings that are rendered inside <dialog> elements by game.js.
 */

/* ═══════════════════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════════════════ */

var esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var number= (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
var money= (v) => "$" + number(v);
var human= (s) => String(s).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data))}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
var select = (name, items, selected, disabled = false) =>
  `<select name="${esc(name)}" ${disabled ? "disabled" : ""}>${
    Object.entries(items).map(([k, v]) =>
      `<option value="${esc(k)}" ${k === selected ? "selected" : ""}>${esc(typeof v === "object" ? v.name : v)}</option>`
    ).join("")
  }</select>`;

var input = (name, value, type = "text", extra = "") =>
  `<input name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${extra}>`;

/* ═══════════════════════════════════════════════════════════════════════════
   FLAG MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function flagModalContent(state) {
var n = state.nation;
var currentFlag = n.flag;
var flagImg = currentFlag && currentFlag.type === 'uploaded'
    ? currentFlag.data
    : (currentFlag && currentFlag.image) || '';
var designed = currentFlag && currentFlag.type === 'designed';
var flagPreview = flagImg
    ? `<img src="${esc(flagImg)}" class="flag-preview" alt="Current flag">`
    : designed
      ? designedFlagPreviewHTML(currentFlag)
      : `<div class="flag-preview empty">No flag</div>`;

  return `<form method="dialog" id="flag-modal-form">
    <div class="modal-eyebrow">Nation Flag</div>
    <h2 id="nation-dialog-title">Change Flag</h2>
    <p class="muted">Upload a custom flag image or design one with the flag builder.</p>

    <div class="modal-section">
      <h3>Current Flag</h3>
      <div class="flag-current">${flagPreview}</div>
      ${currentFlag ? button("Remove Flag", "flagRemove", {}, true, "danger") : ""}
    </div>

    <div class="modal-section">
      <h3>Upload Flag Image</h3>
      <label class="file-upload">
        ${input("flagFile", "", "file", 'accept="image/png,image/jpeg,image/svg+xml"')}
        <span class="file-label">Choose image</span>
      </label>
      <p class="help">PNG, JPG, or SVG. Max 2MB.</p>
    </div>

    <div class="modal-section">
      <h3>Flag Builder</h3>
      <p class="muted">Design a flag using colored stripes.</p>
      <div class="flag-builder">
        <div class="flag-canvas" id="flag-builder-canvas">
          ${designedFlagPreviewHTML(currentFlag) || '<span class="muted">Design a flag below to preview.</span>'}
        </div>
        <div class="flag-controls">
          <label>Stripe count
            <select name="stripeCount" id="builder-stripe-count">
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3" selected>3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="6">6</option>
              <option value="7">7</option>
              <option value="8">8</option>
            </select>
          </label>
          <label>Orientation
            <select name="stripeOrientation" id="builder-stripe-orientation">
              <option value="horizontal" selected>Horizontal</option>
              <option value="vertical">Vertical</option>
            </select>
          </label>
          <div class="color-picker-grid" id="stripe-color-pickers">
            ${colorPickersHTML(3, currentFlag)}
          </div>
        </div>
      </div>
      <button type="button" class="section" data-action="flagDesignPreview">Preview Design</button>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-flag">Save Flag</button>
    </div>
  </form>`;
}

function flagDesignerModalContent(state) {
var n = state.nation;
var currentFlag = n.flag;
var eliteActive = !!(state.market && state.market.elite && state.market.elite.active);
var designLock = eliteActive ? '' : `<div class="modal-section">
      <p class="muted">🔒 Saving a <strong>designed</strong> flag requires active Elite. Uploading a flag image is free for everyone.</p>
      <button type="button" class="primary" onclick="window.openEliteMarket&&window.openEliteMarket()">Get Elite</button>
    </div>`;

  return `<form method="dialog" id="flag-designer-modal-form">
    <div class="modal-eyebrow">Flag Designer</div>
    <h2 id="nation-dialog-title">Design Your Flag</h2>
    <p class="muted">Create a custom flag using patterns, symbols, and colors. You can also upload your own image.</p>
    ${designLock}

    <div class="modal-section flag-designer-container">
      <h3>Flag Designer</h3>
      <div id="flag-designer-root">${currentFlag ? '' : ''}</div>
    </div>

    <div class="row dialog-actions">
      <button value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="flagDesignerSave">Save Flag</button>
    </div>
  </form>`;
}

function designedFlagPreviewHTML(flag) {
  if (!flag || flag.type !== 'designed') return '';
var count = Math.max(1, Math.min(8, Number(flag.stripeCount) || 3));
var orientation = flag.orientation || 'horizontal';
var colors = (flag.colors || []).slice(0, count);
var defaultColors = ['#ef4444', '#fbbf24', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6', '#f59e0b', '#10b981'];
var dir = orientation === 'horizontal' ? 'row' : 'column';
var items = colors.map((c, i) => {
var color = c || defaultColors[i % defaultColors.length];
    return `<span class="flag-stripe" style="flex:${orientation === 'horizontal' ? '1' : 'auto'};background:${esc(color)}"></span>`;
  }).join('');
  return `<div class="designed-flag" style="display:flex;flex-direction:${dir};width:100%;height:100%;border:1px solid var(--border);border-radius:4px;overflow:hidden">${items}</div>`;
}

function colorPickersHTML(count, currentFlag) {
var colors = (currentFlag && currentFlag.type === 'designed' && currentFlag.colors) || [];
var defaultColors = ['#ef4444', '#fbbf24', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6', '#f59e0b', '#10b981'];
  return Array.from({ length: Math.max(1, Math.min(8, count)) }, (_, i) => {
var color = colors[i] || defaultColors[i % defaultColors.length];
    return `<label class="color-picker">
      <input type="color" name="flagColor${i}" value="${esc(color)}">
      <span class="color-swatch" style="background:${esc(color)}"></span>
    </label>`;
  }).join('');
}

/* ═══════════════════════════════════════════════════════════════════════════
   GOVERNMENT / RELIGION MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function humanizeBonus(bonus) {
var map = {
  'gdp': 'GDP', 'happiness': 'Happiness', 'militaryStrength': 'Military Strength',
  'researchCost': 'Research Cost', 'landCost': 'Land Cost', 'infraCost': 'Infrastructure Cost',
  'techCost': 'Tech Cost', 'improvementCost': 'Improvement Cost', 'militaryUpkeep': 'Military Upkeep',
  'landUpkeep': 'Land Upkeep', 'infraUpkeep': 'Infrastructure Upkeep', 'populationGrowth': 'Population Growth',
  'militaryMorale': 'Military Morale', 'crime': 'Crime', 'pollution': 'Pollution',
  'disease': 'Disease', 'militaryGroundEfficiency': 'Ground Units', 'militaryAirEfficiency': 'Air Units',
  'militarySeaEfficiency': 'Sea Units'
};
  return map[bonus] || bonus;
}

// Format gov/rel bonus & penalty values using the real data conventions
// (see nation-tab.js formatGovBonus/formatGovPenalty for the encoding rules).
var COST_BONUS_KEYS = ['researchCost','techCost','landCost','infraCost','improvementCost',
  'landUpkeep','infraUpkeep','militaryUpkeep'];
function formatBonusPct(key, val) {
  var label = humanizeBonus(key);
  var pct = Math.round(val * 100);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    return '-' + pct + '% ' + label;
  }
  return '+' + pct + '% ' + label;
}
function formatPenaltyPct(key, val) {
  var label = humanizeBonus(key);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    var pct2 = Math.round(val * 100);
    return '+' + pct2 + '% ' + label;
  }
  if (val < 1) {
    var pct = Math.round((1 - val) * 100);
    return '-' + pct + '% ' + label;
  }
  var pct3 = Math.round(val * 100);
  return '+' + pct3 + '% ' + label;
}"use strict";
/**
 * Nation Modals - Popup modals for the Nation tab
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * All modals are pure HTML generators. They receive state/catalog and return
 * HTML strings that are rendered inside <dialog> elements by game.js.
 */

/* ═══════════════════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════════════════ */

var esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var number= (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
var money= (v) => "$" + number(v);
var human= (s) => String(s).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data))}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
var select = (name, items, selected, disabled = false) =>
  `<select name="${esc(name)}" ${disabled ? "disabled" : ""}>${
    Object.entries(items).map(([k, v]) =>
      `<option value="${esc(k)}" ${k === selected ? "selected" : ""}>${esc(typeof v === "object" ? v.name : v)}</option>`
    ).join("")
  }</select>`;

var input = (name, value, type = "text", extra = "") =>
  `<input name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${extra}>`;

/* ═══════════════════════════════════════════════════════════════════════════
   FLAG MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function flagModalContent(state) {
var n = state.nation;
var currentFlag = n.flag;
var flagImg = currentFlag && currentFlag.type === 'uploaded'
    ? currentFlag.data
    : (currentFlag && currentFlag.image) || '';
var designed = currentFlag && currentFlag.type === 'designed';
var flagPreview = flagImg
    ? `<img src="${esc(flagImg)}" class="flag-preview" alt="Current flag">`
    : designed
      ? designedFlagPreviewHTML(currentFlag)
      : `<div class="flag-preview empty">No flag</div>`;

  return `<form method="dialog" id="flag-modal-form">
    <div class="modal-eyebrow">Nation Flag</div>
    <h2 id="nation-dialog-title">Change Flag</h2>
    <p class="muted">Upload a custom flag image or design one with the flag builder.</p>

    <div class="modal-section">
      <h3>Current Flag</h3>
      <div class="flag-current">${flagPreview}</div>
      ${currentFlag ? button("Remove Flag", "flagRemove", {}, true, "danger") : ""}
    </div>

    <div class="modal-section">
      <h3>Upload Flag Image</h3>
      <label class="file-upload">
        ${input("flagFile", "", "file", 'accept="image/png,image/jpeg,image/svg+xml"')}
        <span class="file-label">Choose image</span>
      </label>
      <p class="help">PNG, JPG, or SVG. Max 2MB.</p>
    </div>

    <div class="modal-section">
      <h3>Flag Builder</h3>
      <p class="muted">Design a flag using colored stripes.</p>
      <div class="flag-builder">
        <div class="flag-canvas" id="flag-builder-canvas">
          ${designedFlagPreviewHTML(currentFlag) || '<span class="muted">Design a flag below to preview.</span>'}
        </div>
        <div class="flag-controls">
          <label>Stripe count
            <select name="stripeCount" id="builder-stripe-count">
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3" selected>3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="6">6</option>
              <option value="7">7</option>
              <option value="8">8</option>
            </select>
          </label>
          <label>Orientation
            <select name="stripeOrientation" id="builder-stripe-orientation">
              <option value="horizontal" selected>Horizontal</option>
              <option value="vertical">Vertical</option>
            </select>
          </label>
          <div class="color-picker-grid" id="stripe-color-pickers">
            ${colorPickersHTML(3, currentFlag)}
          </div>
        </div>
      </div>
      <button type="button" class="section" data-action="flagDesignPreview">Preview Design</button>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-flag">Save Flag</button>
    </div>
  </form>`;
}

function flagDesignerModalContent(state) {
var n = state.nation;
var currentFlag = n.flag;
var eliteActive = !!(state.market && state.market.elite && state.market.elite.active);
var designLock = eliteActive ? '' : `<div class="modal-section">
      <p class="muted">🔒 Saving a <strong>designed</strong> flag requires active Elite. Uploading a flag image is free for everyone.</p>
      <button type="button" class="primary" onclick="window.openEliteMarket&&window.openEliteMarket()">Get Elite</button>
    </div>`;

  return `<form method="dialog" id="flag-designer-modal-form">
    <div class="modal-eyebrow">Flag Designer</div>
    <h2 id="nation-dialog-title">Design Your Flag</h2>
    <p class="muted">Create a custom flag using patterns, symbols, and colors. You can also upload your own image.</p>
    ${designLock}

    <div class="modal-section flag-designer-container">
      <h3>Flag Designer</h3>
      <div id="flag-designer-root">${currentFlag ? '' : ''}</div>
    </div>

    <div class="row dialog-actions">
      <button value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="flagDesignerSave">Save Flag</button>
    </div>
  </form>`;
}

function designedFlagPreviewHTML(flag) {
  if (!flag || flag.type !== 'designed') return '';
var count = Math.max(1, Math.min(8, Number(flag.stripeCount) || 3));
var orientation = flag.orientation || 'horizontal';
var colors = (flag.colors || []).slice(0, count);
var defaultColors = ['#ef4444', '#fbbf24', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6', '#f59e0b', '#10b981'];
var dir = orientation === 'horizontal' ? 'row' : 'column';
var items = colors.map((c, i) => {
var color = c || defaultColors[i % defaultColors.length];
    return `<span class="flag-stripe" style="flex:${orientation === 'horizontal' ? '1' : 'auto'};background:${esc(color)}"></span>`;
  }).join('');
  return `<div class="designed-flag" style="display:flex;flex-direction:${dir};width:100%;height:100%;border:1px solid var(--border);border-radius:4px;overflow:hidden">${items}</div>`;
}

function colorPickersHTML(count, currentFlag) {
var colors = (currentFlag && currentFlag.type === 'designed' && currentFlag.colors) || [];
var defaultColors = ['#ef4444', '#fbbf24', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6', '#f59e0b', '#10b981'];
  return Array.from({ length: Math.max(1, Math.min(8, count)) }, (_, i) => {
var color = colors[i] || defaultColors[i % defaultColors.length];
    return `<label class="color-picker">
      <input type="color" name="flagColor${i}" value="${esc(color)}">
      <span class="color-swatch" style="background:${esc(color)}"></span>
    </label>`;
  }).join('');
}

/* ═══════════════════════════════════════════════════════════════════════════
   GOVERNMENT / RELIGION MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function humanizeBonus(bonus) {
var map = {
  'gdp': 'GDP', 'happiness': 'Happiness', 'militaryStrength': 'Military Strength',
  'researchCost': 'Research Cost', 'landCost': 'Land Cost', 'infraCost': 'Infrastructure Cost',
  'techCost': 'Tech Cost', 'improvementCost': 'Improvement Cost', 'militaryUpkeep': 'Military Upkeep',
  'landUpkeep': 'Land Upkeep', 'infraUpkeep': 'Infrastructure Upkeep', 'populationGrowth': 'Population Growth',
  'militaryMorale': 'Military Morale', 'crime': 'Crime', 'pollution': 'Pollution',
  'disease': 'Disease', 'militaryGroundEfficiency': 'Ground Units', 'militaryAirEfficiency': 'Air Units',
  'militarySeaEfficiency': 'Sea Units'
};
  return map[bonus] || bonus;
}

function govReligionModalContent(state, type) {
var n = state.nation;
var catalog = state.catalog || window.catalog || {};
var isGov = type === 'government';
var current = isGov ? n.government : n.religion;
var defs = isGov ? catalog?.governments : catalog?.religions;
var def = (defs && defs[current]) || null;
// Guard: catalog not loaded yet (previously crashed here with
// "Cannot read properties of undefined (reading 'governments')")
if (!defs || !Object.keys(defs).length) {
  return `<form method="dialog" id="${type}-modal-form">
    <div class="modal-eyebrow">${isGov ? 'Government' : 'Religion'}</div>
    <h2 id="nation-dialog-title">Change ${isGov ? 'Government' : 'Religion'}</h2>
    <p class="muted">The game catalog is still loading. Please close this dialog and try again in a moment.</p>
    <div class="row dialog-actions"><button type="button" value="cancel">Close</button></div>
  </form>`;
}
// True cooldown (matches server enforcement in world-nation.js)
var cdDays = isGov
  ? (n.wonders?.governmentMonument ? 7 : 14)
  : (n.wonders?.religiousMonument ? 7 : 14);
var changedDayKey = isGov ? 'governmentChangedDay' : 'religionChangedDay';
var dayNow = state.day || 0;
var cooldown = 0;
if (n[changedDayKey] !== undefined && n[changedDayKey] !== null) {
  cooldown = Math.max(0, cdDays - (dayNow - n[changedDayKey]));
}
var wonderCd = isGov ? (n.wonderEffects?.governmentCooldown || 0) : (n.wonderEffects?.religionCooldown || 0);
cooldown = Math.max(cooldown, wonderCd);
var daysRemaining = isGov
  ? (n.demandTimer?.governmentResponseDaysRemaining || 0)
  : (n.demandTimer?.religionResponseDaysRemaining || 0);
var isDemanding = isGov ? n.demandTimer?.isDemandingGovernment : n.demandTimer?.isDemandingReligion;
var hint = isGov ? n.demandTimer?.currentGovernmentHint : n.demandTimer?.currentReligionHint;
var demandedKey = isGov ? n.demandTimer?.demandedGovernment : n.demandTimer?.demandedReligion;
var demandedDef = demandedKey && defs && defs[demandedKey] ? defs[demandedKey] : null;
var lockedByStatue = isGov ? !!n.projects?.governmentStatue : !!n.projects?.religiousStatue;
var monumentUnlocked = isGov ? !!n.wonders?.governmentMonument : !!n.wonders?.religiousMonument;
// Same logic as the nation tab cards
var canChange = (!lockedByStatue || monumentUnlocked) && cooldown <= 0;

var optionsHtml = '';
  for (const [key, d] of Object.entries(defs || {})) {
var defHint = d.hints && d.hints.length > 0 ? d.hints[0] : null;
var bonusesHtml = d.bonuses && Object.keys(d.bonuses).length ? '<div class="govrel-bonuses">' + Object.entries(d.bonuses).map(function(pair){ return formatBonusPct(pair[0], pair[1]); }).join(' &bull; ') + '</div>' : '';
var penaltiesHtml = d.penalties && Object.keys(d.penalties).length ? '<div class="govrel-penalties">' + Object.entries(d.penalties).map(function(pair){ return formatPenaltyPct(pair[0], pair[1]); }).join(' &bull; ') + '</div>' : '';
    optionsHtml += `
      <div class="govrel-option ${key === current ? 'current' : ''} ${isDemanding && key === demandedKey ? 'suggested' : ''}" data-key="${esc(key)}">
        <img src="${esc(d.image || '')}" class="govrel-icon" alt="${esc(d.name)}" onerror="this.style.display='none'">
        <span class="govrel-icon-fallback">${esc(d.icon || '🏛️')}</span>
        <div class="govrel-info">
          <div class="govrel-name">${esc(d.name)}</div>
          <div class="govrel-desc">${esc(d.description || '')}</div>
          ${defHint ? `<div class="govrel-hint">Hint: ${esc(defHint)}</div>` : ''}
          ${bonusesHtml}
          ${penaltiesHtml}
        </div>
        ${isDemanding && key === demandedKey ? '<span class="govrel-favored-badge">&#9733; Favored</span>' : ''}
      </div>`;
  }

var statusHtml = '';
  if (isDemanding) {
    statusHtml = `<div class="govrel-demand"><strong>&#9888; Public Demand:</strong> The people want a change!<br><em>${esc(hint || 'Change your ' + type)}</em>${demandedDef ? '<br><small>The population favors <strong>' + esc(demandedDef.name) + '</strong></small>' : ''}<br><small>${Math.ceil(daysRemaining)} day${Math.ceil(daysRemaining) === 1 ? '' : 's'} to respond</small></div>`;
  } else if (cooldown > 0) {
    statusHtml = `<div class="govrel-cooldown"><strong>Cooldown:</strong> ${cooldown} days remaining before next ${type} change.</div>`;
  } else if (lockedByStatue && !monumentUnlocked) {
var statueName = isGov ? 'Government Statue' : 'Religious Statue';
var monumentName = isGov ? 'Government Monument' : 'Religious Monument';
    statusHtml = `<div class="govrel-locked"><strong>Locked:</strong> ${esc(statueName)} is built. Build the ${esc(monumentName)} wonder to unlock changes.</div>`;
  } else if (!canChange) {
    statusHtml = `<div class="govrel-locked"><strong>Locked:</strong> ${type} changes are not available yet.</div>`;
  }

  return `<form method="dialog" id="${type}-modal-form">
    <div class="modal-eyebrow">${isGov ? 'Government' : 'Religion'}</div>
    <h2 id="nation-dialog-title">Change ${isGov ? 'Government' : 'Religion'}</h2>
    ${statusHtml}
    <p class="muted">${esc(def?.description || '')}</p>

    <div class="govrel-grid">${optionsHtml}</div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-${type}" ${!canChange ? 'disabled' : ''}>Change ${isGov ? 'Government' : 'Religion'}</button>
    </div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   CULTURE MODAL (Food / Water / Pet)
   ═══════════════════════════════════════════════════════════════════════════ */

function cultureModalContent(state) {
var n = state.nation;
var catalog = state.catalog || window.catalog || {};
var foodOptions = catalog?.foodOptions || { pizza: 'Pizza', steak: 'Steak', cake: 'Cake', cookie: 'Cookie', burger: 'Burger', donut: 'Donut', hotdog: 'Hotdog', ramen: 'Ramen', salad: 'Salad', sushi: 'Sushi', taco: 'Taco' };
var waterOptions = catalog?.waterOptions || { water: 'Water', beer: 'Beer', coffee: 'Coffee', juice: 'Juice', milk: 'Milk', milkshake: 'Milkshake', smoothie: 'Smoothie', soda: 'Soda', wine: 'Wine', liquor: 'Liquor', 'energy-drink': 'Energy Drink' };
var petIcons = catalog?.pets || ['Cat', 'Dog', 'Eagle', 'Lion', 'Wolf', 'Dragon', 'None'];

  return `<form method="dialog" id="culture-modal-form">
    <div class="modal-eyebrow">National Culture</div>
    <h2 id="nation-dialog-title">Food, Water & Pet</h2>
    <p class="muted">Cosmetic selections shown on your nation profile. Select from all available options.</p>

    <div class="modal-section">
      <h3>National Food</h3>
      <div class="culture-grid">
        ${Object.entries(foodOptions).map(([key, label]) => `
          <label class="culture-item ${n.nationalFood === key ? 'selected' : ''}">
            <input type="radio" name="nationalFood" value="${esc(key)}" ${n.nationalFood === key ? 'checked' : ''}>
            <img src="${esc(catalog?.icon('Food', key) || '')}" class="culture-icon" alt="${esc(label)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(label)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="modal-section">
      <h3>National Water</h3>
      <div class="culture-grid">
        ${Object.entries(waterOptions).map(([key, label]) => `
          <label class="culture-item ${n.nationalWater === key ? 'selected' : ''}">
            <input type="radio" name="nationalWater" value="${esc(key)}" ${n.nationalWater === key ? 'checked' : ''}>
            <img src="${esc(catalog?.icon('Water', key) || '')}" class="culture-icon" alt="${esc(label)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(label)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="modal-section">
      <h3>National Pet</h3>
      <div class="culture-grid">
        ${petIcons.map(pet => `
          <label class="culture-item ${n.nationalPet === pet ? 'selected' : ''}">
            <input type="radio" name="nationalPet" value="${esc(pet)}" ${n.nationalPet === pet ? 'checked' : ''}>
            <span class="culture-icon">${esc(getPetIcon(pet))}</span><span class="culture-label">${esc(pet)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-culture">Save Culture</button>
    </div>
  </form>`;
}

function getPetIcon(pet) {
  if (!pet || pet === 'none' || pet === 'None') return '🚫';
  // Map common pet names to icons
  var petIcons = {
    'cat': '🐱', 'Cat': '🐱',
    'dog': '🐶', 'Dog': '🐶',
    'eagle': '🦅', 'Eagle': '🦅',
    'lion': '🦁', 'Lion': '🦁',
    'wolf': '🐺', 'Wolf': '🐺',
    'dragon': '🐉', 'Dragon': '🐉'
  };
  return petIcons[pet] || pet;
}

/* ═══════════════════════════════════════════════════════════════════════════
   EDICTS MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function edictsModalContent(state) {
var n = state.nation;
var EDICT_CATEGORIES = window.EDICT_CATEGORIES || {};
var edicts = n.edicts || {};
var unlocked = n.edictUnlocked || {};
var categoryList = Object.entries(EDICT_CATEGORIES).map(([catKey, cat]) => {
var currentStance = edicts[catKey] || Object.keys(cat.stances)[0];
var isUnlocked = unlocked[catKey] !== false;
var stanceDef = cat.stances[currentStance];

    return `<div class="edict-category ${!isUnlocked ? 'locked' : ''}">
      <div class="edict-cat-header">
        <span class="edict-cat-name">${esc(cat.name)}</span>
        <span class="edict-cat-desc">${esc(cat.description)}</span>
        ${!isUnlocked ? '<span class="edict-locked">LOCKED</span>' : ''}
      </div>
      <div class="edict-stances">
        ${Object.entries(cat.stances).map(([stanceKey, stance]) => {
var isSelected = stanceKey === currentStance;
var effectsHtml = Object.entries(stance.effects).map(([effKey, effVal]) => {
var sign = effVal > 0 ? '+' : '';
var isGood = !['pollution', 'disease', 'crime', 'upkeep', 'cost'].some(bad => effKey.includes(bad));
var color = isGood ? '#10b981' : '#ef4444';
            return `<span class="edict-effect" style="color:${esc(color)}">${sign}${effVal} ${human(effKey)}</span>`;
          }).join('');
          return `<label class="edict-stance ${isSelected ? 'selected' : ''} ${!isUnlocked ? 'locked' : ''}">
            <input type="radio" name="edict-${esc(catKey)}" value="${esc(stanceKey)}" ${isSelected ? 'checked' : ''} ${!isUnlocked ? 'disabled' : ''}>
            <span class="edict-stance-name">${esc(stance.name)}</span>
            <span class="edict-stance-desc">${esc(stance.description)}</span>
            ${isSelected ? '<span class="edict-badge">Active</span>' : ''}
            ${effectsHtml}
          </label>`;
        }).join('')}
      </div>
      ${!isUnlocked ? `<p class="edict-lock-msg">Unlock requirements not met for this edict category.</p>` : ''}
    </div>`;
  }).join('');
var anyLocked = Object.values(unlocked).some(v => v === false);

  return `<form method="dialog" id="edicts-modal-form">
    <div class="modal-eyebrow">Nation Edicts</div>
    <h2 id="nation-dialog-title">Edict Selection</h2>
    <p class="muted">Edicts are nation-wide policies. Changes have a 30-day cooldown. ${anyLocked ? 'Some categories are locked until requirements are met.' : ''}</p>

    <div class="edict-grid">${categoryList}</div>

    <div class="row dialog-actions">
      <button value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-edicts">Save Edicts</button>
    </div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   DIPLOMACY MODAL (Relationships + Treaties)
   ═══════════════════════════════════════════════════════════════════════════ */

function diplomacyModalContent(state) {
var n = state.nation;
var nations = state.nations?.filter(o => o.id !== n.id) || [];
var catalog = state.catalog || window.catalog || {};
var relationships = n.relationships || {};
var diplomaticRelations = n.diplomaticRelations || {};
var treaties = state.treaties || [];
var treatyTypes = catalog?.treatyTypes || {};
var relationTypes = ['friend', 'bestFriend', 'foe', 'nemesis'];
var relationLabels = { friend: 'Friend', bestFriend: 'Best Friend', foe: 'Foe', nemesis: 'Nemesis' };
var relationIcons = { friend: '🤝', bestFriend: '❤️', foe: '👊', nemesis: '💀' };
var currentFriends = Object.entries(relationships).filter(([id, v]) => v === 'friend').map(([id]) => id);
var currentFoes = Object.entries(relationships).filter(([id, v]) => v === 'foe').map(([id]) => id);
var currentBestFriend = Object.entries(relationships).find(([id, v]) => v === 'bestFriend')?.[0] || null;
var currentNemesis = Object.entries(relationships).find(([id, v]) => v === 'nemesis')?.[0] || null;
var maxFriends = diplomaticRelations.maxFriends || 0;
var maxFoes = diplomaticRelations.maxFoes || 0;
var canBestFriend = diplomaticRelations.canSelectBestFriend || false;
var canNemesis = diplomaticRelations.canSelectNemesis || false;

  // Treaty counts per type for this nation
var treatyCounts = {};
  for (const t of treaties) treatyCounts[t.type] = (treatyCounts[t.type] || 0) + 1;
var nationOptions = nations.map(nation => {
var rel = relationships[nation.id] || 'neutral';
var isCurrentBestFriend = nation.id === currentBestFriend;
var isCurrentNemesis = nation.id === currentNemesis;
var isFriend = currentFriends.includes(nation.id);
var isFoe = currentFoes.includes(nation.id);
var flagIcon = nation.factionKey && catalog?.icon ? catalog.icon('Colors', nation.factionKey) || '' : '';
var flagFallback = nation.factionKey && catalog?.colors?.[nation.factionKey] ? catalog.colors[nation.factionKey].name?.[0] || '?' : '?';

    return `<div class="diplo-nation ${rel !== 'neutral' ? 'active' : ''}">
      <div class="diplo-nation-info">
        <img src="${esc(flagIcon)}" class="diplo-flag" alt="${esc(nation.name)}">
        <span class="diplo-flag-fallback">${esc(flagFallback)}</span>
        <span class="diplo-name">${esc(nation.name)}</span>
        <span class="diplo-rel rel-${esc(rel)}">${esc(relationLabels[rel] || 'Neutral')}</span>
      </div>
      <div class="diplo-actions">
        ${relationTypes.map(rt => {
var disabled = false;
var reason = '';
          if (rt === 'bestFriend' && !canBestFriend) { disabled = true; reason = 'Five embassies required'; }
          if (rt === 'nemesis' && !canNemesis) { disabled = true; reason = 'Five embassies required'; }
          if ((rt === 'friend' && isFriend) || (rt === 'foe' && isFoe) ||
              (rt === 'bestFriend' && isCurrentBestFriend) || (rt === 'nemesis' && isCurrentNemesis)) {
            disabled = true; reason = 'Already set';
          }
          if (rel === rt) { disabled = true; reason = 'Current'; }
          return `<button class="diplo-btn ${rt === 'bestFriend' ? 'bf' : rt === 'nemesis' ? 'nem' : rt === 'friend' ? 'fr' : 'fo'}"
            data-action="setRelation" data-payload="${esc(JSON.stringify({ target: nation.id, relationship: rt }))}"
            ${disabled ? 'disabled' : ''} title="${esc(reason)}">${esc(relationIcons[rt])}</button>`;
        }).join('')}
        ${rel !== 'neutral' ? `<button class="diplo-btn clear" data-action="setRelation" data-payload="${esc(JSON.stringify({ target: nation.id, relationship: 'neutral' }))}" title="Clear relationship">✕</button>` : ''}
      </div>
    </div>`;
  }).join('');
var treatyList = Object.entries(treatyTypes).map(([key, def]) => {
var count = treatyCounts[key] || 0;
    return `<div class="treaty-row"><span class="treaty-name">${esc(def.name)}</span><span class="treaty-count">${count} active</span><span class="treaty-desc">${esc(def.description)}</span></div>`;
  }).join('');

  return `<form method="dialog" id="diplomacy-modal-form">
    <div class="modal-eyebrow">Diplomatic Relations</div>
    <h2 id="nation-dialog-title">Friends, Foes &amp; Treaties</h2>
    <p class="muted">Manage your nation's relationships with other nations.</p>

    <div class="diplo-summary">
      <div class="diplo-stat"><span class="diplo-stat-label">Friends</span><span class="diplo-stat-value">${currentFriends.length} / ${maxFriends}</span></div>
      <div class="diplo-stat"><span class="diplo-stat-label">Foes</span><span class="diplo-stat-value">${currentFoes.length} / ${maxFoes}</span></div>
      <div class="diplo-stat"><span class="diplo-stat-label">Best Friend</span><span class="diplo-stat-value">${currentBestFriend ? nations.find(x => x.id === currentBestFriend)?.name || 'Unknown' : 'None'}</span></div>
      <div class="diplo-stat"><span class="diplo-stat-label">Nemesis</span><span class="diplo-stat-value">${currentNemesis ? nations.find(x => x.id === currentNemesis)?.name || 'Unknown' : 'None'}</span></div>
    </div>

    <div class="diplo-section">
      <h3>Treaty Types</h3>
      <div class="treaty-grid">${treatyList || '<p class="empty">No treaty types defined.</p>'}</div>
    </div>

    <div class="diplo-section">
      <h3>Nations</h3>
      <div class="diplo-grid">${nationOptions || '<p class="empty">No other nations found.</p>'}</div>
    </div>

    <div class="row dialog-actions"><button value="cancel">Close</button></div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   STATS DETAILED MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function statsModalContent(state) {
var n = state.nation;
var nationStats = n.nationStats || {};
var improvementEffects = n.improvementEffects || {};
var projectEffects = n.projectEffects || {};
var wonderEffects = n.wonderEffects || {};
var edictEffects = n.edictEffects || {};
var happiness = nationStats.happiness || 50;
var crime = nationStats.crime || 0;
var disease = nationStats.disease || 0;
var pollution = nationStats.pollution || 0;
var environment = nationStats.environment || 50;
var literacy = nationStats.literacy || 0;
var statBlocks = [
    { key: 'happiness', name: 'Happiness', value: Math.round(happiness), icon: '😊', breakdown: [
      `Base: 50`,
      `Edict effect: ${(edictEffects.happinessModifier || 0).toFixed(1)}`,
      `Pollution penalty: -${(pollution * 0.15).toFixed(1)}`,
      `Disease penalty: -${(disease * 0.20).toFixed(1)}`,
      `Crime penalty: -${(crime * 0.10).toFixed(1)}`,
      `Literacy bonus: +${(literacy * 0.10).toFixed(1)}`,
      `Government bonus: ×${(n.governmentHappinessBonus || 1).toFixed(2)}`,
      `Religion bonus: ×${(n.religionHappinessBonus || 1).toFixed(2)}`,
    ]},
    { key: 'crime', name: 'Crime', value: Math.round(crime), icon: '🚔', breakdown: [
      `Base: 15%`,
      `Police reduction: -${(improvementEffects.crimeReduction || 0) * 100 || 0}%`,
      `SWAT reduction: -${(projectEffects.swatCrimeReduction || 0) * 100 || 0}%`,
      `Casino increase: +${(improvementEffects.crimeIncrease || 0) * 100 || 0}%`,
      `Literacy effect: -${(literacy * 0.2).toFixed(1)}%`,
      `Happiness effect: -${((happiness - 50) * 0.1).toFixed(1)}%`,
    ]},
    { key: 'disease', name: 'Disease Rate', value: Math.round(disease), icon: '🦠', breakdown: [
      `Base: 10%`,
      `Pollution effect: +${(pollution * 0.5).toFixed(1)}%`,
      `Hospital reduction: -${(improvementEffects.diseaseReduction || 0) * 100 || 0}%`,
      `Universal Healthcare: -${(wonderEffects.universalHealthcareDiseaseReduction || 0) * 100 || 0}%`,
      `Environment effect: +${((50 - environment) * 0.2).toFixed(1)}%`,
    ]},
    { key: 'pollution', name: 'Pollution', value: Math.round(pollution), icon: '🏭', breakdown: [
      `Base: ${Math.floor((n.infra / 50) + (n.population / 200000))}`,
      `Mine pollution: +${((n.improvements?.mine || 0) * 2)}`,
      `Factory pollution: +${((n.improvements?.factory || 0) * 3)}`,
      `Recycling reduction: ${(improvementEffects.pollutionReduction || 0) * 100 || 0}%`,
    ]},
    { key: 'environment', name: 'Environment', value: Math.round(environment), icon: '🌳', breakdown: [
      `Base: ${100 - pollution}`,
      `Edict modifier: ${(edictEffects.environmentModifier || 0).toFixed(1)}`,
      `Tree plantation bonus: +${(improvementEffects.treeEnvironmentBonus || 0) * 5 || 0}`,
    ]},
    { key: 'literacy', name: 'Literacy Rate', value: Math.round(literacy), icon: '📚', breakdown: [
      `Tech base: ${Math.min(5000, n.tech + (n.sharedTechnology || 0))} levels`,
      `School bonus: +${(improvementEffects.literacyBonus || 0) * 100 || 0}%`,
      `University bonus: +${(projectEffects.universityLiteracyBonus || 0) * 100 || 0}%`,
    ]},
  ];
var rows = statBlocks.map(s => `
    <div class="stat-detail">
      <div class="stat-detail-header">${s.icon} ${s.name} <span class="stat-detail-value">${s.value}${s.key === 'happiness' ? '' : '%'}</span></div>
      <ul class="stat-detail-list">${s.breakdown.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
    </div>
  `).join('');

  return `<form method="dialog" id="stats-modal-form">
    <div class="modal-eyebrow">Nation Statistics</div>
    <h2 id="nation-dialog-title">Detailed Stat Breakdown</h2>
    <p class="muted">Every factor currently affecting your nation's core statistics.</p>

    <div class="stat-detail-grid">${rows}</div>

    <div class="row dialog-actions"><button value="cancel">Close</button></div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   POPULATION DETAILED MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function citizenSayText(citizen, nation) {
  if (window.CitizenDialogSystem) {
    return CitizenDialogSystem.generateCitizenDialog(citizen, nation);
  }
  // Fallback if system not loaded
var h = citizen.happiness || 50;
  if (h >= 80) return "Life here is good.";
  if (h >= 60) return "Things are decent enough.";
  if (h >= 40) return "It gets by, but I worry.";
  return "I can't stand living here.";
}

function populationDetailedModalContent(state) {
var n = state.nation;
var nationStats = n.nationStats || {};
var improvementEffects = n.improvementEffects || {};
var projectEffects = n.projectEffects || {};
var wonderEffects = n.wonderEffects || {};

  // ── Real data from PopulationSystem ──
var popSys = window.PopulationSystem;
var overview = popSys && typeof popSys.getPopulationOverview === 'function'
    ? popSys.getPopulationOverview()
    : null;
var total = n.population || (overview ? overview.totalPopulation : 0) || 0;
var workforce = Math.floor(total * 0.6);
var dependents = total - workforce;
var foodCoverage = improvementEffects.foodCoverage || 0;
var foodStackBonus = improvementEffects.foodStackBonus || 0;
var foodTotal = foodCoverage + foodStackBonus;
var foodPct = total > 0 ? Math.min(100, Math.round((foodTotal / total) * 100)) : 0;
var waterCoverage = improvementEffects.waterCoverage || 0;
var waterStackBonus = improvementEffects.waterStackBonus || 0;
var waterTotal = waterCoverage + waterStackBonus;
var waterPct = total > 0 ? Math.min(100, Math.round((waterTotal / total) * 100)) : 0;

  // ── Demographics from real PopulationSystem age groups ──
var ageHtml = '';
  if (overview && overview.ageDistribution) {
    ageHtml = overview.ageDistribution.map((d) => {
var pct = total > 0 ? Math.round((d.count / total) * 100) : 0;
var taxable = d.taxable ? ' taxable' : '';
var mil = d.militaryEligible ? ' military-eligible' : '';
      return `<div class="age-row${taxable}${mil}">
        <span>${human(d.ageGroup)}</span>
        <span class="age-count">${number(d.count)}</span>
        <span class="age-pct">${pct}%</span>
        <div class="age-bar"><div class="age-bar-fill" style="width:${pct}%"></div></div>
      </div>`;
    }).join('');
  } else {
var ageGroups = (popSys && popSys.ageGroups) || {};
    ageHtml = Object.entries(ageGroups).map(([key, data]) => {
var count = data.count || 0;
var pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return `<div class="age-row"><span>${human(key)}</span><span class="age-count">${number(count)}</span><span class="age-pct">${pct}%</span><div class="age-bar"><div class="age-bar-fill" style="width:${pct}%"></div></div></div>`;
    }).join('');
  }

  // ── Real employment / education / vital stats ──
var empStat = overview ? overview.employment : { workforce: 0, employed: 0, unemployed: 0, unemploymentRate: '0', laborParticipation: '0' };
var eduStat = overview ? overview.education : { noEducation: '0', primary: '0', secondary: '0', higher: '0', progressingCount: 0 };
var vitalStat = overview ? overview.vitalStatistics : { birthRate: '0', deathRate: '0', migrationPolicy: 'balanced', dailyGrowthRate: '0', naturalGrowthRate: '0' };

  // ── Citizens from real PopulationSystem ──
var allCitizens = popSys && popSys.citizens
    ? Array.from(popSys.citizens.values()).filter(c => c.nationId === n.id || c.nationId === n.name)
    : [];
var citizensHtml = allCitizens.map(c => {
var job = c.job ? ` · ${esc(c.job.title || c.occupation)} (L${c.job.level || '?'})` : '';
var employed = c.isEmployed ? 'Employed' : 'Unemployed';
var retired = c.isRetired ? ' · Retired' : '';
var military = c.isMilitary ? ` · Military (${esc(c.unitType || 'unit')})` : '';
var healthCls = c.health >= 70 ? 'good' : c.health >= 40 ? 'warn' : 'bad';
var happyCls = c.happiness >= 70 ? 'good' : c.happiness >= 40 ? 'warn' : 'bad';
var loyCls = c.loyalty >= 70 ? 'good' : c.loyalty >= 40 ? 'warn' : 'bad';
    return `<div class="citizen-card">
      <div class="citizen-info">
        <div class="citizen-name">${esc(c.name)}</div>
        <div class="citizen-meta">Age ${c.age} · ${esc(c.ageGroup || 'adult')} · ${esc(c.gender || '?')} · ${esc(employed)}${retired}${military}${job}</div>
        <div class="citizen-meta">Income ${money(c.income || 0)} · Wealth ${money(c.wealth || 0)} · Class ${esc(c.socialClass || 'lower')}</div>
        <div class="citizen-meta">Education ${esc(c.education || 'none')} · Literacy ${Math.round(c.literacyScore || 0)} · Health <span class="citizen-status ${healthCls}">${Math.round(c.health || 100)}</span> · Happiness <span class="citizen-status ${happyCls}">${Math.round(c.happiness || 50)}</span> · Loyalty <span class="citizen-status ${loyCls}">${Math.round(c.loyalty || 0)}</span></div>
      </div>
      <div class="citizen-say">“${citizenSayText(c, n)}”</div>
      <div class="citizen-religion">Faith: ${esc(c.religion || n.religion || 'none')} · Ethnicity: ${esc(c.ethnicity || 'mixed')}</div>
    </div>`;
  }).slice(0, 200).join('') || '<p class="empty">No citizens found. Citizens are generated as your population grows.</p>';

  // ── Jobs from real CitizenJobSystem ──
var jobsHtml = '';
  if (window.CitizenJobSystem && typeof window.CitizenJobSystem.getJobDistribution === 'function') {
var dist = window.CitizenJobSystem.getJobDistribution(allCitizens);
var jobKeys = Object.keys(dist);
    if (jobKeys.length > 0) {
      jobsHtml = jobKeys.map(key => {
var j = dist[key];
        return `<div class="job-row">
          <span>${esc(j.title)} (${esc(j.buildingType)})</span>
          <span>Tier ${j.tier} · Level ${j.level}</span>
          <span>${number(j.count)} workers</span>
          <span>${money(Math.round(j.totalIncome / Math.max(1, j.count)))} avg income</span>
        </div>`;
      }).join('');
    } else {
      jobsHtml = '<p class="muted">No citizens currently employed.</p>';
    }
  } else {
    jobsHtml = '<p class="muted">Citizen Job System not available.</p>';
  }

  return `<form method="dialog" id="population-detailed-modal-form">
    <div class="modal-eyebrow">Population Details</div>
    <h2 id="nation-dialog-title">Population Breakdown</h2>

    <div class="pop-tabs">
      <button class="pop-tab active" data-pop-tab="demographics">Demographics</button>
      <button class="pop-tab" data-pop-tab="jobs">Jobs</button>
      <button class="pop-tab" data-pop-tab="citizens">Citizens</button>
    </div>

    <div class="pop-tab-panel active" id="pop-tab-demographics">
      <div class="pop-summary">
        <div class="pop-stat"><span class="pop-stat-label">Total Population</span><span class="pop-stat-value">${number(total)}</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Taxable Population</span><span class="pop-stat-value">${number(overview ? overview.taxablePopulation : 0)}</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Workforce</span><span class="pop-stat-value">${number(empStat.workforce)}</span><span class="pop-stat-sub">${empStat.unemploymentRate}% unemployed</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Dependents</span><span class="pop-stat-value">${number(dependents)}</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Literacy</span><span class="pop-stat-value">${number(nationStats.literacy)}%</span></div>
      </div>
      <div class="pop-stat-grid">
        <div class="pop-stat"><span class="pop-stat-label">Birth Rate</span><span class="pop-stat-value">${vitalStat.birthRate}%</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Death Rate</span><span class="pop-stat-value">${vitalStat.deathRate}%</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Daily Growth</span><span class="pop-stat-value">${vitalStat.dailyGrowthRate}%</span></div>
        <div class="pop-stat"><span class="pop-stat-label">Migration Policy</span><span class="pop-stat-value">${human(vitalStat.migrationPolicy)}</span></div>
      </div>
      <div class="pop-section"><h3>Age Distribution</h3><div class="age-grid">${ageHtml}</div></div>
      <div class="pop-section"><h3>Education</h3>
        <div class="pop-row"><span>No education:</span><span>${eduStat.noEducation}%</span></div>
        <div class="pop-row"><span>Primary:</span><span>${eduStat.primary}%</span></div>
        <div class="pop-row"><span>Secondary:</span><span>${eduStat.secondary}%</span></div>
        <div class="pop-row"><span>Higher:</span><span>${eduStat.higher}%</span></div>
        ${eduStat.progressingCount > 0 ? `<div class="pop-row"><span>In education:</span><span>${eduStat.progressingCount} progressing</span></div>` : ''}
      </div>
      <div class="pop-section"><h3>Food & Water Coverage</h3>
        <div class="coverage-row">
          <div class="coverage-item"><span class="coverage-label">Food</span><span class="coverage-value">${foodPct}%</span><div class="coverage-bar"><div class="coverage-bar-fill ${foodPct >= 100 ? 'full' : ''}" style="width:${foodPct}%"></div></div><span class="coverage-detail">${number(foodTotal)} / ${number(total)} covered</span></div>
          <div class="coverage-item"><span class="coverage-label">Water</span><span class="coverage-value">${waterPct}%</span><div class="coverage-bar"><div class="coverage-bar-fill ${waterPct >= 100 ? 'full' : ''}" style="width:${waterPct}%"></div></div><span class="coverage-detail">${number(waterTotal)} / ${number(total)} covered</span></div>
        </div>
      </div>
    </div>

    <div class="pop-tab-panel hidden" id="pop-tab-jobs">
      <p class="muted">Citizen jobs are assigned based on your buildings, projects, and wonders. Each job's income is modified by nation literacy, tech, happiness, crime, and disease.</p>
      <div class="jobs-list" id="pop-jobs-list">${jobsHtml}</div>
    </div>

    <div class="pop-tab-panel hidden" id="pop-tab-citizens">
      <p class="muted">View individual citizens of your nation. Each citizen speaks based on their stats and your government/religion. Showing up to 200 citizens.</p>
      <div class="citizens-list" id="pop-citizens-list">${citizensHtml}</div>
    </div>

    <div class="row dialog-actions"><button value="cancel">Close</button></div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   DISEASE MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

function diseaseModalContent(state) {
var n = state.nation;
var nationStats = n.nationStats || {};
var nationalDiseases = window.NATIONAL_DISEASES || { minor: [], major: [] };
var diseaseRate = nationStats.disease || 0;
var pollution = nationStats.pollution || 0;
var diseaseSpawnChance = Math.min(50, Math.max(0, diseaseRate * 0.5 + pollution * 0.3));

  // Get active outbreaks from nation state
var activeOutbreaks = n.activeOutbreaks || [];
var outbreakList = activeOutbreaks.map(o => {
var diseaseId = o.diseaseId || o.id;
var d = nationalDiseases.minor.find(d => d.id === diseaseId) ||
                nationalDiseases.major.find(d => d.id === diseaseId) ||
                { name: diseaseId, description: 'Unknown disease', severity: 'minor', effects: {} };
    return `<article class="disease-outbreak">
      <div class="disease-header"><span class="disease-name">${esc(d.name)}</span><span class="disease-severity ${d.severity}">${esc(d.severity)}</span></div>
      <div class="disease-desc">${esc(d.description || '')}</div>
      <div class="disease-effects">${Object.entries(d.effects || {}).map(([k, v]) => `<span class="disease-effect">${v > 0 ? '+' : ''}${v} ${human(k)}</span>`).join('')}</div>
      <button class="section danger" data-action="cureDisease" data-payload="${esc(JSON.stringify({ outbreakId: o.id }))}">Cure Disease ($500,000)</button>
    </article>`;
  }).join('');

  // Available national diseases that could spawn
var availableMinor = nationalDiseases.minor.slice(0, 6);
var availableMajor = nationalDiseases.major.slice(0, 6);
var availableList = [...availableMinor, ...availableMajor].map(d => {
    return `<article class="disease-available">
      <div class="disease-header"><span class="disease-name">${esc(d.name)}</span><span class="disease-severity ${d.severity}">${esc(d.severity)}</span></div>
      <div class="disease-desc">${esc(d.description || '')}</div>
      <div class="disease-effects">${Object.entries(d.effects || {}).map(([k, v]) => `<span class="disease-effect">${v > 0 ? '+' : ''}${v} ${human(k)}</span>`).join('')}</div>
      <div class="disease-cure">Cure: ${money(d.cureRequirement?.money || 0)} · ${d.cureRequirement?.time || 0} days</div>
    </article>`;
  }).join('');

  return `<form method="dialog" id="disease-modal-form">
    <div class="modal-eyebrow">National Disease</div>
    <h2 id="nation-dialog-title">Disease Control</h2>
    <p class="muted">Monitor and treat diseases affecting your nation.</p>

    <div class="disease-stats">
      <div class="disease-stat"><span class="disease-stat-label">Disease Rate</span><span class="disease-stat-value">${number(diseaseRate)}%</span></div>
      <div class="disease-stat"><span class="disease-stat-label">Spawn Chance</span><span class="disease-stat-value">${diseaseSpawnChance.toFixed(1)}% per check</span></div>
      <div class="disease-stat"><span class="disease-stat-label">Active Outbreaks</span><span class="disease-stat-value">${activeOutbreaks.length}</span></div>
    </div>

    <div class="disease-section"><h3>Active Outbreaks</h3>${outbreakList || '<p class="empty">No active disease outbreaks.</p>'}</div>

    <div class="disease-section">
      <h3>Known National Diseases</h3>
      <p class="muted">Diseases that can affect your nation.</p>
      <div class="disease-grid">${availableList || '<p class="empty">No disease data available.</p>'}</div>
    </div>

    <div class="disease-section">
      <h3>Disease Prevention</h3>
      <p class="muted">Hospitals, Universal Healthcare wonder, and high environment reduce disease.</p>
      <div class="disease-tips">
        <span class="disease-tip">🏥 Each hospital reduces disease by 5%</span>
        <span class="disease-tip">🏥 Universal Healthcare reduces disease by 35%</span>
        <span class="disease-tip">🌳 Tree plantations and recycling centers reduce pollution</span>
        <span class="disease-tip">🏭 Factories and industry increase pollution</span>
      </div>
    </div>

    <div class="row dialog-actions"><button value="cancel">Close</button></div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   PET MODAL (header pet picker)
   ═══════════════════════════════════════════════════════════════════════════ */

function petModalContent(state) {
var n = state.nation;
var PETS = (window.PET_ICONS_UNIQUE || []).slice();

  return `<form method="dialog" id="pet-modal-form">
    <div class="modal-eyebrow">National Pet</div>
    <h2 id="nation-dialog-title">Choose Your Pet</h2>
    <p class="muted">Cosmetic selection shown in your nation header. No gameplay effect.</p>

    <div class="modal-section">
      <div class="culture-grid">
        ${PETS.map(function(pet){
var selected = (n.nationalPet || '').toLowerCase() === pet.toLowerCase();
          return `<label class="culture-item ${selected ? 'selected' : ''}">
            <input type="radio" name="nationalPet" value="${esc(pet.toLowerCase())}" ${selected ? 'checked' : ''}>
            <img src="assets/images/Pets/${esc(pet)}.png" class="culture-icon" alt="${esc(pet)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(pet)}</span>
          </label>`;
        }).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-pet">Save Pet</button>
    </div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   FOOD / WATER TYPE MODALS (from coverage cards)
   ═══════════════════════════════════════════════════════════════════════════ */

function foodTypeModalContent(state) {
var n = state.nation;
var catalog = state.catalog || window.catalog || {};
var foodOptions = catalog?.foodOptions || { pizza: 'Pizza', steak: 'Steak', cake: 'Cake', cookie: 'Cookie', burger: 'Burger', donut: 'Donut', hotdog: 'Hotdog', ramen: 'Ramen', salad: 'Salad', sushi: 'Sushi', taco: 'Taco' };

  return `<form method="dialog" id="food-type-modal-form">
    <div class="modal-eyebrow">National Food</div>
    <h2 id="nation-dialog-title">Choose Your National Food</h2>
    <p class="muted">Cosmetic selection shown on the Food Coverage card. No gameplay effect.</p>

    <div class="modal-section">
      <div class="culture-grid">
        ${Object.entries(foodOptions).map(([key, label]) => `
          <label class="culture-item ${n.nationalFood === key ? 'selected' : ''}">
            <input type="radio" name="nationalFood" value="${esc(key)}" ${n.nationalFood === key ? 'checked' : ''}>
            <img src="${esc(catalog?.icon ? catalog.icon('Food', key) || '' : '')}" class="culture-icon" alt="${esc(label)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(label)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-food-type">Save Food Type</button>
    </div>
  </form>`;
}

function waterTypeModalContent(state) {
var n = state.nation;
var catalog = state.catalog || window.catalog || {};
var waterOptions = catalog?.waterOptions || { water: 'Water', beer: 'Beer', coffee: 'Coffee', juice: 'Juice', milk: 'Milk', milkshake: 'Milkshake', smoothie: 'Smoothie', soda: 'Soda', wine: 'Wine', liquor: 'Liquor', 'energy-drink': 'Energy Drink' };

  return `<form method="dialog" id="water-type-modal-form">
    <div class="modal-eyebrow">National Water</div>
    <h2 id="nation-dialog-title">Choose Your National Water</h2>
    <p class="muted">Cosmetic selection shown on the Water Coverage card. No gameplay effect.</p>

    <div class="modal-section">
      <div class="culture-grid">
        ${Object.entries(waterOptions).map(([key, label]) => `
          <label class="culture-item ${n.nationalWater === key ? 'selected' : ''}">
            <input type="radio" name="nationalWater" value="${esc(key)}" ${n.nationalWater === key ? 'checked' : ''}>
            <img src="${esc(catalog?.icon ? catalog.icon('Water', key) || '' : '')}" class="culture-icon" alt="${esc(label)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(label)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-water-type">Save Water Type</button>
    </div>
  </form>`;
}

window.NationModals = {
  flagModalContent,
  flagDesignerModalContent,
  govReligionModalContent,
  cultureModalContent,
  petModalContent,
  foodTypeModalContent,
  waterTypeModalContent,
  edictsModalContent,
  diplomacyModalContent,
  populationDetailedModalContent,
  diseaseModalContent,
  statsModalContent
};




