// 数字まとめ (numbers cheat sheet): parsing the facts file, grouping, drill selection and the "hide numbers" mask.
// Pure functions only; the file itself is loaded in data/numberFactsData.ts.

import { NUMBER_TOPICS, validateNumberFact, type NumberFact, type NumberTopicId } from '../data/numberFacts';
import { parseRuby, type RubyText } from '../data/schema';

/**
 * Valid facts from the parsed JSON (anything that is not an array gives none). Invalid records and duplicate ids are
 * skipped and reported, so a partly written file still shows what is ready. Question ids are not checked here: unknown
 * ids are ignored when a drill is built.
 */
export function parseNumberFacts(raw: unknown): { facts: NumberFact[]; issues: string[] } {
  if (!Array.isArray(raw)) return { facts: [], issues: raw === undefined ? [] : ['number-facts.json: not an array'] };
  const facts: NumberFact[] = [];
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const f of raw) {
    const errs = validateNumberFact(f);
    if (errs.length) {
      issues.push(...errs);
      continue;
    }
    const fact = f as NumberFact;
    if (seen.has(fact.id)) {
      issues.push(`${fact.id}: duplicate id`);
      continue;
    }
    seen.add(fact.id);
    facts.push(fact);
  }
  return { facts, issues };
}

export type TopicGroup = { topic: (typeof NUMBER_TOPICS)[number]; facts: NumberFact[] };

/** Facts grouped by topic, in NUMBER_TOPICS order (file order within a topic); topics without facts are left out. */
export function groupFactsByTopic(facts: readonly NumberFact[]): TopicGroup[] {
  return NUMBER_TOPICS.map((topic) => ({ topic, facts: facts.filter((f) => f.topic === topic.id) })).filter((g) => g.facts.length > 0);
}

/** The facts a drill covers: one fact when `fact` is given (and exists), otherwise every fact in `topic`. */
export function selectFacts(facts: readonly NumberFact[], target: { topic?: NumberTopicId; fact?: string }): NumberFact[] {
  if (target.fact !== undefined) return facts.filter((f) => f.id === target.fact);
  if (target.topic !== undefined) return facts.filter((f) => f.topic === target.topic);
  return [];
}

/** Question ids the facts point to: deduplicated, first occurrence order, ids not in the bank dropped. */
export function drillQuestionIds(facts: readonly NumberFact[], inBank: (id: string) => boolean): string[] {
  const out = new Set<string>();
  for (const f of facts) for (const id of f.questionIds) if (!out.has(id) && inBank(id)) out.add(id);
  return [...out];
}

// Half- or full-width digit runs, with decimal points / thousands separators inside ("1.5", "1,000").
const DIGITS_RE = /[0-9０-９]+(?:[.,．，][0-9０-９]+)*/g;
const MASK = '□';

/** Plain text with every number replaced by □ (for "数字をかくす / Hide numbers"). */
export function maskDigits(text: string): string {
  return text.replace(DIGITS_RE, MASK);
}

// Number words that would give a value away in the English line ("once a day", "two people").
const EN_NUMBER_WORDS_RE =
  /\b(?:once|twice|thrice|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|half|double|triple)\b/gi;

/** The English line with digits and number words replaced by □. */
export function maskNumbersEn(text: string): string {
  return maskDigits(text).replace(EN_NUMBER_WORDS_RE, MASK);
}

export function hasDigits(text: string): boolean {
  return /[0-9０-９]/.test(text);
}

/**
 * Ruby markup with every number replaced by □. A ruby segment whose base contains a number (e.g. `{1日|いちにち}`)
 * becomes a single □: its reading would give the number away.
 */
export function maskDigitsRuby(markup: RubyText): RubyText {
  return parseRuby(markup)
    .map((s) => (!s.ruby ? maskDigits(s.base) : hasDigits(s.base) ? MASK : `{${s.base}|${s.ruby}}`))
    .join('');
}
