import { describe, expect, it } from 'vitest';
import {
  BACKUP_MIN_ANSWERS,
  daysSinceExport,
  EMPTY_BACKUP_STATE,
  markExported,
  sanitizeBackupState,
  shouldShowBackupReminder,
  snoozeBackup,
  type ReminderInput,
} from './backup';

const NOW = new Date('2026-12-07T09:00:00.000Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const base: ReminderInput = { backup: EMPTY_BACKUP_STATE, answers: 50, lastAnswerAt: daysAgo(0), now: NOW, inSession: false };
const show = (patch: Partial<ReminderInput>) => shouldShowBackupReminder({ ...base, ...patch });

describe('backup reminder', () => {
  it('never exported: shows once there are 20 answers', () => {
    expect(BACKUP_MIN_ANSWERS).toBe(20);
    expect(show({ answers: 0, lastAnswerAt: null })).toBe(false);
    expect(show({ answers: 19 })).toBe(false);
    expect(show({ answers: 20 })).toBe(true);
  });

  it('exported: shows 7 days after the last export', () => {
    expect(show({ backup: { lastExportAt: daysAgo(6.9), snoozedUntil: null } })).toBe(false);
    expect(show({ backup: { lastExportAt: daysAgo(7), snoozedUntil: null } })).toBe(true);
    expect(show({ backup: { lastExportAt: daysAgo(30), snoozedUntil: null }, answers: 3 })).toBe(true);
  });

  it('does not nag when nothing was answered since the last export', () => {
    expect(show({ backup: { lastExportAt: daysAgo(10), snoozedUntil: null }, lastAnswerAt: daysAgo(11) })).toBe(false);
    expect(show({ backup: { lastExportAt: daysAgo(10), snoozedUntil: null }, lastAnswerAt: daysAgo(9) })).toBe(true);
  });

  it('never shows during a session', () => {
    expect(show({ inSession: true })).toBe(false);
    expect(show({ inSession: true, backup: { lastExportAt: daysAgo(30), snoozedUntil: null } })).toBe(false);
  });

  it('"Later" snoozes it for 7 days', () => {
    const snoozed = snoozeBackup(EMPTY_BACKUP_STATE, NOW);
    expect(snoozed.snoozedUntil).toBe(new Date(NOW.getTime() + 7 * 86_400_000).toISOString());
    expect(show({ backup: snoozed })).toBe(false);
    expect(show({ backup: snoozed, now: new Date(NOW.getTime() + 6 * 86_400_000) })).toBe(false);
    expect(show({ backup: snoozed, now: new Date(NOW.getTime() + 7 * 86_400_000) })).toBe(true);
  });

  it('an export records the time and clears the snooze', () => {
    const s = markExported(NOW);
    expect(s).toEqual({ lastExportAt: NOW.toISOString(), snoozedUntil: null });
    expect(show({ backup: s })).toBe(false);
    expect(daysSinceExport(s, new Date(NOW.getTime() + 3.5 * 86_400_000))).toBe(3);
    expect(daysSinceExport(EMPTY_BACKUP_STATE, NOW)).toBeNull();
  });

  it('sanitizes stored state', () => {
    expect(sanitizeBackupState(undefined)).toEqual(EMPTY_BACKUP_STATE);
    expect(sanitizeBackupState({ lastExportAt: 'yesterday', snoozedUntil: 5 })).toEqual(EMPTY_BACKUP_STATE);
    expect(sanitizeBackupState({ lastExportAt: NOW.toISOString() })).toEqual({ lastExportAt: NOW.toISOString(), snoozedUntil: null });
  });
});
