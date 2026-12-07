// Loads src/data/number-facts.json (数字まとめ) at build time, if it exists.
// It is read as raw text and parsed here, so a missing, half-written or invalid file never breaks the app:
// the cheat sheet then shows whatever valid facts there are (or its empty state).

import { parseNumberFacts } from '../lib/numberSheet';
import type { NumberFact } from './numberFacts';

const files = import.meta.glob('./number-facts.json', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

function load(): { facts: NumberFact[]; issues: string[] } {
  const text = Object.values(files)[0];
  if (typeof text !== 'string' || text.trim() === '') return { facts: [], issues: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { facts: [], issues: [`number-facts.json: ${String(e)}`] };
  }
  return parseNumberFacts(raw);
}

const loaded = load();
if (loaded.issues.length) console.warn(`[number-facts] skipped ${loaded.issues.length} problem(s)`, loaded.issues);

export const NUMBER_FACTS: readonly NumberFact[] = loaded.facts;
export const NUMBER_FACT_ISSUES: readonly string[] = loaded.issues;
