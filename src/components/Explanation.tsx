import type { RubyText } from '../data/schema';
import { sourceReading } from '../lib/ruby';
import { Furigana } from './Furigana';
import { Ja } from './Ja';

interface Props {
  ja: string;
  /** `ja` with furigana markup; questions written before it existed have none, so fall back to `ja`. */
  reading?: RubyText;
  /** The card's furigana toggle. */
  furigana: boolean;
  en: string;
  source: string;
}

export function Explanation({ ja, reading, furigana, en, source }: Props) {
  const ruby = furigana && !!reading;
  return (
    <section className="explanation" aria-label="解説 Explanation">
      <h3 className="section-label">
        <Ja r="{解説|かいせつ}" /> <span className="en-sub">Explanation</span>
      </h3>
      <p className={`explanation-ja${ruby ? ' has-ruby' : ''}`} lang="ja">
        {reading ? <Furigana text={ja} reading={reading} show={furigana} /> : ja}
      </p>
      <p className="explanation-en" lang="en">
        {en}
      </p>
      <p className="explanation-source" lang="ja">
        <span className="source-label">
          <Ja r="{出典|しゅってん}" />
        </span>{' '}
        <Ja r={sourceReading(source)} />
      </p>
    </section>
  );
}
