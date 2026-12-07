// Mock exam scoring, modelled on the real 本免学科試験:
//  - text question (文章問題): 1 point
//  - illustration question (イラスト問題): 2 points, only if all three statements are right
//  - a full exam is 90 text + 5 illustration = 100 points; pass mark 90
//  - unanswered counts as wrong
// A smaller exam (when the bank is still small) is scored the same way and scaled to 100.

import type { Question } from '../data/schema';

export type TextChoice = boolean; // true = ○, false = ×
export type StatementChoice = boolean | null; // null = not answered yet
export type IllustrationChoice = [StatementChoice, StatementChoice, StatementChoice];
export type Choice = TextChoice | IllustrationChoice;

export const TEXT_POINTS = 1;
export const ILLUSTRATION_POINTS = 2;
export const FULL_MARKS = 100;
export const PASS_MARK = 90;

export function isIllustrationChoice(c: unknown): c is IllustrationChoice {
  return Array.isArray(c) && c.length === 3 && c.every((x) => x === null || typeof x === 'boolean');
}

/** True when every part of the question has an answer. */
export function isAnswered(q: Question, choice: Choice | null | undefined): boolean {
  if (choice === null || choice === undefined) return false;
  if (q.type === 'text') return typeof choice === 'boolean';
  return isIllustrationChoice(choice) && choice.every((x) => x !== null);
}

/** Whether a choice is fully correct. For an illustration card all three statements must be right. */
export function isCorrect(q: Question, choice: Choice | null | undefined): boolean {
  if (!isAnswered(q, choice)) return false;
  if (q.type === 'text') return choice === q.answer;
  const c = choice as IllustrationChoice;
  return q.statements.every((s, i) => c[i] === s.answer);
}

export function maxPointsFor(q: Question): number {
  return q.type === 'text' ? TEXT_POINTS : ILLUSTRATION_POINTS;
}

export function pointsFor(q: Question, choice: Choice | null | undefined): number {
  return isCorrect(q, choice) ? maxPointsFor(q) : 0;
}

export interface CategoryScore {
  correct: number;
  total: number;
}

export interface ExamItemResult {
  id: string;
  answered: boolean;
  correct: boolean;
  points: number;
  maxPoints: number;
}

export interface ExamResult {
  points: number;
  maxPoints: number;
  /** Score out of 100 (equal to `points` for a full 100-point exam; scaled down otherwise). */
  score: number;
  passed: boolean;
  textCorrect: number;
  textTotal: number;
  illustrationCorrect: number;
  illustrationTotal: number;
  unanswered: number;
  /** Per category: cards fully correct / cards in the exam. */
  perCategory: Record<string, CategoryScore>;
  items: ExamItemResult[];
}

/** Pass if at least 90% of the available points (exactly 90/100 for a full exam). */
export function isPass(points: number, maxPoints: number): boolean {
  if (maxPoints <= 0) return false;
  return points * FULL_MARKS >= PASS_MARK * maxPoints;
}

export function scoreExam(questions: readonly Question[], answers: Readonly<Record<string, Choice | null | undefined>>): ExamResult {
  const r: ExamResult = {
    points: 0,
    maxPoints: 0,
    score: 0,
    passed: false,
    textCorrect: 0,
    textTotal: 0,
    illustrationCorrect: 0,
    illustrationTotal: 0,
    unanswered: 0,
    perCategory: {},
    items: [],
  };
  for (const q of questions) {
    const choice = answers[q.id];
    const answered = isAnswered(q, choice);
    const correct = isCorrect(q, choice);
    const max = maxPointsFor(q);
    const pts = correct ? max : 0;
    r.points += pts;
    r.maxPoints += max;
    if (!answered) r.unanswered++;
    if (q.type === 'text') {
      r.textTotal++;
      if (correct) r.textCorrect++;
    } else {
      r.illustrationTotal++;
      if (correct) r.illustrationCorrect++;
    }
    const cat = (r.perCategory[q.category] ??= { correct: 0, total: 0 });
    cat.total++;
    if (correct) cat.correct++;
    r.items.push({ id: q.id, answered, correct, points: pts, maxPoints: max });
  }
  r.score = r.maxPoints === FULL_MARKS ? r.points : r.maxPoints > 0 ? Math.floor((r.points * FULL_MARKS) / r.maxPoints) : 0;
  r.passed = isPass(r.points, r.maxPoints);
  return r;
}
