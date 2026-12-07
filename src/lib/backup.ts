// Weekly backup reminder (Home banner "進捗をバックアップしましょう"). Pure functions only.
// The state lives in its own IndexedDB key (see storage.ts); it is device bookkeeping, not part of the export.

export const BACKUP_INTERVAL_DAYS = 7;
/** Before the first export, remind only once there is this much to lose. */
export const BACKUP_MIN_ANSWERS = 20;

const DAY_MS = 86_400_000;

export interface BackupState {
  /** ISO time of the last progress export (Settings or the banner); null = never. */
  lastExportAt: string | null;
  /** ISO time until which the banner stays hidden ("あとで / Later"). */
  snoozedUntil: string | null;
}

export const EMPTY_BACKUP_STATE: BackupState = { lastExportAt: null, snoozedUntil: null };

const time = (iso: string | null | undefined): number | null => {
  if (typeof iso !== 'string') return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};

export function sanitizeBackupState(v: unknown): BackupState {
  if (typeof v !== 'object' || v === null) return { ...EMPTY_BACKUP_STATE };
  const r = v as Record<string, unknown>;
  const iso = (x: unknown) => (typeof x === 'string' && time(x) !== null ? x : null);
  return { lastExportAt: iso(r.lastExportAt), snoozedUntil: iso(r.snoozedUntil) };
}

export interface ReminderInput {
  backup: BackupState;
  /** Total answers given (all cards). */
  answers: number;
  /** ISO time of the latest answer, if any. */
  lastAnswerAt: string | null;
  now: Date;
  /** A study or mock session is in progress: never interrupt it. */
  inSession: boolean;
}

/**
 * Show the reminder when
 *  - no session is in progress and the reminder is not snoozed, and
 *  - never exported: once there are ≥ BACKUP_MIN_ANSWERS answers;
 *    exported before: ≥ BACKUP_INTERVAL_DAYS since then, and something was answered after that export.
 */
export function shouldShowBackupReminder({ backup, answers, lastAnswerAt, now, inSession }: ReminderInput): boolean {
  if (inSession || answers <= 0) return false;
  const t = now.getTime();
  const snooze = time(backup.snoozedUntil);
  if (snooze !== null && t < snooze) return false;
  const last = time(backup.lastExportAt);
  if (last === null) return answers >= BACKUP_MIN_ANSWERS;
  if (t - last < BACKUP_INTERVAL_DAYS * DAY_MS) return false;
  const activity = time(lastAnswerAt);
  return activity === null || activity > last;
}

/** "あとで / Later": hide the banner for BACKUP_INTERVAL_DAYS. */
export function snoozeBackup(s: BackupState, now: Date = new Date()): BackupState {
  return { ...s, snoozedUntil: new Date(now.getTime() + BACKUP_INTERVAL_DAYS * DAY_MS).toISOString() };
}

/** After a successful export. Clears any snooze. */
export function markExported(now: Date = new Date()): BackupState {
  return { lastExportAt: now.toISOString(), snoozedUntil: null };
}

/** Whole days since the last export (rounded down), or null if never exported. */
export function daysSinceExport(s: BackupState, now: Date = new Date()): number | null {
  const last = time(s.lastExportAt);
  return last === null ? null : Math.max(0, Math.floor((now.getTime() - last) / DAY_MS));
}
