// Leitner scheduling and session building. Pure functions only.
//
//  - Boxes 1–5, due again after 0 / 1 / 3 / 7 / 14 days.
//  - Correct answer → up one box (max 5). Wrong answer → box 1.
//  - A card enters the Mistakes list when answered wrong and leaves after two correct answers in a row.
//  - Due dates are local calendar days ("YYYY-MM-DD" in the device's time zone).

import { CATEGORY_IDS, type CategoryId } from '../data/categories';
import type { Question } from '../data/schema';
import { mulberry32, shuffle } from './random';
import type { Choice } from './scoring';

export type Box = 1 | 2 | 3 | 4 | 5;

export const BOX_INTERVAL_DAYS: Readonly<Record<Box, number>> = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 14 };
export const MISTAKE_CLEAR_STREAK = 2;

export interface CardProgress {
  box: Box;
  /** Local day the card is next due, "YYYY-MM-DD"; null until first answered. */
  due: string | null;
  seen: number;
  correct: number;
  /** The user's last choice (true = ○). For an illustration card, one value per statement. */
  lastAnswer: Choice | null;
  lastCorrect: boolean | null;
  /** ISO timestamp of the last answer. */
  lastSeen: string | null;
  /** Consecutive correct answers. */
  streak: number;
  inMistakes: boolean;
  bookmarked: boolean;
  /** null = not flagged; a string (possibly empty) = flagged with this note. */
  flagNote: string | null;
  flaggedAt: string | null;
}

export type ProgressMap = Record<string, CardProgress>;

export function emptyProgress(): CardProgress {
  return {
    box: 1,
    due: null,
    seen: 0,
    correct: 0,
    lastAnswer: null,
    lastCorrect: null,
    lastSeen: null,
    streak: 0,
    inMistakes: false,
    bookmarked: false,
    flagNote: null,
    flaggedAt: null,
  };
}

// ---------------------------------------------------------------------------
// Local calendar days

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar day of `d` as "YYYY-MM-DD". */
export function localDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Add whole calendar days to a "YYYY-MM-DD" day (DST-safe: works on local dates, not milliseconds). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

// ---------------------------------------------------------------------------
// Answer → new progress

export function applyAnswer(prev: CardProgress | undefined, correct: boolean, choice: Choice | null, now: Date = new Date()): CardProgress {
  const p = prev ?? emptyProgress();
  const box: Box = correct ? (Math.min(5, p.box + 1) as Box) : 1;
  const streak = correct ? p.streak + 1 : 0;
  const inMistakes = correct ? p.inMistakes && streak < MISTAKE_CLEAR_STREAK : true;
  return {
    ...p,
    box,
    due: addDays(localDay(now), BOX_INTERVAL_DAYS[box]),
    seen: p.seen + 1,
    correct: p.correct + (correct ? 1 : 0),
    lastAnswer: choice,
    lastCorrect: correct,
    lastSeen: now.toISOString(),
    streak,
    inMistakes,
  };
}

export function isNew(p: CardProgress | undefined): boolean {
  return !p || p.seen === 0;
}

export function isDue(p: CardProgress | undefined, today: string): boolean {
  return !!p && p.seen > 0 && p.due !== null && p.due <= today;
}

export function accuracy(p: CardProgress | undefined): number | null {
  return p && p.seen > 0 ? p.correct / p.seen : null;
}

// ---------------------------------------------------------------------------
// Session builders. Each returns question ids in the order they should be shown.

export interface DailyOptions {
  size: number;
  today: string;
  seed: number;
}

/** Due cards first (most overdue, then lowest box), then new cards, up to `size`. */
export function buildDailySession(questions: readonly Question[], progress: ProgressMap, opts: DailyOptions): string[] {
  const rand = mulberry32(opts.seed);
  const due = shuffle(
    questions.filter((q) => isDue(progress[q.id], opts.today)),
    rand,
  ).sort((a, b) => {
    const pa = progress[a.id]!;
    const pb = progress[b.id]!;
    return (pa.due! < pb.due! ? -1 : pa.due! > pb.due! ? 1 : 0) || pa.box - pb.box;
  });
  const fresh = shuffle(
    questions.filter((q) => isNew(progress[q.id])),
    rand,
  );
  return [...due, ...fresh].slice(0, Math.max(0, opts.size)).map((q) => q.id);
}

/**
 * Weakest-first ordering: cards on the Mistakes list, then by box (unseen cards count as box 1 but come after
 * seen box-1 cards), then by accuracy. Ties are shuffled.
 */
export function weakestFirst(questions: readonly Question[], progress: ProgressMap, seed: number): Question[] {
  const rand = mulberry32(seed);
  const key = (q: Question) => {
    const p = progress[q.id];
    const seen = !!p && p.seen > 0;
    return {
      mistake: p?.inMistakes ? 0 : 1,
      box: p?.box ?? 1,
      acc: seen ? p!.correct / p!.seen : 1,
      unseen: seen ? 0 : 1,
    };
  };
  return shuffle(questions, rand)
    .map((q) => ({ q, k: key(q) }))
    .sort((a, b) => a.k.mistake - b.k.mistake || a.k.box - b.k.box || a.k.unseen - b.k.unseen || a.k.acc - b.k.acc)
    .map((x) => x.q);
}

/** All cards in one category, weakest first. */
export function buildCategorySession(questions: readonly Question[], progress: ProgressMap, category: CategoryId, seed: number): string[] {
  return weakestFirst(
    questions.filter((q) => q.category === category),
    progress,
    seed,
  ).map((q) => q.id);
}

/** A seen card counts as shaky (picked before unseen cards in a set session) below this accuracy or box. */
export const SHAKY_ACCURACY = 0.8;
export const SHAKY_MAX_BOX = 2;

/**
 * Order for the cross-category sets (よく間違える問題, 数字の問題), weakest first:
 *  1. on the Mistakes list or last answered wrong,
 *  2. seen but shaky (box ≤ 2 or accuracy < 80%),
 *  3. never answered,
 *  4. everything else (well known).
 * Within a tier: lower box first, then lower accuracy. Remaining ties are shuffled, so repeated sessions vary.
 */
export function setOrder(questions: readonly Question[], progress: ProgressMap, seed: number): Question[] {
  const rand = mulberry32(seed);
  const key = (q: Question) => {
    const p = progress[q.id];
    if (!p || p.seen === 0) return { tier: 2, box: 1, acc: 0 };
    const acc = p.correct / p.seen;
    const tier = p.inMistakes || p.lastCorrect === false ? 0 : p.box <= SHAKY_MAX_BOX || acc < SHAKY_ACCURACY ? 1 : 3;
    return { tier, box: p.box, acc };
  };
  return shuffle(questions, rand)
    .map((q) => ({ q, k: key(q) }))
    .sort((a, b) => a.k.tier - b.k.tier || a.k.box - b.k.box || a.k.acc - b.k.acc)
    .map((x) => x.q);
}

export interface SetOptions {
  size: number;
  seed: number;
}

/** Up to `size` cards from the set (`inSet` = the set's test, e.g. isNumberQuestion), weakest first. */
export function buildSetSession(questions: readonly Question[], progress: ProgressMap, inSet: (q: Question) => boolean, opts: SetOptions): string[] {
  return setOrder(questions.filter(inSet), progress, opts.seed)
    .slice(0, Math.max(0, opts.size))
    .map((q) => q.id);
}

/** Up to `size` of the given cards (e.g. a 数字まとめ topic's questions), weakest first like a set. Unknown ids are ignored. */
export function buildIdsSession(questions: readonly Question[], progress: ProgressMap, ids: readonly string[], opts: SetOptions): string[] {
  const wanted = new Set(ids);
  return buildSetSession(questions, progress, (q) => wanted.has(q.id), opts);
}

/** Cards on the Mistakes list, in random order. */
export function buildMistakesSession(questions: readonly Question[], progress: ProgressMap, seed: number): string[] {
  return shuffle(
    questions.filter((q) => progress[q.id]?.inMistakes),
    mulberry32(seed),
  ).map((q) => q.id);
}

// ---------------------------------------------------------------------------
// Mock exam selection

export interface MockOptions {
  seed: number;
  textCount?: number; // default 90
  illustrationCount?: number; // default 5
}

/**
 * Split `n` slots across groups in proportion to their sizes (largest-remainder method).
 * Never gives a group more than its size. Ties for the last slots are broken by `rand`.
 */
export function allocateProportional(sizes: readonly number[], n: number, rand: () => number): number[] {
  const total = sizes.reduce((a, b) => a + b, 0);
  const want = Math.min(n, total);
  if (want <= 0) return sizes.map(() => 0);
  const quotas = sizes.map((s) => (s * want) / total);
  const alloc = quotas.map((x) => Math.floor(x));
  let left = want - alloc.reduce((a, b) => a + b, 0);
  const order = sizes
    .map((_, i) => ({ i, frac: quotas[i] - alloc[i], tie: rand() }))
    .sort((a, b) => b.frac - a.frac || b.tie - a.tie);
  for (const { i } of order) {
    if (left <= 0) break;
    if (alloc[i] < sizes[i]) {
      alloc[i]++;
      left--;
    }
  }
  return alloc;
}

/**
 * 90 text questions spread across categories in proportion to each category's share of the bank,
 * shuffled, followed by 5 illustration questions (as in the real exam). Uses whatever is available
 * when the bank is smaller.
 */
export function buildMockExam(questions: readonly Question[], opts: MockOptions): string[] {
  const rand = mulberry32(opts.seed);
  const textCount = opts.textCount ?? 90;
  const illCount = opts.illustrationCount ?? 5;

  const groups = new Map<string, Question[]>();
  for (const id of CATEGORY_IDS) groups.set(id, []);
  for (const q of questions) {
    if (q.type !== 'text') continue;
    if (!groups.has(q.category)) groups.set(q.category, []);
    groups.get(q.category)!.push(q);
  }
  const cats = [...groups.keys()].filter((c) => groups.get(c)!.length > 0);
  const alloc = allocateProportional(
    cats.map((c) => groups.get(c)!.length),
    textCount,
    rand,
  );
  const text = cats.flatMap((c, i) => shuffle(groups.get(c)!, rand).slice(0, alloc[i]));
  const ill = shuffle(
    questions.filter((q) => q.type === 'illustration'),
    rand,
  ).slice(0, illCount);
  return [...shuffle(text, rand), ...ill].map((q) => q.id);
}
