"use strict";
// Persistent, bounded calendar aggregates. Values come only from authoritative rules.
// Elite cosmetics: public per-nation slice (active/grace only, Req 7.3/7.4/7.7, Task 9.1).
// lifetimeSpend: intentionally omitted from rankings — self-only field (Req 10.2/10.3).
const { eliteEntry } = require("./elite-view");
const metrics = {
  strength: {
    name: "Highest Strength Overall",
    set: 1,
    kind: "peak",
    unit: "strength",
  },
  wins: { name: "Most Wins", set: 1, kind: "counter", unit: "wars won" },
  population: {
    name: "Largest Population",
    set: 2,
    kind: "peak",
    unit: "people",
  },
  treasury: { name: "Largest Treasury", set: 2, kind: "peak", unit: "money" },
  technology: {
    name: "Most Owned Technology",
    set: 3,
    kind: "peak",
    unit: "technology",
  },
  research: {
    name: "Most Research Completed",
    set: 3,
    kind: "counter",
    unit: "discoveries",
  },
  construction: {
    name: "Most Buildings Constructed",
    set: 4,
    kind: "counter",
    unit: "buildings",
  },
  trade: {
    name: "Most Trades Completed",
    set: 4,
    kind: "counter",
    unit: "trades",
  },
  territories: {
    name: "Most Territories Claimed",
    set: 5,
    kind: "counter",
    unit: "territories",
  },
  treaties: {
    name: "Most Treaties Signed",
    set: 5,
    kind: "counter",
    unit: "treaties",
  },
  missileHits: {
    name: "Most Missile Hits",
    set: 1,
    kind: "counter",
    unit: "hits",
  },
  missileMisses: {
    name: "Most Missile Misses",
    set: 1,
    kind: "counter",
    unit: "misses",
  },
  nukeHits: {
    name: "Most Nuclear Hits",
    set: 1,
    kind: "counter",
    unit: "hits",
  },
  nukeMisses: {
    name: "Most Nuclear Misses",
    set: 1,
    kind: "counter",
    unit: "misses",
  },
  // War stats
  totalOutgoingWarDamage: {
    name: "Most Outgoing War Damage",
    set: 6,
    kind: "peak",
    unit: "damage",
  },
  totalIncomingWarDamage: {
    name: "Most Incoming War Damage",
    set: 6,
    kind: "peak",
    unit: "damage",
  },
  soldiersUsedInWars: {
    name: "Most Soldiers Used in Wars",
    set: 6,
    kind: "counter",
    unit: "soldiers",
  },
  tanksUsedInWars: {
    name: "Most Tanks Used in Wars",
    set: 6,
    kind: "counter",
    unit: "tanks",
  },
  aircraftUsedInWars: {
    name: "Most Aircraft Used in Wars",
    set: 6,
    kind: "counter",
    unit: "aircraft",
  },
  shipsUsedInWars: {
    name: "Most Ships Used in Wars",
    set: 6,
    kind: "counter",
    unit: "ships",
  },
  totalMissilesSent: {
    name: "Most Missiles Sent",
    set: 6,
    kind: "counter",
    unit: "missiles",
  },
  totalNukesSent: {
    name: "Most Nukes Sent",
    set: 6,
    kind: "counter",
    unit: "nukes",
  },
  missilesBlocked: {
    name: "Most Missiles Blocked",
    set: 6,
    kind: "counter",
    unit: "interceptions",
  },
  nukesBlocked: {
    name: "Most Nukes Blocked",
    set: 6,
    kind: "counter",
    unit: "interceptions",
  },
  // Politics stats
  timesElectedCongress: {
    name: "Most Times Elected to Congress",
    set: 7,
    kind: "counter",
    unit: "elections",
  },
  votesCasted: {
    name: "Most Votes Cast",
    set: 7,
    kind: "counter",
    unit: "votes",
  },
  newsPostings: {
    name: "Most News Postings",
    set: 7,
    kind: "counter",
    unit: "articles",
  },
  worldForumMotionsProposed: {
    name: "Most World Forum Motions Proposed",
    set: 7,
    kind: "counter",
    unit: "motions",
  },
  worldForumMotionsPassed: {
    name: "Most World Forum Motions Passed",
    set: 7,
    kind: "counter",
    unit: "motions",
  },
  worldForumMotionsFailed: {
    name: "Most World Forum Motions Failed",
    set: 7,
    kind: "counter",
    unit: "motions",
  },
  worldForumMotionsVoted: {
    name: "Most World Forum Votes Cast",
    set: 7,
    kind: "counter",
    unit: "votes",
  },
  colorForumMotionsProposed: {
    name: "Most Color Forum Motions Proposed",
    set: 7,
    kind: "counter",
    unit: "motions",
  },
  colorForumMotionsPassed: {
    name: "Most Color Forum Motions Passed",
    set: 7,
    kind: "counter",
    unit: "motions",
  },
  colorForumMotionsFailed: {
    name: "Most Color Forum Motions Failed",
    set: 7,
    kind: "counter",
    unit: "motions",
  },
  colorForumMotionsVoted: {
    name: "Most Color Forum Votes Cast",
    set: 7,
    kind: "counter",
    unit: "votes",
  },
  // Casino stats
  casinoTotalWinnings: {
    name: "Highest Casino Winnings",
    set: 8,
    kind: "peak",
    unit: "money",
  },
  casinoTotalLosings: {
    name: "Highest Casino Losses",
    set: 8,
    kind: "peak",
    unit: "money",
  },
  casinoBankruptcies: {
    name: "Most Casino Bankruptcies",
    set: 8,
    kind: "counter",
    unit: "bankruptcies",
  },
  casinoBlackjacks: {
    name: "Most Blackjacks",
    set: 8,
    kind: "counter",
    unit: "blackjacks",
  },
  casinoBlackjackDoubleDowns: {
    name: "Most Blackjack Double Downs",
    set: 8,
    kind: "counter",
    unit: "double downs",
  },
  casinoBlackjackSplits: {
    name: "Most Blackjack Splits",
    set: 8,
    kind: "counter",
    unit: "splits",
  },
  // Sports stats
  sportsTotalFans: {
    name: "Most Sports Fans",
    set: 9,
    kind: "peak",
    unit: "fans",
  },
  sportsPlayersDrafted: {
    name: "Most Players Drafted",
    set: 9,
    kind: "counter",
    unit: "players",
  },
  sportsTournamentWins: {
    name: "Most Sports Tournaments Won",
    set: 9,
    kind: "counter",
    unit: "tournaments",
  },
  sportsWorldTournamentWins: {
    name: "Most World Sports Tournaments Won",
    set: 9,
    kind: "counter",
    unit: "world tournaments",
  },
  // Wrestling stats
  wrestlersDrafted: {
    name: "Most Wrestlers Drafted",
    set: 10,
    kind: "counter",
    unit: "wrestlers",
  },
  fiveStarMatches: {
    name: "Most Five-Star Matches",
    set: 10,
    kind: "counter",
    unit: "matches",
  },
};
const periods = { week: "Weekly", month: "Monthly", year: "Yearly" };
const DAY = 86400000;
function calendar(period, at) {
  const date = new Date(at);
  const y = date.getUTCFullYear(),
    m = date.getUTCMonth();
  let start, end;
  if (period === "week") {
    const midnight = Date.UTC(y, m, date.getUTCDate());
    start = midnight - ((date.getUTCDay() + 6) % 7) * DAY;
    end = start + 7 * DAY;
  } else if (period === "month") {
    start = Date.UTC(y, m, 1);
    end = Date.UTC(y, m + 1, 1);
  } else if (period === "year") {
    start = Date.UTC(y, 0, 1);
    end = Date.UTC(y + 1, 0, 1);
  } else throw new Error("Unknown ranking period");
  return { start, end };
}
const values = (r) => ({
  strength: r.nation.militaryStrength,
  wins: r.nation.statistics.warsWon || 0,
  population: r.nation.population,
  treasury: r.nation.money,
  technology: r.nation.tech,
  research: r.player.statistics.researchCompleted,
  construction: r.player.statistics.buildingsConstructed,
  // The live claim action awards the player's counter.
  territories: r.player.statistics.territoriesClaimed,
  treaties: r.player.statistics.treatiesSigned,
  missileHits: r.nation.statistics.missileHits || 0,
  missileMisses: r.nation.statistics.missileMisses || 0,
  nukeHits: r.nation.statistics.nukeHits || 0,
  nukeMisses: r.nation.statistics.nukeMisses || 0,
  // War stats
  totalOutgoingWarDamage: r.nation.statistics.totalOutgoingWarDamage || 0,
  totalIncomingWarDamage: r.nation.statistics.totalIncomingWarDamage || 0,
  soldiersUsedInWars: r.nation.statistics.soldiersUsedInWars || 0,
  tanksUsedInWars: r.nation.statistics.tanksUsedInWars || 0,
  aircraftUsedInWars: r.nation.statistics.aircraftUsedInWars || 0,
  shipsUsedInWars: r.nation.statistics.shipsUsedInWars || 0,
  totalMissilesSent: r.nation.statistics.totalMissilesSent || 0,
  totalNukesSent: r.nation.statistics.totalNukesSent || 0,
  missilesBlocked: r.nation.statistics.missilesBlocked || 0,
  nukesBlocked: r.nation.statistics.nukesBlocked || 0,
  // Politics stats
  timesElectedCongress: r.nation.statistics.timesElectedCongress || 0,
  votesCasted: r.nation.statistics.votesCasted || 0,
  newsPostings: r.nation.statistics.newsPostings || 0,
  worldForumMotionsProposed: r.nation.statistics.worldForumMotionsProposed || 0,
  worldForumMotionsPassed: r.nation.statistics.worldForumMotionsPassed || 0,
  worldForumMotionsFailed: r.nation.statistics.worldForumMotionsFailed || 0,
  worldForumMotionsVoted: r.nation.statistics.worldForumMotionsVoted || 0,
  colorForumMotionsProposed: r.nation.statistics.colorForumMotionsProposed || 0,
  colorForumMotionsPassed: r.nation.statistics.colorForumMotionsPassed || 0,
  colorForumMotionsFailed: r.nation.statistics.colorForumMotionsFailed || 0,
  colorForumMotionsVoted: r.nation.statistics.colorForumMotionsVoted || 0,
  // Casino stats
  casinoTotalWinnings: r.nation.statistics.casinoTotalWinnings || 0,
  casinoTotalLosings: r.nation.statistics.casinoTotalLosings || 0,
  casinoBankruptcies: r.nation.statistics.casinoBankruptcies || 0,
  casinoBlackjacks: r.nation.statistics.casinoBlackjacks || 0,
  casinoBlackjackDoubleDowns: r.nation.statistics.casinoBlackjackDoubleDowns || 0,
  casinoBlackjackSplits: r.nation.statistics.casinoBlackjackSplits || 0,
  // Sports stats
  sportsTotalFans: r.nation.statistics.sportsTotalFans || 0,
  sportsPlayersDrafted: r.nation.statistics.sportsPlayersDrafted || 0,
  sportsTournamentWins: r.nation.statistics.sportsTournamentWins || 0,
  sportsWorldTournamentWins: r.nation.statistics.sportsWorldTournamentWins || 0,
  // Wrestling stats
  wrestlersDrafted: r.nation.statistics.wrestlersDrafted || 0,
  fiveStarMatches: r.nation.statistics.fiveStarMatches || 0,
});
const finite = (value) => (Number.isFinite(value) ? Math.max(0, value) : 0);
const map = (fn) =>
  Object.fromEntries(
    Object.entries(metrics).map(([key, def]) => [key, fn(key, def)]),
  );
function initial(r, at) {
  const last = map((key) => finite(values(r)[key]));
  return {
    since: at,
    last,
    total: { ...last },
    periods: Object.fromEntries(
      Object.keys(periods).map((period) => [
        period,
        {
          ...calendar(period, at),
          count: 0,
          sum: map(() => 0),
          best: map(() => 0),
          current: map((key, def) => (def.kind === "peak" ? last[key] : 0)),
        },
      ]),
    ),
  };
}
function ensure(world) {
  world.state.rankings ||= { version: 1, nations: {} };
  for (const [id, r] of world.rules)
    world.state.rankings.nations[id] ||= initial(r, world.state.lastProcessed);
}
function roll(entry, period, at) {
  const p = entry.periods[period];
  while (p.end <= at) {
    for (const key of Object.keys(metrics)) {
      p.sum[key] += p.current[key];
      p.best[key] = Math.max(p.best[key], p.current[key]);
    }
    p.count++;
    const next = calendar(period, p.end);
    Object.assign(p, next);
    p.current = map((key, def) => (def.kind === "peak" ? entry.last[key] : 0));
  }
}
function record(world, at) {
  // New nations begin at the action's timestamp, rather than a previous turn.
  world.state.rankings ||= { version: 1, nations: {} };
  for (const [id, r] of world.rules) {
    let entry = world.state.rankings.nations[id];
    if (!entry) {
      world.state.rankings.nations[id] = initial(r, at);
      continue;
    }
    const next = values(r);
    for (const period of Object.keys(periods)) roll(entry, period, at);
    for (const [key, def] of Object.entries(metrics)) {
      const value = finite(next[key]);
      const delta = Math.max(0, value - entry.last[key]);
      entry.total[key] = Math.max(entry.total[key], value);
      for (const p of Object.values(entry.periods))
        p.current[key] =
          def.kind === "peak"
            ? Math.max(p.current[key], value)
            : p.current[key] + delta;
      entry.last[key] = value;
    }
  }
}
function deadline(world) {
  return Math.min(
    Infinity,
    ...Object.values(world.state.rankings?.nations || {}).flatMap((e) =>
      Object.values(e.periods).map((p) => p.end),
    ),
  );
}
function view(world, requester) {
  const at = world.clock();
  const records = [];
  for (const [id, r] of world.rules) {
    // Honor the existing public-statistics preference, including aggregate history.
    if (!r.player.settings.privacy.showStatistics) continue;
    // Honor nation privacy settings - check if nation wants to show on leaderboards
    if (!r.nation.privacy?.showOnLeaderboards) continue;
    const entry = JSON.parse(JSON.stringify(world.state.rankings.nations[id]));
    if (!entry) continue;
    for (const period of Object.keys(periods)) roll(entry, period, at);
    records.push({
      id,
      name: r.nation.name,
      factionKey: r.nation.factionKey,
      since: entry.since,
      total: entry.total,
      // Elite cosmetics and public tenure for this ranked nation (Task 9.1, Req 7.7).
      // Served only while active or in grace (Req 7.3/7.4). Never contains
      // token, counter, or lifetimeSpend data (Req 10.2/10.3).
      eliteCosmetics: eliteEntry(world.state.accounts?.[id], at),
      periods: Object.fromEntries(
        Object.entries(entry.periods).map(([period, p]) => [
          period,
          {
            start: p.start,
            end: p.end,
            samples: p.count,
            current: p.current,
            average: p.count ? map((key) => p.sum[key] / p.count) : null,
            best: p.count ? p.best : null,
          },
        ]),
      ),
    });
  }
  return {
    asOf: at,
    nations: records,
    ownStatisticsPublic:
      world.nation(requester).player.settings.privacy.showStatistics,
  };
}
module.exports = { metrics, periods, calendar, ensure, record, deadline, view };
