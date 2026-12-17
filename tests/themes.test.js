"use strict";
/**
 * themes.test.js — ThemeRegistry unit tests + CSS/index consistency.
 * Covers: 3 free bases, 10 Elite themes, alias migration, resolve/grace
 * eligibility, save validation, and that every registered theme has a
 * stylesheet linked from index.html (and no stale theme files remain).
 */

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const R = require("../core/theme-registry.js");
const ROOT = path.join(__dirname, "..");

test("registry: 13 themes — 3 free bases + 10 elite", function () {
  const all = R.listThemes();
  assert.strictEqual(all.length, 13);
  assert.deepStrictEqual(
    R.listThemes("free").map((t) => t.key),
    ["standard", "light", "dark"]
  );
  assert.deepStrictEqual(
    R.listThemes("elite").map((t) => t.key),
    ["gothic", "royal", "cyber", "forest", "fire", "ocean", "arctic", "paper", "sunset", "neon"]
  );
  for (const t of all) {
    assert.ok(t.label && t.desc, t.key + " needs label/desc");
    assert.strictEqual(typeof t.elite, "boolean");
    for (const s of ["bg", "surface", "accent", "text"]) {
      assert.match(t.swatches[s], /^#[0-9a-f]{6}$/i, t.key + " swatch " + s);
    }
  }
});

test("registry: migration aliases resolve to current keys", function () {
  assert.strictEqual(R.migrateKey("sea"), "ocean");
  assert.strictEqual(R.migrateKey("cyberpunk"), "cyber");
  assert.strictEqual(R.migrateKey("obsidian"), "gothic");
  assert.strictEqual(R.migrateKey("aurum"), "royal");
  assert.strictEqual(R.migrateKey("default"), "standard");
  assert.strictEqual(R.migrateKey(" Dark "), "dark");
  assert.strictEqual(R.migrateKey("nonsense"), "standard");
  assert.strictEqual(R.migrateKey(undefined), "standard");
  assert.strictEqual(R.migrateKey(null), "standard");
  assert.strictEqual(R.migrateKey(42), "standard");
});

test("registry: resolve falls back to Standard for ineligible elite (display only)", function () {
  assert.strictEqual(R.resolveTheme("fire", false), "standard");
  assert.strictEqual(R.resolveTheme("fire", true), "fire");
  assert.strictEqual(R.resolveTheme("sea", false), "standard");
  assert.strictEqual(R.resolveTheme("sea", true), "ocean");
  assert.strictEqual(R.resolveTheme("obsidian", true), "gothic");
  assert.strictEqual(R.resolveTheme("dark", false), "dark");
  assert.strictEqual(R.resolveTheme("light", false), "light");
  assert.strictEqual(R.resolveTheme("standard", false), "standard");
  assert.strictEqual(R.resolveTheme("bogus", true), "standard");
  // Preference preservation: migration of the stored key is unaffected
  // by eligibility — regaining Elite restores the exact theme.
  assert.strictEqual(R.migrateKey("fire"), "fire");
});

test("registry: validateThemeForSave gates elite themes", function () {
  assert.deepStrictEqual(R.validateThemeForSave("dark", false), { ok: true, key: "dark" });
  assert.deepStrictEqual(R.validateThemeForSave("light", false), { ok: true, key: "light" });
  assert.deepStrictEqual(R.validateThemeForSave("gothic", true), { ok: true, key: "gothic" });
  // Legacy aliases migrate on save when eligible.
  assert.deepStrictEqual(R.validateThemeForSave("sea", true), { ok: true, key: "ocean" });
  assert.deepStrictEqual(R.validateThemeForSave("cyberpunk", true), { ok: true, key: "cyber" });
  assert.deepStrictEqual(R.validateThemeForSave("obsidian", true), { ok: true, key: "gothic" });
  // Elite without eligibility rejected.
  const denied = R.validateThemeForSave("gothic", false);
  assert.strictEqual(denied.ok, false);
  assert.match(denied.error, /Elite/);
  assert.strictEqual(R.validateThemeForSave("fire", undefined).ok, false);
  // Unknown / malformed rejected even for eligible users.
  assert.strictEqual(R.validateThemeForSave("bogus", true).ok, false);
  assert.strictEqual(R.validateThemeForSave("", true).ok, false);
  assert.strictEqual(R.validateThemeForSave(null, true).ok, false);
  assert.strictEqual(R.validateThemeForSave(7, true).ok, false);
  assert.strictEqual(R.validateThemeForSave("gothic; background:url(x)", true).ok, false);
});

test("registry: every theme has a linked stylesheet; no stale theme files", function () {
  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const linked = [...indexHtml.matchAll(/ui\/styles\/themes\/([a-z]+)\.css/g)].map((m) => m[1]);
  assert.deepStrictEqual(
    [...linked].sort(),
    R.listThemes().map((t) => t.key).sort(),
    "index.html theme links must match the registry exactly"
  );
  // Shared chrome stylesheet is loaded after the theme files.
  const chromeAt = indexHtml.indexOf("ui/styles/theme-chrome.css");
  assert.ok(chromeAt > indexHtml.indexOf("ui/styles/themes/"), "theme-chrome.css must load after themes");

  const dir = path.join(ROOT, "ui", "styles", "themes");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".css"));
  assert.deepStrictEqual(
    files.sort(),
    R.listThemes().map((t) => t.key + ".css").sort(),
    "themes directory must contain exactly the registered theme files"
  );
  for (const t of R.listThemes()) {
    const css = fs.readFileSync(path.join(dir, t.key + ".css"), "utf8");
    assert.ok(css.includes('[data-theme="' + t.key + '"]'), t.key + ".css must scope to its data-theme");
    assert.ok(css.includes("--bg-primary:"), t.key + ".css must define --bg-primary");
    assert.ok(css.includes("--text-primary:"), t.key + ".css must define --text-primary");
    assert.ok(css.includes("--font-head:"), t.key + ".css must define --font-head");
  }
  // Dead themes must not linger anywhere in the CSS.
  const gameCss = fs.readFileSync(path.join(ROOT, "ui", "live", "game.css"), "utf8");
  assert.ok(!gameCss.includes('[data-theme="sea"]'), "game.css must not contain the old duplicated sea theme block");
  assert.ok(!gameCss.includes('[data-theme="cyberpunk"]'), "game.css must not contain the old duplicated cyberpunk block");
});

test("registry: cssPath follows the migrated key", function () {
  assert.strictEqual(R.cssPath("sea"), "ui/styles/themes/ocean.css");
  assert.strictEqual(R.cssPath("cyberpunk"), "ui/styles/themes/cyber.css");
  assert.strictEqual(R.cssPath("fire"), "ui/styles/themes/fire.css");
});
