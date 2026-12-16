"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var T = G.theme;
  /* Theme resolution via the shared registry (core/theme-registry.js).
     Elite themes are usable while Elite is active or in 7-day grace;
     otherwise display falls back to Standard (the stored preference
     is preserved and restores automatically on renewal). */
  function eliteThemeEligible(st) {
    var s = st || S.state;
    var e = s && s.market && s.market.elite;
    return !!(e && (e.active || e.grace || e.inGrace));
  }
  function resolveDisplayTheme(stored, st) {
    var reg = window.ThemeRegistry;
    return reg ? reg.resolveTheme(stored, eliteThemeEligible(st)) : "standard";
  }
  // Boot-only bootstrap: seed theme/text-size/reduce-motion from the legacy
  // local dominion-ui copy BEFORE login state arrives. Once state loads,
  // applyPlayerSettings (server player.settings.ui) is the source of truth
  // and wins. dominion-ui is now written only for sidebar tabOrder.
  function applyPreferences() {
    document.documentElement.dataset.theme = resolveDisplayTheme(S.preferences.theme);
    document.documentElement.classList.toggle(
      "comfortable",
      S.preferences.textSize === "large",
    );
    document.documentElement.classList.toggle(
      "reduce-motion",
      !!S.preferences.reduceMotion,
    );
  }
  /* Single source of truth for name fonts lives in settings-tab.js
     (window.SettingsTab.NAME_FONTS); fall back to System only if the tab
     script failed to load. */
  var SETTINGS_NAME_FONTS = (window.SettingsTab && window.SettingsTab.NAME_FONTS && window.SettingsTab.NAME_FONTS.length)
    ? window.SettingsTab.NAME_FONTS
    : [{ key: "system", css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }];
  function applyPlayerSettings(st) {
    var ui = st?.player?.settings?.ui;
    if (!ui) return;
    var root = document.documentElement;
    if (ui.theme) root.dataset.theme = resolveDisplayTheme(ui.theme, st);
    if (ui.textSize) {
      var scale = { small: 0.875, normal: 1, large: 1.125, larger: 1.25 }[ui.textSize] || 1;
      root.style.setProperty("--text-size-base", (14 * scale) + "px");
    }
    if (ui.nameFont) {
      var font = SETTINGS_NAME_FONTS.find(f => f.key === ui.nameFont) || SETTINGS_NAME_FONTS[0];
      root.style.setProperty("--name-font", font.css);
    }
    if (ui.nameColor) root.style.setProperty("--name-color", ui.nameColor);
    if (ui.nameColorAccent) root.style.setProperty("--name-color-accent", ui.nameColorAccent);
    if (typeof ui.reduceMotion === 'boolean') root.classList.toggle("reduce-motion", ui.reduceMotion);
  }
  T.eliteThemeEligible = eliteThemeEligible; T.resolveDisplayTheme = resolveDisplayTheme; T.applyPreferences = applyPreferences; T.applyPlayerSettings = applyPlayerSettings; T.SETTINGS_NAME_FONTS = SETTINGS_NAME_FONTS;
  window.resolveDisplayTheme = resolveDisplayTheme;
  window.eliteThemeEligible = eliteThemeEligible;
})();
