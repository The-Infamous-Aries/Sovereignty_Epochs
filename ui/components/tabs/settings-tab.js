"use strict";
/**
 * Settings Tab - Sovereignty Epochs
 *
 * Top-level Settings tab (replaces the retired settings modal). Every control
 * is instant-apply: it sends command("settings", { group, key, value }) via
 * the data-action handlers in game.js (settingsToggle / settingsRange /
 * settingsSelect / settingsTheme / settingsColor). Canonical store is
 * player.settings on the server; this renderer only reads state and emits
 * controls — it keeps no pending/dirty state.
 *
 * Sub-tabs: Display & Accessibility, Audio, Notifications,
 * Privacy & Session, Casino, Images & Profile (status/links only).
 *
 * Exports: window.SettingsTab = { render(state, catalog, activeSubTab), NAME_FONTS }
 */

var esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

var human = (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

var heading = (title, subtitle, kicker = "Account") =>
  `<header class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div></header>`;

/* Shared 12-font list (single copy). game.js applyPlayerSettings derives its
   SETTINGS_NAME_FONTS from window.SettingsTab.NAME_FONTS, and the public
   Elite cosmetics picker in market-tab.js uses the same keys. */
var NAME_FONTS = [
  { key: "system", label: "System", css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { key: "serif", label: "Serif", css: 'Georgia, "Times New Roman", Times, serif' },
  { key: "monospace", label: "Monospace", css: '"Courier New", Courier, monospace' },
  { key: "cursive", label: "Cursive", css: '"Comic Sans MS", "Chalkboard SE", cursive' },
  { key: "fantasy", label: "Fantasy", css: 'Impact, Charcoal, sans-serif' },
  { key: "times", label: "Times New Roman", css: '"Times New Roman", Times, serif' },
  { key: "arial", label: "Arial", css: 'Arial, Helvetica, sans-serif' },
  { key: "verdana", label: "Verdana", css: 'Verdana, Geneva, sans-serif' },
  { key: "trebuchet", label: "Trebuchet", css: '"Trebuchet MS", sans-serif' },
  { key: "gotham", label: "Gotham", css: '"Segoe UI", "Helvetica Neue", sans-serif' },
  { key: "palatino", label: "Palatino", css: 'Palatino, "Book Antiqua", serif' },
  { key: "garamond", label: "Garamond", css: 'Garamond, "Times New Roman", serif' },
];

var SUBTABS = [
  { key: "display", label: "Display & Accessibility" },
  { key: "audio", label: "Audio" },
  { key: "notifications", label: "Notifications" },
  { key: "privacy", label: "Privacy & Session" },
  { key: "casino", label: "Casino" },
  { key: "images", label: "Images & Profile" },
];

var TEXT_SIZES = [
  { key: "small", label: "Small" },
  { key: "normal", label: "Standard" },
  { key: "large", label: "Large" },
  { key: "larger", label: "Larger" },
];

/* 4 neutrals + 12 color-wheel colors × 3 shades = 40 (same palette as before) */
var NAME_COLOR_PALETTE = [
  "#ffffff", "#e5e5e5", "#4a4a4a", "#000000",
  "#fca5a5", "#ef4444", "#7f1d1d",
  "#fdba74", "#f97316", "#7c2d12",
  "#fef08a", "#eab308", "#713f12",
  "#fde68a", "#f59e0b", "#713f12",
  "#bef264", "#84cc16", "#3f6212",
  "#86efac", "#22c55e", "#14532d",
  "#6ee7b7", "#10b981", "#0f766e",
  "#67e8f9", "#06b6d4", "#0e7490",
  "#93c5fd", "#3b82f6", "#1d4ed8",
  "#a78bfa", "#6366f1", "#3730a3",
  "#d8b4fe", "#a855f7", "#6b21a8",
  "#fda4af", "#ec4899", "#9d174d",
];

var DICE_COLORS = [
  { key: "white", label: "White", hex: "#ffffff" },
  { key: "black", label: "Black", hex: "#000000" },
  { key: "blue", label: "Blue", hex: "#2563eb" },
  { key: "green", label: "Green", hex: "#15803d" },
  { key: "purple", label: "Purple", hex: "#7c3aed" },
  { key: "red", label: "Red", hex: "#dc2626" },
  { key: "yellow", label: "Yellow", hex: "#ca8a04" },
];

var CARD_SETS = [
  { key: "classic", label: "Classic" },
  { key: "dark", label: "Dark" },
  { key: "light", label: "Light" },
  { key: "off-white", label: "Off-White" },
  { key: "artistic", label: "Artistic" },
  { key: "white-red", label: "White & Red Tinted" },
];

var NOTIFICATION_KEYS = [
  { key: "warDeclared", label: "War Declared", desc: "A war has been declared involving your nation.", channels: ["inGame", "discord"] },
  { key: "warRoundEnd", label: "War Round Ended", desc: "A war round has concluded.", channels: ["inGame"] },
  { key: "warEnded", label: "War Ended", desc: "A war you're involved in has ended.", channels: ["inGame", "discord"] },
  { key: "treatyProposed", label: "Treaty Proposed", desc: "Another nation proposed a treaty with you.", channels: ["inGame", "discord"] },
  { key: "treatyDecided", label: "Treaty Decided", desc: "A treaty proposal was accepted or rejected.", channels: ["inGame", "discord"] },
  { key: "aidReceived", label: "Foreign Aid Received", desc: "Another nation sent you aid.", channels: ["inGame"] },
  { key: "aidDecided", label: "Aid Offer Decided", desc: "Your aid offer was accepted or rejected.", channels: ["inGame"] },
  { key: "situationSpawned", label: "Situation Arisen", desc: "A new situation requires your attention.", channels: ["inGame"] },
  { key: "situationResolved", label: "Situation Resolved", desc: "A situation has been resolved.", channels: ["inGame"] },
  { key: "researchCompleted", label: "Research Completed", desc: "A research project has finished.", channels: ["inGame"] },
  { key: "electionEvent", label: "Election Events", desc: "Congress voting opened or results announced.", channels: ["inGame"] },
  { key: "allianceEvent", label: "Alliance Events", desc: "Applications, joins, kicks, or leadership changes.", channels: ["inGame", "discord"] },
  { key: "messageReceived", label: "Private Messages", desc: "You received a private message.", channels: ["inGame"] },
];

// Legacy keys for backwards compat (mapped to new keys on server)
var LEGACY_NOTIFICATION_MAP = {
  battles: "warEnded",
  trade: "trade",
  diplomacy: "treatyProposed",
  research: "researchCompleted",
  general: "messageReceived",
};

var PRIVACY_KEYS = [
  { key: "showOnLeaderboards", label: "Show on Public Leaderboards", desc: "Opt out of all public leaderboard rankings" },
  { key: "showWarStats", label: "Show War Statistics", desc: "Missile hits, war damage, units used" },
  { key: "showPoliticsStats", label: "Show Politics Statistics", desc: "Elections, votes, forum activity" },
  { key: "showCasinoStats", label: "Show Casino Statistics", desc: "Total winnings and losses" },
  { key: "showSportsStats", label: "Show Sports Statistics", desc: "Fans, drafted players, tournament wins" },
  { key: "showWrestlingStats", label: "Show Wrestling Statistics", desc: "Promotion stats, wrestlers drafted, 5-star matches" },
  { key: "showSocialStats", label: "Show Social Statistics", desc: "Messages, news comments, reactions" },
  { key: "showOnline", label: "Show Online Status", desc: "Show when you were last active" },
  { key: "allowMessages", label: "Allow Private Messages", desc: "Allow other nations to send you messages" },
  { key: "showStatistics", label: "Show General Statistics", desc: "Population, economy, military strength (legacy)" },
];

/* ══ Normalization (display-only; the server canonicalizes on write) ══ */

function normalizeVolume(value) {
  var v = Number(value);
  if (!Number.isFinite(v)) return 35;
  if (v <= 1 && !Number.isInteger(v)) v = v * 100;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function normalizeDiceType(ui) {
  var legacy = { gold: "yellow", silver: "white", obsidian: "black" };
  var raw = ui.diceType || ui.diceColor || ui.diceSet || "white";
  var mapped = legacy[raw] || raw;
  return DICE_COLORS.some((c) => c.key === mapped) ? mapped : "white";
}

function normalizeCardSet(value) {
  var legacy = {
    Classic: "classic", Dark: "dark", Light: "light", Artistic: "artistic",
    "Off-White": "off-white", "White & Red tinted": "white-red", "White & Red Tinted": "white-red",
  };
  var mapped = legacy[value] || value || "white-red";
  return CARD_SETS.some((c) => c.key === mapped) ? mapped : "white-red";
}

/* ══ Control helpers (instant-apply data-actions handled in game.js) ══ */

function toggleRow(label, desc, group, key, checked) {
  return `<div class="settings-item">
    <div>
      <div class="settings-item-label">${esc(label)}</div>
      ${desc ? `<div class="settings-item-desc muted">${esc(desc)}</div>` : ""}
    </div>
    <label class="settings-toggle"><input type="checkbox" ${checked ? "checked" : ""} data-action="settingsToggle" data-payload="${esc(JSON.stringify({ group, key, value: true }))}"> <span>${esc(label)}</span></label>
  </div>`;
}

function selectRow(label, desc, group, key, options, selected) {
  return `<div class="settings-item">
    <div>
      <div class="settings-item-label">${esc(label)}</div>
      ${desc ? `<div class="settings-item-desc muted">${esc(desc)}</div>` : ""}
    </div>
    <select name="${esc(key)}" data-action="settingsSelect" data-payload="${esc(JSON.stringify({ group, key }))}">
      ${options.map((o) => `<option value="${esc(o.key)}"${o.key === selected ? " selected" : ""}>${esc(o.label)}</option>`).join("")}
    </select>
  </div>`;
}

function section(title, inner) {
  return `<section class="card promotion-card settings-section"><h2 style="margin:0 0 12px 0;">${esc(title)}</h2>${inner}</section>`;
}

/* ══ Sub-tab renderers ══ */

function renderDisplay(state, ui, elite) {
  var reg = window.ThemeRegistry;
  var storedTheme = reg ? reg.migrateKey(ui.theme || "standard") : ui.theme || "standard";
  var eligible = !!(elite && (elite.active || elite.grace || elite.inGrace));
  var effectiveTheme = reg ? reg.resolveTheme(storedTheme, eligible) : storedTheme;
  var themes = reg && reg.listThemes ? reg.listThemes() : [
    { key: "standard", label: "Standard", elite: false, desc: "", swatches: { bg: "#101820", surface: "#1d2c38", accent: "#a6d3b2" } },
    { key: "light", label: "Light", elite: false, desc: "", swatches: { bg: "#f4f5f7", surface: "#ffffff", accent: "#3b82f6" } },
    { key: "dark", label: "Dark", elite: false, desc: "", swatches: { bg: "#0b0d10", surface: "#191b20", accent: "#c9b17e" } },
  ];
  var themeGrid = themes.map((t) => {
    var locked = !!t.elite && !eligible;
    var selected = t.key === effectiveTheme;
    var sw = t.swatches || { bg: "#111111", surface: "#222222", accent: "#888888" };
    var action = locked ? "settingsEliteUpsell" : "settingsTheme";
    var payload = locked
      ? { key: t.key, label: t.label }
      : { group: "ui", key: "theme", value: t.key };
    return `<button type="button" class="theme-option${selected ? " selected" : ""}${locked ? " locked" : ""}" data-action="${action}" data-payload="${esc(JSON.stringify(payload))}" title="${esc(t.desc || "")}">
      <div class="theme-preview">
        <div class="theme-sample-bg">
          <div class="theme-sample-primary" style="background:${esc(sw.bg)};"></div>
          <div class="theme-sample-secondary" style="background:${esc(sw.surface)};"></div>
          <div class="theme-sample-accent" style="background:${esc(sw.accent)};"></div>
        </div>
        ${locked ? '<span class="theme-lock-badge">🔒 ELITE</span>' : ""}
      </div>
      <div class="theme-name">${esc(t.label)}${t.elite ? ' <span class="theme-elite-badge">✦ ELITE</span>' : ""}</div>
    </button>`;
  }).join("");

  var nameColor = String(ui.nameColor || "#e9ecec").toLowerCase();
  var nameColorAccent = String(ui.nameColorAccent || "#a8a8a8").toLowerCase();
  var swatches = (field, current) => NAME_COLOR_PALETTE.map((c) =>
    `<button type="button" class="color-swatch${c.toLowerCase() === current ? " selected" : ""}" style="background:${esc(c)};" data-action="settingsColor" data-payload="${esc(JSON.stringify({ group: "ui", key: field, value: c }))}" title="${esc(c)}" aria-label="${esc(field)} ${esc(c)}"></button>`
  ).join("");

  var invLayout = (state.player && state.player.settings && state.player.settings.inventoryLayout) || {};

  return `
  ${section("Theme", `
    <p class="muted" style="font-size:12px;margin-bottom:12px;">Choose the game's overall look — top bar, tab bar, panels and dialogs all restyle. Standard, Light and Dark are free; the other 10 themes require Elite (active or grace). Changes apply instantly.</p>
    <div class="theme-grid">${themeGrid}</div>`)}
  ${section("Text Size & Motion", `
    ${selectRow("Text size", "Scales text across the entire game for you.", "ui", "textSize", TEXT_SIZES, ui.textSize || "normal")}
    ${toggleRow("Reduce motion", "Stops key-icon animation and reduces interface animation.", "ui", "reduceMotion", !!ui.reduceMotion)}`)}
  ${section("Name Font & Color", `
    <p class="muted" style="font-size:12px;margin-bottom:12px;">Private — applies only to how your ruler/nation name renders for you. (The public Elite name font/color that other players see lives in Market › Cosmetics.)</p>
    ${selectRow("Name font", "How your ruler/nation name appears throughout the game.", "ui", "nameFont", NAME_FONTS, ui.nameFont || "system")}
    <div class="settings-item" style="align-items:flex-start;">
      <div>
        <div class="settings-item-label">Primary color</div>
        <div class="settings-item-desc muted">Main name color across the game.</div>
      </div>
      <div class="color-swatches">${swatches("nameColor", nameColor)}</div>
    </div>
    <div class="settings-item" style="align-items:flex-start;">
      <div>
        <div class="settings-item-label">Accent color</div>
        <div class="settings-item-desc muted">Secondary/accent name color.</div>
      </div>
      <div class="color-swatches">${swatches("nameColorAccent", nameColorAccent)}</div>
    </div>
    <div class="name-preview-box">
      <div class="name-preview-text">Your Nation</div>
      <div class="muted" style="font-size:0.72rem;margin-top:6px;">Preview</div>
    </div>`)}
  ${section("Inventory Layout", `
    ${toggleRow("Reverse tier ranking", "Show lowest tier items first in Ruler › Inventory.", "inventory", "reverseTierOrder", !!invLayout.reverseTierOrder)}
    <p class="muted" style="font-size:12px;">Drag items within each inventory category (Ruler › Inventory) to reorder them. Order is saved automatically.</p>`)}`;
}

function renderAudio(ui) {
  var volume = normalizeVolume(ui.musicVolume);
  var enabled = ui.musicEnabled !== false;
  return section("Background Music", `
    <p class="muted" style="font-size:12px;margin-bottom:12px;">Peace songs play outside war; war songs play during preparation and active wars.</p>
    ${toggleRow("Enable background music", "Hear the world as you play.", "ui", "musicEnabled", enabled)}
    <div class="settings-item">
      <div>
        <div class="settings-item-label">Music volume</div>
        <div class="settings-item-desc muted">Controls background music loudness.</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <output id="settings-music-volume-value">${volume}%</output>
        <input type="range" name="musicVolume" min="0" max="100" step="1" value="${volume}" data-action="settingsRange" data-payload="${esc(JSON.stringify({ group: "ui", key: "musicVolume" }))}">
      </div>
    </div>
    <p id="music-status" class="help" role="status"></p>
    <small id="music-track" class="muted"></small>
    <button id="music-resume" class="section" hidden>Resume music</button>`);
}

function renderNotifications(settings, discordLink) {
  var notifications = settings.notifications || {};
  var channels = notifications.channels || {};
  var hasDiscord = !!(settings.discordId || (settings.discordDmEnabled && settings.discordId));
  
  var rows = '<p class="muted" style="font-size:12px;margin-bottom:12px;">Configure which notifications you receive and through which channels. Discord DMs require linking your Discord account first.</p>';
  
  // Channel header
  rows += '<div class="notification-channels-header">';
  rows += '<div class="settings-item-label">Notification Type</div>';
  rows += '<div class="settings-item-label" style="text-align:center;">In-Game</div>';
  rows += '<div class="settings-item-label" style="text-align:center;">Discord DM</div>';
  rows += '</div>';
  
  NOTIFICATION_KEYS.forEach(function(item) {
    var enabled = notifications[item.key] !== false;
    var ch = channels[item.key] || { inGame: true, discord: hasDiscord };
    var inGameChecked = enabled && ch.inGame !== false;
    var discordChecked = enabled && ch.discord === true && hasDiscord;
    var discordDisabled = !hasDiscord;
    
    rows += '<div class="settings-item notification-row' + (discordDisabled ? ' discord-disabled' : '') + '">';
    rows += '<div style="flex:1;min-width:0;">';
    rows += '<div class="settings-item-label">' + esc(item.label) + '</div>';
    rows += '<div class="settings-item-desc muted">' + esc(item.desc) + '</div>';
    rows += '</div>';
    rows += '<div class="settings-toggle" style="text-align:center;">';
    rows += '<label><input type="checkbox" ' + (inGameChecked ? 'checked' : '') + ' data-action="settingsToggle" data-payload=\'' + esc(JSON.stringify({ group: "notifications", key: item.key + ".channels.inGame", value: true })) + '\'></label>';
    rows += '</div>';
    rows += '<div class="settings-toggle" style="text-align:center;">';
    if (discordDisabled) {
      rows += '<label class="disabled" title="Link your Discord account to enable"><input type="checkbox" disabled> <span style="opacity:0.5;">✗</span></label>';
    } else {
      rows += '<label><input type="checkbox" ' + (discordChecked ? 'checked' : '') + ' data-action="settingsToggle" data-payload=\'' + esc(JSON.stringify({ group: "notifications", key: item.key + ".channels.discord", value: true })) + '\'></label>';
    }
    rows += '</div>';
    rows += '</div>';
  });
  
  // Global Discord opt-in
  var dmEnabled = settings.discordDmEnabled !== false && hasDiscord;
  rows += '<div class="settings-item" style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);">';
  rows += '<div style="flex:1;min-width:0;">';
  rows += '<div class="settings-item-label">Enable Discord DMs</div>';
  rows += '<div class="settings-item-desc muted">Master toggle for all Discord direct message notifications. Requires linked Discord account.</div>';
  rows += '</div>';
  rows += '<label class="settings-toggle"><input type="checkbox" ' + (dmEnabled ? 'checked' : '') + (hasDiscord ? '' : ' disabled') + ' data-action="settingsToggle" data-payload=\'' + esc(JSON.stringify({ group: "notifications", key: "discordDmEnabled", value: true })) + '\'> <span>' + (hasDiscord ? 'Enable' : 'Link Discord first') + '</span></label>';
  rows += '</div>';
  
  // Discord server requirement notice
  rows += '<div class="settings-item" style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);">';
  rows += '<div style="flex:1;min-width:0;">';
  rows += '<div class="settings-item-label">Discord Server Required</div>';
  rows += '<div class="settings-item-desc muted">For Discord DM notifications to work, you must join our Discord server. The bot can only DM users who share a server with it.</div>';
  rows += '</div>';
  if (discordLink) {
    rows += '<div class="settings-actions" style="margin-top:8px;"><a href="' + esc(discordLink) + '" target="_blank" rel="noopener" class="primary">Join Discord Server</a></div>';
  } else {
    rows += '<div class="settings-item-desc muted" style="margin-top:8px;">Discord server link not configured.</div>';
  }
  rows += '</div>';
  
  return section("Notifications", rows);
}

function renderPrivacy(state, settings) {
  var privacy = settings.privacy || {};
  var p = state.player || {};
  var n = state.nation || {};
  return `
  ${section("Privacy", `
    <p class="muted" style="font-size:12px;margin-bottom:12px;">Control what statistics are visible to other nations and whether you appear on public leaderboards.</p>
    ${PRIVACY_KEYS.map((item) => toggleRow(item.label, item.desc, "privacy", item.key, privacy[item.key] !== false)).join("")}`)}
  ${section("Your Session", `
    <div class="settings-item"><div class="settings-item-label">Player</div><div class="settings-item-desc">${esc(p.username || "Unknown")}</div></div>
    <div class="settings-item"><div class="settings-item-label">Nation</div><div class="settings-item-desc">${esc(n.name || "Unknown")}</div></div>
    <div class="settings-item"><div class="settings-item-label">Connection</div><div class="settings-item-desc"><span class="badge good">Connected</span></div></div>
    <div class="settings-actions"><button class="danger" id="logout-btn">Sign out</button></div>`)}`;
}

function renderCasino(ui) {
  var diceType = normalizeDiceType(ui);
  var diceStyle = ui.diceStyle === "numbers" ? "digits" : (ui.diceStyle || "digits");
  if (diceStyle !== "dots" && diceStyle !== "digits") diceStyle = "digits";
  var cardSet = normalizeCardSet(ui.cardSet);
  var diceSwatches = DICE_COLORS.map((c) => {
    var selected = c.key === diceType;
    var border = c.key === "white" ? "border:1px solid var(--border);" : "";
    return `<button type="button" class="color-swatch dice-swatch${selected ? " selected" : ""}" style="background:${esc(c.hex)};${border}" data-action="settingsColor" data-payload="${esc(JSON.stringify({ group: "ui", key: "diceType", value: c.key }))}" title="${esc(c.label)}" aria-label="Dice color ${esc(c.label)}">${selected ? "✓" : ""}</button>`;
  }).join("");
  return `
  ${section("Dice", `
    <div class="settings-item" style="align-items:flex-start;">
      <div>
        <div class="settings-item-label">Dice color</div>
        <div class="settings-item-desc muted">Color of your dice at the Gamblers Dice table — affects how dice look to you when you roll.</div>
      </div>
      <div class="color-swatches">${diceSwatches}</div>
    </div>
    ${selectRow("D6 display style", "Dots (pips) or digits (numbers) on D6 dice.", "ui", "diceStyle", [
      { key: "dots", label: "Dots" },
      { key: "digits", label: "Digits" },
    ], diceStyle)}`)}
  ${section("Cards", `
    ${selectRow("Card set", "Playing card art style at the Blackjack table — affects how cards look to you when you play.", "ui", "cardSet", CARD_SETS, cardSet)}`)}`;
}

function renderImages(state, elite) {
  var n = state.nation || {};
  var flag = n.flag;
  var flagPreview = "";
  if (flag && flag.type === "uploaded" && flag.data) {
    flagPreview = `<img src="${esc(flag.data)}" alt="Current flag" style="max-width:160px;max-height:100px;border:1px solid var(--border);border-radius:4px;">`;
  } else if (flag && flag.type === "designed") {
    flagPreview = `<canvas class="designed-flag-canvas" data-flag="${esc(JSON.stringify(flag))}" width="240" height="160" style="max-width:160px;height:auto;border:1px solid var(--border);border-radius:4px;"></canvas>`;
  } else {
    flagPreview = `<span class="muted">No flag set.</span>`;
  }
  var eliteActive = !!(elite && elite.active);
  var eliteGrace = !!(elite && (elite.grace || elite.inGrace));
  var prefs = (elite && elite.cosmeticPrefs) || {};
  var iconCount = prefs.militaryIcons ? Object.keys(prefs.militaryIcons).length : 0;
  var eliteStatus = eliteActive
    ? "Elite active — ruler image and military icons editable in Market › Cosmetics."
    : eliteGrace
      ? "Elite grace period — cosmetics are view-only until you renew."
      : "No Elite — ruler image and military icons require Elite (Market › Cosmetics).";
  return section("Images & Profile", `
    <p class="muted" style="font-size:12px;margin-bottom:12px;">Status only — image editors live where they belong: the flag modal (click your flag on the Nation tab) and Market › Cosmetics for Elite uploads.</p>
    <div class="settings-item" style="align-items:flex-start;">
      <div>
        <div class="settings-item-label">Nation flag</div>
        <div class="settings-item-desc muted">${flag && flag.type === "designed" ? "Designed flag (Elite design; uploads are free for everyone)." : "Uploads are free for everyone; designing requires Elite."}</div>
      </div>
      <div>${flagPreview}</div>
    </div>
    <div class="settings-actions" style="margin-bottom:12px;">
      <button class="primary" data-action="openFlagDesigner">Change flag</button>
    </div>
    <div class="settings-item"><div class="settings-item-label">National food</div><div class="settings-item-desc">${esc(human(n.nationalFood || "none"))}</div></div>
    <div class="settings-item"><div class="settings-item-label">National water</div><div class="settings-item-desc">${esc(human(n.nationalWater || "none"))}</div></div>
    <div class="settings-item"><div class="settings-item-label">National pet</div><div class="settings-item-desc">${esc(human(n.nationalPet || "none"))}</div></div>
    <div class="settings-actions" style="margin:8px 0 12px 0;">
      <button data-jump-tab="nation">Edit culture on Nation tab</button>
    </div>
    <div class="settings-item" style="align-items:flex-start;">
      <div>
        <div class="settings-item-label">Elite cosmetics</div>
        <div class="settings-item-desc muted">${esc(eliteStatus)}${prefs.rulerImage ? " Ruler image set." : ""}${iconCount ? ` ${iconCount} military icon${iconCount === 1 ? "" : "s"} set.` : ""}</div>
      </div>
      <button onclick="window.openEliteMarket&&window.openEliteMarket()">Open Market › Cosmetics</button>
    </div>
    <div class="settings-item" style="align-items:flex-start;margin-top:8px;">
      <div>
        <div class="settings-item-label">Discord Link</div>
        <div class="settings-item-desc muted">${settings.discordId ? `Linked as <strong>${esc(settings.discordUsername || 'Unknown')}</strong>` : 'Not linked — link in Market > Cosmetics to enable Discord DM notifications'}</div>
      </div>
      ${settings.discordId ? '' : '<button data-jump-tab="market">Open Market to link</button>'}
    </div>`);
}

/* ══ Main render ══ */

function render(state, catalog, activeSubTab) {
  if (!state || !state.player) return '<div class="empty">Settings loading…</div>';
  if (!activeSubTab || !SUBTABS.find((s) => s.key === activeSubTab)) activeSubTab = "display";

  var settings = state.player.settings || {};
  var ui = settings.ui || {};
  var elite = state.market && state.market.elite ? state.market.elite : null;

  var subTabsHtml = SUBTABS.map((s) =>
    `<button class="settings-subtab${s.key === activeSubTab ? " active" : ""}" data-settings-sub-tab="${esc(s.key)}">${esc(s.label)}</button>`
  ).join("");

  var content = "";
  switch (activeSubTab) {
    case "display": content = renderDisplay(state, ui, elite); break;
    case "audio": content = renderAudio(ui); break;
    case "notifications": content = renderNotifications(settings, state.discordLink); break;
    case "privacy": content = renderPrivacy(state, settings); break;
    case "casino": content = renderCasino(ui); break;
    case "images": content = renderImages(state, elite); break;
    default: content = renderDisplay(state, ui, elite); break;
  }

  return `${heading("Settings", "Saved to your account as you change them — no save button needed.", "Your account")}<div class="settings-subtabs">${subTabsHtml}</div><div class="settings-tab-page">${content}</div>`;
}

window.SettingsTab = { render, NAME_FONTS };
