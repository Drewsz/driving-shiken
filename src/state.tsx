// App-wide state: progress, settings, mock history and the in-progress mock session, plus device bookkeeping
// (last export / backup reminder, persistent-storage status).
// Every change is written straight through to IndexedDB.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { APP_VERSION, DATA_VERSION, QUESTION_BY_ID } from './data/bank';
import type { Question } from './data/schema';
import { EMPTY_BACKUP_STATE, markExported, snoozeBackup as snoozePure, type BackupState } from './lib/backup';
import { saveJsonFile, type SaveOutcome } from './lib/files';
import { isPersisted, persistSupported, requestPersist as requestPersistApi } from './lib/persist';
import { applyAnswer } from './lib/scheduler';
import { isCorrect, type Choice } from './lib/scoring';
import {
  buildProgressExport,
  clearAppData,
  emptyAppData,
  exportFileName,
  loadAppData,
  loadBackupState,
  reconcileMockSession,
  replaceAppData,
  saveMockHistory,
  saveMockSession,
  saveBackupState,
  saveProgress,
  saveSettings,
  setBookmark,
  setFlag as setFlagPure,
  type AppData,
  type MockHistoryEntry,
  type MockSession,
  type Settings,
} from './lib/storage';

interface Store {
  ready: boolean;
  loadError: string | null;
  /** Japanese / English message with furigana markup (render with `Ja`). */
  saveError: string | null;
  data: AppData;
  /** Record an answer in the Leitner progress. Returns whether it was correct. */
  recordAnswer: (q: Question, choice: Choice) => boolean;
  /** Record many answers at once (mock exam submission). */
  recordAnswers: (items: { q: Question; choice: Choice }[]) => void;
  toggleBookmark: (id: string) => void;
  setFlag: (id: string, note: string | null) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setMockSession: (s: MockSession | null) => void;
  addMockResult: (entry: MockHistoryEntry) => void;
  replaceAll: (d: AppData) => Promise<void>;
  resetAll: () => Promise<void>;
  /** Last export and backup-reminder snooze (not part of AppData: never exported or imported). */
  backup: BackupState;
  /** Save a progress export file; a completed export is recorded in `backup`. */
  exportProgress: () => Promise<SaveOutcome>;
  /** Hide the backup reminder for a week. */
  snoozeBackupReminder: () => void;
  /** Persistent storage granted? null = unknown / not supported. */
  persisted: boolean | null;
  persistSupported: boolean;
  /** Ask the browser for persistent storage (call from a tap). */
  requestPersist: () => Promise<boolean | null>;
}

const EXPORT_META = { appVersion: APP_VERSION, dataVersion: DATA_VERSION };

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(emptyAppData);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const ref = useRef<AppData>(data);
  const [backup, setBackup] = useState<BackupState>(EMPTY_BACKUP_STATE);
  const backupRef = useRef<BackupState>(backup);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const persistedRef = useRef<boolean | null>(null);
  const persistAsked = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadAppData()
      .then((d) => {
        if (cancelled) return;
        if (d.mockSession) d.mockSession = reconcileMockSession(d.mockSession, (id) => QUESTION_BY_ID.has(id));
        ref.current = d;
        setData(d);
      })
      .catch((e: unknown) => {
        console.error(e);
        if (!cancelled) setLoadError(String(e));
      })
      .finally(() => !cancelled && setReady(true));
    loadBackupState().then(
      (b) => {
        if (cancelled) return;
        backupRef.current = b;
        setBackup(b);
      },
      (e: unknown) => console.warn('could not load backup state', e),
    );
    // Only check here; asking happens on a tap (first answer, or Settings), where browsers grant or prompt.
    isPersisted().then((p) => {
      if (cancelled) return;
      persistedRef.current = p;
      setPersisted(p);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const requestPersist = useCallback(async () => {
    persistAsked.current = true;
    const p = await requestPersistApi();
    persistedRef.current = p;
    setPersisted(p);
    return p;
  }, []);

  /** After the user's first answer of this run (a tap), ask for persistent storage once if not granted yet. */
  const askPersistOnce = useCallback(() => {
    if (persistAsked.current || persistedRef.current === true || !persistSupported()) return;
    void requestPersist();
  }, [requestPersist]);

  const guard = useCallback((p: Promise<unknown>) => {
    p.then(
      () => setSaveError(null),
      (e: unknown) => {
        console.error(e);
        setSaveError('{保存|ほぞん}できませんでした / Could not save progress');
      },
    );
  }, []);

  const commit = useCallback((next: AppData) => {
    ref.current = next;
    setData(next);
  }, []);

  const recordAnswer = useCallback(
    (q: Question, choice: Choice) => {
      const correct = isCorrect(q, choice);
      const cur = ref.current;
      const progress = { ...cur.progress, [q.id]: applyAnswer(cur.progress[q.id], correct, choice) };
      commit({ ...cur, progress });
      guard(saveProgress(progress));
      askPersistOnce();
      return correct;
    },
    [commit, guard, askPersistOnce],
  );

  const recordAnswers = useCallback(
    (items: { q: Question; choice: Choice }[]) => {
      const cur = ref.current;
      const progress = { ...cur.progress };
      const now = new Date();
      for (const { q, choice } of items) progress[q.id] = applyAnswer(progress[q.id], isCorrect(q, choice), choice, now);
      commit({ ...cur, progress });
      guard(saveProgress(progress));
      askPersistOnce();
    },
    [commit, guard, askPersistOnce],
  );

  const toggleBookmark = useCallback(
    (id: string) => {
      const cur = ref.current;
      const progress = setBookmark(cur.progress, id, !cur.progress[id]?.bookmarked);
      commit({ ...cur, progress });
      guard(saveProgress(progress));
    },
    [commit, guard],
  );

  const setFlag = useCallback(
    (id: string, note: string | null) => {
      const cur = ref.current;
      const progress = setFlagPure(cur.progress, id, note);
      commit({ ...cur, progress });
      guard(saveProgress(progress));
    },
    [commit, guard],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const cur = ref.current;
      const settings = { ...cur.settings, ...patch };
      commit({ ...cur, settings });
      guard(saveSettings(settings));
    },
    [commit, guard],
  );

  const setMockSession = useCallback(
    (s: MockSession | null) => {
      const cur = ref.current;
      commit({ ...cur, mockSession: s });
      guard(saveMockSession(s));
    },
    [commit, guard],
  );

  const addMockResult = useCallback(
    (entry: MockHistoryEntry) => {
      const cur = ref.current;
      const mockHistory = [...cur.mockHistory, entry];
      commit({ ...cur, mockHistory });
      guard(saveMockHistory(mockHistory));
    },
    [commit, guard],
  );

  const replaceAll = useCallback(
    async (d: AppData) => {
      await replaceAppData(d);
      const next = { ...d, mockSession: d.mockSession ? reconcileMockSession(d.mockSession, (id) => QUESTION_BY_ID.has(id)) : null };
      commit(next);
    },
    [commit],
  );

  const resetAll = useCallback(async () => {
    const keepSettings = ref.current.settings;
    await clearAppData();
    const next = { ...emptyAppData(), settings: keepSettings };
    await replaceAppData(next);
    // The export record is about files on the user's side, so it survives a reset.
    await saveBackupState(backupRef.current).catch((e: unknown) => console.warn('could not save backup state', e));
    commit(next);
  }, [commit]);

  const setBackupState = useCallback(
    (b: BackupState) => {
      backupRef.current = b;
      setBackup(b);
      guard(saveBackupState(b));
    },
    [guard],
  );

  const exportProgress = useCallback(async () => {
    const r = await saveJsonFile(exportFileName('honmen-progress'), buildProgressExport(ref.current, EXPORT_META));
    if (r !== 'cancelled') setBackupState(markExported());
    return r;
  }, [setBackupState]);

  const snoozeBackupReminder = useCallback(() => setBackupState(snoozePure(backupRef.current)), [setBackupState]);

  const value = useMemo<Store>(
    () => ({
      ready,
      loadError,
      saveError,
      data,
      recordAnswer,
      recordAnswers,
      toggleBookmark,
      setFlag,
      updateSettings,
      setMockSession,
      addMockResult,
      replaceAll,
      resetAll,
      backup,
      exportProgress,
      snoozeBackupReminder,
      persisted,
      persistSupported: persistSupported(),
      requestPersist,
    }),
    [
      ready,
      loadError,
      saveError,
      data,
      recordAnswer,
      recordAnswers,
      toggleBookmark,
      setFlag,
      updateSettings,
      setMockSession,
      addMockResult,
      replaceAll,
      resetAll,
      backup,
      exportProgress,
      snoozeBackupReminder,
      persisted,
      requestPersist,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
