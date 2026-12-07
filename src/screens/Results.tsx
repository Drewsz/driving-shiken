import { useState } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import { CATEGORIES } from '../data/categories';
import { CardReviewer } from '../components/CardReviewer';
import { Ja, QuestionText } from '../components/Ja';
import { BackButton, Screen } from '../components/Screen';
import { byou, fun, ten } from '../lib/ruby';
import { MOCK_DURATION_MS } from '../lib/storage';
import { PASS_MARK } from '../lib/scoring';
import { useNav } from '../nav';
import { useStore } from '../state';

/** "12分05秒" with furigana markup. */
function minutes(ms: number): string {
  let m = Math.floor(ms / 60000);
  let s = Math.round((ms % 60000) / 1000);
  if (s === 60) {
    m++;
    s = 0;
  }
  return `${fun(m)}${byou(String(s).padStart(2, '0'))}`;
}

export function Results({ entryId, from }: { entryId: string; from?: 'stats' }) {
  const nav = useNav();
  const back = from === 'stats' ? () => nav.go({ name: 'stats' }) : nav.home;
  const { data } = useStore();
  const [reviewing, setReviewing] = useState<number | null>(null);
  const entry = data.mockHistory.find((h) => h.id === entryId);

  if (!entry) {
    return (
      <Screen left={<BackButton onClick={back} />} title={<Ja r="{結果|けっか}" />}>
        <p className="muted">
          <Ja r="{結果|けっか}が{見|み}つかりません。" /> · Result not found.
        </p>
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
            <Ja r="{間違|まちが}えた{問題|もんだい}" />
            <span className="en-sub">Missed questions</span>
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
      left={<BackButton onClick={back} />}
      title={
        <span>
          <Ja r="{模擬|もぎ}{試験|しけん} {結果|けっか}" />
          <span className="en-sub">Results · {new Date(entry.date).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </span>
      }
      footer={
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={() => nav.go({ name: data.mockSession ? 'mock' : 'mock-intro' })}>
            <Ja r="もう{一度|いちど}" />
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
        <span className="score-verdict">
          <Ja r={entry.passed ? '{合格|ごうかく}' : '{不合格|ふごうかく}'} />
        </span>
        <span className="score-big">
          {entry.score}
          <span className="score-of">/ 100</span>
        </span>
        <span className="muted">
          <Ja r={`${ten(PASS_MARK)}{以上|いじょう}で{合格|ごうかく}`} /> · {entry.passed ? 'Pass' : 'Fail'}
        </span>
        {scaled && (
          <span className="muted small">
            <Ja r={`${ten(entry.maxPoints)}{満点|まんてん}{中|ちゅう} ${ten(entry.points)} → ${ten(100)}{満点|まんてん}に{換算|かんさん} (scaled)`} />
          </span>
        )}
        {timedOut && (
          <span className="notice small">
            <Ja r="{時間|じかん}{切|ぎ}れで{自動|じどう}{提出|ていしゅつ}" /> · Time ran out
          </span>
        )}
      </section>

      <dl className="breakdown">
        <div>
          <dt>
            <Ja r="{文章|ぶんしょう}{問題|もんだい}" />
          </dt>
          <dd>
            {entry.textCorrect} / {entry.textTotal}
          </dd>
        </div>
        <div>
          <dt>
            <Ja r="イラスト{問題|もんだい}" />
          </dt>
          <dd>
            {entry.illustrationCorrect} / {entry.illustrationTotal}{' '}
            <span className="muted small">
              (<Ja r={ten(entry.illustrationCorrect * 2)} />)
            </span>
          </dd>
        </div>
        <div>
          <dt>
            <Ja r="{未回答|みかいとう}" />
          </dt>
          <dd>{entry.unanswered}</dd>
        </div>
        {entry.elapsedMs !== null && (
          <div>
            <dt>
              <Ja r="{時間|じかん}" />
            </dt>
            <dd>
              <Ja r={minutes(entry.elapsedMs)} />
            </dd>
          </div>
        )}
      </dl>

      {entry.missed.length > 0 && (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setReviewing(0)}>
          <Ja r={`{間違|まちが}えた{問題|もんだい}を{見|み}る (${entry.missed.length})`} />
          <small>Step through missed questions</small>
        </button>
      )}

      <section>
        <h3 className="section-label">
          <Ja r="{分野別|ぶんやべつ}の{正答率|せいとうりつ}" />
          <span className="en-sub">Accuracy by category</span>
        </h3>
        <ul className="cat-scores">
          {cats.map((c) => {
            const pct = c.total ? Math.round((c.correct / c.total) * 100) : 0;
            return (
              <li key={c.id}>
                <div className="cat-score-row">
                  <span>
                    <Ja r={c.reading} />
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
            <Ja r="{間違|まちが}えた{問題|もんだい}" />
            <span className="en-sub">Missed</span>
          </h3>
          <ul className="list">
            {entry.missed.map((m, i) => {
              const q = QUESTION_BY_ID.get(m.id);
              return (
                <li key={m.id}>
                  <button type="button" className="list-item" onClick={() => setReviewing(i)}>
                    <span className="list-main">
                      <span className="list-text">{q ? <QuestionText q={q} /> : m.id}</span>
                    </span>
                    <span className="list-side small">{m.choice === null ? <Ja r="{未回答|みかいとう}" /> : '✗'}</span>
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
