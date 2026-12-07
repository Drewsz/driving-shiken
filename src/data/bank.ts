// Loads every question file in ./questions at build time. New files are picked up automatically.
// Records that fail validation are skipped (and counted) so a partly-written file never breaks the app.

import { CATEGORY_IDS, type CategoryId } from './categories';
import { validateQuestion, type IllustrationQuestion, type Question, type TextQuestion } from './schema';

const modules = import.meta.glob('./questions/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

function load(): { questions: Question[]; issues: string[] } {
  const issues: string[] = [];
  const byId = new Map<string, Question>();
  for (const [path, data] of Object.entries(modules)) {
    const file = path.replace(/^.*\//, '');
    if (!Array.isArray(data)) {
      issues.push(`${file}: not an array`);
      continue;
    }
    for (const raw of data) {
      let q: unknown = raw;
      let errs = validateQuestion(q);
      // A broken explanationReading (e.g. a file mid-edit) only loses the furigana: keep the question without it.
      if (errs.length && typeof raw === 'object' && raw !== null && 'explanationReading' in raw) {
        const { explanationReading: _dropped, ...rest } = raw as Record<string, unknown>;
        if (validateQuestion(rest).length === 0) {
          console.warn(`[bank] ${file}: ignoring explanationReading`, errs);
          q = rest;
          errs = [];
        }
      }
      if (errs.length) {
        issues.push(...errs.map((e) => `${file}: ${e}`));
        continue;
      }
      const question = q as Question;
      if (byId.has(question.id)) {
        issues.push(`${file}: duplicate id ${question.id}`);
        continue;
      }
      byId.set(question.id, question);
    }
  }
  const order = new Map(CATEGORY_IDS.map((c, i) => [c, i]));
  const questions = [...byId.values()].sort(
    (a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  if (issues.length) console.warn(`[bank] skipped ${issues.length} invalid record(s)`, issues);
  return { questions, issues };
}

const loaded = load();

export const QUESTIONS: readonly Question[] = loaded.questions;
export const BANK_ISSUES: readonly string[] = loaded.issues;
export const QUESTION_BY_ID: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]));
export const TEXT_QUESTIONS: readonly TextQuestion[] = QUESTIONS.filter((q): q is TextQuestion => q.type === 'text');
export const ILLUSTRATION_QUESTIONS: readonly IllustrationQuestion[] = QUESTIONS.filter((q): q is IllustrationQuestion => q.type === 'illustration');

export const APP_VERSION = __APP_VERSION__;
export const DATA_VERSION = __DATA_VERSION__;
export const BUILD_ID = __BUILD_ID__;

/** Categories that have at least one question, in display order, with counts. */
export function categoryCounts(): { id: CategoryId; count: number }[] {
  const counts = new Map<CategoryId, number>();
  for (const q of QUESTIONS) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
  return CATEGORY_IDS.filter((c) => counts.has(c)).map((id) => ({ id, count: counts.get(id)! }));
}

/** URL of an image stored under public/images. */
export function imageUrl(path: string): string {
  return `${import.meta.env.BASE_URL}images/${path}`;
}
