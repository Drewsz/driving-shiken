import { useMemo } from 'react';
import { QUESTIONS } from '../data/bank';
import { CATEGORIES, type CategoryId } from '../data/categories';
import { Ja } from '../components/Ja';
import { BackButton, Screen } from '../components/Screen';
import { isDue, localDay } from '../lib/scheduler';
import { useNav } from '../nav';
import { useStore } from '../state';

export function CategoryPicker() {
  const { data } = useStore();
  const nav = useNav();

  const rows = useMemo(() => {
    const today = localDay();
    const m = new Map<CategoryId, { total: number; seen: number; answers: number; correct: number; due: number; mistakes: number }>();
    for (const c of CATEGORIES) m.set(c.id, { total: 0, seen: 0, answers: 0, correct: 0, due: 0, mistakes: 0 });
    for (const q of QUESTIONS) {
      const r = m.get(q.category);
      if (!r) continue;
      const p = data.progress[q.id];
      r.total++;
      if (p && p.seen > 0) {
        r.seen++;
        r.answers += p.seen;
        r.correct += p.correct;
      }
      if (isDue(p, today)) r.due++;
      if (p?.inMistakes) r.mistakes++;
    }
    return CATEGORIES.map((c) => ({ ...c, ...m.get(c.id)! }));
  }, [data.progress]);

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          <Ja r="{分野別|ぶんやべつ}" />
          <span className="en-sub">Category drill</span>
        </span>
      }
    >
      <p className="muted hint">
        <Ja r="{分野|ぶんや}の{全問|ぜんもん}をランダムな{順番|じゅんばん}で{出題|しゅつだい}します。" /> · Every card in the category, in random order.
      </p>
      <ul className="list">
        {rows.map((r) => {
          const acc = r.answers ? Math.round((r.correct / r.answers) * 100) : null;
          return (
            <li key={r.id}>
              <button type="button" className="list-item" disabled={r.total === 0} onClick={() => nav.startStudy('category', { category: r.id })}>
                <span className="list-main">
                  <span className="list-title">
                    <Ja r={r.reading} />
                  </span>
                  <span className="en-sub">{r.en}</span>
                </span>
                <span className="list-side">
                  <span>
                    {r.seen}/{r.total}
                  </span>
                  <span className="muted small">
                    {acc === null ? '–' : `${acc}%`}
                    {r.mistakes > 0 && ` · ✗${r.mistakes}`}
                  </span>
                </span>
              </button>
              {r.total > 0 && (
                <div className="progress-bar" aria-hidden="true">
                  <span style={{ width: `${(r.seen / r.total) * 100}%` }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
