"use strict";
/**
 * ThemeRegistry — Single source of truth for UI themes.
 * Sovereignty Epochs — Nation Ruler Roleplay Game.
 *
 * Pure data + pure logic only (no I/O). Usable from the server (require)
 * and the browser (window.ThemeRegistry). Every picker (Settings modal,
 * Ruler tab, Market Cosmetics, legacy Preferences form), the CSS file
 * set in index.html, and the server-side `settings` / `setCosmetics`
 * validation MUST derive from this list — never hardcode theme keys.
 *
 * Themes:
 *   FREE bases (everyone):  standard, light, dark
 *   ELITE only:             gothic, royal, cyber, forest, fire, ocean,
 *                           arctic, paper, sunset, neon
 *
 * Eligibility: a player may USE an Elite theme while Elite is active OR
 * inside the 7-day grace period (see systems/Market/elite-system.js).
 * Callers compute eligibility (server: EliteSystemInstance.isActive ||
 * inGrace; client: state.market.elite.active || .grace) and pass a
 * boolean. When a saved Elite preference is not eligible, resolution
 * falls back to the free default ("standard") for DISPLAY ONLY — the
 * stored preference is never rewritten by resolution/migration, so it
 * restores automatically when Elite (or grace) applies again.
 *
 * Migration aliases (legacy saved keys -> current keys):
 *   sea -> ocean, cyberpunk -> cyber, obsidian -> gothic,
 *   aurum -> royal, default -> standard. Unknown -> standard.
 */

const DEFAULT_THEME = "standard";

const THEMES = [
  // ── Free base themes ────────────────────────────────────────────────
  { key: "standard", label: "Standard", elite: false,
    desc: "The classic Sovereignty look — deep slate blue with soft green and gold accents.",
    swatches: { bg: "#101820", surface: "#1d2c38", accent: "#a6d3b2", text: "#e9ecea" } },
  { key: "light", label: "Light", elite: false,
    desc: "White and light grey — the bright twin of Standard.",
    swatches: { bg: "#f4f5f7", surface: "#ffffff", accent: "#3b82f6", text: "#1f2937" } },
  { key: "dark", label: "Dark", elite: false,
    desc: "True black and dark grey — the quiet twin of Standard.",
    swatches: { bg: "#0b0d10", surface: "#191b20", accent: "#c9b17e", text: "#e9ecec" } },

  // ── Elite themes ────────────────────────────────────────────────────
  { key: "gothic", label: "Gothic", elite: true,
    desc: "Black stone, blood red and cathedral purple. Sharp double-ruled frames, candlelit glow.",
    swatches: { bg: "#0a0508", surface: "#1d0f1e", accent: "#c1121f", text: "#f1e3ea" } },
  { key: "royal", label: "Royal", elite: true,
    desc: "Imperial purple and gold. Ornate double borders worthy of a throne room.",
    swatches: { bg: "#0e0c22", surface: "#1e1240", accent: "#fbbf24", text: "#f5f0ff" } },
  { key: "cyber", label: "Cyber", elite: true,
    desc: "Black chrome, hot magenta and electric cyan. Squared corners, hard glow, terminal type.",
    swatches: { bg: "#090912", surface: "#141422", accent: "#ff0090", text: "#f8f0ff" } },
  { key: "forest", label: "Forest", elite: true,
    desc: "Deep green canopy, bark brown and fresh leaf. Soft, organic corners.",
    swatches: { bg: "#0e1f0e", surface: "#192c19", accent: "#22c55e", text: "#e8f5e8" } },
  { key: "fire", label: "Fire", elite: true,
    desc: "Charred black, ember orange and molten gold. The whole UI smoulders.",
    swatches: { bg: "#140700", surface: "#2c1400", accent: "#f97316", text: "#fff0e6" } },
  { key: "ocean", label: "Ocean", elite: true,
    desc: "Abyssal navy, teal shallows and aqua foam. Rounded, wave-washed frames.",
    swatches: { bg: "#071c30", surface: "#0e2a4a", accent: "#06b6d4", text: "#e0f4ff" } },
  { key: "arctic", label: "Arctic", elite: true,
    desc: "Frosted ice white and glacier blue. Bright, crisp and cold.",
    swatches: { bg: "#f0f6fe", surface: "#ffffff", accent: "#0ea5e9", text: "#0c1e38" } },
  { key: "paper", label: "Paper", elite: true,
    desc: "Warm parchment, ink brown and sealing-wax red. A ledger of empires.",
    swatches: { bg: "#f3ead8", surface: "#fffaf0", accent: "#9a3412", text: "#3d2f23" } },
  { key: "sunset", label: "Sunset", elite: true,
    desc: "Dusk crimson, tangerine and rose violet. The empire at golden hour.",
    swatches: { bg: "#160806", surface: "#2a110c", accent: "#f472b6", text: "#ffeaea" } },
  { key: "neon", label: "Neon", elite: true,
    desc: "Pitch black lit by electric cyan, green and pink. Maximum glow.",
    swatches: { bg: "#080810", surface: "#111128", accent: "#00ffcc", text: "#f0f0ff" } },
];

const BY_KEY = {};
for (const t of THEMES) BY_KEY[t.key] = t;

const ALIASES = {
  sea: "ocean",
  cyberpunk: "cyber",
  obsidian: "gothic",
  aurum: "royal",
  default: "standard",
};

/** Normalize a raw saved/stored value to a candidate (pre-validation) key. */
function candidateKey(value) {
  if (typeof value !== "string") return null;
  const k = value.trim().toLowerCase();
  if (!k) return null;
  return ALIASES[k] || k;
}

/** True when the value (after alias migration) names a known theme. */
function isKnownTheme(value) {
  const k = candidateKey(value);
  return !!k && Object.prototype.hasOwnProperty.call(BY_KEY, k);
}

/**
 * Migrate a stored key to its current key. Unknown/absent -> DEFAULT.
 * Display-only: never implies the stored value should be rewritten.
 */
function migrateKey(value) {
  const k = candidateKey(value);
  return k && BY_KEY[k] ? k : DEFAULT_THEME;
}

/** Registry entry for a (possibly legacy) key; defaults to Standard. */
function getTheme(value) {
  return BY_KEY[migrateKey(value)];
}

function isEliteTheme(value) {
  const t = BY_KEY[candidateKey(value) || ""];
  return !!(t && t.elite);
}

/** May `eligible` (active-or-grace Elite) use this theme? */
function canUseTheme(value, eligible) {
  return !isEliteTheme(value) || !!eligible;
}

/**
 * Effective theme key to DISPLAY for a stored preference.
 * Elite theme + not eligible -> DEFAULT (stored preference preserved).
 */
function resolveTheme(value, eligible) {
  const migrated = migrateKey(value);
  if (BY_KEY[migrated].elite && !eligible) return DEFAULT_THEME;
  return migrated;
}

/**
 * Validate a theme value being SAVED. Aliases migrate to current keys
 * (and are worth persisting in migrated form); unknown values and
 * Elite themes without eligibility are rejected.
 * @returns {{ok:boolean, key?:string, error?:string}}
 */
function validateThemeForSave(value, eligible) {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: false, error: "Invalid theme" };
  }
  const key = candidateKey(value);
  if (!key || !BY_KEY[key]) return { ok: false, error: "Invalid theme" };
  if (BY_KEY[key].elite && !eligible) {
    return { ok: false, error: "Elite theme requires active Elite status" };
  }
  return { ok: true, key };
}

/** All themes, or only free / only elite subsets. */
function listThemes(which) {
  if (which === "elite") return THEMES.filter((t) => t.elite);
  if (which === "free") return THEMES.filter((t) => !t.elite);
  return THEMES.slice();
}

/** Canonical stylesheet path for a theme key (migrated). */
function cssPath(value) {
  return "ui/styles/themes/" + migrateKey(value) + ".css";
}

const ThemeRegistry = {
  DEFAULT_THEME,
  THEMES,
  ALIASES,
  candidateKey,
  isKnownTheme,
  migrateKey,
  getTheme,
  isEliteTheme,
  canUseTheme,
  resolveTheme,
  validateThemeForSave,
  listThemes,
  cssPath,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = ThemeRegistry;
}
if (typeof window !== "undefined") {
  window.ThemeRegistry = ThemeRegistry;
}
