import { describe, expect, it } from 'vitest';
import type { Question } from '../data/schema';
import { isAnswered, isCorrect, isPass, scoreExam, type Choice } from './scoring';
import { illBank, illQ, textBank, textQ } from './test-helpers';

describe('isCorrect', () => {
  it('text: matches the answer', () => {
    const q = textQ('signals-0001', 'signals', true);
    expect(isCorrect(q, true)).toBe(true);
    expect(isCorrect(q, false)).toBe(false);
    expect(isCorrect(q, undefined)).toBe(false);
  });

  it('illustration: only when all three statements are right', () => {
    const q = illQ('scene-0001', [true, false, true]);
    expect(isCorrect(q, [true, false, true])).toBe(true);
    expect(isCorrect(q, [true, false, false])).toBe(false);
    expect(isCorrect(q, [false, true, false])).toBe(false);
    expect(isCorrect(q, [true, false, null])).toBe(false);
    expect(isAnswered(q, [true, false, null])).toBe(false);
  });
});

describe('scoreExam', () => {
  it('illustration scores 2 points only with all three right (2 of 3 → 0)', () => {
    const q = illQ('scene-0001', [true, false, true]);
    expect(scoreExam([q], { 'scene-0001': [true, false, true] }).points).toBe(2);
    expect(scoreExam([q], { 'scene-0001': [true, false, false] }).points).toBe(0);
    expect(scoreExam([q], { 'scene-0001': [true, true, true] }).points).toBe(0);
    expect(scoreExam([q], {}).points).toBe(0);
  });

  it('text scores 1 point each; unanswered counts as wrong', () => {
    const qs = [textQ('signals-0001', 'signals', true), textQ('signals-0002', 'signals', false), textQ('signals-0003', 'signals', true)];
    const r = scoreExam(qs, { 'signals-0001': true, 'signals-0002': false });
    expect(r.points).toBe(2);
    expect(r.maxPoints).toBe(3);
    expect(r.unanswered).toBe(1);
    expect(r.items.find((i) => i.id === 'signals-0003')).toMatchObject({ answered: false, correct: false, points: 0 });
  });

  // A full exam: 90 text + 5 illustration = 100 points.
  const fullExam = (): Question[] => [...textBank('signals', 45), ...textBank('intersections', 45), ...illBank(5)];

  function answersWith(qs: Question[], textRight: number, illRight: number): Record<string, Choice> {
    const a: Record<string, Choice> = {};
    let t = 0;
    let il = 0;
    for (const q of qs) {
      if (q.type === 'text') a[q.id] = t++ < textRight ? q.answer : !q.answer;
      else {
        const right = q.statements.map((s) => s.answer) as [boolean, boolean, boolean];
        // a "wrong" illustration card gets 2 of 3 statements right
        a[q.id] = il++ < illRight ? right : [right[0], right[1], !right[2]];
      }
    }
    return a;
  }

  it('full exam totals 100 points', () => {
    const qs = fullExam();
    const r = scoreExam(qs, answersWith(qs, 90, 5));
    expect(r.maxPoints).toBe(100);
    expect(r.points).toBe(100);
    expect(r.score).toBe(100);
    expect(r.passed).toBe(true);
  });

  it('pass boundary: 89 fails, 90 passes', () => {
    const qs = fullExam();
    const r89 = scoreExam(qs, answersWith(qs, 79, 5)); // 79 + 10
    expect(r89.points).toBe(89);
    expect(r89.score).toBe(89);
    expect(r89.passed).toBe(false);

    const r90 = scoreExam(qs, answersWith(qs, 80, 5)); // 80 + 10
    expect(r90.points).toBe(90);
    expect(r90.passed).toBe(true);
  });

  it('illustration cards with 2 of 3 right drop the score below the pass mark', () => {
    const qs = fullExam();
    // all text right (90) but every illustration card has one statement wrong → 90 / 100, still a pass
    expect(scoreExam(qs, answersWith(qs, 90, 0))).toMatchObject({ points: 90, passed: true, illustrationCorrect: 0 });
    // one text wrong as well → 89 → fail
    expect(scoreExam(qs, answersWith(qs, 89, 0))).toMatchObject({ points: 89, passed: false });
  });

  it('per-category accuracy counts cards', () => {
    const qs = [textQ('signals-0001', 'signals'), textQ('signals-0002', 'signals'), textQ('expressways-0001', 'expressways'), illQ('scene-0001', [true, true, true], 'intersections')];
    const r = scoreExam(qs, { 'signals-0001': true, 'signals-0002': false, 'scene-0001': [true, true, true] });
    expect(r.perCategory).toEqual({
      signals: { correct: 1, total: 2 },
      expressways: { correct: 0, total: 1 },
      intersections: { correct: 1, total: 1 },
    });
    expect(r.textCorrect).toBe(1);
    expect(r.textTotal).toBe(3);
    expect(r.illustrationCorrect).toBe(1);
  });

  it('a smaller exam is scaled to 100 and passes at 90%', () => {
    const qs = textBank('signals', 10);
    const nine = scoreExam(qs, Object.fromEntries(qs.map((q, i) => [q.id, i < 9 ? q.answer : !q.answer])));
    expect(nine.maxPoints).toBe(10);
    expect(nine.score).toBe(90);
    expect(nine.passed).toBe(true);
    const eight = scoreExam(qs, Object.fromEntries(qs.map((q, i) => [q.id, i < 8 ? q.answer : !q.answer])));
    expect(eight.score).toBe(80);
    expect(eight.passed).toBe(false);
  });

  it('empty exam does not pass', () => {
    expect(scoreExam([], {})).toMatchObject({ points: 0, maxPoints: 0, score: 0, passed: false });
    expect(isPass(0, 0)).toBe(false);
  });
});
