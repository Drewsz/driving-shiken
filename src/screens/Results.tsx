import { useState } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import { CATEGORIES } from '../data/categories';
import { CardReviewer } from '../components/CardReviewer';
import { BackButton, Screen } from '../components/Screen';
import { MOCK_DURATION_MS } from '../lib/storage';
import { PASS_MARK } from '../lib/scoring';
import { useNav } from '../nav';
import { useStore } from '../state';

function minutes(ms: number): string {
  const m = Math.floor(ms / 60000);
  const s = Math.round((ms % 60000) / 1000);
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

export function Results({ entryId }: { entryId: string }) {
  const nav = useNav();
  const { data } = useStore();
  const [reviewing, setReviewing] = useState<number | null>(null);
  const entry = data.mockHistory.find((h) => h.id === entryId);

  if (!entry) {
    return (
      <Screen left={<BackButton onClick={nav.home} />} title="結果">
        <p className="muted">結果が見つかりません。 · Result not found.</p>
      </Screen>
    );
  }

  if (reviewing !== null) {
    return (
      <CardReviewer
        items={entry.missed}
        start={reviewing}
        onClose={() => setReviewing(null)}
        title={
          <span>
            間違えた問題<span className="en-sub">Missed questions</span>
          </span>
        }
      />
    );
  }

  const scaled = entry.maxPoints !== 100;
  const timedOut = entry.timed && entry.elapsedMs !== null && entry.elapsedMs >= MOCK_DURATION_MS;

  const cats = CATEGORIES.filter((c) => entry.perCategory[c.id]).map((c) => ({ ...c, ...entry.perCategory[c.id] }));

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          模擬試験 結果<span className="en-sub">Results · {new Date(entry.date).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </span>
      }
      footer={
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={() => nav.go({ name: data.mockSession ? 'mock' : 'mock-intro' })}>
            もう一度
            <small>Mock again</small>
          </button>
          <button type="button" className="btn btn-primary" onClick={nav.home}>
            ホームへ
            <small>Home</small>
          </button>
        </div>
      }
    >
      <section className={`score-card ${entry.passed ? 'is-pass' : 'is-fail'}`}>
        <span className="score-verdict">{entry.passed ? '合格' : '不合格'}</span>
        <span className="score-big">
          {entry.score}
          <span className="score-of">/ 100</span>
        </span>
        <span className="muted">
          {PASS_MARK}点以上で合格 · {entry.passed ? 'Pass' : 'Fail'}
        </span>
        {scaled && (
          <span className="muted small">
            {entry.maxPoints}点満点中 {entry.points}点 → 100点満点に換算 (scaled)
          </span>
        )}
        {timedOut && <span className="notice small">時間切れで自動提出 · Time ran out</span>}
      </section>

      <dl className="breakdown">
        <div>
          <dt>文章問題</dt>
          <dd>
            {entry.textCorrect} / {entry.textTotal}
          </dd>
        </div>
        <div>
          <dt>イラスト問題</dt>
          <dd>
            {entry.illustrationCorrect} / {entry.illustrationTotal} <span className="muted small">({entry.illustrationCorrect * 2}点)</span>
          </dd>
        </div>
        <div>
          <dt>未回答</dt>
          <dd>{entry.unanswered}</dd>
        </div>
        {entry.elapsedMs !== null && (
          <div>
            <dt>時間</dt>
            <dd>{minutes(entry.elapsedMs)}</dd>
          </div>
        )}
      </dl>

      {entry.missed.length > 0 && (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setReviewing(0)}>
          間違えた問題を見る ({entry.missed.length})
          <small>Step through missed questions</small>
        </button>
      )}

      <section>
        <h3 className="section-label">
          分野別の正答率<span className="en-sub">Accuracy by category</span>
        </h3>
        <ul className="cat-scores">
          {cats.map((c) => {
            const pct = c.total ? Math.round((c.correct / c.total) * 100) : 0;
            return (
              <li key={c.id}>
                <div className="cat-score-row">
                  <span>
                    {c.ja}
                    <span className="en-sub">{c.en}</span>
                  </span>
                  <span className={pct < 90 ? 'text-wrong' : ''}>
                    {c.correct}/{c.total}
                  </span>
                </div>
                <div className="progress-bar" aria-hidden="true">
                  <span className={pct < 90 ? 'is-low' : ''} style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {entry.missed.length > 0 && (
        <section>
          <h3 className="section-label">
            間違えた問題<span className="en-sub">Missed</span>
          </h3>
          <ul className="list">
            {entry.missed.map((m, i) => {
              const q = QUESTION_BY_ID.get(m.id);
              return (
                <li key={m.id}>
                  <button type="button" className="list-item" onClick={() => setReviewing(i)}>
                    <span className="list-main">
                      <span className="list-text">{q ? (q.type === 'text' ? q.statement : q.scene) : m.id}</span>
                    </span>
                    <span className="list-side small">{m.choice === null ? '未回答' : '✗'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </Screen>
  );
}
