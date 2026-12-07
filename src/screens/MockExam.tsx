// Mock exam: 95 cards, back/forward, answers changeable until submit, no feedback until the end.
// The session (answers, position, remaining time) is saved after every change and restored on reopen.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import type { Question } from '../data/schema';
import { AnswerButtons } from '../components/AnswerButtons';
import { Ja } from '../components/Ja';
import { Modal } from '../components/Modal';
import { NO_ILL_CHOICE, QuestionView, useReadingAids } from '../components/QuestionView';
import { IconButton, Screen } from '../components/Screen';
import { isAnswered, isIllustrationChoice, scoreExam, type Choice, type IllustrationChoice } from '../lib/scoring';
import { mon } from '../lib/ruby';
import { MOCK_DURATION_MS, type MockHistoryEntry, type MockSession } from '../lib/storage';
import { useNav } from '../nav';
import { useStore } from '../state';

const SAVE_EVERY_MS = 10_000;

function formatTime(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function MockExam() {
  const { data } = useStore();
  const nav = useNav();
  if (!data.mockSession) {
    return (
      <Screen
        title={<Ja r="{模擬|もぎ}{試験|しけん}" />}
        footer={
          <button type="button" className="btn btn-primary" onClick={nav.home}>
            ホームへ<small>Home</small>
          </button>
        }
      >
        <p className="muted">
          <Ja r="{進行中|しんこうちゅう}の{模擬|もぎ}{試験|しけん}はありません。" /> · No mock exam in progress.
        </p>
      </Screen>
    );
  }
  return <MockRunner key={data.mockSession.id} initial={data.mockSession} />;
}

function MockRunner({ initial }: { initial: MockSession }) {
  const nav = useNav();
  const { data, setMockSession, recordAnswers, addMockResult } = useStore();
  const aids = useReadingAids();
  const session = data.mockSession ?? initial;
  const questions = useMemo(
    () => initial.questionIds.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => !!q),
    [initial.questionIds],
  );

  const [paused, setPaused] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const remainingRef = useRef<number>(session.remainingMs ?? MOCK_DURATION_MS);
  const [remaining, setRemaining] = useState<number>(remainingRef.current);
  const sessionRef = useRef(session);
  const submittedRef = useRef(false);
  const lastSave = useRef(Date.now());
  const bodyRef = useRef<HTMLElement>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const index = Math.min(session.index, questions.length - 1);
  const q = questions[index];
  const answers = session.answers;

  /** Save the session with the latest remaining time. */
  const save = useCallback(
    (patch: Partial<MockSession> = {}) => {
      if (submittedRef.current) return;
      const cur = sessionRef.current;
      const next: MockSession = {
        ...cur,
        ...patch,
        remainingMs: cur.timerEnabled ? Math.max(0, Math.round(remainingRef.current)) : null,
        updatedAt: new Date().toISOString(),
      };
      sessionRef.current = next;
      lastSave.current = Date.now();
      setMockSession(next);
    },
    [setMockSession],
  );

  const submit = useCallback(() => {
    if (submittedRef.current) return;
    const cur = sessionRef.current;
    const result = scoreExam(questions, cur.answers);
    const entry: MockHistoryEntry = {
      id: cur.id,
      date: new Date().toISOString(),
      score: result.score,
      points: result.points,
      maxPoints: result.maxPoints,
      passed: result.passed,
      total: questions.length,
      unanswered: result.unanswered,
      textCorrect: result.textCorrect,
      textTotal: result.textTotal,
      illustrationCorrect: result.illustrationCorrect,
      illustrationTotal: result.illustrationTotal,
      perCategory: result.perCategory,
      missed: result.items.filter((i) => !i.correct).map((i) => ({ id: i.id, choice: cur.answers[i.id] ?? null })),
      timed: cur.timerEnabled,
      elapsedMs: cur.timerEnabled ? Math.min(MOCK_DURATION_MS, MOCK_DURATION_MS - remainingRef.current) : null,
    };
    submittedRef.current = true;
    // Answered cards also count as practice in the Leitner boxes / Mistakes list.
    recordAnswers(questions.filter((x) => isAnswered(x, cur.answers[x.id])).map((x) => ({ q: x, choice: cur.answers[x.id] })));
    addMockResult(entry);
    setMockSession(null);
    nav.go({ name: 'results', entryId: entry.id });
  }, [questions, recordAnswers, addMockResult, setMockSession, nav]);

  // Countdown: runs only while visible and not paused; saved every few seconds and when the app is hidden.
  const timerOn = session.timerEnabled;
  useEffect(() => {
    if (!timerOn || paused) return;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      if (document.visibilityState === 'visible') remainingRef.current = Math.max(0, remainingRef.current - (now - last));
      last = now;
      setRemaining(remainingRef.current);
      if (remainingRef.current <= 0) submit();
      else if (Date.now() - lastSave.current > SAVE_EVERY_MS) save();
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        tick();
        save();
      } else last = performance.now();
    };
    const id = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [timerOn, paused, save, submit]);

  // Without a timer, still save when the app goes to the background.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
    };
  }, [save]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [index]);

  if (!q) return null;

  // Read the latest saved answers (not the render snapshot) so quick taps never overwrite each other.
  const setAnswer = (choice: Choice) => save({ answers: { ...sessionRef.current.answers, [q.id]: choice } });
  const setStatement = (i: number, v: boolean) => {
    const prev = sessionRef.current.answers[q.id];
    const n: IllustrationChoice = isIllustrationChoice(prev) ? [prev[0], prev[1], prev[2]] : [null, null, null];
    n[i] = v;
    setAnswer(n);
  };
  const goTo = (i: number) => {
    if (i < 0 || i >= questions.length) return;
    save({ index: i });
  };
  const pause = () => {
    save();
    setPaused(true);
  };

  const unanswered = questions.filter((x) => !isAnswered(x, answers[x.id])).length;
  const textChoice = q.type === 'text' && typeof answers[q.id] === 'boolean' ? (answers[q.id] as boolean) : null;
  const illChoice: IllustrationChoice = q.type === 'illustration' && isIllustrationChoice(answers[q.id]) ? (answers[q.id] as IllustrationChoice) : NO_ILL_CHOICE;
  const isLast = index === questions.length - 1;
  const lowTime = timerOn && remaining < 5 * 60 * 1000;

  return (
    <>
      <Screen
        className="mock"
        bodyRef={bodyRef}
        left={
          <IconButton label="一時停止 / Pause" onClick={pause}>
            ❙❙
          </IconButton>
        }
        title={
          <span>
            <Ja r="{模擬|もぎ}{試験|しけん}" />
            {timerOn ? (
              <span className={`timer${lowTime ? ' is-low' : ''}`} aria-label="残り時間 / Time left">
                <Ja r={`{残|のこ}り ${formatTime(remaining)}`} />
              </span>
            ) : (
              <span className="en-sub">Mock exam</span>
            )}
          </span>
        }
        right={
          <button type="button" className="btn btn-small btn-submit" aria-label="提出 / Submit" onClick={() => setConfirmOpen(true)}>
            <Ja r="{提出|ていしゅつ}" />
          </button>
        }
        footer={
          <>
            {q.type === 'text' && <AnswerButtons value={textChoice} onChoose={setAnswer} size="large" />}
            <div className="exam-nav">
              <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => goTo(index - 1)}>
                <Ja r="← {前|まえ}へ" />
              </button>
              <button type="button" className="btn btn-ghost exam-nav-grid" onClick={() => setGridOpen(true)} aria-label="問題一覧 / All questions">
                {index + 1} / {questions.length}
                <small>
                  <Ja r="{一覧|いちらん}" />
                </small>
              </button>
              {isLast ? (
                <button type="button" className="btn btn-primary" onClick={() => setConfirmOpen(true)}>
                  <Ja r="{提出|ていしゅつ} ✓" />
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={() => goTo(index + 1)}>
                  <Ja r="{次|つぎ}へ →" />
                </button>
              )}
            </div>
          </>
        }
      >
        <QuestionView
          key={q.id}
          q={q}
          aids={aids}
          revealed={false}
          englishAllowed={false}
          showCategory={false}
          position={{ index, total: questions.length }}
          positionPrefix="{問|もん} "
          textChoice={textChoice}
          illChoice={illChoice}
          onIllChoose={setStatement}
        />
      </Screen>

      {paused && (
        <div className="pause-overlay" role="dialog" aria-modal="true" aria-label="一時停止中">
          <div className="pause-box">
            <p className="pause-title">
              <Ja r="{一時|いちじ}{停止|ていし}{中|ちゅう}" />
            </p>
            <p className="muted">Paused — your answers are saved.</p>
            <p>
              <Ja r={`${questions.length - unanswered} / ${questions.length} {解答|かいとう}{済|ず}み${timerOn ? ` · {残|のこ}り ${formatTime(remaining)}` : ''}`} />
            </p>
          </div>
          <div className="pause-actions">
            <button type="button" className="btn btn-secondary" onClick={nav.home}>
              <Ja r="ホームに{戻|もど}る" />
              <small>Home (resume later)</small>
            </button>
            <button type="button" className="btn btn-primary btn-xl" onClick={() => setPaused(false)}>
              <Ja r="{再開|さいかい}" />
              <small>Resume</small>
            </button>
          </div>
        </div>
      )}

      {gridOpen && (
        <Modal
          title={<Ja r={`{問題|もんだい}{一覧|いちらん} · {未回答|みかいとう} ${unanswered}`} />}
          onClose={() => setGridOpen(false)}
          actions={
            <button type="button" className="btn btn-secondary" onClick={() => setGridOpen(false)}>
              <Ja r="{閉|と}じる" />
              <small>Close</small>
            </button>
          }
        >
          <div className="q-grid">
            {questions.map((x, i) => (
              <button
                key={x.id}
                type="button"
                className={`q-cell${isAnswered(x, answers[x.id]) ? ' is-answered' : ''}${i === index ? ' is-current' : ''}${x.type === 'illustration' ? ' is-ill' : ''}`}
                onClick={() => {
                  goTo(i);
                  setGridOpen(false);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="muted small">
            <Ja r="■ {解答|かいとう}{済|ず}み · □ {未回答|みかいとう} · {太枠|ふとわく} = {現在|げんざい}の{問題|もんだい} · イ = イラスト{問題|もんだい}" />
          </p>
        </Modal>
      )}

      {confirmOpen && (
        <Modal
          title={<Ja r="{提出|ていしゅつ}しますか？ / Submit?" />}
          onClose={() => setConfirmOpen(false)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmOpen(false)}>
                <Ja r="{戻|もど}る" />
                <small>Keep going</small>
              </button>
              <button type="button" className="btn btn-primary" onClick={submit}>
                <Ja r="{提出|ていしゅつ}する" />
                <small>Submit</small>
              </button>
            </>
          }
        >
          {unanswered > 0 ? (
            <p>
              <Ja r="{未回答|みかいとう}の{問題|もんだい}が " />
              <strong className="text-wrong">
                <Ja r={mon(unanswered)} />
              </strong>
              <Ja r=" あります。{未回答|みかいとう}は{不正解|ふせいかい}になります。" />
              <span className="en-sub">
                {unanswered} unanswered — they count as wrong.
              </span>
            </p>
          ) : (
            <p>
              <Ja r="すべての{問題|もんだい}に{解答|かいとう}しました。" />
              <span className="en-sub">All questions answered.</span>
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
