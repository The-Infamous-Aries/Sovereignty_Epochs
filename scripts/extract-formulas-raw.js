/**
 * extract-formulas-raw.js
 *
 * Dumps the full content of every file that contains actual gameplay formulas
 * into docs/formulas-raw.md, separated by clear headers.
 *
 * Run from the project root:
 *   node scripts/extract-formulas-raw.js
 *
 * Files included are the definitive truth sources for every player-facing
 * formula in the game. No interpretation is done here — the raw code is
 * copied exactly so the final Formulas.md can be written from real values.
 */

const fs   = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT  = path.join(ROOT, 'docs', 'formulas-raw.md');

// ─── Files that contain gameplay formulas ────────────────────────────────────
// Ordered by system. Add new files here if formulas are added elsewhere.
const FILES = [

  // ── Core config (starting values, formula constants) ──────────────────────
  'core/config.js',

  // ── Nation entity (formula comments at top, serialize shape) ──────────────
  'entities/Nation.js',

  // ── Player entity (XP curve, skill defs, skill cost table, legendary) ─────
  'entities/Player.js',

  // ── MilitaryUnit entity (unit costs, maintenance, effective strength) ──────
  'entities/MilitaryUnit.js',

  // ── Nation system (population, economy, taxableIncome, taxRevenue,
  //    land/infra/tech costs, happiness, pollution, disease, crime,
  //    environment, derived modifiers, sell-back rates) ──────────────────────
  'systems/nation-system.js',

  // ── Nation stats calculator (same formulas, canonical implementation) ──────
  'systems/Nation/nation-stats-calculator.js',

  // ── Economy system (currency conversion, transfer fee, market offers) ──────
  'systems/Nation/economy-system.js',

  // ── Citizen job system (income tiers, income modifier, unemployment rate,
  //    job demand cap, tax collection from citizens) ─────────────────────────
  'systems/Population/citizen-job-system.js',

  // ── Population system (age groups, birth/death rates, density effects,
  //    migration, military penalty threshold) ────────────────────────────────
  'systems/Population/population-system.js',

  // ── War system (unit weights, effective strength calc, counter-mode,
  //    energy costs, missile/nuke costs & damage, spy op costs) ──────────────
  'systems/War/war-system.js',

  // ── War terms system (casus belli multipliers, war type multipliers,
  //    loot formula, infra destruction, unit destruction, population
  //    casualties, peace term caps, cash/tech/land reparation formulas) ──────
  'systems/War/war-terms-system.js',

  // ── Resource system (raw production, stack bonuses, transition slots,
  //    stage multipliers, food/water production rate, food/water type
  //    effects table, World Bank pricing / tax rate formula) ──────────────────
  'systems/Resource/resource-system.js',

  // ── World bank system (loan limit, tax interest rate, bill interest rate,
  //    compounding thresholds & intervals, global rise multiplier,
  //    currency tax rate) ──────────────────────────────────────────────────────
  'systems/World/world-bank-system.js',

  // ── World lottery system (ticket cost, prize tier payouts, jackpot restart,
  //    rate impact multiplier range) ──────────────────────────────────────────
  'systems/World/world-lottery-system.js',

  // ── XP goals system (all XP source baseXP + levelScaling + maxPerDay,
  //    goal templates) ─────────────────────────────────────────────────────────
  'systems/XP/xp-goals-system.js',

  // ── Improvements system (improvement effects: what each improvement does,
  //    costs, upkeep) ──────────────────────────────────────────────────────────
  'systems/Nation/improvements-system.js',

  // ── Projects system (project effects, costs, upkeep) ─────────────────────
  'systems/Nation/projects-system.js',

  // ── Wonders system (wonder effects, costs, upkeep) ────────────────────────
  'systems/Nation/wonders-system.js',

  // ── Government system (happiness bonuses, military bonuses per gov type) ──
  'systems/Nation/government-system.js',

  // ── Religion system (happiness bonuses per religion) ──────────────────────
  'systems/Nation/religion-system.js',

  // ── Research system (tech costs, research progress formula) ───────────────
  'systems/Nation/research-system.js',

  // ── Edict system (edict effects, unlock costs, synergy bonuses) ───────────
  'systems/Nation/edict-system.js',

  // ── Relics system (relic boost values) ────────────────────────────────────
  'systems/Resource/relics-system.js',

  // ── Sports system (match formula, fan growth, contract costs,
  //    stadium upgrade effects) ──────────────────────────────────────────────
  'systems/Sports/sports-system.js',

  // ── Team player system (player stat formulas, training costs,
  //    injury rates, contract pricing) ───────────────────────────────────────
  'systems/Sports/team-player-system.js',

  // ── Wrestling system (match scoring, promo formulas) ──────────────────────
  'systems/Sports/wrestling-system.js',

  // ── Casino / gambling systems ─────────────────────────────────────────────
  'systems/Casino/casino-system.js',
  'systems/Casino/cards/blackjack-system.js',
  'systems/Casino/dice/gambler-dice-system.js',
  'systems/Casino/keno-system.js',
  'systems/Casino/scratch-off-system.js',
  'systems/Casino/sovereign-wheel-system.js',

  // ── World zones / zone modifiers (zone production bonuses) ───────────────
  'server/world-zone-modifiers.js',
  'server/world-zones.js',

  // ── Server-side war resolution (resolveCounterMode, attack handler) ───────
  'server/world-war.js',

  // ── Server-side nation turn (land/infra/tech purchase handlers,
  //    tax collection, bill payment) ──────────────────────────────────────────
  'server/world-nation.js',

  // ── Server-side building (cost checks, upkeep deduction) ─────────────────
  'server/world-building.js',

  // ── Server-side military (buy costs, cap checks) ──────────────────────────
  'server/world-military.js',

  // ── Server-side currency (rate computation, dominance) ───────────────────
  'server/world-currency.js',

  // ── Server-side lottery (pool accumulation, ticket processing) ───────────
  'server/world-lottery.js',

  // ── Server-side research (progress ticks, completion) ────────────────────
  'server/world-research.js',

  // ── Trade & Aid (trade ratio formulas, aid limits) ────────────────────────
  'systems/Resource/trade-aid-system.js',

  // ── Market system (offer pricing, escrow) ─────────────────────────────────
  'systems/Market/market-system.js',

  // ── Equipment loot system (chest/key drop rates, item stat ranges) ────────
  'systems/Equipment/equipment-loot-system.js',
];

// ─── Build the output ────────────────────────────────────────────────────────

if (!fs.existsSync(path.join(ROOT, 'docs'))) {
  fs.mkdirSync(path.join(ROOT, 'docs'));
}

const lines = [];
lines.push('# Formulas Raw Dump');
lines.push('');
lines.push('Auto-generated by `scripts/extract-formulas-raw.js`.');
lines.push('This file contains the **exact source code** of every file that holds');
lines.push('gameplay formulas. Use it as the ground truth when writing Formulas.md.');
lines.push('');
lines.push('---');
lines.push('');

let found = 0;
let missing = 0;

for (const rel of FILES) {
  const abs = path.join(ROOT, rel);
  lines.push(`## ${rel}`);
  lines.push('');

  if (!fs.existsSync(abs)) {
    lines.push(`> ⚠️  FILE NOT FOUND: \`${rel}\``);
    lines.push('');
    missing++;
    continue;
  }

  const content = fs.readFileSync(abs, 'utf8');
  const ext = path.extname(rel).slice(1) || 'js';
  lines.push('```' + ext);
  lines.push(content);
  lines.push('```');
  lines.push('');
  found++;
}

lines.push('---');
lines.push('');
lines.push(`*${found} files included, ${missing} not found.*`);

fs.writeFileSync(OUT, lines.join('\n'), 'utf8');

const bytes = fs.statSync(OUT).size;
console.log(`\nWrote docs/formulas-raw.md`);
console.log(`  Files included : ${found}`);
console.log(`  Files missing  : ${missing}`);
console.log(`  Output size    : ${(bytes / 1024 / 1024).toFixed(2)} MB`);
