// 数字まとめ — every number from the 教則 a driver must know, for the cheat-sheet screen.
// Data: src/data/number-facts.json (array of NumberFact). Checked by scripts/validate.ts.

import { checkRubyText, type RubyText } from './schema';

export const NUMBER_TOPICS = [
  { id: 'distance', ja: '距離', reading: '{距離|きょり}', en: 'Distances' },
  { id: 'speed', ja: '速度', reading: '{速度|そくど}', en: 'Speeds' },
  { id: 'size-weight', ja: '大きさ・重さ', reading: '{大|おお}きさ・{重|おも}さ', en: 'Sizes and weights' },
  { id: 'time', ja: '時間・期間', reading: '{時間|じかん}・{期間|きかん}', en: 'Times and periods' },
  { id: 'age', ja: '年齢', reading: '{年齢|ねんれい}', en: 'Ages' },
  { id: 'count', ja: '人数・台数など', reading: '{人数|にんずう}・{台数|だいすう}など', en: 'Counts and other numbers' },
] as const;

export type NumberTopicId = (typeof NUMBER_TOPICS)[number]['id'];

export interface NumberFact {
  id: string; // `nf-NNNN`
  topic: NumberTopicId;
  context: string; // short situation label, e.g. "駐停車禁止"
  contextReading: RubyText;
  value: string; // the number as shown, half-width digits, e.g. "5メートル", "時速100キロメートル"
  valueReading: RubyText; // furigana for the value (same text if it has no kanji)
  text: string; // one-sentence Japanese rule, e.g. "交差点とその端から5メートル以内は駐停車禁止。"
  reading: RubyText;
  en: string; // English version of the rule
  source: string; // 教則 reference, same format as questions
  questionIds: string[]; // ids of bank questions that test this number (may be empty)
}

/** Validation errors for one fact (empty = valid). `questionExists` checks questionIds against the bank. */
export function validateNumberFact(f: unknown, questionExists?: (id: string) => boolean): string[] {
  const errors: string[] = [];
  if (typeof f !== 'object' || f === null) return ['not an object'];
  const r = f as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : '(no id)';
  const e = (m: string) => errors.push(`${id}: ${m}`);
  const str = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
  if (!str(r.id) || !/^nf-\d{4}$/.test(r.id)) e('id must be `nf-NNNN`');
  if (!NUMBER_TOPICS.some((t) => t.id === r.topic)) e(`unknown topic "${String(r.topic)}"`);
  for (const [plain, ruby] of [
    ['context', 'contextReading'],
    ['value', 'valueReading'],
    ['text', 'reading'],
  ] as const) {
    if (!str(r[plain])) e(`${plain} missing`);
    else checkRubyText(errors, `${id}.${ruby}`, r[ruby], r[plain] as string);
  }
  if (str(r.value) && !/[0-9]/.test(r.value as string)) e('value must contain a half-width digit');
  if (!str(r.en)) e('en missing');
  if (!str(r.source) || !/^教則 /.test(r.source as string)) e('source must cite the 教則');
  if (!Array.isArray(r.questionIds) || !r.questionIds.every((x) => typeof x === 'string')) e('questionIds must be a string array');
  else if (questionExists) for (const q of r.questionIds as string[]) if (!questionExists(q)) e(`unknown question id ${q}`);
  return errors;
}
