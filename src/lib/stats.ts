// Progress statistics for Home (weakest areas, today's count) and the 成績 / Stats screen. Pure functions only.

import { CATEGORIES, type CategoryId } from '../data/categories';
import type { Question } from '../data/schema';
import { localDay, type CardProgress, type ProgressMap } from './scheduler';

/** A card counts as mastered from this Leitner box up (due again after a week or more). */
export const MASTERED_BOX = 4;

/** A category needs at least this many answers before it can be called a weak area. */
export const WEAK_MIN_ANSWERS = 5;

export function isMastered(p: CardProgress | undefined): boolean {
  return !!p && p.seen > 0 && p.box >= MASTERED_BOX;
}

export interface GroupStats {
  /** Cards in the group. */
  total: number;
  /** Cards answered at least once. */
  answered: number;
  /** Answers given (a card answered three times counts three). */
  answers: number;
  correct: number;
  /** Cards in box ≥ MASTERED_BOX. */
  mastered: number;
  /** correct / answers (0–1), null before the first answer. */
  accuracy: number | null;
}

export function groupStats(questions: readonly Question[], progress: ProgressMap): GroupStats {
  let answered = 0;
  let answers = 0;
  let correct = 0;
  let mastered = 0;
  for (const q of questions) {
    const p = progress[q.id];
    if (!p || p.seen === 0) continue;
    answered++;
    answers += p.seen;
    correct += p.correct;
    if (isMastered(p)) mastered++;
  }
  return { total: questions.length, answered, answers, correct, mastered, accuracy: answers ? correct / answers : null };
}

export type CategoryStats = GroupStats & { id: CategoryId };

/** Stats for every category that has questions, in display order. */
export function statsByCategory(questions: readonly Question[], progress: ProgressMap): CategoryStats[] {
  const groups = new Map<CategoryId, Question[]>();
  for (const q of questions) {
    const g = groups.get(q.category);
    if (g) g.push(q);
    else groups.set(q.category, [q]);
  }
  return CATEGORIES.filter((c) => groups.has(c.id)).map((c) => ({ id: c.id, ...groupStats(groups.get(c.id)!, progress) }));
}

/**
 * Up to `limit` categories with the lowest accuracy, among those with at least `minAnswers` answers.
 * Categories answered 100% correctly are never "weak". Ties: more wrong answers first, then display order.
 */
export function weakestCategories(
  questions: readonly Question[],
  progress: ProgressMap,
  { minAnswers = WEAK_MIN_ANSWERS, limit = 3 }: { minAnswers?: number; limit?: number } = {},
): CategoryStats[] {
  return statsByCategory(questions, progress)
    .filter((c) => c.answers >= minAnswers && c.accuracy !== null && c.accuracy < 1)
    .map((c, order) => ({ c, order }))
    .sort((a, b) => a.c.accuracy! - b.c.accuracy! || b.c.answers - b.c.correct - (a.c.answers - a.c.correct) || a.order - b.order)
    .slice(0, Math.max(0, limit))
    .map((x) => x.c);
}

/** Cards answered on the local day `day` ("YYYY-MM-DD"), judged by each card's last answer. */
export function cardsAnsweredOn(progress: ProgressMap, day: string): number {
  let n = 0;
  for (const p of Object.values(progress)) if (p.lastSeen && localDay(new Date(p.lastSeen)) === day) n++;
  return n;
}

/** Cards still to master: never answered, or below MASTERED_BOX. */
export function cardsToMaster(questions: readonly Question[], progress: ProgressMap): number {
  return questions.filter((q) => !isMastered(progress[q.id])).length;
}

/** Total answers given and the time of the latest one (ISO), over the whole progress map. */
export function answerTotals(progress: ProgressMap): { answers: number; lastAnswerAt: string | null } {
  let answers = 0;
  let last: string | null = null;
  for (const p of Object.values(progress)) {
    answers += p.seen;
    if (p.lastSeen && (last === null || p.lastSeen > last)) last = p.lastSeen;
  }
  return { answers, lastAnswerAt: last };
}

export interface ScoredEntry {
  id: string;
  date: string;
  score: number;
  passed: boolean;
}

export interface MockTrend<E extends ScoredEntry = ScoredEntry> {
  /** The last `n` results, oldest first (for the trend bars). */
  recent: E[];
  latest: E | null;
  /** latest − previous score; null with fewer than two results. */
  delta: number | null;
  best: number | null;
  passes: number;
  count: number;
}

/** Summary of the mock-exam history (`history` is in submission order, as stored). */
export function mockTrend<E extends ScoredEntry>(history: readonly E[], n = 10): MockTrend<E> {
  const sorted = [...history].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const latest = sorted.at(-1) ?? null;
  const prev = sorted.at(-2) ?? null;
  return {
    recent: sorted.slice(-n),
    latest,
    delta: latest && prev ? latest.score - prev.score : null,
    best: sorted.length ? Math.max(...sorted.map((e) => e.score)) : null,
    passes: sorted.filter((e) => e.passed).length,
    count: sorted.length,
  };
}
