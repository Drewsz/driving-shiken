// One question with its meta line (category, position) and toolbar. Shared by every mode.

import { useState } from 'react';
import { categoryLabel } from '../data/categories';
import type { Question } from '../data/schema';
import type { IllustrationChoice } from '../lib/scoring';
import { useStore } from '../state';
import { Card } from './Card';
import { CardToolbar } from './CardToolbar';
import { FlagDialog } from './FlagDialog';
import { IllustrationCard } from './IllustrationCard';
import { Ja } from './Ja';

export interface ReadingAids {
  furigana: boolean;
  setFurigana: (v: boolean) => void;
  english: boolean;
  setEnglish: (v: boolean) => void;
}

interface Props {
  q: Question;
  aids: ReadingAids;
  /** Answer, feedback and explanation visible. Also unlocks the English gloss. */
  revealed: boolean;
  /** The mock exam never offers English while answering. */
  englishAllowed?: boolean;
  position?: { index: number; total: number };
  showCategory?: boolean;
  textChoice: boolean | null;
  illChoice: IllustrationChoice;
  onIllChoose?: (i: number, v: boolean) => void;
  /** Extra label before the position, with furigana markup, e.g. "{問|もん} ". */
  positionPrefix?: string;
}

export function QuestionView({ q, aids, revealed, englishAllowed = true, position, showCategory = true, textChoice, illChoice, onIllChoose, positionPrefix }: Props) {
  const { data, toggleBookmark, setFlag } = useStore();
  const [flagOpen, setFlagOpen] = useState(false);
  const p = data.progress[q.id];
  const cat = categoryLabel(q.category);
  const englishEnabled = englishAllowed && revealed;
  const showEnglish = englishEnabled && aids.english;

  return (
    <>
      <div className="q-meta">
        {showCategory && (
          <span className="q-category">
            <Ja r={q.type === 'illustration' ? 'イラスト{問題|もんだい}' : cat.reading} />
            <span className="en-sub">{q.type === 'illustration' ? 'Illustration' : cat.en}</span>
          </span>
        )}
        {position && (
          <span className="q-position" aria-label={`${position.index + 1} / ${position.total}`}>
            {positionPrefix && <Ja r={positionPrefix} />}
            <strong>{position.index + 1}</strong> / {position.total}
          </span>
        )}
      </div>
      <CardToolbar
        furigana={aids.furigana}
        onFurigana={() => aids.setFurigana(!aids.furigana)}
        english={aids.english}
        onEnglish={englishAllowed ? () => aids.setEnglish(!aids.english) : undefined}
        englishEnabled={englishEnabled}
        bookmarked={!!p?.bookmarked}
        onBookmark={() => toggleBookmark(q.id)}
        flagged={p?.flagNote != null}
        onFlag={() => setFlagOpen(true)}
      />
      {q.type === 'text' ? (
        <Card q={q} revealed={revealed} choice={textChoice} furigana={aids.furigana} english={showEnglish} />
      ) : (
        <IllustrationCard q={q} choices={illChoice} onChoose={onIllChoose} revealed={revealed} furigana={aids.furigana} english={showEnglish} />
      )}
      {flagOpen && (
        <FlagDialog
          initial={p?.flagNote ?? null}
          onClose={() => setFlagOpen(false)}
          onSave={(note) => {
            setFlag(q.id, note);
            setFlagOpen(false);
          }}
          onRemove={() => {
            setFlag(q.id, null);
            setFlagOpen(false);
          }}
        />
      )}
    </>
  );
}

export const NO_ILL_CHOICE: IllustrationChoice = [null, null, null];

/** Session-level reading-aid state (the card's あ / En toggles), initialised from Settings. */
export function useReadingAids(): ReadingAids {
  const { data } = useStore();
  const [furigana, setFurigana] = useState(data.settings.furigana);
  const [english, setEnglish] = useState(data.settings.english);
  return { furigana, setFurigana, english, setEnglish };
}
