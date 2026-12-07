// Study session (Daily / Category drill / Mistakes): exactly one card, feedback after each answer,
// nothing advances until Next. ✕ leaves early; every answer is already saved.

import { useEffect, useRef, useState } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import { categoryLabel } from '../data/categories';
import type { Question } from '../data/schema';
import { AnswerButtons } from '../components/AnswerButtons';
import { NO_ILL_CHOICE, QuestionView, useReadingAids } from '../components/QuestionView';
import { CloseButton, Screen } from '../components/Screen';
import type { IllustrationChoice } from '../lib/scoring';
import { useNav, type StudySession } from '../nav';
import { useStore } from '../state';

const MODE_LABEL = {
  daily: { ja: '今日の学習', en: 'Daily study' },
  category: { ja: '分野別', en: 'Category drill' },
  mistakes: { ja: '間違えた問題', en: 'Mistakes' },
} as const;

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

  const label = session.mode === 'category' && session.category ? categoryLabel(session.category) : MODE_LABEL[session.mode];

  if (finished || !q) {
    return <Summary session={session} answered={answered} total={questions.length} label={label} />;
  }

  const isLast = index + 1 >= questions.length;
  const nextButton = (
    <button type="button" className="btn btn-primary btn-next" onClick={next}>
      {isLast ? '結果を見る' : '次へ'}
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
        確認
        <small>{ready ? 'Check' : '3問すべて答えてください · answer all three'}</small>
      </button>
    );
  }

  return (
    <Screen
      bodyRef={bodyRef}
      left={<CloseButton onClick={leave} label="終了 / Leave (progress is saved)" />}
      title={
        <span>
          {label.ja}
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

function Summary({ session, answered, total, label }: { session: StudySession; answered: Answered[]; total: number; label: { ja: string; en: string } }) {
  const nav = useNav();
  const right = answered.filter((a) => a.correct).length;
  const pct = answered.length ? Math.round((right / answered.length) * 100) : 0;
  const early = answered.length < total;
  return (
    <Screen
      title={
        <span>
          {label.ja} 結果<span className="en-sub">Session summary</span>
        </span>
      }
      footer={
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={() => nav.startStudy(session.mode, session.category) || nav.home()}>
            もう一度
            <small>New session</small>
          </button>
          <button type="button" className="btn btn-primary" onClick={nav.home}>
            ホームへ
            <small>Home</small>
          </button>
        </div>
      }
    >
      <div className="summary-score">
        <span className="summary-big">
          {right} <span className="summary-of">/ {answered.length}</span>
        </span>
        <span className="summary-label">
          正解 · {pct}%<span className="en-sub">Correct</span>
        </span>
        {early && (
          <p className="muted">
            途中で終了しました ({answered.length} / {total} 問)。解答は保存されています。
            <span className="en-sub">Left early — answers so far are saved.</span>
          </p>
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
              <span className="summary-text">{q.type === 'text' ? q.statement : q.scene}</span>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
