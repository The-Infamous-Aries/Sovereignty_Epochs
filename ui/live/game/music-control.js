<<<<<<< HEAD
"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var Assets = window.EmpiresAssets;
  var MU = G.musicCtl;
  var music = new window.EmpiresMusic.Music({
      tracks: Assets.music.themes,
      createAudio: () => document.getElementById("background-music"),
      onChange: updateMusicStatus,
    });
  function syncMusic() {
    var ui = S.state ? S.state.player.settings.ui : null;
    var v = ui ? ui.musicVolume : (S.preferences.musicVolume ?? 0.35);
    if (typeof v === 'number' && v > 1) v = v / 100;
    var thematic = ui ? ui.thematicMusic !== false : true;
    var themes = ui && Array.isArray(ui.musicThemes)
      ? ui.musicThemes.filter((t) => Assets.music.themes[t])
      : Object.keys(Assets.music.themes);
    music.sync(S.state, {
      enabled: ui ? !!ui.musicEnabled : !!S.preferences.musicEnabled,
      volume: v,
      thematic: thematic,
      themes: themes.length ? themes : Object.keys(Assets.music.themes),
    });
  }
  function updateMusicStatus() {
 var info = music.info(),
       status = document.getElementById("music-status");
var labels = {
       off: "Music is off.",
       loading: "Loading soundtrack?",
       playing: `Playing the ${info.mode === "all" ? "full" : info.mode} playlist.`,
       blocked:
         "Your browser needs a click to start music. Select Resume music.",
       unavailable:
         "The soundtrack could not load. Select Resume music to retry.",
     };
    if (status) status.textContent = labels[info.status];
var resume = document.getElementById("music-resume");
    if (resume)
      resume.hidden = !["blocked", "unavailable"].includes(info.status);
var track = document.getElementById("music-track");
    if (track)
      track.textContent = info.track
        ? info.track.split("/").pop().replace(".mp3", "")
        : "No track playing";
  }
  document.addEventListener("pointerdown", () => music.resume(), {
    passive: true,
  });
  document.addEventListener("keydown", () => music.resume());
  MU.music = music; MU.syncMusic = syncMusic; MU.updateMusicStatus = updateMusicStatus;
})();
=======
"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var Assets = window.EmpiresAssets;
  var MU = G.musicCtl;
  var music = new window.EmpiresMusic.Music({
      tracks: Assets.music.themes,
      createAudio: () => document.getElementById("background-music"),
      onChange: updateMusicStatus,
    });
  function syncMusic() {
    var ui = S.state ? S.state.player.settings.ui : null;
    var v = ui ? ui.musicVolume : (S.preferences.musicVolume ?? 0.35);
    if (typeof v === 'number' && v > 1) v = v / 100;
    var thematic = ui ? ui.thematicMusic !== false : true;
    var themes = ui && Array.isArray(ui.musicThemes)
      ? ui.musicThemes.filter((t) => Assets.music.themes[t])
      : Object.keys(Assets.music.themes);
    music.sync(S.state, {
      enabled: ui ? !!ui.musicEnabled : !!S.preferences.musicEnabled,
      volume: v,
      thematic: thematic,
      themes: themes.length ? themes : Object.keys(Assets.music.themes),
    });
  }
  function updateMusicStatus() {
 var info = music.info(),
       status = document.getElementById("music-status");
var labels = {
       off: "Music is off.",
       loading: "Loading soundtrack?",
       playing: `Playing the ${info.mode === "all" ? "full" : info.mode} playlist.`,
       blocked:
         "Your browser needs a click to start music. Select Resume music.",
       unavailable:
         "The soundtrack could not load. Select Resume music to retry.",
     };
    if (status) status.textContent = labels[info.status];
var resume = document.getElementById("music-resume");
    if (resume)
      resume.hidden = !["blocked", "unavailable"].includes(info.status);
var track = document.getElementById("music-track");
    if (track)
      track.textContent = info.track
        ? info.track.split("/").pop().replace(".mp3", "")
        : "No track playing";
  }
  document.addEventListener("pointerdown", () => music.resume(), {
    passive: true,
  });
  document.addEventListener("keydown", () => music.resume());
  MU.music = music; MU.syncMusic = syncMusic; MU.updateMusicStatus = updateMusicStatus;
})();
>>>>>>> origin/main
