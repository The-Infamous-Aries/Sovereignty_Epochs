"use strict";
/**
 * Market Tab - Subscriptions, Tokens, Spend, Cosmetics
 * Sovereignty Epochs
 *
 * Exports: window.MarketTab.render(state, catalog, activeSubTab) -> HTML string
 * Also exports: window.MarketUI.renderEliteName(name, cosmetics) -> HTML string
 *
 * Sub-tabs: overview | subscriptions | tokens | spend | cosmetics
 */

(function () {

/* ─── Local helpers ───────────────────────────────────────────────────────── */

var esc = function(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
};

var button = function(label, action, data, enabled, style) {
  if (enabled === undefined) enabled = true;
  if (!style) style = "primary";
  return '<button class="' + style + '" data-action="' + esc(action) + '" data-payload="' + esc(JSON.stringify(data || {})) + '"' + (!enabled ? " disabled" : "") + ">" + esc(label) + "</button>";
};

/* ─── Token bundle data (matches server TOKEN_BUNDLES) ───────────────────── */

var TOKEN_BUNDLES = [
  { id: "tok1",  qty: 1,  price: 5,   free: 0,  total: 1  },
  { id: "tok2",  qty: 2,  price: 10,  free: 0,  total: 2  },
  { id: "tok3",  qty: 3,  price: 15,  free: 0,  total: 3  },
  { id: "tok4",  qty: 4,  price: 20,  free: 1,  total: 5  },
  { id: "tok8",  qty: 8,  price: 40,  free: 3,  total: 11 },
  { id: "tok12", qty: 12, price: 60,  free: 5,  total: 17 },
  { id: "tok16", qty: 16, price: 80,  free: 7,  total: 23 },
  { id: "tok20", qty: 20, price: 100, free: 10, total: 30 },
];

/* ─── 22 Spend actions catalog ───────────────────────────────────────────── */

var SPEND_ACTIONS = [
  { id: "resetGovReligionCooldown", label: "Remove Gov/Religion Cooldown", desc: "Instantly allows government and religion changes", choice: null },
  { id: "resetWonderCooldown",      label: "Remove Wonder Cooldown",        desc: "Instantly allows a new wonder",                        choice: null },
  { id: "money50000000",            label: "Receive $50,000,000",           desc: "Add $50M to your treasury",                            choice: null },
  { id: "land100",                  label: "Receive 100 Land",              desc: "Add 100 miles of land",                                choice: null },
  { id: "infra250",                 label: "Receive 250 Infrastructure",    desc: "Add 250 infra to your nation",                         choice: null },
  { id: "tech100",                  label: "Receive 100 Technology",        desc: "Add 100 tech levels",                                  choice: null },
  { id: "manufactured250",          label: "Receive 250 Manufactured Resource", desc: "Add 250 units of a manufactured resource",        choice: "manufactured" },
  { id: "raw4000",                  label: "Receive 4,000 Raw Resource",    desc: "Add 4,000 units of a raw resource",                    choice: "raw" },
  { id: "soldiers50000",            label: "50,000 Soldiers",               desc: "Add 50,000 soldiers to your military",                 choice: null },
  { id: "tanks10000",               label: "10,000 Tanks",                  desc: "Add 10,000 tanks to your military",                    choice: null },
  { id: "aircraft2500",             label: "2,500 Aircraft",                desc: "Add 2,500 aircraft to your military",                  choice: null },
  { id: "ships500",                 label: "500 Ships",                     desc: "Add 500 ships to your military",                       choice: null },
  { id: "key1x10",                  label: "10 Frontier Keys",              desc: "Add 10 Frontier Keys to your equipment",               choice: null },
  { id: "key2x7",                   label: "7 Kingdom Keys",                desc: "Add 7 Kingdom Keys to your equipment",                 choice: null },
  { id: "key3x5",                   label: "5 Empire Keys",                 desc: "Add 5 Empire Keys to your equipment",                  choice: null },
  { id: "key4x2",                   label: "2 Sovereign Keys",              desc: "Add 2 Sovereign Keys to your equipment",               choice: null },
  { id: "chest1x10",                label: "10 Frontier Caches",            desc: "Add 10 Frontier Caches to your equipment",             choice: null },
  { id: "chest2x7",                 label: "7 Kingdom Vaults",              desc: "Add 7 Kingdom Vaults to your equipment",               choice: null },
  { id: "chest3x5",                 label: "5 Empire Chests",               desc: "Add 5 Empire Chests to your equipment",                choice: null },
  { id: "chest4x2",                 label: "2 Sovereign Treasuries",        desc: "Add 2 Sovereign Treasuries to your equipment",         choice: null },
  { id: "changeName",               label: "Change Nation & Ruler Name",    desc: "Change both your nation name and ruler name",          choice: "names" },
  { id: "eliteDays30",              label: "30 Days Elite Status",          desc: "Stack 30 more days of Elite status",                   choice: null },
];

var RESOURCE_TYPES = ["steel", "bronze", "lead", "aluminum", "copper", "uranium", "gasoline"];

var NAME_FONTS = [
  { key: "system",    label: "System Default" },
  { key: "serif",     label: "Serif" },
  { key: "monospace", label: "Monospace" },
  { key: "cursive",   label: "Cursive" },
  { key: "fantasy",   label: "Fantasy" },
];

/* Elite themes come from the shared registry (core/theme-registry.js):
   the same 10 Elite themes as the Settings gallery. */
var ELITE_THEMES = window.ThemeRegistry ? window.ThemeRegistry.listThemes("elite") : [];

function themeCardHtml(t, opts) {
  var sw = t.swatches || { bg: "#111111", surface: "#222222", accent: "#888888" };
  var cls = "theme-option" + (opts.selected ? " selected" : "") + (opts.locked ? " locked" : "");
  var attrs = ' class="' + cls + '" type="button" title="' + esc(t.desc || "") + '"';
  if (opts.pick) attrs += ' data-theme-pick="' + esc(t.key) + '"';
  if (opts.upsell) attrs += ' data-view="market" data-value="subscriptions"';
  if (opts.disabled) attrs += " disabled";
  attrs += ' style="background:none;border:none;padding:0;cursor:pointer;"';
  return "<button" + attrs + ">" +
    '<div class="theme-preview"><div class="theme-sample-bg">' +
      '<div class="theme-sample-primary" style="background:' + esc(sw.bg) + ';"></div>' +
      '<div class="theme-sample-secondary" style="background:' + esc(sw.surface) + ';"></div>' +
      '<div class="theme-sample-accent" style="background:' + esc(sw.accent) + ';"></div>' +
    "</div>" + (opts.locked ? '<span class="theme-lock-badge">🔒 ELITE</span>' : "") + "</div>" +
    '<div class="theme-name">' + esc(t.label) + "</div></button>";
}

var MILITARY_ICONS = [
  { key: "soldier",  label: "Soldiers"  },
  { key: "tank",     label: "Tanks"     },
  { key: "aircraft", label: "Aircraft"  },
  { key: "ships",    label: "Ships"     },
  { key: "spies",    label: "Spies"     },
  { key: "missiles", label: "Missiles"  },
  { key: "nukes",    label: "Nukes"     },
];

/* ─── Sub-nav ─────────────────────────────────────────────────────────────── */

function renderSubNav(active) {
  var tabs = [
    ["overview",      "Overview"],
    ["subscriptions", "Subscriptions"],
    ["tokens",        "Tokens"],
    ["spend",         "Spend"],
    ["cosmetics",     "Cosmetics"],
  ];
  return (
    '<nav class="market-subnav" role="tablist">' +
    tabs.map(function(t) {
      return (
        '<button data-view="market" data-value="' + esc(t[0]) + '" class="' +
        (t[0] === active ? "active" : "") + '" role="tab" aria-selected="' +
        (t[0] === active ? "true" : "false") + '">' + esc(t[1]) + "</button>"
      );
    }).join("") +
    "</nav>"
  );
}

/* ─── Overview ─────────────────────────────────────────────────────────────── */

function renderOverview(market) {
  var elite = (market && market.elite) || {};
  var tier = elite.tier || null;
  var daysRemaining = typeof elite.daysRemaining === "number" ? elite.daysRemaining : 0;
  var tenureLabel = elite.tenureLabel || "No tenure";
  var lifetimeSpend = typeof market.lifetimeSpendUsd === "number" ? market.lifetimeSpendUsd : 0;
  var tokens = typeof market.tokens === "number" ? market.tokens : 0;
  var nextFree = (market && market.nextFree) || {};
  var remaining = typeof nextFree.remaining === "number" ? nextFree.remaining : (4 - ((market.purchasedCounter || 0) % 4 || 4));
  if (remaining === 0) remaining = 4;

  var tierClass = "market-tier-none";
  var tierLabel = "No Elite Status";
  if (tier === "admin") { tierClass = "market-tier-admin"; tierLabel = "🛡️ Admin Elite"; }
  else if (tier === "gold")   { tierClass = "market-tier-gold";   tierLabel = "🥇 Gold Elite";   }
  else if (tier === "silver") { tierClass = "market-tier-silver"; tierLabel = "🥈 Silver Elite"; }
  else if (tier === "bronze") { tierClass = "market-tier-bronze"; tierLabel = "🥉 Bronze Elite"; }

  var quickLink = (elite.active || elite.grace)
    ? '<div style="margin-top:0.75rem">' +
      '<button data-view="market" data-value="cosmetics" class="primary">Open Cosmetics ✨</button>' +
      '</div>'
    : "";

  return (
    '<div class="market-status-panel">' +
      '<div class="stat-block">' +
        '<div class="market-tier-badge ' + tierClass + '">' + esc(tierLabel) + '</div>' +
        '<div>Days remaining: <strong>' + esc(String(daysRemaining)) + '</strong></div>' +
        '<div>Tenure: <strong>' + esc(tenureLabel) + '</strong></div>' +
        '<div>Lifetime support: <strong>$' + esc(lifetimeSpend.toFixed(2)) + '</strong></div>' +
      '</div>' +
      '<div class="stat-block">' +
        '<div>Token balance: <strong>' + esc(String(tokens)) + ' token' + (tokens !== 1 ? 's' : '') + '</strong></div>' +
        '<div style="font-size:0.85rem;color:var(--text-secondary)">' +
          esc(String(remaining)) + ' more purchase' + (remaining !== 1 ? 's' : '') + ' until next free token' +
        '</div>' +
        quickLink +
      '</div>' +
    '</div>'
  );
}

/* ─── Subscriptions ───────────────────────────────────────────────────────── */

function renderSubscriptions(market) {
  var sub = (market && market.subscription) || {};
  var activeTier = sub.tier || null;

  var tiers = [
    {
      key: "bronze",
      name: "🥉 Bronze",
      price: "$5/month",
      perks: ["Elite Status for 30 days"],
    },
    {
      key: "silver",
      name: "🥈 Silver",
      price: "$10/month",
      perks: ["Elite Status for 30 days", "2 Tokens / month"],
    },
    {
      key: "gold",
      name: "🥇 Gold",
      price: "$20/month",
      perks: [
        "Elite Status for 30 days",
        "6 Tokens / month",
        "Keys & Chests (scales with streak)",
      ],
    },
  ];

  return (
    '<div class="market-sub-grid">' +
    tiers.map(function(t) {
      var isActive = activeTier === t.key;
      return (
        '<div class="market-sub-card' + (isActive ? " active-tier" : "") + '">' +
          '<h3>' + esc(t.name) + (isActive ? ' <span class="badge">Active</span>' : '') + '</h3>' +
          '<div class="price">' + esc(t.price) + '</div>' +
          '<ul>' + t.perks.map(function(p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
          (isActive
            ? button("Cancel Subscription", "marketCancelSub", { tier: t.key }, true, "danger")
            : button("Subscribe", "marketCheckout", { kind: "sub", tier: t.key }, true, "primary")
          ) +
        '</div>'
      );
    }).join('') +
    '</div>'
  );
}

/* ─── Tokens ──────────────────────────────────────────────────────────────── */

function renderTokens(market) {
  var purchasedCounter = (market && market.purchasedCounter) || 0;
  var progressInCycle = purchasedCounter % 4;
  var pct = Math.round((progressInCycle / 4) * 100);
  var toNext = progressInCycle === 0 ? 4 : (4 - progressInCycle);

  var cards = TOKEN_BUNDLES.map(function(b) {
    return (
      '<div class="market-bundle-card">' +
        '<strong>' + esc(String(b.qty)) + ' Token' + (b.qty !== 1 ? 's' : '') + '</strong>' +
        '<div class="price">$' + esc(String(b.price)) + '</div>' +
        (b.free > 0
          ? '<span class="market-bundle-free">+' + esc(String(b.free)) + ' Free!</span>'
          : ''
        ) +
        '<div class="market-bundle-total">Total received: ' + esc(String(b.total)) + '</div>' +
        button('Buy', 'marketCheckout', { kind: 'bundle', bundleId: b.id }, true, 'primary') +
      '</div>'
    );
  }).join('');

  return (
    '<div class="market-bundles-grid">' + cards + '</div>' +
    '<div class="market-progress-wrap">' +
      '<div class="market-progress-label">' +
        esc(String(progressInCycle)) + '/4 purchases toward next free token' +
        ' — ' + esc(String(toNext)) + ' remaining' +
      '</div>' +
      '<div class="market-progress-bar"><div class="market-progress-fill" style="width:' + esc(String(pct)) + '%"></div></div>' +
    '</div>'
  );
}

/* ─── Spend ───────────────────────────────────────────────────────────────── */

function renderSpend(market) {
  var tokens = (market && market.tokens) || 0;

  var cards = SPEND_ACTIONS.map(function(a) {
    var choiceHtml = '';
    if (a.choice === 'manufactured' || a.choice === 'raw') {
      choiceHtml =
        '<select name="resource-' + esc(a.id) + '" class="market-resource-select" data-action-id="' + esc(a.id) + '">' +
        RESOURCE_TYPES.map(function(r) {
          return '<option value="' + esc(r) + '">' + esc(r.charAt(0).toUpperCase() + r.slice(1)) + '</option>';
        }).join('') +
        '</select>';
    }
    if (a.choice === 'names') {
      choiceHtml =
        '<input type="text" name="newName-' + esc(a.id) + '" placeholder="New nation name" maxlength="64" data-name-type="nation" data-action-id="' + esc(a.id) + '" />' +
        '<input type="text" name="newLeader-' + esc(a.id) + '" placeholder="New ruler name" maxlength="64" data-name-type="ruler" data-action-id="' + esc(a.id) + '" />';
    }

    return (
      '<div class="market-spend-card">' +
        '<h4>' + esc(a.label) + '</h4>' +
        '<p>' + esc(a.desc) + '</p>' +
        '<div class="cost-badge">Cost: 1 Token</div>' +
        choiceHtml +
        '<button class="primary market-spend-btn" data-action="openMarketSpendConfirm" data-action-id="' + esc(a.id) + '" ' +
          (tokens < 1 ? 'disabled' : '') + '>' +
          'Spend Token' +
        '</button>' +
      '</div>'
    );
  }).join('');

  return (
    '<div class="market-token-balance">Balance: <strong>' + esc(String(tokens)) + ' token' + (tokens !== 1 ? 's' : '') + '</strong></div>' +
    '<div class="market-spend-grid">' + cards + '</div>'
  );
}

/* ─── Cosmetics ───────────────────────────────────────────────────────────── */

function renderCosmetics(state) {
  var market = state.market || {};
  var elite  = market.elite || {};
  var prefs  = (elite.cosmeticPrefs) || {};
  var active = !!(elite.active);
  var grace  = !!(elite.grace);

  if (!active && !grace) {
    var lockedGallery = ELITE_THEMES.map(function(t) { return themeCardHtml(t, { locked: true, upsell: true }); }).join("");
    return (
      '<div class="market-locked-banner">' +
        '<p>🔒 Elite status required to edit cosmetics.</p>' +
        '<p>Subscribe in the <button data-view="market" data-value="subscriptions" style="cursor:pointer;background:none;border:none;color:var(--accent);text-decoration:underline">Subscriptions tab</button> to unlock cosmetics.</p>' +
      '</div>' +
      '<div class="market-cosmetics-section">' +
        '<h3>Elite Themes</h3>' +
        '<p style="font-size:0.8rem;color:var(--text-secondary)">10 full UI themes — Gothic, Royal, Cyber, Forest, Fire, Ocean, Arctic, Paper, Sunset and Neon. Subscribe to unlock them all.</p>' +
        '<div class="theme-grid">' + lockedGallery + '</div>' +
      '</div>'
    );
  }

  var readOnly = grace && !active;

  var graceBanner = readOnly
    ? '<div class="market-grace-banner">⏳ Grace period — subscribe again to edit cosmetics.</div>'
    : '';

  /* Name font */
  var fontSection =
    '<div class="market-cosmetics-section">' +
      '<h3>Name Font</h3>' +
      '<div class="market-cosmetics-row">' +
        '<label>Font:</label>' +
        '<select name="nameFont"' + (readOnly ? ' disabled' : '') + '>' +
          NAME_FONTS.map(function(f) {
            return '<option value="' + esc(f.key) + '"' + (prefs.nameFont === f.key ? ' selected' : '') + '>' + esc(f.label) + '</option>';
          }).join('') +
        '</select>' +
        (!readOnly ? '<button class="primary" data-action="saveCosmeticFont">Save Font</button>' : '') +
      '</div>' +
    '</div>';

  /* Colors */
  var colorSection =
    '<div class="market-cosmetics-section">' +
      '<h3>Name & Chat Colors</h3>' +
      '<div class="market-cosmetics-row">' +
        '<label>Name color:</label>' +
        '<input type="color" name="nameColor" value="' + esc(prefs.nameColor || '#ffffff') + '"' + (readOnly ? ' disabled' : '') + '>' +
        '<label style="margin-left:1rem">Chat color:</label>' +
        '<input type="color" name="chatColor" value="' + esc(prefs.chatColor || '#ffffff') + '"' + (readOnly ? ' disabled' : '') + '>' +
        (!readOnly ? '<button class="primary" data-action="saveCosmeticColors" style="margin-left:0.5rem">Save Colors</button>' : '') +
      '</div>' +
    '</div>';

  /* Theme (registry-driven Elite gallery; same list as Settings) */
  var currentTheme = window.ThemeRegistry
    ? window.ThemeRegistry.migrateKey(prefs.theme || (state.player && state.player.settings && state.player.settings.ui && state.player.settings.ui.theme) || "standard")
    : "standard";
  var themeSection =
    '<div class="market-cosmetics-section">' +
      '<h3>Elite Theme</h3>' +
      '<p style="font-size:0.8rem;color:var(--text-secondary)">Pick a theme — the whole game restyles (top bar, tab bar, panels, dialogs). Applied everywhere, including Settings.</p>' +
      '<input type="hidden" name="eliteThemePicked" value="' + esc(currentTheme) + '">' +
      '<div class="theme-grid">' +
        ELITE_THEMES.map(function(t) {
          return themeCardHtml(t, { selected: t.key === currentTheme, pick: true, disabled: readOnly });
        }).join("") +
      '</div>' +
      (!readOnly ? '<button class="primary" data-action="saveCosmeticTheme">Apply Theme</button>' : '') +
    '</div>';

  /* Military icons */
  var iconRows = MILITARY_ICONS.map(function(ic) {
    var existingUrl = prefs.unitIcons && prefs.unitIcons[ic.key] ? prefs.unitIcons[ic.key] : null;
    return (
      '<div class="market-cosmetics-row">' +
        '<label>' + esc(ic.label) + ':</label>' +
        (existingUrl ? '<img class="market-upload-preview" src="' + esc(existingUrl) + '" alt="' + esc(ic.label) + ' icon">' : '') +
        (!readOnly
          ? '<div class="market-upload-group">' +
              '<input type="file" accept="image/png,image/jpeg,image/gif" data-upload-type="unit-' + esc(ic.key) + '" class="market-file-input">' +
              '<span class="market-upload-error" id="upload-err-' + esc(ic.key) + '"></span>' +
            '</div>'
          : '<span style="color:var(--text-secondary);font-size:0.85rem">View only</span>'
        ) +
      '</div>'
    );
  }).join('');

  var iconsSection =
    '<div class="market-cosmetics-section">' +
      '<h3>Military Unit Icons</h3>' +
      '<div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:0.5rem">PNG, JPG, or GIF — max 5 MB each</div>' +
      iconRows +
    '</div>';

  /* Ruler image */
  var rulerUrl = prefs.rulerImage || null;
  var rulerSection =
    '<div class="market-cosmetics-section">' +
      '<h3>Ruler Image</h3>' +
      '<div class="market-cosmetics-row">' +
        (rulerUrl ? '<img class="market-upload-preview" src="' + esc(rulerUrl) + '" alt="Ruler image">' : '') +
        (!readOnly
          ? '<div class="market-upload-group">' +
              '<input type="file" accept="image/png,image/jpeg,image/gif" data-upload-type="rulerImage" class="market-file-input">' +
              '<span class="market-upload-error" id="upload-err-rulerImage"></span>' +
            '</div>'
          : '<span style="color:var(--text-secondary);font-size:0.85rem">View only</span>'
        ) +
      '</div>' +
    '</div>';

  /* Flag */
  var flagUrl = prefs.flag || null;
  var flagSection =
    '<div class="market-cosmetics-section">' +
      '<h3>Custom Flag</h3>' +
      '<div class="market-cosmetics-row">' +
        (flagUrl ? '<img class="market-upload-preview" src="' + esc(flagUrl) + '" alt="Flag">' : '') +
        (!readOnly
          ? '<div class="market-upload-group">' +
              '<input type="file" accept="image/png,image/jpeg,image/gif" data-upload-type="flag" class="market-file-input">' +
              '<span class="market-upload-error" id="upload-err-flag"></span>' +
            '</div>'
          : '<span style="color:var(--text-secondary);font-size:0.85rem">View only</span>'
        ) +
      '</div>' +
    '</div>';

  return graceBanner + fontSection + colorSection + themeSection + iconsSection + rulerSection + flagSection;
}

/* ─── Main render ─────────────────────────────────────────────────────────── */

function render(state, catalog, activeSubTab) {
  if (!state) return '<div class="empty">Market loading.</div>';
  if (!activeSubTab) activeSubTab = 'overview';

  var market = state.market || {};

  var subNav = renderSubNav(activeSubTab);
  var content = '';

  if (activeSubTab === 'overview') {
    content = renderOverview(market);
  } else if (activeSubTab === 'subscriptions') {
    content = renderSubscriptions(market);
  } else if (activeSubTab === 'tokens') {
    content = renderTokens(market);
  } else if (activeSubTab === 'spend') {
    content = renderSpend(market);
  } else if (activeSubTab === 'cosmetics') {
    content = renderCosmetics(state);
  } else {
    content = '<div class="empty">Unknown sub-tab.</div>';
  }

  return '<div class="market-tab">' + subNav + '<div class="market-tab-body">' + content + '</div></div>';
}

/* ─── Elite name renderer (also used by other tabs via window.MarketUI) ─── */

function renderEliteName(name, cosmetics) {
  if (!cosmetics || (!cosmetics.nameFont && !cosmetics.nameColor)) {
    return esc(name);
  }
  var style = '';
  if (cosmetics.nameFont)  style += 'font-family:' + esc(cosmetics.nameFont) + ';';
  if (cosmetics.nameColor) style += 'color:' + esc(cosmetics.nameColor) + ';';
  return '<span class="elite-name" style="' + style + '">' + esc(name) + '</span>';
}

/* ─── Exports ─────────────────────────────────────────────────────────────── */

window.MarketTab = { render: render };
window.MarketUI  = { renderEliteName: renderEliteName };

})();
