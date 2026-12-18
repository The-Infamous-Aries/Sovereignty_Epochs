<<<<<<< HEAD
"use strict";
const {
  intelligence,
  relationshipTypes,
  relationshipQuote,
  treatyReasons,
  intelligencePartners,
  combatBonus,
} = require("./world-diplomacy");
const { view: warView } = require("./world-war");
const rankings = require("../rankings");
const { eliteEntry, marketSlice } = require("../elite-view");
// lifetimeSpend: intentionally omitted from all non-self paths � see marketSlice (Req 10.2/10.3)
const { RELICS } = require("../../systems/Resource/relics-system.js");
const { getNextResetInstant } = require("../../systems/XP/xp-goals-system.js");
const HOUR = 3_600_000;
const TICKET_COST = 100000;
const MAX_TICKETS_PER_NATION = 25;
function own(object, key) {
  return typeof key === "string" && Object.hasOwn(object, key);
}
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}�${max} characters`,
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

/**
 * Build the goals slice of the view payload for one account.
 * @param {XPGoalsSystem|null} sys - the account's XPGoalsSystem instance
 * @returns {object|null}
 */
function goalsSlice(sys) {
  if (!sys) return null;
  const baseCosts = { daily: 50_000, weekly: 250_000, monthly: 1_000_000 };
  const streakKeys = { daily: 'dailyStreak', weekly: 'weeklyStreak', monthly: 'monthlyStreak' };
  const result = {};

  for (const period of ['daily', 'weekly', 'monthly']) {
    const goals = (sys.goals[period] || []).map(g => ({
      id:           g.id,
      title:        g.title,
      description:  g.description,
      category:     g.category,
      type:         g.type,
      current:      g.current,
      target:       g.target,
      xpReward:     g.xpReward,
      completed:    g.completed  || false,
      claimed:      g.claimed    || false,
      rewardIcons:  g.rewardIcons || [],
    }));

    const completedCount = sys.completedGoalIds[period]
      ? sys.completedGoalIds[period].size : 0;
    const streak = sys[streakKeys[period]] || 0;
    const refreshCount = sys.refreshCounts[period]?.count ?? 0;
    const refreshCost = baseCosts[period] * Math.pow(2, refreshCount);
    const lastReset = sys.lastReset?.[period] ?? 0;
    const expiresAt = getNextResetInstant(period, lastReset || Date.now());

    result[period] = {
      goals,
      expiresAt,
      completedCount,
      totalGoals:   goals.length,
      bonusClaimed: sys.completionBonusAwarded?.[period] ?? false,
      streak,
      refreshCost,
    };
  }

  result.loginStreak = sys.loginStreak || {};
  return result;
}

class ViewManager {
  constructor(world) {
    this.world = world;
    // Per-revision cache for slices that are identical across all nations in a
    // given revision (elite cosmetics, rankings). Recomputed only when the
    // world revision changes.
    this._cacheRevision = null;
    this._eliteCosmeticsCache = null;
    this._rankingsCache = null;
  }

  async view(id) {
    const world = this.world;
    const r = world.nation(id),
      n = r.nation;
    const revision = world.state.revision;
    if (this._cacheRevision !== revision) {
      this._cacheRevision = revision;
      this._eliteCosmeticsCache = null;
      this._rankingsCache = null;
    }
    const buildings = Object.fromEntries(
      Object.entries(world.categories).map(([category, [system, property]]) => [
        category,
        Object.fromEntries(
          Object.keys(r[system][property]).map((key) => [
            key,
            world.buildingMgr.buildingQuote(r, category, key),
          ]),
        ),
      ]),
    );
    // --- Elite cosmetics map (Task 9.1, Req 7.3/7.4/7.7) ---------------
    // Built ONCE per view. Entry per nation id (account id == nation id):
    // served cosmetics only while Elite active or in grace, plus the
    // public tenure label. Cosmetic fields ONLY � token, spend, and
    // counter data are never present here (Req 10.2).
    const now = world.clock();
    let eliteCosmetics;
    if (this._eliteCosmeticsCache) {
      eliteCosmetics = this._eliteCosmeticsCache;
    } else {
      eliteCosmetics = {};
      for (const other of world.rules.values()) {
        eliteCosmetics[other.nation.id] = eliteEntry(
          world.state.accounts?.[other.nation.id],
          now,
        );
      }
      this._eliteCosmeticsCache = eliteCosmetics;
    }

const nations = [...world.rules.values()].map((other) => {
      const on = other.nation;
      const op = other.player;
      // Determine what statistics to show based on both player and nation privacy settings
      const showStats = op.settings.privacy.showStatistics && on.privacy?.showWarStats !== false;
      const showWar = op.settings.privacy.showStatistics && on.privacy?.showWarStats !== false;
      const showPolitics = op.settings.privacy.showStatistics && on.privacy?.showPoliticsStats !== false;
      const showCasino = op.settings.privacy.showStatistics && on.privacy?.showCasinoStats !== false;
      const showSports = op.settings.privacy.showStatistics && on.privacy?.showSportsStats !== false;
      const showWrestling = op.settings.privacy.showStatistics && on.privacy?.showWrestlingStats !== false;
      
      return {
        id: on.id,
        // Per-nation elite slice (design — View payload additions): the same
        // computed entry object as eliteCosmetics[id] — no extra work.
        elite: eliteCosmetics[on.id],
        name: on.name,
        leader: on.leader,
        factionKey: on.factionKey,
        allianceId: on.allianceId,
        acceptsMessages: op.settings.privacy.allowMessages,
        lastActive: op.settings.privacy.showOnline
          ? on.lastActive || on.founded
          : null,
        land: showStats ? on.land : null,
        population: showStats ? on.population : null,
        taxRevenue: showStats ? on.taxRevenue : null,
        money: showStats ? on.money : null,
        infra: showStats ? on.infra : null,
        tech: showStats ? on.tech : null,
        militaryStrength: showStats ? on.militaryStrength : null,
        level: showStats ? op.level : null,
        legendaryLevel: showStats ? op.legendaryLevel : null,
        totalLegendaryLevels: showStats ? op.totalLegendaryLevels : null,
        relics: showStats
          ? (on.relics || []).map(r => {
              const def = RELICS.get(r.relicId);
              return {
                relicId: r.relicId,
                name: def ? def.name : r.relicId,
                icon: def ? def.icon : null,
                weeksRemaining: r.weeksRemaining,
              };
            })
          : null,
        username: showStats ? op.username : null,
        aiPersonalityLabel: (() => {
          const acc = world.state.accounts?.[on.id];
          if (!acc?.isAI || !acc?.aiTraits) return null;
          const ORDER = ['Belligerence','Cunning','Diplomacy','Loyalty','Ambition','Greed','Pride','Paranoia','Populism','Prestige'];
          let best = ORDER[0], bestVal = acc.aiTraits[ORDER[0]] || 0;
          for (const k of ORDER) if ((acc.aiTraits[k] || 0) > bestVal) { best = k; bestVal = acc.aiTraits[k]; }
          return best;
        })(),
        aiRelationshipHistory: (() => {
          const acc = world.state.accounts?.[on.id];
          if (!acc?.isAI || !acc?.aiRelationships) return [];
          const pairKey = [on.id, id].sort().join(':');
          const entry = acc.aiRelationships[pairKey];
          if (!entry?.events?.length) return [];
          return [...entry.events].slice(-5).reverse().map(({ type, at, actor, target, isHuman }) => ({ type, at, actor, target, isHuman }));
        })(),
        karenBadge: world.state.accounts?.[on.id]?.karenBadge === true,
      };
    });
    const alliances = Object.values(world.state.alliances).map((a) => ({
      ...a,
      permissions: world.permissions(a, id),
      applications: world.hasPermission(a, id, "members")
        ? a.applications
        : a.applications.filter((member) => member === id),
      treasury: own(a.members, id) ? a.treasury : null,
      log: own(a.members, id) ? a.log : [],
    }));
    const messages = world.state.messages
      .filter(
        (m) =>
          m.channel === "world" ||
          (m.channel === "alliance" &&
            n.allianceId &&
            m.target === n.allianceId) ||
          (m.channel === "private" && (m.target === id || m.author === id)),
      )
      .slice(-200);
    const snapshot = r.snapshot();
    snapshot.nation.intelligence = intelligence(world, n);
    // Admin level backfill (admin-moderation-system, Req 3.10)
    const _selfAcc = world.state.accounts?.[id];
    if (_selfAcc && !snapshot.nation.adminLevel) {
      snapshot.nation.adminLevel = _selfAcc.adminLevel || 0;
    }
    // Activity log (last 10 entries for UI feed)
    snapshot.nation.activityLog = Array.isArray(n.activityLog) ? n.activityLog.slice(0, 10) : [];

    // Zone system data for current nation (Task 11.2)
    snapshot.nation.zoneQueue = n.zoneQueue || ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'];
    snapshot.nation.zonePending = n.zonePending || {};
    snapshot.nation.zoneShares = n.zoneShares || { Industrial: 0, Residential: 0, Commercial: 0, Military: 0, Conservation: 0 };
    snapshot.nation.freeRelocation = n.freeRelocation || 0;

    // Demographics & Jobs data for own nation only (D11)
    if (on.id === id) {
      snapshot.nation.demographics = n.demographics ? {
        ageCounts: { ...n.demographics.ageCounts },
        educationCounts: { ...n.demographics.educationCounts },
        version: n.demographics.version,
        lastTurn: n.demographics.lastTurn,
        eventLossOffset: n.demographics.eventLossOffset || 0,
        lastStep: n.demographics.lastStep || { birthsPerDay: 0, deathsPerDay: 0, migrationPerDay: 0 }
      } : null;
      snapshot.nation.jobs = n.jobs ? {
        workforce: n.jobs.workforce,
        employed: n.jobs.employed,
        unemployed: n.jobs.unemployed,
        students: n.jobs.students,
        retired: n.jobs.retired,
        dependents: n.jobs.dependents,
        unemploymentRate: n.jobs.unemploymentRate,
        totalWages: n.jobs.totalWages,
        taxableWages: n.jobs.taxableWages,
        buckets: n.jobs.buckets
      } : null;
      snapshot.nation.populationGrowth = n.populationGrowth ? {
        fullBuild: n.populationGrowth.fullBuild,
        ageRealDays: n.populationGrowth.ageRealDays,
        ageFactor: n.populationGrowth.ageFactor,
        phase: n.populationGrowth.phase,
        graceDaysLeft: n.populationGrowth.graceDaysLeft,
        factors: n.populationGrowth.factors,
        military: n.populationGrowth.military,
        foodRatio: n.populationGrowth.foodRatio,
        waterRatio: n.populationGrowth.waterRatio,
        directSources: n.populationGrowth.directSources,
        forecastPerDay: n.populationGrowth.forecastPerDay
      } : null;
    } else {
      snapshot.nation.demographics = null;
      snapshot.nation.jobs = null;
      snapshot.nation.populationGrowth = null;
    }

    return {
      revision: world.state.revision,
      serverTime: world.clock(),
      day: world.state.day,
      nextTurnAt: world.nextDeadline(),
      worldName: world.state.worldName,
      latestRelic: (() => {
        // Use lastSpawnedRelicId from the system, which persists even after relics expire
        const relicId = world.relicSystem?.lastSpawnedRelicId ?? world.state.relics?.lastSpawnedRelicId;
        if (!relicId) return null;
        const def = RELICS.get(relicId);
        if (!def) return null;
        return { relicId, name: def.name, icon: def.icon };
      })(),
      sports: world.sports.view(id),
      wrestling: world.wrestling.view(id),
      rankings: this._rankingsCache ||
        (this._rankingsCache = rankings.view(world, id)),
      nation: snapshot.nation,
      player: snapshot.player,
      apiKeys: (() => {
        // Single API key per account (auto-generated on account creation)
        const accountId = id;
        const account = world.state.accounts?.[accountId];
        if (!account || !account.apiKey) return [];
        const prefix = account.apiKey.substring(0, 8);
        const keyData = {
          id: 'api_key',
          prefix,
          permissions: ['public'],
          description: 'Default API key',
          createdAt: account.joinDate || 0,
          lastUsedAt: null,
          active: !account.apiKeyBlocked,
          blocked: !!account.apiKeyBlocked,
        };
        // Include full key once if showOnce flag is set
        if (account.apiKeyShowOnce && account.apiKey) {
          keyData.key = account.apiKey;
          // Clear the showOnce flag
          account.apiKeyShowOnce = false;
          const { DatabaseManager_Instance } = require('../../core/database-manager');
          const accountDb = DatabaseManager_Instance.get('accounts');
          if (accountDb) {
            accountDb.update(accountId, account).catch(() => {});
          }
        }
        return [keyData];
      })(),
      tutorialTasks: (() => {
        const ts = world.state.tutorialState?.[id];
        if (!ts) return null;
        return {
          seen: ts.seen || {},
          claimed: ts.claimed || {},
          taskProgress: ts.taskProgress || {},
          casinoGamesPlayed: ts.casinoGamesPlayed || [],
          completionRewardGranted: !!ts._completionRewardGranted,
        };
      })(),
      citizens: world.state.citizens?.[id] || [],
      nations,
      diplomacy: {
        relationships: Object.fromEntries(
          nations
            .filter((other) => other.id !== id)
            .map((other) => [
              other.id,
              Object.fromEntries(
                relationshipTypes.map((type) => [
                  type,
                  relationshipQuote(world, n, other.id, type),
                ]),
              ),
            ]),
        ),
        treaties: Object.fromEntries(
          nations
            .filter((other) => other.id !== id)
            .map((other) => [
              other.id,
              Object.fromEntries(
                Object.keys(world.base.treaties).map((type) => [
                  type,
                  treatyReasons(
                    world,
                    n,
                    world.nation(other.id).nation,
                    type,
                  ),
                ]),
              ),
            ]),
        ),
        partners: intelligencePartners(world, id),
        calls: warView(world, id),
        treatyAcceptance: Object.fromEntries(
          Object.values(world.state.treaties)
            .filter((t) => t.to === id && t.status === "pending")
            .map((t) => [
              t.id,
              treatyReasons(
                world,
                world.nation(t.from).nation,
                n,
                t.type,
                t.id,
              ),
            ]),
        ),
        combatBonuses: Object.fromEntries(
          Object.values(world.state.wars)
            .filter((w) => w.participants.includes(id))
            .map((w) => [w.id, combatBonus(world, n, w.participants)]),
        ),
      },
      buildings,
      territories: world.state.territories,
      mapExtent: world.state.mapExtent,
      mapLoot: world.state.mapLoot,
      electionVote: world.state.electionVotes[id],
      election: world.state.election,
      units: Object.fromEntries(
        Object.keys(world.unitUpkeep).map((type) => [type, world.buildingMgr.unitQuote(r, type)]),
      ),
      skills: Object.fromEntries(
        Object.keys(r.skillDefs).map((key) => [
          key,
          {
            value: r.player.getSkillDisplayValue(key),
            cost: r.player.skillUpgradeCost(key),
          },
        ]),
      ),
      research: Object.fromEntries(
        Object.keys(r.research).map((key) => [key, world.buildingMgr.researchQuote(r, key)]),
      ),
      development: {
        land: n.landCost(),
        infra: n.infraCost(),
        tech: n.techCost(),
      },
      upkeep: {
        money:
          n.calculateDailyMaintenanceCosts().money * n.motionModifiers.upkeep,
        resources: Object.fromEntries(
          Object.entries(n.calculateDailyMaintenanceCosts().resources || {}).map(
            ([k, v]) => [k, v * n.motionModifiers.upkeep],
          ),
        ),
        // Taxes & Bills UI � extended fields (spec: taxes-and-bills-ui)
        stackedTaxes: n.stackedTaxes || 0,
        stackedTaxesTurns: n.stackedTaxesTurns || 0,
        lastTaxInterestRate: n.lastTaxInterestRate || 0,
        stackedBills: n.stackedBills || 0,
        stackedBillsTurns: n.stackedBillsTurns || 0,
        lastBillInterestRate: n.lastBillInterestRate || 0,
        militaryMaintenanceDeficit: n.militaryMaintenanceDeficit || false,
        taxableIncome: n.taxableIncome || 0,
        taxRate: n.taxRate || 0,
        taxRevenue: n.taxRevenue || 0,
        taxEfficiency: n.nationStats?.taxEfficiency || 1.0,
        projectedTaxCredit: Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3),
        researchIncome: n.researchIncome || 0,
        buildingUpkeep: {
          improvements: n.buildingUpkeep?.improvements || 0,
          projects: n.buildingUpkeep?.projects || 0,
          wonders: n.buildingUpkeep?.wonders || 0,
        },
        totalBills: Math.floor(
          (n.calculateDailyMaintenanceCosts().money * (n.motionModifiers?.upkeep || 1))
          + (n.buildingUpkeep?.improvements || 0)
          + (n.buildingUpkeep?.projects || 0)
          + (n.buildingUpkeep?.wonders || 0)
        ),
      },
      alliances,
      canFoundAlliance: world.canFound(n),
      offers: Object.values(world.state.offers)
        .filter((o) => o.status === "open" || o.owner === id)
        .map((o) => ({
          ...o,
          acceptance:
            o.owner !== id && o.status === "open"
              ? world.actionQuote(id, "acceptOffer", { id: o.id })
              : null,
        })),
      aid: Object.values(world.state.aid).filter((a) =>
        [a.from, a.to].includes(id),
      ),
      treaties: Object.values(world.state.treaties).filter((t) =>
        [t.from, t.to].includes(id),
      ),
      wars: Object.values(world.state.wars).filter((w) =>
        w.status !== "ended",
      ),
      motions: Object.values(world.state.motions).filter((m) =>
        m.scope === "world"
          ? world.forumAccess(n, "world")
          : world.forumAccess(n, "color") && m.faction === n.factionKey,
      ),
      congress: world.congress(),
      articles: Object.values(world.state.articles).sort(
        (a, b) => b.createdAt - a.createdAt,
      ),
      messages,
      worldBank: {
        inventory: Object.fromEntries(
          Object.entries(world.state.worldBank.inventory || {}).map(
            ([resource, amount]) => [resource, amount],
          ),
        ),
        prices: Object.fromEntries(
          world.catalog().resources.map((resource) => [
            resource,
            world.worldBankPrice(resource, null, n),
          ]),
        ),
        currencyRates: world.state.worldBank.currencyRates || {},
        // Server-authoritative per-currency rate history (spec world-bank-fix,
        // Requirement 1.2): one entry per turn, capped at 90 entries.
        currencyHistory: world.state.worldBank.currencyHistory || {},
        spending: world.state.worldBank.spending || {},
        dominance: world.state.worldBank.dominance || {},
        // Server-authoritative loan limit (spec world-bank-fix, Requirement 4.3):
        // max(90 � taxRevenue, 250_000) minus active-loan owed total, min 0.
        // The client modal renders this number verbatim � no client recomputation.
        loanLimit: world.loanLimitFor ? world.loanLimitFor(n) : 0,
                avgCurrencyRate: world.worldAvgCurrencyRate ? world.worldAvgCurrencyRate(n.currency) : 100_000,
                costModifier: world.currencyCostModifier ? world.currencyCostModifier(n) : 1.0,
                investPressure: Object.fromEntries(
                  Object.keys(world.CURRENCIES || {}).map((k) => {
                    const ip = world.state.worldBank.investPressure && world.state.worldBank.investPressure[k];
                    return [k, ip ? ip.sumNet : 0];
                  })
                ),
      },
      globalResources: world.state.globalResources || {},
      lottery: {
        pool: (world.state.lottery && world.state.lottery.pool) || 0,
        ticketsSold:
          world.state.lottery &&
          world.state.lottery.currentDrawing &&
          world.state.lottery.currentDrawing.status === "open"
            ? world.state.lottery.currentDrawing.ticketsSold || 0
            : 0,
        ticketCost: TICKET_COST,
        maxTicketsPerNation: MAX_TICKETS_PER_NATION,
        currentDrawing:
          world.state.lottery && world.state.lottery.currentDrawing
            ? world.state.lottery.currentDrawing
            : null,
        previousDrawings:
          world.state.lottery && world.state.lottery.drawings
            ? world.state.lottery.drawings.slice(-8).reverse()
            : [],
        unclaimedWinnings:
          world.state.lottery && world.state.lottery.unclaimed
            ? Object.values(world.state.lottery.unclaimed).filter(
                (u) => !u.claimed && Date.now() <= u.expiresAt,
              )
            : [],
      },
      globalWorld:         world.diseaseMgr.computeGlobalWorld(),
      notifications: await this.getPersistentNotifications(id),
      adminNotificationCount: world.state.accounts?.[id]?.pendingAdminNotifs || 0,
      goals: goalsSlice(world.goalSystems.get(id)),
      // Discord server invite link for notification DMs
      discordLink: process.env.DISCORD_LINK || null,
      // Market/Elite self-only slice (Task 9.1, Req 9.2, 10.2, 10.3).
      // lifetimeSpendUsdCents is ONLY present in this owner payload;
      // it is intentionally absent from all per-nation entries and
      // from eliteCosmetics above (Req 10.2/10.3).
      market: marketSlice(world.state.accounts?.[id], now),
    };
  }

  getNotifications(nationId) {
    const world = this.world;
    const n = world.nation(nationId).nation;
    const notifications = [];

    // Active situations from nation rule state � read from both legacy flat arrays
    // and the new n.events.active structure populated by server-side spawning
    const nationSituations = [
      ...(n.nationSituations || []),
      ...((n.events?.active?.nation) || [])
    ];
    const populationSituations = [
      ...(n.populationSituations || []),
      ...((n.events?.active?.population) || [])
    ];
    const militarySituations = [
      ...(n.militarySituations || []),
      ...((n.events?.active?.military) || [])
    ];
    const allSituations = [...nationSituations, ...populationSituations, ...militarySituations];
    for (const s of allSituations) {
      if (s.status === "pending") {
        notifications.push({
          id: s.id,
          type: "situation",
          situationType: s.type,
          definitionId: s.definitionId,
          title: s.definition?.title || "Situation",
          description: s.definition?.description || "",
          startedAt: s.startedAt,
        });
      }
    }

    // Pending peace offers (treaties where this nation is the target)
    const pendingPeace = Object.values(world.state.treaties || {}).filter(
      (t) => t.to === nationId && t.status === "pending" && t.type === "peace",
    );
    for (const t of pendingPeace) {
      notifications.push({
        id: `treaty_${t.id}`,
        type: "peace_offer",
        title: "Peace Terms Offered",
        description: `A peace treaty has been offered to end the conflict.`,
        startedAt: t.offeredAt || t.createdAt || Date.now(),
        treatyId: t.id,
      });
    }

    // Active wars
    const activeWars = Object.values(world.state.wars || {}).filter(
      (w) => w.participants.includes(nationId) && w.status === "active",
    );
    for (const w of activeWars) {
      notifications.push({
        id: `war_${w.id}`,
        type: "war_alert",
        title: "Active War",
        description: `Your nation is at war.`,
        startedAt: w.startedAt || Date.now(),
        warId: w.id,
      });
    }

    // Pending aid
    const pendingAid = Object.values(world.state.aid || []).filter(
      (a) => a.to === nationId && a.status === "pending",
    );
    for (const a of pendingAid) {
      notifications.push({
        id: `aid_${a.id}`,
        type: "aid_offer",
        title: "Foreign Aid Offered",
        description: `You have been offered foreign aid.`,
        startedAt: a.createdAt || Date.now(),
        aidId: a.id,
      });
    }

    return notifications.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  }

  async getPersistentNotifications(accountId) {
    const world = this.world;
    if (!world.notificationService) return [];
    
    const notifications = await world.notificationService.getNotifications(accountId, { limit: 50 });
    return notifications.map(n => ({
      id: n.id,
      type: n.type,
      title: n.title,
      description: n.body,
      startedAt: n.createdAt,
      read: n.read,
      entityType: n.entityType,
      entityId: n.entityId
    }));
  }
}

module.exports = { ViewManager };
=======
"use strict";
const {
  intelligence,
  relationshipTypes,
  relationshipQuote,
  treatyReasons,
  intelligencePartners,
  combatBonus,
} = require("./world-diplomacy");
const { view: warView } = require("./world-war");
const rankings = require("../rankings");
const { eliteEntry, marketSlice } = require("../elite-view");
// lifetimeSpend: intentionally omitted from all non-self paths � see marketSlice (Req 10.2/10.3)
const { RELICS } = require("../../systems/Resource/relics-system.js");
const { getNextResetInstant } = require("../../systems/XP/xp-goals-system.js");
const HOUR = 3_600_000;
const TICKET_COST = 100000;
const MAX_TICKETS_PER_NATION = 25;
function own(object, key) {
  return typeof key === "string" && Object.hasOwn(object, key);
}
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}�${max} characters`,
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

/**
 * Build the goals slice of the view payload for one account.
 * @param {XPGoalsSystem|null} sys - the account's XPGoalsSystem instance
 * @returns {object|null}
 */
function goalsSlice(sys) {
  if (!sys) return null;
  const baseCosts = { daily: 50_000, weekly: 250_000, monthly: 1_000_000 };
  const streakKeys = { daily: 'dailyStreak', weekly: 'weeklyStreak', monthly: 'monthlyStreak' };
  const result = {};

  for (const period of ['daily', 'weekly', 'monthly']) {
    const goals = (sys.goals[period] || []).map(g => ({
      id:           g.id,
      title:        g.title,
      description:  g.description,
      category:     g.category,
      type:         g.type,
      current:      g.current,
      target:       g.target,
      xpReward:     g.xpReward,
      completed:    g.completed  || false,
      claimed:      g.claimed    || false,
      rewardIcons:  g.rewardIcons || [],
    }));

    const completedCount = sys.completedGoalIds[period]
      ? sys.completedGoalIds[period].size : 0;
    const streak = sys[streakKeys[period]] || 0;
    const refreshCount = sys.refreshCounts[period]?.count ?? 0;
    const refreshCost = baseCosts[period] * Math.pow(2, refreshCount);
    const lastReset = sys.lastReset?.[period] ?? 0;
    const expiresAt = getNextResetInstant(period, lastReset || Date.now());

    result[period] = {
      goals,
      expiresAt,
      completedCount,
      totalGoals:   goals.length,
      bonusClaimed: sys.completionBonusAwarded?.[period] ?? false,
      streak,
      refreshCost,
    };
  }

  result.loginStreak = sys.loginStreak || {};
  return result;
}

class ViewManager {
  constructor(world) {
    this.world = world;
    // Per-revision cache for slices that are identical across all nations in a
    // given revision (elite cosmetics, rankings). Recomputed only when the
    // world revision changes.
    this._cacheRevision = null;
    this._eliteCosmeticsCache = null;
    this._rankingsCache = null;
  }

  async view(id) {
    const world = this.world;
    const r = world.nation(id),
      n = r.nation;
    const revision = world.state.revision;
    if (this._cacheRevision !== revision) {
      this._cacheRevision = revision;
      this._eliteCosmeticsCache = null;
      this._rankingsCache = null;
    }
    const buildings = Object.fromEntries(
      Object.entries(world.categories).map(([category, [system, property]]) => [
        category,
        Object.fromEntries(
          Object.keys(r[system][property]).map((key) => [
            key,
            world.buildingMgr.buildingQuote(r, category, key),
          ]),
        ),
      ]),
    );
    // --- Elite cosmetics map (Task 9.1, Req 7.3/7.4/7.7) ---------------
    // Built ONCE per view. Entry per nation id (account id == nation id):
    // served cosmetics only while Elite active or in grace, plus the
    // public tenure label. Cosmetic fields ONLY � token, spend, and
    // counter data are never present here (Req 10.2).
    const now = world.clock();
    let eliteCosmetics;
    if (this._eliteCosmeticsCache) {
      eliteCosmetics = this._eliteCosmeticsCache;
    } else {
      eliteCosmetics = {};
      for (const other of world.rules.values()) {
        eliteCosmetics[other.nation.id] = eliteEntry(
          world.state.accounts?.[other.nation.id],
          now,
        );
      }
      this._eliteCosmeticsCache = eliteCosmetics;
    }

const nations = [...world.rules.values()].map((other) => {
      const on = other.nation;
      const op = other.player;
      // Determine what statistics to show based on both player and nation privacy settings
      const showStats = op.settings.privacy.showStatistics && on.privacy?.showWarStats !== false;
      const showWar = op.settings.privacy.showStatistics && on.privacy?.showWarStats !== false;
      const showPolitics = op.settings.privacy.showStatistics && on.privacy?.showPoliticsStats !== false;
      const showCasino = op.settings.privacy.showStatistics && on.privacy?.showCasinoStats !== false;
      const showSports = op.settings.privacy.showStatistics && on.privacy?.showSportsStats !== false;
      const showWrestling = op.settings.privacy.showStatistics && on.privacy?.showWrestlingStats !== false;
      
      return {
        id: on.id,
        // Per-nation elite slice (design — View payload additions): the same
        // computed entry object as eliteCosmetics[id] — no extra work.
        elite: eliteCosmetics[on.id],
        name: on.name,
        leader: on.leader,
        factionKey: on.factionKey,
        allianceId: on.allianceId,
        acceptsMessages: op.settings.privacy.allowMessages,
        lastActive: op.settings.privacy.showOnline
          ? on.lastActive || on.founded
          : null,
        land: showStats ? on.land : null,
        population: showStats ? on.population : null,
        taxRevenue: showStats ? on.taxRevenue : null,
        money: showStats ? on.money : null,
        infra: showStats ? on.infra : null,
        tech: showStats ? on.tech : null,
        militaryStrength: showStats ? on.militaryStrength : null,
        level: showStats ? op.level : null,
        legendaryLevel: showStats ? op.legendaryLevel : null,
        totalLegendaryLevels: showStats ? op.totalLegendaryLevels : null,
        relics: showStats
          ? (on.relics || []).map(r => {
              const def = RELICS.get(r.relicId);
              return {
                relicId: r.relicId,
                name: def ? def.name : r.relicId,
                icon: def ? def.icon : null,
                weeksRemaining: r.weeksRemaining,
              };
            })
          : null,
        username: showStats ? op.username : null,
        aiPersonalityLabel: (() => {
          const acc = world.state.accounts?.[on.id];
          if (!acc?.isAI || !acc?.aiTraits) return null;
          const ORDER = ['Belligerence','Cunning','Diplomacy','Loyalty','Ambition','Greed','Pride','Paranoia','Populism','Prestige'];
          let best = ORDER[0], bestVal = acc.aiTraits[ORDER[0]] || 0;
          for (const k of ORDER) if ((acc.aiTraits[k] || 0) > bestVal) { best = k; bestVal = acc.aiTraits[k]; }
          return best;
        })(),
        aiRelationshipHistory: (() => {
          const acc = world.state.accounts?.[on.id];
          if (!acc?.isAI || !acc?.aiRelationships) return [];
          const pairKey = [on.id, id].sort().join(':');
          const entry = acc.aiRelationships[pairKey];
          if (!entry?.events?.length) return [];
          return [...entry.events].slice(-5).reverse().map(({ type, at, actor, target, isHuman }) => ({ type, at, actor, target, isHuman }));
        })(),
        karenBadge: world.state.accounts?.[on.id]?.karenBadge === true,
      };
    });
    const alliances = Object.values(world.state.alliances).map((a) => ({
      ...a,
      permissions: world.permissions(a, id),
      applications: world.hasPermission(a, id, "members")
        ? a.applications
        : a.applications.filter((member) => member === id),
      treasury: own(a.members, id) ? a.treasury : null,
      log: own(a.members, id) ? a.log : [],
    }));
    const messages = world.state.messages
      .filter(
        (m) =>
          m.channel === "world" ||
          (m.channel === "alliance" &&
            n.allianceId &&
            m.target === n.allianceId) ||
          (m.channel === "private" && (m.target === id || m.author === id)),
      )
      .slice(-200);
    const snapshot = r.snapshot();
    snapshot.nation.intelligence = intelligence(world, n);
    // Admin level backfill (admin-moderation-system, Req 3.10)
    const _selfAcc = world.state.accounts?.[id];
    if (_selfAcc && !snapshot.nation.adminLevel) {
      snapshot.nation.adminLevel = _selfAcc.adminLevel || 0;
    }
    // Activity log (last 10 entries for UI feed)
    snapshot.nation.activityLog = Array.isArray(n.activityLog) ? n.activityLog.slice(0, 10) : [];

    // Zone system data for current nation (Task 11.2)
    snapshot.nation.zoneQueue = n.zoneQueue || ['Conservation', 'Conservation', 'Conservation', 'Conservation', 'Conservation'];
    snapshot.nation.zonePending = n.zonePending || {};
    snapshot.nation.zoneShares = n.zoneShares || { Industrial: 0, Residential: 0, Commercial: 0, Military: 0, Conservation: 0 };
    snapshot.nation.freeRelocation = n.freeRelocation || 0;

    // Demographics & Jobs data for own nation only (D11)
    if (on.id === id) {
      snapshot.nation.demographics = n.demographics ? {
        ageCounts: { ...n.demographics.ageCounts },
        educationCounts: { ...n.demographics.educationCounts },
        version: n.demographics.version,
        lastTurn: n.demographics.lastTurn,
        eventLossOffset: n.demographics.eventLossOffset || 0,
        lastStep: n.demographics.lastStep || { birthsPerDay: 0, deathsPerDay: 0, migrationPerDay: 0 }
      } : null;
      snapshot.nation.jobs = n.jobs ? {
        workforce: n.jobs.workforce,
        employed: n.jobs.employed,
        unemployed: n.jobs.unemployed,
        students: n.jobs.students,
        retired: n.jobs.retired,
        dependents: n.jobs.dependents,
        unemploymentRate: n.jobs.unemploymentRate,
        totalWages: n.jobs.totalWages,
        taxableWages: n.jobs.taxableWages,
        buckets: n.jobs.buckets
      } : null;
      snapshot.nation.populationGrowth = n.populationGrowth ? {
        fullBuild: n.populationGrowth.fullBuild,
        ageRealDays: n.populationGrowth.ageRealDays,
        ageFactor: n.populationGrowth.ageFactor,
        phase: n.populationGrowth.phase,
        graceDaysLeft: n.populationGrowth.graceDaysLeft,
        factors: n.populationGrowth.factors,
        military: n.populationGrowth.military,
        foodRatio: n.populationGrowth.foodRatio,
        waterRatio: n.populationGrowth.waterRatio,
        directSources: n.populationGrowth.directSources,
        forecastPerDay: n.populationGrowth.forecastPerDay
      } : null;
    } else {
      snapshot.nation.demographics = null;
      snapshot.nation.jobs = null;
      snapshot.nation.populationGrowth = null;
    }

    return {
      revision: world.state.revision,
      serverTime: world.clock(),
      day: world.state.day,
      nextTurnAt: world.nextDeadline(),
      worldName: world.state.worldName,
      latestRelic: (() => {
        // Use lastSpawnedRelicId from the system, which persists even after relics expire
        const relicId = world.relicSystem?.lastSpawnedRelicId ?? world.state.relics?.lastSpawnedRelicId;
        if (!relicId) return null;
        const def = RELICS.get(relicId);
        if (!def) return null;
        return { relicId, name: def.name, icon: def.icon };
      })(),
      sports: world.sports.view(id),
      wrestling: world.wrestling.view(id),
      rankings: this._rankingsCache ||
        (this._rankingsCache = rankings.view(world, id)),
      nation: snapshot.nation,
      player: snapshot.player,
      apiKeys: (() => {
        // Single API key per account (auto-generated on account creation)
        const accountId = id;
        const account = world.state.accounts?.[accountId];
        if (!account || !account.apiKey) return [];
        const prefix = account.apiKey.substring(0, 8);
        const keyData = {
          id: 'api_key',
          prefix,
          permissions: ['public'],
          description: 'Default API key',
          createdAt: account.joinDate || 0,
          lastUsedAt: null,
          active: !account.apiKeyBlocked,
          blocked: !!account.apiKeyBlocked,
        };
        // Include full key once if showOnce flag is set
        if (account.apiKeyShowOnce && account.apiKey) {
          keyData.key = account.apiKey;
          // Clear the showOnce flag
          account.apiKeyShowOnce = false;
          const { DatabaseManager_Instance } = require('../../core/database-manager');
          const accountDb = DatabaseManager_Instance.get('accounts');
          if (accountDb) {
            accountDb.update(accountId, account).catch(() => {});
          }
        }
        return [keyData];
      })(),
      tutorialTasks: (() => {
        const ts = world.state.tutorialState?.[id];
        if (!ts) return null;
        return {
          seen: ts.seen || {},
          claimed: ts.claimed || {},
          taskProgress: ts.taskProgress || {},
          casinoGamesPlayed: ts.casinoGamesPlayed || [],
          completionRewardGranted: !!ts._completionRewardGranted,
        };
      })(),
      citizens: world.state.citizens?.[id] || [],
      nations,
      diplomacy: {
        relationships: Object.fromEntries(
          nations
            .filter((other) => other.id !== id)
            .map((other) => [
              other.id,
              Object.fromEntries(
                relationshipTypes.map((type) => [
                  type,
                  relationshipQuote(world, n, other.id, type),
                ]),
              ),
            ]),
        ),
        treaties: Object.fromEntries(
          nations
            .filter((other) => other.id !== id)
            .map((other) => [
              other.id,
              Object.fromEntries(
                Object.keys(world.base.treaties).map((type) => [
                  type,
                  treatyReasons(
                    world,
                    n,
                    world.nation(other.id).nation,
                    type,
                  ),
                ]),
              ),
            ]),
        ),
        partners: intelligencePartners(world, id),
        calls: warView(world, id),
        treatyAcceptance: Object.fromEntries(
          Object.values(world.state.treaties)
            .filter((t) => t.to === id && t.status === "pending")
            .map((t) => [
              t.id,
              treatyReasons(
                world,
                world.nation(t.from).nation,
                n,
                t.type,
                t.id,
              ),
            ]),
        ),
        combatBonuses: Object.fromEntries(
          Object.values(world.state.wars)
            .filter((w) => w.participants.includes(id))
            .map((w) => [w.id, combatBonus(world, n, w.participants)]),
        ),
      },
      buildings,
      territories: world.state.territories,
      mapExtent: world.state.mapExtent,
      mapLoot: world.state.mapLoot,
      electionVote: world.state.electionVotes[id],
      election: world.state.election,
      units: Object.fromEntries(
        Object.keys(world.unitUpkeep).map((type) => [type, world.buildingMgr.unitQuote(r, type)]),
      ),
      skills: Object.fromEntries(
        Object.keys(r.skillDefs).map((key) => [
          key,
          {
            value: r.player.getSkillDisplayValue(key),
            cost: r.player.skillUpgradeCost(key),
          },
        ]),
      ),
      research: Object.fromEntries(
        Object.keys(r.research).map((key) => [key, world.buildingMgr.researchQuote(r, key)]),
      ),
      development: {
        land: n.landCost(),
        infra: n.infraCost(),
        tech: n.techCost(),
      },
      upkeep: {
        money:
          n.calculateDailyMaintenanceCosts().money * n.motionModifiers.upkeep,
        resources: Object.fromEntries(
          Object.entries(n.calculateDailyMaintenanceCosts().resources || {}).map(
            ([k, v]) => [k, v * n.motionModifiers.upkeep],
          ),
        ),
        // Taxes & Bills UI � extended fields (spec: taxes-and-bills-ui)
        stackedTaxes: n.stackedTaxes || 0,
        stackedTaxesTurns: n.stackedTaxesTurns || 0,
        lastTaxInterestRate: n.lastTaxInterestRate || 0,
        stackedBills: n.stackedBills || 0,
        stackedBillsTurns: n.stackedBillsTurns || 0,
        lastBillInterestRate: n.lastBillInterestRate || 0,
        militaryMaintenanceDeficit: n.militaryMaintenanceDeficit || false,
        taxableIncome: n.taxableIncome || 0,
        taxRate: n.taxRate || 0,
        taxRevenue: n.taxRevenue || 0,
        taxEfficiency: n.nationStats?.taxEfficiency || 1.0,
        projectedTaxCredit: Math.floor((n.taxRevenue + (n.researchIncome || 0)) * 0.3),
        researchIncome: n.researchIncome || 0,
        buildingUpkeep: {
          improvements: n.buildingUpkeep?.improvements || 0,
          projects: n.buildingUpkeep?.projects || 0,
          wonders: n.buildingUpkeep?.wonders || 0,
        },
        totalBills: Math.floor(
          (n.calculateDailyMaintenanceCosts().money * (n.motionModifiers?.upkeep || 1))
          + (n.buildingUpkeep?.improvements || 0)
          + (n.buildingUpkeep?.projects || 0)
          + (n.buildingUpkeep?.wonders || 0)
        ),
      },
      alliances,
      canFoundAlliance: world.canFound(n),
      offers: Object.values(world.state.offers)
        .filter((o) => o.status === "open" || o.owner === id)
        .map((o) => ({
          ...o,
          acceptance:
            o.owner !== id && o.status === "open"
              ? world.actionQuote(id, "acceptOffer", { id: o.id })
              : null,
        })),
      aid: Object.values(world.state.aid).filter((a) =>
        [a.from, a.to].includes(id),
      ),
      treaties: Object.values(world.state.treaties).filter((t) =>
        [t.from, t.to].includes(id),
      ),
      wars: Object.values(world.state.wars).filter((w) =>
        w.status !== "ended",
      ),
      motions: Object.values(world.state.motions).filter((m) =>
        m.scope === "world"
          ? world.forumAccess(n, "world")
          : world.forumAccess(n, "color") && m.faction === n.factionKey,
      ),
      congress: world.congress(),
      articles: Object.values(world.state.articles).sort(
        (a, b) => b.createdAt - a.createdAt,
      ),
      messages,
      worldBank: {
        inventory: Object.fromEntries(
          Object.entries(world.state.worldBank.inventory || {}).map(
            ([resource, amount]) => [resource, amount],
          ),
        ),
        prices: Object.fromEntries(
          world.catalog().resources.map((resource) => [
            resource,
            world.worldBankPrice(resource, null, n),
          ]),
        ),
        currencyRates: world.state.worldBank.currencyRates || {},
        // Server-authoritative per-currency rate history (spec world-bank-fix,
        // Requirement 1.2): one entry per turn, capped at 90 entries.
        currencyHistory: world.state.worldBank.currencyHistory || {},
        spending: world.state.worldBank.spending || {},
        dominance: world.state.worldBank.dominance || {},
        // Server-authoritative loan limit (spec world-bank-fix, Requirement 4.3):
        // max(90 � taxRevenue, 250_000) minus active-loan owed total, min 0.
        // The client modal renders this number verbatim � no client recomputation.
        loanLimit: world.loanLimitFor ? world.loanLimitFor(n) : 0,
                avgCurrencyRate: world.worldAvgCurrencyRate ? world.worldAvgCurrencyRate(n.currency) : 100_000,
                costModifier: world.currencyCostModifier ? world.currencyCostModifier(n) : 1.0,
                investPressure: Object.fromEntries(
                  Object.keys(world.CURRENCIES || {}).map((k) => {
                    const ip = world.state.worldBank.investPressure && world.state.worldBank.investPressure[k];
                    return [k, ip ? ip.sumNet : 0];
                  })
                ),
      },
      globalResources: world.state.globalResources || {},
      lottery: {
        pool: (world.state.lottery && world.state.lottery.pool) || 0,
        ticketsSold:
          world.state.lottery &&
          world.state.lottery.currentDrawing &&
          world.state.lottery.currentDrawing.status === "open"
            ? world.state.lottery.currentDrawing.ticketsSold || 0
            : 0,
        ticketCost: TICKET_COST,
        maxTicketsPerNation: MAX_TICKETS_PER_NATION,
        currentDrawing:
          world.state.lottery && world.state.lottery.currentDrawing
            ? world.state.lottery.currentDrawing
            : null,
        previousDrawings:
          world.state.lottery && world.state.lottery.drawings
            ? world.state.lottery.drawings.slice(-8).reverse()
            : [],
        unclaimedWinnings:
          world.state.lottery && world.state.lottery.unclaimed
            ? Object.values(world.state.lottery.unclaimed).filter(
                (u) => !u.claimed && Date.now() <= u.expiresAt,
              )
            : [],
      },
      globalWorld:         world.diseaseMgr.computeGlobalWorld(),
      notifications: await this.getPersistentNotifications(id),
      adminNotificationCount: world.state.accounts?.[id]?.pendingAdminNotifs || 0,
      goals: goalsSlice(world.goalSystems.get(id)),
      // Discord server invite link for notification DMs
      discordLink: process.env.DISCORD_LINK || null,
      // Market/Elite self-only slice (Task 9.1, Req 9.2, 10.2, 10.3).
      // lifetimeSpendUsdCents is ONLY present in this owner payload;
      // it is intentionally absent from all per-nation entries and
      // from eliteCosmetics above (Req 10.2/10.3).
      market: marketSlice(world.state.accounts?.[id], now),
    };
  }

  getNotifications(nationId) {
    const world = this.world;
    const n = world.nation(nationId).nation;
    const notifications = [];

    // Active situations from nation rule state � read from both legacy flat arrays
    // and the new n.events.active structure populated by server-side spawning
    const nationSituations = [
      ...(n.nationSituations || []),
      ...((n.events?.active?.nation) || [])
    ];
    const populationSituations = [
      ...(n.populationSituations || []),
      ...((n.events?.active?.population) || [])
    ];
    const militarySituations = [
      ...(n.militarySituations || []),
      ...((n.events?.active?.military) || [])
    ];
    const allSituations = [...nationSituations, ...populationSituations, ...militarySituations];
    for (const s of allSituations) {
      if (s.status === "pending") {
        notifications.push({
          id: s.id,
          type: "situation",
          situationType: s.type,
          definitionId: s.definitionId,
          title: s.definition?.title || "Situation",
          description: s.definition?.description || "",
          startedAt: s.startedAt,
        });
      }
    }

    // Pending peace offers (treaties where this nation is the target)
    const pendingPeace = Object.values(world.state.treaties || {}).filter(
      (t) => t.to === nationId && t.status === "pending" && t.type === "peace",
    );
    for (const t of pendingPeace) {
      notifications.push({
        id: `treaty_${t.id}`,
        type: "peace_offer",
        title: "Peace Terms Offered",
        description: `A peace treaty has been offered to end the conflict.`,
        startedAt: t.offeredAt || t.createdAt || Date.now(),
        treatyId: t.id,
      });
    }

    // Active wars
    const activeWars = Object.values(world.state.wars || {}).filter(
      (w) => w.participants.includes(nationId) && w.status === "active",
    );
    for (const w of activeWars) {
      notifications.push({
        id: `war_${w.id}`,
        type: "war_alert",
        title: "Active War",
        description: `Your nation is at war.`,
        startedAt: w.startedAt || Date.now(),
        warId: w.id,
      });
    }

    // Pending aid
    const pendingAid = Object.values(world.state.aid || []).filter(
      (a) => a.to === nationId && a.status === "pending",
    );
    for (const a of pendingAid) {
      notifications.push({
        id: `aid_${a.id}`,
        type: "aid_offer",
        title: "Foreign Aid Offered",
        description: `You have been offered foreign aid.`,
        startedAt: a.createdAt || Date.now(),
        aidId: a.id,
      });
    }

    return notifications.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  }

  async getPersistentNotifications(accountId) {
    const world = this.world;
    if (!world.notificationService) return [];
    
    const notifications = await world.notificationService.getNotifications(accountId, { limit: 50 });
    return notifications.map(n => ({
      id: n.id,
      type: n.type,
      title: n.title,
      description: n.body,
      startedAt: n.createdAt,
      read: n.read,
      entityType: n.entityType,
      entityId: n.entityId
    }));
  }
}

module.exports = { ViewManager };
>>>>>>> origin/main
