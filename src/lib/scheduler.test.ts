import { describe, expect, it } from 'vitest';
import { CATEGORY_IDS } from '../data/categories';
import type { Question } from '../data/schema';
import {
  addDays,
  allocateProportional,
  applyAnswer,
  buildCategorySession,
  buildDailySession,
  buildMistakesSession,
  buildMockExam,
  buildSetSession,
  emptyProgress,
  isDue,
  localDay,
  type CardProgress,
  type ProgressMap,
} from './scheduler';
import { isFavorite, isNumberQuestion, isOftenMissed, QUESTION_SETS } from '../data/sets';
import { mulberry32 } from './random';
import { illBank, textBank, textQ } from './test-helpers';

// 7 Dec 2026, 23:30 local time
const NOW = new Date(2026, 11, 7, 23, 30);
const TODAY = '2026-12-07';

describe('local days', () => {
  it('formats the local calendar day', () => {
    expect(localDay(NOW)).toBe(TODAY);
    expect(localDay(new Date(2026, 0, 1, 0, 0, 1))).toBe('2026-01-01');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays(TODAY, 14)).toBe('2026-12-21');
    expect(addDays(TODAY, 0)).toBe(TODAY);
  });
});

describe('applyAnswer (Leitner)', () => {
  it('moves up one box on a correct answer, with 0/1/3/7/14-day intervals', () => {
    let p: CardProgress | undefined;
    const expected = [
      [2, '2026-12-08'],
      [3, '2026-12-10'],
      [4, '2026-12-14'],
      [5, '2026-12-21'],
      [5, '2026-12-21'], // stays in box 5
    ] as const;
    for (const [box, due] of expected) {
      p = applyAnswer(p, true, true, NOW);
      expect(p.box).toBe(box);
      expect(p.due).toBe(due);
    }
    expect(p!.seen).toBe(5);
    expect(p!.correct).toBe(5);
  });

  it('sends a wrong answer back to box 1, due today', () => {
    let p = applyAnswer(undefined, true, true, NOW);
    p = applyAnswer(p, true, true, NOW);
    expect(p.box).toBe(3);
    p = applyAnswer(p, false, false, NOW);
    expect(p.box).toBe(1);
    expect(p.due).toBe(TODAY);
    expect(isDue(p, TODAY)).toBe(true);
    expect(p.lastAnswer).toBe(false);
    expect(p.lastCorrect).toBe(false);
  });

  it('uses the local day near midnight', () => {
    const lateNight = new Date(2026, 11, 7, 23, 59);
    expect(applyAnswer(undefined, true, true, lateNight).due).toBe('2026-12-08');
    const earlyMorning = new Date(2026, 11, 8, 0, 1);
    expect(applyAnswer(undefined, true, true, earlyMorning).due).toBe('2026-12-09');
  });

  it('Mistakes: enters on a wrong answer, leaves after two correct in a row', () => {
    let p = applyAnswer(undefined, false, false, NOW);
    expect(p.inMistakes).toBe(true);
    p = applyAnswer(p, true, true, NOW);
    expect(p.inMistakes).toBe(true);
    p = applyAnswer(p, false, false, NOW); // streak broken
    expect(p.inMistakes).toBe(true);
    p = applyAnswer(p, true, true, NOW);
    expect(p.inMistakes).toBe(true);
    p = applyAnswer(p, true, true, NOW);
    expect(p.inMistakes).toBe(false);
    expect(p.streak).toBe(2);
  });

  it('a card answered right first time never enters Mistakes', () => {
    expect(applyAnswer(undefined, true, true, NOW).inMistakes).toBe(false);
  });

  it('keeps bookmark and flag', () => {
    const p = applyAnswer({ ...emptyProgress(), bookmarked: true, flagNote: 'x' }, true, true, NOW);
    expect(p.bookmarked).toBe(true);
    expect(p.flagNote).toBe('x');
  });

  it('illustration: correct only when all three are right (the caller passes the result)', () => {
    const p = applyAnswer(undefined, false, [true, true, false], NOW);
    expect(p.inMistakes).toBe(true);
    expect(p.lastAnswer).toEqual([true, true, false]);
  });
});

function progressWith(entries: Record<string, Partial<CardProgress>>): ProgressMap {
  return Object.fromEntries(Object.entries(entries).map(([id, p]) => [id, { ...emptyProgress(), seen: 1, ...p }]));
}

describe('buildDailySession', () => {
  const bank: Question[] = textBank('signals', 30);

  it('picks due cards first, then new cards, up to the size', () => {
    const progress = progressWith({
      'signals-0005': { box: 2, due: '2026-12-07' },
      'signals-0006': { box: 1, due: '2026-12-01' },
      'signals-0007': { box: 3, due: '2026-12-09' }, // not due
      'signals-0008': { box: 4, due: '2026-12-07' },
    });
    const ids = buildDailySession(bank, progress, { size: 10, today: TODAY, seed: 1 });
    expect(ids).toHaveLength(10);
    for (const id of ['signals-0006', 'signals-0005', 'signals-0008']) expect(ids).toContain(id);
    expect(ids).not.toContain('signals-0007');
    // the rest are unseen
    expect(ids.filter((id) => progress[id] === undefined)).toHaveLength(7);
  });

  it('keeps the most overdue cards when more are due than fit', () => {
    const progress = progressWith({
      'signals-0001': { box: 1, due: '2026-12-01' },
      'signals-0002': { box: 2, due: '2026-12-03' },
      'signals-0003': { box: 1, due: '2026-12-07' },
      'signals-0004': { box: 3, due: '2026-12-07' },
    });
    const ids = buildDailySession(bank, progress, { size: 3, today: TODAY, seed: 5 });
    expect([...ids].sort()).toEqual(['signals-0001', 'signals-0002', 'signals-0003']);
  });

  it('shows the cards in random order, so reopening starts on a different card', () => {
    const progress = progressWith({ 'signals-0006': { box: 1, due: '2026-12-01' } }); // most overdue
    const sessions = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => buildDailySession(bank, progress, { size: 10, today: TODAY, seed }));
    for (const s of sessions) expect(s).toContain('signals-0006');
    expect(new Set(sessions.map((s) => s[0])).size).toBeGreaterThan(1);
  });

  it('caps at the session size even when many cards are due', () => {
    const progress = progressWith(Object.fromEntries(bank.map((q) => [q.id, { due: '2026-12-01' }])));
    expect(buildDailySession(bank, progress, { size: 20, today: TODAY, seed: 1 })).toHaveLength(20);
  });

  it('returns fewer cards when the bank is small, and none for an empty bank', () => {
    expect(buildDailySession(bank.slice(0, 4), {}, { size: 30, today: TODAY, seed: 1 })).toHaveLength(4);
    expect(buildDailySession([], {}, { size: 30, today: TODAY, seed: 1 })).toEqual([]);
  });

  it('bookmarked-but-unseen cards count as new', () => {
    const progress: ProgressMap = { 'signals-0001': { ...emptyProgress(), bookmarked: true } };
    expect(buildDailySession(bank.slice(0, 1), progress, { size: 10, today: TODAY, seed: 1 })).toEqual(['signals-0001']);
  });

  it('is deterministic for a seed', () => {
    const a = buildDailySession(bank, {}, { size: 10, today: TODAY, seed: 42 });
    const b = buildDailySession(bank, {}, { size: 10, today: TODAY, seed: 42 });
    expect(a).toEqual(b);
  });
});

describe('buildCategorySession', () => {
  it('includes every card of the category, in random order', () => {
    const bank = [...textBank('signals', 6), ...textBank('expressways', 3)];
    const progress = progressWith({
      'signals-0001': { box: 5, seen: 5, correct: 5 },
      'signals-0002': { box: 1, seen: 3, correct: 0, inMistakes: true },
      'signals-0003': { box: 2, seen: 4, correct: 2 },
      'signals-0004': { box: 2, seen: 4, correct: 3 },
    });
    const ids = buildCategorySession(bank, progress, 'signals', 7);
    expect([...ids].sort()).toEqual(bank.slice(0, 6).map((q) => q.id));
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => buildCategorySession(bank, progress, 'signals', seed)[0]));
    expect(firsts.size).toBeGreaterThan(1);
    expect(buildCategorySession(bank, progress, 'signals', 7)).toEqual(ids); // same seed, same order
  });
});

describe('buildMistakesSession', () => {
  it('contains exactly the cards on the Mistakes list', () => {
    const bank = textBank('signals', 5);
    const progress = progressWith({ 'signals-0002': { inMistakes: true }, 'signals-0004': { inMistakes: true }, 'signals-0005': { inMistakes: false } });
    expect(buildMistakesSession(bank, progress, 1).sort()).toEqual(['signals-0002', 'signals-0004']);
    expect(buildMistakesSession(bank, {}, 1)).toEqual([]);
  });
});

describe('allocateProportional', () => {
  it('sums to n, never exceeds group size, and is proportional', () => {
    const sizes = [40, 20, 20, 10, 5, 3, 2];
    const alloc = allocateProportional(sizes, 50, mulberry32(3));
    expect(alloc.reduce((a, b) => a + b, 0)).toBe(50);
    alloc.forEach((a, i) => expect(a).toBeLessThanOrEqual(sizes[i]));
    expect(alloc[0]).toBe(20);
    expect(alloc[1]).toBe(10);
  });

  it('takes everything when n exceeds the total', () => {
    expect(allocateProportional([3, 2], 90, mulberry32(1))).toEqual([3, 2]);
    expect(allocateProportional([], 90, mulberry32(1))).toEqual([]);
  });
});

describe('buildMockExam', () => {
  // A realistic bank: ~300 text questions spread unevenly over every text category + 15 illustration.
  const SIZE_PATTERN = [30, 30, 20, 20, 20, 25, 20, 10, 25, 15, 25, 10, 15, 10, 10, 10, 5];
  const textCats = CATEGORY_IDS.filter((c) => c !== 'hazard');
  const sizes = textCats.map((_, i) => SIZE_PATTERN[i % SIZE_PATTERN.length]);
  const bank: Question[] = [...textCats.flatMap((c, i) => textBank(c, sizes[i])), ...illBank(15)];

  it('selects 90 text + 5 illustration, illustration last, no duplicates', () => {
    const ids = buildMockExam(bank, { seed: 123 });
    expect(ids).toHaveLength(95);
    expect(new Set(ids).size).toBe(95);
    const byId = new Map(bank.map((q) => [q.id, q]));
    const types = ids.map((id) => byId.get(id)!.type);
    expect(types.slice(0, 90).every((t) => t === 'text')).toBe(true);
    expect(types.slice(90).every((t) => t === 'illustration')).toBe(true);
  });

  it('spreads text questions across categories in proportion to bank size', () => {
    const ids = buildMockExam(bank, { seed: 9 });
    const counts = new Map<string, number>();
    for (const id of ids.slice(0, 90)) {
      const cat = id.replace(/-\d{4}$/, '');
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const total = sizes.reduce((a, b) => a + b, 0);
    textCats.forEach((c, i) => {
      const expected = (sizes[i] * 90) / total;
      expect(Math.abs((counts.get(c) ?? 0) - expected)).toBeLessThan(1);
    });
  });

  it('is reproducible with a seed and varies between seeds', () => {
    expect(buildMockExam(bank, { seed: 5 })).toEqual(buildMockExam(bank, { seed: 5 }));
    expect(buildMockExam(bank, { seed: 5 })).not.toEqual(buildMockExam(bank, { seed: 6 }));
  });

  it('degrades gracefully with a small bank', () => {
    const small = [...textBank('signals', 7), textQ('expressways-0001', 'expressways'), ...illBank(2)];
    const ids = buildMockExam(small, { seed: 1 });
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids.slice(8)).toEqual(expect.arrayContaining(['scene-0001', 'scene-0002']));
    expect(buildMockExam([], { seed: 1 })).toEqual([]);
    expect(buildMockExam(illBank(8), { seed: 1 })).toHaveLength(5);
  });
});

describe('buildSetSession (favourites / often missed / numbers)', () => {
  // Mixed bank: plain text, number questions (digit or trap "number"), often-missed flags, an illustration.
  // Fixture statements default to the id (which has digits), so give the plain ones a digit-free statement.
  const plain = textBank('signals', 4).map((q) => ({ ...q, statement: '信号に従う。', reading: '信号に従う。' }));
  const numbers = [
    textQ('speed-distance-0001', 'speed-distance', true, { statement: '最高速度は時速60キロメートルである。' }),
    textQ('speed-distance-0002', 'speed-distance', false, { statement: '車間距離は十分にとる。', trap: 'number' }),
    textQ('parking-stopping-0001', 'parking-stopping', true, { statement: '交差点から５メートル以内は駐車禁止。' }),
  ];
  const often = [
    textQ('overtaking-0001', 'overtaking', false, { statement: '追越し禁止。', oftenMissed: true }),
    textQ('overtaking-0002', 'overtaking', true, { statement: '1台なら追い越してよい。', oftenMissed: true }),
  ];
  const favs = [
    textQ('fav-0001', 'signals', true, { statement: '黄色の灯火の信号では止まる。', favorite: true, verified: true }),
    textQ('fav-0002', 'parking-stopping', false, { statement: '坂の頂上付近は駐車禁止。', favorite: true, verified: true }),
  ];
  const ill = illBank(1);
  const bank: Question[] = [...plain, ...numbers, ...often, ...favs, ...ill];
  const opts = { size: 20, seed: 1 };

  it('takes only the cards in each set', () => {
    expect(buildSetSession(bank, {}, isNumberQuestion, opts).sort()).toEqual(
      ['overtaking-0002', 'parking-stopping-0001', 'speed-distance-0001', 'speed-distance-0002'].sort(),
    );
    expect(buildSetSession(bank, {}, isOftenMissed, opts).sort()).toEqual(['overtaking-0001', 'overtaking-0002']);
    expect(buildSetSession(bank, {}, isFavorite, opts).sort()).toEqual(['fav-0001', 'fav-0002']);
    // Through the contract in data/sets.ts, as the app does.
    const bySet = Object.fromEntries(QUESTION_SETS.map((s) => [s.id, buildSetSession(bank, {}, s.test, opts).length]));
    expect(bySet).toEqual({ favorites: 2, 'often-missed': 2, numbers: 4 });
  });

  it('returns nothing for an empty set', () => {
    expect(buildSetSession(textBank('signals', 5), {}, isOftenMissed, opts)).toEqual([]);
    expect(buildSetSession(textBank('signals', 5), {}, isFavorite, opts)).toEqual([]);
    expect(buildSetSession([], {}, isNumberQuestion, opts)).toEqual([]);
  });

  it('caps the session at the chosen size', () => {
    const many = textBank('speed-distance', 40).map((q) => ({ ...q, trap: 'number' as const }));
    for (const size of [10, 20, 30]) expect(buildSetSession(many, {}, isNumberQuestion, { size, seed: 3 })).toHaveLength(size);
    expect(buildSetSession(many, {}, isNumberQuestion, { size: 0, seed: 3 })).toEqual([]);
  });

  it('picks weakest first when capped: mistakes / last wrong, then shaky, then unseen, then well known', () => {
    const qs = textBank('speed-distance', 8).map((q) => ({ ...q, trap: 'number' as const }));
    const id = (n: number) => qs[n - 1].id;
    const progress: ProgressMap = {};
    const p = (over: Partial<CardProgress>): CardProgress => ({ ...emptyProgress(), seen: 4, correct: 4, due: TODAY, ...over });
    progress[id(1)] = p({ box: 5, correct: 4, streak: 4 }); // well known (box 5, 100%)
    progress[id(2)] = p({ box: 4, correct: 3, streak: 3 }); // shaky: 3/4 = 75% accuracy
    progress[id(3)] = p({ box: 1, correct: 2, lastCorrect: false, inMistakes: true }); // mistake
    progress[id(4)] = p({ box: 2, correct: 3, streak: 1, inMistakes: false, lastCorrect: true }); // shaky (box 2)
    progress[id(5)] = p({ box: 3, correct: 2, streak: 1, lastCorrect: false }); // last answered wrong
    progress[id(6)] = p({ box: 4, correct: 4, streak: 4 }); // well known, lower box than #1
    // 7 and 8 unseen
    const pick = (size: number) => buildSetSession(qs, progress, isNumberQuestion, { size, seed: 9 }).sort();
    expect(pick(2)).toEqual([id(3), id(5)].sort()); // tier 0
    expect(pick(3)).toEqual([id(3), id(5), id(4)].sort()); // then shaky box 2
    expect(pick(4)).toEqual([id(3), id(5), id(4), id(2)].sort()); // then shaky 75%
    expect(pick(6)).toEqual([id(3), id(5), id(4), id(2), id(7), id(8)].sort()); // then unseen
    expect(pick(7)).toEqual([id(3), id(5), id(4), id(2), id(7), id(8), id(6)].sort()); // then well known, lower box first
    expect(pick(20)).toHaveLength(8);
  });

  it('shows the picked cards in random order, so the weakest card is not always first', () => {
    const qs = textBank('speed-distance', 10).map((q) => ({ ...q, trap: 'number' as const }));
    const progress: ProgressMap = { [qs[0].id]: { ...emptyProgress(), seen: 2, correct: 0, box: 1, lastCorrect: false, inMistakes: true } };
    const sessions = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => buildSetSession(qs, progress, isNumberQuestion, { size: 5, seed }));
    for (const s of sessions) expect(s).toContain(qs[0].id);
    expect(new Set(sessions.map((s) => s[0])).size).toBeGreaterThan(1);
  });

  it('breaks ties randomly, so repeated sessions vary', () => {
    const qs = textBank('speed-distance', 30).map((q) => ({ ...q, trap: 'number' as const }));
    const orders = new Set([1, 2, 3, 4, 5].map((seed) => buildSetSession(qs, {}, isNumberQuestion, { size: 10, seed }).join()));
    expect(orders.size).toBeGreaterThan(1);
    // Same seed, same session.
    expect(buildSetSession(qs, {}, isNumberQuestion, { size: 10, seed: 7 })).toEqual(buildSetSession(qs, {}, isNumberQuestion, { size: 10, seed: 7 }));
  });
});
