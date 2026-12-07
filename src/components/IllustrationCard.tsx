// Illustration question (イラスト問題): a scene with three statements, each answered ○ or ×.
// Scores 2 points only when all three are right.

import { imageUrl } from '../data/bank';
import type { IllustrationQuestion } from '../data/schema';
import type { IllustrationChoice } from '../lib/scoring';
import { AnswerButtons } from './AnswerButtons';
import { Explanation } from './Explanation';
import { Furigana } from './Furigana';

interface Props {
  q: IllustrationQuestion;
  choices: IllustrationChoice;
  /** Omit to lock the toggles. */
  onChoose?: (index: number, value: boolean) => void;
  revealed: boolean;
  furigana: boolean;
  english: boolean;
}

const NUMS = ['(1)', '(2)', '(3)'];

export function IllustrationCard({ q, choices, onChoose, revealed, furigana, english }: Props) {
  const rightCount = q.statements.filter((s, i) => choices[i] === s.answer).length;
  const answeredAll = choices.every((c) => c !== null);
  return (
    <article className="card card--ill">
      <figure className="scene-figure">
        <img src={imageUrl(q.image)} alt="場面のイラスト (scene illustration)" />
      </figure>
      <p className={`scene-text${furigana ? ' has-ruby' : ''}`} lang="ja">
        <Furigana text={q.scene} reading={q.sceneReading} show={furigana} />
      </p>
      {english && (
        <p className="gloss" lang="en">
          {q.sceneEn}
        </p>
      )}
      <ol className="ill-statements">
        {q.statements.map((s, i) => {
          const c = choices[i];
          const state = revealed && c !== null ? (c === s.answer ? 'is-right' : 'is-wrong') : '';
          return (
            <li key={i} className={`ill-statement ${state}`}>
              <p className={`ill-text${furigana ? ' has-ruby' : ''}`} lang="ja">
                <span className="ill-num">{NUMS[i]}</span>
                <Furigana text={s.text} reading={s.reading} show={furigana} />
              </p>
              {english && (
                <p className="gloss" lang="en">
                  {s.textEn}
                </p>
              )}
              <AnswerButtons size="small" label={NUMS[i]} value={c} onChoose={onChoose ? (v) => onChoose(i, v) : undefined} correctAnswer={revealed ? s.answer : undefined} />
            </li>
          );
        })}
      </ol>
      {revealed && (
        <div className={`result-banner ${!answeredAll ? 'is-neutral' : rightCount === 3 ? 'is-right' : 'is-wrong'}`} role="status">
          {answeredAll && rightCount === 3 ? (
            <>
              <strong>✓ 2点</strong>
              <span className="en-sub">3問すべて正解 · all three right, 2 points</span>
            </>
          ) : answeredAll ? (
            <>
              <strong>✗ 0点</strong>
              <span className="en-sub">
                {rightCount} / 3 正解 · 3問すべて正解で2点 (all three must be right)
              </span>
            </>
          ) : (
            <>
              <strong>正解: {q.statements.map((s) => (s.answer ? '○' : '×')).join(' ')}</strong>
              <span className="en-sub">Answers (1)(2)(3)</span>
            </>
          )}
        </div>
      )}
      {revealed && <Explanation ja={q.explanation} en={q.explanationEn} source={q.source} />}
    </article>
  );
}
