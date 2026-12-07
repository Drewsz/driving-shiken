// Study session (Daily / Category drill / Mistakes): exactly one card, feedback after each answer,
// nothing advances until Next. ✕ leaves early; every answer is already saved.

import { useEffect, useRef, useState } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import { categoryLabel } from '../data/categories';
import { NUMBER_TOPICS } from '../data/numberFacts';
import { NUMBER_FACTS } from '../data/numberFactsData';
import type { Question } from '../data/schema';
import { QUESTION_SETS } from '../data/sets';
import { AnswerButtons } from '../components/AnswerButtons';
import { Ja, QuestionText } from '../components/Ja';
import { NO_ILL_CHOICE, QuestionView, useReadingAids } from '../components/QuestionView';
import { CloseButton, Screen } from '../components/Screen';
import { mon } from '../lib/ruby';
import type { IllustrationChoice } from '../lib/scoring';
import { useNav, type StudySession } from '../nav';
import { useStore } from '../state';

/** Header label (furigana markup + English) for each mode; category and set sessions show their own name. */
const MODE_LABEL = {
  daily: { reading: '{今日|きょう}の{学習|がくしゅう}', en: 'Daily study' },
  category: { reading: '{分野別|ぶんやべつ}', en: 'Category drill' },
  mistakes: { reading: '{間違|まちが}えた{問題|もんだい}', en: 'Mistakes' },
  set: { reading: '{学習|がくしゅう}', en: 'Study' },
  facts: { reading: '{数字|すうじ}まとめ', en: 'Cheat sheet drill' },
} as const;

type Label = { reading: string; en: string };

function sessionLabel(session: StudySession): Label {
  if (session.mode === 'category' && session.category) return categoryLabel(session.category);
  if (session.mode === 'facts') {
    const fact = session.fact ? NUMBER_FACTS.find((f) => f.id === session.fact) : undefined;
    if (fact) return { reading: fact.contextReading, en: 'Cheat sheet drill' };
    const topic = NUMBER_TOPICS.find((t) => t.id === session.topic);
    if (topic) return { reading: topic.reading, en: `Cheat sheet drill · ${topic.en}` };
  }
  const set = session.mode === 'set' ? QUESTION_SETS.find((s) => s.id === session.set) : undefined;
  return set ?? MODE_LABEL[session.mode];
}

interface Answered {
  id: string;
  correct: boolean;
}

export function Study({ session }: { session: StudySession }) {
  const nav = useNav();
  const { recordAnswer } = useStore();
  const aids = useReadingAids();
  const [questions] = useState<Question[]>(() => session.ids.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => !!q));
  const [index, setIndex] = useState(0);
  const [textChoice, setTextChoice] = useState<boolean | null>(null);
  const [illChoice, setIllChoice] = useState<IllustrationChoice>(NO_ILL_CHOICE);
  const [revealed, setRevealed] = useState(false);
  const [answered, setAnswered] = useState<Answered[]>([]);
  const [finished, setFinished] = useState(false);
  const bodyRef = useRef<HTMLElement>(null);

  const q = questions[index];

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [index]);

  // After answering, bring the result into view if it landed below the fold (minimal scroll only).
  useEffect(() => {
    if (revealed) bodyRef.current?.querySelector('.result-banner')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [revealed]);

  const answerText = (v: boolean) => {
    if (revealed || !q) return;
    setTextChoice(v);
    const correct = recordAnswer(q, v);
    setAnswered((a) => [...a, { id: q.id, correct }]);
    setRevealed(true);
  };

  const check = () => {
    if (revealed || !q || illChoice.some((c) => c === null)) return;
    const correct = recordAnswer(q, illChoice);
    setAnswered((a) => [...a, { id: q.id, correct }]);
    setRevealed(true);
  };

  const next = () => {
    if (!revealed) return;
    if (index + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setTextChoice(null);
    setIllChoice(NO_ILL_CHOICE);
    setRevealed(false);
  };

  const leave = () => {
    if (answered.length > 0) setFinished(true);
    else if (session.mode === 'facts') nav.go({ name: 'numbers', topic: session.topic });
    else nav.home();
  };

  // Keyboard shortcuts (handy on desktop): O / X to answer, Enter or → for Next.
  const keyRef = useRef({ answerText, next });
  useEffect(() => {
    keyRef.current = { answerText, next };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement || document.querySelector('.modal')) return;
      if (q?.type === 'text' && (e.key === 'o' || e.key === '1')) keyRef.current.answerText(true);
      else if (q?.type === 'text' && (e.key === 'x' || e.key === '2')) keyRef.current.answerText(false);
      else if (e.key === 'Enter' || e.key === 'ArrowRight') keyRef.current.next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q]);

  const label = sessionLabel(session);

  if (finished || !q) {
    return <Summary session={session} answered={answered} total={questions.length} label={label} />;
  }

  const isLast = index + 1 >= questions.length;
  const nextButton = (
    <button type="button" className="btn btn-primary btn-next" onClick={next}>
      <Ja r={isLast ? '{結果|けっか}を{見|み}る' : '{次|つぎ}へ'} />
      <small>{isLast ? 'Finish' : 'Next'} →</small>
    </button>
  );

  let footer;
  if (q.type === 'text') {
    footer = (
      <>
        <AnswerButtons value={textChoice} onChoose={answerText} correctAnswer={revealed ? q.answer : undefined} size={revealed ? 'compact' : 'large'} />
        {revealed && nextButton}
      </>
    );
  } else {
    const ready = illChoice.every((c) => c !== null);
    footer = revealed ? (
      nextButton
    ) : (
      <button type="button" className="btn btn-primary btn-next" disabled={!ready} onClick={check}>
        <Ja r="{確認|かくにん}" />
        <small>{ready ? 'Check' : <Ja r="3{問|もん}すべて{答|こた}えてください · answer all three" />}</small>
      </button>
    );
  }

  return (
    <Screen
      bodyRef={bodyRef}
      left={<CloseButton onClick={leave} label="終了 / Leave (progress is saved)" />}
      title={
        <span>
          <Ja r={label.reading} />
          <span className="en-sub">{label.en}</span>
        </span>
      }
      footer={footer}
    >
      <QuestionView
        key={q.id}
        q={q}
        aids={aids}
        revealed={revealed}
        position={{ index, total: questions.length }}
        textChoice={textChoice}
        illChoice={illChoice}
        onIllChoose={
          revealed
            ? undefined
            : (i, v) =>
                setIllChoice((c) => {
                  const n = [...c] as IllustrationChoice;
                  n[i] = v;
                  return n;
                })
        }
      />
    </Screen>
  );
}

function Summary({ session, answered, total, label }: { session: StudySession; answered: Answered[]; total: number; label: Label }) {
  const nav = useNav();
  const right = answered.filter((a) => a.correct).length;
  const pct = answered.length ? Math.round((right / answered.length) * 100) : 0;
  const early = answered.length < total;
  // Drills from 数字まとめ go back to the cheat sheet; the 数字の問題 set links to it.
  const fromSheet = session.mode === 'facts';
  const toSheet = () => nav.go({ name: 'numbers', topic: session.topic });
  const again = () => nav.startStudy(session.mode, { category: session.category, set: session.set, topic: session.topic, fact: session.fact }) || (fromSheet ? toSheet() : nav.home());
  return (
    <Screen
      title={
        <span>
          <Ja r={`${label.reading} {結果|けっか}`} />
          <span className="en-sub">Session summary</span>
        </span>
      }
      footer={
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={again}>
            <Ja r="もう{一度|いちど}" />
            <small>New session</small>
          </button>
          {fromSheet ? (
            <button type="button" className="btn btn-primary" onClick={toSheet}>
              <Ja r="{数字|すうじ}まとめへ" />
              <small>Cheat sheet</small>
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={nav.home}>
              ホームへ
              <small>Home</small>
            </button>
          )}
        </div>
      }
    >
      <div className="summary-score">
        <span className="summary-big">
          {right} <span className="summary-of">/ {answered.length}</span>
        </span>
        <span className="summary-label">
          <Ja r={`{正解|せいかい} · ${pct}%`} />
          <span className="en-sub">Correct</span>
        </span>
        {early && (
          <p className="muted">
            <Ja r={`{途中|とちゅう}で{終了|しゅうりょう}しました (${answered.length} / ${mon(total)})。{解答|かいとう}は{保存|ほぞん}されています。`} />
            <span className="en-sub">Left early — answers so far are saved.</span>
          </p>
        )}
        {session.mode === 'set' && session.set === 'numbers' && (
          <button type="button" className="btn btn-secondary btn-sheet-link" onClick={() => nav.go({ name: 'numbers' })}>
            <Ja r="{数字|すうじ}まとめで{確認|かくにん}" />
            <small>Check the numbers cheat sheet</small>
          </button>
        )}
      </div>
      <ul className="list summary-list">
        {answered.map((a) => {
          const q = QUESTION_BY_ID.get(a.id);
          if (!q) return null;
          return (
            <li key={a.id} className={`summary-item ${a.correct ? 'is-right' : 'is-wrong'}`}>
              <span className="summary-mark" aria-label={a.correct ? '正解' : '不正解'}>
                {a.correct ? '✓' : '✗'}
              </span>
              <span className="summary-text">
                <QuestionText q={q} />
              </span>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
