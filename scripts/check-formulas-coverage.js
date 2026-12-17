/**
 * check-formulas-coverage.js
 * Compares docs/formulas-raw.md (verbatim source dump, 44 files) against
 * docs/Formulas.md (78 player-facing sections) and reports what may be
 * missing, so a human can decide what players need to know:
 *
 *   A. Per raw source file: how much of it Formulas.md appears to cover
 *      (worst first). Coverage is measured by named functions, named
 *      constants, and formula-bearing lines found in the mapped section(s).
 *   B. Raw files with no mapped Formulas section (plus an auto-suggested
 *      best-matching section based on name overlap).
 *   C. Per Formulas section with gaps: missing formula-like functions,
 *      missing named constants, and candidate missing formula lines
 *      (these may already be paraphrased in prose/tables - verify by eye).
 *   D. Formulas sections that map to no raw source file.
 *
 * The raw-file -> Formulas-section MAP below is curated by hand. Add to it
 * when sections are written; anything unmapped is reported in section B.
 *
 * Run: node scripts/check-formulas-coverage.js [--out <path>] [--max-lines <n>]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const RAW_PATH = path.join(ROOT, 'docs', 'formulas-raw.md');
const FORMULAS_PATH = path.join(ROOT, 'docs', 'Formulas.md');

const args = process.argv.slice(2);
let outPath = null;
let maxLines = 20;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') outPath = args[++i];
  else if (args[i] === '--max-lines') maxLines = parseInt(args[++i], 10) || 20;
  else { console.error('Unknown argument: ' + args[i]); process.exit(1); }
}

const MAP = {
  'core/config.js': ['Starting Values', 'Population', 'Taxable Income & Tax Revenue', 'Land, Infra & Tech Costs', 'Player Skills — All 16'],
  'entities/Nation.js': ['Starting Values', 'Population', 'Treaty Obligations in War', 'Government & Religion Cooldowns'],
  'entities/Player.js': ['Player XP & Leveling', 'Player Skill Points', 'Player Skills — All 16', 'Full XP Source Table'],
  'entities/MilitaryUnit.js': ['Military Units — Costs & Stats', 'Military Unit Effective Strength'],
  'systems/nation-system.js': ['Population', 'Taxable Income & Tax Revenue', 'Sell-Back Rates', 'Literacy', 'Pollution', 'Disease', 'Crime', 'Happiness', 'Environment', 'Derived Modifiers'],
  'systems/Nation/nation-stats-calculator.js': ['Literacy', 'Pollution', 'Disease', 'Crime', 'Happiness', 'Environment', 'Derived Modifiers', 'Military Units — Costs & Stats'],
  'systems/Nation/economy-system.js': ['Currency Market — Offer Mechanics', 'Trade & Aid Limits'],
  'systems/Population/citizen-job-system.js': ['Citizen Jobs — Income', 'Citizen Jobs — Unemployment Rate', 'Taxable Income & Tax Revenue'],
  'systems/Population/population-system.js': ['Population', 'Citizen Age Groups & Taxability', 'Situation Events', 'Literacy'],
  'systems/War/war-system.js': ['War — Energy System', 'War Slots & Capacity', 'War Advantages System', 'War User Statuses (In-Battle Bonuses)', 'Counter-Mode (Defense Interception)', 'Missiles & Nukes', 'Spy Operations — Intuition Costs', 'Iron Curtain — Missile Interception'],
  'systems/War/war-terms-system.js': ['Casus Belli Multipliers', 'War Type Multipliers', 'War — Loot', 'War — Units Destroyed', 'War — Infra Damage', 'War — Population Casualties', 'Peace Term Caps', 'Treaty Obligations in War'],
  'systems/Resource/resource-system.js': ['Resources — Mineral Raw Production', 'Resources — Mineral Transition (Staging)', 'Resources — Food & Water Production', 'Food & Water Consumable Effects', 'World Bank — Tax Interest'],
  'systems/World/world-bank-system.js': ['World Bank — Tax Interest', 'World Bank — Bill Interest', 'World Bank — Interest Compounding'],
  'systems/World/world-lottery-system.js': ['World Lottery'],
  'systems/XP/xp-goals-system.js': ['Full XP Source Table', 'Player XP & Leveling'],
  'systems/Nation/improvements-system.js': ['Buildings — Improvements', 'Edict Synergies'],
  'systems/Nation/projects-system.js': ['Buildings — Projects', 'Missiles & Nukes'],
  'systems/Nation/wonders-system.js': ['Buildings — Wonders'],
  'systems/Nation/government-system.js': ['Governments — All Bonuses & Penalties', 'Governments — Complete List (All 17)'],
  'systems/Nation/religion-system.js': ['Religions — All Bonuses & Penalties', 'Religions — Complete List (All 17)'],
  'systems/Nation/research-system.js': ['Research System'],
  'systems/Nation/edict-system.js': ['Edicts — All 16 Categories', 'Edict Synergies', 'Government & Religion Cooldowns'],
  'systems/Resource/relics-system.js': ['Relics'],
  'systems/Sports/sports-system.js': ['Sports — Season Structure & Fan Gain Per Regular Game'],
  'systems/Sports/team-player-system.js': ['Sports — Player Attributes & Progression'],
  'systems/Sports/wrestling-system.js': ['Wrestling — Match Grade & Fan Formula'],
  'systems/Casino/casino-system.js': ['Casino — Sovereign Wheel'],
  'systems/Casino/cards/blackjack-system.js': ['Casino — Blackjack'],
  'systems/Casino/dice/gambler-dice-system.js': ["Gambler's Dice — Bet Types & Payouts"],
  'systems/Casino/keno-system.js': ['Casino — Keno', 'World Lottery — Keno (In-Casino)'],
  'systems/Casino/scratch-off-system.js': ['Casino — Scratch-Off Cards'],
  'systems/Casino/sovereign-wheel-system.js': ['Casino — Sovereign Wheel'],
  'server/world-zone-modifiers.js': ['Map Zones'],
  'server/world-zones.js': ['Map Zones'],
  'server/world-war.js': ['Conventional Attack Damage Formula (Server)', 'Round Casualties Formula', 'Counter-Mode (Defense Interception)'],
  'server/world-nation.js': ['Situation Events', 'Government & Religion Cooldowns'],
  'server/world-building.js': ['Building Slot Capacity Rules', 'Sell-Back Rates'],
  'server/world-military.js': ['Military Units — Costs & Stats', 'Round Casualties Formula', 'War Loot Drop Rates (Keys & Chests from Battle)'],
  'server/world-currency.js': ['Currency Exchange Rate Formula (Server)', 'World Bank — Tax Interest', 'World Bank — Bill Interest', 'World Bank — Interest Compounding'],
  'server/world-lottery.js': ['World Lottery'],
  'server/world-research.js': ['Research System', 'Player Skill Points'],
  'systems/Resource/trade-aid-system.js': ['Trade & Aid Limits'],
  'systems/Market/market-system.js': ['Tokens (Premium Currency)', 'Gold Streak (Subscription Reward)', 'Government & Religion Cooldowns'],
  'systems/Equipment/equipment-loot-system.js': ['Equipment — Chest Opening & Rarity Tiers', 'War Loot Drop Rates (Keys & Chests from Battle)'],
};

const FN_IGNORE = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'typeof', 'new', 'else', 'do', 'in', 'of', 'await', 'yield', 'throw', 'delete', 'void', 'instanceof', 'setTimeout', 'setInterval', 'parseInt', 'parseFloat', '_generateId', 'generateId']);
const FORMULA_FN = /calc|compute|roll|chance|rate|cost|price|damage|bonus|payout|odds|weight|score|grade|award|income|tax|loot|drop|spawn|decay|threshold|limit|factor|modifier|multiplier|penalty|reward|prize/i;

function fail(msg) { console.error('ERROR: ' + msg); process.exit(1); }
if (!fs.existsSync(RAW_PATH)) fail('docs/formulas-raw.md not found (run scripts/extract-formulas-raw.js first)');
if (!fs.existsSync(FORMULAS_PATH)) fail('docs/Formulas.md not found');

function parseRaw() {
  const lines = fs.readFileSync(RAW_PATH, 'utf8').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let cur = null;
  lines.forEach((line, idx) => {
    const m = line.match(/^## (\S+)$/);
    if (m) { if (cur) blocks.push(cur); cur = { file: m[1], startLine: idx + 1, lines: [] }; return; }
    if (cur) cur.lines.push({ n: idx + 1, text: line });
  });
  if (cur) blocks.push(cur);
  for (const b of blocks) {
    b.code = b.lines.filter(x => x.text.trim() !== '```js' && x.text.trim() !== '```' && !x.text.startsWith('>'));
  }
  return blocks;
}

function parseFormulas() {
  const lines = fs.readFileSync(FORMULAS_PATH, 'utf8').replace(/\r\n?/g, '\n').split('\n');
  const sections = [];
  let cur = null;
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const m = !inFence && line.match(/^##\s+(?:(\d+)\.\s+)?(\S.*?)\s*$/);
    if (m) {
      if (cur) sections.push(cur);
      cur = { num: m[1] ? parseInt(m[1], 10) : null, title: m[2].trim(), body: [] };
    } else if (cur) cur.body.push(line);
  }
  if (cur) sections.push(cur);
  return sections.filter(s => s.title !== 'Table of Contents');
}

function stripStrings(s) {
  return s.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
}

function extractFacts(block) {
  const fns = new Map();
  const consts = new Map();
  const sigLines = [];
  let inBlockComment = false;
  for (const { n, text } of block.code) {
    const trimmed = text.trim();
    if (inBlockComment) { if (trimmed.includes('*/')) inBlockComment = false; continue; }
    if (trimmed.startsWith('/*')) { if (!trimmed.includes('*/')) inBlockComment = true; continue; }
    if (trimmed.startsWith('//')) continue;
    const noStr = stripStrings(text);
    let m;
    if ((m = noStr.match(/function\s+([A-Za-z_$][\w$]*)\s*\(/))) { if (!FN_IGNORE.has(m[1])) fns.set(m[1], n); }
    if ((m = noStr.match(/^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\s*\(/))) fns.set(m[1], n);
    if ((m = noStr.match(/^\s*([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?function\s*\(/)) && !FN_IGNORE.has(m[1])) fns.set(m[1], n);
    if ((m = noStr.match(/^\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/)) && !FN_IGNORE.has(m[1]) && m[1] !== 'constructor') fns.set(m[1], n);
    const constRe = /(?:const|let|var)\s+([A-Z][A-Z0-9_]{2,})\s*=\s*([^\n;]*)/g;
    while ((m = constRe.exec(text))) consts.set(m[1], { line: n, value: m[2].trim().slice(0, 60) });
    const keyRe = /^\s*([A-Z][A-Z0-9_]{2,})\s*:\s*([^\n,;}]+)/g;
    while ((m = keyRe.exec(text))) if (!consts.has(m[1])) consts.set(m[1], { line: n, value: m[2].trim().slice(0, 60) });
    const assignRe = /^\s*([A-Z][A-Z0-9_]{2,})\s*=\s*([^\n;]*)/;
    if ((m = text.match(assignRe)) && !consts.has(m[1])) consts.set(m[1], { line: n, value: m[2].trim().slice(0, 60) });

    for (const [cname, cv] of [...consts.entries()]) {
      const val = cv.value.trim();
      if (/^[[{]/.test(val)) { consts.delete(cname); continue; }
      if (/assets\/|\.png/.test(val)) { consts.delete(cname); continue; }
      const strM = val.match(/^'([^']*)'|^"([^"]*)"/);
      if (strM && (strM[1] || strM[2]) === cname.toLowerCase()) { consts.delete(cname); continue; }
      if (/^[A-Za-z_$][\w$]*$/.test(val)) { consts.delete(cname); continue; }
    }

    const noComment = text.split('//')[0];
    const t = noComment.trim();
    const isAssign = /(?<![=!<>+\-*\/%])=(?![=>])|[+\-*\/%]=/.test(t);
    const isReturn = /^return\b/.test(t);
    if (t.length >= 12 && /\d/.test(t) && (isAssign || isReturn) && (/[*\/+%]|Math\.|\d\s*-\s*[A-Za-z_$(\[]|[A-Za-z_$][\w$]*\s*-\s*\d/.test(t))
      && !/^(if|for|while|else|switch|catch)\b/.test(t)
      && !/require\(|module\.exports|console\.|document\.|querySelector|room\.|socket|\.emit\(|\.push\(|\.splice\(|forEach\(|addEventListener|setTimeout\(|setInterval\(|assets\/|\.png|statistics\.|randomInt\(|Date\.now|ok:\s*false|\(\w+(\[[^\]]+\])?\s*\|\|\s*0\)\s*\+\s*1/.test(t)) {
      sigLines.push({ n, text: t.slice(0, 160) });
    }
  }
  return { fns, consts, sigLines };
}

function normalizeForMatch(s) {
  return s
    .replace(/[×✕]/g, '*')
    .replace(/÷/g, '/')
    .replace(/(\d)[_,](?=\d)/g, '$1')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function sigVariants(lineText) {
  let t = lineText.trim();
  t = t.replace(/^(?:const|let|var)\s+/, '');
  t = t.replace(/this\.\w+\s*=/g, (mm) => { const name = mm.match(/this\.(\w+)/)[1]; return name + '='; });
  t = t.replace(/;$/, '');
  const full = normalizeForMatch(t);
  const eq = t.indexOf('=');
  const rhs = eq >= 0 ? normalizeForMatch(t.slice(eq + 1)) : full;
  const undotted = normalizeForMatch(t.replace(/[A-Za-z_$][\w$]*\./g, ''));
  const undottedRhs = eq >= 0 ? normalizeForMatch(t.slice(eq + 1).replace(/[A-Za-z_$][\w$]*\./g, '')) : undotted;
  return [full, rhs, undottedRhs, undotted].filter(x => x.length >= 8);
}

function wordIn(name, text) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^A-Za-z0-9_$])' + esc + '([^A-Za-z0-9_$]|$)').test(text);
}

const GENERIC_WORDS = new Set(['calculate', 'get', 'set', 'apply', 'update', 'handle', 'process', 'compute', 'the', 'per', 'for', 'and', 'with', 'from', 'is', 'are']);
function nameWords(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/_+/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(w => w.length > 2 && !GENERIC_WORDS.has(w));
}
function wordPresent(w, lowerText) {
  return wordIn(w, lowerText) || (w.length >= 4 && lowerText.includes(w));
}
function paraphraseCovered(name, text) {
  const ws = nameWords(name);
  const lower = text.toLowerCase();
  if (!ws.length) return false;
  const present = ws.filter(w => wordPresent(w, lower)).length;
  return present >= Math.max(1, Math.ceil(ws.length * 0.6));
}
function stripDigitCommas(s) {
  return s.replace(/(\d),(\d)/g, '$1$2');
}
function numVariants(num) {
  const v = parseFloat(num);
  const out = [num];
  const fmt = x => String(Math.round(x * 100000) / 100000);
  if (v > 0 && v < 1) out.push(fmt(v * 100));
  if (v >= 10 && Number.isInteger(v)) out.push(fmt(v / 100));
  return out;
}
function numIn(num, textNoCommas) {
  for (const cand of numVariants(num)) {
    const esc = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp('(^|[^0-9.])' + esc + '([^0-9.]|$)').test(textNoCommas)) return true;
    if (cand !== num && new RegExp('(^|[^0-9.])' + esc + '\\s*%').test(textNoCommas)) return true;
  }
  return false;
}
function constValueCovered(value, textNoCommas, textLower) {
  if (!value) return false;
  const numMatch = String(value).match(/-?\d[\d_,]*(\.\d+)?/);
  if (numMatch) {
    const num = numMatch[0].replace(/[_,]/g, '');
    const digits = num.replace(/[^0-9]/g, '');
    if ((digits.length >= 3 || num.includes('.')) && numIn(num, textNoCommas)) return true;
  }
  const strMatch = String(value).match(/'([^']{4,})'|"([^"]{4,})"/);
  if (strMatch) {
    const str = (strMatch[1] || strMatch[2]).toLowerCase();
    if (textLower.includes(str)) return true;
  }
  return false;
}

const LINE_IGNORE_WORDS = new Set(['const', 'let', 'var', 'this', 'return', 'math', 'floor', 'ceil', 'round', 'min', 'max', 'abs', 'undefined', 'null', 'true', 'false', 'length', 'push', 'name', 'value', 'type', 'data', 'result', 'index', 'count', 'total']);
function lineTokens(text) {
  const nums = [...new Set((text.match(/-?\d[\d_,]*(\.\d+)?/g) || []).map(x => x.replace(/[_,]/g, '')))];
  const words = new Set();
  for (const id of text.match(/[A-Za-z_$][\w$]*/g) || []) {
    for (const w of nameWords(id)) if (!LINE_IGNORE_WORDS.has(w)) words.add(w);
  }
  return { nums, words: [...words] };
}
function represented(lineText, text, textNoCommas, textNorm) {
  if (sigVariants(lineText).some(v => textNorm.includes(v))) return true;
  const { nums, words } = lineTokens(lineText);
  if (!nums.length) return false;
  if (!nums.every(nm => numIn(nm, textNoCommas))) return false;
  if (!words.length) return true;
  const lower = text.toLowerCase();
  const present = words.filter(w => wordPresent(w, lower)).length;
  return present >= Math.max(1, Math.ceil(words.length * 0.34));
}

const rawBlocks = parseRaw();
const sections = parseFormulas();
const secByTitle = new Map(sections.map(s => [s.title, s]));
const wholeFormulas = fs.readFileSync(FORMULAS_PATH, 'utf8').replace(/\r\n?/g, '\n');
const wholeNorm = normalizeForMatch(wholeFormulas);
const wholeNoCommas = stripDigitCommas(wholeFormulas);
const wholeLower = wholeFormulas.toLowerCase();

for (const [file, titles] of Object.entries(MAP)) {
  for (const t of titles) if (!secByTitle.has(t)) fail(`MAP entry "${file}" points at unknown Formulas section "${t}"`);
}
const rawFiles = new Set(rawBlocks.map(b => b.file));
for (const file of Object.keys(MAP)) if (!rawFiles.has(file)) fail(`MAP entry "${file}" is not present in formulas-raw.md`);

const fileInfo = new Map();
const totals = { fns: 0, fnMissing: 0, fnMissingFormula: 0, consts: 0, constMissing: 0, sig: 0, sigMissing: 0 };
for (const block of rawBlocks) {
  const facts = extractFacts(block);
  const titles = MAP[block.file] || [];
  const mappedText = titles.map(t => secByTitle.get(t).title + '\n' + secByTitle.get(t).body.join('\n')).join('\n');
  const mappedNorm = normalizeForMatch(mappedText);
  const hasMapping = titles.length > 0;

  const fnList = [...facts.fns.entries()].map(([name, line]) => ({
    name, line,
    inSection: hasMapping && wordIn(name, mappedText),
    inDoc: wordIn(name, wholeFormulas),
    paraCovered: hasMapping && paraphraseCovered(name, mappedText),
  }));
  const constList = [...facts.consts.entries()].map(([name, v]) => ({
    name, line: v.line, value: v.value,
    inSection: hasMapping && wordIn(name, mappedText),
    inDoc: wordIn(name, wholeFormulas),
    coveredByValue: constValueCovered(v.value, hasMapping ? stripDigitCommas(mappedText) : wholeNoCommas, hasMapping ? mappedText.toLowerCase() : wholeLower)
      || constValueCovered(v.value, wholeNoCommas, wholeLower),
  }));
  const mappedNoCommas = stripDigitCommas(mappedText);
  const sigList = facts.sigLines.map(s => ({
    ...s,
    inSection: hasMapping && represented(s.text, mappedText, mappedNoCommas, mappedNorm),
    inDoc: represented(s.text, wholeFormulas, wholeNoCommas, wholeNorm),
  }));

  let bestSuggestion = null;
  if (!hasMapping) {
    let best = 0;
    for (const sec of sections) {
      const text = sec.title + '\n' + sec.body.join('\n');
      let score = 0;
      for (const f of fnList) if (wordIn(f.name, text)) score++;
      for (const c of constList) if (wordIn(c.name, text)) score++;
      if (score > best) { best = score; bestSuggestion = { title: sec.title, score }; }
    }
  }

  const info = {
    file: block.file, titles, hasMapping, facts, fnList, constList, sigList, bestSuggestion,
    fnMissing: fnList.filter(f => !f.inDoc && !f.paraCovered),
    fnMissingFormula: fnList.filter(f => !f.inDoc && !f.paraCovered && FORMULA_FN.test(f.name)),
    constMissing: constList.filter(c => !c.inDoc && !c.coveredByValue && !paraphraseCovered(c.name, mappedText)),
    sigMissing: sigList.filter(s => !s.inDoc),
    banner: '',
  };
  const bannerLine = block.code.map(x => x.text.trim()).find(x => x.startsWith('*') && x.length > 5 && !x.startsWith('*/'));
  if (bannerLine) info.banner = bannerLine.replace(/^\*+/, '').trim().slice(0, 120);
  fileInfo.set(block.file, info);

  totals.fns += fnList.length;
  totals.fnMissing += info.fnMissing.length;
  totals.fnMissingFormula += info.fnMissingFormula.length;
  totals.consts += constList.length;
  totals.constMissing += info.constMissing.length;
  totals.sig += sigList.length;
  totals.sigMissing += info.sigMissing.length;
}

const mappedTitles = new Set(Object.values(MAP).flat());
const orphanSections = sections.filter(s => !mappedTitles.has(s.title));

function pct(a, b) { return b === 0 ? '—' : Math.round((100 * a) / b) + '%'; }

const out = [];
out.push('# Formulas coverage report');
out.push('');
out.push(`Raw source files: ${rawBlocks.length} (${rawBlocks.reduce((a, b) => a + b.code.length, 0)} code lines)`);
out.push(`Formulas sections: ${sections.length} | mapped raw files: ${rawBlocks.filter(b => MAP[b.file]).length}/${rawBlocks.length}`);
out.push('');
out.push('## Summary');
out.push('');
out.push(`| Fact type | In raw | Found in Formulas.md | Missing |`);
out.push(`| --- | --- | --- | --- |`);
out.push(`| Named functions | ${totals.fns} | ${totals.fns - totals.fnMissing} | ${totals.fnMissing} (of which formula-like: ${totals.fnMissingFormula}) |`);
out.push(`| Named constants | ${totals.consts} | ${totals.consts - totals.constMissing} | ${totals.constMissing} |`);
out.push(`| Formula-bearing lines | ${totals.sig} | ${totals.sig - totals.sigMissing} | ${totals.sigMissing} |`);
out.push('');
out.push('A name is "found" if it appears in Formulas.md, or (functions) all of its distinctive name words appear in its mapped section (paraphrased coverage), or (constants) its literal value appears in Formulas.md.');
out.push('A formula line is "found" if it matches exactly (normalized) or all of its numbers and a proportional share of its distinctive words appear in the text.');
out.push('Heuristic, not proof: paraphrase/value matches can overstate coverage, exact-line misses can understate it. Verify candidates by eye.');
out.push('');

out.push('## A. Raw files by apparent coverage (worst first)');
out.push('');
out.push('| Raw file | Code lines | Mapped section(s) | Functions missing | Constants missing | Formula lines missing |');
out.push('| --- | --- | --- | --- | --- | --- |');
const sorted = [...fileInfo.values()].sort((a, b) => {
  const ra = a.sigList.length >= 5 ? a.sigMissing.length / a.sigList.length : -1;
  const rb = b.sigList.length >= 5 ? b.sigMissing.length / b.sigList.length : -1;
  return rb - ra;
});
for (const info of sorted) {
  const block = rawBlocks.find(b => b.file === info.file);
  const where = info.hasMapping ? info.titles.map(t => `§${secByTitle.get(t).num} ${t}`).join('; ') : '**UNMAPPED**';
  out.push(`| ${info.file} | ${block.code.length} | ${where} | ${info.fnMissing.length}/${info.fnList.length} | ${info.constMissing.length}/${info.constList.length} | ${info.sigMissing.length}/${info.sigList.length} (${pct(info.sigList.length - info.sigMissing.length, info.sigList.length)} present) |`);
}
out.push('');

out.push('## B. Raw files with no Formulas mapping - decide if players need these');
out.push('');
const unmapped = [...fileInfo.values()].filter(i => !i.hasMapping);
if (!unmapped.length) out.push('(none - every raw file is mapped to at least one section)');
for (const info of unmapped) {
  const block = rawBlocks.find(b => b.file === info.file);
  out.push(`- **${info.file}** — ${block.code.length} code lines, ${info.fnList.length} functions, ${info.constList.length} constants${info.banner ? ` — ${info.banner}` : ''}`);
  if (info.bestSuggestion) out.push(`  best-matching existing section: "${info.bestSuggestion.title}" (${info.bestSuggestion.score} name matches)`);
}
out.push('');

out.push('## C. Per-section gaps (sections whose mapped raw source has facts not in Formulas.md)');
out.push('');
let gapSections = 0;
for (const sec of sections) {
  const srcFiles = Object.entries(MAP).filter(([, ts]) => ts.includes(sec.title)).map(([f]) => f);
  if (!srcFiles.length) continue;
  const infos = srcFiles.map(f => fileInfo.get(f));
  const missFns = [...new Map(infos.flatMap(i => i.fnMissingFormula.map(f => [i.file + ':' + f.name, f]))).values()];
  const missConsts = [...new Map(infos.flatMap(i => i.constMissing.map(c => [i.file + ':' + c.name, c]))).values()];
  const secText = sec.title + '\n' + sec.body.join('\n');
  const secNoCommas = stripDigitCommas(secText);
  const secLower = secText.toLowerCase();
  const secNorm = normalizeForMatch(secText);
  const missSigs = [...new Map(infos.flatMap(i => i.sigList
    .filter(s => !represented(s.text, secText, secNoCommas, secNorm))
    .map(s => [i.file + ':' + s.n, { ...s, file: i.file }]))).values()];
  const missFnsHere = missFns.filter(f => !wordIn(f.name, secText) && !paraphraseCovered(f.name, secText));
  const missConstsHere = missConsts.filter(c => !wordIn(c.name, secText) && !constValueCovered(c.value, secNoCommas, secLower) && !paraphraseCovered(c.name, secText));
  const missEverywhere = missSigs.filter(s => !s.inDoc);
  const missElsewhereCount = missSigs.length - missEverywhere.length;
  if (!missFnsHere.length && !missConstsHere.length && !missSigs.length) continue;
  gapSections++;
  out.push(`### §${sec.num} ${sec.title}  (source: ${srcFiles.join(', ')})`);
  if (missFnsHere.length) out.push(`- Missing formula-like functions (${missFnsHere.length}): ${missFnsHere.map(f => `${f.name} (raw line ${f.line})`).join(', ')}`);
  if (missConstsHere.length) {
    out.push(`- Missing constants (${missConstsHere.length}): ${missConstsHere.slice(0, maxLines).map(c => `${c.name}${c.value ? '=' + c.value : ''} (raw line ${c.line})`).join(', ')}${missConstsHere.length > maxLines ? ` … and ${missConstsHere.length - maxLines} more` : ''}`);
  }
  if (missEverywhere.length) {
    out.push(`- Candidate missing formula lines, represented nowhere in Formulas.md (${missEverywhere.length} of ${infos.reduce((a, i) => a + i.sigList.length, 0)}):`);
    for (const s of missEverywhere.slice(0, maxLines)) out.push(`  - ${s.file}:${s.n}: ${s.text}`);
    if (missEverywhere.length > maxLines) out.push(`  - … and ${missEverywhere.length - maxLines} more (raise --max-lines to see all)`);
  }
  if (missElsewhereCount) out.push(`- (${missElsewhereCount} further source lines are represented elsewhere in Formulas.md but not in this section)`);
  out.push('');
}
if (!gapSections) out.push('(no gaps found)');
out.push('## D. Formulas sections with no raw source file mapped');
out.push('');
if (!orphanSections.length) out.push('(none)');
for (const sec of orphanSections) out.push(`- §${sec.num} ${sec.title}`);
out.push('');
out.push('## E. Decision list (counts only)');
out.push('');
out.push(`- Raw files with no section: ${unmapped.length}`);
out.push(`- Formulas sections with no raw source: ${orphanSections.length}`);
out.push(`- Missing formula-like functions (nowhere in Formulas.md): ${totals.fnMissingFormula}`);
out.push(`- Missing named constants (nowhere in Formulas.md): ${totals.constMissing}`);
out.push(`- Candidate missing formula lines (nowhere in Formulas.md, may be paraphrased): ${totals.sigMissing}`);
out.push('');

const report = out.join('\n');
if (outPath) {
  fs.writeFileSync(path.resolve(outPath), report + '\n', 'utf8');
  console.log(`Wrote ${outPath}`);
}
console.log(report);
