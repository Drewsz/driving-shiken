// Ruby-markup builders for UI strings that contain numbers or data (see `Ja` in components/Ja.tsx).
// Markup is `{漢字|かんじ}`, the same as the question data.

import type { RubyText } from '../data/schema';

/** "20問" */
export const mon = (n: number | string): RubyText => `${n}{問|もん}`;

/** "90点" */
export const ten = (n: number | string): RubyText => `${n}{点|てん}`;

/** "3件" */
export const ken = (n: number | string): RubyText => `${n}{件|けん}`;

/** "12秒" */
export const byou = (n: number | string): RubyText => `${n}{秒|びょう}`;

/**
 * "50分" with the right reading of 分 for the number: 1/3/4/6/8/10… → ぷん (いっぷん, さんぷん, じゅっぷん),
 * 2/5/7/9 → ふん (にふん, ごふん).
 */
export function fun(n: number): RubyText {
  const last = Math.abs(Math.trunc(n)) % 10;
  const kana = n === 0 || last === 2 || last === 5 || last === 7 || last === 9 ? 'ふん' : 'ぷん';
  return `${n}{分|${kana}}`;
}

// Counted days ("あと3日" = みっか): the native readings 1–10, 14, 20 and 24; にち otherwise.
const NICHI: Record<number, string> = {
  1: 'いちにち',
  2: 'ふつか',
  3: 'みっか',
  4: 'よっか',
  5: 'いつか',
  6: 'むいか',
  7: 'なのか',
  8: 'ようか',
  9: 'ここのか',
  10: 'とおか',
  14: 'じゅうよっか',
  20: 'はつか',
  24: 'にじゅうよっか',
};

/** "3日" as a number of days (みっか, とおか, 12にち …). */
export function nichi(n: number): RubyText {
  const k = NICHI[n];
  return k ? `{${n}日|${k}}` : `${n}{日|にち}`;
}

// Terms used in the `source` field ("教則 第5章 第8節 1(2)", "教則 付表3 規制標識12" …). Longest first.
const SOURCE_TERMS: [string, string][] = [
  ['道路交通法施行規則', 'どうろこうつうほうしこうきそく'],
  ['道路運送車両法', 'どうろうんそうしゃりょうほう'],
  ['道路交通法', 'どうろこうつうほう'],
  ['教則', 'きょうそく'],
  ['関連', 'かんれん'],
  ['付表', 'ふひょう'],
  ['備考', 'びこう'],
  ['指示', 'しじ'],
  ['規制', 'きせい'],
  ['警戒', 'けいかい'],
  ['補助', 'ほじょ'],
  ['標識', 'ひょうしき'],
  ['標示', 'ひょうじ'],
  ['用語', 'ようご'],
  ['第', 'だい'],
  ['章', 'しょう'],
  ['節', 'せつ'],
  ['注', 'ちゅう'],
];
const SOURCE_RE = new RegExp(SOURCE_TERMS.map(([k]) => k).join('|'), 'g');
const SOURCE_KANA = new Map(SOURCE_TERMS);

/** Furigana markup for a question's `source` reference. Unknown kanji are left as they are. */
export function sourceReading(source: string): RubyText {
  return source.replace(SOURCE_RE, (m) => `{${m}|${SOURCE_KANA.get(m)}}`);
}
