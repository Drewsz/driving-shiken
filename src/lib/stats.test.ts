import { describe, expect, it } from 'vitest';
import { applyAnswer, emptyProgress, type CardProgress, type ProgressMap } from './scheduler';
import { answerTotals, cardsAnsweredOn, cardsToMaster, groupStats, isMastered, mockTrend, statsByCategory, weakestCategories } from './stats';
import { textBank } from './test-helpers';

const NOW = new Date(2026, 11, 7, 10, 0);
const card = (seen: number, correct: number, box: CardProgress['box'] = 2, lastSeen: string | null = NOW.toISOString()): CardProgress => ({
  ...emptyProgress(),
  seen,
  correct,
  box,
  due: '2026-12-08',
  lastSeen,
});

const signals = textBank('signals', 10);
const parking = textBank('parking-stopping', 10);
const expressways = textBank('expressways', 4);
const bank = [...signals, ...parking, ...expressways];

describe('groupStats', () => {
  it('counts answered cards, answers, accuracy and mastered (box ≥ 4)', () => {
    const progress: ProgressMap = {
      [signals[0].id]: card(4, 3, 4),
      [signals[1].id]: card(2, 1, 1),
      [signals[2].id]: card(1, 1, 5),
      [signals[3].id]: { ...emptyProgress(), bookmarked: true }, // bookmarked, never answered
    };
    expect(groupStats(signals, progress)).toEqual({ total: 10, answered: 3, answers: 7, correct: 5, mastered: 2, accuracy: 5 / 7 });
    expect(groupStats(signals, {})).toEqual({ total: 10, answered: 0, answers: 0, correct: 0, mastered: 0, accuracy: null });
    expect(isMastered(card(1, 1, 4))).toBe(true);
    expect(isMastered(card(1, 1, 3))).toBe(false);
    expect(isMastered(undefined)).toBe(false);
  });

  it('per category, in display order, only categories with questions', () => {
    const rows = statsByCategory(bank, { [parking[0].id]: card(2, 2, 3) });
    expect(rows.map((r) => r.id)).toEqual(['signals', 'parking-stopping', 'expressways']);
    expect(rows[1]).toMatchObject({ total: 10, answered: 1, accuracy: 1 });
  });
});

describe('weakestCategories', () => {
  it('needs 5 answers in a category, lowest accuracy first, at most 3', () => {
    const progress: ProgressMap = {
      [signals[0].id]: card(4, 2), // signals: 4 answers → not enough
      [parking[0].id]: card(3, 1),
      [parking[1].id]: card(3, 2), // parking: 6 answers, 50%
      [expressways[0].id]: card(5, 4), // expressways: 5 answers, 80%
    };
    expect(weakestCategories(bank, progress).map((c) => c.id)).toEqual(['parking-stopping', 'expressways']);
    expect(weakestCategories(bank, progress, { limit: 1 }).map((c) => c.id)).toEqual(['parking-stopping']);
    expect(weakestCategories(bank, {})).toEqual([]);
  });

  it('skips perfect categories and breaks ties by more wrong answers', () => {
    const progress: ProgressMap = {
      [signals[0].id]: card(5, 5), // 100%: not weak
      [parking[0].id]: card(10, 5), // 50%, 5 wrong
      [expressways[0].id]: card(6, 3), // 50%, 3 wrong
    };
    expect(weakestCategories(bank, progress).map((c) => c.id)).toEqual(['parking-stopping', 'expressways']);
  });
});

describe('daily counts', () => {
  it('counts cards answered on a local day', () => {
    let p: ProgressMap = {};
    p[signals[0].id] = applyAnswer(undefined, true, true, new Date(2026, 11, 7, 0, 5));
    p[signals[1].id] = applyAnswer(undefined, false, true, new Date(2026, 11, 7, 23, 55));
    p[signals[2].id] = applyAnswer(undefined, true, true, new Date(2026, 11, 6, 23, 59));
    p = { ...p, [signals[3].id]: { ...emptyProgress(), bookmarked: true } };
    expect(cardsAnsweredOn(p, '2026-12-07')).toBe(2);
    expect(cardsAnsweredOn(p, '2026-12-06')).toBe(1);
    expect(cardsAnsweredOn({}, '2026-12-07')).toBe(0);
  });

  it('counts cards still to master (unseen or box < 4)', () => {
    const progress: ProgressMap = { [signals[0].id]: card(3, 3, 4), [signals[1].id]: card(3, 3, 5), [signals[2].id]: card(1, 1, 3) };
    expect(cardsToMaster(signals, progress)).toBe(8);
    expect(cardsToMaster(signals, {})).toBe(10);
  });

  it('totals answers and finds the latest answer', () => {
    const progress: ProgressMap = { a: card(3, 1, 2, '2026-12-05T10:00:00.000Z'), b: card(2, 2, 3, '2026-12-06T10:00:00.000Z'), c: emptyProgress() };
    expect(answerTotals(progress)).toEqual({ answers: 5, lastAnswerAt: '2026-12-06T10:00:00.000Z' });
    expect(answerTotals({})).toEqual({ answers: 0, lastAnswerAt: null });
  });
});

describe('mockTrend', () => {
  const e = (id: string, date: string, score: number) => ({ id, date, score, passed: score >= 90 });

  it('summarises the history in date order', () => {
    const t = mockTrend([e('b', '2026-12-03T10:00:00Z', 92), e('a', '2026-12-01T10:00:00Z', 84), e('c', '2026-12-05T10:00:00Z', 88)]);
    expect(t.recent.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(t.latest?.id).toBe('c');
    expect(t.delta).toBe(-4);
    expect(t.best).toBe(92);
    expect(t.passes).toBe(1);
    expect(t.count).toBe(3);
  });

  it('keeps the last n and copes with 0 or 1 results', () => {
    const many = Array.from({ length: 12 }, (_, i) => e(`m${i}`, `2026-11-${String(i + 10).padStart(2, '0')}T10:00:00Z`, 70 + i));
    expect(mockTrend(many).recent.map((x) => x.id)).toEqual(many.slice(2).map((x) => x.id));
    expect(mockTrend([])).toEqual({ recent: [], latest: null, delta: null, best: null, passes: 0, count: 0 });
    expect(mockTrend([e('x', '2026-12-01T10:00:00Z', 95)])).toMatchObject({ delta: null, best: 95, passes: 1 });
  });
});
