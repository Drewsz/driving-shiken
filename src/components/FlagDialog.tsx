import { useState } from 'react';
import { Modal } from './Modal';

/** "Question looks wrong" — save a short note for later export. */
export function FlagDialog({ initial, onSave, onRemove, onClose }: { initial: string | null; onSave: (note: string) => void; onRemove: () => void; onClose: () => void }) {
  const [note, setNote] = useState(initial ?? '');
  return (
    <Modal
      title="問題を報告 / Flag this question"
      onClose={onClose}
      actions={
        <>
          {initial !== null && (
            <button type="button" className="btn btn-ghost" onClick={onRemove}>
              報告を取り消す
              <small>Remove flag</small>
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            キャンセル
            <small>Cancel</small>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(note)}>
            保存
            <small>Save</small>
          </button>
        </>
      }
    >
      <p className="muted">問題や答えがおかしいと思ったら、メモを残してください。設定画面からまとめてエクスポートできます。</p>
      <p className="muted en">Something looks wrong? Leave a short note. Export all flags from Settings.</p>
      <textarea className="flag-note" rows={3} maxLength={500} value={note} placeholder="例: 答えが逆では？ / e.g. answer looks reversed" onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}
