// 成績 / Stats: coverage, accuracy and mastery per category and per question set, and the mock-exam history.

import { useMemo } from 'react';
import { QUESTIONS } from '../data/bank';
import { categoryLabel } from '../data/categories';
import { QUESTION_SETS } from '../data/sets';
import { Ja } from '../components/Ja';
import { BackButton, Screen } from '../components/Screen';
import { mon, ten } from '../lib/ruby';
import { PASS_MARK } from '../lib/scoring';
import { groupStats, MASTERED_BOX, mockTrend, statsByCategory, type GroupStats } from '../lib/stats';
import { useNav } from '../nav';
import { useStore } from '../state';

const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`);

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function Stats() {
  const nav = useNav();
  const { data } = useStore();
  const { progress, mockHistory } = data;

  const s = useMemo(
    () => ({
      overall: groupStats(QUESTIONS, progress),
      categories: statsByCategory(QUESTIONS, progress),
      sets: QUESTION_SETS.map((set) => ({ ...set, stats: groupStats(QUESTIONS.filter((q) => set.test(q)), progress) })),
    }),
    [progress],
  );
  const trend = useMemo(() => mockTrend(mockHistory), [mockHistory]);
  const history = useMemo(() => [...mockHistory].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), [mockHistory]);

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          <Ja r="{成績|せいせき}" />
          <span className="en-sub">Stats</span>
        </span>
      }
    >
      <div className="mini-grid">
        <div className="mini">
          <span className="mini-value">
            {s.overall.answered}
            <span className="mini-of">/{s.overall.total}</span>
          </span>
          <span className="mini-label">
            <Ja r="{回答|かいとう}{済|ず}み" />
            <span className="en-sub">Answered</span>
          </span>
        </div>
        <div className="mini">
          <span className="mini-value">{pct(s.overall.accuracy)}</span>
          <span className="mini-label">
            <Ja r="{正答率|せいとうりつ}" />
            <span className="en-sub">Accuracy</span>
          </span>
        </div>
        <div className="mini">
          <span className="mini-value">{s.overall.mastered}</span>
          <span className="mini-label">
            <Ja r="{習得|しゅうとく}" />
            <span className="en-sub">Mastered</span>
          </span>
        </div>
      </div>

      <div className="legend" aria-hidden="true">
        <span>
          <i className="swatch swatch--mastered" />
          <Ja r="{習得|しゅうとく}" /> <span className="en-inline">mastered (box {MASTERED_BOX}+)</span>
        </span>
        <span>
          <i className="swatch swatch--answered" />
          <Ja r="{回答|かいとう}{済|ず}み" /> <span className="en-inline">answered</span>
        </span>
        <span>
          <b>%</b> <Ja r="{正答率|せいとうりつ}" /> <span className="en-inline">accuracy</span>
        </span>
      </div>

      <section className="stats-section">
        <h3 className="section-label">
          <Ja r="{分野別|ぶんやべつ}" />
          <span className="en-sub">By category</span>
        </h3>
        <ul className="srows">
          {s.categories.map((c) => {
            const l = categoryLabel(c.id);
            return <StatRow key={c.id} reading={l.reading} en={l.en} st={c} />;
          })}
        </ul>
      </section>

      <section className="stats-section">
        <h3 className="section-label">
          <Ja r="{問題|もんだい}セット" />
          <span className="en-sub">Question sets</span>
        </h3>
        <ul className="srows">
          {s.sets.map((set) => (
            <StatRow key={set.id} reading={set.reading} en={set.en} st={set.stats} />
          ))}
        </ul>
      </section>

      <section className="stats-section">
        <h3 className="section-label">
          <Ja r="{模擬|もぎ}{試験|しけん}の{履歴|りれき}" />
          <span className="en-sub">Mock exam history</span>
        </h3>
        {trend.count === 0 ? (
          <p className="muted small">
            <Ja r="まだ{受|う}けていません。" /> · No mock exams yet.
          </p>
        ) : (
          <>
            <div className="mini-grid">
              <div className="mini">
                <span className={`mini-value ${trend.latest!.passed ? 'text-right' : 'text-wrong'}`}>{trend.latest!.score}</span>
                <span className="mini-label">
                  <Ja r="{前回|ぜんかい}" />
                  <span className="en-sub">
                    Latest
                    {trend.delta !== null && ` · ${trend.delta > 0 ? '+' : trend.delta < 0 ? '−' : '±'}${Math.abs(trend.delta)}`}
                  </span>
                </span>
              </div>
              <div className="mini">
                <span className="mini-value">{trend.best}</span>
                <span className="mini-label">
                  <Ja r="{最高|さいこう}" />
                  <span className="en-sub">Best</span>
                </span>
              </div>
              <div className="mini">
                <span className="mini-value">
                  {trend.passes}
                  <span className="mini-of">/{trend.count}</span>
                </span>
                <span className="mini-label">
                  <Ja r="{合格|ごうかく}" />
                  <span className="en-sub">Passed</span>
                </span>
              </div>
            </div>

            <figure className="trend">
              <div className="trend-plot" role="img" aria-label={`Last ${trend.recent.length} scores, oldest first: ${trend.recent.map((e) => e.score).join(', ')}. Pass mark ${PASS_MARK}.`}>
                <span className="trend-pass" style={{ bottom: `${PASS_MARK}%` }}>
                  <span className="trend-pass-label">{PASS_MARK}</span>
                </span>
                {trend.recent.map((e) => (
                  <span key={e.id} className="trend-col" title={`${dateTime(e.date)} · ${e.score}`}>
                    <span className={`trend-bar ${e.passed ? 'is-pass' : 'is-fail'}`} style={{ height: `${Math.max(1, Math.min(100, e.score))}%` }} />
                  </span>
                ))}
              </div>
              <figcaption className="trend-caption">
                <Ja r={`{最近|さいきん}の${trend.recent.length}{回|かい}`} /> · oldest → newest · <Ja r={`- - ${PASS_MARK} {合格|ごうかく}`} />
              </figcaption>
            </figure>

            <ul className="list">
              {history.map((e) => (
                <li key={e.id}>
                  <button type="button" className="list-item" onClick={() => nav.go({ name: 'results', entryId: e.id, from: 'stats' })}>
                    <span className="list-main">
                      <span>{dateTime(e.date)}</span>
                      <span className="en-sub">
                        <Ja r={`${mon(e.total)}`} />
                        {e.timed ? ' · timed' : ''}
                      </span>
                    </span>
                    <span className="mock-side">
                      <span className="mock-score">
                        <Ja r={ten(e.score)} />
                      </span>
                      <span className={`mock-verdict ${e.passed ? 'text-right' : 'text-wrong'}`}>
                        <Ja r={e.passed ? '{合格|ごうかく}' : '{不合格|ふごうかく}'} />
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </Screen>
  );
}

/** One category / set: name, accuracy, and a bar of mastered + answered cards out of all cards. */
function StatRow({ reading, en, st }: { reading: string; en: string; st: GroupStats }) {
  const w = (n: number) => (st.total ? (n / st.total) * 100 : 0);
  const answeredOnly = st.answered - st.mastered;
  return (
    <li className="srow">
      <div className="srow-head">
        <span className="srow-name">
          <Ja r={reading} />
          <span className="en-sub">{en}</span>
        </span>
        <span className="srow-acc">{pct(st.accuracy)}</span>
      </div>
      <div className="stack-bar" role="img" aria-label={`${st.mastered} mastered, ${st.answered} answered, of ${st.total}`}>
        {st.mastered > 0 && <span className="seg seg--mastered" style={{ width: `${w(st.mastered)}%` }} />}
        {answeredOnly > 0 && <span className="seg seg--answered" style={{ width: `${w(answeredOnly)}%` }} />}
      </div>
      <div className="srow-foot">
        {st.total === 0 ? (
          <span>coming soon</span>
        ) : (
          <Ja r={`{回答|かいとう} ${st.answered}/${st.total} · {習得|しゅうとく} ${st.mastered}`} />
        )}
      </div>
    </li>
  );
}
