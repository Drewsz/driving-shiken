// Reading aids and card actions: furigana, English gloss (only after answering), bookmark, flag.

import { Ja } from './Ja';

interface Props {
  furigana: boolean;
  onFurigana: () => void;
  english?: boolean;
  onEnglish?: () => void;
  /** English is only available after the card is answered. Omit `onEnglish` to hide the button. */
  englishEnabled?: boolean;
  bookmarked: boolean;
  onBookmark: () => void;
  flagged: boolean;
  onFlag: () => void;
}

export function CardToolbar({ furigana, onFurigana, english, onEnglish, englishEnabled, bookmarked, onBookmark, flagged, onFlag }: Props) {
  return (
    <div className="card-toolbar" role="toolbar" aria-label="表示と操作">
      <button type="button" className={`tool-btn${furigana ? ' is-on' : ''}`} aria-pressed={furigana} onClick={onFurigana}>
        <span className="tool-icon" aria-hidden="true">
          あ
        </span>
        <span className="tool-label">ふりがな</span>
      </button>
      {onEnglish && (
        <button
          type="button"
          className={`tool-btn${english && englishEnabled ? ' is-on' : ''}`}
          aria-pressed={!!english && !!englishEnabled}
          disabled={!englishEnabled}
          title={englishEnabled ? 'English gloss' : '解答後に表示できます / Available after answering'}
          onClick={onEnglish}
        >
          <span className="tool-icon" aria-hidden="true">
            En
          </span>
          <span className="tool-label">
            <Ja r="{英語|えいご}" />
          </span>
        </button>
      )}
      <button type="button" className={`tool-btn${bookmarked ? ' is-on' : ''}`} aria-pressed={bookmarked} onClick={onBookmark}>
        <span className="tool-icon" aria-hidden="true">
          {bookmarked ? '★' : '☆'}
        </span>
        <span className="tool-label">
          <Ja r="{保存|ほぞん}" />
        </span>
      </button>
      <button type="button" className={`tool-btn${flagged ? ' is-on is-flag' : ''}`} aria-pressed={flagged} onClick={onFlag}>
        <span className="tool-icon" aria-hidden="true">
          ⚑
        </span>
        <span className="tool-label">
          <Ja r="{報告|ほうこく}" />
        </span>
      </button>
    </div>
  );
}
