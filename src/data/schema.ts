// Question bank types + runtime validation.
// Shared by the app (src/) and scripts/validate.ts. Keep it dependency-free.

import { CATEGORY_IDS, type CategoryId } from './categories';

export type Trap = 'number' | 'absolute' | 'obligation' | 'exception' | 'similar-term';
export const TRAPS: readonly Trap[] = ['number', 'absolute', 'obligation', 'exception', 'similar-term'];

/**
 * `reading` fields use inline ruby markup: `{漢字|かんじ}`.
 * Removing the markup (keeping the base text) must give back the plain text exactly.
 * Example: "{交差点|こうさてん}とその{端|はし}から5メートル{以内|いない}"
 */
export type RubyText = string;

export interface TextQuestion {
  id: string; // `${category}-NNNN`, unique across the bank
  type: 'text';
  category: CategoryId;
  statement: string; // Japanese, exam style, answer is ○ (true) or × (false)
  reading: RubyText; // statement with furigana markup
  statementEn: string; // English gloss of the statement (shown only after answering)
  answer: boolean;
  explanation: string; // Japanese explanation
  explanationReading?: RubyText; // explanation with furigana markup (required by scripts/validate.ts)
  explanationEn: string; // English explanation
  trap: Trap | null;
  source: string; // e.g. "教則 第5章 第8節" or "教則 付表3"
  image: string | null; // path under public/images, e.g. "signs/stop.svg"
  verified: boolean;
  oftenMissed?: boolean; // curated: a classic ひっかけ point test-takers often get wrong (see docs/authoring.md)
  favorite?: boolean; // the owner's own saved review questions (id `fav-NNNN`, exact wording from their review PDF)
}

export interface IllustrationStatement {
  text: string;
  reading: RubyText;
  textEn: string;
  answer: boolean;
}

export interface IllustrationQuestion {
  id: string; // `scene-NNNN`
  type: 'illustration';
  category: CategoryId;
  scene: string; // Japanese scene description, e.g. "時速40キロメートルで進行しています。…"
  sceneReading: RubyText;
  sceneEn: string;
  image: string; // path under public/images, e.g. "scenes/0007.svg"
  statements: [IllustrationStatement, IllustrationStatement, IllustrationStatement];
  explanation: string;
  explanationReading?: RubyText; // explanation with furigana markup (required by scripts/validate.ts)
  explanationEn: string;
  source: string;
  verified: boolean;
}

export type Question = TextQuestion | IllustrationQuestion;

// ---------------------------------------------------------------------------
// Ruby markup helpers

const RUBY_RE = /\{([^{}|]+)\|([^{}|]+)\}/g;

/** Strip ruby markup, keeping the base text. */
export function stripRuby(s: RubyText): string {
  return s.replace(RUBY_RE, '$1');
}

export type RubySegment = { base: string; ruby?: string };

/** Split ruby markup into segments for rendering with <ruby>. */
export function parseRuby(s: RubyText): RubySegment[] {
  const out: RubySegment[] = [];
  let last = 0;
  for (const m of s.matchAll(RUBY_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ base: s.slice(last, i) });
    out.push({ base: m[1], ruby: m[2] });
    last = i + m[0].length;
  }
  if (last < s.length) out.push({ base: s.slice(last) });
  return out;
}

// ---------------------------------------------------------------------------
// Runtime validation (returns a list of human-readable errors; empty = valid)

const SOURCE_RE = /^教則 (第(1[01]|[1-9])章( 第(1[01]|[1-9])節)?|付表[1-5])/;
const HIRAGANA_KATAKANA_RE = /^[぀-ヿー・]+$/;

function isStr(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/** Push errors if `reading` is not valid ruby markup for `plain` (strips back exactly, kana ruby, no bare kanji). */
export function checkRubyText(errors: string[], where: string, reading: unknown, plain: string) {
  checkRuby(errors, where, reading, plain);
}

function checkRuby(errors: string[], where: string, reading: unknown, plain: string) {
  if (!isStr(reading)) {
    errors.push(`${where}: reading missing`);
    return;
  }
  if (/[{}|]/.test(stripRuby(reading))) {
    errors.push(`${where}: malformed ruby markup (stray { } or |)`);
    return;
  }
  if (stripRuby(reading) !== plain) {
    errors.push(`${where}: reading with markup removed does not equal the text.\n      text:    ${plain}\n      reading: ${stripRuby(reading)}`);
  }
  for (const seg of parseRuby(reading)) {
    if (seg.ruby && !HIRAGANA_KATAKANA_RE.test(seg.ruby)) {
      errors.push(`${where}: ruby "${seg.ruby}" for "${seg.base}" must be kana only`);
    }
    if (!seg.ruby && KANJI_RE.test(seg.base)) {
      errors.push(`${where}: kanji without furigana: "${seg.base.match(KANJI_ALL_RE)?.join('')}"`);
    }
  }
}

const KANJI_RE = /[㐀-䶿一-鿿々〆]/;
const KANJI_ALL_RE = /[㐀-䶿一-鿿々〆]/g;

export function validateQuestion(
  q: unknown,
  opts: { imageExists?: (path: string) => boolean; requireExplanationReading?: boolean } = {},
): string[] {
  const errors: string[] = [];
  if (typeof q !== 'object' || q === null) return ['not an object'];
  const r = q as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : '(no id)';
  const e = (msg: string) => errors.push(`${id}: ${msg}`);

  if (!isStr(r.id)) e('id missing');
  if (!CATEGORY_IDS.includes(r.category as CategoryId)) e(`unknown category "${String(r.category)}"`);
  const fav = r.favorite === true;
  if (r.favorite !== undefined && typeof r.favorite !== 'boolean') e('favorite must be boolean when present');
  // The owner's favourites may cite a law or regulation outside the 教則; everything else must cite the 教則.
  if (!isStr(r.source) || (!fav && !SOURCE_RE.test(r.source as string)))
    e(`source must start like "教則 第5章 第8節" or "教則 付表3", got "${String(r.source)}"`);
  if (typeof r.verified !== 'boolean') e('verified must be boolean');
  if (!isStr(r.explanation)) e('explanation missing');
  else if (r.explanationReading !== undefined || opts.requireExplanationReading)
    checkRuby(errors, `${id}.explanationReading`, r.explanationReading, r.explanation as string);
  if (!isStr(r.explanationEn)) e('explanationEn missing');

  if (r.type === 'text') {
    if (typeof r.id === 'string' && !new RegExp(fav ? '^fav-\\d{4}$' : `^${String(r.category)}-\\d{4}$`).test(r.id))
      e(fav ? 'favourite id must be `fav-NNNN`' : 'id must be `${category}-NNNN`');
    if (!isStr(r.statement)) e('statement missing');
    else checkRuby(errors, `${id}.reading`, r.reading, r.statement as string);
    if (!isStr(r.statementEn)) e('statementEn missing');
    if (typeof r.answer !== 'boolean') e('answer must be boolean');
    if (!(r.trap === null || TRAPS.includes(r.trap as Trap))) e(`trap must be null or one of ${TRAPS.join(', ')}`);
    if (!(r.image === null || isStr(r.image))) e('image must be null or a path');
    if (r.oftenMissed !== undefined && typeof r.oftenMissed !== 'boolean') e('oftenMissed must be boolean when present');
    if (isStr(r.image) && opts.imageExists && !opts.imageExists(r.image as string)) e(`image not found: public/images/${String(r.image)}`);
  } else if (r.type === 'illustration') {
    if (typeof r.id === 'string' && !/^scene-\d{4}$/.test(r.id)) e('id must be `scene-NNNN`');
    if (!isStr(r.scene)) e('scene missing');
    else checkRuby(errors, `${id}.sceneReading`, r.sceneReading, r.scene as string);
    if (!isStr(r.sceneEn)) e('sceneEn missing');
    if (!isStr(r.image)) e('image missing');
    else if (opts.imageExists && !opts.imageExists(r.image as string)) e(`image not found: public/images/${String(r.image)}`);
    if (!Array.isArray(r.statements) || r.statements.length !== 3) e('statements must have exactly 3 items');
    else
      r.statements.forEach((s: unknown, i: number) => {
        const st = (s ?? {}) as Record<string, unknown>;
        if (!isStr(st.text)) e(`statements[${i}].text missing`);
        else checkRuby(errors, `${id}.statements[${i}].reading`, st.reading, st.text as string);
        if (!isStr(st.textEn)) e(`statements[${i}].textEn missing`);
        if (typeof st.answer !== 'boolean') e(`statements[${i}].answer must be boolean`);
      });
  } else {
    e(`type must be "text" or "illustration"`);
  }
  return errors;
}
