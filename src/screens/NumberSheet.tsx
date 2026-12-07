// 数字まとめ / Numbers cheat sheet: every number from the 教則, grouped by topic, with a "hide numbers" self-test
// and drills of the bank questions behind each topic or fact.

import { useEffect, useRef, useState } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import type { NumberFact, NumberTopicId } from '../data/numberFacts';
import { NUMBER_FACTS } from '../data/numberFactsData';
import { Ja } from '../components/Ja';
import { BackButton, IconButton, Screen } from '../components/Screen';
import { drillQuestionIds, groupFactsByTopic, maskDigitsRuby, maskNumbersEn } from '../lib/numberSheet';
import { ken, mon, sourceReading } from '../lib/ruby';
import { useNav } from '../nav';

// The facts and the bank are fixed for a build.
const GROUPS = groupFactsByTopic(NUMBER_FACTS);
const inBank = (id: string) => QUESTION_BY_ID.has(id);
const TOPIC_COUNT = new Map(GROUPS.map((g) => [g.topic.id, drillQuestionIds(g.facts, inBank).length]));
const FACT_COUNT = new Map(NUMBER_FACTS.map((f) => [f.id, drillQuestionIds([f], inBank).length]));

const sectionId = (t: NumberTopicId) => `nt-${t}`;

export function NumberSheet({ topic }: { topic?: NumberTopicId }) {
  const nav = useNav();
  const [hide, setHide] = useState(false);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(() => new Set());
  const bodyRef = useRef<HTMLElement>(null);

  // Coming back from a drill: show the topic it came from.
  useEffect(() => {
    if (topic) document.getElementById(sectionId(topic))?.scrollIntoView({ block: 'start' });
  }, [topic]);

  const jump = (t: NumberTopicId) => document.getElementById(sectionId(t))?.scrollIntoView({ block: 'start', behavior: 'smooth' });

  const setHidden = (on: boolean) => {
    setHide(on);
    setRevealed(new Set());
  };

  const toggleReveal = (id: string) =>
    setRevealed((r) => {
      const n = new Set(r);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <Screen
      className="numbers"
      bodyRef={bodyRef}
      left={<BackButton onClick={nav.home} />}
      right={
        GROUPS.length > 0 && (
          <IconButton label="トピック一覧へ / Back to the topics" onClick={() => bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>
            ↑
          </IconButton>
        )
      }
      title={
        <span>
          <Ja r="{数字|すうじ}まとめ" />
          <span className="en-sub">Numbers cheat sheet</span>
        </span>
      }
      footer={
        GROUPS.length > 0 && (
          <label className="toggle-row toggle-row--footer">
            <span>
              <Ja r="{数字|すうじ}をかくす" />
              <span className="en-sub">Hide numbers · tap a blank to reveal</span>
            </span>
            <input type="checkbox" className="switch" checked={hide} onChange={(e) => setHidden(e.target.checked)} />
          </label>
        )
      }
    >
      {GROUPS.length === 0 ? (
        <div className="empty">
          <p>
            <Ja r="{数字|すうじ}まとめはまだありません。" />
            <span className="en-sub">No number facts in this build yet.</span>
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => nav.startStudy('set', { set: 'numbers' })}>
            <Ja r="{数字|すうじ}の{問題|もんだい}を{練習|れんしゅう}" />
            <small>Practise the number questions instead</small>
          </button>
        </div>
      ) : (
        <>
          <nav className="topic-chips" aria-label="トピック / Topics">
            {GROUPS.map((g) => (
              <button key={g.topic.id} type="button" className="chip" onClick={() => jump(g.topic.id)}>
                <Ja r={g.topic.reading} />
                <span className="chip-count">{g.facts.length}</span>
              </button>
            ))}
          </nav>

          {GROUPS.map((g) => {
            const count = TOPIC_COUNT.get(g.topic.id) ?? 0;
            return (
              <section key={g.topic.id} id={sectionId(g.topic.id)} className="topic" aria-labelledby={`${sectionId(g.topic.id)}-h`}>
                <div className="topic-head">
                  <h2 className="topic-title" id={`${sectionId(g.topic.id)}-h`}>
                    <Ja r={g.topic.reading} />
                    <span className="en-sub">
                      {g.topic.en} · <Ja r={ken(g.facts.length)} />
                    </span>
                  </h2>
                  <button type="button" className="btn btn-small btn-secondary topic-drill" disabled={count === 0} onClick={() => nav.startStudy('facts', { topic: g.topic.id })}>
                    <Ja r="{練習|れんしゅう}" />
                    <small>{count > 0 ? <Ja r={`Drill · ${mon(count)}`} /> : 'Drill'}</small>
                  </button>
                </div>
                <ul className="facts">
                  {g.facts.map((f) => (
                    <FactCard
                      key={f.id}
                      fact={f}
                      hide={hide}
                      shown={!hide || revealed.has(f.id)}
                      onToggle={() => toggleReveal(f.id)}
                      count={FACT_COUNT.get(f.id) ?? 0}
                      onDrill={() => nav.startStudy('facts', { topic: f.topic, fact: f.id })}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </Screen>
  );
}

function FactCard({
  fact,
  hide,
  shown,
  onToggle,
  count,
  onDrill,
}: {
  fact: NumberFact;
  /** "Hide numbers" is on (the value is a button that reveals / hides it). */
  hide: boolean;
  shown: boolean;
  onToggle: () => void;
  count: number;
  onDrill: () => void;
}) {
  const value = <Ja r={fact.valueReading} />;
  return (
    <li className={`fact${shown ? '' : ' is-hidden'}`}>
      <div className="fact-head">
        <div className="fact-main">
          <span className="fact-context">
            <Ja r={shown ? fact.contextReading : maskDigitsRuby(fact.contextReading)} />
          </span>
          {hide ? (
            <button type="button" className={`fact-value fact-value--btn${shown ? '' : ' is-blank'}`} aria-expanded={shown} onClick={onToggle}>
              {shown ? (
                value
              ) : (
                <>
                  <span className="fact-blank" aria-hidden="true">
                    ？
                  </span>
                  <span className="fact-tap">
                    <Ja r="タップで{表示|ひょうじ}" /> · tap to reveal
                  </span>
                </>
              )}
            </button>
          ) : (
            <span className="fact-value">{value}</span>
          )}
        </div>
        {count > 0 && (
          <button type="button" className="fact-drill" onClick={onDrill} aria-label={`練習 / Drill (${count})`}>
            <Ja r="{練習|れんしゅう}" />
            <small>
              <Ja r={mon(count)} />
            </small>
          </button>
        )}
      </div>
      <p className="fact-text">
        <Ja r={shown ? fact.reading : maskDigitsRuby(fact.reading)} />
      </p>
      <p className="fact-en" lang="en">
        {shown ? fact.en : maskNumbersEn(fact.en)}
      </p>
      <p className="fact-source">
        <Ja r={sourceReading(fact.source)} />
      </p>
    </li>
  );
}
