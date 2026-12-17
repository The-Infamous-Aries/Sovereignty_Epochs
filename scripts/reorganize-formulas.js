/**
 * reorganize-formulas.js
 * Reads docs/Formulas.md, groups every section under a category heading,
 * renumbers the sections, remaps in-body section references (see-sN),
 * regenerates the Table of Contents with a link to every heading, and
 * writes the result back. Aborts without writing if anything in the file
 * is not accounted for by the plan below.
 * Run: node scripts/reorganize-formulas.js [--dry-run]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'docs', 'Formulas.md');
const DRY = process.argv.includes('--dry-run');
const DEST = DRY ? SRC + '.dry-run.md' : SRC;
const FOOTER_FALLBACK = '*Source: `docs/formulas-raw.md` — extracted directly from the game source files with no paraphrasing.*';

const PLAN = [
  '# Economy',
  'Starting Values',
  'Taxable Income & Tax Revenue',
  'Land, Infra & Tech Costs',
  'Sell-Back Rates',
  'Citizen Jobs — Income',
  'Citizen Jobs — Unemployment Rate',
  'World Bank — Tax Interest',
  'World Bank — Bill Interest',
  'World Bank — Interest Compounding',
  'Currency Exchange Rate Formula (Server)',
  'Currency Market — Offer Mechanics',
  'Trade & Aid Limits',

  '# Population & Society',
  'Population',
  'Citizen Age Groups & Taxability',
  'Literacy',
  'Pollution',
  'Disease',
  'Crime',
  'Happiness',
  'Environment',
  'Derived Modifiers',
  'Situation Events',

  '# Government, Religion & Edicts',
  'Governments — All Bonuses & Penalties',
  'Governments — Complete List (All 17)',
  'Religions — All Bonuses & Penalties',
  'Religions — Complete List (All 17)',
  'Government & Religion Cooldowns',
  'Edicts — All 16 Categories',
  'Edict Synergies',

  '# Buildings & Research',
  'Building Slot Capacity Rules',
  'Buildings — Improvements',
  'Buildings — Projects',
  'Buildings — Wonders',
  'Research System',

  '# Resources',
  'Resources — Mineral Raw Production',
  'Resources — Mineral Transition (Staging)',
  'Resources — Food & Water Production',
  'Food & Water Consumable Effects',

  '# Military & War',
  'Military Units — Costs & Stats',
  'Military Unit Effective Strength',
  'War — Energy System',
  'War Slots & Capacity',
  'Conventional Attack Damage Formula (Server)',
  'War — Loot',
  'War Loot Drop Rates (Keys & Chests from Battle)',
  'War — Units Destroyed',
  'War — Infra Damage',
  'War — Population Casualties',
  'Round Casualties Formula',
  'War Advantages System',
  'War User Statuses (In-Battle Bonuses)',
  'Counter-Mode (Defense Interception)',
  'Casus Belli Multipliers',
  'War Type Multipliers',
  'Peace Term Caps',
  'Treaty Obligations in War',
  'Missiles & Nukes',
  'Iron Curtain — Missile Interception',
  'Spy Operations — Intuition Costs',

  '# Map & Zones',
  'Map Zones',

  '# Player Progression',
  'Player XP & Leveling',
  'Player Skill Points',
  'Player Skills — All 16',
  'Full XP Source Table',

  '# Casino',
  'Casino — Blackjack',
  'Casino — Keno',
  'Casino — Scratch-Off Cards',
  'Casino — Sovereign Wheel',
  'World Lottery — Keno (In-Casino)',
  'World Lottery',
  "Gambler's Dice — Bet Types & Payouts",

  '# Sports & Wrestling',
  'Sports — Player Attributes & Progression',
  'Sports — Season Structure & Fan Gain Per Regular Game',
  'Wrestling — Match Grade & Fan Formula',

  '# Relics & Equipment',
  'Relics',
  'Equipment — Chest Opening & Rarity Tiers',

  '# Tokens & Premium',
  'Tokens (Premium Currency)',
  'Gold Streak (Subscription Reward)',
];

function fail(message) {
  console.error('ERROR: ' + message);
  console.error('Aborting: docs/Formulas.md was NOT modified.');
  process.exit(1);
}

function rstripBlanks(body) {
  const out = [...body];
  while (out.length && out[out.length - 1].trim() === '') out.pop();
  return out;
}

const GH_PUNCT = /[^\p{L}\p{N}_\s-]/gu;
function slugBase(text) {
  return text.toLowerCase().replace(GH_PUNCT, '').replace(/\s/g, '-');
}
class Slugger {
  constructor() { this.seen = new Set(); }
  slug(text) {
    const base = slugBase(text);
    let candidate = base;
    let n = 0;
    while (this.seen.has(candidate)) { n++; candidate = base + '-' + n; }
    this.seen.add(candidate);
    return candidate;
  }
}

const raw = fs.readFileSync(SRC, 'utf8').replace(/\r\n?/g, '\n');
const lines = raw.split('\n');

const preamble = [];
const sections = [];
let current = null;
let dropping = false;
let inFence = false;
let fenceMarker = null;
let contentIndex = 0;

for (const line of lines) {
  const fenceMatch = line.match(/^\s*(```+|~~~+)/);
  if (fenceMatch && (!inFence || fenceMatch[1].startsWith(fenceMarker))) {
    if (!inFence) { inFence = true; fenceMarker = fenceMatch[1].slice(0, 3); }
    else { inFence = false; fenceMarker = null; }
    if (dropping) fail(`code fence outside any section: ${JSON.stringify(line)}`);
    if (current) current.body.push(line); else preamble.push(line);
    continue;
  }
  if (!inFence && current && /^#\s+\S/.test(line)) {
    const prior = rstripBlanks(current.body);
    if (prior.length === 0 || prior[prior.length - 1].trim() === '---') {
      sections.push(current);
      current = null;
      dropping = true;
      continue;
    }
    fail(`unexpected H1 heading inside section "${current.title}": ${JSON.stringify(line)}`);
  }
  const heading = !inFence && line.match(/^##\s+(?:(\d+)\.\s+)?(\S.*?)\s*$/);
  if (heading) {
    dropping = false;
    if (current) sections.push(current);
    const title = heading[2].trim();
    const isToc = title === 'Table of Contents';
    current = {
      title,
      oldNum: heading[1] ? parseInt(heading[1], 10) : null,
      refNum: isToc ? null : (++contentIndex),
      body: [],
    };
  } else if (current) {
    current.body.push(line);
  } else if (dropping) {
    if (line.trim() !== '') fail(`content outside any section (after a category heading): ${JSON.stringify(line)}`);
  } else {
    preamble.push(line);
  }
}
if (current) sections.push(current);
if (inFence) fail('unterminated code fence in docs/Formulas.md');

const tocSections = sections.filter(s => s.title === 'Table of Contents');
if (tocSections.length > 1) fail('more than one Table of Contents section found');
for (const s of sections) {
  if (s.oldNum !== null && s.refNum !== null && s.oldNum !== s.refNum) {
    fail(`section "${s.title}" is numbered ${s.oldNum} but is section ${s.refNum} in file order`);
  }
  if (s.title.includes('[') || s.title.includes(']')) fail(`section title contains brackets, cannot link safely: "${s.title}"`);
}
if (tocSections.length === 1) {
  for (const line of tocSections[0].body) {
    if (line.trim() === '') continue;
    const ok = /^\s*([-*+]|\d+\.)\s/.test(line) || /^\*\*.+\*\*$/.test(line.trim()) || line.trim() === '---';
    if (!ok) fail(`Table of Contents contains a line that is not a TOC entry and would be lost on regeneration: ${JSON.stringify(line)}`);
  }
}

let footerLine = null;
for (const s of sections) {
  const body = rstripBlanks(s.body);
  const last = body[body.length - 1];
  if (last && /^\*Source: .*formulas-raw\.md.*\*$/.test(last.trim())) {
    let sep = body.length - 2;
    while (sep >= 0 && body[sep].trim() === '') sep--;
    if (sep < 0 || body[sep].trim() !== '---') fail(`source footer in "${s.title}" is not preceded by a --- separator`);
    if (footerLine && footerLine !== last.trim()) fail('conflicting source footers found in different sections');
    footerLine = last.trim();
    s.body = rstripBlanks(body.slice(0, sep));
  } else {
    s.body = body;
  }
  let subInFence = false;
  s.sub = [];
  for (const line of s.body) {
    if (/^\s*(```+|~~~+)/.test(line)) { subInFence = !subInFence; continue; }
    if (subInFence) continue;
    const sub = line.match(/^(#{3,})\s+(\S.*?)\s*$/);
    if (sub) {
      if (sub[2].includes('[') || sub[2].includes(']')) fail(`subsection title contains brackets, cannot link safely: "${sub[2]}"`);
      s.sub.push({ level: sub[1].length, title: sub[2].trim() });
    }
  }
}
if (!footerLine) footerLine = FOOTER_FALLBACK;

const byTitle = new Map();
for (const s of sections) {
  if (s.title === 'Table of Contents') continue;
  if (byTitle.has(s.title)) fail(`duplicate section title: "${s.title}"`);
  byTitle.set(s.title, s);
}

const planSections = PLAN.filter(item => !item.startsWith('#'));
if (new Set(planSections).size !== planSections.length) fail('PLAN contains a duplicate section');
const missing = planSections.filter(t => !byTitle.has(t));
if (missing.length) fail('PLAN sections not found in file:\n  ' + missing.join('\n  '));
const unplaced = [...byTitle.keys()].filter(t => !planSections.includes(t));
if (unplaced.length) fail('file sections not placed in PLAN (refusing to drop them):\n  ' + unplaced.join('\n  '));

const newNumByTitle = new Map();
const newNumByRef = new Map();
let counter = 0;
for (const item of PLAN) {
  if (item.startsWith('#')) continue;
  counter++;
  newNumByTitle.set(item, counter);
  newNumByRef.set(byTitle.get(item).refNum, counter);
}

let refsRemapped = 0;
for (const s of sections) {
  if (s.title === 'Table of Contents') continue;
  s.body = s.body.map(line => {
    return line.replace(/§(\d+)/g, (m, n) => {
      const target = newNumByRef.get(parseInt(n, 10));
      if (target === undefined) fail(`unknown section reference ${m} in "${s.title}"`);
      if (target !== parseInt(n, 10)) refsRemapped++;
      return '§' + target;
    });
  });
}

const slugger = new Slugger();
let preInFence = false;
for (const line of preamble) {
  if (/^\s*(```+|~~~+)/.test(line)) { preInFence = !preInFence; continue; }
  const h = !preInFence && line.match(/^#{1,6}\s+(\S.*?)\s*$/);
  if (h) slugger.slug(h[1].trim());
}
slugger.slug('Table of Contents');

const tocLines = [];
const parts = [rstripBlanks(preamble).join('\n')];
let sectionCount = 0;
let categoryCount = 0;
let subsectionCount = 0;

for (const item of PLAN) {
  if (item.startsWith('#')) {
    const catTitle = item.replace(/^#+\s*/, '').trim();
    categoryCount++;
    tocLines.push(`- [${catTitle}](#${slugger.slug(catTitle)})`);
    parts.push(`# ${catTitle}`);
  } else {
    const sec = byTitle.get(item);
    const num = newNumByTitle.get(item);
    sectionCount++;
    const headingText = `${num}. ${item}`;
    tocLines.push(`${'  '}- [${headingText}](#${slugger.slug(headingText)})`);
    for (const sub of sec.sub) {
      subsectionCount++;
      tocLines.push(`${' '.repeat(2 * (sub.level - 1))}- [${sub.title}](#${slugger.slug(sub.title)})`);
    }
    const bodyText = sec.body.join('\n');
    parts.push(`## ${headingText}` + (bodyText ? '\n' + bodyText : ''));
  }
}

parts.splice(1, 0, '## Table of Contents\n\n' + tocLines.join('\n') + '\n\n---');

const core = parts.join('\n\n');
const endsWithSep = core.trimEnd().endsWith('---');
const output = core + (endsWithSep ? '\n\n' : '\n\n---\n\n') + footerLine + '\n';

fs.writeFileSync(DEST, output, 'utf8');
console.log(`Wrote ${DRY ? 'docs/Formulas.md.dry-run.md (dry run)' : 'docs/Formulas.md'}`);
console.log(`  Categories        : ${categoryCount}`);
console.log(`  Sections placed   : ${sectionCount}/${byTitle.size}`);
console.log(`  Subsections in TOC: ${subsectionCount}`);
console.log(`  Section refs remapped (§old → §new): ${refsRemapped}`);
console.log(`  Lines             : ${output.split('\n').length}`);
console.log(`  Size              : ${(Buffer.byteLength(output, 'utf8') / 1024).toFixed(1)} KB`);
