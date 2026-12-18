<<<<<<< HEAD
﻿"use strict";
/**
 * User Tab - Sovereignty Epochs
 * Renders the User tab content with 5 sub-tabs:
 *   Goals, Skills, Inventory, Stats
 * (Account settings live in the top-level Settings tab.)
 *
 * All mutating actions are dispatched to game.js via data-action / data-payload
 * buttons (handled by the command() flow).
 *
 * Exports: renderUserTab(state, catalog, activeSubTab) -> HTML string
 * Sets:    window.UserTab
 */

"use strict";

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   LOCAL UI HELPERS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

var esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

var human= (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

var number= (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

var compactNumber= (value) => {
  var n = Number(value || 0);
  if (n >= 1e12) return (n / 1e12).toFixed(n >= 1e13 ? 0 : 1).replace(/\.0$/, '') + 'T';
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

var money= (value) => "$" + number(value);

var date = (value) => new Date(value).toLocaleString();

var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data || {}))}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
var select = (name, items, selected, disabled = false) =>
  `<select name="${esc(name)}" ${disabled ? "disabled" : ""}>${
    Object.entries(items)
      .map(
        ([k, v]) =>
          `<option value="${esc(k)}" ${k === selected ? "selected" : ""}>${esc(typeof v === "object" ? v.name : v)}</option>`,
      )
      .join("")
  }</select>`;

var empty = (message) => `<div class="empty">${esc(message)}</div>`;

var badge= (value, style = "") =>
  `<span class="badge ${style}">${esc(value)}</span>`;

var heading= (title, subtitle, kicker = "User Profile") =>
  `<header class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div></header>`;

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   DATA NORMALIZATION
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function icon(group, key) {
var src =
    (window.EmpireAssets && window.EmpireAssets.icon && window.EmpireAssets.icon(group, key)) ||
    null;
  if (src) return `<img class="game-icon" src="${esc(src)}" alt="${esc(key)}" width="24" height="24" loading="lazy" decoding="async">`;
  return "";
}

function normalizeMap(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    if (raw.length && Array.isArray(raw[0])) return raw.map(([, v]) => v);
    return raw;
  }
  if (raw && raw.$map && Array.isArray(raw.$map)) return raw.$map.map(([, v]) => v);
  if (typeof raw === "object") return Object.values(raw);
  return [];
}

function normalizeEntries(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (raw && raw.$map && Array.isArray(raw.$map)) return raw.$map;
  if (typeof raw === "object") return Object.entries(raw);
  return [];
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   CONSTANTS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
var SKILL_CATEGORIES = {
  Combat: ["attack", "aim", "critical", "defense", "parry"],
  Internal: ["taxation", "production", "stewardship", "discipline"],
  Foreign: ["diplomacy", "assistance", "envoys", "frugality"],
  Passive: ["luck", "coach", "promoter", "loyalty", "profligacy"],
};
var SKILL_NAMES = {
  attack: "Attack", aim: "Aim", critical: "Critical", defense: "Defense", parry: "Parry",
  taxation: "Taxation", production: "Production", stewardship: "Stewardship", discipline: "Discipline",
  diplomacy: "Diplomacy", assistance: "Assistance", envoys: "Envoys", frugality: "Frugality",
  luck: "Luck", coach: "Coach", promoter: "Promoter", loyalty: "Loyalty", profligacy: "Profligacy",
};
var SKILL_ICONS = {
  attack: "combat-attack", aim: "combat-aim", critical: "combat-critical", defense: "combat-defense", parry: "combat-parry",
  taxation: "economy-taxation", production: "economy-production", stewardship: "economy-stewardship", discipline: "economy-discipline",
  diplomacy: "foreign-diplomacy", assistance: "foreign-assistance", envoys: "foreign-envoys", frugality: "foreign-frugality",
  luck: "passive-luck", coach: "passive-coach", promoter: "passive-promoter", loyalty: "passive-loyalty", profligacy: "passive-profligacy",
};
var SUBTABS = [
  { key: "goals", label: "Goals", iconKey: "goal" },
  { key: "skills", label: "Skills", iconKey: "skill" },
  { key: "inventory", label: "Inventory", iconKey: "inventory" },
  { key: "stats", label: "Stats", iconKey: "stats" },
  { key: "tutorial", label: "Tutorial Tasks", iconKey: "tutorial" },
];
var ITEM_CATEGORY_ORDER = ["Head", "Body", "Hands", "Legs", "Feet", "Guns", "Melee", "Tools", "Other"];
var TIER_ORDER = ["Sovereign", "Epochal", "Reinforced", "Polished", "Seasoned", "Weathered", "Derelict"];
var KEY_TYPES = ["key1", "key2", "key3", "key4", "key5"];
var KEY_NAMES = { key1: "Frontier Key", key2: "Kingdom Key", key3: "Empire Key", key4: "Sovereign Key", key5: "Skeleton Key" };
var CHEST_TYPES = ["chest1", "chest2", "chest3", "chest4"];
var CHEST_NAMES = { chest1: "Frontier Cache", chest2: "Kingdom Vault", chest3: "Empire Chest", chest4: "Sovereign Treasury" };

// Resource display constants
var MINERALS = ["steel", "bronze", "lead", "aluminum", "copper", "uranium", "gasoline"];
var MINERAL_LABELS = { steel: "Steel", bronze: "Bronze", lead: "Lead", aluminum: "Aluminum", copper: "Copper", uranium: "Uranium", gasoline: "Gasoline" };
var STAGES = ["raw", "stage1", "stage2", "stage3", "manufactured"];
var STAGE_LABELS = { raw: "RAW", stage1: "S1", stage2: "S2", stage3: "S3", manufactured: "MFD" };
var STAGE_ICON_SUFFIX = { raw: "1", stage1: "2", stage2: "3", stage3: "4", manufactured: "5" };

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   UI HELPERS â€” STAR RATING
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function starRating(rating) {
var stars = parseFloat(rating || "0.0") || 0.0;
var full = Math.floor(stars);
var hasHalf = stars % 1 >= 0.5;
var html = "";
  for (let i = 1; i <= 5; i++) {
    if (i <= full) {
      html += `<span class="promotion-star promotion-star-full" title="${i} stars"></span>`;
    } else if (i === full + 1 && hasHalf) {
      html += `<span class="promotion-star promotion-star-half" title="${stars.toFixed(1)} stars"></span>`;
    } else {
      html += `<span class="promotion-star promotion-star-empty" title="${i} stars"></span>`;
    }
  }
  html += `<span class="muted" style="font-size:11px;margin-left:4px;">${stars.toFixed(1)}</span>`;
  return `<span class="promotion-star-rating" title="${stars.toFixed(1)} stars">${html}</span>`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 1: GOALS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function formatCountdown(expiresAt) {
  var diff = Math.max(0, expiresAt - Date.now());
  var h = Math.floor(diff / 3600000);
  var m = Math.floor((diff % 3600000) / 60000);
  var s = Math.floor((diff % 60000) / 1000);
  if (h > 0) return h + 'h ' + m + 'm';
  if (m > 0) return m + 'm ' + s + 's';
  return s + 's';
}

function renderGoals(state, catalog) {
  var goals = state.goals;
  if (!goals) {
    return '<section class="card promotion-card"><p class="muted">Goals are loading&hellip;</p></section>';
  }

  var activePeriod = window._goalPeriod || 'daily';
  var periods = ['daily', 'weekly', 'monthly'];
  var labels = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };

  var switcher = periods.map(function(p) {
    return '<button class="goal-period-btn' + (p === activePeriod ? ' active' : '') + '" data-goal-period="' + esc(p) + '">' + esc(labels[p]) + '</button>';
  }).join('');

  var pd = goals[activePeriod];
  if (!pd) {
    return '<section class="card promotion-card"><div class="goal-period-switcher">' + switcher + '</div><p class="muted goal-empty">No goals data for this period.</p></section>';
  }

  var n = state.nation || {};
  var pct = pd.totalGoals > 0 ? (pd.completedCount / pd.totalGoals * 100) : 0;
  var canAffordRefresh = (n.money || 0) >= pd.refreshCost;

  var periodHeader = '<div class="goal-period-header">' +
    '<div class="goal-streak">\uD83D\uDD25 Streak: ' + pd.streak + '</div>' +
    '<div class="goal-completion-meter">' +
      '<div class="goal-completion-fill" style="width:' + pct.toFixed(1) + '%"></div>' +
      '<span class="goal-completion-label">' + pd.completedCount + '/' + pd.totalGoals + ' completed</span>' +
    '</div>' +
    '<div class="goal-timer">Resets in: <span class="goal-countdown" data-expires-at="' + pd.expiresAt + '">' + formatCountdown(pd.expiresAt) + '</span></div>' +
    '<div class="goal-refresh">' + button('Refresh ($' + number(pd.refreshCost) + ')', 'refreshGoals', { period: activePeriod }, canAffordRefresh) + '</div>' +
  '</div>';

  var bonusAmounts = { daily: 500, weekly: 2500, monthly: 10000 };
  var bonusXP = bonusAmounts[activePeriod] || 0;
  var streakBonusXP = bonusXP * pd.streak;
  var bonusUnlocked = pd.completedCount >= 7;
  var claimBonusEnabled = bonusUnlocked && !pd.bonusClaimed;
  var chestIconsHtml = '';
  if (activePeriod === 'daily') chestIconsHtml = icon('loot', 'chest-chest1') + ' x' + Math.max(1, pd.streak);
  else if (activePeriod === 'weekly') chestIconsHtml = icon('loot', 'chest-chest2') + ' x' + Math.max(1, pd.streak);
  else if (activePeriod === 'monthly') chestIconsHtml = icon('loot', 'chest-chest3') + ' x1';

  var bonusPanel = '<div class="goal-bonus-panel' + (bonusUnlocked ? ' unlocked' : '') + '">' +
    '<h3 class="goal-bonus-title">\uD83C\uDFC6 7/10 Period Bonus</h3>' +
    '<div class="goal-bonus-row"><span>Base bonus</span><span class="badge goal-xp">+' + number(bonusXP) + ' XP</span></div>' +
    '<div class="goal-bonus-row"><span>Streak bonus (x' + pd.streak + ')</span><span class="badge goal-xp">+' + number(streakBonusXP) + ' XP</span></div>' +
    '<div class="goal-bonus-row"><span>Chest reward</span><span class="goal-reward-icons">' + chestIconsHtml + '</span></div>' +
    button(pd.bonusClaimed ? 'Bonus Claimed' : 'Claim 7/10 Bonus', 'claimPeriodBonus', { period: activePeriod }, claimBonusEnabled) +
  '</div>';

  var cards = pd.goals.length === 0
    ? '<p class="muted goal-empty">No goals assigned for this period yet.</p>'
    : pd.goals.map(function(g) { return renderGoalCard(g, activePeriod); }).join('');

  return '<section class="card promotion-card">' +
    '<div class="goal-period-switcher">' + switcher + '</div>' +
    periodHeader +
    bonusPanel +
    '<div class="goal-card-list">' + cards + '</div>' +
  '</section>';
}

function renderGoalCard(g, activePeriod) {
  var pct = g.target > 0 ? Math.min(g.current / g.target * 100, 100) : 0;
  var rewardIconsHtml = (g.rewardIcons || []).map(function(ri) {
    return icon('loot', ri.iconKey) + (ri.count > 1 ? '<span class="reward-count">x' + ri.count + '</span>' : '');
  }).join('');
  var claimLabel = g.claimed ? 'Claimed' : 'Claim';
  var claimEnabled = g.completed && !g.claimed;
  var cardClass = 'goal-card' + (g.completed ? ' completed' : '') + (g.claimed ? ' claimed' : '');

  return '<article class="' + cardClass + '">' +
    '<div class="goal-card-header">' +
      icon('goal', g.category || 'default') +
      '<span class="goal-title">' + esc(g.title) + '</span>' +
      '<span class="badge goal-xp">+' + number(g.xpReward) + ' XP</span>' +
    '</div>' +
    '<p class="goal-desc">' + esc(g.description || '') + '</p>' +
    '<div class="goal-progress">' +
      '<div class="goal-progress-fill" style="width:' + pct.toFixed(1) + '%"></div>' +
    '</div>' +
    '<div class="goal-card-footer">' +
      '<span class="goal-count">' + g.current + ' / ' + g.target + '</span>' +
      '<div class="goal-reward-icons">' + rewardIconsHtml + '</div>' +
      button(claimLabel, 'claimGoal', { period: activePeriod, goalId: g.id }, claimEnabled) +
    '</div>' +
  '</article>';
}
/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 2: SKILLS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderSkills(state, catalog) {
var player = state.player;
var skills = player ? player.skills : {};
var skillPoints = player ? player.skillPoints : 0;
var legendaryPoints = player ? player.legendaryPoints : 0;
var level = player ? player.level : 1;
var legendaryLevel = player ? player.legendaryLevel : 0;
var categoryCards = Object.entries(SKILL_CATEGORIES).map(([catName, skillKeys]) => {
var skillCards = skillKeys.map((key) => {
var s = skills[key] || {};
var sLevel = s.level || 0;
var sMax = 10;
var sPointsSpent = s.pointsSpent || 0;
var sLegendary = s.legendaryBonusPts || 0;
var cost = player && player.skillUpgradeCost ? player.skillUpgradeCost(key) : null;
var canUpgrade = cost != null && skillPoints >= cost && !s.isMaxed;
var canLegendary = legendaryPoints > 0 && sLevel < sMax;
var displayValue = player && player.getSkillDisplayValue ? player.getSkillDisplayValue(key) : (s.value || 0);

      return `<article class="skill-card">
        <div class="skill-header">
          <h3 class="skill-name">${icon("skill", SKILL_ICONS[key] || "skill")}${esc(SKILL_NAMES[key] || key)}</h3>
          <span class="skill-category">${catName}</span>
        </div>
        <div class="skill-body">
          <div class="skill-row">
            <span>Level</span>
            <span class="skill-value">${sLevel} / ${sMax}</span>
          </div>
          <div class="skill-row">
            <span>Value</span>
            <span class="skill-value">${esc(displayValue)}</span>
          </div>
          <div class="skill-row">
            <span>Points Spent</span>
            <span class="skill-value">${sPointsSpent}</span>
          </div>
          ${sLegendary > 0 ? `<div class="skill-row"><span>Legendary</span><span class="skill-value">+${sLegendary}</span></div>` : ""}
          ${cost != null ? `<div class="skill-row"><span>Upgrade Cost</span><span class="skill-cost">${cost} pts</span></div>` : `<div class="skill-row"><span>Status</span><span class="skill-value badge good">Maxed</span></div>`}
        </div>
        <div class="skill-actions">
          ${button("Upgrade", "allocateSkillPoint", { skillKey: key }, canUpgrade && skillPoints > 0)}
          ${button("Legendary", "allocateLegendaryPoint", { skillKey: key }, canLegendary && legendaryPoints > 0, "secondary")}
        </div>
      </article>`;
    }).join("");

    return `<section class="card promotion-card">
      <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("skill", "skill")}${esc(catName)} Skills</h2>
      <div class="skills-grid">${skillCards}</div>
    </section>`;
  }).join("");

  return `<section class="card promotion-card skills-header">
    <div class="skills-stats">
      <div class="skills-stat">
        <div class="label">Level</div>
        <div class="value">${level}</div>
        <div class="sub">Player Level</div>
      </div>
      <div class="skills-stat">
        <div class="label">Legendary Level</div>
        <div class="value">${legendaryLevel}</div>
        <div class="sub">Legendary Progress</div>
      </div>
      <div class="skills-stat">
        <div class="label">Skill Points</div>
        <div class="value">${skillPoints}</div>
        <div class="sub">Available to Spend</div>
      </div>
      <div class="skills-stat">
        <div class="label">Legendary Points</div>
        <div class="value">${legendaryPoints}</div>
        <div class="sub">Available to Spend</div>
      </div>
    </div>
  </section>
  ${categoryCards}`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 3: INVENTORY
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderInventory(state, catalog) {
var n = state.nation;
var equipment = n ? n.equipment : {};
var keys = equipment.keys || {};
var chests = equipment.chests || {};
var equipped = equipment.equipped || {};
var inventory = state.player ? state.player.inventory : [];
var resources = state.player ? state.player.resources : [];
var invLayout = state.player ? state.player.settings?.inventoryLayout : {};
var reverseTier = invLayout?.reverseTierOrder === true;
var categoryOrders = invLayout?.categoryOrder || {};

  // Equipment Slots (Weapon, Accessory, Head, Body, Hands, Legs, Feet)
var slotOrder = ["weapon", "accessory", "head", "body", "arms", "legs", "feet"];
var slotLabels = { weapon: "Weapon", accessory: "Accessory", head: "Head", body: "Body", arms: "Hands", legs: "Legs", feet: "Feet" };
var slotsHtml = slotOrder.map((slot) => {
var item = equipped[slot];
var isEmpty = !item;
    return `<article class="equipment-slot ${isEmpty ? "empty" : ""}">
      <div class="equipment-slot-label">${slotLabels[slot]}</div>
      ${isEmpty
        ? '<div class="equipment-slot-item"><div style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:10px;">â€”</div><div class="equipment-slot-name">Empty</div></div>'
        : `<div class="equipment-slot-item">
          ${icon("equipment", item.icon || "item")}
          <div class="equipment-slot-name">${esc(item.name || "Item")}</div>
          <div class="equipment-durability"><div class="equipment-durability-fill" style="width:${((item.durability || 100) / (item.maxDurability || 100)) * 100}%"></div></div>
        </div>`}
      <div class="equipment-actions">
        ${!isEmpty ? button("Unequip", "unequipItem", { itemId: item.id }, true) : ""}
      </div>
    </article>`;
  }).join("");

  // â”€â”€ Equipment Bonuses â”€â”€
var bonuses = equipment.bonuses || {};
var bonusEntries = Object.entries(bonuses).filter(([, v]) => v);
var bonusesHtml = bonusEntries.map(([key, val]) => {
var pct = key.endsWith("Pct") || key.includes("Rate") || key.includes("Chance") ? "%" : "";
    return `<span class="bonus-chip">+${number(val)}${pct} ${human(key)}</span>`;
  }).join("") || '<span class="muted">No equipment bonuses.</span>';

  // â”€â”€ Set Bonuses â”€â”€
var setBonuses = equipment.setBonuses || [];
var setBonusesHtml = setBonuses.map((sb) => {
    return `<article class="set-bonus-card">
      <div class="set-bonus-header">
        <span class="set-bonus-name">${esc(sb.name || "Set Bonus")}</span>
        <span class="set-bonus-count">${sb.pieceCount || 0}pc</span>
      </div>
      <div class="set-bonus-stats">${esc(sb.description || sb.stats || "")}</div>
    </article>`;
  }).join("") || '<p class="muted">No active set bonuses.</p>';

  // â”€â”€ Loot: Keys & Chests â”€â”€
var keysHtml = KEY_TYPES.map((kt) => {
var count = keys[kt] || 0;
var price = (window.EQUIPMENT_WORLD_BANK_PRICES && window.EQUIPMENT_WORLD_BANK_PRICES.keys && window.EQUIPMENT_WORLD_BANK_PRICES.keys[kt]) || 0;
    return `<article class="loot-card">
      <div class="loot-item-name">${icon("loot", `key-${kt}`)}${esc(KEY_NAMES[kt] || kt)}</div>
      <div class="loot-item-count">${number(count)} owned</div>
      <div class="loot-item-required">Price: ${money(price)} each</div>
      <div class="loot-actions">
        ${button("Buy Key", "buyKey", { keyType: kt, qty: 1 }, n.money >= price)}
      </div>
    </article>`;
  }).join("");
var chestsHtml = CHEST_TYPES.map((ct) => {
var count = chests[ct] || 0;
var price = (window.EQUIPMENT_WORLD_BANK_PRICES && window.EQUIPMENT_WORLD_BANK_PRICES.chests && window.EQUIPMENT_WORLD_BANK_PRICES.chests[ct]) || 0;
var keyReq = (window.EQUIPMENT_CHESTS && window.EQUIPMENT_CHESTS[ct] && window.EQUIPMENT_CHESTS[ct].keyRequired) || [];
var hasKey = keyReq.every((k) => (keys[k] || 0) > 0);
    return `<article class="loot-card">
      <div class="loot-item-name">${icon("loot", `chest-${ct}`)}${esc(CHEST_NAMES[ct] || ct)}</div>
      <div class="loot-item-count">${number(count)} owned</div>
      <div class="loot-item-required">Keys: ${keyReq.join(", ")} ${hasKey ? "âœ“" : "âœ—"}</div>
      <div class="loot-actions">
        ${button("Open Chest", "openChest", { chestKey: ct }, count > 0 && hasKey)}
        ${button("Buy Chest", "buyChest", { chestType: ct, qty: 1 }, n.money >= price)}
      </div>
    </article>`;
  }).join("");

  // â”€â”€ Inventory Items â”€â”€
var invEntries = normalizeEntries(inventory);
var itemsByCategory = {};
  ITEM_CATEGORY_ORDER.forEach((cat) => { itemsByCategory[cat] = []; });
  itemsByCategory["Other"] = [];

  invEntries.forEach((item) => {
var cat = item.category || "Other";
    if (!itemsByCategory[cat]) itemsByCategory[cat] = [];
    itemsByCategory[cat].push(item);
  });

  // Sort within each category by tier
  Object.keys(itemsByCategory).forEach((cat) => {
    itemsByCategory[cat].sort((a, b) => {
var ta = TIER_ORDER.indexOf(a.tier || "Derelict");
var tb = TIER_ORDER.indexOf(b.tier || "Derelict");
var base = reverseTier ? tb - ta : ta - tb;
      if (base !== 0) return base;
      // Apply drag-drop order override
var order = categoryOrders[cat] || [];
var ia = order.indexOf(a.id);
var ib = order.indexOf(b.id);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return 0;
    });
  });
var categoriesHtml = ITEM_CATEGORY_ORDER.filter((cat) => itemsByCategory[cat] && itemsByCategory[cat].length > 0).map((cat) => {
var items = itemsByCategory[cat];
var order = categoryOrders[cat] || [];
var itemsHtml = items.map((item) => {
var isInOrder = order.includes(item.id);
      return `<article class="inventory-item-card" data-item-id="${esc(item.id)}">
        <div class="inventory-item-header">
          <span class="inventory-item-name">${icon("item", item.icon || "item")}${esc(item.name || "Item")}</span>
          <span class="inventory-item-tier">${esc(item.tier || "Common")}</span>
        </div>
        <div class="inventory-item-stats">${esc(item.stats || "")} ${item.durability != null ? `â€¢ Durability: ${item.durability}/${item.maxDurability || 100}` : ""}</div>
        <div class="inventory-item-actions">
          ${item.category && item.category !== "Other" ? button("Equip", "equipItem", { itemId: item.id }, true) : button("Use", "useRepairItem", { itemId: item.id }, true)}
        </div>
      </article>`;
    }).join("");

    return `<div class="inventory-section">
      <div class="inventory-category-header">
        <span class="inventory-category-name">${esc(cat)}</span>
        <span class="inventory-category-count">${items.length} item${items.length !== 1 ? "s" : ""}</span>
      </div>
      <div class="inventory-grid">${itemsHtml}</div>
    </div>`;
  }).join("") || '<p class="muted">No inventory items.</p>';

  // â”€â”€ Resources â”€â”€
  // Resources are stored in nation.resources as staged minerals
  var nationResources = n ? n.resources : {};
  var resourcesGridHtml = "";

  // Build a grid of all minerals x stages (show even zero amounts for complete grid)
  resourcesGridHtml = MINERALS.map((mineral) => {
    var mineralData = nationResources[mineral] || { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 };
    var mineralLabel = MINERAL_LABELS[mineral] || mineral;
    var stageCells = STAGES.map((stage) => {
      var amount = mineralData[stage] || 0;
      var iconKey = mineral + "-" + STAGE_ICON_SUFFIX[stage];
      var stageLabel = STAGE_LABELS[stage] || stage;
      var displayAmount = compactNumber(amount);
      return `<div class="resource-grid-cell" data-mineral="${esc(mineral)}" data-stage="${esc(stage)}">
        <div class="resource-grid-header">
          <span class="resource-grid-name">${esc(mineralLabel)}</span>
          <span class="resource-grid-stage">${esc(stageLabel)}</span>
        </div>
        <div class="resource-grid-body">
          ${icon("Resources", iconKey)}
          <span class="resource-grid-amount">${esc(displayAmount)}</span>
        </div>
      </div>`;
    }).join("");
    return `<div class="resource-grid-mineral">${stageCells}</div>`;
  }).join("");

  // If no resources at all, show empty message
  if (!nationResources || Object.keys(nationResources).length === 0) {
    resourcesGridHtml = '<p class="muted" style="grid-column: 1 / -1; text-align: center; padding: 20px;">No resource data available.</p>';
  }

  return `<section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("inventory", "inventory")}Equipment</h2>
    <div class="equipment-grid">${slotsHtml}</div>
    <div class="equipment-bonuses">
      <h3 style="margin:0 0 8px 0;">Equipment Bonuses</h3>
      <div class="equipment-bonus-list">${bonusesHtml}</div>
    </div>
    <div class="set-bonuses">
      <h3 style="margin:0 0 8px 0;">Active Set Bonuses</h3>
      ${setBonusesHtml}
    </div>
  </section>

  <section class="card promotion-card inventory-section">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("loot", "loot")}Loot â€” Keys & Chests</h2>
    <div class="loot-grid">${keysHtml}${chestsHtml}</div>
  </section>

  <section class="card promotion-card inventory-section">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("item", "item")}Inventory Items</h2>
    ${categoriesHtml}
  </section>

  <section class="card promotion-card inventory-section">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("resource", "resource")}Resources</h2>
    <div class="resources-grid">${resourcesGridHtml}</div>
  </section>`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 4: STATS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderStats(state, catalog) {
var p = state.player || {};
var n = state.nation || {};
var pStats = p.statistics || {};
var nStats = n.statistics || {};
var wrestling = state.wrestling || {};
var promotion = wrestling.promotion || {};
var wStats = promotion.statistics || {};
var sports = state.sports || {};
var sportsTeams = sports.teams || {};

  // War stats (limited availability)
var warsWon = nStats.warsWon || 0;
var warsLost = nStats.warsLost || 0;
var totalUnitsKilled = nStats.totalUnitsKilled || 0;
var totalUnitsLost = nStats.totalUnitsLost || 0;

  // Sports stats per sport
var sportsHtml = Object.entries(sportsTeams).map(([nationId, teams]) => {
    if (nationId !== n.id) return "";
    return Object.entries(teams).map(([sport, team]) => {
var stats = team.stats || {};
      return `<tr>
        <td>${esc(human(sport))}</td>
        <td>${stats.wins || 0}</td>
        <td>${stats.losses || 0}</td>
        <td>${stats.draws || 0}</td>
        <td>${stats.championships || 0}</td>
        <td>${stats.totalInjuries || 0}</td>
      </tr>`;
    }).join("");
  }).join("") || '<tr><td colspan="6" class="muted">No sports teams.</td></tr>';

  // Wrestling stats
var wrestlingHtml = `
    <tr><td>Weekly Shows Held</td><td>${wStats.showsHeld || 0}</td></tr>
    <tr><td>Total Matches</td><td>${wStats.totalMatches || 0}</td></tr>
    <tr><td>Monthly PPVs</td><td>${promotion.monthlyPpvHistory ? promotion.monthlyPpvHistory.length : 0}</td></tr>
    <tr><td>Mass PPV Wins</td><td>${wStats.massPpvWins || 0}</td></tr>
    <tr><td>Mass PPV Losses</td><td>${wStats.massPpvLosses || 0}</td></tr>
    <tr><td>Wrestling Injuries</td><td>${wStats.injuriesTotal || 0}</td></tr>
    <tr><td>Fans Gained</td><td>${number(wStats.fansGainedTotal || 0)}</td></tr>
    <tr><td>Total Revenue</td><td>${money(wStats.totalRevenue || 0)}</td></tr>
  `;

  return `<section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Player Statistics</h2>
    <div class="metrics">
      <div class="metric"><small>Play Time</small><strong>${pStats.playTime || 0}</strong><p class="muted">turns played</p></div>
      <div class="metric"><small>Logins</small><strong>${number(pStats.loginsCount || 0)}</strong><p class="muted">times logged in</p></div>
      <div class="metric"><small>Nations Created</small><strong>${number(pStats.nationsCreated || 0)}</strong><p class="muted">nations founded</p></div>
      <div class="metric"><small>Battles Won</small><strong>${number(pStats.battlesWon || 0)}</strong><p class="muted">battles won</p></div>
      <div class="metric"><small>Battles Lost</small><strong>${number(pStats.battlesLost || 0)}</strong><p class="muted">battles lost</p></div>
      <div class="metric"><small>Alliances Formed</small><strong>${number(pStats.alliancesFormed || 0)}</strong><p class="muted">alliances created</p></div>
      <div class="metric"><small>Territories Claimed</small><strong>${number(pStats.territoriesClaimed || 0)}</strong><p class="muted">territories</p></div>
      <div class="metric"><small>Buildings Constructed</small><strong>${number(pStats.buildingsConstructed || 0)}</strong><p class="muted">buildings</p></div>
    </div>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Nation Statistics</h2>
    <div class="metrics">
      <div class="metric"><small>Total Turns</small><strong>${number(nStats.totalTurns || 0)}</strong></div>
      <div class="metric"><small>Wars Won</small><strong>${number(warsWon)}</strong></div>
      <div class="metric"><small>Wars Lost</small><strong>${number(warsLost)}</strong></div>
      <div class="metric"><small>Wars Fought</small><strong>${number(nStats.warsFought || 0)}</strong></div>
      <div class="metric"><small>Units Killed</small><strong>${number(totalUnitsKilled)}</strong></div>
      <div class="metric"><small>Units Lost</small><strong>${number(totalUnitsLost)}</strong></div>
      <div class="metric"><small>Treaties Signed</small><strong>${number(nStats.treatiesSigned || 0)}</strong></div>
      <div class="metric"><small>Research Completed</small><strong>${number(nStats.researchCompleted || 0)}</strong></div>
    </div>
    <div style="margin-top:16px;">
      <h3 style="margin:0 0 8px 0;">Additional Nation Stats</h3>
      <table class="stat-table">
        <tbody>
          <tr><td>Land Purchased</td><td>${number(nStats.landPurchased || 0)}</td></tr>
          <tr><td>Infra Purchased</td><td>${number(nStats.infraPurchased || 0)}</td></tr>
          <tr><td>Tech Purchased</td><td>${number(nStats.techPurchased || 0)}</td></tr>
          <tr><td>Missile Hits</td><td>${number(nStats.missileHits || 0)}</td></tr>
          <tr><td>Missile Misses</td><td>${number(nStats.missileMisses || 0)}</td></tr>
          <tr><td>Nuke Hits</td><td>${number(nStats.nukeHits || 0)}</td></tr>
          <tr><td>Nuke Misses</td><td>${number(nStats.nukeMisses || 0)}</td></tr>
          <tr><td>Immigrants Accepted</td><td>${number(nStats.immigrantsAccepted || 0)}</td></tr>
          <tr><td>Literacy Score</td><td>${number(nStats.literacyScore || 0)}</td></tr>
          <tr><td>Edicts Passed</td><td>${number(nStats.edictsPassed || 0)}</td></tr>
          <tr><td>Government Changes</td><td>${number(nStats.governmentChanges || 0)}</td></tr>
          <tr><td>Policies Enacted</td><td>${number(nStats.policiesEnacted || 0)}</td></tr>
          <tr><td>Religion Changes</td><td>${number(nStats.religionChanges || 0)}</td></tr>
          <tr><td>Forum Posts</td><td>${number(nStats.forumPostsTotal || 0)}</td></tr>
          <tr><td>Forum Threads</td><td>${number(nStats.forumThreadsCreated || 0)}</td></tr>
          <tr><td>Spy Missions</td><td>${number(nStats.spyMissions || 0)}</td></tr>
          <tr><td>Alliance Days</td><td>${number(nStats.allianceDays || 0)}</td></tr>
          <tr><td>War Days</td><td>${number(nStats.warDays || 0)}</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}War Statistics</h2>
    <p class="muted">Per-unit-type breakdowns require additional server-side data exposure.</p>
    <table class="stat-table per-unit-table">
      <thead><tr><th>Metric</th><th>Value</th></tr></thead>
      <tbody>
        <tr><td>Wars Won</td><td>${number(warsWon)}</td></tr>
        <tr><td>Wars Lost</td><td>${number(warsLost)}</td></tr>
        <tr><td>Total Units Killed</td><td>${number(totalUnitsKilled)}</td></tr>
        <tr><td>Total Units Lost</td><td>${number(totalUnitsLost)}</td></tr>
      </tbody>
    </table>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Sports Statistics</h2>
    <table class="stat-table">
      <thead><tr><th>Sport</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Championships</th><th>Injuries</th></tr></thead>
      <tbody>${sportsHtml}</tbody>
    </table>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Wrestling Statistics</h2>
    <table class="stat-table">
      <tbody>${wrestlingHtml}</tbody>
    </table>
  </section>`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB: TUTORIAL TASKS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderTutorialTasks(state) {
  var tut = window.EmpiresTutorial;
  var taskDefs = window.EmpiresTutorialTasks || [];
  if (!tut || !taskDefs) {
    return '<section class="card"><p class="muted">Tutorial tasks are loading&hellip;</p></section>';
  }

  var allComplete = tut.allTasksComplete();
  var allFinished = tut.allTasksFinished();

  if (allComplete) {
    return '<section class="card success"><h3>Tutorial Complete</h3><p>You have completed all tutorial tasks and claimed all rewards.</p></section>';
  }

  // Group tasks by category
  var categories = {};
  taskDefs.forEach(function (task) {
    var cat = task.category || 'other';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(task);
  });

  var catOrder = ['building', 'economy', 'military', 'sports', 'promotion', 'war', 'diplomacy', 'nation', 'alliance', 'world', 'social', 'news', 'fortune', 'reading', 'other'];
  var html = '<section class="tutorial-tasks">';
  html += '<p class="muted">Complete each task to earn 100 XP and a random Key or Chest. Complete all tasks for the grand completion reward.</p>';

  catOrder.forEach(function (cat) {
    var catTasks = categories[cat];
    if (!catTasks || catTasks.length === 0) return;
    var catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);
    html += '<div class="tutorial-category"><h4>' + esc(catLabel) + '</h4>';
    catTasks.forEach(function (task) {
      var current = tut.taskCurrentProgress(task);
      var isComplete = current >= task.target;
      var isClaimed = tut.taskIsClaimed(task.id);
      var pct = Math.min(100, Math.floor((current / task.target) * 100));
      var btnDisabled = !isComplete || isClaimed;
      var btnLabel = isClaimed ? 'Claimed' : (isComplete ? 'Claim Reward' : 'In Progress');
      var btnClass = isClaimed ? 'disabled' : (isComplete ? 'success' : 'disabled');
      html += '<div class="tutorial-task">' +
        '<div class="tutorial-task-info">' +
        '<strong>' + esc(task.title) + '</strong>' +
        '<p class="tutorial-task-desc">' + esc(task.description) + '</p>' +
        '</div>' +
        '<div class="tutorial-task-progress">' +
        '<div class="tutorial-progress-bar"><div class="tutorial-progress-fill" style="width:' + pct + '%"></div></div>' +
        '<span class="tutorial-progress-text">' + current + '/' + task.target + '</span>' +
        '</div>' +
        '<button class="tutorial-claim ' + btnClass + '" data-action="tutorialClaimTask" data-payload=\'{"taskId":"' + esc(task.id) + '"}\' ' + (btnDisabled ? 'disabled' : '') + '>' + esc(btnLabel) + '</button>' +
        '</div>';
    });
    html += '</div>';
  });

  html += '</section>';
  return html;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   MAIN RENDER
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderUserTab(state, catalog, activeSubTab) {
  var tut = window.EmpiresTutorial;
  var tutorialDone = tut && tut.allTasksComplete();

  // Hide tutorial sub-tab when all tasks are complete
  var visibleSubTabs = tutorialDone
    ? SUBTABS.filter((s) => s.key !== "tutorial")
    : SUBTABS;

  if (!activeSubTab || !visibleSubTabs.find((s) => s.key === activeSubTab)) {
    activeSubTab = visibleSubTabs.length > 0 ? visibleSubTabs[0].key : "inventory";
  }

  // Redirect away from tutorial if complete
  if (activeSubTab === "tutorial" && tutorialDone) {
    activeSubTab = "inventory";
  }

var n = state.nation || {};
var p = state.player || {};
var subTabsHtml = visibleSubTabs.map(
    (s) => `<button class="ruler-subtabs ${s.key === activeSubTab ? "active" : ""}" data-ruler-sub-tab="${esc(s.key)}">${icon("user", s.iconKey)}${esc(s.label)}</button>`,
  ).join("");
var content = "";
  switch (activeSubTab) {
    case "goals":
      content = renderGoals(state, catalog);
      break;
    case "skills":
      content = renderSkills(state, catalog);
      break;
    case "inventory":
      content = renderInventory(state, catalog);
      break;
    case "stats":
      content = renderStats(state, catalog);
      break;
    case "tutorial":
      content = renderTutorialTasks(state);
      break;
    default:
      content = renderGoals(state, catalog);
  }

  return `${heading(
    "User Profile",
    `Manage your nation "${esc(n.name || "Unknown")}" — skills, equipment, inventory and stats. Account settings are in the Settings tab.`,
  )}<div class="ruler-subtabs">${subTabsHtml}</div>${content}`;
}

window.RulerTab = { render: renderUserTab }; window.UserTab = window.RulerTab;
=======
﻿"use strict";
/**
 * User Tab - Sovereignty Epochs
 * Renders the User tab content with 5 sub-tabs:
 *   Goals, Skills, Inventory, Stats
 * (Account settings live in the top-level Settings tab.)
 *
 * All mutating actions are dispatched to game.js via data-action / data-payload
 * buttons (handled by the command() flow).
 *
 * Exports: renderUserTab(state, catalog, activeSubTab) -> HTML string
 * Sets:    window.UserTab
 */

"use strict";

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   LOCAL UI HELPERS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

var esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

var human= (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

var number= (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

var compactNumber= (value) => {
  var n = Number(value || 0);
  if (n >= 1e12) return (n / 1e12).toFixed(n >= 1e13 ? 0 : 1).replace(/\.0$/, '') + 'T';
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

var money= (value) => "$" + number(value);

var date = (value) => new Date(value).toLocaleString();

var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data || {}))}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
var select = (name, items, selected, disabled = false) =>
  `<select name="${esc(name)}" ${disabled ? "disabled" : ""}>${
    Object.entries(items)
      .map(
        ([k, v]) =>
          `<option value="${esc(k)}" ${k === selected ? "selected" : ""}>${esc(typeof v === "object" ? v.name : v)}</option>`,
      )
      .join("")
  }</select>`;

var empty = (message) => `<div class="empty">${esc(message)}</div>`;

var badge= (value, style = "") =>
  `<span class="badge ${style}">${esc(value)}</span>`;

var heading= (title, subtitle, kicker = "User Profile") =>
  `<header class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div></header>`;

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   DATA NORMALIZATION
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function icon(group, key) {
var src =
    (window.EmpireAssets && window.EmpireAssets.icon && window.EmpireAssets.icon(group, key)) ||
    null;
  if (src) return `<img class="game-icon" src="${esc(src)}" alt="${esc(key)}" width="24" height="24" loading="lazy" decoding="async">`;
  return "";
}

function normalizeMap(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    if (raw.length && Array.isArray(raw[0])) return raw.map(([, v]) => v);
    return raw;
  }
  if (raw && raw.$map && Array.isArray(raw.$map)) return raw.$map.map(([, v]) => v);
  if (typeof raw === "object") return Object.values(raw);
  return [];
}

function normalizeEntries(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (raw && raw.$map && Array.isArray(raw.$map)) return raw.$map;
  if (typeof raw === "object") return Object.entries(raw);
  return [];
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   CONSTANTS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
var SKILL_CATEGORIES = {
  Combat: ["attack", "aim", "critical", "defense", "parry"],
  Internal: ["taxation", "production", "stewardship", "discipline"],
  Foreign: ["diplomacy", "assistance", "envoys", "frugality"],
  Passive: ["luck", "coach", "promoter", "loyalty", "profligacy"],
};
var SKILL_NAMES = {
  attack: "Attack", aim: "Aim", critical: "Critical", defense: "Defense", parry: "Parry",
  taxation: "Taxation", production: "Production", stewardship: "Stewardship", discipline: "Discipline",
  diplomacy: "Diplomacy", assistance: "Assistance", envoys: "Envoys", frugality: "Frugality",
  luck: "Luck", coach: "Coach", promoter: "Promoter", loyalty: "Loyalty", profligacy: "Profligacy",
};
var SKILL_ICONS = {
  attack: "combat-attack", aim: "combat-aim", critical: "combat-critical", defense: "combat-defense", parry: "combat-parry",
  taxation: "economy-taxation", production: "economy-production", stewardship: "economy-stewardship", discipline: "economy-discipline",
  diplomacy: "foreign-diplomacy", assistance: "foreign-assistance", envoys: "foreign-envoys", frugality: "foreign-frugality",
  luck: "passive-luck", coach: "passive-coach", promoter: "passive-promoter", loyalty: "passive-loyalty", profligacy: "passive-profligacy",
};
var SUBTABS = [
  { key: "goals", label: "Goals", iconKey: "goal" },
  { key: "skills", label: "Skills", iconKey: "skill" },
  { key: "inventory", label: "Inventory", iconKey: "inventory" },
  { key: "stats", label: "Stats", iconKey: "stats" },
  { key: "tutorial", label: "Tutorial Tasks", iconKey: "tutorial" },
];
var ITEM_CATEGORY_ORDER = ["Head", "Body", "Hands", "Legs", "Feet", "Guns", "Melee", "Tools", "Other"];
var TIER_ORDER = ["Sovereign", "Epochal", "Reinforced", "Polished", "Seasoned", "Weathered", "Derelict"];
var KEY_TYPES = ["key1", "key2", "key3", "key4", "key5"];
var KEY_NAMES = { key1: "Frontier Key", key2: "Kingdom Key", key3: "Empire Key", key4: "Sovereign Key", key5: "Skeleton Key" };
var CHEST_TYPES = ["chest1", "chest2", "chest3", "chest4"];
var CHEST_NAMES = { chest1: "Frontier Cache", chest2: "Kingdom Vault", chest3: "Empire Chest", chest4: "Sovereign Treasury" };

// Resource display constants
var MINERALS = ["steel", "bronze", "lead", "aluminum", "copper", "uranium", "gasoline"];
var MINERAL_LABELS = { steel: "Steel", bronze: "Bronze", lead: "Lead", aluminum: "Aluminum", copper: "Copper", uranium: "Uranium", gasoline: "Gasoline" };
var STAGES = ["raw", "stage1", "stage2", "stage3", "manufactured"];
var STAGE_LABELS = { raw: "RAW", stage1: "S1", stage2: "S2", stage3: "S3", manufactured: "MFD" };
var STAGE_ICON_SUFFIX = { raw: "1", stage1: "2", stage2: "3", stage3: "4", manufactured: "5" };

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   UI HELPERS â€” STAR RATING
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function starRating(rating) {
var stars = parseFloat(rating || "0.0") || 0.0;
var full = Math.floor(stars);
var hasHalf = stars % 1 >= 0.5;
var html = "";
  for (let i = 1; i <= 5; i++) {
    if (i <= full) {
      html += `<span class="promotion-star promotion-star-full" title="${i} stars"></span>`;
    } else if (i === full + 1 && hasHalf) {
      html += `<span class="promotion-star promotion-star-half" title="${stars.toFixed(1)} stars"></span>`;
    } else {
      html += `<span class="promotion-star promotion-star-empty" title="${i} stars"></span>`;
    }
  }
  html += `<span class="muted" style="font-size:11px;margin-left:4px;">${stars.toFixed(1)}</span>`;
  return `<span class="promotion-star-rating" title="${stars.toFixed(1)} stars">${html}</span>`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 1: GOALS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function formatCountdown(expiresAt) {
  var diff = Math.max(0, expiresAt - Date.now());
  var h = Math.floor(diff / 3600000);
  var m = Math.floor((diff % 3600000) / 60000);
  var s = Math.floor((diff % 60000) / 1000);
  if (h > 0) return h + 'h ' + m + 'm';
  if (m > 0) return m + 'm ' + s + 's';
  return s + 's';
}

function renderGoals(state, catalog) {
  var goals = state.goals;
  if (!goals) {
    return '<section class="card promotion-card"><p class="muted">Goals are loading&hellip;</p></section>';
  }

  var activePeriod = window._goalPeriod || 'daily';
  var periods = ['daily', 'weekly', 'monthly'];
  var labels = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };

  var switcher = periods.map(function(p) {
    return '<button class="goal-period-btn' + (p === activePeriod ? ' active' : '') + '" data-goal-period="' + esc(p) + '">' + esc(labels[p]) + '</button>';
  }).join('');

  var pd = goals[activePeriod];
  if (!pd) {
    return '<section class="card promotion-card"><div class="goal-period-switcher">' + switcher + '</div><p class="muted goal-empty">No goals data for this period.</p></section>';
  }

  var n = state.nation || {};
  var pct = pd.totalGoals > 0 ? (pd.completedCount / pd.totalGoals * 100) : 0;
  var canAffordRefresh = (n.money || 0) >= pd.refreshCost;

  var periodHeader = '<div class="goal-period-header">' +
    '<div class="goal-streak">\uD83D\uDD25 Streak: ' + pd.streak + '</div>' +
    '<div class="goal-completion-meter">' +
      '<div class="goal-completion-fill" style="width:' + pct.toFixed(1) + '%"></div>' +
      '<span class="goal-completion-label">' + pd.completedCount + '/' + pd.totalGoals + ' completed</span>' +
    '</div>' +
    '<div class="goal-timer">Resets in: <span class="goal-countdown" data-expires-at="' + pd.expiresAt + '">' + formatCountdown(pd.expiresAt) + '</span></div>' +
    '<div class="goal-refresh">' + button('Refresh ($' + number(pd.refreshCost) + ')', 'refreshGoals', { period: activePeriod }, canAffordRefresh) + '</div>' +
  '</div>';

  var bonusAmounts = { daily: 500, weekly: 2500, monthly: 10000 };
  var bonusXP = bonusAmounts[activePeriod] || 0;
  var streakBonusXP = bonusXP * pd.streak;
  var bonusUnlocked = pd.completedCount >= 7;
  var claimBonusEnabled = bonusUnlocked && !pd.bonusClaimed;
  var chestIconsHtml = '';
  if (activePeriod === 'daily') chestIconsHtml = icon('loot', 'chest-chest1') + ' x' + Math.max(1, pd.streak);
  else if (activePeriod === 'weekly') chestIconsHtml = icon('loot', 'chest-chest2') + ' x' + Math.max(1, pd.streak);
  else if (activePeriod === 'monthly') chestIconsHtml = icon('loot', 'chest-chest3') + ' x1';

  var bonusPanel = '<div class="goal-bonus-panel' + (bonusUnlocked ? ' unlocked' : '') + '">' +
    '<h3 class="goal-bonus-title">\uD83C\uDFC6 7/10 Period Bonus</h3>' +
    '<div class="goal-bonus-row"><span>Base bonus</span><span class="badge goal-xp">+' + number(bonusXP) + ' XP</span></div>' +
    '<div class="goal-bonus-row"><span>Streak bonus (x' + pd.streak + ')</span><span class="badge goal-xp">+' + number(streakBonusXP) + ' XP</span></div>' +
    '<div class="goal-bonus-row"><span>Chest reward</span><span class="goal-reward-icons">' + chestIconsHtml + '</span></div>' +
    button(pd.bonusClaimed ? 'Bonus Claimed' : 'Claim 7/10 Bonus', 'claimPeriodBonus', { period: activePeriod }, claimBonusEnabled) +
  '</div>';

  var cards = pd.goals.length === 0
    ? '<p class="muted goal-empty">No goals assigned for this period yet.</p>'
    : pd.goals.map(function(g) { return renderGoalCard(g, activePeriod); }).join('');

  return '<section class="card promotion-card">' +
    '<div class="goal-period-switcher">' + switcher + '</div>' +
    periodHeader +
    bonusPanel +
    '<div class="goal-card-list">' + cards + '</div>' +
  '</section>';
}

function renderGoalCard(g, activePeriod) {
  var pct = g.target > 0 ? Math.min(g.current / g.target * 100, 100) : 0;
  var rewardIconsHtml = (g.rewardIcons || []).map(function(ri) {
    return icon('loot', ri.iconKey) + (ri.count > 1 ? '<span class="reward-count">x' + ri.count + '</span>' : '');
  }).join('');
  var claimLabel = g.claimed ? 'Claimed' : 'Claim';
  var claimEnabled = g.completed && !g.claimed;
  var cardClass = 'goal-card' + (g.completed ? ' completed' : '') + (g.claimed ? ' claimed' : '');

  return '<article class="' + cardClass + '">' +
    '<div class="goal-card-header">' +
      icon('goal', g.category || 'default') +
      '<span class="goal-title">' + esc(g.title) + '</span>' +
      '<span class="badge goal-xp">+' + number(g.xpReward) + ' XP</span>' +
    '</div>' +
    '<p class="goal-desc">' + esc(g.description || '') + '</p>' +
    '<div class="goal-progress">' +
      '<div class="goal-progress-fill" style="width:' + pct.toFixed(1) + '%"></div>' +
    '</div>' +
    '<div class="goal-card-footer">' +
      '<span class="goal-count">' + g.current + ' / ' + g.target + '</span>' +
      '<div class="goal-reward-icons">' + rewardIconsHtml + '</div>' +
      button(claimLabel, 'claimGoal', { period: activePeriod, goalId: g.id }, claimEnabled) +
    '</div>' +
  '</article>';
}
/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 2: SKILLS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderSkills(state, catalog) {
var player = state.player;
var skills = player ? player.skills : {};
var skillPoints = player ? player.skillPoints : 0;
var legendaryPoints = player ? player.legendaryPoints : 0;
var level = player ? player.level : 1;
var legendaryLevel = player ? player.legendaryLevel : 0;
var categoryCards = Object.entries(SKILL_CATEGORIES).map(([catName, skillKeys]) => {
var skillCards = skillKeys.map((key) => {
var s = skills[key] || {};
var sLevel = s.level || 0;
var sMax = 10;
var sPointsSpent = s.pointsSpent || 0;
var sLegendary = s.legendaryBonusPts || 0;
var cost = player && player.skillUpgradeCost ? player.skillUpgradeCost(key) : null;
var canUpgrade = cost != null && skillPoints >= cost && !s.isMaxed;
var canLegendary = legendaryPoints > 0 && sLevel < sMax;
var displayValue = player && player.getSkillDisplayValue ? player.getSkillDisplayValue(key) : (s.value || 0);

      return `<article class="skill-card">
        <div class="skill-header">
          <h3 class="skill-name">${icon("skill", SKILL_ICONS[key] || "skill")}${esc(SKILL_NAMES[key] || key)}</h3>
          <span class="skill-category">${catName}</span>
        </div>
        <div class="skill-body">
          <div class="skill-row">
            <span>Level</span>
            <span class="skill-value">${sLevel} / ${sMax}</span>
          </div>
          <div class="skill-row">
            <span>Value</span>
            <span class="skill-value">${esc(displayValue)}</span>
          </div>
          <div class="skill-row">
            <span>Points Spent</span>
            <span class="skill-value">${sPointsSpent}</span>
          </div>
          ${sLegendary > 0 ? `<div class="skill-row"><span>Legendary</span><span class="skill-value">+${sLegendary}</span></div>` : ""}
          ${cost != null ? `<div class="skill-row"><span>Upgrade Cost</span><span class="skill-cost">${cost} pts</span></div>` : `<div class="skill-row"><span>Status</span><span class="skill-value badge good">Maxed</span></div>`}
        </div>
        <div class="skill-actions">
          ${button("Upgrade", "allocateSkillPoint", { skillKey: key }, canUpgrade && skillPoints > 0)}
          ${button("Legendary", "allocateLegendaryPoint", { skillKey: key }, canLegendary && legendaryPoints > 0, "secondary")}
        </div>
      </article>`;
    }).join("");

    return `<section class="card promotion-card">
      <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("skill", "skill")}${esc(catName)} Skills</h2>
      <div class="skills-grid">${skillCards}</div>
    </section>`;
  }).join("");

  return `<section class="card promotion-card skills-header">
    <div class="skills-stats">
      <div class="skills-stat">
        <div class="label">Level</div>
        <div class="value">${level}</div>
        <div class="sub">Player Level</div>
      </div>
      <div class="skills-stat">
        <div class="label">Legendary Level</div>
        <div class="value">${legendaryLevel}</div>
        <div class="sub">Legendary Progress</div>
      </div>
      <div class="skills-stat">
        <div class="label">Skill Points</div>
        <div class="value">${skillPoints}</div>
        <div class="sub">Available to Spend</div>
      </div>
      <div class="skills-stat">
        <div class="label">Legendary Points</div>
        <div class="value">${legendaryPoints}</div>
        <div class="sub">Available to Spend</div>
      </div>
    </div>
  </section>
  ${categoryCards}`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 3: INVENTORY
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderInventory(state, catalog) {
var n = state.nation;
var equipment = n ? n.equipment : {};
var keys = equipment.keys || {};
var chests = equipment.chests || {};
var equipped = equipment.equipped || {};
var inventory = state.player ? state.player.inventory : [];
var resources = state.player ? state.player.resources : [];
var invLayout = state.player ? state.player.settings?.inventoryLayout : {};
var reverseTier = invLayout?.reverseTierOrder === true;
var categoryOrders = invLayout?.categoryOrder || {};

  // â”€â”€ Equipment Slots (Head, Body, Hands, Legs, Feet, Weapon) â”€â”€
var slotOrder = ["head", "body", "arms", "legs", "feet", "weapon"];
var slotLabels = { head: "Head", body: "Body", arms: "Hands", legs: "Legs", feet: "Feet", weapon: "Weapon" };
var slotsHtml = slotOrder.map((slot) => {
var item = equipped[slot];
var isEmpty = !item;
    return `<article class="equipment-slot ${isEmpty ? "empty" : ""}">
      <div class="equipment-slot-label">${slotLabels[slot]}</div>
      ${isEmpty
        ? '<div class="equipment-slot-item"><div style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:10px;">â€”</div><div class="equipment-slot-name">Empty</div></div>'
        : `<div class="equipment-slot-item">
          ${icon("equipment", item.icon || "item")}
          <div class="equipment-slot-name">${esc(item.name || "Item")}</div>
          <div class="equipment-durability"><div class="equipment-durability-fill" style="width:${((item.durability || 100) / (item.maxDurability || 100)) * 100}%"></div></div>
        </div>`}
      <div class="equipment-actions">
        ${!isEmpty ? button("Unequip", "unequipItem", { itemId: item.id }, true) : ""}
      </div>
    </article>`;
  }).join("");

  // â”€â”€ Equipment Bonuses â”€â”€
var bonuses = equipment.bonuses || {};
var bonusEntries = Object.entries(bonuses).filter(([, v]) => v);
var bonusesHtml = bonusEntries.map(([key, val]) => {
var pct = key.endsWith("Pct") || key.includes("Rate") || key.includes("Chance") ? "%" : "";
    return `<span class="bonus-chip">+${number(val)}${pct} ${human(key)}</span>`;
  }).join("") || '<span class="muted">No equipment bonuses.</span>';

  // â”€â”€ Set Bonuses â”€â”€
var setBonuses = equipment.setBonuses || [];
var setBonusesHtml = setBonuses.map((sb) => {
    return `<article class="set-bonus-card">
      <div class="set-bonus-header">
        <span class="set-bonus-name">${esc(sb.name || "Set Bonus")}</span>
        <span class="set-bonus-count">${sb.pieceCount || 0}pc</span>
      </div>
      <div class="set-bonus-stats">${esc(sb.description || sb.stats || "")}</div>
    </article>`;
  }).join("") || '<p class="muted">No active set bonuses.</p>';

  // â”€â”€ Loot: Keys & Chests â”€â”€
var keysHtml = KEY_TYPES.map((kt) => {
var count = keys[kt] || 0;
var price = (window.EQUIPMENT_WORLD_BANK_PRICES && window.EQUIPMENT_WORLD_BANK_PRICES.keys && window.EQUIPMENT_WORLD_BANK_PRICES.keys[kt]) || 0;
    return `<article class="loot-card">
      <div class="loot-item-name">${icon("loot", `key-${kt}`)}${esc(KEY_NAMES[kt] || kt)}</div>
      <div class="loot-item-count">${number(count)} owned</div>
      <div class="loot-item-required">Price: ${money(price)} each</div>
      <div class="loot-actions">
        ${button("Buy Key", "buyKey", { keyType: kt, qty: 1 }, n.money >= price)}
      </div>
    </article>`;
  }).join("");
var chestsHtml = CHEST_TYPES.map((ct) => {
var count = chests[ct] || 0;
var price = (window.EQUIPMENT_WORLD_BANK_PRICES && window.EQUIPMENT_WORLD_BANK_PRICES.chests && window.EQUIPMENT_WORLD_BANK_PRICES.chests[ct]) || 0;
var keyReq = (window.EQUIPMENT_CHESTS && window.EQUIPMENT_CHESTS[ct] && window.EQUIPMENT_CHESTS[ct].keyRequired) || [];
var hasKey = keyReq.every((k) => (keys[k] || 0) > 0);
    return `<article class="loot-card">
      <div class="loot-item-name">${icon("loot", `chest-${ct}`)}${esc(CHEST_NAMES[ct] || ct)}</div>
      <div class="loot-item-count">${number(count)} owned</div>
      <div class="loot-item-required">Keys: ${keyReq.join(", ")} ${hasKey ? "âœ“" : "âœ—"}</div>
      <div class="loot-actions">
        ${button("Open Chest", "openChest", { chestKey: ct }, count > 0 && hasKey)}
        ${button("Buy Chest", "buyChest", { chestType: ct, qty: 1 }, n.money >= price)}
      </div>
    </article>`;
  }).join("");

  // â”€â”€ Inventory Items â”€â”€
var invEntries = normalizeEntries(inventory);
var itemsByCategory = {};
  ITEM_CATEGORY_ORDER.forEach((cat) => { itemsByCategory[cat] = []; });
  itemsByCategory["Other"] = [];

  invEntries.forEach((item) => {
var cat = item.category || "Other";
    if (!itemsByCategory[cat]) itemsByCategory[cat] = [];
    itemsByCategory[cat].push(item);
  });

  // Sort within each category by tier
  Object.keys(itemsByCategory).forEach((cat) => {
    itemsByCategory[cat].sort((a, b) => {
var ta = TIER_ORDER.indexOf(a.tier || "Derelict");
var tb = TIER_ORDER.indexOf(b.tier || "Derelict");
var base = reverseTier ? tb - ta : ta - tb;
      if (base !== 0) return base;
      // Apply drag-drop order override
var order = categoryOrders[cat] || [];
var ia = order.indexOf(a.id);
var ib = order.indexOf(b.id);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return 0;
    });
  });
var categoriesHtml = ITEM_CATEGORY_ORDER.filter((cat) => itemsByCategory[cat] && itemsByCategory[cat].length > 0).map((cat) => {
var items = itemsByCategory[cat];
var order = categoryOrders[cat] || [];
var itemsHtml = items.map((item) => {
var isInOrder = order.includes(item.id);
      return `<article class="inventory-item-card" data-item-id="${esc(item.id)}">
        <div class="inventory-item-header">
          <span class="inventory-item-name">${icon("item", item.icon || "item")}${esc(item.name || "Item")}</span>
          <span class="inventory-item-tier">${esc(item.tier || "Common")}</span>
        </div>
        <div class="inventory-item-stats">${esc(item.stats || "")} ${item.durability != null ? `â€¢ Durability: ${item.durability}/${item.maxDurability || 100}` : ""}</div>
        <div class="inventory-item-actions">
          ${item.category && item.category !== "Other" ? button("Equip", "equipItem", { itemId: item.id }, true) : button("Use", "useRepairItem", { itemId: item.id }, true)}
        </div>
      </article>`;
    }).join("");

    return `<div class="inventory-section">
      <div class="inventory-category-header">
        <span class="inventory-category-name">${esc(cat)}</span>
        <span class="inventory-category-count">${items.length} item${items.length !== 1 ? "s" : ""}</span>
      </div>
      <div class="inventory-grid">${itemsHtml}</div>
    </div>`;
  }).join("") || '<p class="muted">No inventory items.</p>';

  // â”€â”€ Resources â”€â”€
  // Resources are stored in nation.resources as staged minerals
  var nationResources = n ? n.resources : {};
  var resourcesGridHtml = "";

  // Build a grid of all minerals x stages (show even zero amounts for complete grid)
  resourcesGridHtml = MINERALS.map((mineral) => {
    var mineralData = nationResources[mineral] || { raw: 0, stage1: 0, stage2: 0, stage3: 0, manufactured: 0 };
    var mineralLabel = MINERAL_LABELS[mineral] || mineral;
    var stageCells = STAGES.map((stage) => {
      var amount = mineralData[stage] || 0;
      var iconKey = mineral + "-" + STAGE_ICON_SUFFIX[stage];
      var stageLabel = STAGE_LABELS[stage] || stage;
      var displayAmount = compactNumber(amount);
      return `<div class="resource-grid-cell" data-mineral="${esc(mineral)}" data-stage="${esc(stage)}">
        <div class="resource-grid-header">
          <span class="resource-grid-name">${esc(mineralLabel)}</span>
          <span class="resource-grid-stage">${esc(stageLabel)}</span>
        </div>
        <div class="resource-grid-body">
          ${icon("Resources", iconKey)}
          <span class="resource-grid-amount">${esc(displayAmount)}</span>
        </div>
      </div>`;
    }).join("");
    return `<div class="resource-grid-mineral">${stageCells}</div>`;
  }).join("");

  // If no resources at all, show empty message
  if (!nationResources || Object.keys(nationResources).length === 0) {
    resourcesGridHtml = '<p class="muted" style="grid-column: 1 / -1; text-align: center; padding: 20px;">No resource data available.</p>';
  }

  return `<section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("inventory", "inventory")}Equipment</h2>
    <div class="equipment-grid">${slotsHtml}</div>
    <div class="equipment-bonuses">
      <h3 style="margin:0 0 8px 0;">Equipment Bonuses</h3>
      <div class="equipment-bonus-list">${bonusesHtml}</div>
    </div>
    <div class="set-bonuses">
      <h3 style="margin:0 0 8px 0;">Active Set Bonuses</h3>
      ${setBonusesHtml}
    </div>
  </section>

  <section class="card promotion-card inventory-section">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("loot", "loot")}Loot â€” Keys & Chests</h2>
    <div class="loot-grid">${keysHtml}${chestsHtml}</div>
  </section>

  <section class="card promotion-card inventory-section">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("item", "item")}Inventory Items</h2>
    ${categoriesHtml}
  </section>

  <section class="card promotion-card inventory-section">
    <h2 style="margin:0 0 12px 0;display:flex;align-items:center;gap:8px;">${icon("resource", "resource")}Resources</h2>
    <div class="resources-grid">${resourcesGridHtml}</div>
  </section>`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB 4: STATS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderStats(state, catalog) {
var p = state.player || {};
var n = state.nation || {};
var pStats = p.statistics || {};
var nStats = n.statistics || {};
var wrestling = state.wrestling || {};
var promotion = wrestling.promotion || {};
var wStats = promotion.statistics || {};
var sports = state.sports || {};
var sportsTeams = sports.teams || {};

  // War stats (limited availability)
var warsWon = nStats.warsWon || 0;
var warsLost = nStats.warsLost || 0;
var totalUnitsKilled = nStats.totalUnitsKilled || 0;
var totalUnitsLost = nStats.totalUnitsLost || 0;

  // Sports stats per sport
var sportsHtml = Object.entries(sportsTeams).map(([nationId, teams]) => {
    if (nationId !== n.id) return "";
    return Object.entries(teams).map(([sport, team]) => {
var stats = team.stats || {};
      return `<tr>
        <td>${esc(human(sport))}</td>
        <td>${stats.wins || 0}</td>
        <td>${stats.losses || 0}</td>
        <td>${stats.draws || 0}</td>
        <td>${stats.championships || 0}</td>
        <td>${stats.totalInjuries || 0}</td>
      </tr>`;
    }).join("");
  }).join("") || '<tr><td colspan="6" class="muted">No sports teams.</td></tr>';

  // Wrestling stats
var wrestlingHtml = `
    <tr><td>Weekly Shows Held</td><td>${wStats.showsHeld || 0}</td></tr>
    <tr><td>Total Matches</td><td>${wStats.totalMatches || 0}</td></tr>
    <tr><td>Monthly PPVs</td><td>${promotion.monthlyPpvHistory ? promotion.monthlyPpvHistory.length : 0}</td></tr>
    <tr><td>Mass PPV Wins</td><td>${wStats.massPpvWins || 0}</td></tr>
    <tr><td>Mass PPV Losses</td><td>${wStats.massPpvLosses || 0}</td></tr>
    <tr><td>Wrestling Injuries</td><td>${wStats.injuriesTotal || 0}</td></tr>
    <tr><td>Fans Gained</td><td>${number(wStats.fansGainedTotal || 0)}</td></tr>
    <tr><td>Total Revenue</td><td>${money(wStats.totalRevenue || 0)}</td></tr>
  `;

  return `<section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Player Statistics</h2>
    <div class="metrics">
      <div class="metric"><small>Play Time</small><strong>${pStats.playTime || 0}</strong><p class="muted">turns played</p></div>
      <div class="metric"><small>Logins</small><strong>${number(pStats.loginsCount || 0)}</strong><p class="muted">times logged in</p></div>
      <div class="metric"><small>Nations Created</small><strong>${number(pStats.nationsCreated || 0)}</strong><p class="muted">nations founded</p></div>
      <div class="metric"><small>Battles Won</small><strong>${number(pStats.battlesWon || 0)}</strong><p class="muted">battles won</p></div>
      <div class="metric"><small>Battles Lost</small><strong>${number(pStats.battlesLost || 0)}</strong><p class="muted">battles lost</p></div>
      <div class="metric"><small>Alliances Formed</small><strong>${number(pStats.alliancesFormed || 0)}</strong><p class="muted">alliances created</p></div>
      <div class="metric"><small>Territories Claimed</small><strong>${number(pStats.territoriesClaimed || 0)}</strong><p class="muted">territories</p></div>
      <div class="metric"><small>Buildings Constructed</small><strong>${number(pStats.buildingsConstructed || 0)}</strong><p class="muted">buildings</p></div>
    </div>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Nation Statistics</h2>
    <div class="metrics">
      <div class="metric"><small>Total Turns</small><strong>${number(nStats.totalTurns || 0)}</strong></div>
      <div class="metric"><small>Wars Won</small><strong>${number(warsWon)}</strong></div>
      <div class="metric"><small>Wars Lost</small><strong>${number(warsLost)}</strong></div>
      <div class="metric"><small>Wars Fought</small><strong>${number(nStats.warsFought || 0)}</strong></div>
      <div class="metric"><small>Units Killed</small><strong>${number(totalUnitsKilled)}</strong></div>
      <div class="metric"><small>Units Lost</small><strong>${number(totalUnitsLost)}</strong></div>
      <div class="metric"><small>Treaties Signed</small><strong>${number(nStats.treatiesSigned || 0)}</strong></div>
      <div class="metric"><small>Research Completed</small><strong>${number(nStats.researchCompleted || 0)}</strong></div>
    </div>
    <div style="margin-top:16px;">
      <h3 style="margin:0 0 8px 0;">Additional Nation Stats</h3>
      <table class="stat-table">
        <tbody>
          <tr><td>Land Purchased</td><td>${number(nStats.landPurchased || 0)}</td></tr>
          <tr><td>Infra Purchased</td><td>${number(nStats.infraPurchased || 0)}</td></tr>
          <tr><td>Tech Purchased</td><td>${number(nStats.techPurchased || 0)}</td></tr>
          <tr><td>Missile Hits</td><td>${number(nStats.missileHits || 0)}</td></tr>
          <tr><td>Missile Misses</td><td>${number(nStats.missileMisses || 0)}</td></tr>
          <tr><td>Nuke Hits</td><td>${number(nStats.nukeHits || 0)}</td></tr>
          <tr><td>Nuke Misses</td><td>${number(nStats.nukeMisses || 0)}</td></tr>
          <tr><td>Immigrants Accepted</td><td>${number(nStats.immigrantsAccepted || 0)}</td></tr>
          <tr><td>Literacy Score</td><td>${number(nStats.literacyScore || 0)}</td></tr>
          <tr><td>Edicts Passed</td><td>${number(nStats.edictsPassed || 0)}</td></tr>
          <tr><td>Government Changes</td><td>${number(nStats.governmentChanges || 0)}</td></tr>
          <tr><td>Policies Enacted</td><td>${number(nStats.policiesEnacted || 0)}</td></tr>
          <tr><td>Religion Changes</td><td>${number(nStats.religionChanges || 0)}</td></tr>
          <tr><td>Forum Posts</td><td>${number(nStats.forumPostsTotal || 0)}</td></tr>
          <tr><td>Forum Threads</td><td>${number(nStats.forumThreadsCreated || 0)}</td></tr>
          <tr><td>Spy Missions</td><td>${number(nStats.spyMissions || 0)}</td></tr>
          <tr><td>Alliance Days</td><td>${number(nStats.allianceDays || 0)}</td></tr>
          <tr><td>War Days</td><td>${number(nStats.warDays || 0)}</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}War Statistics</h2>
    <p class="muted">Per-unit-type breakdowns require additional server-side data exposure.</p>
    <table class="stat-table per-unit-table">
      <thead><tr><th>Metric</th><th>Value</th></tr></thead>
      <tbody>
        <tr><td>Wars Won</td><td>${number(warsWon)}</td></tr>
        <tr><td>Wars Lost</td><td>${number(warsLost)}</td></tr>
        <tr><td>Total Units Killed</td><td>${number(totalUnitsKilled)}</td></tr>
        <tr><td>Total Units Lost</td><td>${number(totalUnitsLost)}</td></tr>
      </tbody>
    </table>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Sports Statistics</h2>
    <table class="stat-table">
      <thead><tr><th>Sport</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Championships</th><th>Injuries</th></tr></thead>
      <tbody>${sportsHtml}</tbody>
    </table>
  </section>

  <section class="card promotion-card">
    <h2 style="margin:0 0 12px 0;">${icon("stats", "stats")}Wrestling Statistics</h2>
    <table class="stat-table">
      <tbody>${wrestlingHtml}</tbody>
    </table>
  </section>`;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SUB-TAB: TUTORIAL TASKS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderTutorialTasks(state) {
  var tut = window.EmpiresTutorial;
  var taskDefs = window.EmpiresTutorialTasks || [];
  if (!tut || !taskDefs) {
    return '<section class="card"><p class="muted">Tutorial tasks are loading&hellip;</p></section>';
  }

  var allComplete = tut.allTasksComplete();
  var allFinished = tut.allTasksFinished();

  if (allComplete) {
    return '<section class="card success"><h3>Tutorial Complete</h3><p>You have completed all tutorial tasks and claimed all rewards.</p></section>';
  }

  // Group tasks by category
  var categories = {};
  taskDefs.forEach(function (task) {
    var cat = task.category || 'other';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(task);
  });

  var catOrder = ['building', 'economy', 'military', 'sports', 'promotion', 'war', 'diplomacy', 'nation', 'alliance', 'world', 'social', 'news', 'fortune', 'reading', 'other'];
  var html = '<section class="tutorial-tasks">';
  html += '<p class="muted">Complete each task to earn 100 XP and a random Key or Chest. Complete all tasks for the grand completion reward.</p>';

  catOrder.forEach(function (cat) {
    var catTasks = categories[cat];
    if (!catTasks || catTasks.length === 0) return;
    var catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);
    html += '<div class="tutorial-category"><h4>' + esc(catLabel) + '</h4>';
    catTasks.forEach(function (task) {
      var current = tut.taskCurrentProgress(task);
      var isComplete = current >= task.target;
      var isClaimed = tut.taskIsClaimed(task.id);
      var pct = Math.min(100, Math.floor((current / task.target) * 100));
      var btnDisabled = !isComplete || isClaimed;
      var btnLabel = isClaimed ? 'Claimed' : (isComplete ? 'Claim Reward' : 'In Progress');
      var btnClass = isClaimed ? 'disabled' : (isComplete ? 'success' : 'disabled');
      html += '<div class="tutorial-task">' +
        '<div class="tutorial-task-info">' +
        '<strong>' + esc(task.title) + '</strong>' +
        '<p class="tutorial-task-desc">' + esc(task.description) + '</p>' +
        '</div>' +
        '<div class="tutorial-task-progress">' +
        '<div class="tutorial-progress-bar"><div class="tutorial-progress-fill" style="width:' + pct + '%"></div></div>' +
        '<span class="tutorial-progress-text">' + current + '/' + task.target + '</span>' +
        '</div>' +
        '<button class="tutorial-claim ' + btnClass + '" data-action="tutorialClaimTask" data-payload=\'{"taskId":"' + esc(task.id) + '"}\' ' + (btnDisabled ? 'disabled' : '') + '>' + esc(btnLabel) + '</button>' +
        '</div>';
    });
    html += '</div>';
  });

  html += '</section>';
  return html;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   MAIN RENDER
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderUserTab(state, catalog, activeSubTab) {
  var tut = window.EmpiresTutorial;
  var tutorialDone = tut && tut.allTasksComplete();

  // Hide tutorial sub-tab when all tasks are complete
  var visibleSubTabs = tutorialDone
    ? SUBTABS.filter((s) => s.key !== "tutorial")
    : SUBTABS;

  if (!activeSubTab || !visibleSubTabs.find((s) => s.key === activeSubTab)) {
    activeSubTab = visibleSubTabs.length > 0 ? visibleSubTabs[0].key : "inventory";
  }

  // Redirect away from tutorial if complete
  if (activeSubTab === "tutorial" && tutorialDone) {
    activeSubTab = "inventory";
  }

var n = state.nation || {};
var p = state.player || {};
var subTabsHtml = visibleSubTabs.map(
    (s) => `<button class="ruler-subtabs ${s.key === activeSubTab ? "active" : ""}" data-ruler-sub-tab="${esc(s.key)}">${icon("user", s.iconKey)}${esc(s.label)}</button>`,
  ).join("");
var content = "";
  switch (activeSubTab) {
    case "goals":
      content = renderGoals(state, catalog);
      break;
    case "skills":
      content = renderSkills(state, catalog);
      break;
    case "inventory":
      content = renderInventory(state, catalog);
      break;
    case "stats":
      content = renderStats(state, catalog);
      break;
    case "tutorial":
      content = renderTutorialTasks(state);
      break;
    default:
      content = renderGoals(state, catalog);
  }

  return `${heading(
    "User Profile",
    `Manage your nation "${esc(n.name || "Unknown")}" — skills, equipment, inventory and stats. Account settings are in the Settings tab.`,
  )}<div class="ruler-subtabs">${subTabsHtml}</div>${content}`;
}

window.RulerTab = { render: renderUserTab }; window.UserTab = window.RulerTab;
>>>>>>> origin/main
