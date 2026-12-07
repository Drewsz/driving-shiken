// App-wide state: progress, settings, mock history and the in-progress mock session.
// Every change is written straight through to IndexedDB.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QUESTION_BY_ID } from './data/bank';
import type { Question } from './data/schema';
import { applyAnswer } from './lib/scheduler';
import { isCorrect, type Choice } from './lib/scoring';
import {
  clearAppData,
  emptyAppData,
  loadAppData,
  reconcileMockSession,
  replaceAppData,
  saveMockHistory,
  saveMockSession,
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
}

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
    // Ask the browser not to evict our storage (helps on some platforms; iOS may still clear it).
    navigator.storage?.persist?.().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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
      return correct;
    },
    [commit, guard],
  );

  const recordAnswers = useCallback(
    (items: { q: Question; choice: Choice }[]) => {
      const cur = ref.current;
      const progress = { ...cur.progress };
      const now = new Date();
      for (const { q, choice } of items) progress[q.id] = applyAnswer(progress[q.id], isCorrect(q, choice), choice, now);
      commit({ ...cur, progress });
      guard(saveProgress(progress));
    },
    [commit, guard],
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
    commit(next);
  }, [commit]);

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
    }),
    [ready, loadError, saveError, data, recordAnswer, recordAnswers, toggleBookmark, setFlag, updateSettings, setMockSession, addMockResult, replaceAll, resetAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
