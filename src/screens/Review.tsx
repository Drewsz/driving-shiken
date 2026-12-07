import { useMemo, useState } from 'react';
import { QUESTIONS } from '../data/bank';
import { CATEGORIES, categoryLabel, type CategoryId } from '../data/categories';
import { CardReviewer } from '../components/CardReviewer';
import { Ja, QuestionText } from '../components/Ja';
import { Modal } from '../components/Modal';
import { BackButton, Screen } from '../components/Screen';
import { useNav } from '../nav';
import { useStore } from '../state';

type Tab = 'missed' | 'bookmarked' | 'flagged';

const TABS: { id: Tab; ja: string; en: string }[] = [
  { id: 'missed', ja: '{間違|まちが}い', en: 'Missed' },
  { id: 'bookmarked', ja: '{保存|ほぞん}', en: 'Bookmarked' },
  { id: 'flagged', ja: '{報告|ほうこく}', en: 'Flagged' },
];

const EMPTY: Record<Tab, { ja: string; en: string }> = {
  missed: { ja: '{間違|まちが}えた{問題|もんだい}はありません。', en: 'No cards on the Mistakes list.' },
  bookmarked: { ja: '{保存|ほぞん}した{問題|もんだい}はありません。', en: 'No bookmarks yet (☆ on a card).' },
  flagged: { ja: '{報告|ほうこく}した{問題|もんだい}はありません。', en: 'No flagged cards (⚑ on a card).' },
};

export function Review() {
  const nav = useNav();
  const { data } = useStore();
  const [tab, setTab] = useState<Tab>('missed');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [pickerOpen, setPickerOpen] = useState(false);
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

  // A category with no cards in this tab falls back to "all".
  const cat = category !== 'all' && counts.has(category) ? category : 'all';
  const list = cat === 'all' ? inTab : inTab.filter((q) => q.category === cat);
  const options = [
    { id: 'all' as const, reading: 'すべて', count: inTab.length },
    ...CATEGORIES.filter((c) => counts.has(c.id)).map((c) => ({ id: c.id, reading: c.reading, count: counts.get(c.id)! })),
  ];
  const current = options.find((o) => o.id === cat) ?? options[0];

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
            <Ja r="{見直|みなお}し" />
            <span className="en-sub">Review</span>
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
          <Ja r="{見直|みなお}し" />
          <span className="en-sub">Review</span>
        </span>
      }
    >
      <div className="segmented" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            <Ja r={t.ja} />
            <small>{t.en}</small>
          </button>
        ))}
      </div>

      <div className="select-row">
        <span>
          <Ja r="{分野|ぶんや}" /> · Category
        </span>
        <button type="button" className="select-btn" aria-haspopup="dialog" onClick={() => setPickerOpen(true)}>
          <span className="select-btn-label">
            <Ja r={current.reading} /> ({current.count})
          </span>
          <span className="select-btn-caret" aria-hidden="true">
            ▾
          </span>
        </button>
      </div>

      {pickerOpen && (
        <Modal
          title={
            <>
              <Ja r="{分野|ぶんや}を{選|えら}ぶ" /> <span className="en-sub">Choose a category</span>
            </>
          }
          onClose={() => setPickerOpen(false)}
          actions={
            <button type="button" className="btn btn-secondary" onClick={() => setPickerOpen(false)}>
              <Ja r="{閉|と}じる" />
              <small>Close</small>
            </button>
          }
        >
          <ul className="list picker-list">
            {options.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  className={`list-item${o.id === cat ? ' is-current' : ''}`}
                  aria-pressed={o.id === cat}
                  onClick={() => {
                    setCategory(o.id);
                    setPickerOpen(false);
                  }}
                >
                  <span className="list-main">
                    <span className="list-title">
                      <Ja r={o.reading} />
                    </span>
                    {o.id !== 'all' && <span className="en-sub">{CATEGORIES.find((c) => c.id === o.id)?.en}</span>}
                  </span>
                  <span className="list-side">{o.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}

      {list.length === 0 ? (
        <p className="muted empty">
          <Ja r={EMPTY[tab].ja} />
          <span className="en-sub">{EMPTY[tab].en}</span>
        </p>
      ) : (
        <ul className="list">
          {list.map((q, i) => {
            const p = data.progress[q.id];
            const qCat = categoryLabel(q.category);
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
                    <span className="list-text">
                      <QuestionText q={q} />
                    </span>
                    <span className="en-sub">
                      <Ja r={q.type === 'illustration' ? 'イラスト' : qCat.reading} />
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
