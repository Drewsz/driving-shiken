// Step through a list of cards with the answer and explanation shown (Results → missed cards, Review).

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { QUESTION_BY_ID } from '../data/bank';
import type { Question } from '../data/schema';
import { isIllustrationChoice, type Choice, type IllustrationChoice } from '../lib/scoring';
import { AnswerButtons } from './AnswerButtons';
import { Ja } from './Ja';
import { NO_ILL_CHOICE, QuestionView, useReadingAids } from './QuestionView';
import { BackButton, Screen } from './Screen';

export interface ReviewItem {
  id: string;
  /** The user's answer to show, or null if none. */
  choice: Choice | null;
}

export function CardReviewer({ items, start = 0, onClose, title }: { items: ReviewItem[]; start?: number; onClose: () => void; title: ReactNode }) {
  const aids = useReadingAids();
  const [index, setIndex] = useState(Math.min(start, Math.max(0, items.length - 1)));
  const bodyRef = useRef<HTMLElement>(null);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [index]);

  const item = items[index];
  const q: Question | undefined = item ? QUESTION_BY_ID.get(item.id) : undefined;

  const textChoice = typeof item?.choice === 'boolean' ? item.choice : null;
  const illChoice: IllustrationChoice = isIllustrationChoice(item?.choice) ? item.choice : NO_ILL_CHOICE;

  return (
    <Screen
      bodyRef={bodyRef}
      left={<BackButton onClick={onClose} />}
      title={title}
      footer={
        <>
          {q?.type === 'text' && <AnswerButtons value={textChoice} correctAnswer={q.answer} size="compact" />}
          <div className="exam-nav">
            <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              <Ja r="← {前|まえ}へ" />
            </button>
            <span className="exam-nav-pos">
              {items.length ? index + 1 : 0} / {items.length}
            </span>
            <button type="button" className="btn btn-secondary" disabled={index >= items.length - 1} onClick={() => setIndex(index + 1)}>
              <Ja r="{次|つぎ}へ →" />
            </button>
          </div>
        </>
      }
    >
      {q ? (
        <QuestionView key={q.id} q={q} aids={aids} revealed textChoice={textChoice} illChoice={illChoice} />
      ) : (
        <p className="muted">
          <Ja r="この{問題|もんだい}は{現在|げんざい}の{問題|もんだい}データにありません。" />
          <span className="en-sub">This question is no longer in the bank.</span>
        </p>
      )}
    </Screen>
  );
}
