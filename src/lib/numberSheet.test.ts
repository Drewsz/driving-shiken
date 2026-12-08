import { describe, expect, it } from 'vitest';
import type { NumberFact } from '../data/numberFacts';
import { stripRuby } from '../data/schema';
import { drillQuestionIds, groupFactsByTopic, maskDigits, maskDigitsRuby, maskNumbersEn, parseNumberFacts, selectFacts } from './numberSheet';
import { buildIdsSession, emptyProgress, type ProgressMap } from './scheduler';
import { textBank } from './test-helpers';

function fact(id: string, topic: NumberFact['topic'], questionIds: string[]): NumberFact {
  return {
    id,
    topic,
    context: '駐停車禁止',
    contextReading: '{駐停車|ちゅうていしゃ}{禁止|きんし}',
    value: '5メートル',
    valueReading: '5メートル',
    text: '交差点から5メートル以内は駐停車禁止。',
    reading: '{交差点|こうさてん}から5メートル{以内|いない}は{駐停車|ちゅうていしゃ}{禁止|きんし}。',
    en: 'No stopping or parking within 5 m of an intersection.',
    source: '教則 第5章 第8節',
    questionIds,
  };
}

const bank = textBank('parking-stopping', 6); // parking-stopping-0001 … 0006
const ids = bank.map((q) => q.id);
const inBank = (id: string) => ids.includes(id);

describe('parseNumberFacts', () => {
  it('keeps valid facts, skips invalid records and duplicates', () => {
    const good = fact('nf-0001', 'distance', [ids[0]]);
    const r = parseNumberFacts([good, { ...good, id: 'bad' }, { ...good, value: 'ごメートル', valueReading: 'ごメートル', id: 'nf-0002' }, good, 'junk']);
    expect(r.facts).toEqual([good]);
    expect(r.issues.length).toBeGreaterThanOrEqual(4);
  });

  it('copes with a missing or non-array file', () => {
    expect(parseNumberFacts(undefined)).toEqual({ facts: [], issues: [] });
    expect(parseNumberFacts({ facts: [] }).facts).toEqual([]);
    expect(parseNumberFacts([])).toEqual({ facts: [], issues: [] });
  });
});

describe('grouping and drill selection', () => {
  const facts = [
    fact('nf-0001', 'speed', [ids[0], ids[1]]),
    fact('nf-0002', 'distance', [ids[1], ids[2], 'gone-0001']),
    fact('nf-0003', 'distance', []),
    fact('nf-0004', 'distance', [ids[2], ids[3]]),
  ];

  it('groups by topic in NUMBER_TOPICS order, leaving out empty topics', () => {
    const g = groupFactsByTopic(facts);
    expect(g.map((x) => x.topic.id)).toEqual(['distance', 'speed']);
    expect(g[0].facts.map((f) => f.id)).toEqual(['nf-0002', 'nf-0003', 'nf-0004']);
  });

  it('a topic drill uses all its facts, deduplicated, ignoring unknown ids', () => {
    const topic = selectFacts(facts, { topic: 'distance' });
    expect(topic.map((f) => f.id)).toEqual(['nf-0002', 'nf-0003', 'nf-0004']);
    expect(drillQuestionIds(topic, inBank)).toEqual([ids[1], ids[2], ids[3]]);
  });

  it('a fact drill uses just that fact (it wins over the topic)', () => {
    expect(drillQuestionIds(selectFacts(facts, { topic: 'distance', fact: 'nf-0001' }), inBank)).toEqual([ids[0], ids[1]]);
    expect(selectFacts(facts, { fact: 'nf-9999' })).toEqual([]);
    expect(selectFacts(facts, {})).toEqual([]);
    expect(drillQuestionIds(selectFacts(facts, { fact: 'nf-0003' }), inBank)).toEqual([]);
  });

  it('the session keeps the weakest cards and is capped at the session size', () => {
    const wanted = drillQuestionIds(facts, inBank); // ids 0–3
    const progress: ProgressMap = {
      [ids[0]]: { ...emptyProgress(), seen: 3, correct: 3, box: 4, lastCorrect: true },
      [ids[3]]: { ...emptyProgress(), seen: 2, correct: 1, box: 1, lastCorrect: false, inMistakes: true },
    };
    const s = buildIdsSession(bank, progress, wanted, { size: 3, seed: 7 });
    expect(s).toHaveLength(3);
    expect(s).toContain(ids[3]); // missed last time
    expect(s).not.toContain(ids[0]); // well known, cut by the cap
    expect(s.every((id) => wanted.includes(id))).toBe(true);
    expect(buildIdsSession(bank, progress, [...wanted, 'gone-0001'], { size: 20, seed: 7 })).toHaveLength(4);
    expect(buildIdsSession(bank, progress, [], { size: 20, seed: 7 })).toEqual([]);
  });
});

describe('hide numbers', () => {
  it('masks every number in plain text', () => {
    expect(maskDigits('時速100キロメートル、1.5メートル、3,000円、５人')).toBe('時速□キロメートル、□メートル、□円、□人');
    expect(maskDigits('No digits')).toBe('No digits');
  });

  it('masks digits and number words in the English line', () => {
    expect(maskNumbersEn('Inspect once a day; every 6 months; Two people or ten')).toBe('Inspect □ a day; every □ months; □ people or □');
    expect(maskNumbersEn('Someone has gone')).toBe('Someone has gone');
  });

  it('masks numbers in ruby markup, keeping the markup valid', () => {
    const m = maskDigitsRuby('{交差点|こうさてん}から5メートル{以内|いない}');
    expect(m).toBe('{交差点|こうさてん}から□メートル{以内|いない}');
    expect(stripRuby(m)).toBe('交差点から□メートル以内');
    // A reading on a number would give it away: the whole segment goes.
    expect(maskDigitsRuby('あと{3日|みっか}')).toBe('あと□');
  });
});
