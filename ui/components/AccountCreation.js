"use strict";
/**
 * AccountCreation.js — Unified Authentication & Nation Creation System
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * All nation-setup fields (government, religion, color, currency, pet, food,
 * water, nation name) are REQUIRED before the account is created — they are
 * part of the same form, not a secondary "Your new nation" card.
 *
 * Government & Religion → custom icon-dropdown with real boosts/penalties shown
 * Color (Faction)       → custom icon-dropdown with swatch preview
 * Pet / Food / Water    → custom icon-dropdown with image preview
 * Currency              → custom icon-dropdown that correctly determines the
 *                         nation currency and shows the live symbol/abbreviation
 */

/* ─────────────────────────────────────────────────────────────────────────
   STATIC DATA
   ───────────────────────────────────────────────────────────────────────── */

var PET_ICONS = [
  'Axolotl','Anteater','Ant','Alligator','Badger','Bat','Beaver','Bee','Beetle','Bison',
  'BlueTang','Camel','Cardinal','Cat','Centipede','Cheetah','Chicken','Clownfish','Cow','Crab',
  'Crow','Deer','Dog','Dolphin','Duck','Eagle','Elephant','Emu','Firefly','Fox',
  'Frog','Giraffe','Goat','Goose','Gorilla','Grizzly','Hamster','Hedgehog','Hippo','Horse',
  'Hummingbird','Iguana','Jellyfish','Jaguar','Kangaroo','Kiwi','Koala','Lemur','Ladybug','Mantis',
  'Monkey','Mouse','Octopus','Orangutan','Orca','Ostrich','Otter','Owl','Panda','Parrot',
  'Peacock','Pelican','Penguin','Pig','Pigeon','Platypus','PolarBear','Pufferfish','Rabbit','Raccoon',
  'Ram','Rat','RedPanda','Reindeer','Rhino','Salmon','Scorpion','Seahorse','Seal','Shark',
  'Sheep','Shrimp','Skunk','Sloth','Snail','Snake','Spider','Squirrel','Starfish','Stingray',
  'SugarGlider','Tiger','Toucan','Turkey','Turtle','Walrus','Whale','Wolf','Yak','Zebra'
];

var FOOD_KEYS  = ['pizza','steak','cake','cookie','burger','donut','hotdog','ramen','salad','sushi','taco'];
var WATER_KEYS = ['water','beer','coffee','juice','milk','milkshake','smoothie','soda','wine','liquor','energy-drink'];
var PET_DEFAULT = 'none';

/* Currency type descriptions shown during account creation */
var CURRENCY_DESCRIPTIONS = {
  epoch:   "Epoch (EPC) — The original reserve currency. Neutral, widely accepted, low volatility.",
  imperium:"Imperium (IMP) — Military-industrial currency. Favored by wartime economies; higher risk, higher reward.",
  accord:  "Accord (ACC) — Diplomatic trade currency. Stable rates, popular with peaceful trading nations.",
  tally:   "Tally (TLY) — Resource-backed currency. Value tracks global commodity circulation.",
  aegis:   "Aegis (AGS) — Security-focused currency. Used by nations with strong defensive postures.",
  demesne: "Demesne (DEM) — Land and infrastructure currency. Tied to territorial expansion and building.",
};

/* Dominance warning threshold: if >=75% of nations use one currency, its rate decays 15% every 3 turns */
var CURRENCY_DOMINANCE_WARNING = "⚠️ Dominance penalty: when 75%+ of nations use one currency, its rate decays 15% every 3 turns. Diversify to keep rates stable.";

/* ─────────────────────────────────────────────────────────────────────────
   HELPERS
   ───────────────────────────────────────────────────────────────────────── */

var esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[c]);

var human = (v) =>
  String(v).replace(/([a-z])([A-Z])/g,"$1 $2").replace(/_/g," ")
            .replace(/^./,(c)=>c.toUpperCase());

var assetIcon = (group, key) => {
  var src = (window.EmpiresAssets && window.EmpiresAssets.icon
    ? window.EmpiresAssets.icon(group, key) : null) || "";
  return esc(src);
};

/* Format a bonus/penalty object into human-readable lines.
   Each entry is: { label, value, type } where type = 'boost' | 'penalty' */
function formatEffects(bonuses, penalties) {
  var LABEL_MAP = {
    // Core economy / population
    'gdp':                              'GDP',
    'happiness':                        'Happiness',
    'stability':                        'Stability',
    'populationGrowth':                 'Population Growth',
    'taxableIncome':                    'Taxable Income',
    // Research & technology
    'tech':                             'Research Speed',
    'researchCost':                     'Research Cost',
    'techCost':                         'Technology Cost',
    // Military
    'militaryStrength':                 'Military Strength',
    'militaryUpkeep':                   'Military Upkeep',
    'militaryMorale':                   'Military Morale',
    // Land & infrastructure
    'landCost':                         'Land Cost',
    'landUpkeep':                       'Land Upkeep',
    'infraCost':                        'Infrastructure Cost',
    'infraUpkeep':                      'Infrastructure Upkeep',
    // Buildings
    'improvementCost':                  'Improvement Cost',
    'improvementUpkeep':                'Improvement Upkeep',
    'projectUpkeep':                    'Project Upkeep',
    // Environment / social
    'pollution':                        'Pollution',
    'crime':                            'Crime Rate',
    'disease':                          'Disease Rate',
    // Legacy / dotted paths kept for safety
    'infra':                            'Infrastructure',
    'militaryBudget':                   'Military Budget',
    'nationStats.taxEfficiency':        'Tax Efficiency',
    'nationStats.militaryMorale':       'Military Morale',
    'nationStats.environment':          'Environment',
    'nationStats.disease':              'Disease Rate',
    'nationStats.crime':                'Crime Rate',
    'nationStats.pollution':            'Pollution',
    'nationStats.populationEfficiency': 'Population Efficiency',
    'nationStats.literacy':             'Literacy',
    'buildingUpkeep.improvements':      'Improvement Upkeep',
    'buildingUpkeep.projects':          'Project Upkeep',
  };
  /* Keys where a higher value is bad — a bonus reduces them, a penalty raises them.
     Covers both "cost" keys (bonus = cheaper) and "upkeep" keys and negative stats. */
  var BAD = new Set([
    'researchCost','techCost',
    'militaryUpkeep',
    'landCost','landUpkeep',
    'infraCost','infraUpkeep',
    'improvementCost','improvementUpkeep','projectUpkeep',
    'pollution','crime','disease',
    'nationStats.pollution','nationStats.disease','nationStats.crime',
    'buildingUpkeep.improvements','buildingUpkeep.projects',
  ]);
  var lines = [];
  for (var [k, v] of Object.entries(bonuses || {})) {
    var lbl = LABEL_MAP[k] || k;
    var isBad = BAD.has(k);
    /* For bad metrics a bonus value is a fraction (e.g. 0.15 = -15%).
       For good metrics a bonus value is additive (e.g. 0.10 = +10%). */
    var pct = Math.round(v * 100);
    lines.push({ label: lbl, text: (isBad ? '-' : '+') + pct + '%', type: 'boost' });
  }
  for (var [k, v] of Object.entries(penalties || {})) {
    var lbl = LABEL_MAP[k] || k;
    var isBad = BAD.has(k);
    var pct;
    if (isBad) {
      /* penalty on bad metric = increase it */
      pct = Math.round(v * 100);
      lines.push({ label: lbl, text: '+' + pct + '%', type: 'penalty' });
    } else {
      /* penalty on good metric: value like 0.90 means -10% */
      pct = Math.round((1 - v) * 100);
      lines.push({ label: lbl, text: '-' + pct + '%', type: 'penalty' });
    }
  }
  return lines;
}

/* ─────────────────────────────────────────────────────────────────────────
   MAIN CLASS
   ───────────────────────────────────────────────────────────────────────── */

class AccountCreationSystem {
  constructor() {
    this.container        = null;
    this.mode             = "login";   // login | register | nationSetup
    this.token            = null;
    this.authUser         = null;
    this.catalog          = null;
    this.userData         = {};
    this.nameStatus       = { nationName: null, rulerName: null };
    this.nameTimers       = { nationName: null, rulerName: null };
    this._setupInProgress = false;  // Prevent concurrent showNationSetup() calls
    this._nationSetupRendered = false;  // Track if nation setup form has been rendered
  }

  /* ───────────────────────────────────────── RENDER ENTRY POINT ─── */

  async render(container) {
    this.container = container;
    container.innerHTML = this._shell();
    this._bindShellEvents();
    await this._loadCatalog();
    this._showMode(this.mode);
  }

  showLogin() {
    if (!this.container) return;
    this.mode = "login";
    this.token = null;
    // Only re-render if not already showing login form
    var currentBody = document.getElementById("ac-body");
    var alreadyInLogin = currentBody && currentBody.querySelector("#ac-login-form");
    if (!alreadyInLogin) {
      this._showMode("login");
    }
  }

  showRegister() {
    if (!this.container) return;
    this.mode = "register";
    this.token = null;
    // Only re-render if not already showing register form
    var currentBody = document.getElementById("ac-body");
    var alreadyInRegister = currentBody && currentBody.querySelector("#ac-register-form");
    if (!alreadyInRegister) {
      this._showMode("register");
    }
  }

  async showNationSetup(token, authUser) {
    console.log('[AccountCreation] showNationSetup called', { token: !!token, authUser: !!authUser });
    
    // Prevent concurrent calls from racing and destroying the form multiple times
    if (this._setupInProgress) {
      console.log('[AccountCreation] showNationSetup already in progress, ignoring duplicate call');
      return;
    }
    this._setupInProgress = true;
    
    try {
      // If render() hasn't been called yet (e.g. called from boot() before auth()),
      // find the app container and render the shell now.
      if (!this.container || !document.getElementById("ac-body")) {
        console.log('[AccountCreation] No container, doing full render');
        var appEl = document.getElementById("app") || document.querySelector("main#app") || document.body;
        this.container = appEl;
        this.container.innerHTML = this._shell();
        this._bindShellEvents();
      }
      this.mode      = "nationSetup";
      this.token     = token;
      this.authUser  = authUser || null;
      if (authUser && authUser.username && !this.userData.rulerName) {
        // Only pre-fill ruler name if it looks like a real name, not an
        // auto-generated placeholder (which contains underscore + random chars)
        var isPlaceholder = /^[a-z0-9]+_[a-z0-9]{4,}$/.test(authUser.username);
        if (!isPlaceholder) this.userData.rulerName = authUser.username;
      }
      if (authUser && authUser.email && !this.userData.email)
        this.userData.email = authUser.email;
      this.userData.nationName = this.userData.nationName || "";
      // Ensure catalog is loaded before rendering dropdowns
      if (!this.catalog) await this._loadCatalog();
      // Only re-render the form if we're not already showing nation setup.
      // Calling _showMode destroys the form inputs, wiping typed values mid-keystroke.
      // NEVER re-render once the form has been shown - user input must be preserved.
      if (this._nationSetupRendered) {
        console.log('[AccountCreation] Nation setup already rendered, refusing to re-render');
        return;
      }
      
      var currentBody = document.getElementById("ac-body");
      var alreadyInSetupMode = currentBody && currentBody.querySelector("#ac-ns-ruler-name");
      console.log('[AccountCreation] alreadyInSetupMode?', alreadyInSetupMode);
      if (!alreadyInSetupMode) {
        console.log('[AccountCreation] Calling _showMode to render nation setup form');
        this._showMode("nationSetup");
      } else {
        console.log('[AccountCreation] Skipping _showMode, form already rendered. Preserving user input.');
        // Form already exists, don't destroy it. Just ensure mode and token are updated.
        // DO NOT update this.userData from form values here - let the input events handle that.
        this._nationSetupRendered = true;
      }
    } finally {
      this._setupInProgress = false;
    }
  }

  /* ─────────────────────────────────────────────── SHELL ─────────── */

  _shell() {
    return `
<div class="account-creation">
  <div class="ac-overlay"></div>
  <div class="ac-wrapper">
    <header class="ac-header">
      <button class="ac-back" id="ac-back" title="Back" aria-label="Back">&#8592;</button>
      <div class="ac-brand">
        <div>
          <div class="ac-title" id="ac-title">Sovereignty Epochs</div>
          <div class="ac-subtitle" id="ac-subtitle">Build your nation. Shape the epoch. Leave your mark.</div>
        </div>
      </div>
      <div class="ac-spacer"></div>
    </header>
    <main class="ac-body" id="ac-body"></main>
    <footer class="ac-footer" id="ac-footer"></footer>
  </div>
</div>`;
  }

  _bindShellEvents() {
    var back = document.getElementById("ac-back");
    if (back) back.addEventListener("click", () => {
      if (this.mode === "nationSetup" || this.mode === "register") this.showLogin();
    });
  }

  _showMode(mode) {
    console.log('[AccountCreation] _showMode called with mode:', mode);
    
    // Check if we're already showing this mode to avoid destroying inputs mid-typing
    var body = document.getElementById("ac-body");
    if (body) {
      var currentModeElement = 
        (mode === "login" && body.querySelector("#ac-login-form")) ||
        (mode === "register" && body.querySelector("#ac-register-form")) ||
        (mode === "nationSetup" && body.querySelector("#ac-ns-ruler-name"));
      
      if (currentModeElement) {
        console.log('[AccountCreation] Already showing', mode, 'mode, skipping re-render');
        return;
      }
    }
    
    this.mode = mode;
    var footer   = document.getElementById("ac-footer");
    var title    = document.getElementById("ac-title");
    var subtitle = document.getElementById("ac-subtitle");
    var back     = document.getElementById("ac-back");
    if (!body || !footer) return;

    back.style.display = mode === "login" ? "none" : "";

    if (mode === "login") {
      title.textContent    = "Sovereignty Epochs";
      subtitle.textContent = "Build your nation. Shape the epoch. Leave your mark.";
      console.log('[AccountCreation] Replacing body.innerHTML with login form');
      body.innerHTML       = this._loginHtml();
      footer.innerHTML     = this._loginFooterHtml();
      this._wireLogin();
    } else if (mode === "register") {
      title.textContent    = "Found a nation";
      subtitle.textContent = "Create your account and design your country";
      console.log('[AccountCreation] Replacing body.innerHTML with register form');
      body.innerHTML       = this._registerHtml();
      footer.innerHTML     = this._registerFooterHtml();
      this._wireRegister();
    } else if (mode === "nationSetup") {
      var who = this.authUser ? this.authUser.username : "your nation";
      title.textContent    = "Design " + esc(who);
      subtitle.textContent = "Choose your nation's identity before founding";
      console.log('[AccountCreation] Replacing body.innerHTML with nation setup form');
      body.innerHTML       = this._nationSetupHtml();
      footer.innerHTML     = this._nationSetupFooterHtml();
      this._wireNationSetup();
      this._nationSetupRendered = true;  // Mark that we've rendered the nation setup form
    }
  }

  /* ──────────────────────────────────────────── LOGIN ────────────── */

  _loginHtml() {
    return `
<section class="ac-card">
  <div class="ac-section-title">Sign in</div>
  <form id="ac-login-form" novalidate>
    <div class="ac-field">
      <label for="ac-login">Username or email</label>
      <input id="ac-login" name="login" type="text" autocomplete="username" required
             placeholder="Enter your username or email">
    </div>
    <div class="ac-field">
      <label for="ac-password">Password</label>
      <input id="ac-password" name="password" type="password" autocomplete="current-password" required
             placeholder="Enter your password">
    </div>
    <div id="ac-login-msg" class="ac-msg ac-msg-error"></div>
    <button type="submit" class="ac-btn ac-btn-primary" id="ac-login-submit">Sign in</button>
  </form>
  <div class="ac-divider"><span>or continue with</span></div>
  <div class="ac-oauth">
    <button type="button" class="ac-oauth-btn ac-oauth-google" id="ac-oauth-google">
      <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
      Continue with Google
    </button>
    <button type="button" class="ac-oauth-btn ac-oauth-discord" id="ac-oauth-discord">
      <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#5865F2"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
      Continue with Discord
    </button>
  </div>
</section>`;
  }

  _loginFooterHtml() {
    return `
<div class="ac-footer-row">
  <button type="button" class="ac-link-btn" id="ac-forgot-password">Forgot username/password?</button>
  <span class="ac-footer-dot" aria-hidden="true">&bull;</span>
  <button type="button" class="ac-link-btn" id="ac-to-register">Create account</button>
</div>`;
  }

  _wireLogin() {
    var form   = document.getElementById("ac-login-form");
    var msg    = document.getElementById("ac-login-msg");
    var submit = document.getElementById("ac-login-submit");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      var fd       = new FormData(form);
      var login    = fd.get("login").trim();
      var password = fd.get("password");
      if (!login || !password) return;

      submit.disabled  = true;
      msg.textContent  = "";
      try {
        var res  = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ username: login, password }),
        });
        var json = await res.json();
        if (json.success && json.nation) {
          if (window.receiveGameState) window.receiveGameState(json);
          if (window.GameEngine && window.GameEngine.onAuthComplete)
            window.GameEngine.onAuthComplete({ id: json.player?.id, username: json.player?.username });
        } else {
          msg.textContent = json.error || "Sign in failed.";
        }
      } catch {
        msg.textContent = "Sign in failed — check your connection.";
      } finally {
        submit.disabled = false;
      }
    });

    document.getElementById("ac-to-register")?.addEventListener("click", () => this.showRegister());
    document.getElementById("ac-oauth-google")?.addEventListener("click",  () => { window.location.href = "/auth/google"; });
    document.getElementById("ac-oauth-discord")?.addEventListener("click", () => { window.location.href = "/auth/discord"; });
  }

  /* ─────────────────────────────────────────── REGISTER ──────────── */

  _registerHtml() {
    return `
<section class="ac-card">
  <div class="ac-section-title">Create your account &amp; found your nation</div>
  <p class="ac-muted">Fill in everything below — your account and nation are created together.</p>

  <form id="ac-register-form" novalidate>

    <!-- ── Account credentials ── -->
    <div class="ac-section-label">Account</div>
    <div class="ac-row">
      <div class="ac-col">
        <div class="ac-field">
          <label for="ac-email">Email address</label>
          <input id="ac-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
        </div>
      </div>
      <div class="ac-col">
        <div class="ac-field">
          <label for="ac-username">Ruler Name (username)</label>
          <div class="ac-input-wrap">
            <input id="ac-username" name="username" type="text" autocomplete="username" required
                   maxlength="30" placeholder="e.g. Emperor Nero">
            <span class="ac-status-icon" id="ac-ruler-status"></span>
          </div>
          <div class="ac-field-hint" id="ac-ruler-hint">2–30 characters. Must be unique.</div>
        </div>
      </div>
    </div>
    <div class="ac-row">
      <div class="ac-col">
        <div class="ac-field">
          <label for="ac-reg-password">Password</label>
          <input id="ac-reg-password" name="password" type="password" autocomplete="new-password" required
                 minlength="8" placeholder="Create a password">
          <div class="ac-field-hint">At least 8 characters.</div>
        </div>
      </div>
      <div class="ac-col">
        <div class="ac-field">
          <label for="ac-confirm-password">Confirm password</label>
          <input id="ac-confirm-password" name="confirmPassword" type="password" autocomplete="new-password" required
                 placeholder="Confirm your password">
        </div>
      </div>
    </div>

    <!-- ── Nation identity ── -->
    <div class="ac-section-label" style="margin-top:14px;">Nation Identity</div>
    <div class="ac-field">
      <label for="ac-nation-name">Nation Name</label>
      <div class="ac-input-wrap">
        <input id="ac-nation-name" name="nationName" type="text" required maxlength="60"
               placeholder="e.g. The Roman Empire">
        <span class="ac-status-icon" id="ac-nation-status"></span>
      </div>
      <div class="ac-field-hint" id="ac-nation-hint">3–60 characters. Must be unique.</div>
    </div>

    <div class="ac-row">
      <div class="ac-col">
        <div class="ac-field">
          <label>Government</label>
          ${this._iconDropdownHtml("government", "reg")}
          <div class="ac-effect-panel" id="ac-reg-government-effects"></div>
        </div>
      </div>
      <div class="ac-col">
        <div class="ac-field">
          <label>Religion</label>
          ${this._iconDropdownHtml("religion", "reg")}
          <div class="ac-effect-panel" id="ac-reg-religion-effects"></div>
        </div>
      </div>
    </div>

    <div class="ac-row">
      <div class="ac-col">
        <div class="ac-field">
          <label>Color (Faction)</label>
          ${this._iconDropdownHtml("color", "reg")}
        </div>
      </div>
      <div class="ac-col">
        <div class="ac-field">
          <label>Currency</label>
          ${this._iconDropdownHtml("currency", "reg")}
          <div class="ac-currency-preview" id="ac-reg-currency-preview"></div>
        </div>
      </div>
    </div>

    <div class="ac-row">
      <div class="ac-col">
        <div class="ac-field">
          <label>National Food</label>
          ${this._iconDropdownHtml("food", "reg")}
        </div>
      </div>
      <div class="ac-col">
        <div class="ac-field">
          <label>National Pet</label>
          ${this._iconDropdownHtml("pet", "reg")}
        </div>
      </div>
    </div>

    <div class="ac-row">
      <div class="ac-col">
        <div class="ac-field">
          <label>National Water / Drink</label>
          ${this._iconDropdownHtml("water", "reg")}
        </div>
      </div>
      <div class="ac-col"></div>
    </div>

    <div id="ac-register-msg" class="ac-msg ac-msg-error"></div>
    <button type="submit" class="ac-btn ac-btn-primary" id="ac-register-submit" disabled>
      Create account &amp; found nation
    </button>

  </form>
</section>`;
  }

  _registerFooterHtml() {
    return `<button type="button" class="ac-link-btn" id="ac-to-login">Already have an account? Sign in</button>`;
  }

  _wireRegister() {
    var form   = document.getElementById("ac-register-form");
    var msg    = document.getElementById("ac-register-msg");
    var submit = document.getElementById("ac-register-submit");

    // Initialise default selections in userData
    this._initDropdownDefaults("reg");

    // Render initial effect panels
    this._updateEffectPanel("government", "reg");
    this._updateEffectPanel("religion",   "reg");
    this._updateCurrencyPreview("reg");

    var validate = () => {
      var fd          = new FormData(form);
      var email       = fd.get("email") || "";
      var username    = (fd.get("username") || "").trim();
      var password    = fd.get("password") || "";
      var confirm     = fd.get("confirmPassword") || "";
      var nationName  = (fd.get("nationName") || "").trim();
      var ok = email && username.length >= 2 && password.length >= 8 &&
               password === confirm && nationName.length >= 3 &&
               this.userData.government && this.userData.religion &&
               this.userData.factionKey  && this.userData.currency &&
               (this.userData.pet || PET_DEFAULT) &&
               this.userData.nationalFood && this.userData.nationalWater;

      if (this.nameStatus.rulerName  === "taken" || this.nameStatus.rulerName  === "checking") ok = false;
      if (this.nameStatus.nationName === "taken" || this.nameStatus.nationName === "checking") ok = false;
      submit.disabled = !ok;
    };

    // Name availability checks
    var rulerInput  = form.querySelector('input[name="username"]');
    var nationInput = form.querySelector('input[name="nationName"]');
    this._bindNameCheck(rulerInput,  "rulerName",  validate);
    this._bindNameCheck(nationInput, "nationName", validate);

    // Listen to all custom dropdowns in this form
    form.addEventListener("ac-dropdown-change", (e) => {
      var { type, key, hex, factionKey } = e.detail;
      if (type === "government") { this.userData.government = key; this._updateEffectPanel("government","reg"); }
      if (type === "religion")   { this.userData.religion   = key; this._updateEffectPanel("religion","reg"); }
      if (type === "color")      { this.userData.factionKey = factionKey || key; this.userData.factionColor = hex; }
      if (type === "currency")   { this.userData.currency   = key; this._updateCurrencyPreview("reg"); }
      if (type === "pet")        this.userData.pet          = key;
      if (type === "food")       this.userData.nationalFood = key;
      if (type === "water")      this.userData.nationalWater= key;
      validate();
    });

    form.querySelectorAll("input").forEach(i => i.addEventListener("input", validate));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      var fd      = new FormData(form);
      var payload = {
        username:  (fd.get("username") || "").trim(),
        email:     fd.get("email") || "",
        password:  fd.get("password"),
        nation: {
          name:         (fd.get("nationName") || "").trim(),
          ruler:        (fd.get("username") || "").trim(),
          government:   this.userData.government,
          religion:     this.userData.religion,
          factionKey:   this.userData.factionKey,
          factionColor: this.userData.factionColor,
          currency:     this.userData.currency,
          nationalPet:  this.userData.pet  || PET_DEFAULT,
          nationalFood: this.userData.nationalFood  || null,
          nationalWater:this.userData.nationalWater || null,
        },
      };
      submit.disabled = true;
      msg.textContent = "";
      try {
        var res  = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        });
        var json = await res.json();
        if (json.success && json.nation) {
          if (window.receiveGameState) window.receiveGameState(json);
          if (window.GameEngine && window.GameEngine.onAuthComplete)
            window.GameEngine.onAuthComplete({ id: json.player?.id, username: payload.username });
        } else {
          msg.textContent = json.error || "Registration failed.";
          submit.disabled = false;
        }
      } catch {
        msg.textContent = "Registration failed — check your connection.";
        submit.disabled = false;
      }
    });

    document.getElementById("ac-to-login")?.addEventListener("click", () => this.showLogin());
    validate();
  }

  /* ───────────────────────────────────── NATION SETUP (OAuth) ─────── */

  _nationSetupHtml() {
    var prefill     = this.authUser ? ` (signed in as ${esc(this.authUser.username)})` : "";
    var provider    = this.authUser?.authProvider || "oauth";
    var providerLabel = provider === "google"  ? "Google"
                      : provider === "discord" ? "Discord"
                      : "OAuth";
    var providerIcon = provider === "google"
      ? `<svg width="16" height="16" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="vertical-align:-3px;margin-right:5px"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>`
      : provider === "discord"
      ? `<svg width="16" height="16" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#5865F2" style="vertical-align:-3px;margin-right:5px"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>`
      : `🔗 `;
    var linkedEmail = this.authUser?.email || "";

    return `
<section class="ac-card">
  <div class="ac-section-title">Found your nation${prefill}</div>
  <p class="ac-muted">Your account is ready. Choose your nation's identity, faction, and starting currency.</p>

  <!-- Linked account badge (replaces email field for OAuth users) -->
  <div class="ac-linked-account">
    <span class="ac-linked-icon">${providerIcon}</span>
    <div class="ac-linked-info">
      <span class="ac-linked-label">Account linked via ${esc(providerLabel)}</span>
      ${linkedEmail ? `<span class="ac-linked-email">${esc(linkedEmail)}</span>` : ""}
    </div>
    <span class="ac-linked-check">✓</span>
  </div>

  <div class="ac-row">
    <div class="ac-col">
      <div class="ac-field">
        <label for="ac-ns-ruler-name">Ruler Name (shown to others)</label>
        <div class="ac-input-wrap">
          <input id="ac-ns-ruler-name" name="rulerName" type="text" required maxlength="30"
                 placeholder="e.g. Emperor Nero">
          <span class="ac-status-icon" id="ac-ns-ruler-status"></span>
        </div>
        <div class="ac-field-hint" id="ac-ns-ruler-hint">2–30 characters. Must be unique.</div>
      </div>
    </div>
    <div class="ac-col">
      <div class="ac-field">
        <label for="ac-ns-nation-name">Nation Name</label>
        <div class="ac-input-wrap">
          <input id="ac-ns-nation-name" name="nationName" type="text" required maxlength="60"
                 placeholder="e.g. The Roman Empire">
          <span class="ac-status-icon" id="ac-ns-nation-status"></span>
        </div>
        <div class="ac-field-hint" id="ac-ns-nation-hint">3–60 characters. Must be unique.</div>
      </div>
    </div>
  </div>

  <div class="ac-row">
    <div class="ac-col">
      <div class="ac-field">
        <label>Government</label>
        ${this._iconDropdownHtml("government", "ns")}
        <div class="ac-effect-panel" id="ac-ns-government-effects"></div>
      </div>
    </div>
    <div class="ac-col">
      <div class="ac-field">
        <label>Religion</label>
        ${this._iconDropdownHtml("religion", "ns")}
        <div class="ac-effect-panel" id="ac-ns-religion-effects"></div>
      </div>
    </div>
  </div>

  <div class="ac-row">
    <div class="ac-col">
      <div class="ac-field">
        <label>Color (Faction)</label>
        ${this._iconDropdownHtml("color", "ns")}
      </div>
    </div>
    <div class="ac-col">
      <div class="ac-field">
        <label>Currency</label>
        ${this._iconDropdownHtml("currency", "ns")}
        <div class="ac-currency-preview" id="ac-ns-currency-preview"></div>
      </div>
    </div>
  </div>

  <div class="ac-row">
    <div class="ac-col">
      <div class="ac-field">
        <label>National Food</label>
        ${this._iconDropdownHtml("food", "ns")}
      </div>
    </div>
    <div class="ac-col">
      <div class="ac-field">
        <label>National Pet</label>
        ${this._iconDropdownHtml("pet", "ns")}
      </div>
    </div>
  </div>

  <div class="ac-row">
    <div class="ac-col">
      <div class="ac-field">
        <label>National Water / Drink</label>
        ${this._iconDropdownHtml("water", "ns")}
      </div>
    </div>
    <div class="ac-col"></div>
  </div>

  <div id="ac-ns-msg" class="ac-msg ac-msg-error"></div>
  <button type="button" class="ac-btn ac-btn-primary" id="ac-ns-submit" disabled>
    Found my nation
  </button>
</section>`;
  }

  _nationSetupFooterHtml() {
    return `<button type="button" class="ac-link-btn" id="ac-ns-back-to-login">Back to sign in</button>`;
  }

  _wireNationSetup() {
    var msg        = document.getElementById("ac-ns-msg");
    var rulerInput = document.getElementById("ac-ns-ruler-name");
    var nationInput= document.getElementById("ac-ns-nation-name");

    console.log('[_wireNationSetup] Wiring nation setup. Ruler input:', rulerInput, 'Nation input:', nationInput);

    // Pre-fill from stored userData if available (e.g., OAuth username)
    if (rulerInput && this.userData.rulerName && !rulerInput.value) {
      console.log('[_wireNationSetup] Pre-filling ruler name with:', this.userData.rulerName);
      rulerInput.value = this.userData.rulerName;
    }
    if (nationInput && this.userData.nationName && !nationInput.value) {
      console.log('[_wireNationSetup] Pre-filling nation name with:', this.userData.nationName);
      nationInput.value = this.userData.nationName;
    }

    // Add a test listener to track if input element gets destroyed
    if (rulerInput) {
      rulerInput.dataset.elementId = 'ruler-' + Date.now();
      console.log('[_wireNationSetup] Ruler input element ID:', rulerInput.dataset.elementId);
      
      // Check every 100ms if the element still exists in the DOM
      var checkInterval = setInterval(() => {
        if (!document.contains(rulerInput)) {
          console.error('[_wireNationSetup] RULER INPUT WAS REMOVED FROM DOM!');
          clearInterval(checkInterval);
        }
      }, 100);
      
      // Clear after 30 seconds
      setTimeout(() => clearInterval(checkInterval), 30000);
    }

    this._initDropdownDefaults("ns");
    this._updateEffectPanel("government", "ns");
    this._updateEffectPanel("religion",   "ns");
    this._updateCurrencyPreview("ns");

    var validate = () => {
      var ruler  = (rulerInput?.value  || "").trim();
      var nation = (nationInput?.value || "").trim();
      var ok = ruler.length >= 2 && nation.length >= 3 &&
               this.userData.government && this.userData.religion &&
               this.userData.factionKey && this.userData.currency &&
               (this.userData.pet || PET_DEFAULT) &&
               this.userData.nationalFood && this.userData.nationalWater;
      if (this.nameStatus.rulerName  === "taken" || this.nameStatus.rulerName  === "checking") ok = false;
      if (this.nameStatus.nationName === "taken" || this.nameStatus.nationName === "checking") ok = false;
      var submit = document.getElementById("ac-ns-submit");
      if (submit) submit.disabled = !ok;
    };

    this._bindNameCheck(rulerInput,  "rulerName",  validate);
    this._bindNameCheck(nationInput, "nationName", validate);

    // Custom dropdown changes bubble to nearest section
    document.querySelector(".ac-card")?.addEventListener("ac-dropdown-change", (e) => {
      var { type, key, hex, factionKey } = e.detail;
      if (type === "government") { this.userData.government  = key; this._updateEffectPanel("government","ns"); }
      if (type === "religion")   { this.userData.religion    = key; this._updateEffectPanel("religion","ns"); }
      if (type === "color")      { this.userData.factionKey  = factionKey || key; this.userData.factionColor = hex; }
      if (type === "currency")   { this.userData.currency    = key; this._updateCurrencyPreview("ns"); }
      if (type === "pet")        this.userData.pet           = key;
      if (type === "food")       this.userData.nationalFood  = key;
      if (type === "water")      this.userData.nationalWater = key;
      validate();
    });

    [rulerInput, nationInput].forEach(i => i?.addEventListener("input", validate));

    document.getElementById("ac-ns-submit")?.addEventListener("click", async () => {
      if (!this.token) { msg.textContent = "Session expired — please sign in again."; this.showLogin(); return; }
      var submit = document.getElementById("ac-ns-submit");
      submit.disabled = true;
      msg.textContent = "";
      try {
        var res  = await fetch("/api/nation-create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            token:        this.token,
            name:         (nationInput?.value || "").trim(),
            ruler:        (rulerInput?.value  || "").trim(),
            government:   this.userData.government,
            religion:     this.userData.religion,
            factionKey:   this.userData.factionKey,
            factionColor: this.userData.factionColor,
            currency:     this.userData.currency,
            nationalPet:  this.userData.pet  || PET_DEFAULT,
            nationalFood: this.userData.nationalFood  || null,
            nationalWater:this.userData.nationalWater || null,
          }),
        });
        var json = await res.json();
        if (json.success && json.nation) {
          if (window.receiveGameState) window.receiveGameState(json);
          if (window.GameEngine && window.GameEngine.onAuthComplete)
            window.GameEngine.onAuthComplete({ id: json.player?.id, username: (rulerInput?.value || "").trim() });
        } else {
          msg.textContent = json.error || "Failed to found nation.";
          submit.disabled = false;
        }
      } catch {
        msg.textContent = "Failed to found nation — check your connection.";
        submit.disabled = false;
      }
    });

    document.getElementById("ac-ns-back-to-login")?.addEventListener("click", () => this.showLogin());
    validate();
  }

  /* ─────────────────────────────── ICON DROPDOWN ENGINE ──────────── */

  /**
   * Build a custom icon-aware dropdown for a given field type.
   * prefix is "reg" or "ns" to avoid id collisions between the two modes.
   * Clicking the trigger opens a fixed full-screen pop-up panel with an icon grid.
   */
  _iconDropdownHtml(type, prefix) {
    var items    = this._getDropdownItems(type);
    var firstKey = Object.keys(items)[0] || "";
    var id       = `ac-${prefix}-${type}-dd`;

    // Set a sensible default on first use
    this._setDropdownDefault(type, firstKey, items);

    var currentKey = this._getCurrentKey(type);
    var current    = items[currentKey] || items[firstKey] || {};

    return `
<div class="ac-icon-dd" id="${esc(id)}" data-type="${esc(type)}" tabindex="0" role="combobox"
     aria-haspopup="dialog" aria-expanded="false">
  <div class="ac-icon-dd-trigger">
    ${this._iconDdTriggerContent(type, currentKey, current)}
    <svg class="ac-icon-dd-arrow" width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M2 4l4 4 4-4"/></svg>
  </div>
</div>`;
  }

  /* Shared pop-up panel — one global instance reused by all dropdowns */
  _ensurePopup() {
    var existing = document.getElementById("ac-dd-popup");
    if (existing) return existing;

    var el = document.createElement("div");
    el.id        = "ac-dd-popup";
    el.className = "ac-dd-popup";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.innerHTML = `
      <div class="ac-dd-popup-backdrop"></div>
      <div class="ac-dd-popup-panel">
        <div class="ac-dd-popup-header">
          <span class="ac-dd-popup-title" id="ac-dd-popup-title"></span>
          <button class="ac-dd-popup-close" aria-label="Close">&times;</button>
        </div>
        <div class="ac-dd-popup-search-wrap" id="ac-dd-popup-search-wrap">
          <input class="ac-dd-popup-search" id="ac-dd-popup-search"
                 type="text" placeholder="Search…" autocomplete="off">
        </div>
        <div class="ac-dd-popup-grid" id="ac-dd-popup-grid" role="listbox"></div>
      </div>`;
    document.body.appendChild(el);

    /* Close on backdrop click or close button */
    el.querySelector(".ac-dd-popup-backdrop")?.addEventListener("click", () => this._closePopup());
    el.querySelector(".ac-dd-popup-close")?.addEventListener("click",    () => this._closePopup());

    /* Delegated image error handler — shows fallback span when an icon 404s */
    el.addEventListener("error", (e) => {
      if (e.target.tagName === "IMG" && e.target.dataset.fallback) {
        e.target.classList.add("ac-dd-img-hidden");
        var fallback = e.target.nextElementSibling;
        if (fallback && fallback.classList.contains("ac-dd-fallback-hidden"))
          fallback.classList.remove("ac-dd-fallback-hidden");
      }
    }, true /* capture so error bubbles to us */);

    /* Escape key — attached once to the panel itself, not document */
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); this._closePopup(); }
    });

    /* Search filter */
    var searchEl = el.querySelector(".ac-dd-popup-search");
    searchEl?.addEventListener("input", () => {
      var q = searchEl.value.toLowerCase();
      el.querySelectorAll(".ac-dd-tile").forEach(tile => {
        var name = (tile.dataset.name || "").toLowerCase();
        tile.style.display = name.includes(q) ? "" : "none";
      });
    });

    return el;
  }

  _openPopup(dd) {
    var popup   = this._ensurePopup();
    var type    = dd.dataset.type;
    var items   = this._getDropdownItems(type);
    var currentKey = this._getCurrentKey(type);

    /* Title */
    var TITLES = {
      government: "Choose Government",
      religion:   "Choose Religion",
      color:      "Choose Faction Color",
      currency:   "Choose Currency",
      pet:        "Choose National Pet",
      food:       "Choose National Food",
      water:      "Choose National Water / Drink",
    };
    popup.querySelector("#ac-dd-popup-title").textContent = TITLES[type] || "Choose";

    /* Show / hide search — only for pets (large set with similar-looking icons) */
    var showSearch = type === "pet";
    popup.querySelector("#ac-dd-popup-search-wrap").style.display = showSearch ? "" : "none";
    var searchEl = popup.querySelector("#ac-dd-popup-search");
    if (searchEl) searchEl.value = "";

    /* Tile size class */
    var sizeClass = type === "pet" ? "ac-dd-tile-sm" : "ac-dd-tile-lg";

    /* Build grid */
    var grid = popup.querySelector("#ac-dd-popup-grid");
    grid.innerHTML = Object.entries(items).map(([k, item]) => {
      var imgHtml  = this._iconDdImg(type, k, item, "popup");
      var label    = this._iconDdLabel(type, k, item);
      var extra    = this._iconDdExtra(type, k, item);
      var selected = k === currentKey ? " selected" : "";
      return `
<div class="ac-dd-tile ${sizeClass}${selected}" role="option"
     aria-selected="${k === currentKey}"
     data-key="${esc(k)}"
     data-hex="${esc(item.hex || "")}"
     data-faction-key="${esc(item.factionKey || k)}"
     data-name="${esc(label)}">
  <div class="ac-dd-tile-icon">${imgHtml}</div>
  <div class="ac-dd-tile-label">${esc(label)}</div>
  ${extra ? `<div class="ac-dd-tile-extra">${esc(extra)}</div>` : ""}
</div>`;
    }).join("");

    /* Reset any hidden tiles from previous search */
    grid.querySelectorAll(".ac-dd-tile").forEach(t => t.style.display = "");

    /* Wire JS fallbacks for any images that fail to load */
    this._bindImgFallbacks(grid);

    /* Scroll selected tile into view */
    setTimeout(() => {
      var sel = grid.querySelector(".ac-dd-tile.selected");
      if (sel) sel.scrollIntoView({ block: "nearest" });
    }, 50);

    /* Tile click handler */
    grid.onclick = (e) => {
      var tile = e.target.closest(".ac-dd-tile");
      if (!tile) return;
      var key        = tile.dataset.key;
      var hex        = tile.dataset.hex        || "";
      var factionKey = tile.dataset.factionKey || key;
      var item       = items[key] || {};

      /* Update selected state in popup */
      grid.querySelectorAll(".ac-dd-tile").forEach(t => {
        t.classList.toggle("selected", t.dataset.key === key);
        t.setAttribute("aria-selected", t.dataset.key === key);
      });

      /* Update trigger */
      var trigger = dd.querySelector(".ac-icon-dd-trigger");
      trigger.innerHTML = this._iconDdTriggerContent(type, key, item) +
        `<svg class="ac-icon-dd-arrow" width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M2 4l4 4 4-4"/></svg>`;
      this._bindImgFallbacks(trigger);

      this._closePopup();

      dd.dispatchEvent(new CustomEvent("ac-dropdown-change", {
        bubbles: true,
        detail: { type, key, hex, factionKey, item }
      }));
    };

    /* Store reference so close can restore focus */
    this._popupOwner = dd;
    popup.classList.add("open");
    dd.setAttribute("aria-expanded", "true");
    if (showSearch && searchEl) searchEl.focus();
  }

  _closePopup() {
    var popup = document.getElementById("ac-dd-popup");
    if (!popup) return;
    popup.classList.remove("open");
    if (this._popupOwner) {
      this._popupOwner.setAttribute("aria-expanded", "false");
      this._popupOwner.focus();
      this._popupOwner = null;
    }
  }

  _iconDdTriggerContent(type, key, item) {
    var img   = this._iconDdImg(type, key, item, "trigger");
    var label = this._iconDdLabel(type, key, item);
    var extra = this._iconDdExtra(type, key, item);
    return `<span class="ac-icon-dd-preview">${img}</span>
            <span class="ac-icon-dd-name">${esc(label)}</span>
            ${extra ? `<span class="ac-icon-dd-extra">${esc(extra)}</span>` : ""}`;
  }

  _iconDdImg(type, key, item, context) {
    var src = "";
    if (type === "government") src = assetIcon("Government", key);
    else if (type === "religion") src = assetIcon("Religion", key);
    else if (type === "color")    src = assetIcon("Colors", key);
    else if (type === "pet")      src = assetIcon("Pets", key);
    else if (type === "food")     src = assetIcon("Food", key);
    else if (type === "water")    src = assetIcon("Water", key);
    else if (type === "currency") src = assetIcon("Currency", key);

    var isPopup   = context === "popup";
    var imgClass  = type === "pet"
      ? (isPopup ? "ac-dd-tile-img round" : "ac-icon-dd-img round")
      : (isPopup ? "ac-dd-tile-img"       : "ac-icon-dd-img");

    if (src) {
      return `<img src="${src}" class="${imgClass} ac-dd-img-with-fallback" alt="${esc(item.name || key)}" data-fallback="1">
              <span class="ac-icon-dd-fallback ac-dd-fallback-hidden">${this._fallbackIcon(type, key)}</span>`;
    }
    if (type === "color" && item.hex) {
      var swatchClass = isPopup ? "ac-dd-tile-swatch" : "ac-icon-dd-swatch";
      return `<span class="${swatchClass}" style="background:${esc(item.hex)}"></span>`;
    }
    return `<span class="ac-icon-dd-fallback">${this._fallbackIcon(type, key)}</span>`;
  }

  _iconDdLabel(type, key, item) {
    if (type === "currency") return (item.name || key) + " (" + (item.abbrev || "") + ")";
    return item.name || human(key);
  }

  _iconDdExtra(type, key, item) {
    if (type === "currency") {
      var sym  = item.symbol || "$";
      /* Show live rate if available, fall back to baseRate */
      var rate = item.rate != null ? item.rate : (item.baseRate != null ? item.baseRate : 100_000);
      var baseRate = item.baseRate != null ? item.baseRate : 100_000;
      var usage = item.usageCount != null ? item.usageCount : 0;
      var total = item.totalNations != null ? item.totalNations : 0;
      var share = total > 0 ? ((usage / total) * 100).toFixed(0) : "0";
      var domTurns = item.dominantTurns != null ? item.dominantTurns : 0;
      var domWarn = domTurns >= 3 ? " ⚠️ decaying" : "";
      var desc = CURRENCY_DESCRIPTIONS[key] || "";
      return `${sym} ${rate.toLocaleString()} (base ${baseRate.toLocaleString()}) · ${usage}/${total} nations (${share}%)${domWarn}\n${desc}`;
    }
    if (type === "color" && item.hex) return item.hex;
    return "";
  }

  _fallbackIcon(type, key) {
    var FOOD_EMOJI  = { pizza:"🍕",steak:"🥩",cake:"🎂",cookie:"🍪",burger:"🍔",donut:"🍩",hotdog:"🌭",ramen:"🍜",salad:"🥗",sushi:"🍣",taco:"🌮" };
    var WATER_EMOJI = { water:"💧",beer:"🍺",coffee:"☕",juice:"🧃",milk:"🥛",milkshake:"🥤",smoothie:"🥤",soda:"🥤",wine:"🍷",liquor:"🥃","energy-drink":"⚡" };
    var PET_EMOJI   = {
      Axolotl:"🦎",Anteater:"🐜",Ant:"🐜",Alligator:"🐊",Badger:"🦡",Bat:"🦇",Beaver:"🦫",Bee:"🐝",Beetle:"🪲",Bison:"🐃",
      BlueTang:"🐟",Camel:"🐪",Cardinal:"🐦",Cat:"🐱",Centipede:"🐛",Cheetah:"🐆",Chicken:"🐔",Clownfish:"🐠",Cow:"🐄",Crab:"🦀",
      Crow:"🐦",Deer:"🦌",Dog:"🐶",Dolphin:"🐬",Duck:"🦆",Eagle:"🦅",Elephant:"🐘",Emu:"🦤",Firefly:"🦋",Fox:"🦊",
      Frog:"🐸",Giraffe:"🦒",Goat:"🐐",Goose:"🪿",Gorilla:"🦍",Grizzly:"🐻",Hamster:"🐹",Hedgehog:"🦔",Hippo:"🦛",Horse:"🐴",
      Hummingbird:"🐦",Iguana:"🦎",Jellyfish:"🪼",Jaguar:"🐆",Kangaroo:"🦘",Kiwi:"🥝",Koala:"🐨",Lemur:"🐒",Ladybug:"🐞",Mantis:"🦗",
      Monkey:"🐒",Mouse:"🐭",Octopus:"🐙",Orangutan:"🦧",Orca:"🐋",Ostrich:"🦤",Otter:"🦦",Owl:"🦉",Panda:"🐼",Parrot:"🦜",
      Peacock:"🦚",Pelican:"🦤",Penguin:"🐧",Pig:"🐷",Pigeon:"🐦",Platypus:"🦆",PolarBear:"🐻‍❄️",Pufferfish:"🐡",Rabbit:"🐰",Raccoon:"🦝",
      Ram:"🐏",Rat:"🐀",RedPanda:"🐼",Reindeer:"🦌",Rhino:"🦏",Salmon:"🐟",Scorpion:"🦂",Seahorse:"🐠",Seal:"🦭",Shark:"🦈",
      Sheep:"🐑",Shrimp:"🦐",Skunk:"🦨",Sloth:"🦥",Snail:"🐌",Snake:"🐍",Spider:"🕷️",Squirrel:"🐿️",Starfish:"⭐",Stingray:"🐟",
      SugarGlider:"🐿️",Tiger:"🐯",Toucan:"🦜",Turkey:"🦃",Turtle:"🐢",Walrus:"🦭",Whale:"🐳",Wolf:"🐺",Yak:"🐂",Zebra:"🦓",
      none:"🚫"
    };
    if (type === "food")  return FOOD_EMOJI[key]  || "🍽️";
    if (type === "water") return WATER_EMOJI[key] || "🥤";
    if (type === "pet")   return PET_EMOJI[key]   || "🐾";
    return "●";
  }

  /* Attach JS error listeners to any fallback images inside `root`.
     Replaces the banned onerror= inline attribute pattern. */
  _bindImgFallbacks(root) {
    root.querySelectorAll("img.ac-dd-img-with-fallback").forEach(img => {
      img.addEventListener("error", () => {
        img.classList.add("ac-dd-img-hidden");
        var fallback = img.nextElementSibling;
        if (fallback && fallback.classList.contains("ac-dd-fallback-hidden"))
          fallback.classList.remove("ac-dd-fallback-hidden");
      }, { once: true });
    });
  }

  /* Wire up ALL icon-dropdowns present in the DOM. Called once per mode render. */
  _bindAllDropdowns() {
    document.querySelectorAll(".ac-icon-dd").forEach(dd => {
      this._wireOneDropdown(dd);
      this._bindImgFallbacks(dd);
    });
  }

  _wireOneDropdown(dd) {
    var trigger = dd.querySelector(".ac-icon-dd-trigger");

    var toggle = () => {
      if (dd.getAttribute("aria-expanded") === "true") {
        this._closePopup();
      } else {
        this._openPopup(dd);
      }
    };

    trigger?.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
    dd.addEventListener("keydown", (e) => {
      /* Only intercept keyboard on the dropdown container itself, not on
         child inputs (search box, text fields). */
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      if (e.key === "Escape") this._closePopup();
    });
  }

  /* ───────────────────────── DROPDOWN DATA SOURCES ──────────────── */

  _getDropdownItems(type) {
    var cat = this.catalog || {};
    if (type === "government") {
      var govs = cat.governments || {};
      if (Object.keys(govs).length) return govs;
      /* fallback from GovernmentSystem on window */
      if (window.GovernmentSystem && window.GovernmentSystem.governments)
        return window.GovernmentSystem.governments;
      return { liberalDemocracy: { name: "Liberal Democracy" } };
    }
    if (type === "religion") {
      var rels = cat.religions || {};
      if (Object.keys(rels).length) return rels;
      if (window.ReligionSystem && window.ReligionSystem.religions)
        return window.ReligionSystem.religions;
      return { atheism: { name: "Atheism" } };
    }
    if (type === "color") {
      var cols = cat.colors || {};
      if (Object.keys(cols).length) return cols;
      if (window.GAME_COLORS) return window.GAME_COLORS;
      return {
        blue:  { name: "Blue Republic",         hex: "#0066FF" },
        red:   { name: "Red Confederation",     hex: "#E00000" },
        green: { name: "Green Alliance",        hex: "#00AA00" },
      };
    }
    if (type === "currency") {
      var curs = cat.currencies || {};
      if (Object.keys(curs).length) return curs;
      return {
        epoch:   { name: "Epoch",   abbrev: "EPC", symbol: "⏳", baseRate: 100_000 },
        imperium:{ name: "Imperium", abbrev: "IMP", symbol: "⚜", baseRate: 100_000 },
        accord:  { name: "Accord",  abbrev: "ACC", symbol: "🤝", baseRate: 100_000 },
        tally:   { name: "Tally",   abbrev: "TLY", symbol: "📝", baseRate: 100_000 },
        aegis:   { name: "Aegis",   abbrev: "AGS", symbol: "🛡️", baseRate: 100_000 },
        demesne: { name: "Demesne", abbrev: "DEM", symbol: "🏰", baseRate: 100_000 },
      };
    }
    if (type === "pet") {
      var out = { none: { name: "No Pet" } };
      for (var p of PET_ICONS) out[p] = { name: p };
      return out;
    }
    if (type === "food") {
      var out = {};
      for (var f of FOOD_KEYS) out[f] = { name: human(f) };
      return out;
    }
    if (type === "water") {
      var out = {};
      for (var w of WATER_KEYS) out[w] = { name: human(w) };
      return out;
    }
    return {};
  }

  _setDropdownDefault(type, firstKey, items) {
    if (type === "government" && !this.userData.government) {
      this.userData.government = firstKey;
    }
    if (type === "religion" && !this.userData.religion) {
      this.userData.religion = firstKey;
    }
    if (type === "color" && !this.userData.factionKey) {
      this.userData.factionKey   = firstKey;
      this.userData.factionColor = (items[firstKey] || {}).hex || "#0066FF";
    }
    if (type === "pet" && !this.userData.pet) {
      this.userData.pet = PET_DEFAULT;
    }
    if (type === "food" && !this.userData.nationalFood) {
      this.userData.nationalFood = firstKey;
    }
    if (type === "water" && !this.userData.nationalWater) {
      this.userData.nationalWater = firstKey;
    }
  }

  _initDropdownDefaults(prefix) {
    var types = ["government","religion","color","currency","pet","food","water"];
    for (var t of types) {
      var items    = this._getDropdownItems(t);
      var firstKey = Object.keys(items)[0] || "";
      this._setDropdownDefault(t, firstKey, items);
    }
    this._bindAllDropdowns();
  }

  _getCurrentKey(type) {
    if (type === "government") return this.userData.government || "";
    if (type === "religion")   return this.userData.religion   || "";
    if (type === "color")      return this.userData.factionKey || "";
    if (type === "currency")   return this.userData.currency   || "";
    if (type === "pet")        return this.userData.pet        || PET_DEFAULT;
    if (type === "food")       return this.userData.nationalFood  || "";
    if (type === "water")      return this.userData.nationalWater || "";
    return "";
  }

  /* ──────────────────────── EFFECT PANELS ───────────────────────── */

  _updateEffectPanel(type, prefix) {
    var panelId = `ac-${prefix}-${type}-effects`;
    var panel   = document.getElementById(panelId);
    if (!panel) return;

    var key = type === "government" ? this.userData.government : this.userData.religion;
    if (!key) { panel.innerHTML = ""; return; }

    var items = this._getDropdownItems(type);
    var item  = items[key];
    if (!item) { panel.innerHTML = ""; return; }

    var effects = formatEffects(item.bonuses, item.penalties);
    if (!effects.length) { panel.innerHTML = ""; return; }

    var rows = effects.map(e => `
      <div class="ac-effect-row ac-effect-${e.type}">
        <span class="ac-effect-label">${esc(e.label)}</span>
        <span class="ac-effect-value">${esc(e.text)}</span>
      </div>`).join("");

    panel.innerHTML = `<div class="ac-effect-title">${esc(item.name || key)} Effects</div>${rows}`;
  }

  /* ───────────────────────── CURRENCY PREVIEW ───────────────────── */

  _updateCurrencyPreview(prefix) {
    var previewEl = document.getElementById(`ac-${prefix}-currency-preview`);
    if (!previewEl) return;
    var key  = this.userData.currency;
    if (!key) {
      previewEl.innerHTML = `<div class="ac-cur-empty">Select a currency to see live rates, usage, and dominance status.</div>`;
      return;
    }
    var items    = this._getDropdownItems("currency");
    var item     = items[key] || {};
    var sym      = item.symbol   || "$";
    var abbr     = item.abbrev   || "";
    var baseRate = item.baseRate != null ? item.baseRate : 100_000;
    var liveRate = item.rate     != null ? item.rate     : baseRate;
    var usage    = item.usageCount != null ? item.usageCount : 0;
    var total    = item.totalNations != null ? item.totalNations : 0;
    var share    = total > 0 ? ((usage / total) * 100).toFixed(1) : "0";
    var domTurns = item.dominantTurns != null ? item.dominantTurns : 0;
    var diff     = liveRate - baseRate;
    var diffText = diff === 0 ? "no change"
                : diff > 0   ? `+${diff.toLocaleString()} above base`
                :              `${diff.toLocaleString()} below base`;
    var trendClass = diff > 0 ? "ac-cur-up" : diff < 0 ? "ac-cur-down" : "ac-cur-flat";
    var trendIcon  = diff > 0 ? "▲" : diff < 0 ? "▼" : "●";
    var domClass = domTurns >= 3 ? "ac-cur-dom-warn" : "";
    var domText  = domTurns >= 3 ? `<span class="ac-cur-dom">⚠️ Dominance decay active (${domTurns} consecutive dominant turns)</span>` : "";
    var shareWarn = total > 0 && (usage / total) >= 0.75
      ? `<span class="ac-cur-dom">⚠️ ${share}% usage — at dominance threshold!</span>`
      : total > 0 && (usage / total) >= 0.60
      ? `<span class="ac-cur-dom-watch">⚠️ ${share}% usage — approaching dominance threshold (75%)</span>`
      : "";
    var desc = CURRENCY_DESCRIPTIONS[key] || "";
    previewEl.innerHTML = `
      <span class="ac-cur-sym">${esc(sym)}</span>
      <div class="ac-cur-details">
        <span class="ac-cur-name">${esc(item.name || key)} (${esc(abbr)})</span>
        <span class="ac-cur-desc">${esc(desc)}</span>
        <span class="ac-cur-rates">
          <span class="ac-cur-label">Base</span>
          <span class="ac-cur-val">${esc(String(baseRate.toLocaleString()))}</span>
          <span class="ac-cur-sep">·</span>
          <span class="ac-cur-label">Current</span>
          <span class="ac-cur-val ${trendClass}">${esc(String(liveRate.toLocaleString()))} <span class="ac-cur-trend">${trendIcon} ${esc(diffText)}</span></span>
        </span>
        <span class="ac-cur-usage">
          <span class="ac-cur-label">Usage</span>
          <span class="ac-cur-val">${esc(usage)} / ${esc(total)} nations (${esc(share)}%)</span>
        </span>
        ${shareWarn}
        ${domText}
      </div>`;
  }

  /* ─────────────────────── NAME AVAILABILITY ────────────────────── */

  _bindNameCheck(input, field, onValidate) {
    if (!input) return;

    // While typing: just track the value and clear any stale status so the
    // user can freely type any name without being interrupted mid-word.
    input.addEventListener("input", (e) => {
      console.log('[_bindNameCheck] Input event - field:', field, 'value:', e.target.value, 'length:', e.target.value.length);
      var value = e.target.value.trim();
      if (field === "rulerName")  this.userData.rulerName  = value;
      if (field === "nationName") this.userData.nationName = value;

      clearTimeout(this.nameTimers[field]);
      // Reset to neutral — no status shown while actively typing
      this.nameStatus[field] = null;
      this._setNameStatus(field, null, "");
      onValidate();
    });

    // Check availability only after the user leaves the field (blur).
    input.addEventListener("blur", async (e) => {
      var value = (input.value || "").trim();
      if (field === "rulerName")  this.userData.rulerName  = value;
      if (field === "nationName") this.userData.nationName = value;

      var minLen = field === "nationName" ? 3 : 2;
      if (!value || value.length < minLen) { onValidate(); return; }

      this.nameStatus[field] = "checking";
      this._setNameStatus(field, "checking", "Checking availability…");
      onValidate();
      try {
        var endpoint = field === "nationName"
          ? `/api/check-nation-name?name=${encodeURIComponent(value)}`
          : `/api/check-ruler-name?name=${encodeURIComponent(value)}`;
        var res  = await fetch(endpoint, { credentials: "same-origin" });
        var data = await res.json();
        // Discard if the user changed the value while the request was in-flight
        var current = (input.value || "").trim();
        if (current !== value) return;
        if (data.available) {
          this.nameStatus[field] = "ok";
          this._setNameStatus(field, "ok", "✓ Available");
        } else {
          this.nameStatus[field] = "taken";
          this._setNameStatus(field, "taken", `✗ ${data.message || "Already taken"}`);
        }
      } catch {
        this.nameStatus[field] = "error";
        this._setNameStatus(field, "error", "⚠ Could not verify");
      }
      onValidate();
    });
  }

  _setNameStatus(field, status, msg) {
    /* Try both register ("ac-") and nationSetup ("ac-ns-") prefixes */
    var suffixes = field === "nationName"
      ? [["ac-nation-status","ac-nation-hint"],["ac-ns-nation-status","ac-ns-nation-hint"]]
      : [["ac-ruler-status","ac-ruler-hint"],["ac-ns-ruler-status","ac-ns-ruler-hint"]];
    for (var [iconId, hintId] of suffixes) {
      var icon = document.getElementById(iconId);
      var hint = document.getElementById(hintId);
      if (!icon && !hint) continue;
      if (icon) icon.textContent =
        status==="checking"?"⟳":status==="ok"?"✓":status==="taken"?"✗":status==="error"?"⚠":"";
      if (hint) {
        if (msg) {
          hint.textContent = msg;
          hint.className   = `ac-field-hint ${status==="ok"?"hint-ok":status==="taken"?"hint-err":"hint-warn"}`;
        } else {
          hint.className   = "ac-field-hint";
          hint.textContent = field==="nationName"?"3–60 characters. Must be unique.":"2–30 characters. Must be unique.";
        }
      }
    }
  }

  /* ─────────────────────────── CATALOG ──────────────────────────── */

  async _loadCatalog() {
    try {
      var res = await fetch("/api/catalog", { credentials: "same-origin" });
      if (res.ok) this.catalog = await res.json();
    } catch { /* catalog optional */ }
    window.AccountCreationCatalog = this.catalog || {};
  }

  /* ─────────────────────────── LOGOUT ───────────────────────────── */

  async logout() {
    try { await fetch("/api/logout", { method: "POST", credentials: "same-origin" }); } catch {}
    localStorage.removeItem("empire_token");
    localStorage.removeItem("empire_user");
    window.location.reload();
  }
}

window.AccountCreation = new AccountCreationSystem();
