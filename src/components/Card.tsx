// Text question (文章問題): one statement, answered ○ or ×. The ○/× buttons live in the screen footer.

import { imageUrl } from '../data/bank';
import type { TextQuestion } from '../data/schema';
import { Explanation } from './Explanation';
import { Furigana } from './Furigana';
import { Ja } from './Ja';

interface Props {
  q: TextQuestion;
  /** Show the answer, feedback and explanation. */
  revealed: boolean;
  /** What the user chose (null = not answered). */
  choice: boolean | null;
  furigana: boolean;
  /** Show the English gloss (only pass true after answering). */
  english: boolean;
}

export function Card({ q, revealed, choice, furigana, english }: Props) {
  return (
    <article className="card">
      {q.image && (
        <figure className="sign-figure">
          <img src={imageUrl(q.image)} alt="標識・標示 (sign or marking)" />
        </figure>
      )}
      <p className={`statement${furigana ? ' has-ruby' : ''}`} lang="ja">
        <Furigana text={q.statement} reading={q.reading} show={furigana} />
      </p>
      {english && (
        <p className="gloss" lang="en">
          {q.statementEn}
        </p>
      )}
      {revealed && <TextResult answer={q.answer} choice={choice} />}
      {revealed && <Explanation ja={q.explanation} reading={q.explanationReading} furigana={furigana} en={q.explanationEn} source={q.source} />}
    </article>
  );
}

function TextResult({ answer, choice }: { answer: boolean; choice: boolean | null }) {
  const glyph = answer ? '○' : '×';
  if (choice === null)
    return (
      <div className="result-banner is-neutral" role="status">
        <strong>
          <Ja r={`{正解|せいかい}は ${glyph}`} />
        </strong>
        <span className="en-sub">Answer: {glyph}</span>
      </div>
    );
  const right = choice === answer;
  return (
    <div className={`result-banner ${right ? 'is-right' : 'is-wrong'}`} role="status">
      <strong>
        <Ja r={right ? '✓ {正解|せいかい}' : '✗ {不正解|ふせいかい}'} />
      </strong>
      <span className="en-sub">{right ? 'Correct' : 'Wrong'}</span>
      {!right && (
        <span className="result-answer">
          <Ja r={`{正解|せいかい}は ${glyph}`} />
        </span>
      )}
    </div>
  );
}
