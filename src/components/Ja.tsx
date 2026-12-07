// Japanese UI text with furigana. Labels are written with ruby markup, e.g.
//   <Ja r="{今日|きょう}の{学習|がくしゅう}" />
// and shown with or without the readings according to Settings → ふりがな (the global switch).

import { createContext, useContext } from 'react';
import { stripRuby, type Question, type RubyText } from '../data/schema';
import { Furigana } from './Furigana';

/** Whether UI labels show furigana (Settings → ふりがな). Provided by the app shell. */
export const UiFuriganaContext = createContext(true);

export function useUiFurigana(): boolean {
  return useContext(UiFuriganaContext);
}

/**
 * A Japanese UI string written with `{漢字|かんじ}` markup. Always one inline element, so the text and its
 * <ruby> parts stay together inside flex containers (buttons, tiles).
 */
export function Ja({ r }: { r: RubyText }) {
  const show = useContext(UiFuriganaContext);
  return (
    <span className="ja">
      <Furigana text={stripRuby(r)} reading={r} show={show} />
    </span>
  );
}

/** One-line preview of a question in lists (statement, or the scene for an illustration question). */
export function QuestionText({ q }: { q: Question }) {
  const show = useContext(UiFuriganaContext);
  return (
    <span className="ja">
      {q.type === 'text' ? <Furigana text={q.statement} reading={q.reading} show={show} /> : <Furigana text={q.scene} reading={q.sceneReading} show={show} />}
    </span>
  );
}
