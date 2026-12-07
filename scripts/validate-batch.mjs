// Validate a Sequence content batch, and optionally merge it into puzzles.json.
// Usage: node scripts/validate-batch.mjs content/2027-q2.json [--merge | --merge-replace] [--allow-gaps]
// --merge-replace overwrites existing FUTURE dates; --allow-gaps permits a
// non-consecutive batch (one-off fixes).
// Batch format: [{ date, prompt, hint, unit: 'year'|'measure'|'exact',
//   items: [{ label, value, note? }] }]  (items in CORRECT order)
// See CONTENT.md for the rules this enforces.
import fs from 'node:fs';
import path from 'node:path';

const [batchPath, ...flags] = process.argv.slice(2);
const flag = flags.find((f) => f.startsWith('--merge'));
const allowGaps = flags.includes('--allow-gaps');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const puzzlesPath = path.join(root, 'src/data/puzzles.json');
const puzzles = JSON.parse(fs.readFileSync(puzzlesPath, 'utf8'));
const batch = JSON.parse(fs.readFileSync(path.resolve(batchPath), 'utf8'));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

// Compare subjects only: ordering boilerplate ("release year, oldest to
// newest") is shared by most prompts and says nothing about the topic.
const STOP = new Set(('order these the by of a an in to from and on for per what most least first last their its they '
  + 'year years release released founding founded premiere introduced opening opened launch launched debut birth born '
  + 'when built created established formed run hit stores appearance show show\'s film first chronologically calendar date '
  + 'oldest newest earliest latest smallest largest shortest longest lightest heaviest lowest highest fewest '
  + 'youngest coldest hottest rarest cooked darkest lightest shallowest deepest value number typical').split(' '));
const words = (s) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)));
const similarity = (a, b) => {
  const A = words(a), B = words(b);
  const inter = [...A].filter((w) => B.has(w)).length;
  return inter / Math.max(1, new Set([...A, ...B]).size);
};
const dayDiff = (a, b) => Math.round((new Date(a) - new Date(b)) / 86400000);

const errors = [];
const err = (d, m) => errors.push(`${d}: ${m}`);
const seenDates = new Set();

for (const p of batch) {
  const d = p.date;
  if (seenDates.has(d)) err(d, 'duplicate date in batch');
  seenDates.add(d);
  if (d <= today) err(d, 'date is today or past; never edit a played date');
  if (puzzles[d] && flag !== '--merge-replace') err(d, 'date already exists in puzzles.json');
  if (!p.prompt || !p.hint) err(d, 'missing prompt or hint');
  if (/[—]/.test(p.prompt + p.hint)) err(d, 'em dash in prompt/hint');
  if (!Array.isArray(p.items) || p.items.length !== 6) { err(d, 'needs exactly 6 items'); continue; }
  const labels = p.items.map((i) => i.label);
  if (new Set(labels).size !== 6) err(d, 'duplicate item labels');
  for (const l of labels) {
    if (l.length > 30) err(d, `item too long (${l.length}): ${l}`);
    if (/—/.test(l)) err(d, `em dash in item: ${l}`);
  }
  const vals = p.items.map((i) => i.value);
  if (vals.some((v) => typeof v !== 'number' || Number.isNaN(v))) { err(d, 'every item needs a numeric value'); continue; }
  const dir = Math.sign(vals[5] - vals[0]);
  for (let i = 1; i < 6; i++) {
    const a = vals[i - 1], b = vals[i];
    if (Math.sign(b - a) !== dir || a === b) { err(d, `not strictly ordered at ${labels[i - 1]} -> ${labels[i]}`); continue; }
    const gap = Math.abs(b - a);
    if (p.unit === 'year' && gap < 2) err(d, `years too close: ${labels[i - 1]} (${a}) / ${labels[i]} (${b})`);
    if (p.unit === 'measure' && gap / Math.max(Math.abs(a), Math.abs(b)) < 0.1) err(d, `values within 10%: ${labels[i - 1]} (${a}) / ${labels[i]} (${b})`);
    if (!['year', 'measure', 'exact'].includes(p.unit)) err(d, `unknown unit ${p.unit}`);
  }
  // topic repeats within 120 days, against the bank and the batch itself
  const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  const mine = new Set(labels.map(norm));
  const pool = [
    ...Object.entries(puzzles).filter(([k]) => !batch.some((b) => b.date === k)).map(([k, v]) => [k, v.prompt, v.answer]),
    ...batch.map((b) => [b.date, b.prompt, b.items.map((i) => i.label)]),
  ];
  for (const [k, prompt, answer] of pool) {
    if (k === d || Math.abs(dayDiff(k, d)) > 120) continue;
    if (similarity(prompt, p.prompt) >= 0.6) err(d, `topic too close to ${k}: "${prompt}"`);
    const shared = answer.filter((a) => mine.has(norm(a)));
    if (shared.length >= 3) err(d, `shares ${shared.length} items with ${k}: ${shared.join(', ')}`);
  }
}

// consecutive dates
const dates = [...seenDates].sort();
if (!allowGaps) for (let i = 1; i < dates.length; i++) if (dayDiff(dates[i], dates[i - 1]) !== 1) err(dates[i], `gap after ${dates[i - 1]}`);

if (errors.length) {
  console.error(`${errors.length} problem(s):\n` + errors.map((e) => '  ' + e).join('\n'));
  process.exit(1);
}
console.log(`OK: ${batch.length} puzzles, ${dates[0]} .. ${dates.at(-1)}`);

// Deterministic shuffle seeded by date; never the answer or its reverse.
function shuffled(labels, seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rand = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0), (h & 0xffffff) / 0x1000000);
  for (let attempt = 0; attempt < 500; attempt++) {
    const a = [...labels];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    const same = a.every((x, i) => x === labels[i]);
    const rev = a.every((x, i) => x === labels[labels.length - 1 - i]);
    const fixed = a.filter((x, i) => x === labels[i]).length;
    // The first slot is never already right, and at most one item starts in place.
    if (!same && !rev && fixed <= 1 && a[0] !== labels[0]) return a;
  }
  throw new Error('could not shuffle ' + seed);
}

if (flag === '--merge' || flag === '--merge-replace') {
  for (const p of batch) {
    const answer = p.items.map((i) => i.label);
    puzzles[p.date] = { prompt: p.prompt, items: shuffled(answer, p.date), answer, hint: p.hint };
  }
  const sorted = Object.fromEntries(Object.entries(puzzles).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(puzzlesPath, JSON.stringify(sorted, null, 2) + '\n');
  console.log('merged into src/data/puzzles.json');
}
