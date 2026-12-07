import { describe, expect, it } from 'vitest';
import { daysBetween, examPlan, TARGET_MAX, TARGET_MIN } from './plan';

const TODAY = '2026-12-07';

describe('daysBetween', () => {
  it('counts calendar days across months, years and DST changes', () => {
    expect(daysBetween(TODAY, TODAY)).toBe(0);
    expect(daysBetween(TODAY, '2026-12-08')).toBe(1);
    expect(daysBetween(TODAY, '2027-01-07')).toBe(31);
    expect(daysBetween('2026-12-08', TODAY)).toBe(-1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2); // leap year
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2); // US DST switch weekend
  });
});

describe('examPlan (countdown and daily target)', () => {
  it('is "none" without a valid date', () => {
    expect(examPlan(null, TODAY, 100)).toEqual({ kind: 'none' });
    expect(examPlan(undefined, TODAY, 100)).toEqual({ kind: 'none' });
    expect(examPlan('', TODAY, 100)).toEqual({ kind: 'none' });
    expect(examPlan('next week', TODAY, 100)).toEqual({ kind: 'none' });
    expect(examPlan('2026-02-31', TODAY, 100)).toEqual({ kind: 'none' });
  });

  it('handles exam day and past dates', () => {
    expect(examPlan(TODAY, TODAY, 100)).toEqual({ kind: 'today' });
    expect(examPlan('2026-12-06', TODAY, 100)).toEqual({ kind: 'past', daysAgo: 1 });
    expect(examPlan('2026-11-07', TODAY, 0)).toEqual({ kind: 'past', daysAgo: 30 });
  });

  it('spreads the cards still to master over the days left, rounding up', () => {
    expect(examPlan('2026-12-17', TODAY, 300)).toEqual({ kind: 'upcoming', daysLeft: 10, remaining: 300, target: 30 });
    expect(examPlan('2026-12-17', TODAY, 301)).toMatchObject({ target: 31 });
    expect(examPlan('2026-12-14', TODAY, 100)).toMatchObject({ daysLeft: 7, target: 15 }); // 14.3 → 15
  });

  it('clamps the target to 10–150', () => {
    expect(TARGET_MIN).toBe(10);
    expect(TARGET_MAX).toBe(150);
    expect(examPlan('2027-06-01', TODAY, 50)).toMatchObject({ target: 10 }); // far away
    expect(examPlan('2026-12-17', TODAY, 0)).toMatchObject({ remaining: 0, target: 10 }); // everything mastered
    expect(examPlan('2026-12-08', TODAY, 405)).toMatchObject({ daysLeft: 1, target: 150 }); // tomorrow
    expect(examPlan('2026-12-17', TODAY, 300, { min: 5, max: 20 })).toMatchObject({ target: 20 });
  });

  it('treats a negative or fractional remaining count sanely', () => {
    expect(examPlan('2026-12-17', TODAY, -3)).toMatchObject({ remaining: 0, target: 10 });
    expect(examPlan('2026-12-09', TODAY, 41.7)).toMatchObject({ remaining: 41, target: 21 });
  });
});
