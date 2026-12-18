<<<<<<< HEAD
"use strict";
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRules, clone } = require("../rules");
const { WorldCore } = require("./world-core");
const { BuildingManager } = require("./world-building");
const { MilitaryManager } = require("./world-military");
const { TradeManager } = require("./world-trade");
const { tutorialTaskProgress } = require("./world-actions");
const { DiplomacyManager } = require("./world-diplomacy");
const { ForumManager } = require("./world-forum");
const { ChatManager } = require("./world-chat");
const { LotteryManager } = require("./world-lottery");
const { DiseaseManager } = require("./world-disease");
const { EquipmentManager } = require("./world-equipment");
const { LoginManager } = require("./world-login");
const { ResearchManager } = require("./world-research");
const { CasinoManager } = require("./world-casino");
const { ElectionManager } = require("./world-elect");
const { MapSystem } = require("./world-map");
const _mapSys = new MapSystem();
const { MoveSystem } = require("./world-move");
const _moveSys = new MoveSystem();
const { LootSystem } = require("./world-map-loot");
const _lootSys = new LootSystem();
const { NationManager } = require("./world-nation");
const { MarketManager } = require("./world-market");
const { CurrencyManager, worldBankRecord } = require("./world-currency");
const { getDatabaseManager } = require("../../core/database-manager");
const bridge = require("../../core/persistence-bridge");
const { logger: persistLogger } = require("../../core/persistence-logger");
const { ViewManager } = require("./world-view");
const { ActionDispatcher } = require("./world-actions");
const research = require("../research");
const rankings = require("../rankings");
const { WarManager, ensure, sideOf, sidesDamage } = require("./world-war");
const { SportsWrestlingManager } = require("./world-sports-wrestling");
const { ResourceSystem } = require("../../systems/Resource/resource-system.js");
const { TradeAidSystem } = require("../../systems/Resource/trade-aid-system.js");
const { RelicSystem } = require("../../systems/Resource/relics-system.js");
const { EdictSystem } = require("../../systems/Nation/edict-system.js");
const { EquipmentLootSystem } = require("../../systems/Equipment/equipment-loot-system.js");
const { NotificationService } = require("../notification-service.js");
const CasinoSystem = require("../../systems/Casino/casino-system.js");
const SovereignWheelSystem = require("../../systems/Casino/sovereign-wheel-system.js");
const KenoSystem = require("../../systems/Casino/keno-system.js");
const ScratchOffSystem = require("../../systems/Casino/scratch-off-system.js");
const BlackjackSystem = require("../../systems/Casino/cards/blackjack-system.js");
const GamblerDiceSystem = require("../../systems/Casino/dice/gambler-dice-system.js");
const { stepDemographics, calculateJobs } = require("./world-demographics");
const { AIManager } = require("../ai-manager.js");
const { HivemindManager } = require("../hivemind-manager.js");
const { EQUIPMENT_WORLD_BANK_PRICES } = require("../../assets/data/equipment/chests.js");
const XPGoalsSystem = require("../../systems/XP/xp-goals-system.js");
const { getNextResetInstant } = require("../../systems/XP/xp-goals-system.js");
const edictSystem = new EdictSystem();
const equipmentSystem = new EquipmentLootSystem();
equipmentSystem.initialize();
const tradeAidSystem = new TradeAidSystem();
tradeAidSystem.initialize();
const relicSystem = new RelicSystem();
relicSystem.initialize();
const casinoSystem = new CasinoSystem();
const sovereignWheelSystem = new SovereignWheelSystem();
const kenoSystem = new KenoSystem();
const scratchOffSystem = new ScratchOffSystem();
const blackjackSystem = new BlackjackSystem();
const gamblerDiceSystem = new GamblerDiceSystem();
casinoSystem.init(sovereignWheelSystem, kenoSystem, scratchOffSystem, blackjackSystem, gamblerDiceSystem);
// init() only initializes blackjack/gambler-dice; initialize the rest so the
// world instance is the single authoritative casino for /api/fortune too.
for (const sub of [sovereignWheelSystem, kenoSystem, scratchOffSystem]) {
  try { sub.initialize?.(); } catch (e) { console.error("casino subsystem initialize failed:", e.message); }
}
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}–${max} characters`,
  );
  return value.trim();
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}
const sum = (object) => Object.values(object).reduce((a, b) => a + b, 0);
const categories = {
  improvements: ["improvements", "improvementTypes"],
  projects: ["projects", "projectTypes"],
  wonders: ["wonders", "wonderTypes"],
};
const unitUpkeep = {
  soldiers: { group: 100, money: 1 },
  tanks: { group: 10, money: 15 },
  aircraft: { group: 1, money: 50 },
  ships: { group: 1, money: 150 },
  spies: { group: 1, money: 500 },
  missiles: { group: 1, money: 1000 },
  nukes: { group: 1, money: 5000 },
};

// ═════════════════════════════════════════════════════════════════════════════
// CURRENCY & LOTTERY CONSTANTS
// ═════════════════════════════════════════════════════════════════════════════
const CURRENCIES = {
  epoch: { key: 'epoch', name: 'Epoch', abbrev: 'EPC', symbol: '⏳', baseRate: 100_000 },
  imperium: { key: 'imperium', name: 'Imperium', abbrev: 'IMP', symbol: '⚜', baseRate: 100_000 },
  accord: { key: 'accord', name: 'Accord', abbrev: 'ACC', symbol: '🤝', baseRate: 100_000 },
  tally: { key: 'tally', name: 'Tally', abbrev: 'TLY', symbol: '📝', baseRate: 100_000 },
  aegis: { key: 'aegis', name: 'Aegis', abbrev: 'AGS', symbol: '🛡️', baseRate: 100_000 },
  demesne: { key: 'demesne', name: 'Demesne', abbrev: 'DEM', symbol: '🏰', baseRate: 100_000 },
};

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
const PET_ICONS_UNIQUE = [...new Set(PET_ICONS)];
const TICKET_COST = 100000;
const MAX_TICKETS_PER_NATION = 25;
const TICKET_PICK_COUNT = 6;
const CLAIM_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

class World {
  constructor({
    file = path.join(__dirname, "../../saves/world.json"),
    dbDir,
    now = Date.now,
  } = {}) {
    this.file = file;
    this.clock = now;
    // Persistence bridge wiring: one DatabaseManager per resolved DB dir
    // (EMPIRE_DB_DIR env > explicit dbDir > <meta dir>/db). Tests using temp
    // meta files get an isolated temp DB dir automatically.
    this.dbDir = path.resolve(
      dbDir ||
        process.env.EMPIRE_DB_DIR ||
        (file ? path.join(path.dirname(path.resolve(file)), "db") : path.join(__dirname, "../../saves/db")),
    );
    this.dbManager = getDatabaseManager(this.dbDir);
    this.persistErrorCount = 0;
    this._terminalWrites = [];
    this._dirtyDomains = new Set();
    this._dirtyRecords = new Map();
    this.rules = new Map();
    this.base = createRules();
    research.validate(this.base.research);

    // -- Primitive constants / module-level singletons ----------------------
    // These are plain assignments with no dependencies on world state,
    // so they must be set before restore() and advance() run.
    this.check = check;
    this.text = text;
    this.own = own;
    this.CURRENCIES = CURRENCIES;
    this.PET_ICONS_UNIQUE = PET_ICONS_UNIQUE;
    this.TICKET_COST = TICKET_COST;
    this.MAX_TICKETS_PER_NATION = MAX_TICKETS_PER_NATION;
    this.TICKET_PICK_COUNT = TICKET_PICK_COUNT;
    this.CLAIM_WINDOW_MS = CLAIM_WINDOW_MS;
    this.unitUpkeep = unitUpkeep;
    this.casinoSystem = casinoSystem;
    this.kenoSystem = kenoSystem;
    this.scratchOffSystem = scratchOffSystem;
    this.blackjackSystem = blackjackSystem;
    this.gamblerDiceSystem = gamblerDiceSystem;
    this.sovereignWheelSystem = sovereignWheelSystem;
    this.categories = categories;
    this.goalSystems = new Map();
    this.equipmentSystem = equipmentSystem;
    this.edictSystem = edictSystem;
    this.tradeAidSystem = tradeAidSystem;

    // -- Managers ------------------------------------------------------------
    // All managers must be assigned before restore() and advance() so that
    // any tick/turn/process methods called during startup can resolve them.
    // SportsWrestlingManager is first because restore() delegates to it.
    this.sportsWrestlingMgr = new SportsWrestlingManager(this);
    this.core = new WorldCore(this);
    this.buildingMgr = new BuildingManager(this);
    this.militaryMgr = new MilitaryManager(this);
    this.tradeMgr = new TradeManager(this);
    this.diplomacyMgr = new DiplomacyManager(this);
    this.warMgr = new WarManager(this);
    this.forumMgr = new ForumManager(this);
    if (!this.base.motionTypes) {
      this.base.motionTypes = this.forumMgr.defaultMotionTypes();
    }
    this.chatMgr = new ChatManager(this);
    this.lotteryMgr = new LotteryManager(this);
    this.diseaseMgr = new DiseaseManager(this);
    this.casinoMgr = new CasinoManager(this);
    this.equipmentMgr = new EquipmentManager(this);
    this.loginMgr = new LoginManager(this);
    this.researchMgr = new ResearchManager(this);
    this.electionMgr = new ElectionManager(this);
    this._mapSys = _mapSys;
    this._moveSys = _moveSys;
    this._lootSys = _lootSys;
    this.nationMgr = new NationManager(this);
    // Currency rate engine (spec world-bank-fix): owns
    // world.state.worldBank.{currencyRates, currencyHistory, spending}.
    this.currencyMgr = new CurrencyManager(this);
    // Market / Elite Tokens (market-elite-tokens, task 4.1)
    this.marketMgr = new MarketManager(this);
    // Notification system
    this.notificationDb = this.dbManager.get('notifications');
    this.notificationService = new NotificationService(this);
    // Backward-compat aliases: SportsWrestlingManager owns both sub-systems
    this.sportsMgr = this.sportsWrestlingMgr;
    this.sports = this.sportsWrestlingMgr.sports;
    this.wrestling = this.sportsWrestlingMgr.wrestling;
    this.viewMgr = new ViewManager(this);
    this.actionMgr = new ActionDispatcher(this, categories);
    this.aiManager = new AIManager();
    this.hivemindManager = new HivemindManager();

    // SSE notification push callback (set by server.js)
    this.pushNotificationToAccount = null;

    // -- Load save + run first tick -------------------------------------------
    // Presence contract: slim meta (this.file) and the domain DBs must agree.
    // Both present → hydrate from DBs. Both absent → fresh seed. Exactly one
    // side present → loud startup error (split-brain guard).
    const metaPresent = !!(file && fs.existsSync(file));
    let meta = null;
    if (metaPresent) {
      try {
        meta = JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
      } catch (e) {
        throw new Error(`[persistence] failed to parse world meta at ${file}: ${e.message}`);
      }
    }
    const dbNonEmpty = bridge.dbIsNonEmpty(this.dbManager);
    let initialState;
    if (meta && dbNonEmpty) {
      bridge.verify(this.dbManager);
      initialState = bridge.hydrate(this.dbManager, meta);
    } else if (!meta && !dbNonEmpty) {
      initialState = {
        version: 1,
        startedAt: now(),
        lastProcessed: now(),
        day: 0,
        revision: 0,
        accounts: {},
        nations: {},
        alliances: {},
        offers: {},
        treaties: {},
        motions: {},
        articles: {},
        messages: [],
        wars: {},
        worldBank: {},
        lottery: { pool: 0, tickets: {}, nextTicketId: 1, drawings: [], currentDrawing: null, lastDrawing: null, seeded10M: false },
        worldName: "Epochus",
        receipts: {},
        bugReports: [],
        debugErrors: [],
        moderationHistory: [],
        citizens: {},
        grantLog: [],
        multiAccountFlags: [],
      };
    } else if (meta && !dbNonEmpty) {
      throw new Error(
        `[persistence] world meta present at ${file} but domain DBs are empty in ${this.dbDir} — refusing to boot (split-brain guard)`,
      );
    } else {
      throw new Error(
        `[persistence] domain DBs are non-empty in ${this.dbDir} but world meta is missing at ${file} — refusing to boot (split-brain guard)`,
      );
    }
    this.restore(initialState);
    // ── One-time population seed migration ─────────────────────────────────────
    // Runs once to seed nations that were created before the new formula
    // (land × infra × age based, tech as multiplier) was introduced.
    // The popSeed flag in world.state.migrations prevents re-running.
    if (!this.state.migrations?.popSeed) {
        let seeded = 0;
        for (const [id, r] of this.rules) {
            const n = r.nation;
            if (n.land > 0 && n.infra > 0 && n.population === 0) {
                try {
                    this.refresh(r);
                    seeded++;
                } catch (e) {
                    console.error(`popSeed: failed to refresh nation ${n.name || id}:`, e.message);
                }
            }
        }
        this.state.migrations = { ...(this.state.migrations || {}), popSeed: true };
        this.save();
        if (seeded > 0) console.log(`popSeed migration: seeded population for ${seeded} nations`);
    }
    // ───────────────────────────────────────────────────────────────────────────
    // Explicit initial flush: advance() may no-op when no deadline has
    // passed, and seeded state must reach disk. Errors are logged and
    // counted here (the next transact retries loudly). Initial flush must
    // write the full state since nothing is marked dirty yet.
    try {
      this.flushPersist(true);
    } catch (e) {
      this.persistErrorCount++;
      persistLogger.error(`initial flush failed rev=${this.state.revision}: ${e.message}`);
    }
    // Do not catch up on missed ticks at startup; resume from current time.
    // this.advance(now());
  }
  restore(state, options = {}) {
    check(state.version === 1, "Unsupported world save version");
    this._terminalWrites = [];
    this.state = state;
    this.state.territories ||= {};
    // ── Map system boot: migrate legacy 51×51 saves or initialise a fresh world ──
    if (!this.state.mapExtent) {
      // Legacy save (no mapExtent at all): run full migration.
      _mapSys.migrateLegacySave(this, this.state, this.state);
    } else if (this.state.mapExtent.generatedCount === 0) {
      // State has a mapExtent shell but it's empty (fresh world): seed floor.
      _mapSys.initWorld(this.state);
    }
    // ─────────────────────────────────────────────────────────────────────────
    this.state.electionVotes ||= {};
    this.state.aid ||= {};
    this.state.sessions ||= {};
    this.state.mapLoot ||= {};
    this.state.globalWorld ||= {};
    this.state.citizens ||= {};
    this.state.bugReports ||= [];
    this.state.debugErrors ||= [];
    this.state.moderationHistory ||= [];
    this.state.grantLog ||= [];
    this.state.multiAccountFlags ||= [];
    this.state.lottery ||= { pool: 0, tickets: {}, nextTicketId: 1, drawings: [], currentDrawing: null, lastDrawing: null };
    if (!this.state.lottery.seeded10M) {
      this.state.lottery.pool = Math.max(this.state.lottery.pool || 0, 10_000_000);
      this.state.lottery.seeded10M = true;
    }
    this.state.worldBank ||= {};
    this.state.worldBank.currencyRates ||= {};
    for (const [key, cfg] of Object.entries(CURRENCIES)) {
      this.state.worldBank.currencyRates[key] ??= cfg.baseRate;
    }
    this.state.globalResources ||= {};
    this.state.tradeAidSlots ||= {};
    this.state.tutorialState ||= {};
    this.state.relics ||= { activeRelics: [], lastSpawnAt: 0, lastSpawnedRelicId: null, nextSpawn1At: 0, nextSpawn2At: 0, cycleStartedAt: 0, spawn1Fired: false, spawn2Fired: false };
    this.resourceSystem = new ResourceSystem();
    this.resourceSystem.initialize();
    tradeAidSystem.restore(this.state.tradeAidSlots);
    relicSystem.restore(this.state.relics);
    this.relicSystem = relicSystem; // expose so world-view.js can read live activeRelics
    // Market DB reference (market-elite-tokens, task 4.1): same manager
    // instance the bridge flushes through for this world's DB dir.
    this.marketDb = this.dbManager ? this.dbManager.get("market") : null;
    if (!this.state.worldBank.seeded) {
      this.state.worldBank.seeded = true;
    }
    // Seed World Bank inventory/targets for equipment keys & chests
    this.state.worldBank.inventory = this.state.worldBank.inventory || {};
    this.state.worldBank.targets = this.state.worldBank.targets || {};
    const wbKeys = { key1: 5, key2: 3, key3: 2, key4: 1, key5: 1 };
    const wbChests = { chest1: 10, chest2: 6, chest3: 4, chest4: 2 };
    for (const [k, v] of Object.entries(wbKeys)) {
      if (this.state.worldBank.inventory[k] === undefined) this.state.worldBank.inventory[k] = v;
      if (this.state.worldBank.targets[k] === undefined) this.state.worldBank.targets[k] = v;
    }
    for (const [k, v] of Object.entries(wbChests)) {
      if (this.state.worldBank.inventory[k] === undefined) this.state.worldBank.inventory[k] = v;
      if (this.state.worldBank.targets[k] === undefined) this.state.worldBank.targets[k] = v;
    }
    for (const treaty of Object.values(state.treaties)) {
      if (
        treaty.status === "active" &&
        treaty.type === "peace" &&
        !treaty.endsAt
      )
        treaty.endsAt = (treaty.acceptedAt || treaty.createdAt) + 30 * DAY;
    }
    this.state.election ||= {
      opensAt: state.startedAt + 30 * HOUR,
      endsAt: state.startedAt + 30 * HOUR + DAY,
      status: "scheduled",
      representatives: {},
    };
    this.rules.clear();
    for (const [id, saved] of Object.entries(state.nations)) {
      const r = createRules(state.day, saved);
      r.resourceSystem = this.resourceSystem;
      r.nation.relics = r.nation.relics || [];
      this.rules.set(id, r);
    }
    for (const w of Object.values(state.wars)) {
      // Hydrated/snapshot participantStats arrives as a plain object;
      // ensure() and war actions require a Map.
      if (w.participantStats && !(w.participantStats instanceof Map)) {
        w.participantStats = new Map(Object.entries(w.participantStats));
      }
      ensure(w);
    }
    for (const r of this.rules.values()) this.refresh(r, state.lastProcessed);
    this.sportsWrestlingMgr.restore(state);
    // Re-sync nation.wrestlingPromotion dual-store copies to the live engine
    // promotion objects (wrestling.json is source of truth; createRules
    // restored a separate serialized copy from nations.json).
    {
      const promos = this.sportsWrestlingMgr.wrestling?.promotions;
      for (const [id, r] of this.rules) {
        const promo = promos?.get(id);
        if (promo) r.nation.wrestlingPromotion = promo;
        else if (r.nation.wrestlingPromotion) delete r.nation.wrestlingPromotion;
      }
    }
    // Build per-account goal systems
    this.goalSystems = new Map();
    for (const [id, r] of this.rules) {
      const saved = state.goalSystemsState?.[id];
      let sys;
      if (saved) {
        try {
          sys = XPGoalsSystem.deserialize(saved);
        } catch (e) {
          console.error('Failed to deserialize goal system for', id, e.message);
          sys = new XPGoalsSystem();
        }
      } else {
        sys = new XPGoalsSystem();
      }
      sys.setRefs(r.player, r.nation);
      sys.setEquipmentSystem(equipmentSystem);
      if (!saved) {
        const now = this.clock();
        sys.generateGoalsForPeriod('daily');
        sys.generateGoalsForPeriod('weekly');
        sys.generateGoalsForPeriod('monthly');
        sys.lastReset = { daily: now - 1, weekly: now - 1, monthly: now - 1 };
      }
      this.goalSystems.set(id, sys);
    }
    // Migrate: remove old single-instance state key
    if (state.xpGoalsState) {
      delete state.xpGoalsState;
    }
    rankings.ensure(this);
    if (state.casino) casinoSystem.setState(state.casino);
    // Initialize casino data for all nations
    for (const r of this.rules.values()) {
      casinoSystem.ensureCasino(r.nation);
      r.casino = casinoSystem.getCasino(r.nation);
    }
    // Expire sessions belonging to accounts that never completed nation setup.
    // This ensures returning users see the nation creation form rather than a
    // blank game screen. Sessions for accounts WITH nations are left untouched.
    if (this.state.sessions && this.state.accounts) {
      const now = Date.now();
      for (const [token, session] of Object.entries(this.state.sessions)) {
        if (!session || session.expires <= now) continue;
        const accountId = session.id;
        if (accountId && this.state.accounts[accountId] && !this.state.nations?.[accountId]) {
          // Account exists but has no nation � expire this session so the
          // user is routed to nation setup on their next visit.
          session.expires = 0;
        }
      }
    }
    // Seed / re-discover AI nations (must run after all rules are restored).
    // Skipped on transact rollback (options.seed === false): seeding calls
    // register() -> transact(), so re-seeding from a rollback path recurses
    // whenever the original failure was inside register/flush.
    if (options.seed !== false) {
      this.aiManager.seed(this);
      // Seed / re-discover the Hive Mind alliance
      this.hivemindManager.seed(this);
    }
    
    // Set up notification event listeners
    this.setupNotificationListeners();
  }
  
  setupNotificationListeners() {
    const EventBus = require('../../core/event-system.js').EventBus;
    const self = this;
    
    // Situation spawned
    EventBus.on('situation_spawned', (data) => {
      const { event: instance, definition, type } = data;
      if (!instance.nationId || !self.notificationService) return;
      const account = self.state.accounts?.[instance.nationId];
      if (account) {
        const situationTypeLabel = type.charAt(0).toUpperCase() + type.slice(1);
        self.notificationService.create(account.id, 'situationSpawned', {
          title: `${situationTypeLabel} Situation`,
          body: `A new situation has arisen: ${definition.title || definition.name || 'Unknown situation'}.`,
          entityType: 'situation',
          entityId: instance.id
        });
      }
    });
    
    // Situation resolved
    EventBus.on('situation_resolved', (data) => {
      const { event: instance, definition } = data;
      if (!instance.nationId || !self.notificationService) return;
      const account = self.state.accounts?.[instance.nationId];
      if (account) {
        self.notificationService.create(account.id, 'situationResolved', {
          title: 'Situation Resolved',
          body: `The situation "${definition.title || definition.name || 'Unknown situation'}" has been resolved.`,
          entityType: 'situation',
          entityId: instance.id
        });
      }
    });
    
    // Research completed
    EventBus.on('research_completed_notification', (data) => {
      const { nationId, research } = data;
      if (!nationId || !self.notificationService || !research) return;
      const account = self.state.accounts?.[nationId];
      if (account) {
        self.notificationService.create(account.id, 'researchCompleted', {
          title: 'Research Completed',
          body: `Your researchers have completed: ${research.name || research.id}.`,
          entityType: 'research',
          entityId: research.id
        });
      }
    });
  }
  snapshot() {
    return clone({
      ...this.state,
      relics: {
        activeRelics: relicSystem.activeRelics,
        lastSpawnAt: relicSystem.lastSpawnAt,
        lastSpawnedRelicId: relicSystem.lastSpawnedRelicId,
        nextSpawn1At: relicSystem.nextSpawn1At,
        nextSpawn2At: relicSystem.nextSpawn2At,
        cycleStartedAt: relicSystem.cycleStartedAt,
        spawn1Fired: relicSystem.spawn1Fired,
        spawn2Fired: relicSystem.spawn2Fired,
      },
      sports: this.sportsWrestlingMgr.snapshot(),
      tradeAidSlots: tradeAidSystem.slots,
      casino: casinoSystem.getState(),
      goalSystemsState: Object.fromEntries(
        [...this.goalSystems.entries()].map(([id, sys]) => [id, sys.serialize()])
      ),
      tutorialState: this.state.tutorialState || {},
      nations: Object.fromEntries(
        [...this.rules].map(([id, r]) => [id, r.snapshot()]),
      ),
      // participantStats is a live Map; JSON clone would destroy it to {}.
      // Persist as a plain object (restore() re-Maps it before ensure()).
      wars: Object.fromEntries(
        Object.entries(this.state.wars || {}).map(([id, w]) => [id, {
          ...w,
          participantStats: w.participantStats instanceof Map
            ? Object.fromEntries(w.participantStats)
            : w.participantStats,
        }]),
      ),
    });
  }
  // Queue an explicit terminal LOG write (e.g. completed trade/aid) applied
  // by the next bridge flush inside the current transact. Cleared on rollback.
  queueTerminalWrite(domain, record) {
    (this._terminalWrites ||= []).push({ domain, record });
  }
  flushPersist(fullSnapshot = false) {
    if (!this.dbManager) return;
    if (fullSnapshot) {
      // Full snapshot: tell the bridge to flush every domain/record.
      bridge.flushFull(this, this.dbManager, this.state.revision);
    } else {
      bridge.flush(this, this.dbManager, this.state.revision, {
        dirtyDomains: this._dirtyDomains,
        dirtyRecords: this._dirtyRecords,
      });
    }
    this.writeMeta();
    this.clearDirty();
  }
  writeMeta() {
    if (!this.file) return;
    const meta = {
      version: 1,
      startedAt: this.state.startedAt,
      day: this.state.day,
      revision: this.state.revision,
      lastProcessed: this.state.lastProcessed,
      worldName: this.state.worldName,
      migrations: this.state.migrations || {},
    };
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    const fd = fs.openSync(tmp, "w", 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(meta, null, 2));
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    // On Windows the rename can transiently fail with EPERM/EBUSY while the
    // target is briefly locked (editor/antivirus); retry a few times instead
    // of failing the whole transaction.
    let renames = 0;
    for (;;) {
      try {
        fs.renameSync(tmp, this.file);
        break;
      } catch (err) {
        renames++;
        if (renames >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(err.code)) throw err;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150);
      }
    }
  }
  save() {
    // Compat: full bridge flush + slim meta (commit marker written last).
    if (typeof this.flushPersist === "function") this.flushPersist();
  }
  // Mark a domain (and optionally a record id within it) as dirty so the
  // persistence bridge only writes changed records on the next flush.
  markDirty(domain, id) {
    this._dirtyDomains.add(domain);
    if (id !== undefined) {
      let set = this._dirtyRecords.get(domain);
      if (!set) {
        set = new Set();
        this._dirtyRecords.set(domain, set);
      }
      set.add(String(id));
    }
  }
  getDirtyDomains() {
    return this._dirtyDomains;
  }
  getDirtyRecords(domain) {
    return this._dirtyRecords.get(domain);
  }
  clearDirty() {
    this._dirtyDomains.clear();
    this._dirtyRecords.clear();
  }
  transact(fn) {
    const previous = this.snapshot();
    const previousDirtyDomains = new Set(this._dirtyDomains);
    const previousDirtyRecords = new Map(this._dirtyRecords);
    try {
      const result = fn();
      rankings.record(this, this.processingAt ?? this.clock());
      this.state.revision++;
      // Stub-world harnesses may call transact via the prototype without a
      // dbManager; flushPersist is a no-op then (no file writes).
      if (typeof this.flushPersist === "function") this.flushPersist(false);
      return result;
    } catch (error) {
      // Rollback dirty tracking along with state so a failed transact
      // doesn't leave phantom dirty marks that would write bad data.
      this._dirtyDomains = previousDirtyDomains;
      this._dirtyRecords = previousDirtyRecords;
      this.restore(previous, { seed: false });
      throw error;
    }
  }
  nation(id) {
    return this.core.nation(id);
  }
  register(username, passwordHash, nationData, existingId = null) {
    username = text(username, "Username", 32, 2);
    check(
      /^[a-zA-Z0-9_ \-]+$/.test(username),
      "Username may contain letters, numbers, spaces, _ and -",
    );
    // Username uniqueness only applies when creating a brand-new account.
    if (!existingId) {
      check(
        !Object.values(this.state.accounts).some(
          (a) => a.username.toLowerCase() === username.toLowerCase(),
        ),
        "Username is already registered",
      );
    }
    const name = text(nationData.name, "Nation name", 60, 3);
    check(
      ![...this.rules.values()].some(
        (r) => r.nation.name.toLowerCase() === name.toLowerCase(),
      ),
      "Nation name is already registered",
    );
    check(own(this.base.colors, nationData.factionKey), "Choose a faction");
    check(
      own(this.base.governments, nationData.government),
      "Choose a government",
    );
    check(own(this.base.religions, nationData.religion), "Choose a religion");
    const pet = nationData.nationalPet || "none";
    const food = nationData.nationalFood || null;
    const water = nationData.nationalWater || null;
    const currency = nationData.currency || "epoch";
    return this.transact(() => {
      const id = existingId || randomUUID();
      this.markDirty("nations", id);
      this.markDirty("players", id);
      this.markDirty("accounts", id);
      this.markDirty("goals", id);
      const r = createRules(this.state.day);
      r.resourceSystem = this.resourceSystem;
      r.player.initialize({ username, playerId: id });
      r.nation.initialize({
        id,
        playerId: id,
        name,
        leader: username,
        government: nationData.government,
        religion: nationData.religion,
        factionKey: nationData.factionKey,
      });
      r.nation.founded = this.clock();
      r.nation.foundedDay = this.state.day;
      r.nation.primaryResource = nationData.primaryResource;
      r.nation.currency = currency;
      r.nation.nationalPet = pet;
      r.nation.nationalFood = food;
      r.nation.nationalWater = water;
      r.nation.factionJoinedAt = this.clock();
      r.nation.recruitmentBasis = {};
      r.nation.activeResearch = [];
      r.nation.completedResearch = [];
      r.nation.researchEffects = {};
      r.nation.researchPoints = 0;
      r.nation.relationships = {};
      r.nation.manufacturing = {};
      r.nation.relics = [];
      r.player.factionKey = nationData.factionKey;
      r.player.factionJoinDate = this.clock();
      r.nation.loans = [];
      casinoSystem.ensureCasino(r.nation);
      r.casino = casinoSystem.getCasino(r.nation);
      if (existingId) {
        // Account already exists (OAuth / returning session user): link it.
        // Seed the working-set account from its DB record so bridge upserts
        // never overwrite OAuth fields (email, googleId, ...) with a shell.
        const dbAcct = this.dbManager?.get("accounts")?.data.get(id);
        const { _rev, ...dbFields } = dbAcct || {};
        this.state.accounts[id] = { ...dbFields, ...(this.state.accounts[id] || {}) };
        this.state.accounts[id].id = id;
        this.state.accounts[id].username = username;
        this.state.accounts[id].nationId = id;
      } else {
        this.state.accounts[id] = { id, username, passwordHash };
      }
      this.rules.set(id, r);
      this.refresh(r);
      // Create per-account XPGoalsSystem
      const goalSys = new XPGoalsSystem();
      goalSys.setRefs(r.player, r.nation);
      goalSys.setEquipmentSystem(equipmentSystem);
      goalSys.generateGoalsForPeriod('daily');
      goalSys.generateGoalsForPeriod('weekly');
      goalSys.generateGoalsForPeriod('monthly');
      const now = this.clock();
      goalSys.lastReset = { daily: now - 1, weekly: now - 1, monthly: now - 1 };
      this.goalSystems.set(id, goalSys);
      return id;
    });
  }
  catalog() {
    return this.core.catalog();
  }
  refresh(r, at = this.processingAt ?? this.clock()) {
    return this.core.refresh(r, at);
  }
  affordability(n, cost) {
    return this.core.affordability(n, cost);
  }
  pay(n, cost, factor = 1) {
    return this.core.pay(n, cost, factor);
  }
  removeUnits(n, type, amount) {
    return this.core.removeUnits(n, type, amount);
  }

  actionQuote(id, action, data = {}) {
    return this.actionMgr.actionQuote(id, action, data);
  }
  command(id, action, data = {}, requestId) {
    return this.actionMgr.command(id, action, data, requestId);
  }
  runAction(r, action, data) {
    return this.actionMgr.runAction(r, action, data);
  }


  permissions(alliance, id) {
    const role = alliance?.members[id];
    return (
      this.base.allianceTemplates[alliance?.government]?.roles.find(
        (r) => r.id === role,
      )?.permissions || []
    );
  }
  hasPermission(alliance, id, permission) {
    const p = this.permissions(alliance, id);
    return p.includes("all") || p.includes(permission);
  }
  canFound(n) {
    if (n.allianceId) return false;
    if (n.wonders.allianceHeadquarters) return true;
    const best = Object.keys(n.relationships).find(
      (id) => n.relationships[id] === "bestFriend",
    );
    const pact = (a, b, types) =>
      Object.values(this.state.treaties).some(
        (t) =>
          t.status === "active" &&
          types.includes(t.type) &&
          [t.from, t.to].includes(a) &&
          [t.from, t.to].includes(b),
      );
    const friends = Object.keys(n.relationships).filter(
      (id) =>
        n.relationships[id] === "friend" &&
        pact(n.id, id, ["mutualDefense", "mutualAggression"]),
    );
    return (
      !!best &&
      friends.length >= 5 &&
      friends.every((id) =>
        pact(best, id, ["mutualDefense", "mutualAggression", "protectorate"]),
      )
    );
  }
  congress(at = this.clock()) {
    const factions = {};
    for (const key of Object.keys(this.base.colors)) {
      const nations = [...this.rules.values()]
        .map((r) => r.nation)
        .filter((n) => n.factionKey === key);
      const eligible = nations.filter(
        (n) => n.projects.broadcasting && at - n.factionJoinedAt >= DAY,
      );
      const totalEligible = [...this.rules.values()].filter(
        (r) => r.nation.projects.broadcasting,
      ).length;
      const broadcasting = nations.filter(
        (n) => n.projects.broadcasting,
      ).length;
      const seats = broadcasting
        ? 1 + Math.floor((broadcasting / Math.max(1, totalEligible)) * 20)
        : 0;
      const representatives = (this.state.election.representatives[key] || [])
        .filter((id) => eligible.some((n) => n.id === id))
        .slice(0, seats);
      factions[key] = {
        seats,
        representatives,
        eligible: eligible.map((n) => n.id),
        members: nations.length,
      };
    }
    return factions;
  }
  // ═════════════════════════════════════════════════════════════════════════════
  // CURRENCY RATES
  // ════════════════════════════════════════════════════════════════════════════
  getCurrencyRate(currencyKey) {
    const rates = (this.state.worldBank && this.state.worldBank.currencyRates) || {};
    const cfg = CURRENCIES[currencyKey];
    if (!cfg) return 100_000;
    return rates[currencyKey] !== undefined ? rates[currencyKey] : cfg.baseRate;
  }
  getCurrencyConfig() {
    const rates = (this.state.worldBank && this.state.worldBank.currencyRates) || {};
    const out = {};
    for (const [key, cfg] of Object.entries(CURRENCIES)) {
      out[key] = { ...cfg, rate: rates[key] !== undefined ? rates[key] : cfg.baseRate };
    }
    return out;
  }
  // ═════════════════════════════════════════════════════════════════════════════
  // MULTI-CURRENCY PAYMENT CORE (world-bank-fix, Task 1.2)
  // One foreign-currency point is worth its live rate in aurel.
  // currencyBalances.aurel counts 1:1 with money.
  // ═════════════════════════════════════════════════════════════════════════════
  balanceFor(n) {
    let value = Math.max(0, n.money || 0);
    const balances = n.currencyBalances;
    if (!balances) return value;
    for (const [key, bal] of Object.entries(balances)) {
      if (!bal || bal <= 0) continue;
      value += bal * this.getCurrencyRate(key);
    }
    return value;
  }

  affordabilityMulti(n, cost) {
    const money = (cost && cost.money) || 0;
    // Prototype-qualified call: works when `this` is a minimal harness that
    // only provides getCurrencyRate (see tests/world-payment-core.test.js).
    if (World.prototype.balanceFor.call(this, n) + 1e-9 < money) {
      return [`Need ${money.toLocaleString()} money`];
    }
    return [];
  }

  payMulti(n, cost) {
    const money = (cost && cost.money) || 0;
    if (World.prototype.affordabilityMulti.call(this, n, { money }).length > 0) {
      return false;
    }

    let remaining = money;
    const moneyBal = Math.max(0, n.money || 0);
    const fromMoney = Math.min(moneyBal, remaining);
    n.money = moneyBal - fromMoney;
    remaining -= fromMoney;

    if (remaining > 0 && n.currencyBalances) {
      const balances = n.currencyBalances;

      // Epoch balance is money-equivalent 1:1.
      const epochBal = Math.max(0, balances.epoch || 0);
      if (epochBal > 0) {
        const fromEpoch = Math.min(epochBal, remaining);
        balances.epoch = epochBal - fromEpoch;
        remaining -= fromEpoch;
      }

      if (remaining > 0) {
        // Foreign balances in descending live-rate order, floored conversions.
        const foreign = Object.entries(balances)
          .filter(([key, bal]) => key !== 'epoch' && bal > 0)
          .sort(
            (a, b) =>
              this.getCurrencyRate(b[0]) - this.getCurrencyRate(a[0]),
          );
        for (const [key, bal] of foreign) {
          const rate = this.getCurrencyRate(key);
          if (!rate || rate <= 0) continue;
          const need = remaining / rate;
          const spend = Math.min(bal, Math.ceil(need));
          balances[key] = bal - spend;
          remaining -= spend * rate;
          if (remaining <= 0) break;
        }
      }
    }
    return true;
  }

  creditMulti(n, amount) {
    const primary = n.currency;
    if (!n.currencyBalances) {
      n.money = (n.money || 0) + amount;
      return;
    }
    const rate = this.getCurrencyRate(primary) || 100_000;
    n.currencyBalances[primary] =
      (n.currencyBalances[primary] || 0) + Math.floor(amount / rate);
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // LOAN LIMIT (world-bank-fix, Task 4.2)
  // Returns the remaining credit available to a nation:
  //   max(90 × floor(taxRevenue), 250_000) − total owed on active loans, min 0
  // ═════════════════════════════════════════════════════════════════════════════
  loanLimitFor(n) {
    const cap = Math.max(90 * Math.floor(n.taxRevenue || 0), 250_000);
    const activeOwed = (n.loans || [])
      .filter((l) => l.status === 'active')
      .reduce((s, l) => s + (l.owed || 0), 0);
    return Math.max(0, cap - activeOwed);
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // AUTO REPAYMENTS (world-bank-fix, Task 5.2)
  // Per-turn, per-nation: pay floor(taxRevenue × 0.15) split across active loans
  // proportionally by owed amount; interest (payment × loan.rate) routes into
  // world.state.lottery.pool; payments clamped to available multi-currency funds.
  //
  // Algorithm 4 from design.md.
  // ═════════════════════════════════════════════════════════════════════════════
  processAutoRepayments(n) {
    const active = (n.loans || []).filter((l) => l.status === 'active' && l.owed > 0);
    if (active.length === 0) return;

    const budget = Math.floor((n.taxRevenue || 0) * 0.15);
    if (budget <= 0) return;

    const payable = Math.min(budget, Math.floor(this.balanceFor(n)));
    if (payable <= 0) return;

    const totalOwed = active.reduce((s, l) => s + l.owed, 0);
    if (totalOwed <= 0) return;

    // Ensure lottery pool is initialised.
    if (!this.state.lottery) this.state.lottery = {};
    if (typeof this.state.lottery.pool !== 'number') this.state.lottery.pool = 0;

    let totalPaid = 0;
    let totalInterest = 0;

    for (const loan of active) {
      // Proportional share of the payable budget for this loan.
      const rawPayment = Math.floor(payable * loan.owed / totalOwed);
      // Actual deduction is capped to what is still owed (prevents over-payment).
      const actualPayment = Math.min(rawPayment, loan.owed);
      const interest = Math.floor(actualPayment * (loan.rate || 0.2));

      loan.owed = Math.max(0, loan.owed - rawPayment);
      if (loan.owed <= 0) loan.status = 'repaid';

      totalPaid += actualPayment;
      totalInterest += interest;
    }

    this.state.lottery.pool += totalInterest;
    this.payMulti(n, { money: totalPaid });
  }


  // -- Currency cost modifier (spec: currency-investment, Tasks 8/9/10) --------
  // Returns the arithmetic mean of the 5 currencies OTHER than excludeKey.
  // The player's own currency is excluded so it doesn't contaminate the benchmark.
  worldAvgCurrencyRate(excludeKey) {
    const rates = (this.state.worldBank && this.state.worldBank.currencyRates) || {};
    const others = Object.entries(rates).filter(([k]) => k !== excludeKey);
    if (others.length === 0) return 100_000;
    const sum = others.reduce((s, [, v]) => s + (Number.isFinite(v) ? v : 100_000), 0);
    return sum / others.length;
  }

  // Returns the currency-weighted cost modifier for a nation.
  // modifier < 1 when player currency is strong (costs cheaper),
  // modifier > 1 when player currency is weak (costs more expensive).
  currencyCostModifier(nation) {
    const BASE_RATE = 100_000;
    const K_UP   = 0.01086;  // gentle slope up (strong currency = cheaper)
    const K_DOWN = 0.02172;  // steeper slope down (weak currency = pricier)
    const currencyKey = nation?.currency;
    const rate    = this.getCurrencyRate(currencyKey);
    const avgRate = this.worldAvgCurrencyRate(currencyKey);
    const ref     = (BASE_RATE + avgRate) / 2;
    const lnRatio = Math.log(rate / ref);
    if (!Number.isFinite(lnRatio)) return 1.0;
    const modifier = rate >= ref
      ? 1 - lnRatio * K_UP
      : 1 - lnRatio * K_DOWN;
    return Number.isFinite(modifier) ? modifier : 1.0;
  }
  worldBankPrice(resourceKey, stage = null, nation = null) {
    const price = this.resourceSystem.getWorldBankPrice(
      resourceKey,
      stage,
      this.state.globalResources,
      nation || null,
      this.state.worldBank,
    );
    return price.buyPrice;
  }
  forumAccess(n, scope) {
    return scope === "world"
      ? !!(n.projects.broadcasting && n.wonders.internet)
      : !!n.projects.broadcasting;
  }
  nextDeadline() {
    const last = this.state.lastProcessed || this.state.startedAt;
    const nextUtcHour = Math.floor(last / HOUR) * HOUR + HOUR;
    let next = Math.min(
      rankings.deadline(this),
      nextUtcHour,
      this.state.election.status === "scheduled"
        ? this.state.election.opensAt
        : this.state.election.endsAt,
    );
    next = Math.min(next, this.sportsWrestlingMgr.nextDeadline());
    for (const a of Object.values(this.state.aid))
      if (["pending", "accepted", "returning"].includes(a.status))
        next = Math.min(next, a.endsAt);
    for (const t of Object.values(this.state.treaties)) {
      if (t.status === "pending") next = Math.min(next, t.expiresAt);
      else if (t.status === "active" && t.endsAt)
        next = Math.min(next, t.endsAt);
    }
    for (const r of this.rules.values()) {
      for (const penalty of r.nation.diplomaticPenalties || [])
        next = Math.min(next, penalty.endsAt);
    }
    for (const r of this.rules.values())
      for (const task of r.nation.activeResearch)
        next = Math.min(next, task.endsAt);
    for (const m of Object.values(this.state.motions)) {
      if (m.status.includes("voting")) next = Math.min(next, m.endsAt);
      else if (m.status === "passed" && m.effectEndsAt)
        next = Math.min(next, m.effectEndsAt);
    }
    for (const w of Object.values(this.state.wars))
      if (w.status !== "ended") next = Math.min(next, w.endsAt);
    return next;
  }
  advance(now) {
    if (this.nextDeadline() > now) return false;
    try {
      this.transact(() => {
        // Daily cleanup of old read notifications (once per day)
        if (!this.state.lastNotificationCleanup || now - this.state.lastNotificationCleanup > 24 * 60 * 60 * 1000) {
          this.state.lastNotificationCleanup = now;
          if (this.notificationService) {
            this.notificationService.cleanup().catch(e => console.error('Notification cleanup failed:', e.message));
          }
        }
        while (this.nextDeadline() <= now) {
          const at = this.nextDeadline();
          this.state.lastProcessed = at;
          this.processingAt = at;
          this.sportsWrestlingMgr.process(at);
          const election = this.state.election;
          if (election.status === "scheduled" && election.opensAt <= at) {
            election.status = "voting";
            // Election started - notify all eligible voters
            if (this.notificationService) {
              for (const [faction, c] of Object.entries(this.congress(at))) {
                for (const voterId of Object.keys(this.state.electionVotes)) {
                  const voterRule = this.rules.get(voterId);
                  if (voterRule && voterRule.nation.factionKey === faction && voterRule.nation.projects.broadcasting) {
                    const account = this.state.accounts?.[voterId];
                    if (account) {
                      this.notificationService.create(account.id, 'electionEvent', {
                        title: 'Election Voting Opened',
                        body: `Congress elections for ${faction} have opened. Cast your vote!`,
                        entityType: 'election',
                        entityId: election.id || 'congress'
                      });
                    }
                  }
                }
              }
            }
          }
          if (election.status === "voting" && election.endsAt <= at) {
            // Track votes cast
            for (const [voterId, targets] of Object.entries(this.state.electionVotes)) {
              const voterRule = this.rules.get(voterId);
              if (voterRule) {
                const voterNation = voterRule.nation;
                voterNation.statistics.votesCasted = (voterNation.statistics.votesCasted || 0) + (targets?.length || 0);
              }
            }
            
            for (const [faction, c] of Object.entries(this.congress(at))) {
              const ballots = Object.entries(this.state.electionVotes)
                .filter(([id]) => {
                  const voter = this.nation(id).nation;
                  return (
                    voter.factionKey === faction && voter.projects.broadcasting
                  );
                })
                .flatMap(([, targets]) => targets);
              election.representatives[faction] = c.eligible
                .filter((id) => ballots.includes(id))
                .sort(
                  (a, b) =>
                    ballots.filter((v) => v === b).length -
                      ballots.filter((v) => v === a).length ||
                    a.localeCompare(b),
                )
                .slice(0, c.seats);
              // Award XP to newly elected congress representatives
              try {
                election.representatives[faction].forEach((repId) => {
                  const repR = this.rules.get(repId);
                  if (repR) {
                    // Track times elected to congress
                    repR.nation.statistics.timesElectedCongress = (repR.nation.statistics.timesElectedCongress || 0) + 1;
                    
                    const sys = this.goalSystems.get(repId);
                    if (sys) sys.awardXP('electedCongress', 1, { faction, electedAt: now });
                  }
                });
              } catch(e) {}
            }
              this.state.electionVotes = {};
              // Election ended - notify all eligible voters of results
              if (this.notificationService) {
                for (const [faction, c] of Object.entries(this.congress(at))) {
                  const representatives = election.representatives[faction] || [];
                  const repNames = representatives.map(id => this.rules.get(id)?.nation?.name).filter(Boolean).join(', ') || 'None';
                  for (const voterId of Object.keys(this.state.electionVotes)) {
                    const voterRule = this.rules.get(voterId);
                    if (voterRule && voterRule.nation.factionKey === faction && voterRule.nation.projects.broadcasting) {
                      const account = this.state.accounts?.[voterId];
                      if (account) {
                        this.notificationService.create(account.id, 'electionEvent', {
                          title: 'Election Results',
                          body: `Congress election for ${faction} has ended. Elected: ${repNames}.`,
                          entityType: 'election',
                          entityId: election.id || 'congress'
                        });
                      }
                    }
                  }
                  // Also notify the elected representatives
                  for (const repId of representatives) {
                    const repAccount = this.state.accounts?.[repId];
                    if (repAccount) {
                      this.notificationService.create(repAccount.id, 'electionEvent', {
                        title: 'Elected to Congress!',
                        body: `You have been elected as a representative for ${faction}!`,
                        entityType: 'election',
                        entityId: election.id || 'congress'
                      });
                    }
                  }
                }
              }
              election.opensAt += 30 * HOUR;
            election.endsAt = election.opensAt + DAY;
            election.status = "scheduled";
          }
          for (const aid of Object.values(this.state.aid))
            if (
              ["pending", "accepted", "returning"].includes(aid.status) &&
              aid.endsAt <= at
            ) {
              if (aid.type === "money" && aid.status !== "accepted") {
                const sender = this.nation(aid.from);
                if (sender && sender.nation) sender.nation.money += aid.amount;
              }
              aid.status = aid.status === "accepted" ? "completed" : "returned";
              this.queueTerminalWrite?.("trades", { ...aid, id: aid.id, kind: "aid" });
              delete this.state.aid[aid.id];
            }
          for (const treaty of Object.entries(this.state.treaties)) {
            const [treatyId, t] = treaty;
            if (
              (t.status === "pending" && t.expiresAt <= at) ||
              (t.status === "active" &&
                t.endsAt &&
                t.endsAt <= at)
            )
              delete this.state.treaties[treatyId];
          }
          for (const r of this.rules.values()) {
            const n = r.nation;
            // Laboratory income diversion: labs divert % of tax revenue to research points each turn
            const labCount = Math.min(n.improvements?.researchLab || 0, 4);
            if (labCount > 0) {
              let rate = 0.025;
              if (n.projects.advancedResearch === 5) rate = 0.035;
              if (n.wonders.grandResearchAcademy) rate += 0.015;
              const researchIncome = Math.floor(n.taxRevenue * rate * labCount);
              n.researchPoints = (n.researchPoints || 0) + researchIncome;
            }
            // Fund active research from research points
            for (const task of n.activeResearch) {
              const available = Math.min(n.researchPoints, task.goal - task.progress);
              task.progress += available;
              n.researchPoints -= available;
            }
            // Complete finished research
            for (const task of n.activeResearch.filter((t) => t.progress >= t.goal)) {
              n.completedResearch.push(task.key);
              for (const [key, value] of Object.entries(r.research[task.key].effects))
                n.researchEffects[key] = (n.researchEffects[key] || 0) + value;
              r.player._onResearchCompleted();
            }
            n.activeResearch = n.activeResearch.filter((task) => task.progress < task.goal);
          }
          for (const m of Object.values(this.state.motions)) {
            if (m.status === "passed" && m.effectEndsAt && m.effectEndsAt <= at) {
              delete this.state.motions[m.id];
              continue;
            }
            if (!m.status.includes("voting") || m.endsAt > at) continue;
            const tally = (votes) => ({
              for: votes.filter((v) => v.vote === "for").length,
              against: votes.filter((v) => v.vote === "against").length,
              abstain: votes.filter((v) => v.vote === "abstain").length,
            });
            if (m.scope === "world" && m.status === "faction_voting") {
              m.factionResults = {};
              for (const [faction, c] of Object.entries(this.congress(at))) {
                const t = tally(
                  Object.values(m.votes).filter((v) => v.faction === faction),
                );
                m.factionResults[faction] = {
                  ...t,
                  seats: c.seats,
                  position:
                    t.for > t.against
                      ? "for"
                      : t.against > t.for
                        ? "against"
                        : "abstain",
                };
              }
              m.status = "world_voting";
              m.endsAt = at + 2 * DAY;
              continue;
            }
            let support;
            if (m.scope === "color") {
              const t = tally(Object.values(m.votes));
              support = t.for / Math.max(1, t.for + t.against + t.abstain);
            } else {
              const results = Object.values(m.factionResults);
              support =
                results
                  .filter((v) => v.position === "for")
                  .reduce((s, v) => s + v.seats, 0) /
                Math.max(
                  1,
                  results.reduce((s, v) => s + v.seats, 0),
                );
            }
            m.support = support;
            m.status = support >= m.threshold ? "passed" : "failed";
            if (this.aiManager?.notifyEvent && m.proposerId) {
              this.aiManager.notifyEvent(this, m.status === "passed" ? "motionPassed" : "motionFailed", { nationId: m.proposerId });
            }
            const def = this.base.motionTypes[m.type];
            m.effectEndsAt = def?.neutral ? null : at + (m.parameters.duration || 7) * DAY;
            
            // Track passed/failed motions for proposer
            const proposerNation = m.author ? this.nation(m.author)?.nation : null;
            if (proposerNation) {
              if (m.scope === "world") {
                if (m.status === "passed") {
                  proposerNation.statistics.worldForumMotionsPassed = (proposerNation.statistics.worldForumMotionsPassed || 0) + 1;
                  if (m.type === "CALENDAR_REFORM" || m.type === "WORLD_CALENDAR_REFORM") {
                    proposerNation.statistics.worldForumCalendarReforms = (proposerNation.statistics.worldForumCalendarReforms || 0) + 1;
                  }
                } else {
                  proposerNation.statistics.worldForumMotionsFailed = (proposerNation.statistics.worldForumMotionsFailed || 0) + 1;
                }
              } else if (m.scope === "color") {
                if (m.status === "passed") {
                  proposerNation.statistics.colorForumMotionsPassed = (proposerNation.statistics.colorForumMotionsPassed || 0) + 1;
                  if (m.type === "COLOR_CALENDAR_REFORM" || m.type === "CALENDAR_REFORM") {
                    proposerNation.statistics.colorForumCalendarReforms = (proposerNation.statistics.colorForumCalendarReforms || 0) + 1;
                  }
                } else {
                  proposerNation.statistics.colorForumMotionsFailed = (proposerNation.statistics.colorForumMotionsFailed || 0) + 1;
                }
              }
            }
            
            if (m.status === "passed") {
              if (m.type === "WORLD_NAME_CHANGE")
                this.state.worldName = m.parameters.newWorldName;
            }
            if (m.status === "failed") {
              delete this.state.motions[m.id];
            }
          }
          this.warMgr.process(this, at);
          for (const w of Object.values(this.state.wars)) {
            if (w.status === "ended" || w.endsAt > at) continue;
            if (w.status === "preparing") {
              w.status = "active";
              w.round = 1;
            } else {
              const a = w.attacker,
                b = w.defender,
                totals = sidesDamage(w);
              this.militaryMgr.processRoundCasualties(w);
              if (totals.attacker !== totals.defender)
                w.wins[totals.attacker > totals.defender ? a : b]++;
              if (Math.max(...Object.values(w.wins)) >= 2 || w.round === 3) {
                w.status = "ended";
                w.result =
                  w.wins[a] === w.wins[b]
                    ? "Draw"
                    : w.wins[a] > w.wins[b]
                      ? a
                      : b;
                // Zero all counter pool entries on war end (units are destroyed, not returned)
                for (const nationId of (w.participants || [])) {
                  if (w.counterUnits && w.counterUnits[nationId]) {
                    for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
                      w.counterUnits[nationId][type] = 0;
                    }
                  }
                }
                for (const id of w.participants) {
                  const r = this.nation(id),
                    n = r.nation;
                  if (w.result === "Draw") continue;
                  const won =
                    sideOf(w, w.result) ===
                    sideOf(w, id);
                  if (won) r.player._onBattleWon();
                  else r.player._onBattleLost();
                  n.statistics[won ? "warsWon" : "warsLost"] =
                    (n.statistics[won ? "warsWon" : "warsLost"] || 0) + 1;
                  n.temporaryEffects ||= [];
                  n.temporaryEffects.push({
                    type: won ? "happinessBonus" : "happinessReduction",
                    amount: won ? 5 : 3,
                    turnsRemaining: won ? 72 : 48,
                  });
                }
                
                // Create war ended notification for all participants
                if (this.notificationService) {
                  for (const id of w.participants) {
                    const account = this.state.accounts?.[id];
                    if (account) {
                      const accountNation = this.rules.get(id)?.nation;
                      const resultText = w.result === "Draw" 
                        ? "The war ended in a draw."
                        : (w.result === id ? "You won the war!" : "You lost the war.");
                      this.notificationService.create(account.id, 'warEnded', {
                        title: 'War Ended',
                        body: `${accountNation?.name || 'Your nation'}: ${resultText}`,
                        entityType: 'war',
                        entityId: w.id
                      });
                    }
                  }
                }
                
                // Notify AI system of war outcome
                if (this.aiManager?.notifyEvent) {
                  if (w.result !== 'Draw') {
                    const winnerId = w.result;
                    const loserId = w.participants.find(pid => pid !== w.result);
                    this.aiManager.notifyEvent(this, 'warWon', { winnerId, participants: w.participants });
                    this.aiManager.notifyEvent(this, 'warLost', { loserId, opponentId: winnerId });
                  }
                }
              } else {
                w.round++;
                w.damage = Object.fromEntries(
                  w.participants.map((id) => [id, 0]),
                );
                
                // Create war round end notification for all participants
                if (this.notificationService) {
                  for (const id of w.participants) {
                    const account = this.state.accounts?.[id];
                    if (account) {
                      this.notificationService.create(account.id, 'warRoundEnd', {
                        title: `War Round ${w.round - 1} Ended`,
                        body: `Round ${w.round - 1} of your war has concluded. Round ${w.round} begins in 4 hours.`,
                        entityType: 'war',
                        entityId: w.id
                      });
                    }
                  }
                }
              }
            }
            w.endsAt = at + 4 * HOUR;
          }
          const atDate = new Date(at);
          if (atDate.getUTCHours() === 0) {
            this.state.day++;
            // A day turn mutates every nation's state (money, population,
            // upkeep, production, etc.). Mark every nation dirty so the
            // dirty-only flush below persists these turn changes to disk.
            for (const r of this.rules.values()) this.markDirty("nations", r.nation.id);
            // Day processing also mutates global/collection domains
            // (treaties, aid/offers stored in trades, motions, wars,
            // worldbank, lottery, relics, global, votes). Mark whole
            // domains dirty since they are keyed by UUID/composite id.
            this.markDirty("treaties");
            this.markDirty("trades");
            this.markDirty("motions");
            this.markDirty("wars");
            this.markDirty("worldbank");
            this.markDirty("votes");
            this.markDirty("global");
            this.markDirty("relics");
            this.markDirty("sports-basketball");
            this.markDirty("sports-hockey");
            this.markDirty("sports-soccer");
            this.markDirty("sports-football");
            this.markDirty("sports-meta");
            this.markDirty("wrestling");
            this.markDirty("market");
            this.markDirty("casino");
            this.markDirty("alliances");
            // Periodic full snapshot for crash recovery / restart boot.
            // Runs once per game-day so the full state is persisted to disk
            // regularly even if dirty tracking misses a mutation between
            // per-action flushes. Configurable via EMPIRE_FULL_SNAPSHOT_SEC.
            const fullSnapshotSec = Number(process.env.EMPIRE_FULL_SNAPSHOT_SEC || 86400);
            const nowMs = this.clock();
            const lastFull = this.state.lastFullSnapshotMs || 0;
            if (fullSnapshotSec > 0 && nowMs - lastFull >= fullSnapshotSec * 1000) {
              this.state.lastFullSnapshotMs = nowMs;
              this.flushPersist(true);
            } else {
              // Normal per-tick flush (dirty-only).
              this.flushPersist(false);
            }
            // Currency rates update once per game-day (not per nation) —
            try {
              this.currencyMgr.updateRates(this);
            } catch (e) {
              console.error("currencyMgr.updateRates failed:", e.message);
            }
            // Real-time relic spawn checks and expiry (runs every turn)
            {
              const relicNow = at; // at = wall-clock ms, already in scope
              relicSystem.checkSpawns(this, relicNow);
              relicSystem.decayRelics(this, relicNow);
              this.state.relics = {
                activeRelics: relicSystem.activeRelics,
                lastSpawnAt: relicSystem.lastSpawnAt,
                lastSpawnedRelicId: relicSystem.lastSpawnedRelicId,
                nextSpawn1At: relicSystem.nextSpawn1At,
                nextSpawn2At: relicSystem.nextSpawn2At,
                cycleStartedAt: relicSystem.cycleStartedAt,
                spawn1Fired: relicSystem.spawn1Fired,
                spawn2Fired: relicSystem.spawn2Fired,
              };
            }
            this.turnTechMaximum = Math.max(
              0,
              ...[...this.rules.values()].map((r) => r.nation.tech),
            );
            for (const r of this.rules.values()) {
              r.setDay(this.state.day);
              this.processTurn(r);
              // Map loot key/chest spawn rolls (Task 6.2) — after each
              // nation's turn calculations, per design integration points.
              try {
                try {
                  r.nation.equipmentLuckBonus =
                    equipmentSystem.getNationBonuses(r.nation).luck || 0;
                } catch (e) {}
                _lootSys.runSpawnTurn(this.state, r, this.state.day);
              } catch (e) {
                console.error("Map loot spawn error:", e.message);
              }
            }
            // Map loot expiry sweep (Task 8.2) — end of Game_Turn, after all
            // nations have spawned/claimed for this turn.
            try {
              _lootSys.expireLoot(this.state, this.state.day);
            } catch (e) {
              console.error("Map loot expiry error:", e.message);
            }
            // Check UTC period resets for each account's goal system
            const goalNow = this.processingAt ?? this.clock();
            for (const [, sys] of this.goalSystems) {
              sys.checkPeriodResets(goalNow);
            }
            this.warMgr.collectDebts();
            tradeAidSystem.processFalloffs(this);
            this.sportsWrestlingMgr.turn(at, this.state.day);
            for (const offer of Object.values(this.state.offers))
              if (
                offer.status === "returning" &&
                offer.returnDay <= this.state.day
              ) {
                const n = this.nation(offer.owner).nation;
                if (offer.side === "buy") n.money += offer.amount * offer.price;
                else n.resources[offer.resource] += offer.amount;
                offer.status = "returned";
                this.queueTerminalWrite?.("trades", { ...offer, kind: "offer" });
                delete this.state.offers[offer.id];
              }
            this.diseaseMgr.rollGlobalDiseaseSpawn();
            this.lotteryMgr.runLotteryDrawing();
            // AI nations take their daily action after all player turns resolve
            this.aiManager.tick(this);
            // Hive Mind alliance management tick
            this.hivemindManager.tick(this);
          }
          for (const r of this.rules.values()) this.refresh(r);
          rankings.record(this, at);
        }
      });
    } finally {
      delete this.processingAt;
    }
    return true;
  }
  processTurn(r) {
    const n = r.nation;
    // Apply relic stat boosts at start of turn (before resource/food/water calcs)
    relicSystem.applyBoosts(n, r.player);
    n.processTemporaryEffects();
    this.refresh(r);
    // Step demographics: age cohorts, births/deaths, job allocation (P1)
    if (n.demographics) {
      const ctx = { currentTurn: this.state.turn, population: n.population };
      stepDemographics(n, ctx);
      calculateJobs(n);
    }
    if (n.motionModifiers.techSharing) {
      const sharing = n.motionModifiers.techSharing;
      n.tech += Math.max(
        0,
        Math.floor(
          ((Math.min(this.turnTechMaximum, sharing.threshold) - n.tech) *
            sharing.rate) /
            100,
        ),
      );
      this.refresh(r);
    }
    // Staged resource system: mineral production, stage aging, 2:1 transitions,
    // and food/water production (plan §10.5)
    r.resourceSystem.processTurn(n);
    r.resourceSystem.processFoodWater(n);
    this.refresh(r);
    if (this.aiManager?.notifyEvent && (n.happiness || 0) > 75) {
      this.aiManager.notifyEvent(this, "happinessHigh", { nationId: n.id });
    }
    // Equipment durability decay (flat 1/turn on equipped items)
    equipmentSystem.processTurn(n);
    // Track login streak - treat processTurn as daily login activity
    this.loginMgr.updateLoginDate(n);
    this.loginMgr.grantLoginChest(n);
    // Elite day processing (market-elite-tokens, Req 7.5/7.7) � tenure + grace eval
    if (this.marketMgr) this.marketMgr.processEliteDay(this.processingAt ?? this.clock());
    // Award XP for resource production (raw and manufactured per mineral)
    try {
      const prod = n.resourceProduction || {};
      const rawProduced = prod.rawProduced || {};
      const manufacturedProduced = prod.manufacturedProduced || {};
      const nationGoalSys = this.goalSystems.get(n.id);
      for (const mineral of ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline']) {
        const rawAmt = rawProduced[mineral] || 0;
        const manuAmt = manufacturedProduced[mineral] || 0;
        if (rawAmt > 0 && nationGoalSys) {
          nationGoalSys.awardXP('produceRaw', rawAmt, { resourceKey: mineral, nation: n });
        }
        if (manuAmt > 0 && nationGoalSys) {
          nationGoalSys.awardXP('produceManufactured', manuAmt, { resourceKey: mineral, nation: n });
        }
      }
    } catch(e) {}
    // Goal-based chest rewards: monthly login chest on day % 30
    try {
      if (this.state.day % 30 === 0) {
        this.loginMgr.grantMonthlyLoginChest(n);
      }
      // Yearly reset for chest stacks (chest3/chest4 accumulation)
      if (this.state.day % 365 === 0) {
        if (n.equipment && n.equipment.chestStacks) {
          n.equipment.chestStacks.chest3 = 0;
          n.equipment.chestStacks.chest4 = 0;
        }
        // Also reset chest counts in nation.equipment.chests for yearly reset
        if (n.equipment && n.equipment.chests) {
          n.equipment.chests.chest3 = 0;
          n.equipment.chests.chest4 = 0;
        }
      }
    } catch(e) {}
    // Apply active food/water timed bonuses exactly once per turn
    this.resourceSystem.applyActiveBonuses(n);
    const upkeep = n.calculateDailyMaintenanceCosts();
    let costs = { money: upkeep.money };
    for (const key of Object.keys(costs))
      costs[key] *= n.motionModifiers.upkeep;
    // Add building upkeep � apply gov/religion landUpkeepModifier and infraUpkeepModifier
    let buildingUpkeepTotal = 0;
    // Improvements: small upkeep (reduced by landUpkeepModifier from gov/religion)
    buildingUpkeepTotal += ((n.improvements ? Object.values(n.improvements).reduce((a,b)=>a+b,0) : 0) * 25000) * (n.landUpkeepModifier || 1);
    // Projects: medium upkeep (reduced by infraUpkeepModifier from gov/religion)
    buildingUpkeepTotal += ((n.projects ? Object.values(n.projects).reduce((a,b)=>a+b,0) : 0) * 125000) * (n.infraUpkeepModifier || 1);
    // Wonders: high upkeep (no modifier � wonders are always full cost)
    buildingUpkeepTotal += (n.wonders ? Object.values(n.wonders).reduce((a,b)=>a+b,0) : 0) * 625000;
    costs.money += buildingUpkeepTotal * (n.motionModifiers.upkeep || 1);
    // Bill stacking: pay if affordable, otherwise accumulate with growing penalty
    n.militaryMaintenanceDeficit = this.affordability(n, costs).length > 0;
    if (!n.militaryMaintenanceDeficit) {
      this.pay(n, costs);
    } else {
      n.stackedBills = (n.stackedBills || 0) + Math.floor(costs.money);
      n.stackedBillsTurns = (n.stackedBillsTurns || 0) + 1;
    }
    // Apply compound interest on stacked bills once past BILL_STACK_THRESHOLD (24 turns)
    if ((n.stackedBills || 0) > 0 && (n.stackedBillsTurns || 0) >= 24) {
      const billRate = this.currencyMgr.calculateBillInterestRate(n, this);
      n.lastBillInterestRate = billRate;
      const billInterest = this.currencyMgr.calculateBillInterest(n.stackedBills, n.stackedBillsTurns, billRate);
      if (billInterest > 0) {
        n.stackedBills += Math.floor(billInterest);
        if (this.state.lottery) this.state.lottery.pool = (this.state.lottery.pool || 0) + Math.floor(billInterest);
      }
    }
    // Clear deficit flag and counter when bills are fully paid off
    if ((n.stackedBills || 0) === 0) {
      n.militaryMaintenanceDeficit = false;
      n.stackedBillsTurns = 0;
    }
    // Tax stacking: accumulate instead of auto-crediting � player must collect via collectTaxes action
    const thisTurnTax = Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3);
    n.stackedTaxes = (n.stackedTaxes || 0) + thisTurnTax;
    n.stackedTaxesTurns = (n.stackedTaxesTurns || 0) + 1;
    // Apply compound interest on stacked taxes once past TAX_STACK_THRESHOLD (12 turns)
    if ((n.stackedTaxesTurns || 0) >= 12) {
      const taxRate = this.currencyMgr.calculateTaxInterestRate(n, this);
      n.lastTaxInterestRate = taxRate;
      const taxInterest = this.currencyMgr.calculateTaxInterest(n.stackedTaxes, n.stackedTaxesTurns, taxRate);
      if (taxInterest > 0) {
        n.stackedTaxes += Math.floor(taxInterest);
        if (this.state.lottery) this.state.lottery.pool = (this.state.lottery.pool || 0) + Math.floor(taxInterest);
      }
    }
    const limits = this.buildingMgr.limits(r);
    const production = {
      missiles:
        (n.projects.missileSilo || 0) * (n.wonders.enhancedSilos ? 2 : 1),
      spies:
        (n.projects.spyOperations || 0) * (n.wonders.enhancedSpyOps ? 5 : 3),
      nukes:
        n.wonders.nuclearWarheadFacility && !n.motionModifiers.nuclearBan
          ? n.wonders.enhancedNuclearWarheads
            ? 2
            : 1
          : 0,
    };
    for (const [type, count] of Object.entries(production))
      n.militaryUnits[type] += Math.min(
        count,
        Math.max(0, limits[type] - n.militaryUnits[type]),
      );
    if (n.wonders.great_library) n.researchPoints += 200;
    r.player._onDayPassed();
    // Auto loan repayments: nation receives tax income above, then services debt.
    this.processAutoRepayments(r.nation);
    n.statistics.totalTurns++;
    if (n.projects.governmentStatue) {
      n.demandTimer.governmentDaysRemaining = 30;
      n.demandTimer.isDemandingGovernment = false;
      n.demandTimer.currentGovernmentHint = null;
      n.demandTimer.demandedGovernment = null;
      n.demandTimer.governmentResponseDaysRemaining = 0;
    }
    // Resources removed
    if (n.projects.religiousStatue) {
      n.demandTimer.religionDaysRemaining = 30;
      n.demandTimer.isDemandingReligion = false;
      n.demandTimer.currentReligionHint = null;
      n.demandTimer.demandedReligion = null;
      n.demandTimer.religionResponseDaysRemaining = 0;
    }
    n.checkDemands();
    if (this.aiManager?.notifyEvent && (n.demandTimer?.isDemandingGovernment || n.demandTimer?.isDemandingReligion)) {
      this.aiManager.notifyEvent(this, "demandFired", { nationId: n.id });
    }
    // Per-turn relic random effects (The Jar, Loot Bag, Wild Card, Tax Die re-roll)
    relicSystem.processTurn(n, r.player);

    // -- Situation spawning ---------------------------------------------------
    // Spawn nation/population/military situations server-side every 6 turns.
    // Situations are stored on n.events.active and displayed to the player via the view.
    if (this.state.day > 0 && this.state.day % 6 === 0) {
      this._spawnSituations(r);
    }

    // Zone modifiers — dedicated final stage, after all other stat
    // calculations in processTurn (Task 4.2). Flushes staged zone changes,
    // then multiplies the already-computed stats per zone share thresholds.
    try {
      const { ZoneSystem } = require('./world-zones.js');
      new ZoneSystem().applyStagedModifiers(this.state, n);
    } catch(e) {
      // Zone system not critical — log but don't crash turn processing
      console.error('Zone modifier error:', e.message);
    }
  }
  // -- Convenience router: award XP through a nation's per-account goal system -
  awardXP(r, source, multiplier = 1, ctx = {}) {
    const sys = this.goalSystems.get(r.nation.id);
    if (!sys) return 0;
    const result = sys.awardXP(source, multiplier, ctx);
    // Goal/XP progress is per-account state that must persist with the action.
    if (typeof this.markDirty === "function") this.markDirty("goals", r.nation.id);
    return result;
  }

  // -- Tutorial task progress tracking -----------------------------------------
  tutorialTaskProgress(r, trigger, multiplier = 1) {
    tutorialTaskProgress(this, r.nation.id, trigger, multiplier);
    if (typeof this.markDirty === "function") this.markDirty("goals", r.nation.id);
  }

  // -- Server-side situation spawning ----------------------------------------
  // Spawns nation/population/military situations onto n.events.active so the
  // client can display them and the player can resolve them via resolveSituation.
  _spawnSituations(r) {
    const world = this;
    const n = r.nation;
    const defs = world.base.situationDefinitions || {};

    // Ensure n.events structure exists
    n.events = n.events || {};
    n.events.active = n.events.active || { nation: [], population: [], military: [] };
    const active = n.events.active;

    // Count total pending slots (happiness-penalised situations awaiting choice)
    const totalPending = (active.nation || []).filter(s => s.status === 'pending').length
      + (active.population || []).filter(s => s.status === 'pending').length
      + (active.military || []).filter(s => s.status === 'pending').length;
    const SLOT_LIMIT = 5;
    if (totalPending >= SLOT_LIMIT) return;

    // Determine war/peace state
    const atWar = Object.values(world.state.wars || {}).some(
      w => w.status !== 'ended' && (w.attacker === n.id || w.defender === n.id)
    );

    // Pick a type weighted by war/peace
    const weights = {
      nation:     atWar ? 0.25 : 0.30,
      population: atWar ? 0.25 : 0.35,
      military:   atWar ? 0.40 : 0.25,
    };
    const totalWeight = weights.nation + weights.population + weights.military;
    let roll = Math.random() * totalWeight;
    let type = 'nation';
    if (roll < weights.nation) type = 'nation';
    else if (roll < weights.nation + weights.population) type = 'population';
    else type = 'military';

    // Type slot limits
    const typeLimit = { nation: 3, population: 3, military: 3 };
    const typeCount = (active[type] || []).filter(s => s.status === 'pending').length;
    if (typeCount >= typeLimit[type]) return;

    // Pick a random definition from the loaded catalog
    const categoryMap = defs[type] || defs[`${type}situations`] || {};
    const pool = Object.values(categoryMap).flat();
    if (!pool.length) return;

    // Filter military situations by war/peace
    let eligible = pool;
    if (type === 'military') {
      const warFiltered = pool.filter(ev => ev.war_peace === (atWar ? 'war' : 'peace'));
      if (warFiltered.length > 0) eligible = warFiltered;
    }

    const def = eligible[Math.floor(Math.random() * eligible.length)];
    if (!def) return;

    // Avoid duplicate active situation with the same id
    const alreadyActive = (active[type] || []).some(s => s.id === def.id && s.status === 'pending');
    if (alreadyActive) return;

    const instance = {
      id: def.id,
      title: def.title,
      description: def.description,
      choices: def.choices,
      type,
      situationType: type,
      status: 'pending',
      spawnedAt: world.state.day,
      happinessPenaltyApplied: true,
      definition: def,
    };

    active[type] = active[type] || [];
    active[type].push(instance);

    // Apply -10 happiness penalty for pending situation
    n.nationStats = n.nationStats || {};
    n.nationStats.happiness = Math.max(0, (n.nationStats.happiness || 50) - 10);
    n.happiness = n.nationStats.happiness;
  }
}
module.exports = { World, HOUR, DAY, check, text, quantity };

=======
"use strict";
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRules, clone } = require("../rules");
const { WorldCore } = require("./world-core");
const { BuildingManager } = require("./world-building");
const { MilitaryManager } = require("./world-military");
const { TradeManager } = require("./world-trade");
const { tutorialTaskProgress } = require("./world-actions");
const { DiplomacyManager } = require("./world-diplomacy");
const { ForumManager } = require("./world-forum");
const { ChatManager } = require("./world-chat");
const { LotteryManager } = require("./world-lottery");
const { DiseaseManager } = require("./world-disease");
const { EquipmentManager } = require("./world-equipment");
const { LoginManager } = require("./world-login");
const { ResearchManager } = require("./world-research");
const { CasinoManager } = require("./world-casino");
const { ElectionManager } = require("./world-elect");
const { MapSystem } = require("./world-map");
const _mapSys = new MapSystem();
const { MoveSystem } = require("./world-move");
const _moveSys = new MoveSystem();
const { LootSystem } = require("./world-map-loot");
const _lootSys = new LootSystem();
const { NationManager } = require("./world-nation");
const { MarketManager } = require("./world-market");
const { CurrencyManager, worldBankRecord } = require("./world-currency");
const { getDatabaseManager } = require("../../core/database-manager");
const bridge = require("../../core/persistence-bridge");
const { logger: persistLogger } = require("../../core/persistence-logger");
const { ViewManager } = require("./world-view");
const { ActionDispatcher } = require("./world-actions");
const research = require("../research");
const rankings = require("../rankings");
const { WarManager, ensure, sideOf, sidesDamage } = require("./world-war");
const { SportsWrestlingManager } = require("./world-sports-wrestling");
const { ResourceSystem } = require("../../systems/Resource/resource-system.js");
const { TradeAidSystem } = require("../../systems/Resource/trade-aid-system.js");
const { RelicSystem } = require("../../systems/Resource/relics-system.js");
const { EdictSystem } = require("../../systems/Nation/edict-system.js");
const { EquipmentLootSystem } = require("../../systems/Equipment/equipment-loot-system.js");
const { NotificationService } = require("../notification-service.js");
const CasinoSystem = require("../../systems/Casino/casino-system.js");
const SovereignWheelSystem = require("../../systems/Casino/sovereign-wheel-system.js");
const KenoSystem = require("../../systems/Casino/keno-system.js");
const ScratchOffSystem = require("../../systems/Casino/scratch-off-system.js");
const BlackjackSystem = require("../../systems/Casino/cards/blackjack-system.js");
const GamblerDiceSystem = require("../../systems/Casino/dice/gambler-dice-system.js");
const { stepDemographics, calculateJobs } = require("./world-demographics");
const { AIManager } = require("../ai-manager.js");
const { HivemindManager } = require("../hivemind-manager.js");
const { EQUIPMENT_WORLD_BANK_PRICES } = require("../../assets/data/equipment/chests.js");
const XPGoalsSystem = require("../../systems/XP/xp-goals-system.js");
const { getNextResetInstant } = require("../../systems/XP/xp-goals-system.js");
const edictSystem = new EdictSystem();
const equipmentSystem = new EquipmentLootSystem();
equipmentSystem.initialize();
const tradeAidSystem = new TradeAidSystem();
tradeAidSystem.initialize();
const relicSystem = new RelicSystem();
relicSystem.initialize();
const casinoSystem = new CasinoSystem();
const sovereignWheelSystem = new SovereignWheelSystem();
const kenoSystem = new KenoSystem();
const scratchOffSystem = new ScratchOffSystem();
const blackjackSystem = new BlackjackSystem();
const gamblerDiceSystem = new GamblerDiceSystem();
casinoSystem.init(sovereignWheelSystem, kenoSystem, scratchOffSystem, blackjackSystem, gamblerDiceSystem);
// init() only initializes blackjack/gambler-dice; initialize the rest so the
// world instance is the single authoritative casino for /api/fortune too.
for (const sub of [sovereignWheelSystem, kenoSystem, scratchOffSystem]) {
  try { sub.initialize?.(); } catch (e) { console.error("casino subsystem initialize failed:", e.message); }
}
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}–${max} characters`,
  );
  return value.trim();
}
function quantity(value, max = 1_000_000) {
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    `Quantity must be a whole number from 1 to ${max}`,
  );
  return value;
}
const sum = (object) => Object.values(object).reduce((a, b) => a + b, 0);
const categories = {
  improvements: ["improvements", "improvementTypes"],
  projects: ["projects", "projectTypes"],
  wonders: ["wonders", "wonderTypes"],
};
const unitUpkeep = {
  soldiers: { group: 100, money: 1 },
  tanks: { group: 10, money: 15 },
  aircraft: { group: 1, money: 50 },
  ships: { group: 1, money: 150 },
  spies: { group: 1, money: 500 },
  missiles: { group: 1, money: 1000 },
  nukes: { group: 1, money: 5000 },
};

// ═════════════════════════════════════════════════════════════════════════════
// CURRENCY & LOTTERY CONSTANTS
// ═════════════════════════════════════════════════════════════════════════════
const CURRENCIES = {
  epoch: { key: 'epoch', name: 'Epoch', abbrev: 'EPC', symbol: '⏳', baseRate: 100_000 },
  imperium: { key: 'imperium', name: 'Imperium', abbrev: 'IMP', symbol: '⚜', baseRate: 100_000 },
  accord: { key: 'accord', name: 'Accord', abbrev: 'ACC', symbol: '🤝', baseRate: 100_000 },
  tally: { key: 'tally', name: 'Tally', abbrev: 'TLY', symbol: '📝', baseRate: 100_000 },
  aegis: { key: 'aegis', name: 'Aegis', abbrev: 'AGS', symbol: '🛡️', baseRate: 100_000 },
  demesne: { key: 'demesne', name: 'Demesne', abbrev: 'DEM', symbol: '🏰', baseRate: 100_000 },
};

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
const PET_ICONS_UNIQUE = [...new Set(PET_ICONS)];
const TICKET_COST = 100000;
const MAX_TICKETS_PER_NATION = 25;
const TICKET_PICK_COUNT = 6;
const CLAIM_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

class World {
  constructor({
    file = path.join(__dirname, "../../saves/world.json"),
    dbDir,
    now = Date.now,
  } = {}) {
    this.file = file;
    this.clock = now;
    // Persistence bridge wiring: one DatabaseManager per resolved DB dir
    // (EMPIRE_DB_DIR env > explicit dbDir > <meta dir>/db). Tests using temp
    // meta files get an isolated temp DB dir automatically.
    this.dbDir = path.resolve(
      dbDir ||
        process.env.EMPIRE_DB_DIR ||
        (file ? path.join(path.dirname(path.resolve(file)), "db") : path.join(__dirname, "../../saves/db")),
    );
    this.dbManager = getDatabaseManager(this.dbDir);
    this.persistErrorCount = 0;
    this._terminalWrites = [];
    this._dirtyDomains = new Set();
    this._dirtyRecords = new Map();
    this.rules = new Map();
    this.base = createRules();
    research.validate(this.base.research);

    // -- Primitive constants / module-level singletons ----------------------
    // These are plain assignments with no dependencies on world state,
    // so they must be set before restore() and advance() run.
    this.check = check;
    this.text = text;
    this.own = own;
    this.CURRENCIES = CURRENCIES;
    this.PET_ICONS_UNIQUE = PET_ICONS_UNIQUE;
    this.TICKET_COST = TICKET_COST;
    this.MAX_TICKETS_PER_NATION = MAX_TICKETS_PER_NATION;
    this.TICKET_PICK_COUNT = TICKET_PICK_COUNT;
    this.CLAIM_WINDOW_MS = CLAIM_WINDOW_MS;
    this.unitUpkeep = unitUpkeep;
    this.casinoSystem = casinoSystem;
    this.kenoSystem = kenoSystem;
    this.scratchOffSystem = scratchOffSystem;
    this.blackjackSystem = blackjackSystem;
    this.gamblerDiceSystem = gamblerDiceSystem;
    this.sovereignWheelSystem = sovereignWheelSystem;
    this.categories = categories;
    this.goalSystems = new Map();
    this.equipmentSystem = equipmentSystem;
    this.edictSystem = edictSystem;
    this.tradeAidSystem = tradeAidSystem;

    // -- Managers ------------------------------------------------------------
    // All managers must be assigned before restore() and advance() so that
    // any tick/turn/process methods called during startup can resolve them.
    // SportsWrestlingManager is first because restore() delegates to it.
    this.sportsWrestlingMgr = new SportsWrestlingManager(this);
    this.core = new WorldCore(this);
    this.buildingMgr = new BuildingManager(this);
    this.militaryMgr = new MilitaryManager(this);
    this.tradeMgr = new TradeManager(this);
    this.diplomacyMgr = new DiplomacyManager(this);
    this.warMgr = new WarManager(this);
    this.forumMgr = new ForumManager(this);
    if (!this.base.motionTypes) {
      this.base.motionTypes = this.forumMgr.defaultMotionTypes();
    }
    this.chatMgr = new ChatManager(this);
    this.lotteryMgr = new LotteryManager(this);
    this.diseaseMgr = new DiseaseManager(this);
    this.casinoMgr = new CasinoManager(this);
    this.equipmentMgr = new EquipmentManager(this);
    this.loginMgr = new LoginManager(this);
    this.researchMgr = new ResearchManager(this);
    this.electionMgr = new ElectionManager(this);
    this._mapSys = _mapSys;
    this._moveSys = _moveSys;
    this._lootSys = _lootSys;
    this.nationMgr = new NationManager(this);
    // Currency rate engine (spec world-bank-fix): owns
    // world.state.worldBank.{currencyRates, currencyHistory, spending}.
    this.currencyMgr = new CurrencyManager(this);
    // Market / Elite Tokens (market-elite-tokens, task 4.1)
    this.marketMgr = new MarketManager(this);
    // Notification system
    this.notificationDb = this.dbManager.get('notifications');
    this.notificationService = new NotificationService(this);
    // Backward-compat aliases: SportsWrestlingManager owns both sub-systems
    this.sportsMgr = this.sportsWrestlingMgr;
    this.sports = this.sportsWrestlingMgr.sports;
    this.wrestling = this.sportsWrestlingMgr.wrestling;
    this.viewMgr = new ViewManager(this);
    this.actionMgr = new ActionDispatcher(this, categories);
    this.aiManager = new AIManager();
    this.hivemindManager = new HivemindManager();

    // SSE notification push callback (set by server.js)
    this.pushNotificationToAccount = null;

    // -- Load save + run first tick -------------------------------------------
    // Presence contract: slim meta (this.file) and the domain DBs must agree.
    // Both present → hydrate from DBs. Both absent → fresh seed. Exactly one
    // side present → loud startup error (split-brain guard).
    const metaPresent = !!(file && fs.existsSync(file));
    let meta = null;
    if (metaPresent) {
      try {
        meta = JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
      } catch (e) {
        throw new Error(`[persistence] failed to parse world meta at ${file}: ${e.message}`);
      }
    }
    const dbNonEmpty = bridge.dbIsNonEmpty(this.dbManager);
    let initialState;
    if (meta && dbNonEmpty) {
      bridge.verify(this.dbManager);
      initialState = bridge.hydrate(this.dbManager, meta);
    } else if (!meta && !dbNonEmpty) {
      initialState = {
        version: 1,
        startedAt: now(),
        lastProcessed: now(),
        day: 0,
        revision: 0,
        accounts: {},
        nations: {},
        alliances: {},
        offers: {},
        treaties: {},
        motions: {},
        articles: {},
        messages: [],
        wars: {},
        worldBank: {},
        lottery: { pool: 0, tickets: {}, nextTicketId: 1, drawings: [], currentDrawing: null, lastDrawing: null, seeded10M: false },
        worldName: "Epochus",
        receipts: {},
        bugReports: [],
        debugErrors: [],
        moderationHistory: [],
        citizens: {},
        grantLog: [],
        multiAccountFlags: [],
      };
    } else if (meta && !dbNonEmpty) {
      throw new Error(
        `[persistence] world meta present at ${file} but domain DBs are empty in ${this.dbDir} — refusing to boot (split-brain guard)`,
      );
    } else {
      throw new Error(
        `[persistence] domain DBs are non-empty in ${this.dbDir} but world meta is missing at ${file} — refusing to boot (split-brain guard)`,
      );
    }
    this.restore(initialState);
    // ── One-time population seed migration ─────────────────────────────────────
    // Runs once to seed nations that were created before the new formula
    // (land × infra × age based, tech as multiplier) was introduced.
    // The popSeed flag in world.state.migrations prevents re-running.
    if (!this.state.migrations?.popSeed) {
        let seeded = 0;
        for (const [id, r] of this.rules) {
            const n = r.nation;
            if (n.land > 0 && n.infra > 0 && n.population === 0) {
                try {
                    this.refresh(r);
                    seeded++;
                } catch (e) {
                    console.error(`popSeed: failed to refresh nation ${n.name || id}:`, e.message);
                }
            }
        }
        this.state.migrations = { ...(this.state.migrations || {}), popSeed: true };
        this.save();
        if (seeded > 0) console.log(`popSeed migration: seeded population for ${seeded} nations`);
    }
    // ───────────────────────────────────────────────────────────────────────────
    // Explicit initial flush: advance() may no-op when no deadline has
    // passed, and seeded state must reach disk. Errors are logged and
    // counted here (the next transact retries loudly). Initial flush must
    // write the full state since nothing is marked dirty yet.
    try {
      this.flushPersist(true);
    } catch (e) {
      this.persistErrorCount++;
      persistLogger.error(`initial flush failed rev=${this.state.revision}: ${e.message}`);
    }
    // Do not catch up on missed ticks at startup; resume from current time.
    // this.advance(now());
  }
  restore(state, options = {}) {
    check(state.version === 1, "Unsupported world save version");
    this._terminalWrites = [];
    this.state = state;
    this.state.territories ||= {};
    // ── Map system boot: migrate legacy 51×51 saves or initialise a fresh world ──
    if (!this.state.mapExtent) {
      // Legacy save (no mapExtent at all): run full migration.
      _mapSys.migrateLegacySave(this, this.state, this.state);
    } else if (this.state.mapExtent.generatedCount === 0) {
      // State has a mapExtent shell but it's empty (fresh world): seed floor.
      _mapSys.initWorld(this.state);
    }
    // ─────────────────────────────────────────────────────────────────────────
    this.state.electionVotes ||= {};
    this.state.aid ||= {};
    this.state.sessions ||= {};
    this.state.mapLoot ||= {};
    this.state.globalWorld ||= {};
    this.state.citizens ||= {};
    this.state.bugReports ||= [];
    this.state.debugErrors ||= [];
    this.state.moderationHistory ||= [];
    this.state.grantLog ||= [];
    this.state.multiAccountFlags ||= [];
    this.state.lottery ||= { pool: 0, tickets: {}, nextTicketId: 1, drawings: [], currentDrawing: null, lastDrawing: null };
    if (!this.state.lottery.seeded10M) {
      this.state.lottery.pool = Math.max(this.state.lottery.pool || 0, 10_000_000);
      this.state.lottery.seeded10M = true;
    }
    this.state.worldBank ||= {};
    this.state.worldBank.currencyRates ||= {};
    for (const [key, cfg] of Object.entries(CURRENCIES)) {
      this.state.worldBank.currencyRates[key] ??= cfg.baseRate;
    }
    this.state.globalResources ||= {};
    this.state.tradeAidSlots ||= {};
    this.state.tutorialState ||= {};
    this.state.relics ||= { activeRelics: [], lastSpawnAt: 0, lastSpawnedRelicId: null, nextSpawn1At: 0, nextSpawn2At: 0, cycleStartedAt: 0, spawn1Fired: false, spawn2Fired: false };
    this.resourceSystem = new ResourceSystem();
    this.resourceSystem.initialize();
    tradeAidSystem.restore(this.state.tradeAidSlots);
    relicSystem.restore(this.state.relics);
    this.relicSystem = relicSystem; // expose so world-view.js can read live activeRelics
    // Market DB reference (market-elite-tokens, task 4.1): same manager
    // instance the bridge flushes through for this world's DB dir.
    this.marketDb = this.dbManager ? this.dbManager.get("market") : null;
    if (!this.state.worldBank.seeded) {
      this.state.worldBank.seeded = true;
    }
    // Seed World Bank inventory/targets for equipment keys & chests
    this.state.worldBank.inventory = this.state.worldBank.inventory || {};
    this.state.worldBank.targets = this.state.worldBank.targets || {};
    const wbKeys = { key1: 5, key2: 3, key3: 2, key4: 1, key5: 1 };
    const wbChests = { chest1: 10, chest2: 6, chest3: 4, chest4: 2 };
    for (const [k, v] of Object.entries(wbKeys)) {
      if (this.state.worldBank.inventory[k] === undefined) this.state.worldBank.inventory[k] = v;
      if (this.state.worldBank.targets[k] === undefined) this.state.worldBank.targets[k] = v;
    }
    for (const [k, v] of Object.entries(wbChests)) {
      if (this.state.worldBank.inventory[k] === undefined) this.state.worldBank.inventory[k] = v;
      if (this.state.worldBank.targets[k] === undefined) this.state.worldBank.targets[k] = v;
    }
    for (const treaty of Object.values(state.treaties)) {
      if (
        treaty.status === "active" &&
        treaty.type === "peace" &&
        !treaty.endsAt
      )
        treaty.endsAt = (treaty.acceptedAt || treaty.createdAt) + 30 * DAY;
    }
    this.state.election ||= {
      opensAt: state.startedAt + 30 * HOUR,
      endsAt: state.startedAt + 30 * HOUR + DAY,
      status: "scheduled",
      representatives: {},
    };
    this.rules.clear();
    for (const [id, saved] of Object.entries(state.nations)) {
      const r = createRules(state.day, saved);
      r.resourceSystem = this.resourceSystem;
      r.nation.relics = r.nation.relics || [];
      this.rules.set(id, r);
    }
    for (const w of Object.values(state.wars)) {
      // Hydrated/snapshot participantStats arrives as a plain object;
      // ensure() and war actions require a Map.
      if (w.participantStats && !(w.participantStats instanceof Map)) {
        w.participantStats = new Map(Object.entries(w.participantStats));
      }
      ensure(w);
    }
    for (const r of this.rules.values()) this.refresh(r, state.lastProcessed);
    this.sportsWrestlingMgr.restore(state);
    // Re-sync nation.wrestlingPromotion dual-store copies to the live engine
    // promotion objects (wrestling.json is source of truth; createRules
    // restored a separate serialized copy from nations.json).
    {
      const promos = this.sportsWrestlingMgr.wrestling?.promotions;
      for (const [id, r] of this.rules) {
        const promo = promos?.get(id);
        if (promo) r.nation.wrestlingPromotion = promo;
        else if (r.nation.wrestlingPromotion) delete r.nation.wrestlingPromotion;
      }
    }
    // Build per-account goal systems
    this.goalSystems = new Map();
    for (const [id, r] of this.rules) {
      const saved = state.goalSystemsState?.[id];
      let sys;
      if (saved) {
        try {
          sys = XPGoalsSystem.deserialize(saved);
        } catch (e) {
          console.error('Failed to deserialize goal system for', id, e.message);
          sys = new XPGoalsSystem();
        }
      } else {
        sys = new XPGoalsSystem();
      }
      sys.setRefs(r.player, r.nation);
      sys.setEquipmentSystem(equipmentSystem);
      if (!saved) {
        const now = this.clock();
        sys.generateGoalsForPeriod('daily');
        sys.generateGoalsForPeriod('weekly');
        sys.generateGoalsForPeriod('monthly');
        sys.lastReset = { daily: now - 1, weekly: now - 1, monthly: now - 1 };
      }
      this.goalSystems.set(id, sys);
    }
    // Migrate: remove old single-instance state key
    if (state.xpGoalsState) {
      delete state.xpGoalsState;
    }
    rankings.ensure(this);
    if (state.casino) casinoSystem.setState(state.casino);
    // Initialize casino data for all nations
    for (const r of this.rules.values()) {
      casinoSystem.ensureCasino(r.nation);
      r.casino = casinoSystem.getCasino(r.nation);
    }
    // Expire sessions belonging to accounts that never completed nation setup.
    // This ensures returning users see the nation creation form rather than a
    // blank game screen. Sessions for accounts WITH nations are left untouched.
    if (this.state.sessions && this.state.accounts) {
      const now = Date.now();
      for (const [token, session] of Object.entries(this.state.sessions)) {
        if (!session || session.expires <= now) continue;
        const accountId = session.id;
        if (accountId && this.state.accounts[accountId] && !this.state.nations?.[accountId]) {
          // Account exists but has no nation � expire this session so the
          // user is routed to nation setup on their next visit.
          session.expires = 0;
        }
      }
    }
    // Seed / re-discover AI nations (must run after all rules are restored).
    // Skipped on transact rollback (options.seed === false): seeding calls
    // register() -> transact(), so re-seeding from a rollback path recurses
    // whenever the original failure was inside register/flush.
    if (options.seed !== false) {
      this.aiManager.seed(this);
      // Seed / re-discover the Hive Mind alliance
      this.hivemindManager.seed(this);
    }
    
    // Set up notification event listeners
    this.setupNotificationListeners();
  }
  
  setupNotificationListeners() {
    const EventBus = require('../../core/event-system.js').EventBus;
    const self = this;
    
    // Situation spawned
    EventBus.on('situation_spawned', (data) => {
      const { event: instance, definition, type } = data;
      if (!instance.nationId || !self.notificationService) return;
      const account = self.state.accounts?.[instance.nationId];
      if (account) {
        const situationTypeLabel = type.charAt(0).toUpperCase() + type.slice(1);
        self.notificationService.create(account.id, 'situationSpawned', {
          title: `${situationTypeLabel} Situation`,
          body: `A new situation has arisen: ${definition.title || definition.name || 'Unknown situation'}.`,
          entityType: 'situation',
          entityId: instance.id
        });
      }
    });
    
    // Situation resolved
    EventBus.on('situation_resolved', (data) => {
      const { event: instance, definition } = data;
      if (!instance.nationId || !self.notificationService) return;
      const account = self.state.accounts?.[instance.nationId];
      if (account) {
        self.notificationService.create(account.id, 'situationResolved', {
          title: 'Situation Resolved',
          body: `The situation "${definition.title || definition.name || 'Unknown situation'}" has been resolved.`,
          entityType: 'situation',
          entityId: instance.id
        });
      }
    });
    
    // Research completed
    EventBus.on('research_completed_notification', (data) => {
      const { nationId, research } = data;
      if (!nationId || !self.notificationService || !research) return;
      const account = self.state.accounts?.[nationId];
      if (account) {
        self.notificationService.create(account.id, 'researchCompleted', {
          title: 'Research Completed',
          body: `Your researchers have completed: ${research.name || research.id}.`,
          entityType: 'research',
          entityId: research.id
        });
      }
    });
  }
  snapshot() {
    return clone({
      ...this.state,
      relics: {
        activeRelics: relicSystem.activeRelics,
        lastSpawnAt: relicSystem.lastSpawnAt,
        lastSpawnedRelicId: relicSystem.lastSpawnedRelicId,
        nextSpawn1At: relicSystem.nextSpawn1At,
        nextSpawn2At: relicSystem.nextSpawn2At,
        cycleStartedAt: relicSystem.cycleStartedAt,
        spawn1Fired: relicSystem.spawn1Fired,
        spawn2Fired: relicSystem.spawn2Fired,
      },
      sports: this.sportsWrestlingMgr.snapshot(),
      tradeAidSlots: tradeAidSystem.slots,
      casino: casinoSystem.getState(),
      goalSystemsState: Object.fromEntries(
        [...this.goalSystems.entries()].map(([id, sys]) => [id, sys.serialize()])
      ),
      tutorialState: this.state.tutorialState || {},
      nations: Object.fromEntries(
        [...this.rules].map(([id, r]) => [id, r.snapshot()]),
      ),
      // participantStats is a live Map; JSON clone would destroy it to {}.
      // Persist as a plain object (restore() re-Maps it before ensure()).
      wars: Object.fromEntries(
        Object.entries(this.state.wars || {}).map(([id, w]) => [id, {
          ...w,
          participantStats: w.participantStats instanceof Map
            ? Object.fromEntries(w.participantStats)
            : w.participantStats,
        }]),
      ),
    });
  }
  // Queue an explicit terminal LOG write (e.g. completed trade/aid) applied
  // by the next bridge flush inside the current transact. Cleared on rollback.
  queueTerminalWrite(domain, record) {
    (this._terminalWrites ||= []).push({ domain, record });
  }
  flushPersist(fullSnapshot = false) {
    if (!this.dbManager) return;
    if (fullSnapshot) {
      // Full snapshot: tell the bridge to flush every domain/record.
      bridge.flushFull(this, this.dbManager, this.state.revision);
    } else {
      bridge.flush(this, this.dbManager, this.state.revision, {
        dirtyDomains: this._dirtyDomains,
        dirtyRecords: this._dirtyRecords,
      });
    }
    this.writeMeta();
    this.clearDirty();
  }
  writeMeta() {
    if (!this.file) return;
    const meta = {
      version: 1,
      startedAt: this.state.startedAt,
      day: this.state.day,
      revision: this.state.revision,
      lastProcessed: this.state.lastProcessed,
      worldName: this.state.worldName,
      migrations: this.state.migrations || {},
    };
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    const fd = fs.openSync(tmp, "w", 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(meta, null, 2));
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    // On Windows the rename can transiently fail with EPERM/EBUSY while the
    // target is briefly locked (editor/antivirus); retry a few times instead
    // of failing the whole transaction.
    let renames = 0;
    for (;;) {
      try {
        fs.renameSync(tmp, this.file);
        break;
      } catch (err) {
        renames++;
        if (renames >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(err.code)) throw err;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150);
      }
    }
  }
  save() {
    // Compat: full bridge flush + slim meta (commit marker written last).
    if (typeof this.flushPersist === "function") this.flushPersist();
  }
  // Mark a domain (and optionally a record id within it) as dirty so the
  // persistence bridge only writes changed records on the next flush.
  markDirty(domain, id) {
    this._dirtyDomains.add(domain);
    if (id !== undefined) {
      let set = this._dirtyRecords.get(domain);
      if (!set) {
        set = new Set();
        this._dirtyRecords.set(domain, set);
      }
      set.add(String(id));
    }
  }
  getDirtyDomains() {
    return this._dirtyDomains;
  }
  getDirtyRecords(domain) {
    return this._dirtyRecords.get(domain);
  }
  clearDirty() {
    this._dirtyDomains.clear();
    this._dirtyRecords.clear();
  }
  transact(fn) {
    const previous = this.snapshot();
    const previousDirtyDomains = new Set(this._dirtyDomains);
    const previousDirtyRecords = new Map(this._dirtyRecords);
    try {
      const result = fn();
      rankings.record(this, this.processingAt ?? this.clock());
      this.state.revision++;
      // Stub-world harnesses may call transact via the prototype without a
      // dbManager; flushPersist is a no-op then (no file writes).
      if (typeof this.flushPersist === "function") this.flushPersist(false);
      return result;
    } catch (error) {
      // Rollback dirty tracking along with state so a failed transact
      // doesn't leave phantom dirty marks that would write bad data.
      this._dirtyDomains = previousDirtyDomains;
      this._dirtyRecords = previousDirtyRecords;
      this.restore(previous, { seed: false });
      throw error;
    }
  }
  nation(id) {
    return this.core.nation(id);
  }
  register(username, passwordHash, nationData, existingId = null) {
    username = text(username, "Username", 32, 2);
    check(
      /^[a-zA-Z0-9_ \-]+$/.test(username),
      "Username may contain letters, numbers, spaces, _ and -",
    );
    // Username uniqueness only applies when creating a brand-new account.
    if (!existingId) {
      check(
        !Object.values(this.state.accounts).some(
          (a) => a.username.toLowerCase() === username.toLowerCase(),
        ),
        "Username is already registered",
      );
    }
    const name = text(nationData.name, "Nation name", 60, 3);
    check(
      ![...this.rules.values()].some(
        (r) => r.nation.name.toLowerCase() === name.toLowerCase(),
      ),
      "Nation name is already registered",
    );
    check(own(this.base.colors, nationData.factionKey), "Choose a faction");
    check(
      own(this.base.governments, nationData.government),
      "Choose a government",
    );
    check(own(this.base.religions, nationData.religion), "Choose a religion");
    const pet = nationData.nationalPet || "none";
    const food = nationData.nationalFood || null;
    const water = nationData.nationalWater || null;
    const currency = nationData.currency || "epoch";
    return this.transact(() => {
      const id = existingId || randomUUID();
      this.markDirty("nations", id);
      this.markDirty("players", id);
      this.markDirty("accounts", id);
      this.markDirty("goals", id);
      const r = createRules(this.state.day);
      r.resourceSystem = this.resourceSystem;
      r.player.initialize({ username, playerId: id });
      r.nation.initialize({
        id,
        playerId: id,
        name,
        leader: username,
        government: nationData.government,
        religion: nationData.religion,
        factionKey: nationData.factionKey,
      });
      r.nation.founded = this.clock();
      r.nation.foundedDay = this.state.day;
      r.nation.primaryResource = nationData.primaryResource;
      r.nation.currency = currency;
      r.nation.nationalPet = pet;
      r.nation.nationalFood = food;
      r.nation.nationalWater = water;
      r.nation.factionJoinedAt = this.clock();
      r.nation.recruitmentBasis = {};
      r.nation.activeResearch = [];
      r.nation.completedResearch = [];
      r.nation.researchEffects = {};
      r.nation.researchPoints = 0;
      r.nation.relationships = {};
      r.nation.manufacturing = {};
      r.nation.relics = [];
      r.player.factionKey = nationData.factionKey;
      r.player.factionJoinDate = this.clock();
      r.nation.loans = [];
      casinoSystem.ensureCasino(r.nation);
      r.casino = casinoSystem.getCasino(r.nation);
      if (existingId) {
        // Account already exists (OAuth / returning session user): link it.
        // Seed the working-set account from its DB record so bridge upserts
        // never overwrite OAuth fields (email, googleId, ...) with a shell.
        const dbAcct = this.dbManager?.get("accounts")?.data.get(id);
        const { _rev, ...dbFields } = dbAcct || {};
        this.state.accounts[id] = { ...dbFields, ...(this.state.accounts[id] || {}) };
        this.state.accounts[id].id = id;
        this.state.accounts[id].username = username;
        this.state.accounts[id].nationId = id;
      } else {
        this.state.accounts[id] = { id, username, passwordHash };
      }
      this.rules.set(id, r);
      this.refresh(r);
      // Create per-account XPGoalsSystem
      const goalSys = new XPGoalsSystem();
      goalSys.setRefs(r.player, r.nation);
      goalSys.setEquipmentSystem(equipmentSystem);
      goalSys.generateGoalsForPeriod('daily');
      goalSys.generateGoalsForPeriod('weekly');
      goalSys.generateGoalsForPeriod('monthly');
      const now = this.clock();
      goalSys.lastReset = { daily: now - 1, weekly: now - 1, monthly: now - 1 };
      this.goalSystems.set(id, goalSys);
      return id;
    });
  }
  catalog() {
    return this.core.catalog();
  }
  refresh(r, at = this.processingAt ?? this.clock()) {
    return this.core.refresh(r, at);
  }
  affordability(n, cost) {
    return this.core.affordability(n, cost);
  }
  pay(n, cost, factor = 1) {
    return this.core.pay(n, cost, factor);
  }
  removeUnits(n, type, amount) {
    return this.core.removeUnits(n, type, amount);
  }

  actionQuote(id, action, data = {}) {
    return this.actionMgr.actionQuote(id, action, data);
  }
  command(id, action, data = {}, requestId) {
    return this.actionMgr.command(id, action, data, requestId);
  }
  runAction(r, action, data) {
    return this.actionMgr.runAction(r, action, data);
  }


  permissions(alliance, id) {
    const role = alliance?.members[id];
    return (
      this.base.allianceTemplates[alliance?.government]?.roles.find(
        (r) => r.id === role,
      )?.permissions || []
    );
  }
  hasPermission(alliance, id, permission) {
    const p = this.permissions(alliance, id);
    return p.includes("all") || p.includes(permission);
  }
  canFound(n) {
    if (n.allianceId) return false;
    if (n.wonders.allianceHeadquarters) return true;
    const best = Object.keys(n.relationships).find(
      (id) => n.relationships[id] === "bestFriend",
    );
    const pact = (a, b, types) =>
      Object.values(this.state.treaties).some(
        (t) =>
          t.status === "active" &&
          types.includes(t.type) &&
          [t.from, t.to].includes(a) &&
          [t.from, t.to].includes(b),
      );
    const friends = Object.keys(n.relationships).filter(
      (id) =>
        n.relationships[id] === "friend" &&
        pact(n.id, id, ["mutualDefense", "mutualAggression"]),
    );
    return (
      !!best &&
      friends.length >= 5 &&
      friends.every((id) =>
        pact(best, id, ["mutualDefense", "mutualAggression", "protectorate"]),
      )
    );
  }
  congress(at = this.clock()) {
    const factions = {};
    for (const key of Object.keys(this.base.colors)) {
      const nations = [...this.rules.values()]
        .map((r) => r.nation)
        .filter((n) => n.factionKey === key);
      const eligible = nations.filter(
        (n) => n.projects.broadcasting && at - n.factionJoinedAt >= DAY,
      );
      const totalEligible = [...this.rules.values()].filter(
        (r) => r.nation.projects.broadcasting,
      ).length;
      const broadcasting = nations.filter(
        (n) => n.projects.broadcasting,
      ).length;
      const seats = broadcasting
        ? 1 + Math.floor((broadcasting / Math.max(1, totalEligible)) * 20)
        : 0;
      const representatives = (this.state.election.representatives[key] || [])
        .filter((id) => eligible.some((n) => n.id === id))
        .slice(0, seats);
      factions[key] = {
        seats,
        representatives,
        eligible: eligible.map((n) => n.id),
        members: nations.length,
      };
    }
    return factions;
  }
  // ═════════════════════════════════════════════════════════════════════════════
  // CURRENCY RATES
  // ════════════════════════════════════════════════════════════════════════════
  getCurrencyRate(currencyKey) {
    const rates = (this.state.worldBank && this.state.worldBank.currencyRates) || {};
    const cfg = CURRENCIES[currencyKey];
    if (!cfg) return 100_000;
    return rates[currencyKey] !== undefined ? rates[currencyKey] : cfg.baseRate;
  }
  getCurrencyConfig() {
    const rates = (this.state.worldBank && this.state.worldBank.currencyRates) || {};
    const out = {};
    for (const [key, cfg] of Object.entries(CURRENCIES)) {
      out[key] = { ...cfg, rate: rates[key] !== undefined ? rates[key] : cfg.baseRate };
    }
    return out;
  }
  // ═════════════════════════════════════════════════════════════════════════════
  // MULTI-CURRENCY PAYMENT CORE (world-bank-fix, Task 1.2)
  // One foreign-currency point is worth its live rate in aurel.
  // currencyBalances.aurel counts 1:1 with money.
  // ═════════════════════════════════════════════════════════════════════════════
  balanceFor(n) {
    let value = Math.max(0, n.money || 0);
    const balances = n.currencyBalances;
    if (!balances) return value;
    for (const [key, bal] of Object.entries(balances)) {
      if (!bal || bal <= 0) continue;
      value += bal * this.getCurrencyRate(key);
    }
    return value;
  }

  affordabilityMulti(n, cost) {
    const money = (cost && cost.money) || 0;
    // Prototype-qualified call: works when `this` is a minimal harness that
    // only provides getCurrencyRate (see tests/world-payment-core.test.js).
    if (World.prototype.balanceFor.call(this, n) + 1e-9 < money) {
      return [`Need ${money.toLocaleString()} money`];
    }
    return [];
  }

  payMulti(n, cost) {
    const money = (cost && cost.money) || 0;
    if (World.prototype.affordabilityMulti.call(this, n, { money }).length > 0) {
      return false;
    }

    let remaining = money;
    const moneyBal = Math.max(0, n.money || 0);
    const fromMoney = Math.min(moneyBal, remaining);
    n.money = moneyBal - fromMoney;
    remaining -= fromMoney;

    if (remaining > 0 && n.currencyBalances) {
      const balances = n.currencyBalances;

      // Epoch balance is money-equivalent 1:1.
      const epochBal = Math.max(0, balances.epoch || 0);
      if (epochBal > 0) {
        const fromEpoch = Math.min(epochBal, remaining);
        balances.epoch = epochBal - fromEpoch;
        remaining -= fromEpoch;
      }

      if (remaining > 0) {
        // Foreign balances in descending live-rate order, floored conversions.
        const foreign = Object.entries(balances)
          .filter(([key, bal]) => key !== 'epoch' && bal > 0)
          .sort(
            (a, b) =>
              this.getCurrencyRate(b[0]) - this.getCurrencyRate(a[0]),
          );
        for (const [key, bal] of foreign) {
          const rate = this.getCurrencyRate(key);
          if (!rate || rate <= 0) continue;
          const need = remaining / rate;
          const spend = Math.min(bal, Math.ceil(need));
          balances[key] = bal - spend;
          remaining -= spend * rate;
          if (remaining <= 0) break;
        }
      }
    }
    return true;
  }

  creditMulti(n, amount) {
    const primary = n.currency;
    if (!n.currencyBalances) {
      n.money = (n.money || 0) + amount;
      return;
    }
    const rate = this.getCurrencyRate(primary) || 100_000;
    n.currencyBalances[primary] =
      (n.currencyBalances[primary] || 0) + Math.floor(amount / rate);
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // LOAN LIMIT (world-bank-fix, Task 4.2)
  // Returns the remaining credit available to a nation:
  //   max(90 × floor(taxRevenue), 250_000) − total owed on active loans, min 0
  // ═════════════════════════════════════════════════════════════════════════════
  loanLimitFor(n) {
    const cap = Math.max(90 * Math.floor(n.taxRevenue || 0), 250_000);
    const activeOwed = (n.loans || [])
      .filter((l) => l.status === 'active')
      .reduce((s, l) => s + (l.owed || 0), 0);
    return Math.max(0, cap - activeOwed);
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // AUTO REPAYMENTS (world-bank-fix, Task 5.2)
  // Per-turn, per-nation: pay floor(taxRevenue × 0.15) split across active loans
  // proportionally by owed amount; interest (payment × loan.rate) routes into
  // world.state.lottery.pool; payments clamped to available multi-currency funds.
  //
  // Algorithm 4 from design.md.
  // ═════════════════════════════════════════════════════════════════════════════
  processAutoRepayments(n) {
    const active = (n.loans || []).filter((l) => l.status === 'active' && l.owed > 0);
    if (active.length === 0) return;

    const budget = Math.floor((n.taxRevenue || 0) * 0.15);
    if (budget <= 0) return;

    const payable = Math.min(budget, Math.floor(this.balanceFor(n)));
    if (payable <= 0) return;

    const totalOwed = active.reduce((s, l) => s + l.owed, 0);
    if (totalOwed <= 0) return;

    // Ensure lottery pool is initialised.
    if (!this.state.lottery) this.state.lottery = {};
    if (typeof this.state.lottery.pool !== 'number') this.state.lottery.pool = 0;

    let totalPaid = 0;
    let totalInterest = 0;

    for (const loan of active) {
      // Proportional share of the payable budget for this loan.
      const rawPayment = Math.floor(payable * loan.owed / totalOwed);
      // Actual deduction is capped to what is still owed (prevents over-payment).
      const actualPayment = Math.min(rawPayment, loan.owed);
      const interest = Math.floor(actualPayment * (loan.rate || 0.2));

      loan.owed = Math.max(0, loan.owed - rawPayment);
      if (loan.owed <= 0) loan.status = 'repaid';

      totalPaid += actualPayment;
      totalInterest += interest;
    }

    this.state.lottery.pool += totalInterest;
    this.payMulti(n, { money: totalPaid });
  }


  // -- Currency cost modifier (spec: currency-investment, Tasks 8/9/10) --------
  // Returns the arithmetic mean of the 5 currencies OTHER than excludeKey.
  // The player's own currency is excluded so it doesn't contaminate the benchmark.
  worldAvgCurrencyRate(excludeKey) {
    const rates = (this.state.worldBank && this.state.worldBank.currencyRates) || {};
    const others = Object.entries(rates).filter(([k]) => k !== excludeKey);
    if (others.length === 0) return 100_000;
    const sum = others.reduce((s, [, v]) => s + (Number.isFinite(v) ? v : 100_000), 0);
    return sum / others.length;
  }

  // Returns the currency-weighted cost modifier for a nation.
  // modifier < 1 when player currency is strong (costs cheaper),
  // modifier > 1 when player currency is weak (costs more expensive).
  currencyCostModifier(nation) {
    const BASE_RATE = 100_000;
    const K_UP   = 0.01086;  // gentle slope up (strong currency = cheaper)
    const K_DOWN = 0.02172;  // steeper slope down (weak currency = pricier)
    const currencyKey = nation?.currency;
    const rate    = this.getCurrencyRate(currencyKey);
    const avgRate = this.worldAvgCurrencyRate(currencyKey);
    const ref     = (BASE_RATE + avgRate) / 2;
    const lnRatio = Math.log(rate / ref);
    if (!Number.isFinite(lnRatio)) return 1.0;
    const modifier = rate >= ref
      ? 1 - lnRatio * K_UP
      : 1 - lnRatio * K_DOWN;
    return Number.isFinite(modifier) ? modifier : 1.0;
  }
  worldBankPrice(resourceKey, stage = null, nation = null) {
    const price = this.resourceSystem.getWorldBankPrice(
      resourceKey,
      stage,
      this.state.globalResources,
      nation || null,
      this.state.worldBank,
    );
    return price.buyPrice;
  }
  forumAccess(n, scope) {
    return scope === "world"
      ? !!(n.projects.broadcasting && n.wonders.internet)
      : !!n.projects.broadcasting;
  }
  nextDeadline() {
    const last = this.state.lastProcessed || this.state.startedAt;
    const nextUtcHour = Math.floor(last / HOUR) * HOUR + HOUR;
    let next = Math.min(
      rankings.deadline(this),
      nextUtcHour,
      this.state.election.status === "scheduled"
        ? this.state.election.opensAt
        : this.state.election.endsAt,
    );
    next = Math.min(next, this.sportsWrestlingMgr.nextDeadline());
    for (const a of Object.values(this.state.aid))
      if (["pending", "accepted", "returning"].includes(a.status))
        next = Math.min(next, a.endsAt);
    for (const t of Object.values(this.state.treaties)) {
      if (t.status === "pending") next = Math.min(next, t.expiresAt);
      else if (t.status === "active" && t.endsAt)
        next = Math.min(next, t.endsAt);
    }
    for (const r of this.rules.values()) {
      for (const penalty of r.nation.diplomaticPenalties || [])
        next = Math.min(next, penalty.endsAt);
    }
    for (const r of this.rules.values())
      for (const task of r.nation.activeResearch)
        next = Math.min(next, task.endsAt);
    for (const m of Object.values(this.state.motions)) {
      if (m.status.includes("voting")) next = Math.min(next, m.endsAt);
      else if (m.status === "passed" && m.effectEndsAt)
        next = Math.min(next, m.effectEndsAt);
    }
    for (const w of Object.values(this.state.wars))
      if (w.status !== "ended") next = Math.min(next, w.endsAt);
    return next;
  }
  advance(now) {
    if (this.nextDeadline() > now) return false;
    try {
      this.transact(() => {
        // Daily cleanup of old read notifications (once per day)
        if (!this.state.lastNotificationCleanup || now - this.state.lastNotificationCleanup > 24 * 60 * 60 * 1000) {
          this.state.lastNotificationCleanup = now;
          if (this.notificationService) {
            this.notificationService.cleanup().catch(e => console.error('Notification cleanup failed:', e.message));
          }
        }
        while (this.nextDeadline() <= now) {
          const at = this.nextDeadline();
          this.state.lastProcessed = at;
          this.processingAt = at;
          this.sportsWrestlingMgr.process(at);
          const election = this.state.election;
          if (election.status === "scheduled" && election.opensAt <= at) {
            election.status = "voting";
            // Election started - notify all eligible voters
            if (this.notificationService) {
              for (const [faction, c] of Object.entries(this.congress(at))) {
                for (const voterId of Object.keys(this.state.electionVotes)) {
                  const voterRule = this.rules.get(voterId);
                  if (voterRule && voterRule.nation.factionKey === faction && voterRule.nation.projects.broadcasting) {
                    const account = this.state.accounts?.[voterId];
                    if (account) {
                      this.notificationService.create(account.id, 'electionEvent', {
                        title: 'Election Voting Opened',
                        body: `Congress elections for ${faction} have opened. Cast your vote!`,
                        entityType: 'election',
                        entityId: election.id || 'congress'
                      });
                    }
                  }
                }
              }
            }
          }
          if (election.status === "voting" && election.endsAt <= at) {
            // Track votes cast
            for (const [voterId, targets] of Object.entries(this.state.electionVotes)) {
              const voterRule = this.rules.get(voterId);
              if (voterRule) {
                const voterNation = voterRule.nation;
                voterNation.statistics.votesCasted = (voterNation.statistics.votesCasted || 0) + (targets?.length || 0);
              }
            }
            
            for (const [faction, c] of Object.entries(this.congress(at))) {
              const ballots = Object.entries(this.state.electionVotes)
                .filter(([id]) => {
                  const voter = this.nation(id).nation;
                  return (
                    voter.factionKey === faction && voter.projects.broadcasting
                  );
                })
                .flatMap(([, targets]) => targets);
              election.representatives[faction] = c.eligible
                .filter((id) => ballots.includes(id))
                .sort(
                  (a, b) =>
                    ballots.filter((v) => v === b).length -
                      ballots.filter((v) => v === a).length ||
                    a.localeCompare(b),
                )
                .slice(0, c.seats);
              // Award XP to newly elected congress representatives
              try {
                election.representatives[faction].forEach((repId) => {
                  const repR = this.rules.get(repId);
                  if (repR) {
                    // Track times elected to congress
                    repR.nation.statistics.timesElectedCongress = (repR.nation.statistics.timesElectedCongress || 0) + 1;
                    
                    const sys = this.goalSystems.get(repId);
                    if (sys) sys.awardXP('electedCongress', 1, { faction, electedAt: now });
                  }
                });
              } catch(e) {}
            }
              this.state.electionVotes = {};
              // Election ended - notify all eligible voters of results
              if (this.notificationService) {
                for (const [faction, c] of Object.entries(this.congress(at))) {
                  const representatives = election.representatives[faction] || [];
                  const repNames = representatives.map(id => this.rules.get(id)?.nation?.name).filter(Boolean).join(', ') || 'None';
                  for (const voterId of Object.keys(this.state.electionVotes)) {
                    const voterRule = this.rules.get(voterId);
                    if (voterRule && voterRule.nation.factionKey === faction && voterRule.nation.projects.broadcasting) {
                      const account = this.state.accounts?.[voterId];
                      if (account) {
                        this.notificationService.create(account.id, 'electionEvent', {
                          title: 'Election Results',
                          body: `Congress election for ${faction} has ended. Elected: ${repNames}.`,
                          entityType: 'election',
                          entityId: election.id || 'congress'
                        });
                      }
                    }
                  }
                  // Also notify the elected representatives
                  for (const repId of representatives) {
                    const repAccount = this.state.accounts?.[repId];
                    if (repAccount) {
                      this.notificationService.create(repAccount.id, 'electionEvent', {
                        title: 'Elected to Congress!',
                        body: `You have been elected as a representative for ${faction}!`,
                        entityType: 'election',
                        entityId: election.id || 'congress'
                      });
                    }
                  }
                }
              }
              election.opensAt += 30 * HOUR;
            election.endsAt = election.opensAt + DAY;
            election.status = "scheduled";
          }
          for (const aid of Object.values(this.state.aid))
            if (
              ["pending", "accepted", "returning"].includes(aid.status) &&
              aid.endsAt <= at
            ) {
              if (aid.type === "money" && aid.status !== "accepted") {
                const sender = this.nation(aid.from);
                if (sender && sender.nation) sender.nation.money += aid.amount;
              }
              aid.status = aid.status === "accepted" ? "completed" : "returned";
              this.queueTerminalWrite?.("trades", { ...aid, id: aid.id, kind: "aid" });
              delete this.state.aid[aid.id];
            }
          for (const treaty of Object.entries(this.state.treaties)) {
            const [treatyId, t] = treaty;
            if (
              (t.status === "pending" && t.expiresAt <= at) ||
              (t.status === "active" &&
                t.endsAt &&
                t.endsAt <= at)
            )
              delete this.state.treaties[treatyId];
          }
          for (const r of this.rules.values()) {
            const n = r.nation;
            // Laboratory income diversion: labs divert % of tax revenue to research points each turn
            const labCount = Math.min(n.improvements?.researchLab || 0, 4);
            if (labCount > 0) {
              let rate = 0.025;
              if (n.projects.advancedResearch === 5) rate = 0.035;
              if (n.wonders.grandResearchAcademy) rate += 0.015;
              const researchIncome = Math.floor(n.taxRevenue * rate * labCount);
              n.researchPoints = (n.researchPoints || 0) + researchIncome;
            }
            // Fund active research from research points
            for (const task of n.activeResearch) {
              const available = Math.min(n.researchPoints, task.goal - task.progress);
              task.progress += available;
              n.researchPoints -= available;
            }
            // Complete finished research
            for (const task of n.activeResearch.filter((t) => t.progress >= t.goal)) {
              n.completedResearch.push(task.key);
              for (const [key, value] of Object.entries(r.research[task.key].effects))
                n.researchEffects[key] = (n.researchEffects[key] || 0) + value;
              r.player._onResearchCompleted();
            }
            n.activeResearch = n.activeResearch.filter((task) => task.progress < task.goal);
          }
          for (const m of Object.values(this.state.motions)) {
            if (m.status === "passed" && m.effectEndsAt && m.effectEndsAt <= at) {
              delete this.state.motions[m.id];
              continue;
            }
            if (!m.status.includes("voting") || m.endsAt > at) continue;
            const tally = (votes) => ({
              for: votes.filter((v) => v.vote === "for").length,
              against: votes.filter((v) => v.vote === "against").length,
              abstain: votes.filter((v) => v.vote === "abstain").length,
            });
            if (m.scope === "world" && m.status === "faction_voting") {
              m.factionResults = {};
              for (const [faction, c] of Object.entries(this.congress(at))) {
                const t = tally(
                  Object.values(m.votes).filter((v) => v.faction === faction),
                );
                m.factionResults[faction] = {
                  ...t,
                  seats: c.seats,
                  position:
                    t.for > t.against
                      ? "for"
                      : t.against > t.for
                        ? "against"
                        : "abstain",
                };
              }
              m.status = "world_voting";
              m.endsAt = at + 2 * DAY;
              continue;
            }
            let support;
            if (m.scope === "color") {
              const t = tally(Object.values(m.votes));
              support = t.for / Math.max(1, t.for + t.against + t.abstain);
            } else {
              const results = Object.values(m.factionResults);
              support =
                results
                  .filter((v) => v.position === "for")
                  .reduce((s, v) => s + v.seats, 0) /
                Math.max(
                  1,
                  results.reduce((s, v) => s + v.seats, 0),
                );
            }
            m.support = support;
            m.status = support >= m.threshold ? "passed" : "failed";
            if (this.aiManager?.notifyEvent && m.proposerId) {
              this.aiManager.notifyEvent(this, m.status === "passed" ? "motionPassed" : "motionFailed", { nationId: m.proposerId });
            }
            const def = this.base.motionTypes[m.type];
            m.effectEndsAt = def?.neutral ? null : at + (m.parameters.duration || 7) * DAY;
            
            // Track passed/failed motions for proposer
            const proposerNation = m.author ? this.nation(m.author)?.nation : null;
            if (proposerNation) {
              if (m.scope === "world") {
                if (m.status === "passed") {
                  proposerNation.statistics.worldForumMotionsPassed = (proposerNation.statistics.worldForumMotionsPassed || 0) + 1;
                  if (m.type === "CALENDAR_REFORM" || m.type === "WORLD_CALENDAR_REFORM") {
                    proposerNation.statistics.worldForumCalendarReforms = (proposerNation.statistics.worldForumCalendarReforms || 0) + 1;
                  }
                } else {
                  proposerNation.statistics.worldForumMotionsFailed = (proposerNation.statistics.worldForumMotionsFailed || 0) + 1;
                }
              } else if (m.scope === "color") {
                if (m.status === "passed") {
                  proposerNation.statistics.colorForumMotionsPassed = (proposerNation.statistics.colorForumMotionsPassed || 0) + 1;
                  if (m.type === "COLOR_CALENDAR_REFORM" || m.type === "CALENDAR_REFORM") {
                    proposerNation.statistics.colorForumCalendarReforms = (proposerNation.statistics.colorForumCalendarReforms || 0) + 1;
                  }
                } else {
                  proposerNation.statistics.colorForumMotionsFailed = (proposerNation.statistics.colorForumMotionsFailed || 0) + 1;
                }
              }
            }
            
            if (m.status === "passed") {
              if (m.type === "WORLD_NAME_CHANGE")
                this.state.worldName = m.parameters.newWorldName;
            }
            if (m.status === "failed") {
              delete this.state.motions[m.id];
            }
          }
          this.warMgr.process(this, at);
          for (const w of Object.values(this.state.wars)) {
            if (w.status === "ended" || w.endsAt > at) continue;
            if (w.status === "preparing") {
              w.status = "active";
              w.round = 1;
            } else {
              const a = w.attacker,
                b = w.defender,
                totals = sidesDamage(w);
              this.militaryMgr.processRoundCasualties(w);
              if (totals.attacker !== totals.defender)
                w.wins[totals.attacker > totals.defender ? a : b]++;
              if (Math.max(...Object.values(w.wins)) >= 2 || w.round === 3) {
                w.status = "ended";
                w.result =
                  w.wins[a] === w.wins[b]
                    ? "Draw"
                    : w.wins[a] > w.wins[b]
                      ? a
                      : b;
                // Zero all counter pool entries on war end (units are destroyed, not returned)
                for (const nationId of (w.participants || [])) {
                  if (w.counterUnits && w.counterUnits[nationId]) {
                    for (const type of ["soldiers", "tanks", "aircraft", "ships"]) {
                      w.counterUnits[nationId][type] = 0;
                    }
                  }
                }
                for (const id of w.participants) {
                  const r = this.nation(id),
                    n = r.nation;
                  if (w.result === "Draw") continue;
                  const won =
                    sideOf(w, w.result) ===
                    sideOf(w, id);
                  if (won) r.player._onBattleWon();
                  else r.player._onBattleLost();
                  n.statistics[won ? "warsWon" : "warsLost"] =
                    (n.statistics[won ? "warsWon" : "warsLost"] || 0) + 1;
                  n.temporaryEffects ||= [];
                  n.temporaryEffects.push({
                    type: won ? "happinessBonus" : "happinessReduction",
                    amount: won ? 5 : 3,
                    turnsRemaining: won ? 72 : 48,
                  });
                }
                
                // Create war ended notification for all participants
                if (this.notificationService) {
                  for (const id of w.participants) {
                    const account = this.state.accounts?.[id];
                    if (account) {
                      const accountNation = this.rules.get(id)?.nation;
                      const resultText = w.result === "Draw" 
                        ? "The war ended in a draw."
                        : (w.result === id ? "You won the war!" : "You lost the war.");
                      this.notificationService.create(account.id, 'warEnded', {
                        title: 'War Ended',
                        body: `${accountNation?.name || 'Your nation'}: ${resultText}`,
                        entityType: 'war',
                        entityId: w.id
                      });
                    }
                  }
                }
                
                // Notify AI system of war outcome
                if (this.aiManager?.notifyEvent) {
                  if (w.result !== 'Draw') {
                    const winnerId = w.result;
                    const loserId = w.participants.find(pid => pid !== w.result);
                    this.aiManager.notifyEvent(this, 'warWon', { winnerId, participants: w.participants });
                    this.aiManager.notifyEvent(this, 'warLost', { loserId, opponentId: winnerId });
                  }
                }
              } else {
                w.round++;
                w.damage = Object.fromEntries(
                  w.participants.map((id) => [id, 0]),
                );
                
                // Create war round end notification for all participants
                if (this.notificationService) {
                  for (const id of w.participants) {
                    const account = this.state.accounts?.[id];
                    if (account) {
                      this.notificationService.create(account.id, 'warRoundEnd', {
                        title: `War Round ${w.round - 1} Ended`,
                        body: `Round ${w.round - 1} of your war has concluded. Round ${w.round} begins in 4 hours.`,
                        entityType: 'war',
                        entityId: w.id
                      });
                    }
                  }
                }
              }
            }
            w.endsAt = at + 4 * HOUR;
          }
          const atDate = new Date(at);
          if (atDate.getUTCHours() === 0) {
            this.state.day++;
            // A day turn mutates every nation's state (money, population,
            // upkeep, production, etc.). Mark every nation dirty so the
            // dirty-only flush below persists these turn changes to disk.
            for (const r of this.rules.values()) this.markDirty("nations", r.nation.id);
            // Day processing also mutates global/collection domains
            // (treaties, aid/offers stored in trades, motions, wars,
            // worldbank, lottery, relics, global, votes). Mark whole
            // domains dirty since they are keyed by UUID/composite id.
            this.markDirty("treaties");
            this.markDirty("trades");
            this.markDirty("motions");
            this.markDirty("wars");
            this.markDirty("worldbank");
            this.markDirty("votes");
            this.markDirty("global");
            this.markDirty("relics");
            this.markDirty("sports-basketball");
            this.markDirty("sports-hockey");
            this.markDirty("sports-soccer");
            this.markDirty("sports-football");
            this.markDirty("sports-meta");
            this.markDirty("wrestling");
            this.markDirty("market");
            this.markDirty("casino");
            this.markDirty("alliances");
            // Periodic full snapshot for crash recovery / restart boot.
            // Runs once per game-day so the full state is persisted to disk
            // regularly even if dirty tracking misses a mutation between
            // per-action flushes. Configurable via EMPIRE_FULL_SNAPSHOT_SEC.
            const fullSnapshotSec = Number(process.env.EMPIRE_FULL_SNAPSHOT_SEC || 86400);
            const nowMs = this.clock();
            const lastFull = this.state.lastFullSnapshotMs || 0;
            if (fullSnapshotSec > 0 && nowMs - lastFull >= fullSnapshotSec * 1000) {
              this.state.lastFullSnapshotMs = nowMs;
              this.flushPersist(true);
            } else {
              // Normal per-tick flush (dirty-only).
              this.flushPersist(false);
            }
            // Currency rates update once per game-day (not per nation) —
            try {
              this.currencyMgr.updateRates(this);
            } catch (e) {
              console.error("currencyMgr.updateRates failed:", e.message);
            }
            // Real-time relic spawn checks and expiry (runs every turn)
            {
              const relicNow = at; // at = wall-clock ms, already in scope
              relicSystem.checkSpawns(this, relicNow);
              relicSystem.decayRelics(this, relicNow);
              this.state.relics = {
                activeRelics: relicSystem.activeRelics,
                lastSpawnAt: relicSystem.lastSpawnAt,
                lastSpawnedRelicId: relicSystem.lastSpawnedRelicId,
                nextSpawn1At: relicSystem.nextSpawn1At,
                nextSpawn2At: relicSystem.nextSpawn2At,
                cycleStartedAt: relicSystem.cycleStartedAt,
                spawn1Fired: relicSystem.spawn1Fired,
                spawn2Fired: relicSystem.spawn2Fired,
              };
            }
            this.turnTechMaximum = Math.max(
              0,
              ...[...this.rules.values()].map((r) => r.nation.tech),
            );
            for (const r of this.rules.values()) {
              r.setDay(this.state.day);
              this.processTurn(r);
              // Map loot key/chest spawn rolls (Task 6.2) — after each
              // nation's turn calculations, per design integration points.
              try {
                try {
                  r.nation.equipmentLuckBonus =
                    equipmentSystem.getNationBonuses(r.nation).luck || 0;
                } catch (e) {}
                _lootSys.runSpawnTurn(this.state, r, this.state.day);
              } catch (e) {
                console.error("Map loot spawn error:", e.message);
              }
            }
            // Map loot expiry sweep (Task 8.2) — end of Game_Turn, after all
            // nations have spawned/claimed for this turn.
            try {
              _lootSys.expireLoot(this.state, this.state.day);
            } catch (e) {
              console.error("Map loot expiry error:", e.message);
            }
            // Check UTC period resets for each account's goal system
            const goalNow = this.processingAt ?? this.clock();
            for (const [, sys] of this.goalSystems) {
              sys.checkPeriodResets(goalNow);
            }
            this.warMgr.collectDebts();
            tradeAidSystem.processFalloffs(this);
            this.sportsWrestlingMgr.turn(at, this.state.day);
            for (const offer of Object.values(this.state.offers))
              if (
                offer.status === "returning" &&
                offer.returnDay <= this.state.day
              ) {
                const n = this.nation(offer.owner).nation;
                if (offer.side === "buy") n.money += offer.amount * offer.price;
                else n.resources[offer.resource] += offer.amount;
                offer.status = "returned";
                this.queueTerminalWrite?.("trades", { ...offer, kind: "offer" });
                delete this.state.offers[offer.id];
              }
            this.diseaseMgr.rollGlobalDiseaseSpawn();
            this.lotteryMgr.runLotteryDrawing();
            // AI nations take their daily action after all player turns resolve
            this.aiManager.tick(this);
            // Hive Mind alliance management tick
            this.hivemindManager.tick(this);
          }
          for (const r of this.rules.values()) this.refresh(r);
          rankings.record(this, at);
        }
      });
    } finally {
      delete this.processingAt;
    }
    return true;
  }
  processTurn(r) {
    const n = r.nation;
    // Apply relic stat boosts at start of turn (before resource/food/water calcs)
    relicSystem.applyBoosts(n, r.player);
    n.processTemporaryEffects();
    this.refresh(r);
    // Step demographics: age cohorts, births/deaths, job allocation (P1)
    if (n.demographics) {
      const ctx = { currentTurn: this.state.turn, population: n.population };
      stepDemographics(n, ctx);
      calculateJobs(n);
    }
    if (n.motionModifiers.techSharing) {
      const sharing = n.motionModifiers.techSharing;
      n.tech += Math.max(
        0,
        Math.floor(
          ((Math.min(this.turnTechMaximum, sharing.threshold) - n.tech) *
            sharing.rate) /
            100,
        ),
      );
      this.refresh(r);
    }
    // Staged resource system: mineral production, stage aging, 2:1 transitions,
    // and food/water production (plan §10.5)
    r.resourceSystem.processTurn(n);
    r.resourceSystem.processFoodWater(n);
    this.refresh(r);
    if (this.aiManager?.notifyEvent && (n.happiness || 0) > 75) {
      this.aiManager.notifyEvent(this, "happinessHigh", { nationId: n.id });
    }
    // Equipment durability decay (flat 1/turn on equipped items)
    equipmentSystem.processTurn(n);
    // Track login streak - treat processTurn as daily login activity
    this.loginMgr.updateLoginDate(n);
    this.loginMgr.grantLoginChest(n);
    // Elite day processing (market-elite-tokens, Req 7.5/7.7) � tenure + grace eval
    if (this.marketMgr) this.marketMgr.processEliteDay(this.processingAt ?? this.clock());
    // Award XP for resource production (raw and manufactured per mineral)
    try {
      const prod = n.resourceProduction || {};
      const rawProduced = prod.rawProduced || {};
      const manufacturedProduced = prod.manufacturedProduced || {};
      const nationGoalSys = this.goalSystems.get(n.id);
      for (const mineral of ['steel', 'bronze', 'lead', 'aluminum', 'copper', 'uranium', 'gasoline']) {
        const rawAmt = rawProduced[mineral] || 0;
        const manuAmt = manufacturedProduced[mineral] || 0;
        if (rawAmt > 0 && nationGoalSys) {
          nationGoalSys.awardXP('produceRaw', rawAmt, { resourceKey: mineral, nation: n });
        }
        if (manuAmt > 0 && nationGoalSys) {
          nationGoalSys.awardXP('produceManufactured', manuAmt, { resourceKey: mineral, nation: n });
        }
      }
    } catch(e) {}
    // Goal-based chest rewards: monthly login chest on day % 30
    try {
      if (this.state.day % 30 === 0) {
        this.loginMgr.grantMonthlyLoginChest(n);
      }
      // Yearly reset for chest stacks (chest3/chest4 accumulation)
      if (this.state.day % 365 === 0) {
        if (n.equipment && n.equipment.chestStacks) {
          n.equipment.chestStacks.chest3 = 0;
          n.equipment.chestStacks.chest4 = 0;
        }
        // Also reset chest counts in nation.equipment.chests for yearly reset
        if (n.equipment && n.equipment.chests) {
          n.equipment.chests.chest3 = 0;
          n.equipment.chests.chest4 = 0;
        }
      }
    } catch(e) {}
    // Apply active food/water timed bonuses exactly once per turn
    this.resourceSystem.applyActiveBonuses(n);
    const upkeep = n.calculateDailyMaintenanceCosts();
    let costs = { money: upkeep.money };
    for (const key of Object.keys(costs))
      costs[key] *= n.motionModifiers.upkeep;
    // Add building upkeep � apply gov/religion landUpkeepModifier and infraUpkeepModifier
    let buildingUpkeepTotal = 0;
    // Improvements: small upkeep (reduced by landUpkeepModifier from gov/religion)
    buildingUpkeepTotal += ((n.improvements ? Object.values(n.improvements).reduce((a,b)=>a+b,0) : 0) * 25000) * (n.landUpkeepModifier || 1);
    // Projects: medium upkeep (reduced by infraUpkeepModifier from gov/religion)
    buildingUpkeepTotal += ((n.projects ? Object.values(n.projects).reduce((a,b)=>a+b,0) : 0) * 125000) * (n.infraUpkeepModifier || 1);
    // Wonders: high upkeep (no modifier � wonders are always full cost)
    buildingUpkeepTotal += (n.wonders ? Object.values(n.wonders).reduce((a,b)=>a+b,0) : 0) * 625000;
    costs.money += buildingUpkeepTotal * (n.motionModifiers.upkeep || 1);
    // Bill stacking: pay if affordable, otherwise accumulate with growing penalty
    n.militaryMaintenanceDeficit = this.affordability(n, costs).length > 0;
    if (!n.militaryMaintenanceDeficit) {
      this.pay(n, costs);
    } else {
      n.stackedBills = (n.stackedBills || 0) + Math.floor(costs.money);
      n.stackedBillsTurns = (n.stackedBillsTurns || 0) + 1;
    }
    // Apply compound interest on stacked bills once past BILL_STACK_THRESHOLD (24 turns)
    if ((n.stackedBills || 0) > 0 && (n.stackedBillsTurns || 0) >= 24) {
      const billRate = this.currencyMgr.calculateBillInterestRate(n, this);
      n.lastBillInterestRate = billRate;
      const billInterest = this.currencyMgr.calculateBillInterest(n.stackedBills, n.stackedBillsTurns, billRate);
      if (billInterest > 0) {
        n.stackedBills += Math.floor(billInterest);
        if (this.state.lottery) this.state.lottery.pool = (this.state.lottery.pool || 0) + Math.floor(billInterest);
      }
    }
    // Clear deficit flag and counter when bills are fully paid off
    if ((n.stackedBills || 0) === 0) {
      n.militaryMaintenanceDeficit = false;
      n.stackedBillsTurns = 0;
    }
    // Tax stacking: accumulate instead of auto-crediting � player must collect via collectTaxes action
    const thisTurnTax = Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3);
    n.stackedTaxes = (n.stackedTaxes || 0) + thisTurnTax;
    n.stackedTaxesTurns = (n.stackedTaxesTurns || 0) + 1;
    // Apply compound interest on stacked taxes once past TAX_STACK_THRESHOLD (12 turns)
    if ((n.stackedTaxesTurns || 0) >= 12) {
      const taxRate = this.currencyMgr.calculateTaxInterestRate(n, this);
      n.lastTaxInterestRate = taxRate;
      const taxInterest = this.currencyMgr.calculateTaxInterest(n.stackedTaxes, n.stackedTaxesTurns, taxRate);
      if (taxInterest > 0) {
        n.stackedTaxes += Math.floor(taxInterest);
        if (this.state.lottery) this.state.lottery.pool = (this.state.lottery.pool || 0) + Math.floor(taxInterest);
      }
    }
    const limits = this.buildingMgr.limits(r);
    const production = {
      missiles:
        (n.projects.missileSilo || 0) * (n.wonders.enhancedSilos ? 2 : 1),
      spies:
        (n.projects.spyOperations || 0) * (n.wonders.enhancedSpyOps ? 5 : 3),
      nukes:
        n.wonders.nuclearWarheadFacility && !n.motionModifiers.nuclearBan
          ? n.wonders.enhancedNuclearWarheads
            ? 2
            : 1
          : 0,
    };
    for (const [type, count] of Object.entries(production))
      n.militaryUnits[type] += Math.min(
        count,
        Math.max(0, limits[type] - n.militaryUnits[type]),
      );
    if (n.wonders.great_library) n.researchPoints += 200;
    r.player._onDayPassed();
    // Auto loan repayments: nation receives tax income above, then services debt.
    this.processAutoRepayments(r.nation);
    n.statistics.totalTurns++;
    if (n.projects.governmentStatue) {
      n.demandTimer.governmentDaysRemaining = 30;
      n.demandTimer.isDemandingGovernment = false;
      n.demandTimer.currentGovernmentHint = null;
      n.demandTimer.demandedGovernment = null;
      n.demandTimer.governmentResponseDaysRemaining = 0;
    }
    // Resources removed
    if (n.projects.religiousStatue) {
      n.demandTimer.religionDaysRemaining = 30;
      n.demandTimer.isDemandingReligion = false;
      n.demandTimer.currentReligionHint = null;
      n.demandTimer.demandedReligion = null;
      n.demandTimer.religionResponseDaysRemaining = 0;
    }
    n.checkDemands();
    if (this.aiManager?.notifyEvent && (n.demandTimer?.isDemandingGovernment || n.demandTimer?.isDemandingReligion)) {
      this.aiManager.notifyEvent(this, "demandFired", { nationId: n.id });
    }
    // Per-turn relic random effects (The Jar, Loot Bag, Wild Card, Tax Die re-roll)
    relicSystem.processTurn(n, r.player);

    // -- Situation spawning ---------------------------------------------------
    // Spawn nation/population/military situations server-side every 6 turns.
    // Situations are stored on n.events.active and displayed to the player via the view.
    if (this.state.day > 0 && this.state.day % 6 === 0) {
      this._spawnSituations(r);
    }

    // Zone modifiers — dedicated final stage, after all other stat
    // calculations in processTurn (Task 4.2). Flushes staged zone changes,
    // then multiplies the already-computed stats per zone share thresholds.
    try {
      const { ZoneSystem } = require('./world-zones.js');
      new ZoneSystem().applyStagedModifiers(this.state, n);
    } catch(e) {
      // Zone system not critical — log but don't crash turn processing
      console.error('Zone modifier error:', e.message);
    }
  }
  // -- Convenience router: award XP through a nation's per-account goal system -
  awardXP(r, source, multiplier = 1, ctx = {}) {
    const sys = this.goalSystems.get(r.nation.id);
    if (!sys) return 0;
    const result = sys.awardXP(source, multiplier, ctx);
    // Goal/XP progress is per-account state that must persist with the action.
    if (typeof this.markDirty === "function") this.markDirty("goals", r.nation.id);
    return result;
  }

  // -- Tutorial task progress tracking -----------------------------------------
  tutorialTaskProgress(r, trigger, multiplier = 1) {
    tutorialTaskProgress(this, r.nation.id, trigger, multiplier);
    if (typeof this.markDirty === "function") this.markDirty("goals", r.nation.id);
  }

  // -- Server-side situation spawning ----------------------------------------
  // Spawns nation/population/military situations onto n.events.active so the
  // client can display them and the player can resolve them via resolveSituation.
  _spawnSituations(r) {
    const world = this;
    const n = r.nation;
    const defs = world.base.situationDefinitions || {};

    // Ensure n.events structure exists
    n.events = n.events || {};
    n.events.active = n.events.active || { nation: [], population: [], military: [] };
    const active = n.events.active;

    // Count total pending slots (happiness-penalised situations awaiting choice)
    const totalPending = (active.nation || []).filter(s => s.status === 'pending').length
      + (active.population || []).filter(s => s.status === 'pending').length
      + (active.military || []).filter(s => s.status === 'pending').length;
    const SLOT_LIMIT = 5;
    if (totalPending >= SLOT_LIMIT) return;

    // Determine war/peace state
    const atWar = Object.values(world.state.wars || {}).some(
      w => w.status !== 'ended' && (w.attacker === n.id || w.defender === n.id)
    );

    // Pick a type weighted by war/peace
    const weights = {
      nation:     atWar ? 0.25 : 0.30,
      population: atWar ? 0.25 : 0.35,
      military:   atWar ? 0.40 : 0.25,
    };
    const totalWeight = weights.nation + weights.population + weights.military;
    let roll = Math.random() * totalWeight;
    let type = 'nation';
    if (roll < weights.nation) type = 'nation';
    else if (roll < weights.nation + weights.population) type = 'population';
    else type = 'military';

    // Type slot limits
    const typeLimit = { nation: 3, population: 3, military: 3 };
    const typeCount = (active[type] || []).filter(s => s.status === 'pending').length;
    if (typeCount >= typeLimit[type]) return;

    // Pick a random definition from the loaded catalog
    const categoryMap = defs[type] || defs[`${type}situations`] || {};
    const pool = Object.values(categoryMap).flat();
    if (!pool.length) return;

    // Filter military situations by war/peace
    let eligible = pool;
    if (type === 'military') {
      const warFiltered = pool.filter(ev => ev.war_peace === (atWar ? 'war' : 'peace'));
      if (warFiltered.length > 0) eligible = warFiltered;
    }

    const def = eligible[Math.floor(Math.random() * eligible.length)];
    if (!def) return;

    // Avoid duplicate active situation with the same id
    const alreadyActive = (active[type] || []).some(s => s.id === def.id && s.status === 'pending');
    if (alreadyActive) return;

    const instance = {
      id: def.id,
      title: def.title,
      description: def.description,
      choices: def.choices,
      type,
      situationType: type,
      status: 'pending',
      spawnedAt: world.state.day,
      happinessPenaltyApplied: true,
      definition: def,
    };

    active[type] = active[type] || [];
    active[type].push(instance);

    // Apply -10 happiness penalty for pending situation
    n.nationStats = n.nationStats || {};
    n.nationStats.happiness = Math.max(0, (n.nationStats.happiness || 50) - 10);
    n.happiness = n.nationStats.happiness;
  }
}
module.exports = { World, HOUR, DAY, check, text, quantity };

>>>>>>> origin/main
