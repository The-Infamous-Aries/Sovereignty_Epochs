"use strict";
(function (root) {
  function modeFor(state) {
    return state?.wars?.some(
      (w) => w.status !== "ended" && w.participants.includes(state.nation.id),
    )
      ? "war"
      : "peace";
  }
  class Music {
    constructor({
      tracks,
      createAudio = () => new Audio(),
      onChange = () => {},
    }) {
      this.tracks = tracks; // { war: [...], peace: [...] }
      this.audio = createAudio();
      this.audio.preload = "none";
      this.onChange = onChange;
      this.enabled = false;
      this.volume = 0.35;
      this.mode = "peace";
      this.thematic = true;
      this.themes = Object.keys(tracks || {});
      this.active = false;
      this.index = {};
      (this.themes || []).forEach((k) => (this.index[k] = 0));
      this.failed = new Set();
      this.generation = 0;
      this.status = "off";
      this.audio.addEventListener("ended", () => this.next());
      this.audio.addEventListener("error", () => this.fail());
    }
    emit(status) {
      this.status = status;
      this.onChange(this.info());
    }
    info() {
      return {
        enabled: this.enabled,
        mode: this.mode,
        thematic: this.thematic,
        status: this.status,
        track: this.source || null,
        volume: this.volume,
      };
    }
    /** Current playable pool for the active mode. */
    pool() {
      if (this.mode === "all") {
        return this.themes.flatMap((k) => this.tracks[k] || []);
      }
      return this.tracks[this.mode] || [];
    }
    /** Resolve the mode to play for the current world state. */
    computeMode(state) {
      if (!this.thematic) return "all";
      var base = modeFor(state);
      if (this.themes.includes(base)) return base;
      return "all";
    }
    sync(state, { enabled = false, volume = 0.35, thematic = true, themes = null } = {}) {
      this.thematic = !!thematic;
      if (themes) this.themes = themes.filter((k) => this.tracks[k]);
      var mode = this.computeMode(state);
      var changed = mode !== this.mode;
      this.active = !!state;
      this.enabled = !!enabled;
      this.volume = Number.isFinite(volume)
        ? Math.min(1, Math.max(0, volume))
        : 0.35;
      this.audio.volume = this.volume;
      this.mode = mode;
      if (!this.index[this.mode]) this.index[this.mode] = 0;
      if (!this.active || !this.enabled) {
        this.stop();
        return;
      }
      if (changed) {
        this.generation++;
        this.audio.pause();
        this.source = null;
        this.failed.clear();
      }
      if (!this.source) this.play();
    }
    stop() {
      this.generation++;
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.source = null;
      this.failed.clear();
      this.emit("off");
    }
    async play() {
      if (!this.active || !this.enabled) return;
      var pool = this.pool();
      if (!pool.length) {
        this.emit("unavailable");
        return;
      }
      var source =
        this.mode === "all"
          ? pool[Math.floor(Math.random() * pool.length)]
          : pool[this.index[this.mode] % pool.length];
      if (!source) {
        this.emit("unavailable");
        return;
      }
      var generation = ++this.generation;
      if (this.source !== source) {
        this.source = source;
        this.audio.src = source;
      }
      this.emit("loading");
      try {
        await this.audio.play();
        if (generation === this.generation) this.emit("playing");
      } catch (error) {
        if (generation !== this.generation) return;
        if (error.name === "NotAllowedError") this.emit("blocked");
        else if (error.name !== "AbortError") this.fail();
      }
    }
    resume() {
      if (
        !this.active ||
        !this.enabled ||
        !["blocked", "unavailable"].includes(this.status)
      )
        return;
      this.failed.clear();
      if (this.status === "unavailable") this.source = null;
      this.play();
    }
    next() {
      if (!this.active || !this.enabled || this.status === "unavailable")
        return;
      if (this.mode === "all") {
        this.source = null;
        this.play();
        return;
      }
      var pool = this.pool();
      if (!pool.length) {
        this.emit("unavailable");
        return;
      }
      this.index[this.mode] = (this.index[this.mode] + 1) % pool.length;
      this.failed.clear();
      this.source = null;
      this.play();
    }
    fail() {
      if (
        !this.active ||
        !this.enabled ||
        !this.source ||
        this.failed.has(this.source)
      )
        return;
      this.failed.add(this.source);
      var pool = this.pool();
      if (!pool.length || this.failed.size >= pool.length) {
        this.emit("unavailable");
        return;
      }
      if (this.mode === "all") {
        this.source = null;
        this.play();
        return;
      }
      this.index[this.mode] = (this.index[this.mode] + 1) % pool.length;
      this.source = null;
      this.play();
    }
  }
var exported = { Music, modeFor };
  if (typeof module !== "undefined" && module.exports)
    module.exports = exported;
  else root.EmpiresMusic = exported;
})(globalThis);

