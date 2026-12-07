// Cross-category question sets used by the special study modes.

import type { Question, TextQuestion } from './schema';

/** Number-based questions: the answer turns on a specific number (speed, distance, size, weight, time, age…). */
export function isNumberQuestion(q: Question): q is TextQuestion {
  return q.type === 'text' && (q.trap === 'number' || /[0-9０-９]/.test(q.statement));
}

/** Curated "often missed" questions: classic ひっかけ points (flag set in the question data). */
export function isOftenMissed(q: Question): q is TextQuestion {
  return q.type === 'text' && q.oftenMissed === true;
}

/** The owner's own saved review questions (from their review PDF). */
export function isFavorite(q: Question): q is TextQuestion {
  return q.type === 'text' && q.favorite === true;
}

export const QUESTION_SETS = [
  {
    id: 'favorites',
    ja: 'お気に入り問題',
    reading: 'お{気|き}に{入|い}り{問題|もんだい}',
    en: 'My favourites',
    test: isFavorite,
  },
  {
    id: 'often-missed',
    ja: 'よく間違える問題',
    reading: 'よく{間違|まちが}える{問題|もんだい}',
    en: 'Often missed',
    test: isOftenMissed,
  },
  {
    id: 'numbers',
    ja: '数字の問題',
    reading: '{数字|すうじ}の{問題|もんだい}',
    en: 'Numbers',
    test: isNumberQuestion,
  },
] as const;

export type QuestionSetId = (typeof QUESTION_SETS)[number]['id'];
