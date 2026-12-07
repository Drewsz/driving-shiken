import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../data/categories';
import { parseRuby, stripRuby } from '../data/schema';
import { QUESTION_SETS } from '../data/sets';
import { fun, sourceReading } from './ruby';

const KANJI = /[㐀-䶿一-鿿々〆]/;
const KANA = /^[぀-ヿー・]+$/;

/** Every kanji is annotated, readings are kana, and stripping the markup gives `plain`. */
function expectFullRuby(reading: string, plain?: string) {
  if (plain !== undefined) expect(stripRuby(reading)).toBe(plain);
  for (const seg of parseRuby(reading)) {
    if (seg.ruby) expect(seg.ruby, `${reading}: ${seg.base}`).toMatch(KANA);
    else expect(KANJI.test(seg.base), `kanji without furigana in "${reading}": ${seg.base}`).toBe(false);
  }
}

describe('category and set labels', () => {
  it('every category has a full furigana reading of its name', () => {
    for (const c of CATEGORIES) expectFullRuby(c.reading, c.ja);
  });
  it('every question set has a full furigana reading of its name', () => {
    for (const s of QUESTION_SETS) expectFullRuby(s.reading, s.ja);
  });
});

describe('fun (minutes)', () => {
  it('reads 分 as ふん or ぷん depending on the number', () => {
    expect(fun(50)).toBe('50{分|ぷん}');
    expect(fun(1)).toBe('1{分|ぷん}');
    expect(fun(3)).toBe('3{分|ぷん}');
    expect(fun(2)).toBe('2{分|ふん}');
    expect(fun(5)).toBe('5{分|ふん}');
    expect(fun(49)).toBe('49{分|ふん}');
  });
});

describe('sourceReading', () => {
  it('annotates every source reference in the question bank', () => {
    const files = import.meta.glob('../data/questions/*.json', { eager: true, import: 'default' }) as Record<string, { source: string }[]>;
    const sources = new Set(Object.values(files).flatMap((qs) => qs.map((q) => q.source)));
    expect(sources.size).toBeGreaterThan(0);
    for (const s of sources) expectFullRuby(sourceReading(s), s);
    expect(sourceReading('教則 第5章 第8節 1(2)')).toBe('{教則|きょうそく} {第|だい}5{章|しょう} {第|だい}8{節|せつ} 1(2)');
  });
});
