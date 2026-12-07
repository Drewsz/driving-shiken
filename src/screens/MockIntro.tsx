import { useMemo, useState } from 'react';
import { QUESTION_BY_ID, QUESTIONS } from '../data/bank';
import { BackButton, Screen } from '../components/Screen';
import { newSeed } from '../lib/random';
import { buildMockExam } from '../lib/scheduler';
import { maxPointsFor } from '../lib/scoring';
import { MOCK_DURATION_MS } from '../lib/storage';
import { useNav } from '../nav';
import { useStore } from '../state';

export function MockIntro() {
  const nav = useNav();
  const { data, setMockSession } = useStore();
  const [timer, setTimer] = useState(data.settings.mockTimer);

  // What the exam would look like with the current bank (exact selection happens on Start).
  const preview = useMemo(() => {
    const ids = buildMockExam(QUESTIONS, { seed: 1 });
    const qs = ids.map((id) => QUESTION_BY_ID.get(id)!);
    return {
      total: qs.length,
      text: qs.filter((q) => q.type === 'text').length,
      ill: qs.filter((q) => q.type === 'illustration').length,
      maxPoints: qs.reduce((a, q) => a + maxPointsFor(q), 0),
    };
  }, []);

  const start = () => {
    const ids = buildMockExam(QUESTIONS, { seed: newSeed() });
    if (ids.length === 0) return;
    const now = new Date().toISOString();
    setMockSession({
      id: `mock-${Date.now()}`,
      startedAt: now,
      questionIds: ids,
      answers: {},
      index: 0,
      timerEnabled: timer,
      remainingMs: timer ? MOCK_DURATION_MS : null,
      updatedAt: now,
    });
    nav.go({ name: 'mock' });
  };

  const history = data.mockHistory.slice(-5).reverse();
  const full = preview.total === 95 && preview.maxPoints === 100;

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          模擬試験<span className="en-sub">Mock exam</span>
        </span>
      }
      footer={
        <button type="button" className="btn btn-primary btn-xl" disabled={preview.total === 0} onClick={start}>
          開始
          <small>Start</small>
        </button>
      }
    >
      <section className="panel">
        <ul className="rules">
          <li>
            文章問題 {preview.text}問 (各1点) + イラスト問題 {preview.ill}問 (各2点)
            <span className="en-sub">Text questions 1 pt each; illustration questions 2 pts, only if all three statements are right</span>
          </li>
          <li>
            90点以上で合格 (100点満点)
            <span className="en-sub">Pass mark 90 / 100. Unanswered counts as wrong.</span>
          </li>
          <li>
            提出するまで、前後に移動して答えを変えられます。採点は最後だけです。
            <span className="en-sub">Move back and forth and change answers until you submit. No feedback until the end.</span>
          </li>
          <li>
            解答はすぐに保存され、中断しても後で再開できます。
            <span className="en-sub">Every answer is saved — pause any time and resume later.</span>
          </li>
        </ul>
        {!full && preview.total > 0 && (
          <p className="notice">
            現在の問題数では {preview.total}問 ({preview.maxPoints}点満点) です。得点は100点満点に換算します。
            <span className="en-sub">
              The bank is still small: this exam has {preview.total} cards ({preview.maxPoints} points), scaled to 100.
            </span>
          </p>
        )}
        {preview.total === 0 && <p className="notice">問題データがありません。 · No questions available.</p>}
      </section>

      <label className="toggle-row">
        <span>
          50分タイマー
          <span className="en-sub">50-minute countdown (pauses while the app is closed)</span>
        </span>
        <input type="checkbox" className="switch" checked={timer} onChange={(e) => setTimer(e.target.checked)} />
      </label>

      {history.length > 0 && (
        <section>
          <h3 className="section-label">
            これまでの結果<span className="en-sub">Recent results</span>
          </h3>
          <ul className="list">
            {history.map((h) => (
              <li key={h.id}>
                <button type="button" className="list-item" onClick={() => nav.go({ name: 'results', entryId: h.id })}>
                  <span className="list-main">
                    <span className="list-title">{new Date(h.date).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </span>
                  <span className="list-side">
                    <strong className={h.passed ? 'text-right' : 'text-wrong'}>{h.score}点</strong>
                    <span className="small">{h.passed ? '合格' : '不合格'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
