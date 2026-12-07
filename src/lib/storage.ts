// Persistent state: per-card progress, mock history, the in-progress mock session and settings.
//
// The top of this file is pure (types, defaults, sanitising, export/import) and unit-tested.
// The bottom is a thin IndexedDB layer (idb-keyval) used only in the browser.

import { createStore, get, set, setMany, clear, type UseStore } from 'idb-keyval';
import type { Question } from '../data/schema';
import { sanitizeBackupState, type BackupState } from './backup';
import { emptyProgress, type Box, type CardProgress, type ProgressMap } from './scheduler';
import { isIllustrationChoice, type CategoryScore, type Choice } from './scoring';

// ---------------------------------------------------------------------------
// Types

export const SESSION_SIZES = [10, 20, 30] as const;
export type SessionSize = (typeof SESSION_SIZES)[number];

export interface Settings {
  /** Furigana on every Japanese UI label, and the starting state of the per-card toggle. */
  furigana: boolean;
  /** Show the English gloss by default (only ever shown after answering). */
  english: boolean;
  sessionSize: SessionSize;
  /** 50-minute countdown on by default in the mock exam. */
  mockTimer: boolean;
  /** The user's exam day, "YYYY-MM-DD" (Home shows a countdown and a daily target); null = not set. */
  examDate: string | null;
  /** Schema version of the saved settings, for one-time migrations (see `migrateSettings`). */
  version: number;
}

/**
 * Settings schema version.
 *  1 (no `version` field): furigana off by default.
 *  2: furigana on by default — settings saved under v1 get furigana turned on once.
 */
export const SETTINGS_VERSION = 2;

export const DEFAULT_SETTINGS: Settings = { furigana: true, english: false, sessionSize: 20, mockTimer: false, examDate: null, version: SETTINGS_VERSION };

export const MOCK_DURATION_MS = 50 * 60 * 1000;

export interface MockSession {
  id: string;
  startedAt: string;
  questionIds: string[];
  answers: Record<string, Choice>;
  index: number;
  timerEnabled: boolean;
  /** Remaining time when the timer is on; null otherwise. */
  remainingMs: number | null;
  updatedAt: string;
}

export interface MockHistoryEntry {
  id: string;
  date: string; // ISO timestamp of submission
  score: number; // out of 100
  points: number;
  maxPoints: number;
  passed: boolean;
  total: number; // number of cards
  unanswered: number;
  textCorrect: number;
  textTotal: number;
  illustrationCorrect: number;
  illustrationTotal: number;
  perCategory: Record<string, CategoryScore>;
  /** Cards not fully correct, with what the user chose (null = unanswered). */
  missed: { id: string; choice: Choice | null }[];
  timed: boolean;
  /** Time used, when the timer was on. */
  elapsedMs: number | null;
}

export interface AppData {
  progress: ProgressMap;
  mockHistory: MockHistoryEntry[];
  mockSession: MockSession | null;
  settings: Settings;
}

export function emptyAppData(): AppData {
  return { progress: {}, mockHistory: [], mockSession: null, settings: { ...DEFAULT_SETTINGS } };
}

// ---------------------------------------------------------------------------
// Sanitising (used on load and on import). Invalid parts are dropped or reset to defaults.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isNonNegInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);

function sanitizeChoice(v: unknown): Choice | null {
  if (typeof v === 'boolean') return v;
  if (isIllustrationChoice(v)) return [v[0], v[1], v[2]];
  return null;
}

/** Returns a clean CardProgress, or null if the value is not recognisably a progress record. */
export function sanitizeCardProgress(v: unknown): CardProgress | null {
  if (!isObj(v)) return null;
  const box = v.box;
  if (!(typeof box === 'number' && Number.isInteger(box) && box >= 1 && box <= 5)) return null;
  if (!isNonNegInt(v.seen) || !isNonNegInt(v.correct) || v.correct > v.seen) return null;
  const base = emptyProgress();
  return {
    ...base,
    box: box as Box,
    due: isDay(v.due) ? v.due : null,
    seen: v.seen,
    correct: v.correct,
    lastAnswer: sanitizeChoice(v.lastAnswer),
    lastCorrect: typeof v.lastCorrect === 'boolean' ? v.lastCorrect : null,
    lastSeen: strOrNull(v.lastSeen),
    streak: isNonNegInt(v.streak) ? v.streak : 0,
    inMistakes: v.inMistakes === true,
    bookmarked: v.bookmarked === true,
    flagNote: strOrNull(v.flagNote),
    flaggedAt: strOrNull(v.flaggedAt),
  };
}

export function sanitizeProgress(v: unknown): { progress: ProgressMap; dropped: number } {
  const progress: ProgressMap = {};
  let dropped = 0;
  if (!isObj(v)) return { progress, dropped };
  for (const [id, raw] of Object.entries(v)) {
    const p = sanitizeCardProgress(raw);
    if (p) progress[id] = p;
    else dropped++;
  }
  return { progress, dropped };
}

/**
 * Clean saved settings and bring them up to SETTINGS_VERSION.
 * `migrated` is true when saved settings from an older version were changed and should be written back,
 * so each migration runs only once and the user's later choices are respected.
 */
export function migrateSettings(v: unknown): { settings: Settings; migrated: boolean } {
  const s = { ...DEFAULT_SETTINGS };
  if (!isObj(v)) return { settings: s, migrated: false };
  if (typeof v.furigana === 'boolean') s.furigana = v.furigana;
  if (typeof v.english === 'boolean') s.english = v.english;
  if (SESSION_SIZES.includes(v.sessionSize as SessionSize)) s.sessionSize = v.sessionSize as SessionSize;
  if (typeof v.mockTimer === 'boolean') s.mockTimer = v.mockTimer;
  if (isDay(v.examDate)) s.examDate = v.examDate;
  const from = isNonNegInt(v.version) && v.version > 0 ? v.version : 1;
  // v1 → v2: furigana became the default; turn it on once for settings saved before.
  if (from < 2) s.furigana = true;
  s.version = Math.max(from, SETTINGS_VERSION);
  return { settings: s, migrated: from < SETTINGS_VERSION };
}

export function sanitizeSettings(v: unknown): Settings {
  return migrateSettings(v).settings;
}

function sanitizeCategoryScores(v: unknown): Record<string, CategoryScore> {
  const out: Record<string, CategoryScore> = {};
  if (!isObj(v)) return out;
  for (const [k, s] of Object.entries(v)) {
    if (isObj(s) && isNonNegInt(s.correct) && isNonNegInt(s.total)) out[k] = { correct: s.correct, total: s.total };
  }
  return out;
}

export function sanitizeHistoryEntry(v: unknown): MockHistoryEntry | null {
  if (!isObj(v)) return null;
  if (typeof v.date !== 'string' || typeof v.score !== 'number' || typeof v.passed !== 'boolean') return null;
  const missed = Array.isArray(v.missed)
    ? v.missed.filter(isObj).flatMap((m) => (typeof m.id === 'string' ? [{ id: m.id, choice: sanitizeChoice(m.choice) }] : []))
    : [];
  return {
    id: typeof v.id === 'string' ? v.id : v.date,
    date: v.date,
    score: v.score,
    points: typeof v.points === 'number' ? v.points : v.score,
    maxPoints: typeof v.maxPoints === 'number' ? v.maxPoints : 100,
    passed: v.passed,
    total: isNonNegInt(v.total) ? v.total : 0,
    unanswered: isNonNegInt(v.unanswered) ? v.unanswered : 0,
    textCorrect: isNonNegInt(v.textCorrect) ? v.textCorrect : 0,
    textTotal: isNonNegInt(v.textTotal) ? v.textTotal : 0,
    illustrationCorrect: isNonNegInt(v.illustrationCorrect) ? v.illustrationCorrect : 0,
    illustrationTotal: isNonNegInt(v.illustrationTotal) ? v.illustrationTotal : 0,
    perCategory: sanitizeCategoryScores(v.perCategory),
    missed,
    timed: v.timed === true,
    elapsedMs: typeof v.elapsedMs === 'number' ? v.elapsedMs : null,
  };
}

export function sanitizeHistory(v: unknown): MockHistoryEntry[] {
  if (!Array.isArray(v)) return [];
  return v.map(sanitizeHistoryEntry).filter((x): x is MockHistoryEntry => x !== null);
}

export function sanitizeMockSession(v: unknown): MockSession | null {
  if (!isObj(v)) return null;
  if (!Array.isArray(v.questionIds) || !v.questionIds.every((x) => typeof x === 'string') || v.questionIds.length === 0) return null;
  const answers: Record<string, Choice> = {};
  if (isObj(v.answers)) {
    for (const [id, c] of Object.entries(v.answers)) {
      const choice = sanitizeChoice(c);
      if (choice !== null) answers[id] = choice;
    }
  }
  const ids = v.questionIds as string[];
  const index = isNonNegInt(v.index) ? Math.min(v.index, ids.length - 1) : 0;
  const timerEnabled = v.timerEnabled === true;
  return {
    id: typeof v.id === 'string' ? v.id : String(Date.now()),
    startedAt: typeof v.startedAt === 'string' ? v.startedAt : new Date().toISOString(),
    questionIds: ids,
    answers,
    index,
    timerEnabled,
    remainingMs: timerEnabled && typeof v.remainingMs === 'number' ? Math.max(0, v.remainingMs) : timerEnabled ? MOCK_DURATION_MS : null,
    updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : new Date().toISOString(),
  };
}

/**
 * Drop question ids that are no longer in the bank (the bank can change between builds).
 * Returns null when nothing playable is left.
 */
export function reconcileMockSession(s: MockSession, hasQuestion: (id: string) => boolean): MockSession | null {
  const ids = s.questionIds.filter(hasQuestion);
  if (ids.length === 0) return null;
  if (ids.length === s.questionIds.length) return s;
  const current = s.questionIds[s.index];
  const answers: Record<string, Choice> = {};
  for (const id of ids) if (id in s.answers) answers[id] = s.answers[id];
  const idx = ids.indexOf(current);
  return { ...s, questionIds: ids, answers, index: idx >= 0 ? idx : Math.min(s.index, ids.length - 1) };
}

// ---------------------------------------------------------------------------
// Export / import of progress

export const EXPORT_FORMAT = 'honmen-gakka-progress';
export const EXPORT_FORMAT_VERSION = 1;

export interface ExportMeta {
  appVersion: string;
  dataVersion: string;
  now?: Date;
}

export interface ProgressExport {
  format: typeof EXPORT_FORMAT;
  formatVersion: number;
  appVersion: string;
  dataVersion: string;
  exportedAt: string;
  progress: ProgressMap;
  mockHistory: MockHistoryEntry[];
  mockSession: MockSession | null;
  settings: Settings;
}

export function buildProgressExport(data: AppData, meta: ExportMeta): ProgressExport {
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    appVersion: meta.appVersion,
    dataVersion: meta.dataVersion,
    exportedAt: (meta.now ?? new Date()).toISOString(),
    progress: data.progress,
    mockHistory: data.mockHistory,
    mockSession: data.mockSession,
    settings: data.settings,
  };
}

export interface ImportSummary {
  exportedAt: string;
  appVersion: string;
  dataVersion: string;
  cards: number; // cards with any record
  answered: number; // cards answered at least once
  mocks: number;
  bookmarks: number;
  flags: number;
  droppedEntries: number;
}

/** `error` is a Japanese / English message with furigana markup (render it with `Ja`). */
export type ImportResult = { ok: true; data: AppData; summary: ImportSummary } | { ok: false; error: string };

/** Parse and validate an exported progress file. Never throws. */
export function parseProgressImport(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSONとして{読|よ}み{込|こ}めません / Not a valid JSON file.' };
  }
  if (!isObj(raw)) return { ok: false, error: 'ファイルの{形式|けいしき}が{違|ちが}います / Unexpected file contents.' };
  if (raw.format !== EXPORT_FORMAT) return { ok: false, error: '{学習|がくしゅう}{記録|きろく}のファイルではありません / This is not a progress export from this app.' };
  if (typeof raw.formatVersion !== 'number' || raw.formatVersion > EXPORT_FORMAT_VERSION)
    return { ok: false, error: 'このファイルは{新|あたら}しいバージョンのアプリで{作|つく}られています / The file was made by a newer version of the app.' };
  if (!isObj(raw.progress)) return { ok: false, error: '{学習|がくしゅう}{記録|きろく} (progress) がありません / The file has no progress data.' };
  if (raw.mockHistory !== undefined && !Array.isArray(raw.mockHistory))
    return { ok: false, error: '{模擬|もぎ}{試験|しけん}の{履歴|りれき}が{不正|ふせい}です / mockHistory is not a list.' };

  const { progress, dropped } = sanitizeProgress(raw.progress);
  const mockHistory = sanitizeHistory(raw.mockHistory);
  const data: AppData = {
    progress,
    mockHistory,
    mockSession: sanitizeMockSession(raw.mockSession),
    settings: sanitizeSettings(raw.settings),
  };
  const entries = Object.values(progress);
  return {
    ok: true,
    data,
    summary: {
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
      appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : '',
      dataVersion: typeof raw.dataVersion === 'string' ? raw.dataVersion : '',
      cards: entries.length,
      answered: entries.filter((p) => p.seen > 0).length,
      mocks: mockHistory.length,
      bookmarks: entries.filter((p) => p.bookmarked).length,
      flags: entries.filter((p) => p.flagNote !== null).length,
      droppedEntries: dropped + (Array.isArray(raw.mockHistory) ? raw.mockHistory.length - mockHistory.length : 0),
    },
  };
}

// ---------------------------------------------------------------------------
// Export of flagged questions ("question looks wrong")

export interface FlagExport {
  format: 'honmen-gakka-flags';
  appVersion: string;
  dataVersion: string;
  exportedAt: string;
  flags: {
    id: string;
    type: 'text' | 'illustration' | 'unknown';
    category: string | null;
    statement?: string;
    answer?: boolean;
    scene?: string;
    statements?: { text: string; answer: boolean }[];
    source?: string;
    note: string;
    flaggedAt: string | null;
  }[];
}

export function buildFlagExport(questions: readonly Question[], progress: ProgressMap, meta: ExportMeta): FlagExport {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const flags: FlagExport['flags'] = Object.entries(progress)
    .filter(([, p]) => p.flagNote !== null)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, p]) => {
      const q = byId.get(id);
      const note = p.flagNote ?? '';
      if (!q) return { id, type: 'unknown', category: null, note, flaggedAt: p.flaggedAt };
      if (q.type === 'text')
        return { id, type: 'text', category: q.category, statement: q.statement, answer: q.answer, source: q.source, note, flaggedAt: p.flaggedAt };
      return {
        id,
        type: 'illustration',
        category: q.category,
        scene: q.scene,
        statements: q.statements.map((s) => ({ text: s.text, answer: s.answer })),
        source: q.source,
        note,
        flaggedAt: p.flaggedAt,
      };
    });
  return {
    format: 'honmen-gakka-flags',
    appVersion: meta.appVersion,
    dataVersion: meta.dataVersion,
    exportedAt: (meta.now ?? new Date()).toISOString(),
    flags,
  };
}

/** e.g. "honmen-progress-20261207-0930.json" (local time). */
export function exportFileName(prefix: string, now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${prefix}-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`;
}

// ---------------------------------------------------------------------------
// Small pure updates used by the app

export function updateCard(progress: ProgressMap, id: string, f: (p: CardProgress) => CardProgress): ProgressMap {
  return { ...progress, [id]: f(progress[id] ?? emptyProgress()) };
}

export function setBookmark(progress: ProgressMap, id: string, on: boolean): ProgressMap {
  return updateCard(progress, id, (p) => ({ ...p, bookmarked: on }));
}

export function setFlag(progress: ProgressMap, id: string, note: string | null, now: Date = new Date()): ProgressMap {
  return updateCard(progress, id, (p) => ({ ...p, flagNote: note === null ? null : note.trim().slice(0, 500), flaggedAt: note === null ? null : now.toISOString() }));
}

// ---------------------------------------------------------------------------
// IndexedDB layer (browser only). A dedicated database name keeps this app's data apart from other
// apps on the same origin (e.g. several GitHub Pages projects under one user.github.io).

// `backup` (last export / reminder snooze) is device bookkeeping: kept apart from AppData, so it is neither exported
// nor replaced by an import.
const KEYS = { progress: 'progress', mockHistory: 'mockHistory', mockSession: 'mockSession', settings: 'settings', backup: 'backup' } as const;

let store: UseStore | null = null;
function db(): UseStore {
  store ??= createStore('honmen-gakka', 'state');
  return store;
}

export async function loadAppData(): Promise<AppData> {
  const [progress, mockHistory, mockSession, settings] = await Promise.all([
    get(KEYS.progress, db()),
    get(KEYS.mockHistory, db()),
    get(KEYS.mockSession, db()),
    get(KEYS.settings, db()),
  ]);
  const migration = migrateSettings(settings);
  // Write migrated settings back once, so the migration never runs again over the user's later choices.
  if (migration.migrated) await saveSettings(migration.settings).catch((e: unknown) => console.warn('could not save migrated settings', e));
  return {
    progress: sanitizeProgress(progress).progress,
    mockHistory: sanitizeHistory(mockHistory),
    mockSession: sanitizeMockSession(mockSession),
    settings: migration.settings,
  };
}

export const saveProgress = (p: ProgressMap) => set(KEYS.progress, p, db());
export const saveMockHistory = (h: MockHistoryEntry[]) => set(KEYS.mockHistory, h, db());
export const saveMockSession = (s: MockSession | null) => set(KEYS.mockSession, s, db());
export const saveSettings = (s: Settings) => set(KEYS.settings, s, db());
export const loadBackupState = async (): Promise<BackupState> => sanitizeBackupState(await get(KEYS.backup, db()));
export const saveBackupState = (s: BackupState) => set(KEYS.backup, s, db());

export async function replaceAppData(d: AppData): Promise<void> {
  await setMany(
    [
      [KEYS.progress, d.progress],
      [KEYS.mockHistory, d.mockHistory],
      [KEYS.mockSession, d.mockSession],
      [KEYS.settings, d.settings],
    ],
    db(),
  );
}

export const clearAppData = () => clear(db());
