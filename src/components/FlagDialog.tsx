import { useState } from 'react';
import { Ja } from './Ja';
import { Modal } from './Modal';

/** "Question looks wrong" — save a short note for later export. */
export function FlagDialog({ initial, onSave, onRemove, onClose }: { initial: string | null; onSave: (note: string) => void; onRemove: () => void; onClose: () => void }) {
  const [note, setNote] = useState(initial ?? '');
  return (
    <Modal
      title={<Ja r="{問題|もんだい}を{報告|ほうこく} / Flag this question" />}
      onClose={onClose}
      actions={
        <>
          {initial !== null && (
            <button type="button" className="btn btn-ghost" onClick={onRemove}>
              <Ja r="{報告|ほうこく}を{取|と}り{消|け}す" />
              <small>Remove flag</small>
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            キャンセル
            <small>Cancel</small>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(note)}>
            <Ja r="{保存|ほぞん}" />
            <small>Save</small>
          </button>
        </>
      }
    >
      <p className="muted">
        <Ja r="{問題|もんだい}や{答|こた}えがおかしいと{思|おも}ったら、メモを{残|のこ}してください。{設定|せってい}{画面|がめん}からまとめてエクスポートできます。" />
      </p>
      <p className="muted en">Something looks wrong? Leave a short note. Export all flags from Settings.</p>
      <textarea className="flag-note" rows={3} maxLength={500} value={note} placeholder="e.g. the answer looks reversed" onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}
