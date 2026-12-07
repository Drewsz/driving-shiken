import { useMemo, useState } from 'react';
import { QUESTIONS } from '../data/bank';
import { CATEGORIES, categoryLabel, type CategoryId } from '../data/categories';
import { CardReviewer } from '../components/CardReviewer';
import { BackButton, Screen } from '../components/Screen';
import { useNav } from '../nav';
import { useStore } from '../state';

type Tab = 'missed' | 'bookmarked' | 'flagged';

const TABS: { id: Tab; ja: string; en: string }[] = [
  { id: 'missed', ja: '間違い', en: 'Missed' },
  { id: 'bookmarked', ja: '保存', en: 'Bookmarked' },
  { id: 'flagged', ja: '報告', en: 'Flagged' },
];

export function Review() {
  const nav = useNav();
  const { data } = useStore();
  const [tab, setTab] = useState<Tab>('missed');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [open, setOpen] = useState<number | null>(null);
  // Freeze the list while a card is open so un-bookmarking does not shift it.
  const [frozen, setFrozen] = useState<string[] | null>(null);

  const inTab = useMemo(
    () =>
      QUESTIONS.filter((q) => {
        const p = data.progress[q.id];
        if (!p) return false;
        if (tab === 'missed') return p.inMistakes;
        if (tab === 'bookmarked') return p.bookmarked;
        return p.flagNote !== null;
      }),
    [data.progress, tab],
  );

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of inTab) m.set(q.category, (m.get(q.category) ?? 0) + 1);
    return m;
  }, [inTab]);

  const list = category === 'all' ? inTab : inTab.filter((q) => q.category === category);

  if (open !== null && frozen) {
    return (
      <CardReviewer
        items={frozen.map((id) => ({ id, choice: data.progress[id]?.lastAnswer ?? null }))}
        start={open}
        onClose={() => {
          setOpen(null);
          setFrozen(null);
        }}
        title={
          <span>
            見直し<span className="en-sub">Review</span>
          </span>
        }
      />
    );
  }

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          見直し<span className="en-sub">Review</span>
        </span>
      }
    >
      <div className="segmented" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.ja}
            <small>{t.en}</small>
          </button>
        ))}
      </div>

      <label className="select-row">
        <span>分野 · Category</span>
        <select value={category} onChange={(e) => setCategory(e.target.value as CategoryId | 'all')}>
          <option value="all">すべて ({inTab.length})</option>
          {CATEGORIES.filter((c) => counts.has(c.id)).map((c) => (
            <option key={c.id} value={c.id}>
              {c.ja} ({counts.get(c.id)})
            </option>
          ))}
        </select>
      </label>

      {list.length === 0 ? (
        <p className="muted empty">
          {tab === 'missed' ? '間違えた問題はありません。' : tab === 'bookmarked' ? '保存した問題はありません。' : '報告した問題はありません。'}
          <span className="en-sub">{tab === 'missed' ? 'No cards on the Mistakes list.' : tab === 'bookmarked' ? 'No bookmarks yet (☆ on a card).' : 'No flagged cards (⚑ on a card).'}</span>
        </p>
      ) : (
        <ul className="list">
          {list.map((q, i) => {
            const p = data.progress[q.id];
            const cat = categoryLabel(q.category);
            return (
              <li key={q.id}>
                <button
                  type="button"
                  className="list-item"
                  onClick={() => {
                    setFrozen(list.map((x) => x.id));
                    setOpen(i);
                  }}
                >
                  <span className="list-main">
                    <span className="list-text">{q.type === 'text' ? q.statement : q.scene}</span>
                    <span className="en-sub">
                      {q.type === 'illustration' ? 'イラスト' : cat.ja}
                      {p && p.seen > 0 && ` · ${p.correct}/${p.seen}`}
                      {tab === 'flagged' && p?.flagNote ? ` · 「${p.flagNote}」` : ''}
                    </span>
                  </span>
                  <span className="list-side" aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}
