<<<<<<< HEAD
"use strict";
/**
 * WarAnimator - Canvas-based battle animation engine for war Attack/Defend.
 * 100% client-side, zero server load. Runs stage state machine over ~8s.
 *
 * Icon scaling ratios:
 *   soldiers / 1,000,000 | tanks / 10,000 | aircraft / 1,000 |
 *   ships / 250 | missiles / 10 | nukes / 1 | spies / 10
 * Min 1 icon per type if raw > 0.
 */
class WarAnimator {
  constructor(canvasEl, war, state, myNationId) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext("2d");
    this.war = war;
    this.state = state;
    this.myNationId = myNationId;
    this.sides = war.sides || { attacker: [war.attacker], defender: [war.defender] };

    this.width = canvasEl.clientWidth || 800;
    this.height = canvasEl.clientHeight || 400;
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    this.sprites = [];
    this.damageTexts = [];
    this.explosions = [];
    this.stage = "deploy";
    this.stageStart = 0;
    this.startTime = 0;
    this.raf = null;
    this.running = false;
    this.destroyed = false;

    this.images = {};
    this.imagePromises = [];

    this.ICON_DIVISORS = {
      soldiers: 1_000_000,
      tanks: 10_000,
      aircraft: 1_000,
      ships: 250,
      missiles: 10,
      nukes: 1,
      spies: 10,
    };

    this.STAGE_DURATIONS = {
      deploy: 800,
      approach: 1200,
      brawl: 1500,
      parry: 1500,
      damage: 1000,
      weapons: 1000,
      aftermath: 1000,
    };

    this._loadImages();
  }

  _loadImages() {
    const types = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes", "spies"];
    const variants = ["", "-injured", "-blocked", "-hit"];
    for (const type of types) {
      for (const variant of variants) {
        const key = type + variant;
        let src = null;
        if (variant === "") {
          src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", type) : null;
          if (!src && type === "spies") src = "assets/images/Military/spy.png";
        } else if (variant === "-injured") {
          src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "injured-soldiers") : null;
          if (!src) src = "assets/images/Military/injured-soldiers.png";
        } else if (variant === "-blocked") {
          src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "blocked-bombs") : null;
          if (!src) src = "assets/images/Military/blocked-bombs.png";
        } else if (variant === "-hit") {
          src = type === "nukes"
            ? (window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "hit-nuke") : null) || "assets/images/Military/hit-nuke.png"
            : (window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "hit-missile") : null) || "assets/images/Military/hit-missile.png";
        }
        if (src) {
          this.imagePromises.push(
            new Promise((resolve) => {
              const img = new Image();
              img.onload = () => { this.images[key] = img; resolve(); };
              img.onerror = () => resolve();
              img.src = src;
            })
          );
        }
      }
    }
    // Also load war/explosion assets
    const extra = ["war", "casualties", "warning-bomb"];
    for (const key of extra) {
      let src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", key) : null;
      if (!src) src = `assets/images/Military/${key}.png`;
      this.imagePromises.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { this.images[key] = img; resolve(); };
          img.onerror = () => resolve();
          img.src = src;
        })
      );
    }
  }

  async playBattle(battleResult) {
    if (!battleResult) return;
    this.battleResult = battleResult;
    await Promise.all(this.imagePromises);
    if (this.destroyed) return;
    this.startTime = performance.now();
    this.stageStart = this.startTime;
    this.running = true;
    this._spawnUnits();
    this._renderLoop();
  }

  _iconCount(type, raw) {
    if (!raw || raw <= 0) return 0;
    const d = this.ICON_DIVISORS[type] || 1;
    return Math.max(1, Math.floor(raw / d));
  }

  _spawnUnits() {
    const br = this.battleResult;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const leftX = 60;
    const rightX = this.width - 60;

    const attackerSide = "attacker";
    const defenderSide = "defender";

    const isCounter = br.counterModeEngaged;
    const engageX = isCounter ? cx : rightX - 40;

    // Spawn attacker units on left
    for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
      const count = this._iconCount(type, br.unitsSent[type] || 0);
      if (count === 0) continue;
      const targetX = isCounter ? engageX - 40 : rightX - 40 - type === "aircraft" ? 0 : 0;
      for (let i = 0; i < count; i++) {
        this.sprites.push({
          type, side: attackerSide, x: leftX, y: cy + (i - count / 2) * 18,
          targetX: engageX + (i - count / 2) * 14, targetY: cy,
          vx: 0, vy: 0, state: "approach", frame: 0,
          zIndex: type === "aircraft" ? 4 : (type === "ships" ? 2 : 3),
          movementStyle: type === "soldiers" ? "bounce" : type === "tanks" ? "roll" : type === "aircraft" ? "fly" : "sail",
          alive: true,
          rowOffset: (i - count / 2) * 14,
        });
      }
    }

    // Spawn defender units on right
    for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
      const count = this._iconCount(type, br.unitsSent[type] || 0);
      // Defender surviving units from their current inventory (not sent)
      const survivingCount = this._iconCount(type, br.unitsSurviving.defender[type] || 0);
      const showCount = Math.max(count, survivingCount);
      if (showCount === 0) continue;
      const targetX = isCounter ? engageX + 40 : leftX + 40;
      for (let i = 0; i < showCount; i++) {
        this.sprites.push({
          type, side: defenderSide, x: rightX, y: cy + (i - showCount / 2) * 18,
          targetX: targetX + (i - showCount / 2) * 14, targetY: cy,
          vx: 0, vy: 0, state: "approach", frame: 0,
          zIndex: type === "aircraft" ? 4 : (type === "ships" ? 2 : 3),
          movementStyle: type === "soldiers" ? "bounce" : type === "tanks" ? "roll" : type === "aircraft" ? "fly" : "sail",
          alive: true,
          rowOffset: (i - showCount / 2) * 14,
        });
      }
    }

    // Spies - sneak behind, only attacker sends spies in this path (battleResult spies.sent = 0 for in-war)
    const spyCount = this._iconCount("spies", br.spies.sent || 0);
    for (let i = 0; i < spyCount; i++) {
      this.sprites.push({
        type: "spies", side: attackerSide, x: leftX, y: cy + 60 + i * 12,
        targetX: rightX, targetY: cy + 60 + i * 12,
        vx: 0, vy: 0, state: "sneak", frame: 0,
        zIndex: 1, movementStyle: "sneak", alive: true,
      });
    }

    // Missiles and nukes as projectiles (not sprites in brawl, handled in weapons stage)
  }

  _elapsed() {
    return performance.now() - this.startTime;
  }

  _stageElapsed() {
    return performance.now() - this.stageStart;
  }

  _nextStage() {
    const stages = ["deploy", "approach", "brawl", "parry", "damage", "weapons", "aftermath"];
    const idx = stages.indexOf(this.stage);
    if (idx < stages.length - 1) {
      this.stage = stages[idx + 1];
      this.stageStart = performance.now();
    } else {
      this.running = false;
    }
  }

  _easeOutQuad(t) { return t * (2 - t); }
  _easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; }

  _updateSprite(sprite) {
    const now = performance.now();
    const t = this._elapsed() / 1000;
    const dx = sprite.targetX - sprite.x;
    const dy = sprite.targetY - sprite.y;

    if (sprite.state === "dead" || sprite.state === "exited") return;

    if (sprite.movementStyle === "bounce") {
      // Soldiers: bounce-walk bobbing
      sprite.frame += 0.25;
      sprite.y = sprite.targetY + Math.sin(t * 12 + sprite.rowOffset) * 6;
      sprite.x += dx * 0.06;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "roll") {
      // Tanks: smooth linear roll with slight rotation
      sprite.frame += 0.15;
      sprite.x += dx * 0.05;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "fly") {
      // Aircraft: curved arc above all ground units
      sprite.frame += 0.2;
      const progress = Math.min(1, this._stageElapsed() / this.STAGE_DURATIONS.approach);
      const arcHeight = -60;
      sprite.y = sprite.targetY + arcHeight * Math.sin(progress * Math.PI);
      sprite.x += dx * 0.08;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "sail") {
      // Ships: sine-wave bobbing below soldiers/tanks
      sprite.frame += 0.18;
      sprite.y = sprite.targetY + Math.sin(t * 8 + sprite.rowOffset) * 4;
      sprite.x += dx * 0.04;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "sneak") {
      // Spies: stealth path behind units
      sprite.frame += 0.12;
      sprite.x += dx * 0.03;
      sprite.y = sprite.targetY + Math.sin(t * 6) * 3;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    }
  }

  _updateParryCycle() {
    // Parry: units back up then re-engage
    const pct = this._stageElapsed() / this.STAGE_DURATIONS.parry;
    const br = this.battleResult;
    const parryCount = br.parryCount || 0;
    if (parryCount === 0) return;

    const cx = this.width / 2;
    const cycle = Math.floor(pct * parryCount) % parryCount;
    const cyclePct = (pct * parryCount) % 1;

    // Backup phase (first half of each cycle)
    const backup = cyclePct < 0.5;
    const offset = backup ? -40 * (1 - cyclePct * 2) : 40 * (cyclePct * 2 - 1);

    for (const s of this.sprites) {
      if (s.type === "missiles" || s.type === "nukes" || s.type === "spies") continue;
      if (s.state === "dead" || s.state === "exited") continue;
      if (s.side === "attacker") {
        s.targetX = cx - 80 + offset + s.rowOffset;
      } else {
        s.targetX = cx + 80 - offset - s.rowOffset;
      }
    }
  }

  _spawnDamageText(side, type, amount) {
    const cx = this.width / 2;
    const x = side === "attacker" ? 100 : this.width - 100;
    const y = 80 + this.damageTexts.length * 24;
    const colors = {
      sent: "#ef4444",
      blocked: "#94a3b8",
      parried: "#f59e0b",
      critical: "#dc2626",
    };
    this.damageTexts.push({
      x, y, text: amount.toLocaleString() + (type === "critical" ? " CRIT" : ""),
      color: colors[type] || colors.sent,
      alpha: 1, life: 0, type, side,
      vy: -1,
    });
  }

  _spawnExplosion(x, y, isNuke) {
    this.explosions.push({
      x, y, radius: 0, maxRadius: isNuke ? 90 : 50, alpha: 1, life: 0,
      maxLife: isNuke ? 600 : 400,
    });
  }

  _updateDamageTexts(dt) {
    for (const dt2 of this.damageTexts) {
      dt2.life += dt;
      dt2.y += dt2.vy * dt * 0.05;
      dt2.alpha = Math.max(0, 1 - dt2.life / 1200);
    }
    this.damageTexts = this.damageTexts.filter((d) => d.alpha > 0);
  }

  _updateExplosions(dt) {
    for (const ex of this.explosions) {
      ex.life += dt;
      const pct = ex.life / ex.maxLife;
      ex.radius = ex.maxRadius * Math.min(1, pct * 2);
      ex.alpha = Math.max(0, 1 - pct);
    }
    this.explosions = this.explosions.filter((e) => e.alpha > 0);
  }

  _drawSprite(s) {
    const imgKey = s.type;
    const img = this.images[imgKey];
    if (!img) return;

    const size = s.type === "soldiers" ? 24 : s.type === "tanks" ? 32 : s.type === "aircraft" ? 28 : s.type === "ships" ? 30 : s.type === "spies" ? 20 : 20;
    const half = size / 2;

    this.ctx.save();
    this.ctx.globalAlpha = s.alive ? 1 : 0.4;
    this.ctx.translate(s.x, s.y);

    if (s.movementStyle === "roll") {
      this.ctx.rotate((s.frame * 0.3) % (Math.PI * 2));
    }

    if (s.side === "defender") {
      this.ctx.scale(-1, 1);
      this.ctx.translate(-size, 0);
    }

    if (s.state === "dead") {
      const injuredImg = this.images[s.type + "-injured"];
      if (injuredImg) {
        this.ctx.drawImage(injuredImg, -half, -half, size, size);
      } else {
        this.ctx.drawImage(img, -half, -half, size, size);
      }
    } else {
      this.ctx.drawImage(img, -half, -half, size, size);
    }

    this.ctx.restore();
  }

  _drawDamageTexts() {
    for (const d of this.damageTexts) {
      this.ctx.save();
      this.ctx.globalAlpha = d.alpha;
      this.ctx.fillStyle = d.color;
      this.ctx.font = "bold 16px sans-serif";
      this.ctx.textAlign = "center";
      this.ctx.fillText(d.text, d.x, d.y);
      this.ctx.restore();
    }
  }

  _drawExplosions() {
    for (const e of this.explosions) {
      this.ctx.save();
      this.ctx.globalAlpha = e.alpha;
      this.ctx.fillStyle = e.maxRadius > 70 ? "#ff4500" : "#ff6b35";
      this.ctx.beginPath();
      this.ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      // Outer glow
      this.ctx.strokeStyle = "rgba(255, 140, 0, " + e.alpha * 0.5 + ")";
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(e.x, e.y, e.radius * 1.3, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  _drawBackground() {
    // Sky gradient
    const grad = this.ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, "#1e293b");
    grad.addColorStop(1, "#0f172a");
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Ground line
    this.ctx.fillStyle = "#334155";
    this.ctx.fillRect(0, this.height - 40, this.width, 40);

    // Side markers
    this.ctx.fillStyle = "#ef4444";
    this.ctx.fillRect(20, this.height - 60, 4, 40);
    this.ctx.fillStyle = "#3b82f6";
    this.ctx.fillRect(this.width - 24, this.height - 60, 4, 40);
  }

  _drawWaveLine(y) {
    this.ctx.strokeStyle = "#475569";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    const t = performance.now() / 1000;
    for (let x = 0; x <= this.width; x += 20) {
      const waveY = y + Math.sin(t * 4 + x * 0.05) * 3;
      if (x === 0) this.ctx.moveTo(x, waveY);
      else this.ctx.lineTo(x, waveY);
    }
    this.ctx.stroke();
  }

  _render() {
    if (!this.running || this.destroyed) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this._drawBackground();

    const dt = 16; // approximate frame delta

    // Draw waves behind ships
    this._drawWaveLine(this.height - 50);

    // Sort sprites by zIndex then y
    const ordered = [...this.sprites].sort((a, b) => a.zIndex - b.zIndex || a.y - b.y);

    for (const s of ordered) {
      if (s.state === "exited") continue;
      this._drawSprite(s);
    }

    this._drawExplosions();
    this._drawDamageTexts();

    this._update(dt);
  }

  _update(dt) {
    const elapsed = this._elapsed();
    const stageDurations = this.STAGE_DURATIONS;

    // Stage transitions
    if (this.stage !== "aftermath" && elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry + stageDurations.damage + stageDurations.weapons) {
      this.stage = "aftermath";
      this.stageStart = performance.now();
    }

    // Update sprites based on stage
    if (this.stage === "deploy") {
      if (elapsed > stageDurations.deploy) this._nextStage();
      for (const s of this.sprites) this._updateSprite(s);
    } else if (this.stage === "approach") {
      for (const s of this.sprites) this._updateSprite(s);
      if (elapsed > stageDurations.deploy + stageDurations.approach) this._nextStage();
    } else if (this.stage === "brawl") {
      // Units clash - slight jitter
      const t = performance.now() / 1000;
      for (const s of this.sprites) {
        if (s.state === "dead" || s.state === "exited") continue;
        s.x += (Math.random() - 0.5) * 2;
        s.y += (Math.random() - 0.5) * 2;
      }
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl) {
        this._nextStage();
        this._showDamageNumbers();
      }
    } else if (this.stage === "parry") {
      this._updateParryCycle();
      for (const s of this.sprites) this._updateSprite(s);
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry) this._nextStage();
    } else if (this.stage === "damage") {
      for (const s of this.sprites) this._updateSprite(s);
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry + stageDurations.damage) this._nextStage();
    } else if (this.stage === "weapons") {
      this._playWeaponsStage();
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry + stageDurations.damage + stageDurations.weapons) this._nextStage();
    } else if (this.stage === "aftermath") {
      for (const s of this.sprites) {
        if (s.state === "exited") continue;
        s.x += (s.targetX - s.x) * 0.05;
      }
      const totalDur = Object.values(stageDurations).reduce((a, b) => a + b, 0);
      if (elapsed > totalDur) {
        this.running = false;
        this.destroy();
      }
    }

    this._updateDamageTexts(dt);
    this._updateExplosions(dt);

    if (this.running) {
      this.raf = requestAnimationFrame(() => this._render());
    }
  }

  _showDamageNumbers() {
    const br = this.battleResult;
    if (!br) return;

    // Damage sent by attacker over attacker side
    if (br.damageDealt > 0) {
      this._spawnDamageText("attacker", br.criticalHit ? "critical" : "sent", Math.floor(br.damageDealt));
    }
    // Damage blocked/parried
    if (br.damageReceived > 0) {
      this._spawnDamageText("defender", br.parried ? "parried" : "sent", Math.floor(br.damageReceived));
    }
    // Blocked amount
    const blocked = br.damageDealt - Math.floor(br.damageDealt * 0.7); // approximate blocked
    if (blocked > 0) this._spawnDamageText("defender", "blocked", blocked);
  }

  _playWeaponsStage() {
    const br = this.battleResult;
    const cx = this.width / 2;

    // Missiles arc from left to right (or bounce back if blocked)
    const missileSent = br.missiles.sent || 0;
    const missileBlocked = br.missiles.blocked || 0;
    const missileHit = br.missiles.hits || 0;

    if (missileSent > 0) {
      const t = this._stageElapsed() / stageDurations.weapons;
      const arcProgress = Math.min(1, t);
      const missileY = 60 - Math.sin(arcProgress * Math.PI) * 100;

      // Draw missile arcs
      for (let i = 0; i < missileSent; i++) {
        const offset = (i - missileSent / 2) * 30;
        const mx = 100 + arcProgress * (this.width - 200) + offset;
        if (arcProgress < 1) {
          // Draw missile in flight
          const img = this.images["missiles"];
          if (img) {
            this.ctx.save();
            this.ctx.translate(mx, missileY);
            this.ctx.rotate(arcProgress * Math.PI * 0.5);
            this.ctx.drawImage(img, -12, -12, 24, 24);
            this.ctx.restore();
          }
        }
      }

      // Explosions for hits
      if (missileHit > 0 && arcProgress >= 0.8) {
        for (let i = 0; i < missileHit; i++) {
          const exX = this.width - 140 + (i - missileHit / 2) * 40;
          this._spawnExplosion(exX, 100, false);
        }
      }

      // Bounce back for blocked
      if (missileBlocked > 0 && arcProgress >= 0.6) {
        for (let i = 0; i < missileBlocked; i++) {
          const exX = 140 + (i - missileBlocked / 2) * 40;
          this._spawnExplosion(exX, 100, false);
        }
      }
    }

    // Nukes - bigger explosion
    const nukeSent = br.nukes.sent || 0;
    const nukeBlocked = br.nukes.blocked || 0;
    const nukeHit = br.nukes.hits || 0;

    if (nukeSent > 0) {
      const t = this._stageElapsed() / stageDurations.weapons;
      const arcProgress = Math.min(1, t * 1.2);
      const nukeY = 40 - Math.sin(arcProgress * Math.PI) * 120;

      for (let i = 0; i < nukeSent; i++) {
        const mx = 100 + arcProgress * (this.width - 200);
        if (arcProgress < 1) {
          const img = this.images["nukes"];
          if (img) {
            this.ctx.save();
            this.ctx.translate(mx, nukeY);
            this.ctx.drawImage(img, -16, -16, 32, 32);
            this.ctx.restore();
          }
        }
      }

      if (nukeHit > 0 && arcProgress >= 0.7) {
        this._spawnExplosion(cx, 80, true);
      }
      if (nukeBlocked > 0 && arcProgress >= 0.5) {
        this._spawnExplosion(150, 80, false);
      }
    }
  }

  _renderLoop() {
    if (!this.running || this.destroyed) return;
    this._render();
  }

  destroy() {
    this.running = false;
    this.destroyed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.canvas.style.display = "none";
  }
}

if (typeof window !== "undefined") {
  window.WarAnimator = WarAnimator;
}
=======
"use strict";
/**
 * WarAnimator - Canvas-based battle animation engine for war Attack/Defend.
 * 100% client-side, zero server load. Runs stage state machine over ~8s.
 *
 * Icon scaling ratios:
 *   soldiers / 1,000,000 | tanks / 10,000 | aircraft / 1,000 |
 *   ships / 250 | missiles / 10 | nukes / 1 | spies / 10
 * Min 1 icon per type if raw > 0.
 */
class WarAnimator {
  constructor(canvasEl, war, state, myNationId) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext("2d");
    this.war = war;
    this.state = state;
    this.myNationId = myNationId;
    this.sides = war.sides || { attacker: [war.attacker], defender: [war.defender] };

    this.width = canvasEl.clientWidth || 800;
    this.height = canvasEl.clientHeight || 400;
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    this.sprites = [];
    this.damageTexts = [];
    this.explosions = [];
    this.stage = "deploy";
    this.stageStart = 0;
    this.startTime = 0;
    this.raf = null;
    this.running = false;
    this.destroyed = false;

    this.images = {};
    this.imagePromises = [];

    this.ICON_DIVISORS = {
      soldiers: 1_000_000,
      tanks: 10_000,
      aircraft: 1_000,
      ships: 250,
      missiles: 10,
      nukes: 1,
      spies: 10,
    };

    this.STAGE_DURATIONS = {
      deploy: 800,
      approach: 1200,
      brawl: 1500,
      parry: 1500,
      damage: 1000,
      weapons: 1000,
      aftermath: 1000,
    };

    this._loadImages();
  }

  _loadImages() {
    const types = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes", "spies"];
    const variants = ["", "-injured", "-blocked", "-hit"];
    for (const type of types) {
      for (const variant of variants) {
        const key = type + variant;
        let src = null;
        if (variant === "") {
          src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", type) : null;
          if (!src && type === "spies") src = "assets/images/Military/spy.png";
        } else if (variant === "-injured") {
          src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "injured-soldiers") : null;
          if (!src) src = "assets/images/Military/injured-soldiers.png";
        } else if (variant === "-blocked") {
          src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "blocked-bombs") : null;
          if (!src) src = "assets/images/Military/blocked-bombs.png";
        } else if (variant === "-hit") {
          src = type === "nukes"
            ? (window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "hit-nuke") : null) || "assets/images/Military/hit-nuke.png"
            : (window.EmpiresAssets ? window.EmpiresAssets.icon("Military", "hit-missile") : null) || "assets/images/Military/hit-missile.png";
        }
        if (src) {
          this.imagePromises.push(
            new Promise((resolve) => {
              const img = new Image();
              img.onload = () => { this.images[key] = img; resolve(); };
              img.onerror = () => resolve();
              img.src = src;
            })
          );
        }
      }
    }
    // Also load war/explosion assets
    const extra = ["war", "casualties", "warning-bomb"];
    for (const key of extra) {
      let src = window.EmpiresAssets ? window.EmpiresAssets.icon("Military", key) : null;
      if (!src) src = `assets/images/Military/${key}.png`;
      this.imagePromises.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { this.images[key] = img; resolve(); };
          img.onerror = () => resolve();
          img.src = src;
        })
      );
    }
  }

  async playBattle(battleResult) {
    if (!battleResult) return;
    this.battleResult = battleResult;
    await Promise.all(this.imagePromises);
    if (this.destroyed) return;
    this.startTime = performance.now();
    this.stageStart = this.startTime;
    this.running = true;
    this._spawnUnits();
    this._renderLoop();
  }

  _iconCount(type, raw) {
    if (!raw || raw <= 0) return 0;
    const d = this.ICON_DIVISORS[type] || 1;
    return Math.max(1, Math.floor(raw / d));
  }

  _spawnUnits() {
    const br = this.battleResult;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const leftX = 60;
    const rightX = this.width - 60;

    const attackerSide = "attacker";
    const defenderSide = "defender";

    const isCounter = br.counterModeEngaged;
    const engageX = isCounter ? cx : rightX - 40;

    // Spawn attacker units on left
    for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
      const count = this._iconCount(type, br.unitsSent[type] || 0);
      if (count === 0) continue;
      const targetX = isCounter ? engageX - 40 : rightX - 40 - type === "aircraft" ? 0 : 0;
      for (let i = 0; i < count; i++) {
        this.sprites.push({
          type, side: attackerSide, x: leftX, y: cy + (i - count / 2) * 18,
          targetX: engageX + (i - count / 2) * 14, targetY: cy,
          vx: 0, vy: 0, state: "approach", frame: 0,
          zIndex: type === "aircraft" ? 4 : (type === "ships" ? 2 : 3),
          movementStyle: type === "soldiers" ? "bounce" : type === "tanks" ? "roll" : type === "aircraft" ? "fly" : "sail",
          alive: true,
          rowOffset: (i - count / 2) * 14,
        });
      }
    }

    // Spawn defender units on right
    for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
      const count = this._iconCount(type, br.unitsSent[type] || 0);
      // Defender surviving units from their current inventory (not sent)
      const survivingCount = this._iconCount(type, br.unitsSurviving.defender[type] || 0);
      const showCount = Math.max(count, survivingCount);
      if (showCount === 0) continue;
      const targetX = isCounter ? engageX + 40 : leftX + 40;
      for (let i = 0; i < showCount; i++) {
        this.sprites.push({
          type, side: defenderSide, x: rightX, y: cy + (i - showCount / 2) * 18,
          targetX: targetX + (i - showCount / 2) * 14, targetY: cy,
          vx: 0, vy: 0, state: "approach", frame: 0,
          zIndex: type === "aircraft" ? 4 : (type === "ships" ? 2 : 3),
          movementStyle: type === "soldiers" ? "bounce" : type === "tanks" ? "roll" : type === "aircraft" ? "fly" : "sail",
          alive: true,
          rowOffset: (i - showCount / 2) * 14,
        });
      }
    }

    // Spies - sneak behind, only attacker sends spies in this path (battleResult spies.sent = 0 for in-war)
    const spyCount = this._iconCount("spies", br.spies.sent || 0);
    for (let i = 0; i < spyCount; i++) {
      this.sprites.push({
        type: "spies", side: attackerSide, x: leftX, y: cy + 60 + i * 12,
        targetX: rightX, targetY: cy + 60 + i * 12,
        vx: 0, vy: 0, state: "sneak", frame: 0,
        zIndex: 1, movementStyle: "sneak", alive: true,
      });
    }

    // Missiles and nukes as projectiles (not sprites in brawl, handled in weapons stage)
  }

  _elapsed() {
    return performance.now() - this.startTime;
  }

  _stageElapsed() {
    return performance.now() - this.stageStart;
  }

  _nextStage() {
    const stages = ["deploy", "approach", "brawl", "parry", "damage", "weapons", "aftermath"];
    const idx = stages.indexOf(this.stage);
    if (idx < stages.length - 1) {
      this.stage = stages[idx + 1];
      this.stageStart = performance.now();
    } else {
      this.running = false;
    }
  }

  _easeOutQuad(t) { return t * (2 - t); }
  _easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; }

  _updateSprite(sprite) {
    const now = performance.now();
    const t = this._elapsed() / 1000;
    const dx = sprite.targetX - sprite.x;
    const dy = sprite.targetY - sprite.y;

    if (sprite.state === "dead" || sprite.state === "exited") return;

    if (sprite.movementStyle === "bounce") {
      // Soldiers: bounce-walk bobbing
      sprite.frame += 0.25;
      sprite.y = sprite.targetY + Math.sin(t * 12 + sprite.rowOffset) * 6;
      sprite.x += dx * 0.06;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "roll") {
      // Tanks: smooth linear roll with slight rotation
      sprite.frame += 0.15;
      sprite.x += dx * 0.05;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "fly") {
      // Aircraft: curved arc above all ground units
      sprite.frame += 0.2;
      const progress = Math.min(1, this._stageElapsed() / this.STAGE_DURATIONS.approach);
      const arcHeight = -60;
      sprite.y = sprite.targetY + arcHeight * Math.sin(progress * Math.PI);
      sprite.x += dx * 0.08;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "sail") {
      // Ships: sine-wave bobbing below soldiers/tanks
      sprite.frame += 0.18;
      sprite.y = sprite.targetY + Math.sin(t * 8 + sprite.rowOffset) * 4;
      sprite.x += dx * 0.04;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    } else if (sprite.movementStyle === "sneak") {
      // Spies: stealth path behind units
      sprite.frame += 0.12;
      sprite.x += dx * 0.03;
      sprite.y = sprite.targetY + Math.sin(t * 6) * 3;
      if (Math.abs(dx) < 2) sprite.x = sprite.targetX;
    }
  }

  _updateParryCycle() {
    // Parry: units back up then re-engage
    const pct = this._stageElapsed() / this.STAGE_DURATIONS.parry;
    const br = this.battleResult;
    const parryCount = br.parryCount || 0;
    if (parryCount === 0) return;

    const cx = this.width / 2;
    const cycle = Math.floor(pct * parryCount) % parryCount;
    const cyclePct = (pct * parryCount) % 1;

    // Backup phase (first half of each cycle)
    const backup = cyclePct < 0.5;
    const offset = backup ? -40 * (1 - cyclePct * 2) : 40 * (cyclePct * 2 - 1);

    for (const s of this.sprites) {
      if (s.type === "missiles" || s.type === "nukes" || s.type === "spies") continue;
      if (s.state === "dead" || s.state === "exited") continue;
      if (s.side === "attacker") {
        s.targetX = cx - 80 + offset + s.rowOffset;
      } else {
        s.targetX = cx + 80 - offset - s.rowOffset;
      }
    }
  }

  _spawnDamageText(side, type, amount) {
    const cx = this.width / 2;
    const x = side === "attacker" ? 100 : this.width - 100;
    const y = 80 + this.damageTexts.length * 24;
    const colors = {
      sent: "#ef4444",
      blocked: "#94a3b8",
      parried: "#f59e0b",
      critical: "#dc2626",
    };
    this.damageTexts.push({
      x, y, text: amount.toLocaleString() + (type === "critical" ? " CRIT" : ""),
      color: colors[type] || colors.sent,
      alpha: 1, life: 0, type, side,
      vy: -1,
    });
  }

  _spawnExplosion(x, y, isNuke) {
    this.explosions.push({
      x, y, radius: 0, maxRadius: isNuke ? 90 : 50, alpha: 1, life: 0,
      maxLife: isNuke ? 600 : 400,
    });
  }

  _updateDamageTexts(dt) {
    for (const dt2 of this.damageTexts) {
      dt2.life += dt;
      dt2.y += dt2.vy * dt * 0.05;
      dt2.alpha = Math.max(0, 1 - dt2.life / 1200);
    }
    this.damageTexts = this.damageTexts.filter((d) => d.alpha > 0);
  }

  _updateExplosions(dt) {
    for (const ex of this.explosions) {
      ex.life += dt;
      const pct = ex.life / ex.maxLife;
      ex.radius = ex.maxRadius * Math.min(1, pct * 2);
      ex.alpha = Math.max(0, 1 - pct);
    }
    this.explosions = this.explosions.filter((e) => e.alpha > 0);
  }

  _drawSprite(s) {
    const imgKey = s.type;
    const img = this.images[imgKey];
    if (!img) return;

    const size = s.type === "soldiers" ? 24 : s.type === "tanks" ? 32 : s.type === "aircraft" ? 28 : s.type === "ships" ? 30 : s.type === "spies" ? 20 : 20;
    const half = size / 2;

    this.ctx.save();
    this.ctx.globalAlpha = s.alive ? 1 : 0.4;
    this.ctx.translate(s.x, s.y);

    if (s.movementStyle === "roll") {
      this.ctx.rotate((s.frame * 0.3) % (Math.PI * 2));
    }

    if (s.side === "defender") {
      this.ctx.scale(-1, 1);
      this.ctx.translate(-size, 0);
    }

    if (s.state === "dead") {
      const injuredImg = this.images[s.type + "-injured"];
      if (injuredImg) {
        this.ctx.drawImage(injuredImg, -half, -half, size, size);
      } else {
        this.ctx.drawImage(img, -half, -half, size, size);
      }
    } else {
      this.ctx.drawImage(img, -half, -half, size, size);
    }

    this.ctx.restore();
  }

  _drawDamageTexts() {
    for (const d of this.damageTexts) {
      this.ctx.save();
      this.ctx.globalAlpha = d.alpha;
      this.ctx.fillStyle = d.color;
      this.ctx.font = "bold 16px sans-serif";
      this.ctx.textAlign = "center";
      this.ctx.fillText(d.text, d.x, d.y);
      this.ctx.restore();
    }
  }

  _drawExplosions() {
    for (const e of this.explosions) {
      this.ctx.save();
      this.ctx.globalAlpha = e.alpha;
      this.ctx.fillStyle = e.maxRadius > 70 ? "#ff4500" : "#ff6b35";
      this.ctx.beginPath();
      this.ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      this.ctx.fill();
      // Outer glow
      this.ctx.strokeStyle = "rgba(255, 140, 0, " + e.alpha * 0.5 + ")";
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(e.x, e.y, e.radius * 1.3, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  _drawBackground() {
    // Sky gradient
    const grad = this.ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, "#1e293b");
    grad.addColorStop(1, "#0f172a");
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Ground line
    this.ctx.fillStyle = "#334155";
    this.ctx.fillRect(0, this.height - 40, this.width, 40);

    // Side markers
    this.ctx.fillStyle = "#ef4444";
    this.ctx.fillRect(20, this.height - 60, 4, 40);
    this.ctx.fillStyle = "#3b82f6";
    this.ctx.fillRect(this.width - 24, this.height - 60, 4, 40);
  }

  _drawWaveLine(y) {
    this.ctx.strokeStyle = "#475569";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    const t = performance.now() / 1000;
    for (let x = 0; x <= this.width; x += 20) {
      const waveY = y + Math.sin(t * 4 + x * 0.05) * 3;
      if (x === 0) this.ctx.moveTo(x, waveY);
      else this.ctx.lineTo(x, waveY);
    }
    this.ctx.stroke();
  }

  _render() {
    if (!this.running || this.destroyed) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this._drawBackground();

    const dt = 16; // approximate frame delta

    // Draw waves behind ships
    this._drawWaveLine(this.height - 50);

    // Sort sprites by zIndex then y
    const ordered = [...this.sprites].sort((a, b) => a.zIndex - b.zIndex || a.y - b.y);

    for (const s of ordered) {
      if (s.state === "exited") continue;
      this._drawSprite(s);
    }

    this._drawExplosions();
    this._drawDamageTexts();

    this._update(dt);
  }

  _update(dt) {
    const elapsed = this._elapsed();
    const stageDurations = this.STAGE_DURATIONS;

    // Stage transitions
    if (this.stage !== "aftermath" && elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry + stageDurations.damage + stageDurations.weapons) {
      this.stage = "aftermath";
      this.stageStart = performance.now();
    }

    // Update sprites based on stage
    if (this.stage === "deploy") {
      if (elapsed > stageDurations.deploy) this._nextStage();
      for (const s of this.sprites) this._updateSprite(s);
    } else if (this.stage === "approach") {
      for (const s of this.sprites) this._updateSprite(s);
      if (elapsed > stageDurations.deploy + stageDurations.approach) this._nextStage();
    } else if (this.stage === "brawl") {
      // Units clash - slight jitter
      const t = performance.now() / 1000;
      for (const s of this.sprites) {
        if (s.state === "dead" || s.state === "exited") continue;
        s.x += (Math.random() - 0.5) * 2;
        s.y += (Math.random() - 0.5) * 2;
      }
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl) {
        this._nextStage();
        this._showDamageNumbers();
      }
    } else if (this.stage === "parry") {
      this._updateParryCycle();
      for (const s of this.sprites) this._updateSprite(s);
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry) this._nextStage();
    } else if (this.stage === "damage") {
      for (const s of this.sprites) this._updateSprite(s);
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry + stageDurations.damage) this._nextStage();
    } else if (this.stage === "weapons") {
      this._playWeaponsStage();
      if (elapsed > stageDurations.deploy + stageDurations.approach + stageDurations.brawl + stageDurations.parry + stageDurations.damage + stageDurations.weapons) this._nextStage();
    } else if (this.stage === "aftermath") {
      for (const s of this.sprites) {
        if (s.state === "exited") continue;
        s.x += (s.targetX - s.x) * 0.05;
      }
      const totalDur = Object.values(stageDurations).reduce((a, b) => a + b, 0);
      if (elapsed > totalDur) {
        this.running = false;
        this.destroy();
      }
    }

    this._updateDamageTexts(dt);
    this._updateExplosions(dt);

    if (this.running) {
      this.raf = requestAnimationFrame(() => this._render());
    }
  }

  _showDamageNumbers() {
    const br = this.battleResult;
    if (!br) return;

    // Damage sent by attacker over attacker side
    if (br.damageDealt > 0) {
      this._spawnDamageText("attacker", br.criticalHit ? "critical" : "sent", Math.floor(br.damageDealt));
    }
    // Damage blocked/parried
    if (br.damageReceived > 0) {
      this._spawnDamageText("defender", br.parried ? "parried" : "sent", Math.floor(br.damageReceived));
    }
    // Blocked amount
    const blocked = br.damageDealt - Math.floor(br.damageDealt * 0.7); // approximate blocked
    if (blocked > 0) this._spawnDamageText("defender", "blocked", blocked);
  }

  _playWeaponsStage() {
    const br = this.battleResult;
    const cx = this.width / 2;

    // Missiles arc from left to right (or bounce back if blocked)
    const missileSent = br.missiles.sent || 0;
    const missileBlocked = br.missiles.blocked || 0;
    const missileHit = br.missiles.hits || 0;

    if (missileSent > 0) {
      const t = this._stageElapsed() / stageDurations.weapons;
      const arcProgress = Math.min(1, t);
      const missileY = 60 - Math.sin(arcProgress * Math.PI) * 100;

      // Draw missile arcs
      for (let i = 0; i < missileSent; i++) {
        const offset = (i - missileSent / 2) * 30;
        const mx = 100 + arcProgress * (this.width - 200) + offset;
        if (arcProgress < 1) {
          // Draw missile in flight
          const img = this.images["missiles"];
          if (img) {
            this.ctx.save();
            this.ctx.translate(mx, missileY);
            this.ctx.rotate(arcProgress * Math.PI * 0.5);
            this.ctx.drawImage(img, -12, -12, 24, 24);
            this.ctx.restore();
          }
        }
      }

      // Explosions for hits
      if (missileHit > 0 && arcProgress >= 0.8) {
        for (let i = 0; i < missileHit; i++) {
          const exX = this.width - 140 + (i - missileHit / 2) * 40;
          this._spawnExplosion(exX, 100, false);
        }
      }

      // Bounce back for blocked
      if (missileBlocked > 0 && arcProgress >= 0.6) {
        for (let i = 0; i < missileBlocked; i++) {
          const exX = 140 + (i - missileBlocked / 2) * 40;
          this._spawnExplosion(exX, 100, false);
        }
      }
    }

    // Nukes - bigger explosion
    const nukeSent = br.nukes.sent || 0;
    const nukeBlocked = br.nukes.blocked || 0;
    const nukeHit = br.nukes.hits || 0;

    if (nukeSent > 0) {
      const t = this._stageElapsed() / stageDurations.weapons;
      const arcProgress = Math.min(1, t * 1.2);
      const nukeY = 40 - Math.sin(arcProgress * Math.PI) * 120;

      for (let i = 0; i < nukeSent; i++) {
        const mx = 100 + arcProgress * (this.width - 200);
        if (arcProgress < 1) {
          const img = this.images["nukes"];
          if (img) {
            this.ctx.save();
            this.ctx.translate(mx, nukeY);
            this.ctx.drawImage(img, -16, -16, 32, 32);
            this.ctx.restore();
          }
        }
      }

      if (nukeHit > 0 && arcProgress >= 0.7) {
        this._spawnExplosion(cx, 80, true);
      }
      if (nukeBlocked > 0 && arcProgress >= 0.5) {
        this._spawnExplosion(150, 80, false);
      }
    }
  }

  _renderLoop() {
    if (!this.running || this.destroyed) return;
    this._render();
  }

  destroy() {
    this.running = false;
    this.destroyed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.canvas.style.display = "none";
  }
}

if (typeof window !== "undefined") {
  window.WarAnimator = WarAnimator;
}
>>>>>>> origin/main
