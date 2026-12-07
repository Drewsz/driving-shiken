// Validates every question file against the schema.
// Usage:
//   npm run validate                      # all files in src/data/questions
//   npm run validate -- parking-stopping  # only files whose name contains the given text(s)
//
// Exits non-zero on any error. Prints per-category counts and ○/× balance.

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateQuestion, type Question } from '../src/data/schema';
import { CATEGORY_IDS } from '../src/data/categories';
import { validateNumberFact } from '../src/data/numberFacts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const qDir = join(root, 'src/data/questions');
const imgDir = join(root, 'public/images');
const filters = process.argv.slice(2);

const files = readdirSync(qDir)
  .filter((f) => f.endsWith('.json'))
  .filter((f) => filters.length === 0 || filters.some((x) => f.includes(x)))
  .sort();

const errors: string[] = [];
const warnings: string[] = [];
const all: Question[] = [];
const seenIds = new Map<string, string>();
const seenStatements = new Map<string, string>();

for (const f of files) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(join(qDir, f), 'utf8'));
  } catch (err) {
    errors.push(`${f}: invalid JSON: ${(err as Error).message}`);
    continue;
  }
  if (!Array.isArray(data)) {
    errors.push(`${f}: top level must be an array of questions`);
    continue;
  }
  for (const q of data) {
    const errs = validateQuestion(q, { imageExists: (p) => existsSync(join(imgDir, p)), requireExplanationReading: true });
    errors.push(...errs.map((x) => `${f}: ${x}`));
    if (errs.length) continue;
    const question = q as Question;
    if (seenIds.has(question.id)) errors.push(`${f}: duplicate id ${question.id} (also in ${seenIds.get(question.id)})`);
    seenIds.set(question.id, f);
    if (question.type === 'text') {
      const key = question.statement.replace(/\s/g, '');
      if (seenStatements.has(key)) warnings.push(`${f}: ${question.id} has the same statement as ${seenStatements.get(key)}`);
      seenStatements.set(key, question.id);
    }
    all.push(question);
  }
}

// Per-category stats
type Stat = { text: number; o: number; x: number; ill: number };
const stats = new Map<string, Stat>();
for (const id of CATEGORY_IDS) stats.set(id, { text: 0, o: 0, x: 0, ill: 0 });
// Favourites keep the owner's original ○/× mix, so they are left out of the balance stats.
const favCount = all.filter((q) => q.type === 'text' && q.favorite).length;
for (const q of all) {
  if (q.type === 'text' && q.favorite) continue;
  const s = stats.get(q.category)!;
  if (q.type === 'text') {
    s.text++;
    if (q.answer) s.o++;
    else s.x++;
  } else s.ill++;
}

console.log('\ncategory                 text    ○    ×   ○%   illus');
for (const [id, s] of stats) {
  if (s.text === 0 && s.ill === 0) continue;
  const pct = s.text ? Math.round((s.o / s.text) * 100) : 0;
  const flag = s.text >= 6 && Math.abs(pct - 50) > 10 ? '  <-- ○/× imbalance' : '';
  console.log(`${id.padEnd(24)} ${String(s.text).padStart(4)} ${String(s.o).padStart(4)} ${String(s.x).padStart(4)} ${String(pct).padStart(4)} ${String(s.ill).padStart(6)}${flag}`);
  if (flag) warnings.push(`${id}: ○ ${pct}% is outside 40–60%`);
}
const textCount = all.filter((q) => q.type === 'text').length;
const illCount = all.filter((q) => q.type === 'illustration').length;
const ill = all.filter((q) => q.type === 'illustration');
const illO = ill.flatMap((q) => (q.type === 'illustration' ? q.statements : [])).filter((s) => s.answer).length;
console.log(`\nfiles: ${files.length}   text: ${textCount} (favourites ${favCount})   illustration: ${illCount} (statements ○ ${illO} / ${illCount * 3})\n`);

// 数字まとめ cheat sheet (src/data/number-facts.json), validated when the full bank is checked
const factsPath = join(root, 'src/data/number-facts.json');
if (filters.length === 0 && existsSync(factsPath)) {
  try {
    const facts = JSON.parse(readFileSync(factsPath, 'utf8')) as unknown[];
    const ids = new Set<string>();
    for (const f of facts) {
      errors.push(...validateNumberFact(f, (id) => seenIds.has(id)).map((x) => `number-facts.json: ${x}`));
      const id = (f as { id?: string }).id ?? '';
      if (ids.has(id)) errors.push(`number-facts.json: duplicate id ${id}`);
      ids.add(id);
    }
    console.log(`number facts: ${facts.length}`);
  } catch (err) {
    errors.push(`number-facts.json: invalid JSON: ${(err as Error).message}`);
  }
}

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  for (const x of errors) console.error(`error: ${x}`);
  console.error(`\n${errors.length} error(s)`);
  process.exit(1);
}
console.log('validate: OK');
