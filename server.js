"use strict";
require("dotenv").config();
const { GameConfig } = require("./core/config.js");
globalThis.GameConfig = GameConfig;
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { World, DAY, check } = require("./server/world/world");
const scrypt = promisify(crypto.scrypt);
const root = __dirname;
const { serve } = require("./server/static");
const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

// â”€â”€ Admin email seeding (from .env ADMIN_EMAILS) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Comma-separated list of emails auto-granted super_admin when their nation is created.
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);
const isAdminEmail = (email) =>
  email && ADMIN_EMAILS.has(String(email).trim().toLowerCase());

/**
 * Grant super_admin to a nation/account when its email matches ADMIN_EMAILS.
 * Call inside a world.transact() so the flags are persisted atomically.
 *
 * NOTE: nations live in world.rules (a Map), not world.state.nations.
 * world.state.nations is only produced by snapshot() for persistence.
 */
const OWNER_EMAIL = "cody.ray.inc@gmail.com";
const grantAdminByEmail = (world, id) => {
  const account = world.state.accounts?.[id];
  if (!account) return false;
  if (!isAdminEmail(account.email)) return false;
  const isOwner = String(account.email).trim().toLowerCase() === OWNER_EMAIL;
  const newAdminLevel = isOwner ? 1 : 2;
  account.isAdmin = true;
  account.adminLevel = newAdminLevel;
  account.role = isOwner ? "owner" : "watcher";
  // Also update the live nation object if it exists
  const r = world.rules?.get(id);
  if (r?.nation) {
    r.nation.isAdmin = true;
    r.nation.adminLevel = newAdminLevel;
    r.nation.role = isOwner ? "owner" : "watcher";
  }
  // Sync Elite status with new admin level
  const eliteSystem = world.marketMgr && world.marketMgr.elite;
  if (eliteSystem) {
    const { syncAdminElite } = require("./server/admin-system.js");
    syncAdminElite(account, newAdminLevel, eliteSystem, Date.now());
  }
  return true;
};
const { handleQueryRoutes } = require("./server/query-routes");
const { AdminManager, HttpError } = require("./server/admin-system.js");
const TarotSystem = require("./systems/Other/tarot-system.js");
const tarotSystem = new TarotSystem();
tarotSystem.init();

// Casino: the single authoritative instance lives on the World
// (world.casinoSystem) and is persisted by the persistence bridge to
// casino.json. /api/fortune dispatches through it inside world.transact().

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// /api/fortune DISPATCHER
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

async function fortuneDispatcher(game, action, data, nation, casinoSystem, player) {
  switch (game) {
    case "scratchOff":
      return dispatchScratchOff(action, data, nation, casinoSystem);
    case "wheel":
      return dispatchWheel(action, data, nation, casinoSystem);
    case "keno":
      return dispatchKeno(action, data, nation, casinoSystem);
    case "blackjack":
      return dispatchBlackjack(action, data, nation, casinoSystem, player);
    case "gamblerDice":
      return dispatchGamblerDice(action, data, nation, casinoSystem, player);
    default:
      throw new Error(`Unknown casino game: ${game}`);
  }
}

function dispatchScratchOff(action, data, nation, casinoSystem) {
  const scratchOffSystem = casinoSystem.scratchOffSystem;
  switch (action) {
    case "getCards": {
      const cards = scratchOffSystem.getAvailableCards ? scratchOffSystem.getAvailableCards() : [];
      return { ok: true, cards };
    }
    case "buyCard": {
      const { cardId, cardType } = data || {};
      let targetCardId = cardId;
      if (!targetCardId && cardType) {
        const cards = scratchOffSystem.getAvailableCards ? scratchOffSystem.getAvailableCards() : [];
        const match = cards.find(c => c.type === cardType);
        if (!match) throw new Error(`No available ${cardType} card`);
        targetCardId = match.id;
      }
      if (!targetCardId) throw new Error("cardId or cardType required");
      const result = scratchOffSystem.purchaseCard(nation, targetCardId, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, card: result.card, money: nation.money, pool: casinoSystem.getPool() };
    }
    case "revealTile": {
      const { cardId, tileIndex } = data || {};
      if (!cardId || tileIndex === undefined) throw new Error("cardId and tileIndex required");
      const result = scratchOffSystem.revealTile(nation, cardId, tileIndex);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, symbol: result.symbol, card: result.card, won: result.won, prize: result.prize, fullyRevealed: result.fullyRevealed };
    }
    case "claimPrize": {
      const { cardId } = data || {};
      if (!cardId) throw new Error("cardId required");
      const result = scratchOffSystem.claimPrize(casinoSystem, nation, cardId);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, prize: result.prize, prizeType: result.prizeType, money: nation.money };
    }
    case "autoScratch": {
      const { cardId } = data || {};
      if (!cardId) throw new Error("cardId required");
      const result = scratchOffSystem.revealAllTiles ? scratchOffSystem.revealAllTiles(nation, cardId) : null;
      if (!result || !result.ok) throw new Error(result ? result.reason : "Auto-scratch not supported");
      return { ok: true, card: result.card, won: result.won, prize: result.prize, fullyRevealed: true };
    }
    default:
      throw new Error(`Unknown scratch-off action: ${action}`);
  }
}

function dispatchWheel(action, data, nation, casinoSystem) {
  const wheelSystem = casinoSystem.wheelSystem;
  switch (action) {
    case "getSlices": {
      const slices = casinoSystem.getOrBuildDailyWheel ? casinoSystem.getOrBuildDailyWheel() : [];
      return { ok: true, slices };
    }
    case "spin":
    case "stop":
    case "auto": {
      const wheel = casinoSystem.getOrBuildDailyWheel ? casinoSystem.getOrBuildDailyWheel() : null;
      if (!wheel) throw new Error("Wheel not available");
      const spinResult = wheelSystem.spin(wheel);
      const casino = nation.casino || {};
      const dayStart = new Date();
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayStartedMs = dayStart.getTime();
      const freeUsed = casino.games?.wheel?.freeSpinUsedToday === dayStartedMs;
      let cost = 0;
      let isFree = false;
      if (!freeUsed) {
        isFree = true;
        casino.games = casino.games || {};
        casino.games.wheel = casino.games.wheel || {};
        casino.games.wheel.freeSpinUsedToday = dayStartedMs;
      } else {
        cost = 1000;
        if ((nation.money || 0) < cost) throw new Error("Insufficient funds for spin");
        nation.money -= cost;
        casinoSystem.addToPool(cost, 'wheel_spin');
      }
      const applied = wheelSystem.applySpinResult(nation, casino, spinResult.slice, world.state.day);
      return {
        ok: true,
        slice: spinResult.slice,
        physics: spinResult.physics,
        isFree,
        cost,
        money: nation.money,
        pool: casinoSystem.getPool(),
        messages: applied.messages,
        payout: applied.payout,
      };
    }
    default:
      throw new Error(`Unknown wheel action: ${action}`);
  }
}

function dispatchKeno(action, data, nation, casinoSystem) {
  const kenoSystem = casinoSystem.kenoSystem;
  switch (action) {
    case "getPets": {
      return { ok: true, pets: kenoSystem.getPetIcons ? kenoSystem.getPetIcons() : [] };
    }
    case "getPayoutGrid": {
      const { pickCount } = data || {};
      const n = Number(pickCount) || 1;
      const grid = [];
      for (let m = 0; m <= 10; m++) {
        const entry = kenoSystem.payoutTable && kenoSystem.payoutTable[m];
        if (!entry) continue;
        let base, ten, tenMult;
        if (n === 10) {
          base = entry.ten;
          ten = entry.ten;
          tenMult = entry.tenMult;
        } else {
          base = entry.base;
          ten = null;
          tenMult = null;
        }
        grid.push({ matches: m, base, ten, tenMult });
      }
      return { ok: true, pickCount: n, grid };
    }
    case "lastDraw": {
      const drawing = kenoSystem.currentDrawing || null;
      return { ok: true, drawing };
    }
    case "buyTicket": {
      const { petIds, bet } = data || {};
      if (!petIds || !Array.isArray(petIds) || petIds.length < 1 || petIds.length > 10)
        throw new Error("Select 1-10 pets");
      const amount = Number(bet) || 100000;
      if ((nation.money || 0) < amount) throw new Error("Insufficient funds");
      const result = kenoSystem.purchaseTickets(nation, 1, [{ pets: petIds }]);
      if (!result.ok) throw new Error(result.reason);
      nation.money -= amount;
      casinoSystem.addToPool(amount, 'keno_wager');
      return { ok: true, tickets: result.tickets, totalCost: result.totalCost, money: nation.money };
    }
    default:
      throw new Error(`Unknown keno action: ${action}`);
  }
}

function dispatchBlackjack(action, data, nation, casinoSystem, player) {
  const blackjackSystem = casinoSystem.blackjackSystem;
  const cardSet = player?.settings?.ui?.cardSet || nation?.settings?.ui?.cardSet || 'white-red';
  switch (action) {
    case "getTables": {
      const tables = blackjackSystem.listTables();
      return { ok: true, tables };
    }
    case "joinTable": {
      const table = blackjackSystem.getPublicTable(r.player.getSkillValue('profligacy') || 0);
      const result = blackjackSystem.joinTable(table, 0, nation.id, nation.id);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, tableId: table.tableId, seat: result.seat, cardSet };
    }
    case "placeBet": {
      const { tableId, seatIndex, amount } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.placeBet(table, seatIndex, amount, nation, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, money: nation.money, tableState: blackjackSystem.getTableState(table, cardSet) };
    }
    case "dealInitial": {
      const { tableId } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.dealInitial(table);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, tableState: result.tableState, insuranceOffered: !!result.insuranceOffered };
    }
    case "hit": {
      const { tableId, seatIndex } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.hit(table, seatIndex);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, tableState: blackjackSystem.getTableState(table, cardSet) };
    }
    case "stand": {
      const { tableId, seatIndex } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.stand(table, seatIndex);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, tableState: blackjackSystem.getTableState(table, cardSet) };
    }
    case "doubleDown": {
      const { tableId, seatIndex } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.doubleDown(table, seatIndex, nation, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, money: nation.money, tableState: blackjackSystem.getTableState(table, cardSet) };
    }
    case "split": {
      const { tableId, seatIndex } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.split(table, seatIndex, nation, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, money: nation.money, tableState: blackjackSystem.getTableState(table, cardSet), splitHandActive: !!result.splitHandActive };
    }
    case "surrender": {
      const { tableId, seatIndex } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.surrender(table, seatIndex, nation, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, money: nation.money, tableState: blackjackSystem.getTableState(table, cardSet) };
    }
    case "leaveTable": {
      const { tableId, seatIndex } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = blackjackSystem.leaveTable(table, seatIndex);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true };
    }
    case "getTableState": {
      const { tableId } = data || {};
      const table = blackjackSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      return { ok: true, tableState: blackjackSystem.getTableState(table, cardSet) };
    }
    default:
      throw new Error(`Unknown blackjack action: ${action}`);
  }
}

function dispatchGamblerDice(action, data, nation, casinoSystem, player) {
  const gamblerDiceSystem = casinoSystem.gamblerDiceSystem;
  const diceType = player?.settings?.ui?.diceType || nation?.settings?.ui?.diceType || 'white';
  const diceStyle = player?.settings?.ui?.diceStyle || nation?.settings?.ui?.diceStyle || 'digits';
  switch (action) {
    case "getTables": {
      const tables = gamblerDiceSystem.listTables();
      return { ok: true, tables };
    }
    case "getBetMenu": {
      const { dieSize, diceCount } = data || {};
      return gamblerDiceSystem.getBetMenu(dieSize || 'd6', diceCount || 1);
    }
    case "joinTable": {
      const table = gamblerDiceSystem.getPublicTable(player.getSkillValue('profligacy') || 0);
      const result = gamblerDiceSystem.joinTable(table, 0, nation.id, nation.id);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, tableId: table.tableId, seat: result.seat, diceType, diceStyle };
    }
    case "setDieSize": {
      const { tableId, dieSize } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      if (table.status !== 'waiting') throw new Error("Cannot change die size mid-round");
      table.dieSize = dieSize;
      table.point = null;
      table.pointEstablished = false;
      return { ok: true, dieSize: table.dieSize };
    }
    case "setDiceCount": {
      const { tableId, diceCount } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      if (table.status !== 'waiting') throw new Error("Cannot change dice count mid-round");
      const n = Math.min(Math.max(1, Number(diceCount) || 1), 5);
      table.diceCount = n;
      return { ok: true, diceCount: table.diceCount };
    }
    case "placeBet": {
      const { tableId, seatIndex, betType, target, amount } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = gamblerDiceSystem.placeBet(table, seatIndex, betType, target, amount, nation, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, money: nation.money, tableState: gamblerDiceSystem.getTableState(table, diceType) };
    }
    case "rollDice": {
      const { tableId } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const shooter = table.getSeat(table.shooterSeatIndex);
      if (!shooter || shooter.nationId !== nation.id) throw new Error("Only the shooter can roll");
      const result = gamblerDiceSystem.roll(table, casinoSystem);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true, tableState: gamblerDiceSystem.getTableState(table, diceType), roll: result.roll, results: result.results, jackpotWinners: result.jackpotWinners, status: result.status };
    }
    case "passDice": {
      const { tableId } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      if (table.status !== 'waiting' && table.status !== 'betting' && table.status !== 'closed') throw new Error("Cannot pass dice mid-round");
      const occupied = table.getOccupiedSeats();
      if (occupied.length < 2) throw new Error("Need at least 2 players to pass dice");
      // Pass shooter to next occupied seat after current shooter
      const cur = table.shooterSeatIndex;
      let next = null;
      for (let i = 1; i <= occupied.length; i++) {
        const idx = (cur + i) % 6;
        const s = table.getSeat(idx);
        if (s && !s.isEmpty()) { next = idx; break; }
      }
      if (next === null) throw new Error("No other player to pass to");
      table.setShooter(next);
      return { ok: true, shooterSeatIndex: table.shooterSeatIndex, tableState: gamblerDiceSystem.getTableState(table, diceType) };
    }
    case "leaveTable": {
      const { tableId, seatIndex } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      const result = gamblerDiceSystem.leaveTable(table, seatIndex);
      if (!result.ok) throw new Error(result.reason);
      return { ok: true };
    }
    case "getTableState": {
      const { tableId } = data || {};
      const table = gamblerDiceSystem.getTable(tableId);
      if (!table) throw new Error("Table not found");
      return { ok: true, tableState: gamblerDiceSystem.getTableState(table, diceType), diceType, diceStyle };
    }
    default:
      throw new Error(`Unknown gambler dice action: ${action}`);
  }
}

// â”€â”€â”€ Persistence Layer (file-based domain databases) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const { initializePersistence, shutdownPersistence } = require("./core/persistence-init");
const { DatabaseManager_Instance } = require("./core/database-manager");

// â”€â”€â”€ OAuth / Auth subsystem (Express + Passport) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const express = require("express");
const expressSession = require("express-session");
const PassportConfig = require("./core/auth/passport-config");
const AuthRoutes = require("./core/auth/auth-routes");

/**
 * Build an Express sub-app that handles all /auth/* routes.
 * The returned app is called from the main http handler for any request
 * whose pathname starts with /auth/.
 */
function buildAuthApp(world) {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  // Passport requires a session to complete the OAuth handshake (even when
  // the final credential is a stateless JWT).
  app.use(
    expressSession({
      secret: process.env.SESSION_SECRET || "empire-fallback-secret",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.SECURE_COOKIES === "true",
        httpOnly: true,
        maxAge: 10 * 60 * 1000, // 10-minute session just for the OAuth handshake
      },
    }),
  );
  const db = DatabaseManager_Instance.get("accounts");

  // Proxy the DB so createUser/updateUser also sync into world.state.accounts.
  // This bridges the file-based AccountDatabase ID space with the world's
  // in-memory accounts map so /api/login-oauth and /api/nation-create can find
  // the OAuth user immediately after the callback redirects back.
  const worldSyncDb = new Proxy(db, {
    get(target, prop, receiver) {
      if (prop === "createUser") {
        return async (accountData) => {
          const id = await target.createUser(accountData);
          world.transact(() => {
            world.state.accounts ||= {};
            world.state.accounts[id] = {
              ...world.state.accounts[id],
              id,
              username:       accountData.username       || world.state.accounts[id]?.username || "",
              email:          accountData.email          || world.state.accounts[id]?.email    || "",
              authProvider:   accountData.authProvider   || "oauth",
              googleId:       accountData.googleId       || world.state.accounts[id]?.googleId   || null,
              discordId:      accountData.discordId      || world.state.accounts[id]?.discordId  || null,
              profilePicture: accountData.profilePicture || world.state.accounts[id]?.profilePicture || null,
            };
            world.markDirty("accounts", id);
          });
          return id;
        };
      }
      if (prop === "updateUser") {
        return async (id, updates) => {
          const result = await target.updateUser(id, updates);
          world.transact(() => {
            world.state.accounts ||= {};
            if (world.state.accounts[id]) {
              Object.assign(world.state.accounts[id], updates);
            } else {
              world.state.accounts[id] = { id, ...updates };
            }
            world.markDirty("accounts", id);
          });
          return result;
        };
      }
      const val = Reflect.get(target, prop, receiver);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });

  const passportConfig = new PassportConfig(worldSyncDb, world);
  app.use(passportConfig.initialize());
  app.use(passportConfig.session());
  const authRoutes = new AuthRoutes(passportConfig, worldSyncDb);
  app.use("/auth", authRoutes.getRouter());
  return app;
}
async function passwordHash(
  password,
  salt = crypto.randomBytes(16).toString("hex"),
) {
  check(
    typeof password === "string" &&
      password.length >= 10 &&
      password.length <= 200,
    "Password must contain 10â€“200 characters",
  );
  return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}
function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
         req.socket?.remoteAddress || 'unknown';
}

function createServer(options = {}) {
  const world =
    options.world ||
    new World({
      file: process.env.WORLD_FILE || path.join(root, "saves/world.json"),
    });
  
  // Initialize Discord bot for DM notifications
  let discordClient = null;
  if (process.env.DISCORD_BOT_TOKEN) {
    const { Client, GatewayIntentBits } = require('discord.js');
    discordClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.MessageContent
      ]
    });
    discordClient.login(process.env.DISCORD_BOT_TOKEN).catch(err => {
      console.error('Failed to login Discord bot:', err.message);
    });
    // Set Discord client on notification service
    if (world.notificationService) {
      world.notificationService.setDiscordClient(discordClient);
    }
  } else {
    console.log('Discord bot token not set — Discord DM notifications disabled');
  }
  
  const adminMgr = new AdminManager(world, { root: path.resolve(__dirname) });
  const clients = new Set(),
    limits = new Map();
  let fatalError = null;

  // SSE notification push for real-time in-game notifications
  world.pushNotificationToAccount = (accountId, notification) => {
    for (const c of clients) {
      if (c.id === accountId) {
        c.res.write(`event: notification\ndata: ${JSON.stringify({ notification })}\n\n`);
      }
    }
  };

  // Build the Express auth sub-app once per server instance
  const authApp = buildAuthApp(world);
  const session = (req) => {
    const token = (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith("session="))
      ?.slice(8);
    const saved = token && world.state.sessions?.[hash(token)];
    return saved && saved.expires > world.clock() ? saved : null;
  };
  const json = (res, status, value) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(value));
  };
  // SSE broadcast: acting nation receives its full view; all other connected
  // clients receive a lightweight delta (revision bump + changed collections)
  // so no client ever gets an O(nations) full payload on another player's
  // action. Full world state remains available on demand via /api/state.
  const broadcast = async (actingId = null, changed = {}) => {
    for (const c of clients) {
      if (
        !world.state.sessions?.[c.key] ||
        world.state.sessions[c.key].expires <= world.clock()
      ) {
        c.res.end();
        clients.delete(c);
        continue;
      }
      if (c.res.writableLength > 1_000_000) {
        c.res.destroy();
        clients.delete(c);
        continue;
      }
      if (actingId && c.id === actingId) {
        // The acting player gets their own full view to confirm their action.
        const view = await world.viewMgr.view(c.id);
        c.res.write(`event: state\ndata: ${JSON.stringify(view)}\n\n`);
      } else {
        // Lightweight delta for everyone else.
        c.res.write(
          `event: delta\ndata: ${JSON.stringify({
            revision: world.state.revision,
            serverTime: world.clock(),
            day: world.state.day,
            changed,
          })}\n\n`,
        );
      }
    }
  };
  const readBody = async (req, maxBytes = 64_000) => {
    check(
      req.headers["content-type"]?.split(";")[0] === "application/json",
      "JSON request required",
    );
    if (req.headers.origin)
      check(
        new URL(req.headers.origin).host === req.headers.host,
        "Cross-origin writes are not allowed",
      );
    let length = 0;
    const chunks = [];
    for await (const chunk of req) {
      length += chunk.length;
      check(length <= maxBytes, "Request too large");
      chunks.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    check(
      body && typeof body === "object" && !Array.isArray(body),
      "Invalid request body",
    );
    return body;
  };
  const rateLimit = (req, auth = false) => {
    const key = `${req.socket.remoteAddress}:${auth ? "auth" : "action"}`,
      now = Date.now();
    const entry = limits.get(key);
    if (!entry || entry.until <= now)
      limits.set(key, { count: 1, until: now + 60_000 });
    else {
      check(
        entry.count < (auth ? 20 : 120),
        "Too many requests; try again in a minute",
      );
      entry.count++;
    }
    if (limits.size > 10000)
      for (const [key, entry] of limits)
        if (entry.until <= now) limits.delete(key);
  };
  const server = http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader(
      "Content-Security-Policy",
      // img-src extended to allow Google profile photos and Discord CDN avatars
      // font-src and style-src-elem extended to allow Google Fonts
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://cdn.discordapp.com https://lh3.googleusercontent.com https://*.googleusercontent.com; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    );
    try {
      const url = new URL(req.url, "http://localhost");

      // â”€â”€ Delegate all /auth/* requests to the Express+Passport sub-app â”€â”€â”€â”€â”€â”€
      if (url.pathname.startsWith("/auth/") || url.pathname === "/auth") {
        return authApp(req, res);
      }

      if (url.pathname === "/api/health")
        return json(res, fatalError ? 503 : 200, {
          status: fatalError ? "error" : "running",
          day: world.state.day,
          serverTime: world.clock(),
        });

      // Browser default favicon request — serve 204 so it stops retrying.
      if (url.pathname === "/favicon.ico") {
        res.writeHead(204, { "Content-Length": "0" });
        res.end();
        return;
      }
      if (url.pathname === "/api/catalog" && req.method === "GET")
        return json(res, 200, world.core.catalog());
      
      
      
      if (url.pathname.startsWith("/api/")) {
        if (fatalError)
          return json(res, 503, {
            error:
              "World processing is retrying after an error. Actions resume when processing recovers.",
          });
        if (world.advance(world.clock())) await broadcast();

        // â”€â”€ /api/player-status â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        // Called by LoginSystem after OAuth sign-in.  Checks whether this JWT
        // user already has a nation in world.state (matched by account id or
        // by the oauth sub-id stored in the account).
        if (url.pathname === "/api/player-status" && req.method === "GET") {
          const jwt = require("jsonwebtoken");
          const authHeader = req.headers.authorization || "";
          const token = authHeader.startsWith("Bearer ")
            ? authHeader.slice(7)
            : null;
          if (!token)
            return json(res, 401, { error: "Authentication required" });
          let decoded;
          try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
          } catch {
            return json(res, 401, { error: "Invalid token" });
          }
          // Check whether this account id has a nation assigned
          const account = world.state.accounts?.[decoded.id];
          const hasNation = !!(account && world.state.nations?.[decoded.id]);
          return json(res, 200, {
            hasNation,
            nationId: hasNation ? decoded.id : null,
          });
        }

        // â”€â”€ /api/login-oauth â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        // Accepts a JWT issued by the OAuth callback, verifies it, and issues
        // the standard cookie session so the rest of the game (which uses
        // cookie-based /api/state) works without changes.
        if (url.pathname === "/api/login-oauth" && req.method === "POST") {
          rateLimit(req, true);
          const jwt = require("jsonwebtoken");
          let data;
          try {
            data = await readBody(req);
          } catch (err) {
            return json(res, 400, { error: err.message || "Invalid request" });
          }
          if (!data.token)
            return json(res, 400, { error: "Token required" });
          let decoded;
          try {
            decoded = jwt.verify(data.token, process.env.JWT_SECRET);
          } catch (err) {
            return json(res, 401, { error: "Invalid or expired token" });
          }
          // Make sure this account exists in world state
          world.transact(() => {
            world.state.accounts ||= {};
            if (!world.state.accounts[decoded.id]) {
                world.state.accounts[decoded.id] = {
                    id: decoded.id,
                    username: decoded.username,
                    email: decoded.email || "",
                    authProvider: decoded.authProvider || "oauth",
                };
            }
            world.markDirty("accounts", decoded.id);
        });
          // --- Suspension/ban gate ---
          const _oauthR = world.rules.get(decoded.id);
          const _oauthGate = adminMgr.checkLoginAllowed(_oauthR);
          if (_oauthGate) return json(res, _oauthGate.status, { error: _oauthGate.message });
          // Issue the standard session cookie
          const sessionToken = crypto.randomBytes(32).toString("hex");
          const sessionId = hash(sessionToken);
          world.transact(() => {
            world.state.sessions ||= {};
            for (const [k, v] of Object.entries(world.state.sessions))
              if (v.expires <= world.clock()) delete world.state.sessions[k];
            world.state.sessions[sessionId] = {
              id: decoded.id,
              expires: world.clock() + 30 * DAY,
            };
            world.markDirty("sessions", sessionId);
          });
          const secure =
            options.secureCookies || process.env.SECURE_COOKIES === "true";
          res.setHeader(
            "Set-Cookie",
            `session=${sessionToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure ? "; Secure" : ""}`,
          );
          await broadcast();
          adminMgr.recordIp(decoded.id, clientIp(req), 'oauth_login');
          // If this OAuth account has no nation yet, hand off to the nation
          // setup flow instead of trying to view a nonexistent nation.
          if (!world.state.nations?.[decoded.id]) {
            return json(res, 200, {
              success: true,
              hasNation: false,
              token: data.token,
              user: {
                id: decoded.id,
                username: decoded.username,
                email: decoded.email || "",
                authProvider: decoded.authProvider || "oauth",
              },
            });
          }
          return json(res, 200, await world.viewMgr.view(decoded.id));
        }

        // â”€â”€ /api/check-nation-name â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        if (url.pathname === "/api/check-nation-name" && req.method === "GET") {
          const qs = new URLSearchParams(url.search);
          const name = qs.get("name") || "";
          let available = true;
          let message = "";
          if (name.length < 3) {
            available = false; message = "Nation name must be at least 3 characters";
          } else {
            available = ![...world.rules.values()].some(
              (r) => r.nation.name.toLowerCase() === name.toLowerCase(),
            );
            if (!available) message = "Nation name is already registered";
          }
          return json(res, 200, { available, message });
        }

        // â”€â”€ /api/check-ruler-name â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        if (url.pathname === "/api/check-ruler-name" && req.method === "GET") {
          const qs = new URLSearchParams(url.search);
          const name = qs.get("name") || "";
          let available = true;
          let message = "";
          if (name.length < 2) {
            available = false; message = "Ruler name must be at least 2 characters";
          } else if (/[\x00-\x1F\x7F]/.test(name)) {
            available = false; message = "Name cannot contain control characters";
          } else {
            available = !Object.values(world.state.accounts).some(
              (a) => a.username.toLowerCase() === name.toLowerCase(),
            );
            if (!available) message = "Ruler name is already registered";
          }
          return json(res, 200, { available, message });
        }

        // â”€â”€ /api/nation-create â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        // Creates a nation for an already-authenticated account (OAuth sign-in,
        // or returning session user who hasn't founded yet). Auth is via the
        // session cookie or a JWT token in the body.
        if (url.pathname === "/api/nation-create" && req.method === "POST") {
          rateLimit(req, true);
          let data;
          try {
            data = await readBody(req);
          } catch (err) {
            return json(res, 400, { error: err.message || "Invalid request" });
          }
          // Resolve account id: session cookie first, then JWT token.
          let accountId;
          const auth = session(req);
          if (auth) accountId = auth.id;
          else if (data.token) {
            const jwt = require("jsonwebtoken");
            let decoded;
            try { decoded = jwt.verify(data.token, process.env.JWT_SECRET); }
            catch { return json(res, 401, { error: "Invalid or expired token" }); }
            accountId = decoded.id;
          }
          if (!accountId) return json(res, 401, { error: "Authentication required" });
          if (world.state.nations?.[accountId]) {
            return json(res, 409, { error: "Account already has a nation" });
          }

          const name = String(data.name || "").trim();
          const ruler = String(data.ruler || data.username || "").trim();
          try {
            const id = world.register(
              ruler,
              await passwordHash(crypto.randomBytes(32).toString("hex")),
              {
                name,
                government: data.government || "liberalDemocracy",
                religion: data.religion || "monotheism",
                factionKey: data.factionKey || "blue",
                primaryResource: data.primaryResource || "food",
                currency: data.currency || "epoch",
                nationalPet: data.nationalPet || "none",
                nationalFood: data.nationalFood || null,
                nationalWater: data.nationalWater || null,
              },
              accountId,
            );
            // Link the account to its nation.
            world.transact(() => {
              world.state.accounts[id] = world.state.accounts[id] || {};
              world.state.accounts[id].id = id;
              world.state.accounts[id].username = ruler;
              world.state.accounts[id].nationId = id;
              // Auto-grant super_admin when the account email matches ADMIN_EMAILS
              grantAdminByEmail(world, id);
              world.markDirty("accounts", id);
            });
            const token = crypto.randomBytes(32).toString("hex");
            world.transact(() => {
              world.state.sessions ||= {};
              world.state.sessions[hash(token)] = {
                id: accountId,
                expires: world.clock() + 30 * DAY,
              };
              world.markDirty("sessions", hash(token));
            });
            const secure = options.secureCookies || process.env.SECURE_COOKIES === "true";
            res.setHeader(
              "Set-Cookie",
              `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure ? "; Secure" : ""}`,
            );
            await broadcast();
            const fullState = await world.viewMgr.view(accountId);
            return json(res, 200, { success: true, ...fullState, hasNation: true });
          } catch (err) {
            return json(res, 400, { error: err.message || "Failed to found nation" });
          }
        }

        if (
          req.method === "POST" &&
          ["/api/register", "/api/login"].includes(url.pathname)
        ) {
          rateLimit(req, true);
          let data;
          try {
            data = await readBody(req);
          } catch (err) {
            return json(res, 400, { error: err.message || "Invalid request" });
          }
          let id;
          if (url.pathname === "/api/register")
            id = world.register(
              data.username,
              await passwordHash(data.password),
              data.nation || {},
            );
          else {
            const account = Object.values(world.state.accounts).find(
              (a) =>
                a.username.toLowerCase() ===
                String(data.username).toLowerCase(),
            );
            const expected =
              account?.passwordHash ||
              `00000000000000000000000000000000:${"0".repeat(128)}`;
            const candidate = await passwordHash(
              data.password,
              expected.split(":")[0],
            );
            check(
              account &&
                crypto.timingSafeEqual(
                  Buffer.from(candidate),
                  Buffer.from(expected),
                ),
              "Invalid username or password",
            );
            id = account.id;
          }
          // --- Suspension/ban gate ---
          const _stdR = world.rules.get(id);
          const _stdGate = adminMgr.checkLoginAllowed(_stdR);
          if (_stdGate) return json(res, _stdGate.status, { error: _stdGate.message });
          const token = crypto.randomBytes(32).toString("hex");
          world.transact(() => {
            // Persist the email used at registration so admin-by-email seeding works.
            world.state.accounts[id].email = data.email || "";
            // Auto-grant super_admin when the registration email matches ADMIN_EMAILS
            grantAdminByEmail(world, id);
            world.state.sessions ||= {};
            for (const [key, value] of Object.entries(world.state.sessions))
              if (value.expires <= world.clock()) delete world.state.sessions[key];
            world.state.sessions[hash(token)] = {
              id,
              expires: world.clock() + 30 * DAY,
            };
            world.markDirty("accounts", id);
            world.markDirty("sessions", hash(token));
          });
            const sessionId = hash(token);
          const secure =
            options.secureCookies || process.env.SECURE_COOKIES === "true";
          res.setHeader(
            "Set-Cookie",
            `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure ? "; Secure" : ""}`,
          );
          await broadcast();
          adminMgr.recordIp(id, clientIp(req), url.pathname === '/api/register' ? 'register' : 'login');
          return json(res, 200, { success: true, ...await world.viewMgr.view(id), hasNation: true });
        }
        // ── POST /api/payments/webhook ─────────────────────────────────────────
        // Raw-body webhook from Stripe — must come BEFORE session auth so the
        // signature covers exact bytes (no body-parser interference).
        if (url.pathname === '/api/payments/webhook' && req.method === 'POST') {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const rawBody = Buffer.concat(chunks);
          const { StripeWebhooks } = require('./server/payments/stripe-webhooks');
          const wh = new StripeWebhooks(world);
          try {
            const result = await wh.handle(rawBody, req.headers['stripe-signature']);
            return json(res, 200, { received: true, ...result });
          } catch (err) {
            const status = err.statusCode || 500;
            return json(res, status, { error: err.message });
          }
        }

        const auth = session(req);
        if (!auth) return json(res, 401, { error: "Please sign in" });
        const isAdminMod = () => {
          const account = world.state.accounts?.[auth.id];
          if (account?.isAdmin === true || account?.role === "admin" || account?.role === "moderator") return true;
          const r = world.rules?.get(auth.id);
          return (
            r?.nation?.isAdmin === true ||
            r?.nation?.role === "admin" ||
            r?.nation?.role === "moderator"
          );
        };
        if (url.pathname === "/api/state" && req.method === "GET") {
          // Logged in but no nation yet â†’ nation setup flow.
          if (!world.state.nations?.[auth.id]) {
            const account = world.state.accounts?.[auth.id] || {};
            return json(res, 200, {
              success: true,
              hasNation: false,
              user: {
                id: auth.id,
                username: account.username,
                email: account.email || "",
                authProvider: account.authProvider || "local",
              },
            });
          }
          return json(res, 200, await world.viewMgr.view(auth.id));
        }
        if (url.pathname === "/api/events" && req.method === "GET") {
          check(
            [...clients].filter((c) => c.id === auth.id).length < 5,
            "Too many open connections",
          );
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          });
          const cookie = (req.headers.cookie || "")
            .split(";")
            .map((x) => x.trim())
            .find((x) => x.startsWith("session="))
            ?.slice(8);
          const client = { id: auth.id, key: hash(cookie), res };
          clients.add(client);
          const view = await world.viewMgr.view(auth.id);
          res.write(
            `event: state\ndata: ${JSON.stringify(view)}\n\n`,
          );
          req.on("close", () => clients.delete(client));
          return;
        }
        if (req.method === "POST") {
          rateLimit(req);
          let data;
          try {
            data = await readBody(req, url.pathname === "/api/action" ? 512_000 : 64_000);
          } catch (err) {
            return json(res, 400, { error: err.message || "Invalid request" });
          }
          if (url.pathname === "/api/query")
            return await handleQueryRoutes(req, res, world, DatabaseManager_Instance);
          if (url.pathname === "/api/logout") {
            const token = (req.headers.cookie || "")
              .split(";")
              .map((x) => x.trim())
              .find((x) => x.startsWith("session="))
              ?.slice(8);
            const sessionId = hash(token);
            world.transact(() => {
              delete world.state.sessions[sessionId];
              world.markDirty("sessions", sessionId);
            });
            const sessionDb = DatabaseManager_Instance.get('sessions');
            if (sessionDb) {
              sessionDb.delete(sessionId).catch(err =>
                console.error('Failed to delete session on logout:', err.message)
              );
            }
            res.setHeader(
              "Set-Cookie",
              "session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
            );
            await broadcast();
            return json(res, 200, { ok: true });
          }
          if (url.pathname === "/api/quote")
            return json(
              res,
              200,
              world.actionQuote(auth.id, data.action, data.data),
            );
          if (url.pathname === "/api/action") {
            world.command(auth.id, data.action, data.data, data.requestId);
            try {
              await broadcast(auth.id, { nations: [auth.id] });
            } catch (err) {
              console.error("Broadcast after action failed:", err.message);
            }
            return json(res, 200, await world.viewMgr.view(auth.id));
          }

          if (url.pathname === "/api/citizens" && req.method === "POST") {
            const { citizens } = body || {};
            const nation = world.state.nations?.[auth.id];
            if (!nation) return json(res, 401, { error: "No nation" });
            if (!Array.isArray(citizens)) {
              return json(res, 400, { error: "citizens array required" });
            }
            try {
              world.command(auth.id, "saveCitizens", { citizens }, crypto.randomUUID());
              await broadcast(auth.id, { nations: [auth.id] });
              return json(res, 200, { ok: true, saved: citizens.length });
            } catch (err) {
              return json(res, 400, { error: err.message || "Failed to save citizens" });
            }
          }

          if (url.pathname === "/api/tarot/read") {
            const { type, mode, userId } = data || {};
            try {
              const reading = tarotSystem.getReading(type, mode, userId || auth.id);
              // Award XP for tarot reading
              try {
                const r = world.rules?.get(auth.id);
                if (r) {
                  if (mode === "cat") {
                    world.awardXP(r, 'getCatTarotReading', 1);
                  } else {
                    world.awardXP(r, 'getTarotReading', 1);
                  }
                  world.tutorialTaskProgress(r, 'getTarotReading', 1);
                }
              } catch (xpErr) {
                console.error('XP award after tarot read failed:', xpErr.message);
              }
              return json(res, 200, tarotSystem.formatReadingForUI(reading));
            } catch (err) {
              return json(res, 400, { error: err.message });
            }
          }

          if (url.pathname === "/api/fortune" && req.method === "POST") {
            const { game, action, data: fortuneData } = data || {};
            const nation = world.rules?.get(auth.id)?.nation || world.state.nations?.[auth.id];
            if (!nation) return json(res, 401, { error: "No nation" });
            try {
              // Route through the world's single casino instance inside a
              // transact so the bridge flushes casino.json + nations.
              // fortuneDispatcher is async but its dispatchers are sync:
              // mutations land during the synchronous call.
              let resultPromise;
              world.transact(() => {
                resultPromise = fortuneDispatcher(game, action, fortuneData, nation, world.casinoSystem, world.rules?.get(auth.id)?.player);
                // Fortune games mutate nation money + casino state; mark them
                // dirty so the bridge flushes casino.json + the nation.
                world.markDirty("nations", auth.id);
                world.markDirty("casino", "casino_state");
              });
              const result = await resultPromise;
              await broadcast(auth.id, { nations: [auth.id] });
              // Award XP for fortune actions
              try {
                const r = world.rules?.get(auth.id);
                if (r) {
                  if (game === "scratchOff" && (action === "buyCard" || action === "revealTile" || action === "autoScratch")) {
                    world.awardXP(r, 'playScratchOff', 1);
                  } else if (game === "wheel" && (action === "spin" || action === "auto")) {
                    world.awardXP(r, 'spinWheelOfSovereignty', 1);
                  } else if (game === "keno" && action === "buyTicket") {
                    world.awardXP(r, 'playKeno', 1);
                  } else if (game === "blackjack" && (action === "joinTable" || action === "placeBet" || action === "hit" || action === "stand" || action === "doubleDown" || action === "split" || action === "surrender" || action === "rebet")) {
                    world.awardXP(r, 'playBlackjack', 1);
                  } else if (game === "gamblerDice" && (action === "joinTable" || action === "placeBet" || action === "rollDice" || action === "passDice")) {
                    world.awardXP(r, 'playGamblersDice', 1);
                  }
                  // Track distinct casino games played for tutorial task
                  try {
                    const r = world.rules?.get(auth.id);
                    if (r) {
                      const ts = world.state.tutorialState || (world.state.tutorialState = {});
                      const ns = ts[auth.id] || (ts[auth.id] = { seen: {}, claimed: {}, taskProgress: {} });
                      ns.casinoGamesPlayed = ns.casinoGamesPlayed || [];
                      if (!ns.casinoGamesPlayed.includes(game)) {
                        ns.casinoGamesPlayed.push(game);
                      }
                      if (ns.casinoGamesPlayed.length >= 5) {
                        ns.taskProgress.playCasinoGames = 1;
                      }
                    }
                  } catch (cgErr) { console.error('Tutorial casino tracking failed:', cgErr.message); }
                }
              } catch (xpErr) {
                console.error('XP award after fortune action failed:', xpErr.message);
              }
              // Flush XP/tutorial mutations from the block above.
              world.transact(() => {});
              return json(res, 200, result);
            } catch (err) {
              return json(res, 400, { error: err.message });
            }
          }

          // â”€â”€ Admin API endpoints â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
          if (url.pathname === "/api/bug-report" && req.method === "POST") {
            try {
              const report = {
                id: crypto.randomUUID(),
                reportType: data.reportType || "bug",
                title: String(data.title || "").trim(),
                description: String(data.description || "").trim(),
                steps: String(data.steps || "").trim(),
                screenshot: data.screenshot || null,
                pageUrl: data.pageUrl || "",
                currentTab: data.currentTab || "",
                player: data.player || {},
                nation: data.nation || {},
                gameDay: data.gameDay || world.state.day,
                timestamp: data.timestamp || Date.now(),
                status: "open",
                reporterId: auth.id,
              };
              world.transact(() => {
                world.state.bugReports ||= [];
                world.state.bugReports.unshift(report);
                // Keep only last 500 reports
                if (world.state.bugReports.length > 500)
                  world.state.bugReports = world.state.bugReports.slice(0, 500);
              });
              adminMgr.bumpAdminNotifications(1);
              await broadcast();
              return json(res, 200, { success: true, reportId: report.id });
            } catch (err) {
              return json(res, 400, { error: err.message || "Failed to submit report" });
            }
          }

          if (url.pathname === "/api/admin/bug-reports" && req.method === "DELETE") {
            if (!isAdminMod()) return json(res, 403, { error: "Admin required" });
            const clear = url.searchParams.get("clear");
            world.transact(() => {
          if (clear === "resolved") {
            const before = (world.state.bugReports || []).length;
            world.state.bugReports = (world.state.bugReports || []).filter(
              (r) => r.status !== "resolved",
            );
            broadcast();
            return json(res, 200, {
              success: true,
              cleared: before - (world.state.bugReports || []).length,
              reports: world.state.bugReports,
            });
          }
            });
            return json(res, 400, { error: "Invalid clear parameter" });
          }

          if (url.pathname === "/api/debug-error" && req.method === "POST") {
            try {
              const error = {
                id: crypto.randomUUID(),
                message: String(data.message || "Unknown error").trim(),
                source: data.source || "client",
                file: data.file || "",
                line: data.line || 0,
                timestamp: data.timestamp || Date.now(),
                url: data.pageUrl || "",
                nationId: auth.id,
              };
              world.transact(() => {
                world.state.debugErrors ||= [];
                world.state.debugErrors.unshift(error);
                if (world.state.debugErrors.length > 200)
                  world.state.debugErrors = world.state.debugErrors.slice(0, 200);
              });
              await broadcast();
              return json(res, 200, { success: true });
            } catch (err) {
              return json(res, 400, { error: err.message || "Failed to record error" });
            }
          }

          if (url.pathname === "/api/admin/debug-errors" && req.method === "GET") {
            if (!isAdminMod()) return json(res, 403, { error: "Admin required" });
            const errors = world.state.debugErrors || [];
            return json(res, 200, { success: true, errors });
          }

          if (url.pathname === "/api/admin/moderate" && req.method === "POST") {
            try {
              // Old clients send duration in hours; the admin system works in days.
              const durationDays = data.durationDays ??
                (data.duration ? Math.max(1, Math.round(Number(data.duration) / 24)) : undefined);
              const result = await adminMgr.moderate(auth.id, {
                target: data.target,
                action: data.action,
                reason: data.reason,
                durationDays,
              });
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Moderation failed" });
            }
          }

          // ── Admin role / grant / karen / notification routes ────────────
          if (url.pathname === "/api/admin/roles" && req.method === "POST") {
            try {
              const result = await adminMgr.setRole(auth.id, data);
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }

          if (url.pathname === "/api/admin/grant" && req.method === "POST") {
            try {
              const result = await adminMgr.grant(auth.id, data);
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }

          if (url.pathname === "/api/admin/karen" && req.method === "POST") {
            try {
              const result = await adminMgr.karenSet(auth.id, data.targetId, data.note, false);
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }

          if (url.pathname === "/api/admin/notifications/read" && req.method === "POST") {
            try {
              const result = await adminMgr.notificationsRead(auth.id);
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }

          // ─── Notification API ──────────────────────────────────────────────
          if (url.pathname === "/api/notifications" && req.method === "GET") {
            try {
              const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 200);
              const offset = parseInt(url.searchParams.get("offset") || "0", 10);
              const unreadOnly = url.searchParams.get("unreadOnly") === "true";
              const notifications = await world.notificationService.getNotifications(auth.id, { limit, offset, unreadOnly });
              const unreadCount = await world.notificationService.getUnreadCount(auth.id);
              return json(res, 200, { success: true, notifications, unreadCount });
            } catch (err) {
              return json(res, 500, { error: err.message || "Failed to fetch notifications" });
            }
          }

          if (url.pathname === "/api/notifications/unread-count" && req.method === "GET") {
            try {
              const count = await world.notificationService.getUnreadCount(auth.id);
              return json(res, 200, { success: true, count });
            } catch (err) {
              return json(res, 500, { error: err.message || "Failed to fetch unread count" });
            }
          }

          if (url.pathname === "/api/notifications/read" && req.method === "POST") {
            try {
              const { ids } = data;
              if (!Array.isArray(ids) || ids.length === 0) {
                return json(res, 400, { error: "ids array required" });
              }
              await world.notificationService.markRead(auth.id, ids);
              const count = await world.notificationService.getUnreadCount(auth.id);
              return json(res, 200, { success: true, count });
            } catch (err) {
              return json(res, 500, { error: err.message || "Failed to mark notifications read" });
            }
          }

          if (url.pathname === "/api/notifications/read-all" && req.method === "POST") {
            try {
              await world.notificationService.markAllRead(auth.id);
              return json(res, 200, { success: true, count: 0 });
            } catch (err) {
              return json(res, 500, { error: err.message || "Failed to mark all notifications read" });
            }
          }

          if (url.pathname.startsWith("/api/admin/multi-account-flags/") &&
              url.pathname.endsWith("/dismiss") && req.method === "POST") {
            const flagId = decodeURIComponent(url.pathname.split("/")[4]);
            try {
              const result = await adminMgr.dismissFlag(auth.id, flagId);
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }
        }
        // â”€â”€ GET /api/query/schema and /api/query/audit â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        // ── Admin GET API (read-only endpoints) ────────────────────────────────
        if (req.method === "GET" && url.pathname.startsWith("/api/admin/")) {
          if (url.pathname === "/api/admin/bug-reports") {
            if (!isAdminMod()) return json(res, 403, { error: "Admin required" });
            const export_ = url.searchParams.get("export");
            try {
              const reports = await adminMgr.getBugReports(auth.id);
              if (export_) {
                res.writeHead(200, {
                  "Content-Type": "application/json",
                  "Content-Disposition": 'attachment; filename="bug-reports.json"',
                });
                return res.end(JSON.stringify(reports, null, 2));
              }
              return json(res, 200, { success: true, reports });
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Failed to load reports" });
            }
          }
          if (url.pathname.startsWith("/api/admin/moderation/user/")) {
            const targetId = decodeURIComponent(url.pathname.split("/").pop());
            try {
              const result = await adminMgr.getModerationHistory(auth.id, targetId);
              await broadcast();
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }
          if (url.pathname === "/api/admin/grant-log") {
            try {
              const log = await adminMgr.getGrantLog(auth.id);
              return json(res, 200, { success: true, log });
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }
          if (url.pathname === "/api/admin/multi-account-flags") {
            try {
              const flags = await adminMgr.listMultiAccountFlags(auth.id);
              return json(res, 200, { success: true, flags });
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }
          if (url.pathname === "/api/admin/file-list") {
            try {
              const files = await adminMgr.fileList(auth.id);
              return json(res, 200, { success: true, files });
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }
          if (url.pathname === "/api/admin/read-file") {
            const pathParam = url.searchParams.get("path") || "";
            try {
              const result = await adminMgr.readFile(auth.id, pathParam);
              return json(res, 200, result);
            } catch (err) {
              if (err instanceof HttpError) return json(res, err.status, { error: err.message });
              return json(res, 500, { error: err.message || "Admin action failed" });
            }
          }
        }

        // ── Admin PATCH/DELETE API ────────────────────────────────────────────
        if (req.method === "PATCH" && url.pathname.startsWith("/api/admin/bug-reports/")) {
          const reportId = decodeURIComponent(url.pathname.split("/")[4]);
          let patchData = {};
          try {
            patchData = await readBody(req);
          } catch (err) {
            return json(res, 400, { error: err.message || "Invalid request" });
          }
          try {
            const result = await adminMgr.bugStatusUpdate(auth.id, reportId, patchData.status);
            await broadcast();
            return json(res, 200, result);
          } catch (err) {
            if (err instanceof HttpError) return json(res, err.status, { error: err.message });
            return json(res, 500, { error: err.message || "Admin action failed" });
          }
        }
        if (req.method === "DELETE" && url.pathname.startsWith("/api/admin/karen/")) {
          const targetId = decodeURIComponent(url.pathname.split("/")[4]);
          try {
            const result = await adminMgr.karenSet(auth.id, targetId, "", true);
            await broadcast();
            return json(res, 200, result);
          } catch (err) {
            if (err instanceof HttpError) return json(res, err.status, { error: err.message });
            return json(res, 500, { error: err.message || "Admin action failed" });
          }
        }

        if (req.method === "GET" && url.pathname.startsWith("/api/query")) {
          return await handleQueryRoutes(req, res, world, DatabaseManager_Instance);
        }
        // -- Messaging API -------------------------------------------------
        // GET /api/messaging/conversations
        // Returns world/alliance/private conversations shaped for MessagingSystem.
        if (req.method === "GET" && url.pathname === "/api/messaging/conversations") {
          const nationId = auth.id;
          const nation = world.state.nations?.[nationId] || null;
          const allMsgs = world.state.messages || [];

          // World chat conversation
          const worldMsgs = allMsgs.filter(m => m.channel === "world").slice(-200);
          const worldConv = {
            id: "world",
            type: "public",
            name: "World Chat",
            icon: "🌍",
            participants: [],
            messages: worldMsgs.map(m => ({
              id: m.id,
              conversationId: "world",
              senderId: m.author,
              content: m.body,
              type: "text",
              timestamp: m.createdAt,
              edited: false,
              editedAt: null,
              reactions: {},
              readBy: [],
            })),
            createdAt: 0,
            lastActivity: worldMsgs.length > 0 ? worldMsgs[worldMsgs.length - 1].createdAt : 0,
            lastMessage: worldMsgs.length > 0 ? worldMsgs[worldMsgs.length - 1].id : null,
          };
          const conversations = [worldConv];

          // Alliance chat (only when player is in an alliance)
          if (nation && nation.allianceId) {
            const allianceMsgs = allMsgs
              .filter(m => m.channel === "alliance" && m.target === nation.allianceId)
              .slice(-200);
            conversations.push({
              id: "alliance",
              type: "alliance",
              name: "Alliance Chat",
              icon: "🏴",
              participants: [],
              messages: allianceMsgs.map(m => ({
                id: m.id,
                conversationId: "alliance",
                senderId: m.author,
                content: m.body,
                type: "text",
                timestamp: m.createdAt,
                edited: false,
                editedAt: null,
                reactions: {},
                readBy: [],
              })),
              createdAt: 0,
              lastActivity: allianceMsgs.length > 0 ? allianceMsgs[allianceMsgs.length - 1].createdAt : 0,
              lastMessage: allianceMsgs.length > 0 ? allianceMsgs[allianceMsgs.length - 1].id : null,
            });
          }

          // Private conversations for this player
          const privateMsgs = allMsgs.filter(
            m => m.channel === "private" && (m.author === nationId || m.target === nationId)
          );
          const privateConvMap = new Map();
          for (const m of privateMsgs) {
            const partnerId = m.author === nationId ? m.target : m.author;
            const convId = [nationId, partnerId].sort().join("_");
            if (!privateConvMap.has(convId)) privateConvMap.set(convId, { convId, partnerId, msgs: [] });
            privateConvMap.get(convId).msgs.push(m);
          }
          for (const { convId, partnerId, msgs } of privateConvMap.values()) {
            const sorted = msgs.sort((a, b) => a.createdAt - b.createdAt).slice(-200);
            conversations.push({
              id: convId,
              type: "private",
              participants: [nationId, partnerId],
              messages: sorted.map(m => ({
                id: m.id,
                conversationId: convId,
                senderId: m.author,
                content: m.body,
                type: "text",
                timestamp: m.createdAt,
                edited: false,
                editedAt: null,
                reactions: {},
                readBy: [],
              })),
              createdAt: sorted[0]?.createdAt || 0,
              lastActivity: sorted.length > 0 ? sorted[sorted.length - 1].createdAt : 0,
              lastMessage: sorted.length > 0 ? sorted[sorted.length - 1].id : null,
            });
          }

          return json(res, 200, { conversations });
        }

        // GET /api/messaging/rooms
        // Returns persisted group rooms the player is in (empty until rooms are saved).
        if (req.method === "GET" && url.pathname === "/api/messaging/rooms") {
          const rooms = world.state.messagingRooms
            ? Object.values(world.state.messagingRooms).filter(
                r => Array.isArray(r.participants) && r.participants.includes(auth.id)
              )
            : [];
          return json(res, 200, { rooms });
        }

        // POST /api/messaging/sync
        // Accepts new messages/rooms from the client and persists them into world state.
        if (req.method === "POST" && url.pathname === "/api/messaging/sync") {
          let body;
          try { body = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
          const { messages: newMessages = [], rooms: newRooms = [] } = body;
          world.transact(() => {
            // Persist group rooms created client-side
            if (newRooms.length > 0) {
              world.state.messagingRooms ||= {};
              for (const room of newRooms) {
                if (room && room.id && room.type === "group") {
                  world.state.messagingRooms[room.id] = room;
                }
              }
            }
            // Private messages sent via the messaging system (not through /api/action)
            // are merged into world.state.messages so they survive server restarts.
            if (newMessages.length > 0) {
              world.state.messages ||= [];
              const existingIds = new Set(world.state.messages.map(m => m.id));
              for (const msg of newMessages) {
                if (!msg || !msg.id || existingIds.has(msg.id)) continue;
                if (msg.conversationId === "world" || msg.conversationId === "alliance") {
                  // These arrive via /api/action — skip to avoid duplicates
                  continue;
                }
                world.state.messages.push({
                  id: msg.id,
                  author: msg.senderId,
                  body: String(msg.content || "").slice(0, 2000),
                  channel: "private",
                  target: msg.conversationId,
                  createdAt: msg.timestamp || Date.now(),
                });
              }
              world.state.messages = world.state.messages.slice(-2000);
              world.markDirty("messages");
            }
          });
          return json(res, 200, { ok: true });
        }

        // ── POST /api/market/checkout ─────────────────────────────────────────
        if (url.pathname === '/api/market/checkout' && req.method === 'POST') {
          rateLimit(req);
          let mktData;
          try { mktData = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
          const { kind, bundleId, tier } = mktData;
          const { stripeApi, buildBundleLineItem, buildSubLineItem } = require('./server/payments/stripe-api');
          let lineItem;
          try {
            if (kind === 'bundle') lineItem = buildBundleLineItem(bundleId);
            else if (kind === 'sub') lineItem = buildSubLineItem(tier);
            else return json(res, 400, { error: 'Invalid kind' });
          } catch (err) {
            return json(res, err.status || 400, { error: err.message });
          }
          try {
            const baseUrl = process.env.SERVER_URL || 'http://localhost:3000';
            const stripeSession = await stripeApi.createCheckoutSession({
              mode: kind === 'sub' ? 'subscription' : 'payment',
              lineItems: [lineItem],
              successUrl: `${baseUrl}/api/market/return?session_id={CHECKOUT_SESSION_ID}`,
              cancelUrl: `${baseUrl}/#market`,
              clientReferenceId: auth.id,
              metadata: { kind, bundleId: bundleId || '', tier: tier || '', accountId: auth.id },
            });
            return json(res, 200, { url: stripeSession.url, sessionId: stripeSession.id });
          } catch (err) {
            return json(res, err.status || 500, { error: err.message });
          }
        }

        // ── POST /api/market/cancel-sub ───────────────────────────────────────
        // Cancel the active subscription. Stripe stops future renewals; Elite
        // stays active until the paid-for expiry (handled by
        // customer.subscription.deleted webhook).
        if (url.pathname === '/api/market/cancel-sub' && req.method === 'POST') {
          rateLimit(req);
          let mktData;
          try { mktData = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
          const { tier } = mktData || {};
          const account = world.state.accounts?.[auth.id];
          if (!account) return json(res, 401, { error: 'Account not found' });
          const sub = account.subscription || {};
          const subId = sub.stripeSubscriptionId;
          if (!subId) return json(res, 400, { error: 'No active subscription to cancel' });
          const { stripeApi } = require('./server/payments/stripe-api');
          try {
            await stripeApi.cancelSubscription(subId);
            // Mark as canceled locally so the UI reflects it immediately.
            // The actual Elite expiry is unchanged until the webhook fires.
            account.subscription = { ...sub, status: 'canceled', cancelAt: Date.now() };
            return json(res, 200, { ok: true, message: 'Subscription canceled. Elite remains active until the paid-for expiry.' });
          } catch (err) {
            return json(res, err.status || 500, { error: err.message || 'Failed to cancel subscription' });
          }
        }

        // ── POST /api/market/cosmetics ────────────────────────────────────────
        if (url.pathname === '/api/market/cosmetics' && req.method === 'POST') {
          rateLimit(req);
          let mktData;
          try { mktData = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
          world.marketMgr.setCosmetics(auth.id, mktData.prefs || {});
          await broadcast();
          return json(res, 200, { ok: true });
        }

        // ── POST /api/market/upload ───────────────────────────────────────────
        if (url.pathname === '/api/market/upload' && req.method === 'POST') {
          rateLimit(req);
          let uploadData;
          try { uploadData = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }

           const ALLOWED_TYPES = ['soldier','tank','aircraft','ships','spies','missiles','nukes','rulerImage'];
          const { iconType, dataUrl } = uploadData || {};

          if (!ALLOWED_TYPES.includes(iconType)) return json(res, 400, { error: 'Invalid iconType' });
          if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return json(res, 400, { error: 'Invalid dataUrl' });

          // Elite active check
          const uploadAccount = world.state.accounts[auth.id];
          let eliteActive = false;
          try {
            const { EliteSystemInstance } = require('./systems/Market/elite-system');
            eliteActive = EliteSystemInstance.isActive(uploadAccount?.elite || {}, Date.now());
          } catch (e) {}
          if (!eliteActive) return json(res, 403, { error: 'Elite status required for custom icons' });

          // Parse MIME and validate type
          const ALLOWED_MIME = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif' };
          const mimeMatch = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
          if (!mimeMatch || !ALLOWED_MIME[mimeMatch[1]]) return json(res, 400, { error: 'Only PNG, JPG, and GIF files are allowed' });
          const mimeType = mimeMatch[1];
          const ext = ALLOWED_MIME[mimeType];
          const base64Data = mimeMatch[2];

          // Size check: 5 MB limit (Req 7.1)
          const byteSize = Math.ceil(base64Data.length * 0.75);
          if (byteSize > 5 * 1024 * 1024) return json(res, 400, { error: 'File must be under 5 MB' });

          // Write to disk under saves/uploads/<accountId>/
          const uploadDir = process.env.MARKET_UPLOAD_DIR || path.join(root, 'saves', 'uploads');
          const accountDir = path.join(uploadDir, auth.id);
          fs.mkdirSync(accountDir, { recursive: true });
          const fileName = iconType + ext;
          const filePath = path.join(accountDir, fileName);
          fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

          // Build URL and store in cosmetics prefs
          const fileUrl = '/uploads/' + auth.id + '/' + fileName;
          const existingAccount = world.state.accounts[auth.id];
          const existing = existingAccount?.elite?.cosmeticPrefs || {};
          const militaryIconTypes = ['soldier','tank','aircraft','ships','spies','missiles','nukes'];
          let newPrefs;
          if (militaryIconTypes.includes(iconType)) {
            newPrefs = { ...existing, militaryIcons: { ...(existing.militaryIcons || {}), [iconType]: fileUrl } };
          } else {
            newPrefs = { ...existing, [iconType]: fileUrl };
          }
          if (world.marketMgr) world.marketMgr.setCosmetics(auth.id, newPrefs);

          await broadcast();
          return json(res, 200, { ok: true, url: fileUrl });
        }

        // ── POST /api/admin/market/grant ──────────────────────────────────────
        if (url.pathname === '/api/admin/market/grant' && req.method === 'POST') {
          const isAdminMod = () => {
            const account = world.state.accounts?.[auth.id];
            if (account?.isAdmin === true || account?.role === 'admin' || account?.role === 'moderator') return true;
            const r = world.rules?.get(auth.id);
            return r?.nation?.isAdmin === true || r?.nation?.role === 'admin' || r?.nation?.role === 'moderator';
          };
          if (!isAdminMod()) return json(res, 403, { error: 'Admin required' });
          rateLimit(req);
          let mktData;
          try { mktData = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
          const { targetId, grantType, amount } = mktData;
          if (!targetId || !world.state.accounts[targetId]) return json(res, 400, { error: 'Invalid target account' });
          if (grantType === 'tokens') {
            if (!Number.isInteger(amount) || amount < 1 || amount > 1_000_000) return json(res, 400, { error: 'Token amount must be 1–1,000,000' });
            world.marketMgr.grantTokens(targetId, amount, 'manualGrant');
          } else if (grantType === 'eliteDays') {
            if (!Number.isInteger(amount) || amount < 1 || amount > 3650) return json(res, 400, { error: 'Elite days must be 1–3,650' });
            world.marketMgr.grantEliteDays(targetId, amount, null, 'manualGrant');
          } else {
            return json(res, 400, { error: 'grantType must be tokens or eliteDays' });
          }
          if (world.marketDb) world.marketDb.logManualGrant({ adminId: auth.id, targetId, grantType, amount, ts: new Date().toISOString() });
          await broadcast();
          return json(res, 200, { ok: true });
        }

        // ── GET /api/market/status ────────────────────────────────────────────
        if (url.pathname === '/api/market/status' && req.method === 'GET') {
          const view = world.marketMgr ? world.marketMgr.getMarketView(auth.id) : {};
          return json(res, 200, view);
        }

        // ── GET /api/market/return ────────────────────────────────────────────
        // Stripe redirects here after checkout — just return ok; client refreshes state.
        if (url.pathname === '/api/market/return' && req.method === 'GET') {
          return json(res, 200, { ok: true });
        }

        // ── GET /api/admin/market/log ─────────────────────────────────────────
        if (url.pathname === '/api/admin/market/log' && req.method === 'GET') {
          const account = world.state.accounts?.[auth.id];
          const isAdminCheck = account?.isAdmin === true || account?.role === 'admin' || account?.role === 'moderator';
          if (!isAdminCheck) return json(res, 403, { error: 'Admin required' });
          const log = world.marketDb ? world.marketDb.recentLog(100) : [];
          return json(res, 200, { log });
        }

        // ── GET /api/admin/market/accounts ────────────────────────────────────
        if (url.pathname === '/api/admin/market/accounts' && req.method === 'GET') {
          const account = world.state.accounts?.[auth.id];
          const isAdminCheck = account?.isAdmin === true || account?.role === 'admin' || account?.role === 'moderator';
          if (!isAdminCheck) return json(res, 403, { error: 'Admin required' });
          const accounts = Object.entries(world.state.accounts || {}).map(([id, acct]) => ({
            id, username: acct.username,
            tokens: acct.tokens || 0,
            eliteTier: acct.elite?.tier || null,
            eliteActive: acct.elite?.expiresAt ? acct.elite.expiresAt > Date.now() : false,
            tenureDays: acct.elite?.tenureDays || 0,
            goldStreak: acct.goldStreakMonths || 0,
            lifetimeSpendUsd: ((acct.lifetimeSpendUsdCents || 0) / 100).toFixed(2),
            subscriptionStatus: acct.subscription?.status || null,
          }));
          return json(res, 200, { accounts });
        }

        return json(res, 404, { error: "API route not found" });
      }
      // ── Serve uploaded Elite icons (/uploads/<accountId>/<file>) ─────────
      if (url.pathname.startsWith('/uploads/')) {
        if (!["GET", "HEAD"].includes(req.method))
          return json(res, 405, { error: "Method not allowed" });
        const uploadDir = process.env.MARKET_UPLOAD_DIR || path.join(root, 'saves', 'uploads');
        const relativePath = decodeURIComponent(url.pathname).replace(/^\/uploads\//, '');
        const filePath = path.resolve(uploadDir, relativePath);
        // Security: prevent path traversal outside the uploads directory
        const baseResolved = path.resolve(uploadDir);
        if (!filePath.startsWith(baseResolved + path.sep) && filePath !== baseResolved) {
          return json(res, 403, { error: 'Forbidden' });
        }
        try {
          const real = fs.realpathSync(filePath);
          if (!real.startsWith(baseResolved + path.sep) || !fs.statSync(real).isFile()) {
            return json(res, 404, { error: 'File not found' });
          }
          // Serve with nosniff header (Req 7.1 security)
          const serveRes = Object.assign(res, {});
          const originalWriteHead = res.writeHead.bind(res);
          res.writeHead = (status, headers) => {
            const h = typeof headers === 'object' && headers ? { ...headers } : {};
            h['X-Content-Type-Options'] = 'nosniff';
            return originalWriteHead(status, h);
          };
          return serve(req, res, real);
        } catch (e) {
          return json(res, 404, { error: 'File not found' });
        }
      }

      if (!["GET", "HEAD"].includes(req.method))
        return json(res, 405, { error: "Method not allowed" });
      const pathname = decodeURIComponent(url.pathname);
      const relative = pathname === "/" ? "index.html" : pathname.slice(1);
      check(
        relative === "index.html" ||
          relative.startsWith("ui/live/") ||
          relative.startsWith("ui/components/") ||
          relative.startsWith("ui/admin/") ||
          relative.startsWith("ui/styles/") ||
          relative.startsWith("assets/") ||
          relative.startsWith("core/") ||
          relative.startsWith("systems/") ||
          relative.startsWith("entities/"),
        "File not public",
      );
      const filename = path.resolve(root, relative);
    const publicRoots = [
      path.join(root, "ui/live") + path.sep,
      path.join(root, "ui/components") + path.sep,
      path.join(root, "ui/admin") + path.sep,
      path.join(root, "ui/styles") + path.sep,
        path.join(root, "assets") + path.sep,
        path.join(root, "core") + path.sep,
        path.join(root, "map") + path.sep,
        path.join(root, "systems") + path.sep,
        path.join(root, "entities") + path.sep,
      ];
      check(
        filename === path.join(root, "index.html") ||
          publicRoots.some((dir) => filename.startsWith(dir)),
        "Invalid path",
      );
      const real = fs.realpathSync(filename);
      check(
        (real === path.join(root, "index.html") ||
          publicRoots.some((dir) => real.startsWith(dir))) &&
          fs.statSync(real).isFile(),
        "File not found",
      );
      serve(req, res, real);
    } catch (error) {
      console.error(`Request failed (${req.method} ${req.url}):`, error.message);
      if (!res.headersSent)
        json(res, 400, {
          error: error.code === "ENOENT" ? "File not found" : error.message,
        });
      else res.end();
    }
  });
  const timer = setInterval(() => {
    try {
      const changed = world.advance(world.clock());
      if (fatalError) console.info("World processing recovered");
      fatalError = null;
      if (changed) broadcast();
    } catch (error) {
      if (!fatalError)
        console.error("World tick failed; retrying next second:", error);
      fatalError = error;
      for (const c of clients) c.res.end();
      clients.clear();
    }
  }, 1000);
  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (world.state.sessions?.[c.key]?.expires <= world.clock()) {
        c.res.end();
        clients.delete(c);
      } else
        c.res.write(
          `event: clock\ndata: ${JSON.stringify({ serverTime: world.clock() })}\n\n`,
        );
    }
  }, 15000);
  timer.unref();
  heartbeat.unref();
  server.on("close", () => {
    clearInterval(timer);
    clearInterval(heartbeat);
  });
  return {
    server,
    world,
    close: () => {
      for (const c of clients) c.res.end();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
if (require.main === module) {
  (async () => {
    // Initialize persistence: load all data from saves/db/*.json
    await initializePersistence();

    const worldFile =
      process.env.WORLD_FILE || path.join(root, "saves/world.json");
    const release = require("./server/lock").acquireWorldLock(worldFile);

    const app = createServer();
    const port = Number(process.env.PORT || 3000);
    app.server.listen(port, "0.0.0.0", () =>
      console.log(`Sovereignty Epochs listening on http://localhost:${port}`),
    );
    async function shutdown() {
      try { await shutdownPersistence(); } catch {}
      try { await app.close(); } catch {}
      release();
    }
    for (const signal of ["SIGINT", "SIGTERM"])
      process.once(signal, async () => {
        await shutdown();
        process.exit(0);
      });
    process.once("exit", () => {
      release();
    });
  })();
}
module.exports = { createServer, passwordHash };
