"use strict";
/**
 * Nation Tab - Sovereignty Epochs
 * Renders the full Nation tab content.
 *
 * Exports: renderNationTab(state) -> HTML string
 */

/* ═══════════════════════════════════════════════════════════════════════════
   LOCAL UI HELPERS
   ═══════════════════════════════════════════════════════════════════════════ */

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
var human= (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
var number= (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
var money= (value) => "$" + number(value);
var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data))}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;

var sectionButton = (label, action) =>
  `<button class="section" data-action="${esc(action)}">${esc(label)}</button>`;

// Tug-of-war bar helper - shows two values as opposing bars with center total
var tugOfWarBar = (label1, value1, label2, value2, totalLabel, totalValue, color1 = '#22c55e', color2 = '#ef4444') => {
  var v1 = Number(value1 || 0);
  var v2 = Number(value2 || 0);
  var total = v1 + v2;
  if (total === 0) total = 1; // Avoid division by zero
  var pct1 = Math.round((v1 / total) * 100);
  var pct2 = Math.round((v2 / total) * 100);
  // Ensure they sum to 100 for visual accuracy
  if (pct1 + pct2 !== 100) pct2 = 100 - pct1;
  
  return `
    <div class="tug-of-war-row">
      <div class="tug-header">
        <span class="tug-label tug-label-left">${esc(label1)} <strong>${number(v1)}</strong></span>
        <span class="tug-label tug-label-center">${esc(totalLabel)} <strong>${number(totalValue)}</strong></span>
        <span class="tug-label tug-label-right"><strong>${number(v2)}</strong> ${esc(label2)}</span>
      </div>
      <div class="tug-bar-container" title="${esc(label1)}: ${number(v1)} | ${esc(label2)}: ${number(v2)}">
        <div class="tug-bar-left" style="width:${pct1}%;background:${color1}" data-pct="${pct1}"></div>
        <div class="tug-bar-right" style="width:${pct2}%;background:${color2}" data-pct="${pct2}"></div>
      </div>
    </div>
  `;
};

// Bonus/penalty humanizer
var humanizeBonus = (bonus) => {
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
};

// Format gov/rel bonus & penalty values using the real data conventions:
//   BONUSES: stat keys are additive (gdp 0.10 = +10% GDP); cost/upkeep keys are
//            additive reductions (researchCost 0.10 = -10% research cost).
//   PENALTIES: stat keys are multipliers below 1 (militaryStrength 0.90 = -10%);
//            cost/upkeep keys are additive increases (militaryUpkeep 0.10 = +10% cost).
var COST_BONUS_KEYS = ['researchCost','techCost','landCost','infraCost','improvementCost',
  'landUpkeep','infraUpkeep','militaryUpkeep'];
var formatGovBonus = function(key, val) {
  var label = humanizeBonus(key);
  var pct = Math.round(val * 100);
  if (COST_BONUS_KEYS.indexOf(key) >= 0) {
    return '-' + pct + '% ' + label;
  }
  return '+' + pct + '% ' + label;
};
var formatGovPenalty = function(key, val) {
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
};

// Icon helper using Assets
var icon = (group, key, style = "") => {
  if (!window.EmpiresAssets) return "";
  var src = window.EmpiresAssets.icon(group, key);
  if (!src) return "";
  return `<img class="game-icon ${style}" src="${esc(src)}" alt="${esc(key)}" width="40" height="40" loading="lazy" decoding="async">`;
};

/* ═══════════════════════════════════════════════════════════════════════════
   FLAG HELPERS
   ═══════════════════════════════════════════════════════════════════════════ */

function flagImageSrc(n, faction) {
  if (n.flag) {
    if (n.flag.type === "uploaded" && n.flag.data) return n.flag.data;
    if (n.flag.image) return n.flag.image;
  }
  return faction?.image || "";
}

function flagFallback(n, faction) {
  return faction?.name?.[0] || "?";
}

function designedFlagPreview(flag) {
  if (!flag || flag.type !== "designed") return "";
  var hasDesign = ("background" in flag) || flag.pattern1 || flag.pattern2 || flag.symbol || ("layers" in flag);
  if (hasDesign) {
    return `<canvas class="designed-flag-canvas" data-flag="${esc(JSON.stringify(flag))}" width="240" height="160" style="width:100%;height:100%;display:block"></canvas>`;
  }
var count = Math.max(1, Math.min(8, Number(flag.stripeCount) || 3));
var orientation = flag.orientation || "horizontal";
var colors = (flag.colors || []).slice(0, count);
var defaultColors = ["#ef4444", "#fbbf24", "#22c55e"];
var items = colors
    .map((c, i) => {
var color = c || defaultColors[i % defaultColors.length];
      return `<span class="flag-stripe" style="flex:${orientation === "horizontal" ? "1" : "auto"};background:${esc(color)}"></span>`;
    })
    .join("");
var dir = orientation === "horizontal" ? "row" : "column";
  return `<div class="designed-flag" style="display:flex;flex-direction:${dir};width:100%;height:100%;border:1px solid var(--border);border-radius:4px;overflow:hidden">${items}</div>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   HAPPINESS EMOJI (0-100) — red cussing rage face → heart eyes kissing face
   ═══════════════════════════════════════════════════════════════════════════ */

function happinessEmoji(h) {
  h = Number(h || 50);
  if (h <= 0) return "😵";
  if (h <= 10) return "🤬";
  if (h <= 20) return "😡";
  if (h <= 30) return "😤";
  if (h <= 40) return "🤨";
  if (h <= 50) return "😐";
  if (h <= 60) return "🙂";
  if (h <= 70) return "😎";
  if (h <= 80) return "😁";
  if (h <= 90) return "🥰";
  return "🥳";
}

/* ═══════════════════════════════════════════════════════════════════════════
   RENDER
   ═══════════════════════════════════════════════════════════════════════════ */

function combineBuildingEffects(n) {
var improvementEffects = n.improvementEffects || {};
var projectEffects = n.projectEffects || {};
var wonderEffects = n.wonderEffects || {};
var combined = {};
  for (const obj of [improvementEffects, projectEffects, wonderEffects]) {
    for (const [k, v] of Object.entries(obj)) {
      if (v === null || v === undefined) continue;
      combined[k] = (combined[k] || 0) + Number(v || 0);
    }
  }
  return combined;
}

function formatEffect(k, v) {
  if (v === 0) return null;
var sign = v > 0 ? "+" : "";
var abs = Math.abs(v);
  // Percent-style stats
var pctStats = [
    "crime", "disease", "pollution", "environment", "literacy",
    "crimeReduction", "crimeIncrease", "diseaseReduction", "pollutionReduction",
    "literacyBonus", "environmentBonus", "happinessModifier", "foodBonus", "waterBonus"
  ];
var isPct = pctStats.some((s) => k.includes(s)) || k.endsWith("Reduction") || k.endsWith("Bonus") || k.endsWith("Modifier");
var raw = isPct ? `${sign}${abs.toFixed(1)}%` : `${sign}${number(abs)}`;
var label = human(k);
  return { label, raw, good: v > 0, k };
}

function renderCombinedEffects(n) {
var combined = combineBuildingEffects(n);
var entries = [];
  for (const [k, v] of Object.entries(combined)) {
    if (v === 0) continue;
var f = formatEffect(k, v);
    if (f) entries.push(f);
  }
  if (entries.length === 0) return "";

  // Sort: positive first, then by label
  entries.sort((a, b) => (b.good === a.good ? 0 : b.good ? 1 : -1) || a.label.localeCompare(b.label));
var items = entries.map((f) => {
var cls = f.good ? "effect-good" : "effect-bad";
    return `<div class="effect-item ${cls}">
      <span class="effect-label">${esc(f.label)}</span>
      <span class="effect-value">${esc(f.raw)}</span>
    </div>`;
  }).join("");

  return `<div class="combined-effects"><h3>Combined Building Effects</h3>${items}</div>`;
}

/* ═════════════════════════════════════════════════════════════════════════
   AWARDS HELPER
   ═════════════════════════════════════════════════════════════════════════ */

function renderNationAwards(n, catalog) {
var awardIds = Array.isArray(n.achievements) ? n.achievements : [];
  if (!window.AwardSystem || awardIds.length === 0) {
    return '<div class="award-none">No awards unlocked yet.</div>';
  }
var items = awardIds.map((aid) => {
var award = window.AwardSystem.getAward(aid);
    if (!award) return '';
var iconSrc = award.icon ? esc(award.icon) : '🏅';
var isImg = iconSrc.match(/\.(png|jpg|jpeg|gif|webp)$/i);
var iconHtml = isImg
      ? `<img src="${iconSrc}" class="award-icon-img" alt="${esc(award.name)}" title="${esc(award.name)} — ${esc(award.description)}" loading="lazy" decoding="async">`
      : `<span class="award-icon-emoji" title="${esc(award.name)} — ${esc(award.description)}">${iconSrc}</span>`;
    return `<div class="award-item">
      ${iconHtml}
    </div>`;
  }).join('');

  return `<div class="award-items-grid">${items || '<span class="award-none">No awards unlocked yet.</span>'}</div>`;
}

/* ═════════════════════════════════════════════════════════════════════════
   BUILT LIST HELPER
   ═════════════════════════════════════════════════════════════════════════ */

function renderBuiltList(n, catalog) {
var sections = [];
  
  // Improvements
var improvements = n.improvements || {};
var impEntries = Object.entries(improvements).filter(([, v]) => v > 0);
  if (impEntries.length > 0) {
    sections.push(`
      <h4>Improvements</h4>
      <div class="built-grid">
        ${impEntries.map(([key, count]) => {
var def = catalog?.buildings?.improvements?.[key] || {};
          return `<div class="built-item-row">
            <span class="built-name">${esc(def.name || human(key))}</span>
            <span class="built-count">×${number(count)}</span>
            ${def.effect ? `<span class="built-effect">${esc(def.effect)}</span>` : ''}
          </div>`;
        }).join('')}
      </div>
    `);
  }

  // Projects
var projects = n.projects || {};
var projEntries = Object.entries(projects).filter(([, v]) => v > 0);
  if (projEntries.length > 0) {
    sections.push(`
      <h4>Projects</h4>
      <div class="built-grid">
        ${projEntries.map(([key, count]) => {
var def = catalog?.buildings?.projects?.[key] || {};
          return `<div class="built-item-row">
            <span class="built-name">${esc(def.name || human(key))}</span>
            <span class="built-count">×${number(count)}</span>
            ${def.effect ? `<span class="built-effect">${esc(def.effect)}</span>` : ''}
          </div>`;
        }).join('')}
      </div>
    `);
  }

  // Wonders
var wonders = n.wonders || {};
var wonEntries = Object.entries(wonders).filter(([, v]) => v > 0);
  if (wonEntries.length > 0) {
    sections.push(`
      <h4>Wonders</h4>
      <div class="built-grid">
        ${wonEntries.map(([key, count]) => {
var def = catalog?.buildings?.wonders?.[key] || {};
          return `<div class="built-item-row">
            <span class="built-name">${esc(def.name || human(key))}</span>
            <span class="built-count">×${number(count)}</span>
            ${def.effect ? `<span class="built-effect">${esc(def.effect)}</span>` : ''}
          </div>`;
        }).join('')}
      </div>
    `);
  }

  if (sections.length === 0) {
    return '<div class="built-none">No buildings constructed yet.</div>';
  }

  return sections.join('');
}

/* ═════════════════════════════════════════════════════════════════════════
   CITIZEN PREVIEW HELPER
   ═════════════════════════════════════════════════════════════════════════ */

function renderCitizenPreview(n, state) {
var popSys = window.PopulationSystem;
var citizens = popSys?.citizens
    ? Array.from(popSys.citizens.values()).filter(c => c.nationId === n.id || c.nationId === n.name).slice(0, 8)
    : [];
  if (citizens.length === 0) {
    return '<div class="citizen-none">No citizens available to view.</div>';
  }
  return `<div class="citizen-grid-preview">
    ${citizens.map(c => {
var healthCls = c.health >= 70 ? 'good' : c.health >= 40 ? 'warn' : 'bad';
var happyCls = c.happiness >= 70 ? 'good' : c.happiness >= 40 ? 'warn' : 'bad';
var loyCls = c.loyalty >= 70 ? 'good' : c.loyalty >= 40 ? 'warn' : 'bad';
      return `<div class="citizen-preview-card" data-action="openCitizenDialog" data-citizen-id="${esc(c.id)}" style="cursor: pointer;">
        <div class="citizen-preview-info">
          <div class="citizen-preview-name">${esc(c.name)}</div>
          <div class="citizen-preview-meta">Age ${c.age} · ${esc(c.job?.title || c.occupation || 'No job')}</div>
          <div class="citizen-preview-stats">
            <span class="citizen-status ${healthCls}">❤${Math.round(c.health || 100)}</span>
            <span class="citizen-status ${happyCls}">☺${Math.round(c.happiness || 50)}</span>
            <span class="citizen-status ${loyCls}">🤝${Math.round(c.loyalty || 0)}</span>
          </div>
        </div>
      </div>`;
    }).join('')}
  </div>`;
}


/* Activity feed helper (Task 5) */
function renderActivityFeed(n) {
  var log = Array.isArray(n.activityLog) ? n.activityLog.slice(0, 5) : [];
  if (log.length === 0) return '<span class="activity-none">No recent activity</span>';
  return log.map(function(entry) {
    var d = new Date(entry.timestamp);
    var dateStr = isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, {month:'short', day:'numeric'});
    return '<div class="activity-item"><time>' + esc(dateStr) + '</time><span>' + esc(entry.text || '') + '</span></div>';
  }).join('');
}

/* Buildings icon grid (Task 6) */
function renderBuiltIconGrid(n, catalog) {
  var cats = [
    {data: n.improvements || {}, defs: catalog && catalog.buildings && catalog.buildings.improvements || {}},
    {data: n.projects     || {}, defs: catalog && catalog.buildings && catalog.buildings.projects     || {}},
    {data: n.wonders      || {}, defs: catalog && catalog.buildings && catalog.buildings.wonders      || {}},
  ];
  var items = [];
  cats.forEach(function(cat) {
    Object.entries(cat.defs).forEach(function(pair) {
      var key = pair[0]; var def = pair[1];
      var count = Number(cat.data[key] || 0);
      var built = count > 0;
      var imgSrc = window.EmpiresAssets ? (window.EmpiresAssets.icon('Buildings', key) || '') : '';
      var tooltip = esc((def.name || key) + (def.effect ? ' — ' + def.effect : ''));
      var imgHtml = imgSrc
        ? '<img src="' + esc(imgSrc) + '" alt="' + esc(def.name || key) + '" width="36" height="36" loading="lazy" decoding="async">'
        : '<span style="font-size:22px">🏛</span>';
      items.push(
        '<div class="icon-grid-item' + (built ? '' : ' unbuilt') + '" title="' + tooltip + '">' +
        imgHtml +
        '<span class="ig-name">' + esc(def.name || key) + '</span>' +
        (built ? '<span class="ig-count">x' + number(count) + '</span>' : '') +
        '</div>'
      );
    });
  });
  if (items.length === 0) return '<div class="built-none">No building data available.</div>';
  return '<div class="icon-grid">' + items.join('') + '</div>';
}

function renderDevSection(state) {
  var n = state.nation;
  var dev = state.development || {};
  var territories = state.territories || {};
  var myId = n ? n.id : null;
  var territoriesOwned = myId
    ? Object.values(territories).filter(function(id) { return id === myId; }).length
    : 0;
  var landFloor = Math.max(n ? (n.startingLand || 0) : 0, territoriesOwned * 100);
  var maxSellLand  = Math.max(0, (n ? n.land  : 0) - landFloor);
  var maxSellInfra = n ? (n.infra || 0) : 0;
  var maxSellTech  = n ? (n.tech  || 0) : 0;

  var SELL_RATES = { land: 0.50, infra: 0.33, tech: 0.75 };
  var SELL_RATE_LABELS = { land: '50%', infra: '33%', tech: '75%' };

  var CARDS = [
    { kind: 'land',  icon: '\uD83C\uDFDE\uFE0F', name: 'Land',           value: number(n ? n.land  : 0), unit: 'miles',  costPerLevel: dev.land  || 0, costLabel: 'per mile',  maxSell: maxSellLand,  sellDisabled: maxSellLand  <= 0 },
    { kind: 'infra', icon: '\uD83C\uDFD7\uFE0F', name: 'Infrastructure', value: number(n ? n.infra : 0), unit: 'units',  costPerLevel: dev.infra || 0, costLabel: 'per unit',  maxSell: maxSellInfra, sellDisabled: maxSellInfra <= 0 },
    { kind: 'tech',  icon: '\uD83D\uDD2C',        name: 'Technology',     value: number(n ? n.tech  : 0), unit: 'levels', costPerLevel: dev.tech  || 0, costLabel: 'per level', maxSell: maxSellTech,  sellDisabled: maxSellTech  <= 0 },
  ];

  var cardsHtml = CARDS.map(function(c) {
    var unaffordable = (n && n.money < c.costPerLevel) ? ' dev-unaffordable' : '';
    var roughRefund = Math.floor(SELL_RATES[c.kind] * (c.costPerLevel || 0));
    var buyDisabled = unaffordable ? ' disabled' : '';
    var sellDisabled = c.sellDisabled ? ' disabled' : '';
    return '<div class="dev-card" data-kind="' + esc(c.kind) + '">' +
      '<div class="dev-card-header">' +
        '<div class="dev-icon">' + c.icon + '</div>' +
        '<div class="dev-info">' +
          '<div class="dev-name">' + esc(c.name) + '</div>' +
          '<div class="dev-value" data-dev-val="' + esc(c.kind) + '">' +
            esc(c.value) + ' <span class="dev-unit">' + esc(c.unit) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dev-meta">' +
        '<span class="dev-cost-label' + unaffordable + '" data-dev-cost-label="' + esc(c.kind) + '">Next: ' + money(c.costPerLevel) + ' ' + esc(c.costLabel) + '</span>' +
      '</div>' +
      '<div class="dev-qty-row">' +
        '<button class="dev-qty-btn dev-qty-minus" data-kind="' + esc(c.kind) + '" aria-label="Decrease">\u2212</button>' +
        '<input class="dev-qty" data-kind="' + esc(c.kind) + '" type="number" value="1" min="1" max="1000" aria-label="Qty">' +
        '<button class="dev-qty-btn dev-qty-plus"  data-kind="' + esc(c.kind) + '" aria-label="Increase">+</button>' +
      '</div>' +
      '<div class="dev-actions">' +
        '<div class="dev-buy-group">' +
          '<span class="dev-total-cost' + unaffordable + '" data-dev-total="' + esc(c.kind) + '">' + money(c.costPerLevel) + '</span>' +
          '<button class="dev-buy-btn primary" data-action="developBuy" data-kind="' + esc(c.kind) + '"' + buyDisabled + '>Buy</button>' +
        '</div>' +
        '<div class="dev-sell-group">' +
          '<span class="dev-refund" data-dev-refund="' + esc(c.kind) + '">' + money(roughRefund) + '&nbsp;back&nbsp;(' + SELL_RATE_LABELS[c.kind] + ')</span>' +
          '<button class="dev-sell-btn" data-action="developSell" data-kind="' + esc(c.kind) + '"' + sellDisabled + '>Sell</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');

  return '<section class="nation-section" id="nation-develop-section">' +
    '<div class="section-title">' +
      '<h2>Development</h2>' +
      '<span class="dev-balance">Balance: ' + money(n ? n.money : 0) + '</span>' +
    '</div>' +
    '<div class="dev-grid">' + cardsHtml + '</div>' +
  '</section>';
}

function renderTaxBillSection(state) {
  var n = state.nation;
  var upkeep = state.upkeep || {};
  var militaryUnits = n.militaryUnits || {};

  // Per-unit rates (must match Nation.js calculateDailyMaintenanceCosts)
  var UNIT_RATES = {
    soldiers:  { label: 'Soldiers',  rate: 2.5 },
    tanks:     { label: 'Tanks',     rate: 50 },
    aircraft:  { label: 'Aircraft',  rate: 100 },
    ships:     { label: 'Ships',     rate: 250 },
    spies:     { label: 'Spies',     rate: 500 },
    missiles:  { label: 'Missiles',  rate: 2500 },
    nukes:     { label: 'Nukes',     rate: 7500 },
  };

  var improvementsCount = Object.values(n.improvements || {}).reduce(function(a, b) { return a + b; }, 0);
  var projectsCount = Object.values(n.projects || {}).reduce(function(a, b) { return a + b; }, 0);
  var wondersCount = Object.values(n.wonders || {}).reduce(function(a, b) { return a + b; }, 0);

  var stackedTaxes = upkeep.stackedTaxes || 0;
  var stackedTaxesTurns = upkeep.stackedTaxesTurns || 0;
  var stackedBills = upkeep.stackedBills || 0;
  var stackedBillsTurns = upkeep.stackedBillsTurns || 0;
  var deficit = upkeep.militaryMaintenanceDeficit || false;
  var taxRate = (upkeep.taxRate || 0).toFixed(2);
  var taxEffPct = Math.round((upkeep.taxEfficiency || 1.0) * 100);
  var lastTaxRate = ((upkeep.lastTaxInterestRate || 0) * 100).toFixed(2);
  var lastBillRate = ((upkeep.lastBillInterestRate || 0) * 100).toFixed(2);

  var balance = (upkeep.taxRevenue || 0) + (upkeep.researchIncome || 0) - (upkeep.totalBills || 0);
  var collectDisabled = stackedTaxes <= 0 ? ' disabled' : '';
  var payDisabled = (stackedBills <= 0 && !deficit) ? ' disabled' : '';
  var insufficientFunds = (stackedBills > 0 && n.money < stackedBills) ? ' insufficient-funds' : '';

  // -- Military upkeep rows --
  var militaryRows = '';
  Object.entries(UNIT_RATES).forEach(function(entry) {
    var type = entry[0];
    var info = entry[1];
    var count = militaryUnits[type] || 0;
    if (count > 0) {
      var subtotal = count * info.rate;
      militaryRows += '<div class="finance-row finance-unit-breakdown">' +
        '<span>' + esc(info.label) + ': ' + number(count) + ' &times; $' + info.rate.toLocaleString() + '</span>' +
        '<span>' + money(subtotal) + '</span>' +
      '</div>';
    }
  });

  // -- Building upkeep rows --
  var buildingRows = '';
  if ((upkeep.buildingUpkeep && upkeep.buildingUpkeep.improvements || 0) > 0) {
    buildingRows += '<div class="finance-row finance-unit-breakdown">' +
      '<span>Improvements (' + improvementsCount + ' &times; $25,000)</span>' +
      '<span>' + money(upkeep.buildingUpkeep.improvements) + '</span>' +
    '</div>';
  }
  if ((upkeep.buildingUpkeep && upkeep.buildingUpkeep.projects || 0) > 0) {
    buildingRows += '<div class="finance-row finance-unit-breakdown">' +
      '<span>Projects (' + projectsCount + ' &times; $125,000)</span>' +
      '<span>' + money(upkeep.buildingUpkeep.projects) + '</span>' +
    '</div>';
  }
  if ((upkeep.buildingUpkeep && upkeep.buildingUpkeep.wonders || 0) > 0) {
    buildingRows += '<div class="finance-row finance-unit-breakdown">' +
      '<span>Wonders (' + wondersCount + ' &times; $625,000)</span>' +
      '<span>' + money(upkeep.buildingUpkeep.wonders) + '</span>' +
    '</div>';
  }

  // -- Taxes panel --
  var taxesPanel = '<div class="finance-panel">' +
    '<div class="finance-panel-header">&#x1F4B0; Taxes</div>' +
    '<div class="finance-row"><span>Citizens\' total taxable wages</span><span>' + money(upkeep.taxableIncome || 0) + '</span></div>' +
    '<div class="finance-row"><span>Base tax rate</span><span>2.5%</span></div>' +
    '<div class="finance-row"><span>Effective tax rate</span><span>' + taxRate + '%</span></div>' +
    '<div class="finance-row"><span>Tax efficiency</span><span>' + taxEffPct + '%</span></div>' +
    '<div class="finance-row muted"><span>(happiness &amp; crime affect this)</span></div>' +
    '<div class="finance-row"><span>Revenue this turn</span><span>' + money(upkeep.taxRevenue || 0) + '</span></div>' +
    ((upkeep.researchIncome || 0) > 0 ? '<div class="finance-row"><span>Research income</span><span>' + money(upkeep.researchIncome) + '</span></div>' : '') +
    '<div class="finance-row"><span>Credited this turn</span><span>' + money(upkeep.projectedTaxCredit || 0) + '</span></div>' +
    '<div class="finance-row muted"><span>(30% of revenue + research per turn)</span></div>' +
    '<div class="finance-row' + (stackedTaxes > 0 ? ' positive' : '') + '">' +
      '<span>&#x23F3; Stacked taxes</span>' +
      '<span>' + money(stackedTaxes) + ' (' + stackedTaxesTurns + ' turns)</span>' +
    '</div>' +
    (stackedTaxesTurns >= 12 ? '<div class="finance-row warning"><span>&#x26A0; Interest accruing at ' + lastTaxRate + '% &mdash; collect soon to maximise gains</span></div>' : '') +
    '<div class="finance-actions">' +
      '<button class="primary" data-action="collectTaxes" data-payload="{}"' + collectDisabled + '>Collect Taxes</button>' +
    '</div>' +
  '</div>';

  // -- Bills panel --
  var billsPanel = '<div class="finance-panel">' +
    '<div class="finance-panel-header">&#x1F4CB; Bills</div>' +
    '<div class="finance-row"><strong>Military Upkeep</strong></div>' +
    militaryRows +
    '<div class="finance-row"><span>Military subtotal</span><span>' + money(upkeep.money || 0) + '</span></div>' +
    '<div class="finance-row muted"><span>(gov &amp; edict modifiers applied)</span></div>' +
    (improvementsCount + projectsCount + wondersCount > 0 ? '<div class="finance-row"><strong>Building Upkeep</strong></div>' : '') +
    buildingRows +
    '<div class="finance-row"><span><strong>Total bills due</strong></span><span><strong>' + money(upkeep.totalBills || 0) + '</strong></span></div>' +
    (deficit ? '<div class="finance-row warning">&#x26A0; Maintenance Deficit &mdash; military strength halved until bills are paid</div>' : '') +
    (stackedBills > 0 ? '<div class="finance-row warning"><span>&#x23F3; Stacked bills</span><span>' + money(stackedBills) + ' (' + stackedBillsTurns + ' turns)</span></div>' : '') +
    (stackedBillsTurns >= 24 ? '<div class="finance-row warning"><span>&#x26A0; Bills compounding at ' + lastBillRate + '% &mdash; pay now to stop growth</span></div>' : '') +
    '<div class="finance-actions">' +
      '<button class="primary' + insufficientFunds + '" data-action="payBills" data-payload="{}"' + payDisabled + '>Pay Bills</button>' +
    '</div>' +
  '</div>';

  // -- Budget summary bar --
  var balanceClass = balance >= 0 ? 'positive' : 'negative';
  var budgetBar = '<div class="budget-summary-bar">' +
    '<div class="budget-col"><div class="budget-label">Income / Turn</div><div class="budget-val">' + money((upkeep.taxRevenue || 0) + (upkeep.researchIncome || 0)) + '</div></div>' +
    '<div class="budget-col"><div class="budget-label">Expenses / Turn</div><div class="budget-val">' + money(upkeep.totalBills || 0) + '</div></div>' +
    '<div class="budget-col"><div class="budget-label">Balance</div><div class="budget-val budget-balance ' + balanceClass + '">' + money(balance) + '</div></div>' +
  '</div>';

return '<section class="nation-section" id="nation-taxbill-section">' +
    '<div class="section-title"><h2>Taxes &amp; Bills</h2></div>' +
    '<div class="tax-bill-grid">' + taxesPanel + billsPanel + '</div>' +
    budgetBar +
  '</section>';
}

function renderStatisticsAccordion(n, state) {
  var stats = n.statistics || {};
  var privacy = n.privacy || {};
  
  // War section
  var warHtml = '';
  if (privacy.showWarStats !== false) {
    // Units used in war - weighted by cost for pie chart
    var soldiersUsed = stats.soldiersUsedInWars || 0;
    var tanksUsed = stats.tanksUsedInWars || 0;
    var aircraftUsed = stats.aircraftUsedInWars || 0;
    var shipsUsed = stats.shipsUsedInWars || 0;
    
    // Cost-based weights (soldier=1, tank=25, aircraft=50, ship=100)
    var soldierWeight = soldiersUsed * 1;
    var tankWeight = tanksUsed * 25;
    var aircraftWeight = aircraftUsed * 50;
    var shipWeight = shipsUsed * 100;
    var totalWeight = soldierWeight + tankWeight + aircraftWeight + shipWeight;
    
    var hasWarUnits = totalWeight > 0;
    
    var warUnitsPieHtml = hasWarUnits ? `
      <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Units Used in War (Cost-Weighted)</h4>
      <div class="pie-chart-container" style="display:flex;align-items:center;gap:1rem;margin:0.5rem 0;">
        <canvas id="warUnitsPieChart" width="200" height="200" style="max-width:100%;"></canvas>
        <div class="pie-legend" style="font-size:0.75rem;line-height:1.8;">
          ${soldierWeight > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:12px;height:12px;border-radius:2px;background:#22c55e;display:inline-block;"></span><span>Soldiers: ${number(soldiersUsed)} (${((soldierWeight/totalWeight)*100).toFixed(1)}%)</span></div>` : ''}
          ${tankWeight > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:12px;height:12px;border-radius:2px;background:#3b82f6;display:inline-block;"></span><span>Tanks: ${number(tanksUsed)} (${((tankWeight/totalWeight)*100).toFixed(1)}%)</span></div>` : ''}
          ${aircraftWeight > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:12px;height:12px;border-radius:2px;background:#f97316;display:inline-block;"></span><span>Aircraft: ${number(aircraftUsed)} (${((aircraftWeight/totalWeight)*100).toFixed(1)}%)</span></div>` : ''}
          ${shipWeight > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:12px;height:12px;border-radius:2px;background:#a855f7;display:inline-block;"></span><span>Ships: ${number(shipsUsed)} (${((shipWeight/totalWeight)*100).toFixed(1)}%)</span></div>` : ''}
        </div>
      </div>
    ` : '';
    
    warHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="war">
          <span class="accordion-icon">⚔️</span>
          <span class="accordion-title">War Statistics</span>
          <span class="accordion-toggle">▼</span>
        </button>
        <div class="accordion-content">
          ${tugOfWarBar('Wars Won', stats.warsWon || 0, 'Wars Lost', stats.warsLost || 0, 'Total Wars', stats.warsFought || 0, '#22c55e', '#ef4444')}
          ${tugOfWarBar('Outgoing Damage', stats.totalOutgoingWarDamage || 0, 'Incoming Damage', stats.totalIncomingWarDamage || 0, 'Net Damage', (stats.totalOutgoingWarDamage || 0) - (stats.totalIncomingWarDamage || 0), '#3b82f6', '#f97316')}
          <div class="stat-row"><span>Soldiers Used in Wars</span><span class="stat-value">${number(soldiersUsed)}</span></div>
          <div class="stat-row"><span>Tanks Used in Wars</span><span class="stat-value">${number(tanksUsed)}</span></div>
          <div class="stat-row"><span>Aircraft Used in Wars</span><span class="stat-value">${number(aircraftUsed)}</span></div>
          <div class="stat-row"><span>Ships Used in Wars</span><span class="stat-value">${number(shipsUsed)}</span></div>
          ${warUnitsPieHtml}
          ${tugOfWarBar('Missile Hits', stats.missileHits || 0, 'Missile Misses', stats.missileMisses || 0, 'Launched & Blocked', (stats.totalMissilesSent || 0) + (stats.missilesBlocked || 0), '#22c55e', '#ef4444')}
          ${tugOfWarBar('Nuke Hits', stats.nukeHits || 0, 'Nuke Misses', stats.nukeMisses || 0, 'Launched & Blocked', (stats.totalNukesSent || 0) + (stats.nukesBlocked || 0), '#3b82f6', '#f97316')}
          <div class="stat-row"><span>Espionage Operations</span><span class="stat-value">${number(stats.espionageOperationsTotal || 0)}</span></div>
        </div>
      </div>
    `;
  } else {
    warHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="war" disabled>
          <span class="accordion-icon">⚔️</span>
          <span class="accordion-title">War Statistics</span>
          <span class="accordion-locked">🔒 Hidden</span>
        </button>
      </div>
    `;
  }
  
  // Politics section
  var politicsHtml = '';
  if (privacy.showPoliticsStats !== false) {
    // World Forum stats
    var wfProposed = stats.worldForumMotionsProposed || 0;
    var wfPassed = stats.worldForumMotionsPassed || 0;
    var wfFailed = stats.worldForumMotionsFailed || 0;
    var wfVoted = stats.worldForumMotionsVoted || 0;
    var wfVotesFor = stats.worldForumVotesFor || 0;
    var wfVotesAgainst = stats.worldForumVotesAgainst || 0;
    var wfVotesAbstain = stats.worldForumVotesAbstain || 0;
    var wfTotalVotes = wfVotesFor + wfVotesAgainst + wfVotesAbstain;
    
    // Color Forum stats
    var cfProposed = stats.colorForumMotionsProposed || 0;
    var cfPassed = stats.colorForumMotionsPassed || 0;
    var cfFailed = stats.colorForumMotionsFailed || 0;
    var cfVoted = stats.colorForumMotionsVoted || 0;
    var cfVotesFor = stats.colorForumVotesFor || 0;
    var cfVotesAgainst = stats.colorForumVotesAgainst || 0;
    var cfVotesAbstain = stats.colorForumVotesAbstain || 0;
    var cfTotalVotes = cfVotesFor + cfVotesAgainst + cfVotesAbstain;
    
    var wfVotePieHtml = wfTotalVotes > 0 ? `
      <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">World Forum Vote Preference</h4>
      <div class="pie-chart-container" style="display:flex;align-items:center;gap:1rem;margin:0.5rem 0;">
        <canvas id="worldForumVotePieChart" width="150" height="150" style="max-width:100%;"></canvas>
        <div class="pie-legend" style="font-size:0.7rem;line-height:1.8;">
          ${wfVotesFor > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#22c55e;display:inline-block;"></span><span>For: ${number(wfVotesFor)} (${((wfVotesFor/wfTotalVotes)*100).toFixed(1)}%)</span></div>` : ''}
          ${wfVotesAgainst > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#ef4444;display:inline-block;"></span><span>Against: ${number(wfVotesAgainst)} (${((wfVotesAgainst/wfTotalVotes)*100).toFixed(1)}%)</span></div>` : ''}
          ${wfVotesAbstain > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#f59e0b;display:inline-block;"></span><span>Abstain: ${number(wfVotesAbstain)} (${((wfVotesAbstain/wfTotalVotes)*100).toFixed(1)}%)</span></div>` : ''}
        </div>
      </div>
    ` : '';
    
    var cfVotePieHtml = cfTotalVotes > 0 ? `
      <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Color Forum Vote Preference</h4>
      <div class="pie-chart-container" style="display:flex;align-items:center;gap:1rem;margin:0.5rem 0;">
        <canvas id="colorForumVotePieChart" width="150" height="150" style="max-width:100%;"></canvas>
        <div class="pie-legend" style="font-size:0.7rem;line-height:1.8;">
          ${cfVotesFor > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#22c55e;display:inline-block;"></span><span>For: ${number(cfVotesFor)} (${((cfVotesFor/cfTotalVotes)*100).toFixed(1)}%)</span></div>` : ''}
          ${cfVotesAgainst > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#ef4444;display:inline-block;"></span><span>Against: ${number(cfVotesAgainst)} (${((cfVotesAgainst/cfTotalVotes)*100).toFixed(1)}%)</span></div>` : ''}
          ${cfVotesAbstain > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#f59e0b;display:inline-block;"></span><span>Abstain: ${number(cfVotesAbstain)} (${((cfVotesAbstain/cfTotalVotes)*100).toFixed(1)}%)</span></div>` : ''}
        </div>
      </div>
    ` : '';
    
    politicsHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="politics">
          <span class="accordion-icon">🏛️</span>
          <span class="accordion-title">Politics Statistics</span>
          <span class="accordion-toggle">▼</span>
        </button>
        <div class="accordion-content">
          <div class="stat-row"><span>Times Elected to Congress</span><span class="stat-value">${number(stats.timesElectedCongress || 0)}</span></div>
          <div class="stat-row"><span>Votes Cast</span><span class="stat-value">${number(stats.votesCasted || 0)}</span></div>
          <div class="stat-row"><span>News Postings</span><span class="stat-value">${number(stats.newsPostings || 0)}</span></div>
          
          <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">World Forum (Global)</h4>
          ${tugOfWarBar('Motions Passed', wfPassed, 'Motions Failed', wfFailed, 'Motions Proposed', wfProposed, '#22c55e', '#ef4444')}
          <div class="stat-row"><span>Motions Voted On</span><span class="stat-value">${number(wfVoted)}</span></div>
          ${wfVotePieHtml}
          
          <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Color Forum (Faction)</h4>
          ${tugOfWarBar('Motions Passed', cfPassed, 'Motions Failed', cfFailed, 'Motions Proposed', cfProposed, '#3b82f6', '#f97316')}
          <div class="stat-row"><span>Motions Voted On</span><span class="stat-value">${number(cfVoted)}</span></div>
          ${cfVotePieHtml}
        </div>
      </div>
    `;
  } else {
    politicsHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="politics" disabled>
          <span class="accordion-icon">🏛️</span>
          <span class="accordion-title">Politics Statistics</span>
          <span class="accordion-locked">🔒 Hidden</span>
        </button>
      </div>
    `;
  }
  
  // Social section
  var socialHtml = '';
  if (privacy.showSocialStats !== false) {
    // Reaction breakdown for pie charts (no emoji slice)
    var givenLike = stats.newsReactionsGivenLike || 0;
    var givenDislike = stats.newsReactionsGivenDislike || 0;
    var givenLol = stats.newsReactionsGivenLol || 0;
    var givenWtf = stats.newsReactionsGivenWtf || 0;
    var givenTotal = givenLike + givenDislike + givenLol + givenWtf;
    
    var receivedLike = stats.newsReactionsReceivedLike || 0;
    var receivedDislike = stats.newsReactionsReceivedDislike || 0;
    var receivedLol = stats.newsReactionsReceivedLol || 0;
    var receivedWtf = stats.newsReactionsReceivedWtf || 0;
    var receivedTotal = receivedLike + receivedDislike + receivedLol + receivedWtf;
    
    var givenPieHtml = givenTotal > 0 ? `
      <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Reactions Given (Weighted)</h4>
      <div class="pie-chart-container" style="display:flex;align-items:center;gap:1rem;margin:0.5rem 0;">
        <canvas id="reactionsGivenPieChart" width="150" height="150" style="max-width:100%;"></canvas>
        <div class="pie-legend" style="font-size:0.7rem;line-height:1.8;">
          ${givenWtf > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#a855f7;display:inline-block;"></span><span>Wtf: ${number(givenWtf)} (${((givenWtf/givenTotal)*100).toFixed(1)}%)</span></div>` : ''}
          ${givenLol > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#f59e0b;display:inline-block;"></span><span>Lol: ${number(givenLol)} (${((givenLol/givenTotal)*100).toFixed(1)}%)</span></div>` : ''}
          ${givenDislike > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#ef4444;display:inline-block;"></span><span>Dislike: ${number(givenDislike)} (${((givenDislike/givenTotal)*100).toFixed(1)}%)</span></div>` : ''}
          ${givenLike > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#22c55e;display:inline-block;"></span><span>Like: ${number(givenLike)} (${((givenLike/givenTotal)*100).toFixed(1)}%)</span></div>` : ''}
        </div>
      </div>
      <div class="stat-row"><span>Total Weight</span><span class="stat-value">${number(stats.newsReactionsGivenWeight || 0)}</span></div>
    ` : '';
    
    var receivedPieHtml = receivedTotal > 0 ? `
      <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Reactions Received (Weighted)</h4>
      <div class="pie-chart-container" style="display:flex;align-items:center;gap:1rem;margin:0.5rem 0;">
        <canvas id="reactionsReceivedPieChart" width="150" height="150" style="max-width:100%;"></canvas>
        <div class="pie-legend" style="font-size:0.7rem;line-height:1.8;">
          ${receivedWtf > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#a855f7;display:inline-block;"></span><span>Wtf: ${number(receivedWtf)} (${((receivedWtf/receivedTotal)*100).toFixed(1)}%)</span></div>` : ''}
          ${receivedLol > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#f59e0b;display:inline-block;"></span><span>Lol: ${number(receivedLol)} (${((receivedLol/receivedTotal)*100).toFixed(1)}%)</span></div>` : ''}
          ${receivedDislike > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#ef4444;display:inline-block;"></span><span>Dislike: ${number(receivedDislike)} (${((receivedDislike/receivedTotal)*100).toFixed(1)}%)</span></div>` : ''}
          ${receivedLike > 0 ? `<div style="display:flex;align-items:center;gap:0.5rem;"><span style="width:10px;height:10px;border-radius:2px;background:#22c55e;display:inline-block;"></span><span>Like: ${number(receivedLike)} (${((receivedLike/receivedTotal)*100).toFixed(1)}%)</span></div>` : ''}
        </div>
      </div>
      <div class="stat-row"><span>Total Weight</span><span class="stat-value">${number(stats.newsReactionsReceivedWeight || 0)}</span></div>
    ` : '';
    
    // Messages tug-of-war
    var messagesSent = stats.messagesSentTotal || 0;
    var pmReceived = stats.privateMessagesReceived || 0;
    var chatReactionsGiven = stats.chatReactionsGiven || 0;
    var chatReactionsReceived = stats.chatReactionsReceived || 0;
    var messagesCenter = `Sent: ${number(messagesSent)} | PMs Recv: ${number(pmReceived)}`;
    var messagesTugHtml = tugOfWarBar('Chat Reactions Given', chatReactionsGiven, 'Chat Reactions Received', chatReactionsReceived, messagesCenter, '#3b82f6', '#f97316');
    
    // News Board tug-of-war
    var commentsMade = stats.newsCommentsMade || 0;
    var commentsReceived = stats.newsCommentsReceived || 0;
    var articlesPosted = stats.newsPostings || 0;
    var newsCenter = `Articles: ${number(articlesPosted)} | Comments Made: ${number(commentsMade)} | Comments Recv: ${number(commentsReceived)}`;
    var newsTugHtml = tugOfWarBar('Comments Made', commentsMade, 'Comments Received', commentsReceived, newsCenter, '#22c55e', '#ef4444');
    
    socialHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="social">
          <span class="accordion-icon">💬</span>
          <span class="accordion-title">Social Statistics</span>
          <span class="accordion-toggle">▼</span>
        </button>
        <div class="accordion-content">
          <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Messages</h4>
          ${messagesTugHtml}
          
          <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">News Board</h4>
          ${newsTugHtml}
          
          ${givenPieHtml}
          ${receivedPieHtml}
        </div>
      </div>
    `;
  } else {
    socialHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="social" disabled>
          <span class="accordion-icon">💬</span>
          <span class="accordion-title">Social Statistics</span>
          <span class="accordion-locked">🔒 Hidden</span>
        </button>
      </div>
    `;
  }
  
  // Casino section
  var casinoHtml = '';
  var casino = (state && state.casino) || n.casino || {};
  var casinoGames = casino.games || {};
  if (privacy.showCasinoStats !== false) {
    // Scratch-off card type breakdown for pie chart
    var scratchOffTypes = ['resources', 'pets', 'bricks', 'factions', 'beliefs', 'needs'];
    var scratchOffData = scratchOffTypes.map(type => {
      var key = 'scratch_off_' + type;
      var gameData = casinoGames[key];
      return {
        type: type,
        played: gameData?.played || 0,
        won: gameData?.won || 0,
        spent: gameData?.spent || 0,
        wonAmount: gameData?.wonAmount || 0
      };
    }).filter(d => d.played > 0);
    
    var totalScratchOffPlayed = scratchOffData.reduce((sum, d) => sum + d.played, 0);
    
    casinoHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="casino">
          <span class="accordion-icon">🎰</span>
          <span class="accordion-title">Casino Statistics</span>
          <span class="accordion-toggle">▼</span>
        </button>
        <div class="accordion-content">
          ${tugOfWarBar('Total Winnings', stats.casinoTotalWinnings || 0, 'Total Losses', stats.casinoTotalLosings || 0, 'Net Profit', (stats.casinoTotalWinnings || 0) - (stats.casinoTotalLosings || 0), '#22c55e', '#ef4444')}
          <div class="stat-row"><span>Times Bankrupt</span><span class="stat-value">${number(stats.casinoBankruptcies || 0)}</span></div>
          <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Per Game</h4>
          ${tugOfWarBar('Wheel Wins', casinoGames.wheel?.wins || 0, 'Wheel Losses', casinoGames.wheel?.losses || 0, 'Wheel Spins', casinoGames.wheel?.spins || 0, '#3b82f6', '#f97316')}
          ${tugOfWarBar('Keno Won', casinoGames.keno?.wonAmount || 0, 'Keno Lost', casinoGames.keno?.spent || 0, 'Keno Net', (casinoGames.keno?.wonAmount || 0) - (casinoGames.keno?.spent || 0), '#22c55e', '#ef4444')}
          ${tugOfWarBar('Blackjack Profit', casinoGames.blackjack?.wonAmount || 0, 'Blackjack Loss', casinoGames.blackjack?.spent || 0, 'Blackjack Net', (casinoGames.blackjack?.wonAmount || 0) - (casinoGames.blackjack?.spent || 0), '#3b82f6', '#f97316')}
          <div class="stat-row" style="margin-top:0.5rem;padding-top:0.5rem;border-top:1px solid var(--border-color);">
            <span>Blackjacks</span><span class="stat-value">${number(casinoGames.blackjack?.blackjacks || 0)}</span>
          </div>
          <div class="stat-row">
            <span>Double Downs</span><span class="stat-value">${number(casinoGames.blackjack?.doubleDowns || 0)}</span>
          </div>
          <div class="stat-row">
            <span>Splits</span><span class="stat-value">${number(casinoGames.blackjack?.splits || 0)}</span>
          </div>
          ${tugOfWarBar('Dice Profit', casinoGames.gamblerDice?.wonAmount || 0, 'Dice Loss', casinoGames.gamblerDice?.spent || 0, 'Dice Net', (casinoGames.gamblerDice?.wonAmount || 0) - (casinoGames.gamblerDice?.spent || 0), '#22c55e', '#ef4444')}
          ${tugOfWarBar('Scratch Won', casinoGames.scratchOff?.wonAmount || 0, 'Scratch Lost', casinoGames.scratchOff?.spent || 0, 'Scratch Net', (casinoGames.scratchOff?.wonAmount || 0) - (casinoGames.scratchOff?.spent || 0), '#3b82f6', '#f97316')}
          ${totalScratchOffPlayed > 0 ? `
            <h4 style="margin:0.75rem 0 0.5rem;font-size:0.85rem;color:var(--text-accent);">Scratch-Off Cards by Type</h4>
            <div class="pie-chart-container" style="display:flex;align-items:center;gap:1rem;margin:0.5rem 0;">
              <canvas id="scratchOffPieChart" width="200" height="200" style="max-width:100%;"></canvas>
              <div class="pie-legend" style="font-size:0.75rem;line-height:1.8;">
                ${scratchOffData.map((d, i) => {
                  var pct = totalScratchOffPlayed > 0 ? ((d.played / totalScratchOffPlayed) * 100).toFixed(1) : 0;
                  var colors = ['#3b82f6', '#22c55e', '#f97316', '#a855f7', '#ec4899', '#06b6d4'];
                  return `<div style="display:flex;align-items:center;gap:0.5rem;">
                    <span style="width:12px;height:12px;border-radius:2px;background:${colors[i % colors.length]};display:inline-block;"></span>
                    <span>${d.type.charAt(0).toUpperCase() + d.type.slice(1)}: ${number(d.played)} (${pct}%)</span>
                  </div>`;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  } else {
    casinoHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="casino" disabled>
          <span class="accordion-icon">🎰</span>
          <span class="accordion-title">Casino Statistics</span>
          <span class="accordion-locked">🔒 Hidden</span>
        </button>
      </div>
    `;
  }
  
  // Sports section
  var sportsHtml = '';
  if (privacy.showSportsStats !== false) {
    // Get per-sport breakdown from sports teams
    var sportsTeams = n.sportsTeams || {};
    var basketballTeam = sportsTeams.basketball;
    var hockeyTeam = sportsTeams.hockey;
    var soccerTeam = sportsTeams.soccer;
    var footballTeam = sportsTeams.football;
    
    var basketballFans = basketballTeam ? (basketballTeam.fans || 0) : 0;
    var hockeyFans = hockeyTeam ? (hockeyTeam.fans || 0) : 0;
    var soccerFans = soccerTeam ? (soccerTeam.fans || 0) : 0;
    var footballFans = footballTeam ? (footballTeam.fans || 0) : 0;
    
    var basketballDrafted = basketballTeam ? (basketballTeam.playersDrafted || 0) : 0;
    var hockeyDrafted = hockeyTeam ? (hockeyTeam.playersDrafted || 0) : 0;
    var soccerDrafted = soccerTeam ? (soccerTeam.playersDrafted || 0) : 0;
    var footballDrafted = footballTeam ? (footballTeam.playersDrafted || 0) : 0;
    
    var basketballStats = basketballTeam ? (basketballTeam.stats || {}) : {};
    var hockeyStats = hockeyTeam ? (hockeyTeam.stats || {}) : {};
    var soccerStats = soccerTeam ? (soccerTeam.stats || {}) : {};
    var footballStats = footballTeam ? (footballTeam.stats || {}) : {};
    
    // Helper to compute coach rating from team stats
    function computeCoachRating(stats) {
      var total = (stats.wins || 0) + (stats.losses || 0);
      if (total === 0) return 0;
      var winComponent = (stats.wins / total) * 60;
      var tournamentComponent = Math.min(((stats.tournamentsWon || 0) + (stats.worldTournamentsWon || 0)) * 10, 40);
      return Math.round(winComponent + tournamentComponent);
    }
    
    var basketballCoachRating = computeCoachRating(basketballStats);
    var hockeyCoachRating = computeCoachRating(hockeyStats);
    var soccerCoachRating = computeCoachRating(soccerStats);
    var footballCoachRating = computeCoachRating(footballStats);
    var overallCoachRating = Math.round((basketballCoachRating + hockeyCoachRating + soccerCoachRating + footballCoachRating) / 4);
    
    // Compute summary totals from teams
    var totalDrafted = basketballDrafted + hockeyDrafted + soccerDrafted + footballDrafted;
    var totalInjuries = (basketballStats.totalInjuries || 0) + (hockeyStats.totalInjuries || 0) + (soccerStats.totalInjuries || 0) + (footballStats.totalInjuries || 0);
    var totalSeasonEntered = (basketballStats.tournamentsEntered || 0) + (hockeyStats.tournamentsEntered || 0) + (soccerStats.tournamentsEntered || 0) + (footballStats.tournamentsEntered || 0);
    var totalSeasonWon = (basketballStats.tournamentsWon || 0) + (hockeyStats.tournamentsWon || 0) + (soccerStats.tournamentsWon || 0) + (footballStats.tournamentsWon || 0);
    var totalWorldEntered = (basketballStats.worldTournamentsEntered || 0) + (hockeyStats.worldTournamentsEntered || 0) + (soccerStats.worldTournamentsEntered || 0) + (footballStats.worldTournamentsEntered || 0);
    var totalWorldWon = (basketballStats.worldTournamentsWon || 0) + (hockeyStats.worldTournamentsWon || 0) + (soccerStats.worldTournamentsWon || 0) + (footballStats.worldTournamentsWon || 0);
    
    // Helper to build sport section with tug-of-war bars
    function buildSportSection(sportKey, team, icon, trophyIcon, worldIcon, color1, color2) {
      if (!team) return '';
      var stats = team.stats || {};
      var fans = team.fans || 0;
      var drafted = team.playersDrafted || 0;
      var wins = stats.wins || 0;
      var losses = stats.losses || 0;
      var draws = stats.draws || 0;
      var gamesPlayed = wins + losses + draws;
      var tournamentsEntered = stats.tournamentsEntered || 0;
      var tournamentsWon = stats.tournamentsWon || 0;
      var worldTournamentsEntered = stats.worldTournamentsEntered || 0;
      var worldTournamentsWon = stats.worldTournamentsWon || 0;
      var coachRating = computeCoachRating(stats);
      var injuries = stats.totalInjuries || 0;
      
      // Sport-specific stats
      var sportSpecific = '';
      if (sportKey === 'basketball') {
        sportSpecific = `
          <h5 style="margin:0.5rem 0 0.25rem;font-size:0.8rem;color:var(--text-accent);">Scoring & Playmaking</h5>
          <div class="stat-row"><span>Points Scored</span><span class="stat-value">${number(stats.basketballPoints || 0)}</span></div>
          <div class="stat-row"><span>Shots Taken</span><span class="stat-value">${number(stats.basketballShots || 0)}</span></div>
          <div class="stat-row"><span>Steals</span><span class="stat-value">${number(stats.basketballSteals || 0)}</span></div>
          <div class="stat-row"><span>Rebounds</span><span class="stat-value">${number(stats.rebounds || 0)}</span></div>
          <div class="stat-row"><span>Blocks</span><span class="stat-value">${number(stats.basketballBlocks || 0)}</span></div>
        `;
      } else if (sportKey === 'hockey') {
        sportSpecific = `
          <h5 style="margin:0.5rem 0 0.25rem;font-size:0.8rem;color:var(--text-accent);">Scoring & Defense</h5>
          <div class="stat-row"><span>Goals</span><span class="stat-value">${number(stats.hockeyPoints || 0)}</span></div>
          <div class="stat-row"><span>Shots</span><span class="stat-value">${number(stats.hockeyShots || 0)}</span></div>
          <div class="stat-row"><span>Blocks</span><span class="stat-value">${number(stats.hockeyBlocks || 0)}</span></div>
          <div class="stat-row"><span>Fights</span><span class="stat-value">${number(stats.fights || 0)}</span></div>
        `;
      } else if (sportKey === 'soccer') {
        sportSpecific = `
          <h5 style="margin:0.5rem 0 0.25rem;font-size:0.8rem;color:var(--text-accent);">Scoring & Defense</h5>
          <div class="stat-row"><span>Goals</span><span class="stat-value">${number(stats.soccerPoints || 0)}</span></div>
          <div class="stat-row"><span>Steals</span><span class="stat-value">${number(stats.soccerSteals || 0)}</span></div>
        `;
      } else if (sportKey === 'football') {
        sportSpecific = `
          <h5 style="margin:0.5rem 0 0.25rem;font-size:0.8rem;color:var(--text-accent);">Scoring & Playmaking</h5>
          <div class="stat-row"><span>Touchdowns</span><span class="stat-value">${number(stats.touchdowns || 0)}</span></div>
          <div class="stat-row"><span>Field Goals</span><span class="stat-value">${number(stats.fieldGoals || 0)}</span></div>
          <div class="stat-row"><span>Extra Points</span><span class="stat-value">${number(stats.extraPoints || 0)}</span></div>
          <div class="stat-row"><span>2pt Conversions</span><span class="stat-value">${number(stats.conversions2pt || 0)}</span></div>
          <div class="stat-row"><span>Interceptions</span><span class="stat-value">${number(stats.interceptions || 0)}</span></div>
          <div class="stat-row"><span>Passes</span><span class="stat-value">${number(stats.passes || 0)}</span></div>
        `;
      }
      
      return `
        <div class="accordion-section sport-subsection" style="margin-top:0.5rem;border-left:3px solid ${color1};padding-left:1rem;">
          <button class="accordion-header" data-accordion="sport-${sportKey}" style="font-size:0.9rem;">
            <img src="assets/images/Sports/${icon}" alt="${sportKey}" style="width:20px;height:20px;margin-right:0.5rem;vertical-align:middle;">
            <span class="accordion-title">${sportKey.charAt(0).toUpperCase() + sportKey.slice(1)}</span>
            <span class="accordion-toggle">▼</span>
          </button>
          <div class="accordion-content">
            <div class="stat-row"><span>Fans</span><span class="stat-value">${number(fans)}</span></div>
            ${tugOfWarBar('Drafted', drafted, 'Retired/Released', 0, 'Total: ' + drafted, color1, color2)}
            <div class="stat-row"><span>Coach Rating</span><span class="stat-value">${coachRating}/100</span></div>
            ${tugOfWarBar('Injuries', injuries, 'Healthy Games', gamesPlayed - injuries, 'Total Injuries: ' + injuries, '#ef4444', '#22c55e')}
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">Match Record</h5>
            ${tugOfWarBar('Wins', wins, 'Losses', losses, 'Games: ' + gamesPlayed + ' (W:' + wins + ' L:' + losses + ' D:' + draws + ')', color1, color2)}
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">Season Tournaments</h5>
            <img src="assets/images/Sports/${trophyIcon}" alt="Trophy" style="width:18px;height:18px;vertical-align:middle;margin-right:0.25rem;">
            ${tugOfWarBar('Won', tournamentsWon, 'Lost', tournamentsEntered - tournamentsWon, 'Entered: ' + tournamentsEntered + ' | Won: ' + tournamentsWon, '#22c55e', '#ef4444')}
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">World Tournaments</h5>
            <img src="assets/images/Sports/${worldIcon}" alt="World Trophy" style="width:18px;height:18px;vertical-align:middle;margin-right:0.25rem;">
            ${tugOfWarBar('Won', worldTournamentsWon, 'Lost', worldTournamentsEntered - worldTournamentsWon, 'Entered: ' + worldTournamentsEntered + ' | Won: ' + worldTournamentsWon, '#3b82f6', '#f97316')}
            
            ${sportSpecific}
          </div>
        </div>
      `;
    }
    
    var basketballSection = buildSportSection('basketball', basketballTeam, 'basketball.png', 'basketball-trophy.png', 'world-basketball.png', '#f97316', '#ea580c');
    var hockeySection = buildSportSection('hockey', hockeyTeam, 'hockey.png', 'hockey-trophy.png', 'world-hockey.png', '#3b82f6', '#2563eb');
    var soccerSection = buildSportSection('soccer', soccerTeam, 'soccer.png', 'soccer-trophy.png', 'world-soccer.png', '#22c55e', '#16a34a');
    var footballSection = buildSportSection('football', footballTeam, 'football.png', 'football-trophy.png', 'world-football.png', '#a855f7', '#9333ea');
    
    // Cycling emoji for sports header
    var sportIcons = ['basketball.png', 'hockey.png', 'soccer.png', 'football.png'];
    
    sportsHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="sports" id="sports-accordion-header">
          <span class="accordion-icon" id="sports-cycling-icon"><img src="assets/images/Sports/basketball.png" alt="Sports" style="width:24px;height:24px;vertical-align:middle;"></span>
          <span class="accordion-title">Sports Statistics</span>
          <span class="accordion-toggle">▼</span>
        </button>
        <div class="accordion-content">
          <div class="sports-summary">
            <div class="stat-row"><span>Overall Coach Rating</span><span class="stat-value">${overallCoachRating}/100</span></div>
            <div class="stat-row"><span>Total Sports Fans</span><span class="stat-value">${number(stats.sportsTotalFans || 0)}</span></div>
            ${tugOfWarBar('Players Drafted', totalDrafted, 'Retired/Released', 0, 'Total Drafted: ' + totalDrafted, '#3b82f6', '#64748b')}
            ${tugOfWarBar('Total Injuries', totalInjuries, 'Healthy Games', 0, 'Total Injuries: ' + totalInjuries, '#ef4444', '#22c55e')}
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">Season Tournaments (All Sports)</h5>
            <img src="assets/images/Sports/leaderboard.png" alt="Trophy" style="width:18px;height:18px;vertical-align:middle;margin-right:0.25rem;">
            ${tugOfWarBar('Won', totalSeasonWon, 'Lost', totalSeasonEntered - totalSeasonWon, 'Entered: ' + totalSeasonEntered + ' | Won: ' + totalSeasonWon, '#22c55e', '#ef4444')}
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">World Tournaments (All Sports)</h5>
            <img src="assets/images/Sports/world-soccer.png" alt="World Trophy" style="width:18px;height:18px;vertical-align:middle;margin-right:0.25rem;">
            ${tugOfWarBar('Won', totalWorldWon, 'Lost', totalWorldEntered - totalWorldWon, 'Entered: ' + totalWorldEntered + ' | Won: ' + totalWorldWon, '#3b82f6', '#f97316')}
          </div>
          <div class="sports-breakdown">
            ${basketballSection}
            ${hockeySection}
            ${soccerSection}
            ${footballSection}
          </div>
        </div>
      </div>
    `;
  } else {
    sportsHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="sports" disabled>
          <span class="accordion-icon">🏀</span>
          <span class="accordion-title">Sports Statistics</span>
          <span class="accordion-locked">🔒 Hidden</span>
        </button>
      </div>
    `;
  }
  
  // Wrestling section
  var wrestlingHtml = '';
  if (privacy.showWrestlingStats !== false) {
    var promotion = n.wrestlingPromotion;
    
    // Build rating distribution from show history
    var ratingDist = { '1.0': 0, '1.5': 0, '2.0': 0, '2.5': 0, '3.0': 0, '3.5': 0, '4.0': 0, '4.5': 0, '5.0': 0 };
    var totalRatedMatches = 0;
    if (promotion && promotion.showHistory) {
      for (const show of promotion.showHistory) {
        if (show.matches) {
          for (const match of show.matches) {
            var grade = parseFloat(match.matchGrade || "0.0") || 0;
            if (grade > 0) {
              // Round to nearest 0.5
              var rounded = Math.round(grade * 2) / 2;
              var key = rounded.toFixed(1);
              if (ratingDist[key] !== undefined) {
                ratingDist[key]++;
                totalRatedMatches++;
              }
            }
          }
        }
      }
    }
    
    // Build rating distribution bar chart HTML
    var ratingChartHtml = '';
    if (totalRatedMatches > 0) {
      var maxCount = Math.max(...Object.values(ratingDist));
      var ratings = ['1.0', '1.5', '2.0', '2.5', '3.0', '3.5', '4.0', '4.5', '5.0'];
      var barColors = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'];
      
      ratingChartHtml = `
        <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">Match Rating Distribution</h5>
        <div class="rating-dist-chart" style="display:flex;flex-direction:column;gap:0.25rem;margin:0.5rem 0;">
          ${ratings.map((r, i) => {
            var count = ratingDist[r] || 0;
            var pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
            return `
              <div style="display:flex;align-items:center;gap:0.5rem;height:20px;">
                <span style="width:35px;font-size:0.7rem;text-align:right;color:var(--text-muted);">${r}★</span>
                <div style="flex:1;background:var(--border-color);border-radius:3px;height:100%;overflow:hidden;">
                  <div style="width:${pct}%;height:100%;background:${barColors[i]};border-radius:3px;transition:width 0.3s ease;"></div>
                </div>
                <span style="width:40px;font-size:0.7rem;text-align:left;color:var(--text-accent);">${number(count)}</span>
              </div>
            `;
          }).join('')}
        </div>
        <div class="stat-row"><span>Total Rated Matches</span><span class="stat-value">${number(totalRatedMatches)}</span></div>
      `;
    }
    
    wrestlingHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="wrestling">
          <span class="accordion-icon">🤼</span>
          <span class="accordion-title">Wrestling Statistics</span>
          <span class="accordion-toggle">▼</span>
        </button>
        <div class="accordion-content">
          ${promotion ? `
            <div class="stat-row"><span>Promotion Name</span><span class="stat-value">${esc(promotion.name || 'N/A')}</span></div>
            <div class="stat-row"><span>Shows Held</span><span class="stat-value">${number(promotion.statistics?.showsHeld || 0)}</span></div>
            <div class="stat-row"><span>Total Matches</span><span class="stat-value">${number(promotion.statistics?.totalMatches || 0)}</span></div>
            <div class="stat-row"><span>Title Changes</span><span class="stat-value">${number(promotion.statistics?.titleChanges || 0)}</span></div>
            <div class="stat-row"><span>Total Fans</span><span class="stat-value">${number(promotion.fans || 0)}</span></div>
            <div class="stat-row"><span>Max Fans Ever</span><span class="stat-value">${number(promotion.maxFansEver || 0)}</span></div>
            <div class="stat-row"><span>Total Revenue</span><span class="stat-value">${money(promotion.statistics?.totalRevenue || 0)}</span></div>
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">Wrestler Health</h5>
            ${tugOfWarBar('Injuries', promotion.statistics?.injuriesTotal || 0, 'Healthy', (promotion.statistics?.totalMatches || 0) * 2 - (promotion.statistics?.injuriesTotal || 0), 'Total Injuries: ' + (promotion.statistics?.injuriesTotal || 0), '#ef4444', '#22c55e')}
            
            <h5 style="margin:0.75rem 0 0.5rem;font-size:0.8rem;color:var(--text-accent);">Mass PPV Record</h5>
            ${tugOfWarBar('Wins', promotion.statistics?.massPpvWins || 0, 'Losses', promotion.statistics?.massPpvLosses || 0, 'Total: ' + ((promotion.statistics?.massPpvWins || 0) + (promotion.statistics?.massPpvLosses || 0)) + ' (W:' + (promotion.statistics?.massPpvWins || 0) + ' L:' + (promotion.statistics?.massPpvLosses || 0) + ')', '#3b82f6', '#f97316')}
            
            ${ratingChartHtml}
          ` : '<div class="stat-row"><span>No wrestling promotion yet</span></div>'}
          <div class="stat-row"><span>Wrestlers Drafted</span><span class="stat-value">${number(stats.wrestlersDrafted || 0)}</span></div>
          <div class="stat-row"><span>Five-Star Matches</span><span class="stat-value">${number(stats.fiveStarMatches || 0)}</span></div>
        </div>
      </div>
    `;
  } else {
    wrestlingHtml = `
      <div class="accordion-section">
        <button class="accordion-header" data-accordion="wrestling" disabled>
          <span class="accordion-icon">🤼</span>
          <span class="accordion-title">Wrestling Statistics</span>
          <span class="accordion-locked">🔒 Hidden</span>
        </button>
      </div>
    `;
  }
  
  return warHtml + politicsHtml + socialHtml + casinoHtml + sportsHtml + wrestlingHtml;
}

/* ═══════════════════════════════════════════════════════════════════════════
   PEOPLE SECTION — Demographics & Jobs
   ═══════════════════════════════════════════════════════════════════════════ */

function renderPeopleSection(n, state, catalog) {
  var demo = n.demographics || {};
  var jobs = n.jobs || {};
  var popGrowth = n.populationGrowth || {};
  var totalPop = n.population || 0;

  // Demographics data
  var ageCounts = demo.ageCounts || {};
  var educationCounts = demo.educationCounts || {};

  // Jobs data
  var workforce = jobs.workforce || 0;
  var employed = jobs.employed || 0;
  var unemployed = jobs.unemployed || 0;
  var students = jobs.students || 0;
  var retired = jobs.retired || 0;
  var dependents = jobs.dependents || 0;
  var unemploymentRate = jobs.unemploymentRate || 0;
  var buckets = jobs.buckets || {};

  // Age band labels and colors
  var ageBands = [
    { key: 'newborn', label: 'Newborn (0-4)', color: '#fce7f3' },
    { key: 'infant', label: 'Infant (5-11)', color: '#fbcfe8' },
    { key: 'toddler', label: 'Toddler (12-19)', color: '#f9a8d4' },
    { key: 'child', label: 'Child (20-34)', color: '#f472b6' },
    { key: 'teen', label: 'Teen (35-104)', color: '#ec4899' },
    { key: 'youngAdult', label: 'Young Adult (105-174)', color: '#d946ef' },
    { key: 'adult', label: 'Adult (175-244)', color: '#c026d3' },
    { key: 'middleAged', label: 'Middle Aged (245-314)', color: '#a21caf' },
    { key: 'older', label: 'Older (315-334)', color: '#86198f' },
    { key: 'senior', label: 'Senior (335-354)', color: '#701a75' },
    { key: 'elderly', label: 'Elderly (355+)', color: '#4a044e' }
  ];

  // Education level labels and colors
  var educationLevels = [
    { key: 'none', label: 'No Education', color: '#fef3c7' },
    { key: 'primary', label: 'Primary', color: '#fde68a' },
    { key: 'secondary', label: 'Secondary', color: '#fcd34d' },
    { key: 'higher', label: 'Higher', color: '#fbbf24' }
  ];

  // Job category colors (grouped by tier/type)
  var jobColors = {
    // Tier 1
    farm: '#84cc16', hospital: '#22c55e', policeStation: '#3b82f6', school: '#a855f7',
    port: '#06b6d4', casino: '#f97316', factory: '#6b7280', barracks: '#ef4444',
    airforceBase: '#0ea5e9', harbor: '#06b6d4', embassy: '#8b5cf6', foreignAffairsOffice: '#7c3aed',
    internalAffairsOffice: '#7c3aed', recyclingCenter: '#84cc16', park: '#22c55e', treePlantation: '#16a34a',
    researchLab: '#a855f7', well: '#06b6d4', steelMill: '#6b7280', bronzeSmelter: '#92400e',
    leadRefinery: '#6b7280', aluminumSmelter: '#6b7280', copperRefinery: '#92400e',
    uraniumEnrichmentPlant: '#a855f7', gasolineRefinery: '#f97316', steelFoundry: '#6b7280',
    bronzeCasting: '#92400e', leadCasting: '#92400e', aluminumExtrusion: '#6b7280',
    copperDrawing: '#92400e', uraniumFuelFabrication: '#a855f7', gasolineBlending: '#f97316',
    communityGarden: '#22c55e', urbanArboretum: '#16a34a', wetlandsPreserve: '#06b6d4',
    wasteTreatmentPlant: '#6b7280', emissionsScrubberTower: '#6b7280', bioremediationCenter: '#22c55e',
    // Tier 2
    university: '#a855f7', advancedUniversity: '#9333ea', missileSilo: '#ef4444', ironCurtain: '#ef4444',
    nuclearShield: '#ef4444', commandCenter: '#ef4444', militaryAcademy: '#ef4444', ambulanceHub: '#ec4899',
    governmentStatue: '#fbbf24', religiousStatue: '#fbbf24', spyOperations: '#8b5cf6', swatPolice: '#3b82f6',
    advancedResearch: '#a855f7', enhancedPolice: '#3b82f6', sportsBetting: '#f97316', enhancedBarracks: '#ef4444',
    enhancedFactories: '#6b7280', enhancedAirforces: '#0ea5e9', enhancedNavy: '#0ea5e9', broadcasting: '#ec4899',
    financialAssistanceOffice: '#22c55e', officeOfRelationships: '#8b5cf6', enhancedRecycling: '#22c55e',
    advancedAgriculture: '#84cc16', farmSynergy: '#84cc16', advancedWellDrilling: '#06b6d4', wellSynergy: '#06b6d4',
    salvageYard: '#6b7280', militarySalvage: '#6b7280', greenSpaceInitiative: '#22c55e', urbanForestryProgram: '#16a34a',
    carbonCaptureProgram: '#22c55e', cleanAirRegulations: '#22c55e', publicTransitExpansion: '#06b6d4', epaAgency: '#22c55e',
    foodProduction: '#84cc16', waterProduction: '#06b6d4',
    // Tier 3
    governmentMonument: '#fbbf24', religiousMonument: '#fbbf24', great_library: '#a855f7', grandResearchAcademy: '#a855f7',
    environmentalResearchComplex: '#22c55e', universalEducation: '#a855f7', universalHealthcare: '#ec4899',
    enhancedSilos: '#ef4444', enhancedSpyOps: '#8b5cf6', militaryRecovery: '#6b7280', enhancedSalvage: '#6b7280',
    nuclearWarheadFacility: '#ef4444', enhancedNuclearWarheads: '#ef4444', basketballStadium: '#f97316',
    hockeyStadium: '#3b82f6', soccerStadium: '#22c55e', allianceHeadquarters: '#8b5cf6', supremeMining: '#92400e',
    cleanMining: '#22c55e', supremeAssembly: '#6b7280', cleanAssembly: '#22c55e', supremeRecycling: '#22c55e',
    supremeMilitary: '#ef4444', internet: '#0ea5e9', abundanceTemple: '#84cc16', aqueductOfLife: '#06b6d4',
    nationalParksSystem: '#22c55e', ancientForestPreserve: '#16a34a', carbonSequestrationFacility: '#22c55e',
    atmosphericFiltrationDome: '#22c55e', greenTechnologyInstitute: '#22c55e', globalClimateAccord: '#22c55e', zeroEmissionZone: '#22c55e'
  };

  // Calculate education totals across all ages
  var eduTotals = { none: 0, primary: 0, secondary: 0, higher: 0 };
  for (var band of Object.keys(educationCounts)) {
    for (var edu of ['none', 'primary', 'secondary', 'higher']) {
      eduTotals[edu] += educationCounts[band]?.[edu] || 0;
    }
  }

  // Calculate job totals
  var jobEntries = [];
  var totalJobs = 0;
  for (var buildingKey of Object.keys(buckets)) {
    var buildingJobs = buckets[buildingKey] || {};
    for (var jobKey of Object.keys(buildingJobs)) {
      var count = buildingJobs[jobKey] || 0;
      if (count > 0) {
        var jobDef = (catalog?.jobDefinitions || {})[buildingKey];
        var jobInfo = jobDef?.jobs?.find(function(j) { return j.key === jobKey; });
        jobEntries.push({
          building: buildingKey,
          jobKey: jobKey,
          title: jobInfo?.title || jobKey,
          count: count,
          color: jobColors[buildingKey] || '#94a3b8'
        });
        totalJobs += count;
      }
    }
  }

  // Sort jobs by count descending
  jobEntries.sort(function(a, b) { return b.count - a.count; });

  // Calculate totals for age pie chart
  var totalAgePop = Object.values(ageCounts).reduce(function(a, b) { return a + b; }, 0);

  // Calculate totals for education pie chart
  var totalEduPop = Object.values(eduTotals).reduce(function(a, b) { return a + b; }, 0);

  // Calculate job categories summary (employed, students, retired, unemployed, dependents)
  var jobCategories = [
    { key: 'employed', label: 'Employed', count: employed, color: '#22c55e' },
    { key: 'students', label: 'Students', count: students, color: '#3b82f6' },
    { key: 'retired', label: 'Retired', count: retired, color: '#a855f7' },
    { key: 'unemployed', label: 'Unemployed', count: unemployed, color: '#ef4444' },
    { key: 'dependents', label: 'Dependents', count: dependents, color: '#f59e0b' }
  ];

  return `
    <div class="people-tabs" id="people-tabs">
      <button class="people-tab active" data-tab="demographics">Demographics</button>
      <button class="people-tab" data-tab="jobs">Jobs</button>
    </div>

    <div class="people-tab-panels">
      <!-- Demographics Panel -->
      <div class="people-tab-panel active" data-panel="demographics">
        <div class="people-summary-cards">
          <div class="people-stat-card">
            <div class="people-stat-label">Total Population</div>
            <div class="people-stat-value">${number(totalPop)}</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Workforce</div>
            <div class="people-stat-value">${number(workforce)} (${totalPop > 0 ? Math.round((workforce / totalPop) * 100) : 0}%)</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Dependents</div>
            <div class="people-stat-value">${number(dependents)} (${totalPop > 0 ? Math.round((dependents / totalPop) * 100) : 0}%)</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Literacy</div>
            <div class="people-stat-value">${Math.round(n.nationStats?.literacy || 0)}%</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Age Factor</div>
            <div class="people-stat-value">${popGrowth.ageFactor ? (popGrowth.ageFactor * 100).toFixed(1) + '%' : 'N/A'}</div>
          </div>
        </div>

        <div class="people-pie-charts">
          <div class="pie-chart-section">
            <h3>Age Distribution</h3>
            <div class="pie-chart-container">
              <canvas id="agePieChart" width="300" height="300"></canvas>
              <div class="pie-legend" id="agePieLegend"></div>
            </div>
          </div>
          <div class="pie-chart-section">
            <h3>Education Levels</h3>
            <div class="pie-chart-container">
              <canvas id="educationPieChart" width="300" height="300"></canvas>
              <div class="pie-legend" id="educationPieLegend"></div>
            </div>
          </div>
        </div>

        <div class="people-data-tables">
          <div class="data-table-section">
            <h3>Age Bands</h3>
            <table class="people-table">
              <thead><tr><th>Age Band</th><th>Population</th><th>% of Total</th></tr></thead>
              <tbody>
                ${ageBands.map(function(band) {
                  var count = ageCounts[band.key] || 0;
                  var pct = totalAgePop > 0 ? ((count / totalAgePop) * 100).toFixed(1) : 0;
                  return `<tr>
                    <td><span class="color-swatch" style="background:${band.color}"></span>${esc(band.label)}</td>
                    <td>${number(count)}</td>
                    <td>${pct}%</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="data-table-section">
            <h3>Education Levels</h3>
            <table class="people-table">
              <thead><tr><th>Education Level</th><th>Population</th><th>% of Total</th></tr></thead>
              <tbody>
                ${educationLevels.map(function(edu) {
                  var count = eduTotals[edu.key] || 0;
                  var pct = totalEduPop > 0 ? ((count / totalEduPop) * 100).toFixed(1) : 0;
                  return `<tr>
                    <td><span class="color-swatch" style="background:${edu.color}"></span>${esc(edu.label)}</td>
                    <td>${number(count)}</td>
                    <td>${pct}%</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Jobs Panel -->
      <div class="people-tab-panel" data-panel="jobs">
        <div class="people-summary-cards">
          <div class="people-stat-card">
            <div class="people-stat-label">Total Population</div>
            <div class="people-stat-value">${number(totalPop)}</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Workforce</div>
            <div class="people-stat-value">${number(workforce)}</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Employed</div>
            <div class="people-stat-value">${number(employed)} (${totalPop > 0 ? ((employed / totalPop) * 100).toFixed(1) : 0}%)</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Unemployment</div>
            <div class="people-stat-value">${(unemploymentRate * 100).toFixed(1)}%</div>
          </div>
          <div class="people-stat-card">
            <div class="people-stat-label">Avg Wage</div>
            <div class="people-stat-value">$${number(employed > 0 ? Math.round(jobs.totalWages / employed) : 0)}</div>
          </div>
        </div>

        <div class="people-pie-charts">
          <div class="pie-chart-section">
            <h3>Employment Status</h3>
            <div class="pie-chart-container">
              <canvas id="employmentPieChart" width="300" height="300"></canvas>
              <div class="pie-legend" id="employmentPieLegend"></div>
            </div>
          </div>
          <div class="pie-chart-section">
            <h3>Job Distribution (Top 12)</h3>
            <div class="pie-chart-container">
              <canvas id="jobsPieChart" width="300" height="300"></canvas>
              <div class="pie-legend" id="jobsPieLegend"></div>
            </div>
          </div>
        </div>

        <div class="people-data-tables">
          <div class="data-table-section">
            <h3>Employment Categories</h3>
            <table class="people-table">
              <thead><tr><th>Category</th><th>Count</th><th>% of Population</th></tr></thead>
              <tbody>
                ${jobCategories.map(function(cat) {
                  var pct = totalPop > 0 ? ((cat.count / totalPop) * 100).toFixed(1) : 0;
                  return `<tr>
                    <td><span class="color-swatch" style="background:${cat.color}"></span>${esc(cat.label)}</td>
                    <td>${number(cat.count)}</td>
                    <td>${pct}%</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="data-table-section">
            <h3>Job Details</h3>
            <table class="people-table">
              <thead><tr><th>Job</th><th>Building</th><th>Count</th><th>% of Employed</th></tr></thead>
              <tbody>
                ${jobEntries.slice(0, 20).map(function(job) {
                  var pct = employed > 0 ? ((job.count / employed) * 100).toFixed(1) : 0;
                  return `<tr>
                    <td><span class="color-swatch" style="background:${job.color}"></span>${esc(job.title)}</td>
                    <td>${esc(human(job.building))}</td>
                    <td>${number(job.count)}</td>
                    <td>${pct}%</td>
                  </tr>`;
                }).join('')}
                ${jobEntries.length > 20 ? `<tr><td colspan="4" class="muted">... and ${jobEntries.length - 20} more job types</td></tr>` : ''}
                ${jobEntries.length === 0 ? '<tr><td colspan="4" class="muted">No jobs assigned yet — build improvements to create jobs</td></tr>' : ''}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <script>
      // Initialize pie charts when the section is visible
      (function() {
        function drawPieChart(canvasId, legendId, data, colors) {
          var canvas = document.getElementById(canvasId);
          var legend = document.getElementById(legendId);
          if (!canvas || !legend) return;
          var ctx = canvas.getContext('2d');
          var total = data.reduce(function(sum, d) { return sum + d.value; }, 0);
          if (total === 0) {
            legend.innerHTML = '<div class="muted">No data</div>';
            return;
          }
          var centerX = canvas.width / 2;
          var centerY = canvas.height / 2;
          var radius = Math.min(centerX, centerY) - 10;
          var startAngle = -Math.PI / 2;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          data.forEach(function(d, i) {
            var sliceAngle = (d.value / total) * 2 * Math.PI;
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
            ctx.closePath();
            ctx.fillStyle = colors[i % colors.length];
            ctx.fill();
            startAngle += sliceAngle;
          });
          // Legend
          legend.innerHTML = data.map(function(d, i) {
            var pct = ((d.value / total) * 100).toFixed(1);
            return '<div style="display:flex;align-items:center;gap:0.5rem;margin:0.25rem 0;">' +
              '<span style="width:12px;height:12px;border-radius:2px;background:' + colors[i % colors.length] + ';display:inline-block;"></span>' +
              '<span style="font-size:0.8rem;">' + esc(d.label) + ': ' + number(d.value) + ' (' + pct + '%)</span>' +
            '</div>';
          }).join('');
        }

        // Age pie chart
        var ageData = ${JSON.stringify(ageBands.map(function(b) {
          return { label: b.label, value: ageCounts[b.key] || 0 };
        }).filter(function(d) { return d.value > 0; }))};
        var ageColors = ${JSON.stringify(ageBands.map(function(b) { return b.color; }))};
        drawPieChart('agePieChart', 'agePieLegend', ageData, ageColors);

        // Education pie chart
        var eduData = ${JSON.stringify(educationLevels.map(function(e) {
          return { label: e.label, value: eduTotals[e.key] || 0 };
        }).filter(function(d) { return d.value > 0; }))};
        var eduColors = ${JSON.stringify(educationLevels.map(function(e) { return e.color; }))};
        drawPieChart('educationPieChart', 'educationPieLegend', eduData, eduColors);

        // Employment pie chart
        var empData = ${JSON.stringify(jobCategories.map(function(c) {
          return { label: c.label, value: c.count };
        }).filter(function(d) { return d.value > 0; }))};
        var empColors = ${JSON.stringify(jobCategories.map(function(c) { return c.color; }))};
        drawPieChart('employmentPieChart', 'employmentPieLegend', empData, empColors);

        // Jobs pie chart (top 12)
        var jobsData = ${JSON.stringify(jobEntries.slice(0, 12).map(function(j) {
          return { label: j.title, value: j.count };
        }))};
        var jobsColors = ${JSON.stringify(jobEntries.slice(0, 12).map(function(j) { return j.color; }))};
        drawPieChart('jobsPieChart', 'jobsPieLegend', jobsData, jobsColors);

        // Tab switching
        var tabs = document.querySelectorAll('#people-tabs .people-tab');
        var panels = document.querySelectorAll('#people-tabs ~ .people-tab-panels .people-tab-panel');
        tabs.forEach(function(tab) {
          tab.addEventListener('click', function() {
            var target = tab.dataset.tab;
            tabs.forEach(function(t) { t.classList.remove('active'); });
            panels.forEach(function(p) { p.classList.remove('active'); });
            tab.classList.add('active');
            document.querySelector('[data-panel="' + target + '"]').classList.add('active');
          });
        });
      })();
    </script>
  `;
}

function renderNationTab(state) {
var n = state.nation,
    catalog = state.catalog || window.catalog || catalog,
    faction = catalog?.colors?.[n.factionKey];
var nationStats = n.nationStats || {};
var improvementEffects = n.improvementEffects || {};
var projectEffects = n.projectEffects || {};
var wonderEffects = n.wonderEffects || {};
var edictEffects = n.edictEffects || {};
var diplomaticRelations = n.diplomaticRelations || {};
var relationships = n.relationships || {};
var happiness = nationStats.happiness || 50;
var crime = nationStats.crime || 0;
var diseaseRate = nationStats.disease || 0;
var pollution = nationStats.pollution || 0;
var environment = nationStats.environment || 50;
var literacy = nationStats.literacy || 0;

  // Food / Water coverage
var foodCoverage = improvementEffects.foodCoverage || 0;
var foodStackBonus = improvementEffects.foodStackBonus || 0;
var foodTotal = foodCoverage + foodStackBonus;
var foodPct = n.population > 0 ? Math.min(100, Math.round((foodTotal / n.population) * 100)) : 0;
var waterCoverage = improvementEffects.waterCoverage || 0;
var waterStackBonus = improvementEffects.waterStackBonus || 0;
var waterTotal = waterCoverage + waterStackBonus;
var waterPct = n.population > 0 ? Math.min(100, Math.round((waterTotal / n.population) * 100)) : 0;

  // Government / Religion
function _defLookup(map, key) {
  if (!map || !key) return null;
  if (map[key]) return map[key];
  var lk = String(key).toLowerCase();
  for (var k in map) { if (String(k).toLowerCase() === lk) return map[k]; }
  return null;
}
var govDef = _defLookup(catalog?.governments, n.government) || { id: n.government, name: n.government, description: 'Unknown government' };
var relDef = _defLookup(catalog?.religions, n.religion) || { id: n.religion, name: n.religion, description: 'Unknown religion' };

  // Ensure hints array exists
  if (!govDef.hints || !Array.isArray(govDef.hints)) govDef.hints = ['No hint available'];
  if (!relDef.hints || !Array.isArray(relDef.hints)) relDef.hints = ['No hint available'];

  // Ensure bonuses/penalties objects exist
  if (!govDef.bonuses) govDef.bonuses = {};
  if (!govDef.penalties) govDef.penalties = {};
  if (!relDef.bonuses) relDef.bonuses = {};
  if (!relDef.penalties) relDef.penalties = {};

var govLocked = !!n.projects?.governmentStatue && !n.wonders?.governmentMonument;
var relLocked = !!n.projects?.religiousStatue && !n.wonders?.religiousMonument;
// True cooldown: server enforces 14 turns between gov/religion changes
// (7 with the matching Monument wonder). Computed from the changed-day stamps.
var govCdDays = n.wonders?.governmentMonument ? 7 : 14;
var relCdDays = n.wonders?.religiousMonument ? 7 : 14;
var dayNow = state.day || 0;
var govCooldown = 0;
if (n.governmentChangedDay !== undefined && n.governmentChangedDay !== null) {
  govCooldown = Math.max(0, govCdDays - (dayNow - n.governmentChangedDay));
}
govCooldown = Math.max(govCooldown, n.wonderEffects?.governmentCooldown || 0);
var relCooldown = 0;
if (n.religionChangedDay !== undefined && n.religionChangedDay !== null) {
  relCooldown = Math.max(0, relCdDays - (dayNow - n.religionChangedDay));
}
relCooldown = Math.max(relCooldown, n.wonderEffects?.religionCooldown || 0);
var govChangeable = (!govLocked || n.wonders?.governmentMonument) && govCooldown <= 0;
var relChangeable = (!relLocked || n.wonders?.religiousMonument) && relCooldown <= 0;

  // Demand state (public wants a change)
var govDemanding = n.demandTimer?.isDemandingGovernment || false;
var relDemanding = n.demandTimer?.isDemandingReligion || false;
var govDaysRemaining = n.demandTimer?.governmentResponseDaysRemaining || n.demandTimer?.governmentDaysRemaining || 0;
var relDaysRemaining = n.demandTimer?.religionResponseDaysRemaining || n.demandTimer?.religionDaysRemaining || 0;
var govHint = n.demandTimer?.currentGovernmentHint || null;
var relHint = n.demandTimer?.currentReligionHint || null;

  // Military units
var militaryUnits = n.militaryUnits || {};
var unitTypes = ["soldiers", "tanks", "aircraft", "ships", "spies", "missiles", "nukes"];
var unitLabels = { soldiers: "Soldiers", tanks: "Tanks", aircraft: "Aircraft", ships: "Ships", spies: "Spies", missiles: "Missiles", nukes: "Nukes" };

  // Relations
var friends = Object.entries(relationships).filter(([, v]) => v === "friend").map(([id]) => id);
var foes = Object.entries(relationships).filter(([, v]) => v === "foe").map(([id]) => id);
var bestFriend = Object.entries(relationships).find(([, v]) => v === "bestFriend")?.[0] || null;
var nemesis = Object.entries(relationships).find(([, v]) => v === "nemesis")?.[0] || null;
var maxFriends = diplomaticRelations.maxFriends || 0;
var maxFoes = diplomaticRelations.maxFoes || 0;
var canBestFriend = diplomaticRelations.canSelectBestFriend || false;
var canNemesis = diplomaticRelations.canSelectNemesis || false;

  // Build count summary
var improvementsCount = Object.values(n.improvements || {}).reduce((a, b) => a + b, 0);
var projectsCount = Object.values(n.projects || {}).reduce((a, b) => a + b, 0);
var wondersCount = Object.values(n.wonders || {}).reduce((a, b) => a + b, 0);

  // Treaty counts (treaties this nation is part of)
var treaties = state.treaties || [];
var treatyCounts = {};
  for (const t of treaties) treatyCounts[t.type] = (treatyCounts[t.type] || 0) + 1;
var treatyTypes = catalog?.treatyTypes || {};

  // Edicts
var edicts = n.edicts || {};
var edictUnlocked = n.edictUnlocked || {};
var unlockedCount = Object.entries(edictUnlocked).filter(([k, v]) => v !== false).length;
var edictLocked = unlockedCount === 0 || n.edicts === null;
var hasOffice = !!n.improvementEffects?.canSetPolicies;

  // Population
var totalPop = n.population || 0;
var workforce = Math.floor(totalPop * 0.6);
var dependents = totalPop - workforce;

  return `
    <nav class="sub-nav" aria-label="Nation sections">
      <button class="sub-nav-btn active" data-action="scrollToSection" data-payload='{"section":"overview"}'>Overview</button>
      <button class="sub-nav-btn" data-action="scrollToSection" data-payload='{"section":"military"}'>Military</button>
      <button class="sub-nav-btn" data-action="scrollToSection" data-payload='{"section":"economy"}'>Economy</button>
      <button class="sub-nav-btn" data-action="scrollToSection" data-payload='{"section":"people"}'>People</button>
      <button class="sub-nav-btn" data-action="scrollToSection" data-payload='{"section":"statistics"}'>Statistics</button>
    </nav>
    <div id="overview" style="scroll-margin-top:52px"></div>
    <section class="nation-section" id="nation-header-section">
      <div class="nation-header-v2">
        <div class="nation-left-col">
          <div class="nation-flag-display" data-action="openFlagDesigner" style="cursor:pointer;width:120px;height:80px;" title="Design your flag">
            ${n.flag && n.flag.type === "designed"
              ? designedFlagPreview(n.flag)
              : `<img src="${esc(flagImageSrc(n, faction))}" class="nation-flag-img" alt="Flag" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><div class="nation-flag-fallback" style="background:${esc(faction && faction.hex || '#94a3b8')}">${esc(flagFallback(n, faction))}</div>`}
          </div>
          <div class="award-grid" style="display:flex;gap:5px;flex-wrap:wrap;">
            ${renderNationAwards(n, catalog)}
          </div>
        </div>
        <div class="nation-right-col">
          <div class="nation-name-row">
            <h1 class="nation-name-display" id="nation-name-display">${esc(n.name)}</h1>
          </div>
          <div class="nation-ruler-row">
            <span class="nation-ruler-label">Ruler:</span>
            <span class="nation-ruler-value" id="nation-ruler-display">${esc(n.leader)}</span>
          </div>
          <p class="locked-notice">?? Nation and ruler names are locked. Use a Token from the Market tab to change them.</p>
          <div class="nation-pet-score-row">
            <span class="nation-pet-display">
               <span class="nation-pet-icon">${n.nationalPet && n.nationalPet !== 'none' && n.nationalPet !== 'None' ? `<img src="assets/images/Pets/${esc(n.nationalPet.charAt(0).toUpperCase() + n.nationalPet.slice(1))}.png" alt="${esc(n.nationalPet)}" style="width:24px;height:24px;object-fit:contain;">` : '🐾'}</span>
              <span class="nation-pet-label">${esc(n.nationalPet && n.nationalPet !== 'None' && n.nationalPet !== 'none' ? n.nationalPet.charAt(0).toUpperCase() + n.nationalPet.slice(1) : 'No Pet')}</span>
            </span>
            <button class="icon-btn" data-action="openPetModal" title="Change pet">&#9998;</button>
            <span class="nation-score-badge">&#9733; ${number(nationStats.strength || 0)} Score</span>
          </div>
          <div class="activity-feed">
            ${renderActivityFeed(n)}
          </div>
        </div>
      </div>
    </section>

    <section class="nation-section" id="nation-gov-rel-section">
      <div class="section-title">
        <h2>Government &amp; Religion</h2>
      </div>
      <div class="govrel-dual-grid">
        <!-- Government Card -->
        <div class="govrel-big-card ${govLocked ? 'locked' : ''} ${!govChangeable ? 'cooldown' : ''} ${govDemanding ? 'demanding' : ''}">
          <div class="govrel-big-header">
            <div class="govrel-big-icon">${icon("Government", n.government) || esc(govDef?.icon || '???')}</div>
            <div class="govrel-big-label">Government</div>
          </div>
          <div class="govrel-big-name">${esc(govDef?.name || n.government)}</div>
          ${govDef?.fullName && govDef.fullName !== govDef.name ? '<div class="govrel-big-fullname">' + esc(govDef.fullName) + '</div>' : ''}
          <div class="govrel-big-desc">${esc(govDef?.description || '')}</div>
          ${govDemanding ? `
            <div class="govrel-demand">
              <span class="govrel-badge demand-badge">&#9888; Public Demand</span>
              <div class="govrel-demand-hint">${esc(govHint || '')}</div>
              <div class="govrel-demand-days">&#8987; ${Math.ceil(govDaysRemaining)} days to respond</div>
            </div>
          ` : govDef?.hints?.[0] ? `<div class="govrel-big-hint">${esc(govDef.hints[0])}</div>` : ''}
          <div class="govrel-big-effects">
            ${Object.keys(govDef?.bonuses || {}).length > 0 ? '<div class="govrel-bonuses">' + Object.entries(govDef.bonuses).map(([k, v]) => formatGovBonus(k, v)).join(' &bull; ') + '</div>' : ''}
            ${Object.keys(govDef?.penalties || {}).length > 0 ? '<div class="govrel-penalties">' + Object.entries(govDef.penalties).map(([k, v]) => formatGovPenalty(k, v)).join(' &bull; ') + '</div>' : ''}
          </div>
          <div class="govrel-big-actions">
            ${govLocked && !n.wonders?.governmentMonument
              ? '<span class="govrel-badge locked-badge">Locked by Government Statue</span>'
              : govCooldown > 0
                ? '<span class="govrel-badge cooldown-badge">Cooldown: ' + govCooldown + 'd</span>'
                : button("Change Government", "openGovModal", {}, govChangeable)}
          </div>
        </div>

        <!-- Religion Card -->
        <div class="govrel-big-card ${relLocked ? 'locked' : ''} ${!relChangeable ? 'cooldown' : ''} ${relDemanding ? 'demanding' : ''}">
          <div class="govrel-big-header">
            <div class="govrel-big-icon">${icon("Religion", n.religion) || esc(relDef?.icon || '??')}</div>
            <div class="govrel-big-label">Religion</div>
          </div>
          <div class="govrel-big-name">${esc(relDef?.name || n.religion)}</div>
          ${relDef?.fullName && relDef.fullName !== relDef.name ? '<div class="govrel-big-fullname">' + esc(relDef.fullName) + '</div>' : ''}
          <div class="govrel-big-desc">${esc(relDef?.description || '')}</div>
          ${relDemanding ? `
            <div class="govrel-demand">
              <span class="govrel-badge demand-badge">&#9888; Public Demand</span>
              <div class="govrel-demand-hint">${esc(relHint || '')}</div>
              <div class="govrel-demand-days">&#8987; ${Math.ceil(relDaysRemaining)} days to respond</div>
            </div>
          ` : relDef?.hints?.[0] ? `<div class="govrel-big-hint">${esc(relDef.hints[0])}</div>` : ''}
          <div class="govrel-big-effects">
            ${Object.keys(relDef?.bonuses || {}).length > 0 ? '<div class="govrel-bonuses">' + Object.entries(relDef.bonuses).map(([k, v]) => formatGovBonus(k, v)).join(' &bull; ') + '</div>' : ''}
            ${Object.keys(relDef?.penalties || {}).length > 0 ? '<div class="govrel-penalties">' + Object.entries(relDef.penalties).map(([k, v]) => formatGovPenalty(k, v)).join(' &bull; ') + '</div>' : ''}
          </div>
          <div class="govrel-big-actions">
            ${relLocked && !n.wonders?.religiousMonument
              ? '<span class="govrel-badge locked-badge">Locked by Religious Statue</span>'
              : relCooldown > 0
                ? '<span class="govrel-badge cooldown-badge">Cooldown: ' + relCooldown + 'd</span>'
                : button("Change Religion", "openRelModal", {}, relChangeable)}
          </div>
        </div>
      </div>
    </section>

    <div id="economy" style="scroll-margin-top:52px"></div>
    ${renderDevSection(state)}
    ${renderTaxBillSection(state)}

    <section class="nation-section" id="nation-build-section">
      <div class="section-title toggle-section">
        <h2>Buildings</h2>
        <div class="build-summary-chips">
          <span class="build-chip">Impr: ${improvementsCount}</span>
          <span class="build-chip">Proj: ${projectsCount}</span>
          <span class="build-chip">Wonders: ${wondersCount}</span>
        </div>
        <button class="section-toggle" data-toggle="buildings" title="Toggle buildings view">&#8964;</button>
      </div>
      <div class="section-content toggleable" id="toggle-buildings">
        <div class="build-effects">
          ${renderCombinedEffects(n)}
        </div>
        <div class="built-list-container">
          ${renderBuiltList(n, catalog)}
        </div>
        <div class="section-actions">
          <button class="section" data-action="switchTab" data-payload='{"tab":"buildings"}'>&#8594; Manage in Buildings Tab</button>
        </div>
      </div>
    </section>

    <section class="nation-section" id="nation-stats-section">
      <div class="section-title">
        <h2>Nation Stats</h2>
        ${button("Detailed Breakdown", "openStatsModal", {})}
      </div>
      <div class="stats-grid">
        <div class="stat-card happiness">
          <div class="stat-icon">${happinessEmoji(happiness)}</div>
          <div class="stat-info">
            <div class="stat-name">Happiness</div>
            <div class="stat-value">${Math.round(happiness)}</div>
            <div class="stat-bar"><div class="stat-bar-fill happiness-fill" style="width:${happiness}%"></div></div>
          </div>
        </div>
        <div class="stat-card crime">
          <div class="stat-icon">🚔</div>
          <div class="stat-info">
            <div class="stat-name">Crime</div>
            <div class="stat-value">${Math.round(crime)}%</div>
            <div class="stat-bar"><div class="stat-bar-fill crime-fill" style="width:${Math.min(100, crime)}%"></div></div>
          </div>
        </div>
        <div class="stat-card disease">
          <div class="stat-icon">🦠</div>
          <div class="stat-info">
            <div class="stat-name">Disease</div>
            <div class="stat-value">${Math.round(diseaseRate)}%</div>
            <div class="stat-bar"><div class="stat-bar-fill disease-fill" style="width:${Math.min(100, diseaseRate)}%"></div></div>
          </div>
        </div>
        <div class="stat-card pollution">
          <div class="stat-icon">🏭</div>
          <div class="stat-info">
            <div class="stat-name">Pollution</div>
            <div class="stat-value">${Math.round(pollution)}</div>
            <div class="stat-bar"><div class="stat-bar-fill pollution-fill" style="width:${Math.min(100, pollution)}%"></div></div>
          </div>
        </div>
        <div class="stat-card environment">
          <div class="stat-icon">🌳</div>
          <div class="stat-info">
            <div class="stat-name">Environment</div>
            <div class="stat-value">${Math.round(environment)}</div>
            <div class="stat-bar"><div class="stat-bar-fill environment-fill" style="width:${environment}%"></div></div>
          </div>
        </div>
        <div class="stat-card literacy">
          <div class="stat-icon">📚</div>
          <div class="stat-info">
            <div class="stat-name">Literacy</div>
            <div class="stat-value">${Math.round(literacy)}%</div>
            <div class="stat-bar"><div class="stat-bar-fill literacy-fill" style="width:${Math.min(100, literacy)}%"></div></div>
          </div>
        </div>
      </div>

      <div class="coverage-section">
        <div class="coverage-card">
          <div class="coverage-header">
            <span class="coverage-icon">${icon("Food", n.nationalFood) || '🍽️'}</span>
            <span class="coverage-name">Food Coverage</span>
            <span class="coverage-type-label">${esc(human(n.nationalFood || 'None'))}</span>
          </div>
          <div class="coverage-value">${foodPct}%</div>
          <div class="coverage-bar"><div class="coverage-bar-fill ${foodPct >= 100 ? 'full' : ''}" style="width:${foodPct}%"></div></div>
          <div class="coverage-detail">${number(foodTotal)} / ${number(n.population)} population covered</div>
          <div class="coverage-actions"><button class="section coverage-change-btn" data-action="openFoodTypeModal">Change Type</button></div>
</div>
        <div class="coverage-card">
          <div class="coverage-header">
            <span class="coverage-icon">${icon("Water", n.nationalWater) || '💧'}</span>
            <span class="coverage-name">Water Coverage</span>
            <span class="coverage-type-label">${esc(human(n.nationalWater || 'None'))}</span>
          </div>
          <div class="coverage-value">${waterPct}%</div>
          <div class="coverage-bar"><div class="coverage-bar-fill ${waterPct >= 100 ? 'full' : ''}" style="width:${waterPct}%"></div></div>
          <div class="coverage-detail">${number(waterTotal)} / ${number(n.population)} population covered</div>
          <div class="coverage-actions"><button class="section coverage-change-btn" data-action="openWaterTypeModal">Change Type</button></div>
</div>
      </div>
    </section>

    <section class="nation-section" id="nation-disease-section">
      <div class="section-title">
        <h2>National Disease</h2>
        ${button("Manage", "openDiseaseModal", {})}
      </div>
      <div class="disease-summary">
        <span class="disease-rate">${Math.round(diseaseRate)}%</span>
        <span class="disease-label">current disease rate</span>
        <span class="disease-spawn">Spawn chance: ${Math.min(50, Math.max(0, diseaseRate * 0.5 + (pollution * 0.3))).toFixed(1)}%</span>
        ${diseaseRate > 0
          ? `<button class="section danger" data-action="openDiseaseModal">Treat Disease</button>`
          : `<span class="disease-none">No active disease</span>`}
      </div>
    </section>

        <div id="military" style="scroll-margin-top:52px"></div>
    <section class="nation-section" id="nation-units-section">
      <div class="section-title">
        <h2>Military Units</h2>
        <button class="section" data-action="switchTab" data-payload='{"tab":"units"}'>&#9876; Manage in Units Tab &#8594;</button>
      </div>
      <div class="units-roster">
        ${unitTypes.map(type => {
var count = militaryUnits[type] || 0;
var effVal = (n.nationStats && n.nationStats.militaryEfficiency && n.nationStats.militaryEfficiency[type]) || 0;
var ePct = Math.round(effVal * 100);
          return `<div class="unit-roster-row">
            ${icon("Military", type)}
            <span class="unit-roster-name">${esc(unitLabels[type])}</span>
            <span class="unit-roster-count">${number(count)}</span>
            <span class="unit-roster-eff">${ePct}% eff</span>
          </div>`;
        }).join('')}
      </div>
    </section>

    <section class="nation-section" id="nation-diplomacy-section">
      <div class="section-title">
        <h2>Diplomatic Relations</h2>
        ${button("Manage", "openDiplomacyModal", {})}
      </div>
      <div class="diplomacy-summary">
        <div class="diplo-chip friends"><span class="diplo-icon">🤝</span><span>${friends.length} / ${maxFriends} Friends</span></div>
        <div class="diplo-chip foes"><span class="diplo-icon">👊</span><span>${foes.length} / ${maxFoes} Foes</span></div>
        <div class="diplo-chip bestfriend"><span class="diplo-icon">❤️</span><span>Best Friend: ${bestFriend ? (state.nations?.find(x => x.id === bestFriend)?.name || 'Unknown') : 'None'}</span></div>
        <div class="diplo-chip nemesis"><span class="diplo-icon">💀</span><span>Nemesis: ${nemesis ? (state.nations?.find(x => x.id === nemesis)?.name || 'Unknown') : 'None'}</span></div>
      </div>
      <div class="treaty-section">
        <h3>Treaties</h3>
        <div class="treaty-grid">
          ${Object.entries(treatyTypes).map(([key, def]) => {
var count = treatyCounts[key] || 0;
            return `<div class="treaty-chip"><span class="treaty-name">${esc(def?.name || human(key))}</span><span class="treaty-count">${count}</span></div>`;
          }).join('') || '<span class="treaty-none">No treaty types available</span>'}
        </div>
      </div>
    </section>

    <div id="people" style="scroll-margin-top:52px"></div>
    <section class="nation-section" id="nation-people-section">
      <div class="section-title">
        <h2>People</h2>
      </div>
      <div class="section-content">
        ${n.population === 0 ? `
          <div class="people-empty">
            <p class="muted">No population yet — build land and infrastructure to attract settlers.</p>
          </div>
        ` : renderPeopleSection(n, state, catalog)}
      </div>
    </section>

    <section class="nation-section" id="nation-resources-section">
      <div class="section-title toggle-section">
        <h2>Resources &amp; Manufacturing</h2>
        ${button("Manage Resources", "openResourcesModal", {})}
        <button class="section-toggle" data-toggle="resources" title="Toggle resources view">⌄</button>
      </div>
      <div class="section-content toggleable" id="toggle-resources">
        <div class="resources-grid">
          <div class="resource-card">
            <div class="resource-icon">${icon("Resources", n.primaryResource + "-1") || '📦'}</div>
            <div class="resource-info">
              <div class="resource-name">Primary Resource</div>
              <div class="resource-value">${esc(human(n.primaryResource || 'None'))}</div>
              <div class="resource-amount">${number(n.resources?.[n.primaryResource] || 0)}</div>
            </div>
          </div>
          ${Object.entries(n.resources || {}).filter(([key]) => key !== n.primaryResource).map(([key, amount]) => `
            <div class="resource-card">
              <div class="resource-icon">${icon("Resources", key + "-1") || '📦'}</div>
              <div class="resource-info">
                <div class="resource-name">${esc(human(key))}</div>
                <div class="resource-amount">${number(amount)}</div>
              </div>
            </div>
          `).join('')}
        </div>
        ${n.manufacturing && Object.keys(n.manufacturing).length > 0 ? `
          <div class="manufacturing-section">
            <h3>Manufacturing</h3>
            <div class="manufacturing-grid">
              ${Object.entries(n.manufacturing).map(([key, data]) => `
                <div class="manufacturing-card">
                  <div class="manufacturing-name">${esc(human(key))}</div>
                  <div class="manufacturing-rate">${number(data.rate || 0)}/day</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </section>

    <div id="statistics" style="scroll-margin-top:52px"></div>
    <section class="nation-section" id="nation-statistics-section">
      <div class="section-title">
        <h2>Nation Statistics</h2>
      </div>
      <div class="statistics-accordion">
        ${renderStatisticsAccordion(n, state)}
      </div>
    </section>
    `;
}

window.renderNationTab = renderNationTab;
