// Big ○ / × buttons.
//  - Before reveal: tap to choose (in the mock exam the choice can be changed).
//  - After reveal (`correctAnswer` set): locked; the chosen button is marked right/wrong and the correct one is labelled.

import { stripRuby } from '../data/schema';
import { Ja } from './Ja';

interface Props {
  value: boolean | null;
  onChoose?: (v: boolean) => void;
  locked?: boolean;
  /** The right answer; pass it to show feedback. */
  correctAnswer?: boolean | null;
  size?: 'large' | 'compact' | 'small';
  /** Accessible label prefix, e.g. "(1)" for an illustration statement. */
  label?: string;
}

const OPTIONS = [
  { v: true, glyph: '○', ja: '{正|ただ}しい', en: 'True' },
  { v: false, glyph: '×', ja: '{誤|あやま}り', en: 'False' },
] as const;

export function AnswerButtons({ value, onChoose, locked, correctAnswer, size = 'large', label }: Props) {
  const revealed = correctAnswer !== undefined && correctAnswer !== null;
  return (
    <div className={`answer-buttons answer-buttons--${size}`} role="group" aria-label={label ? `${label} ○ / ×` : '○ / ×'}>
      {OPTIONS.map((o) => {
        const chosen = value === o.v;
        const isRight = revealed && correctAnswer === o.v;
        const cls = ['answer-btn', o.v ? 'answer-btn--o' : 'answer-btn--x', chosen && 'is-chosen', revealed && isRight && 'is-right', revealed && chosen && !isRight && 'is-wrong']
          .filter(Boolean)
          .join(' ');
        // After reveal: the correct option says 正解; a wrong choice says あなたの答え (your answer).
        const mark = revealed && chosen && isRight ? '✓' : null;
        const sub = revealed && isRight ? '{正解|せいかい}' : revealed && chosen ? 'あなたの{答|こた}え' : o.ja;
        return (
          <button
            key={String(o.v)}
            type="button"
            className={cls}
            aria-pressed={chosen}
            aria-label={`${label ?? ''}${o.glyph} ${stripRuby(o.ja)}`}
            disabled={locked || revealed || !onChoose}
            onClick={() => onChoose?.(o.v)}
          >
            <span className="answer-glyph" aria-hidden="true">
              {o.glyph}
            </span>
            {size !== 'small' && (
              <span className="answer-sub" aria-hidden="true">
                <Ja r={sub} />
              </span>
            )}
            {mark && (
              <span className="answer-mark" aria-hidden="true">
                {mark}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
