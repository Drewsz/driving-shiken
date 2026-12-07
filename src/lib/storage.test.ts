import { describe, expect, it } from 'vitest';
import { applyAnswer, emptyProgress } from './scheduler';
import {
  buildFlagExport,
  buildProgressExport,
  DEFAULT_SETTINGS,
  emptyAppData,
  exportFileName,
  migrateSettings,
  parseProgressImport,
  reconcileMockSession,
  sanitizeCardProgress,
  sanitizeMockSession,
  sanitizeSettings,
  setBookmark,
  setFlag,
  SETTINGS_VERSION,
  type AppData,
  type MockSession,
} from './storage';
import { illQ, textQ } from './test-helpers';

const NOW = new Date(2026, 11, 7, 9, 30);
const META = { appVersion: '1.0.0', dataVersion: '20261207-abc1234', now: NOW };

function sampleData(): AppData {
  const d = emptyAppData();
  d.progress['signals-0001'] = applyAnswer(undefined, true, true, NOW);
  d.progress['scene-0001'] = applyAnswer(undefined, false, [true, false, null], NOW);
  d.progress = setBookmark(d.progress, 'signals-0002', true);
  d.progress = setFlag(d.progress, 'signals-0001', '  答えが逆かも  ', NOW);
  d.mockHistory.push({
    id: 'm1',
    date: NOW.toISOString(),
    score: 91,
    points: 91,
    maxPoints: 100,
    passed: true,
    total: 95,
    unanswered: 0,
    textCorrect: 81,
    textTotal: 90,
    illustrationCorrect: 5,
    illustrationTotal: 5,
    perCategory: { signals: { correct: 5, total: 6 } },
    missed: [{ id: 'signals-0003', choice: false }],
    timed: false,
    elapsedMs: null,
  });
  d.mockSession = {
    id: 's1',
    startedAt: NOW.toISOString(),
    questionIds: ['signals-0001', 'scene-0001'],
    answers: { 'signals-0001': true, 'scene-0001': [true, null, null] },
    index: 1,
    timerEnabled: true,
    remainingMs: 1234,
    updatedAt: NOW.toISOString(),
  };
  d.settings = { furigana: false, english: false, sessionSize: 30, mockTimer: true, examDate: '2027-01-15', version: SETTINGS_VERSION };
  return d;
}

describe('progress export / import', () => {
  it('round-trips through JSON', () => {
    const data = sampleData();
    const file = buildProgressExport(data, META);
    expect(file).toMatchObject({ format: 'honmen-gakka-progress', formatVersion: 1, appVersion: '1.0.0', dataVersion: '20261207-abc1234' });
    expect(file.exportedAt).toBe(NOW.toISOString());
    const r = parseProgressImport(JSON.stringify(file));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toEqual(data);
    expect(r.summary).toMatchObject({ cards: 3, answered: 2, mocks: 1, bookmarks: 1, flags: 1, droppedEntries: 0 });
  });

  it('rejects files that are not progress exports', () => {
    expect(parseProgressImport('not json').ok).toBe(false);
    expect(parseProgressImport('[]').ok).toBe(false);
    expect(parseProgressImport(JSON.stringify({ format: 'other', progress: {} })).ok).toBe(false);
    expect(parseProgressImport(JSON.stringify({ format: 'honmen-gakka-progress', formatVersion: 99, progress: {} })).ok).toBe(false);
    expect(parseProgressImport(JSON.stringify({ format: 'honmen-gakka-progress', formatVersion: 1 })).ok).toBe(false);
    expect(parseProgressImport(JSON.stringify({ format: 'honmen-gakka-progress', formatVersion: 1, progress: {}, mockHistory: 'x' })).ok).toBe(false);
  });

  it('drops malformed entries but keeps the rest', () => {
    const r = parseProgressImport(
      JSON.stringify({
        format: 'honmen-gakka-progress',
        formatVersion: 1,
        progress: { good: { ...emptyProgress(), seen: 2, correct: 1, box: 2 }, bad1: { box: 9, seen: 1, correct: 0 }, bad2: 'x', bad3: { box: 1, seen: 1, correct: 2 } },
        mockHistory: [{ date: 'd', score: 90, passed: true }, { nope: true }],
        settings: { sessionSize: 25, furigana: 'yes' },
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.data.progress)).toEqual(['good']);
    expect(r.data.mockHistory).toHaveLength(1);
    expect(r.data.settings).toEqual(DEFAULT_SETTINGS);
    expect(r.data.mockSession).toBeNull();
    expect(r.summary.droppedEntries).toBe(4);
  });
});

describe('sanitizers', () => {
  it('sanitizeCardProgress fills missing optional fields', () => {
    expect(sanitizeCardProgress({ box: 3, seen: 2, correct: 2, due: '2026-12-10' })).toEqual({ ...emptyProgress(), box: 3, seen: 2, correct: 2, due: '2026-12-10' });
    expect(sanitizeCardProgress({ box: 0, seen: 0, correct: 0 })).toBeNull();
  });

  it('sanitizeSettings falls back to defaults', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ sessionSize: 10, mockTimer: true })).toEqual({ ...DEFAULT_SETTINGS, sessionSize: 10, mockTimer: true });
  });

  it('furigana is on by default', () => {
    expect(DEFAULT_SETTINGS.furigana).toBe(true);
    expect(emptyAppData().settings.furigana).toBe(true);
  });

  it('sanitizeMockSession validates ids and clamps the index', () => {
    expect(sanitizeMockSession({ questionIds: [] })).toBeNull();
    const s = sanitizeMockSession({ questionIds: ['a', 'b'], index: 7, answers: { a: true, b: 'x' }, timerEnabled: true })!;
    expect(s.index).toBe(1);
    expect(s.answers).toEqual({ a: true });
    expect(s.remainingMs).toBe(50 * 60 * 1000);
  });
});

describe('settings migration', () => {
  // Settings saved by the app before furigana became the default (no version field).
  const v1 = { furigana: false, english: true, sessionSize: 10, mockTimer: true };

  it('turns furigana on once for settings saved before v2, keeping everything else', () => {
    const r = migrateSettings(v1);
    expect(r.migrated).toBe(true);
    expect(r.settings).toEqual({ furigana: true, english: true, sessionSize: 10, mockTimer: true, examDate: null, version: SETTINGS_VERSION });
  });

  it('respects the user choice after the migration has run', () => {
    // The migrated settings are saved; the user then turns furigana off and that is saved too.
    const saved = { ...migrateSettings(v1).settings, furigana: false };
    const r = migrateSettings(JSON.parse(JSON.stringify(saved)));
    expect(r.migrated).toBe(false);
    expect(r.settings.furigana).toBe(false);
    expect(migrateSettings({ ...v1, version: SETTINGS_VERSION }).settings.furigana).toBe(false);
  });

  it('nothing saved yet: defaults, nothing to write back', () => {
    expect(migrateSettings(undefined)).toEqual({ settings: DEFAULT_SETTINGS, migrated: false });
  });

  it('an old progress export also gets furigana on; a new one keeps its choice', () => {
    const old = { ...buildProgressExport(emptyAppData(), META), settings: v1 };
    const r1 = parseProgressImport(JSON.stringify(old));
    expect(r1.ok && r1.data.settings.furigana).toBe(true);
    const data = emptyAppData();
    data.settings.furigana = false;
    const r2 = parseProgressImport(JSON.stringify(buildProgressExport(data, META)));
    expect(r2.ok && r2.data.settings.furigana).toBe(false);
  });
});

describe('reconcileMockSession', () => {
  const s: MockSession = {
    id: 's',
    startedAt: '',
    questionIds: ['a', 'b', 'c'],
    answers: { a: true, b: false, c: true },
    index: 2,
    timerEnabled: false,
    remainingMs: null,
    updatedAt: '',
  };
  it('drops questions that left the bank and keeps the current card', () => {
    const r = reconcileMockSession(s, (id) => id !== 'b')!;
    expect(r.questionIds).toEqual(['a', 'c']);
    expect(r.answers).toEqual({ a: true, c: true });
    expect(r.index).toBe(1);
  });
  it('returns null when nothing is left', () => {
    expect(reconcileMockSession(s, () => false)).toBeNull();
    expect(reconcileMockSession(s, () => true)).toBe(s);
  });
});

describe('flags and bookmarks', () => {
  it('setFlag trims the note; null removes the flag', () => {
    let p = setFlag({}, 'x', '  hello ', NOW);
    expect(p.x.flagNote).toBe('hello');
    expect(p.x.flaggedAt).toBe(NOW.toISOString());
    p = setFlag(p, 'x', null, NOW);
    expect(p.x.flagNote).toBeNull();
  });

  it('buildFlagExport lists flagged questions with their text', () => {
    const qs = [textQ('signals-0001', 'signals', false), illQ('scene-0001', [true, false, true])];
    let progress = setFlag({}, 'signals-0001', '数字が違う', NOW);
    progress = setFlag(progress, 'scene-0001', '', NOW);
    progress = setFlag(progress, 'gone-0001', 'removed question', NOW);
    progress = setBookmark(progress, 'signals-0002', true);
    const out = buildFlagExport(qs, progress, META);
    expect(out.format).toBe('honmen-gakka-flags');
    expect(out.dataVersion).toBe('20261207-abc1234');
    expect(out.flags.map((f) => f.id)).toEqual(['gone-0001', 'scene-0001', 'signals-0001']);
    expect(out.flags[2]).toMatchObject({ type: 'text', statement: 'signals-0001。', answer: false, note: '数字が違う' });
    expect(out.flags[1]).toMatchObject({ type: 'illustration', scene: 'scene', note: '' });
    expect(out.flags[1].statements).toHaveLength(3);
    expect(out.flags[0]).toMatchObject({ type: 'unknown', note: 'removed question' });
  });
});

describe('exportFileName', () => {
  it('uses local date and time', () => {
    expect(exportFileName('honmen-progress', NOW)).toBe('honmen-progress-20261207-0930.json');
  });
});
