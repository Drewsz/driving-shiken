// Exam countdown and daily target (Home). Pure functions only.

/** Bounds for the daily target, in cards. */
export const TARGET_MIN = 10;
export const TARGET_MAX = 150;

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(dayNumber(s));

/** Days since the epoch for a "YYYY-MM-DD" calendar day (UTC arithmetic, so DST never matters). */
function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  // Reject impossible dates such as 2026-02-31 (Date.UTC would roll them over).
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return NaN;
  return t / 86_400_000;
}

/** Whole calendar days from `from` to `to` ("YYYY-MM-DD"); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round(dayNumber(to) - dayNumber(from));
}

export type ExamPlan =
  /** No (valid) exam date set. */
  | { kind: 'none' }
  /** The exam date is in the past: prompt to update it. */
  | { kind: 'past'; daysAgo: number }
  | { kind: 'today' }
  /** `target` = cards to study today: ceil(remaining / daysLeft), clamped to [min, max]. */
  | { kind: 'upcoming'; daysLeft: number; remaining: number; target: number };

/**
 * Countdown and today's target.
 * @param examDate  "YYYY-MM-DD" or null
 * @param today     local "YYYY-MM-DD"
 * @param remaining cards not yet mastered (unseen or box < 4)
 */
export function examPlan(
  examDate: string | null | undefined,
  today: string,
  remaining: number,
  { min = TARGET_MIN, max = TARGET_MAX }: { min?: number; max?: number } = {},
): ExamPlan {
  if (!isDay(examDate) || !isDay(today)) return { kind: 'none' };
  const daysLeft = daysBetween(today, examDate);
  if (daysLeft < 0) return { kind: 'past', daysAgo: -daysLeft };
  if (daysLeft === 0) return { kind: 'today' };
  const left = Math.max(0, Math.floor(remaining));
  const target = Math.min(max, Math.max(min, Math.ceil(left / daysLeft)));
  return { kind: 'upcoming', daysLeft, remaining: left, target };
}
