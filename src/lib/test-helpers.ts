// Fixture builders for unit tests (not used by the app).

import type { CategoryId } from '../data/categories';
import type { IllustrationQuestion, TextQuestion } from '../data/schema';

export function textQ(id: string, category: CategoryId, answer = true, extra: Partial<TextQuestion> = {}): TextQuestion {
  return {
    id,
    type: 'text',
    category,
    statement: `${id}。`,
    reading: `${id}。`,
    statementEn: id,
    answer,
    explanation: 'x',
    explanationEn: 'x',
    trap: null,
    source: '教則 第5章 第8節',
    image: null,
    verified: false,
    ...extra,
  };
}

export function illQ(id: string, answers: [boolean, boolean, boolean] = [true, false, true], category: CategoryId = 'hazard'): IllustrationQuestion {
  const st = (a: boolean, i: number) => ({ text: `${id}-${i}`, reading: `${id}-${i}`, textEn: `${id}-${i}`, answer: a });
  return {
    id,
    type: 'illustration',
    category,
    scene: 'scene',
    sceneReading: 'scene',
    sceneEn: 'scene',
    image: 'scenes/x.svg',
    statements: [st(answers[0], 0), st(answers[1], 1), st(answers[2], 2)],
    explanation: 'x',
    explanationEn: 'x',
    source: '教則 第5章 第8節',
    verified: false,
  };
}

const pad = (n: number) => String(n).padStart(4, '0');

/** `n` text questions in `category`, alternating ○/×. */
export function textBank(category: CategoryId, n: number, start = 1): TextQuestion[] {
  return Array.from({ length: n }, (_, i) => textQ(`${category}-${pad(start + i)}`, category, i % 2 === 0));
}

export function illBank(n: number): IllustrationQuestion[] {
  return Array.from({ length: n }, (_, i) => illQ(`scene-${pad(i + 1)}`));
}
