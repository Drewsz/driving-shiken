import { Fragment } from 'react';
import { parseRuby } from '../data/schema';

/** Renders `{漢字|かんじ}` reading markup as <ruby>, or the plain text when `show` is off. */
export function Furigana({ text, reading, show }: { text: string; reading: string; show: boolean }) {
  if (!show) return <>{text}</>;
  return (
    <>
      {parseRuby(reading).map((s, i) =>
        s.ruby ? (
          <ruby key={i}>
            {s.base}
            <rp>(</rp>
            <rt>{s.ruby}</rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <Fragment key={i}>{s.base}</Fragment>
        ),
      )}
    </>
  );
}
