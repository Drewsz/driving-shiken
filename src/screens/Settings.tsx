import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { APP_VERSION, BANK_ISSUES, BUILD_ID, DATA_VERSION, ILLUSTRATION_QUESTIONS, QUESTIONS, TEXT_QUESTIONS } from '../data/bank';
import { Modal } from '../components/Modal';
import { BackButton, Screen } from '../components/Screen';
import { readFileText, saveJsonFile } from '../lib/files';
import { checkForUpdate } from '../lib/pwa';
import { buildFlagExport, buildProgressExport, exportFileName, parseProgressImport, SESSION_SIZES, type ImportResult } from '../lib/storage';
import { useNav } from '../nav';
import { useStore } from '../state';

const META = { appVersion: APP_VERSION, dataVersion: DATA_VERSION };

export function Settings() {
  const nav = useNav();
  const { data, updateSettings, replaceAll, resetAll } = useStore();
  const { settings, progress } = data;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<Extract<ImportResult, { ok: true }> | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null));
  }, []);

  const unverified = QUESTIONS.filter((q) => !q.verified).length;
  const flagged = Object.values(progress).filter((p) => p.flagNote !== null).length;
  const answered = Object.values(progress).filter((p) => p.seen > 0).length;

  const exportProgress = async () => {
    const r = await saveJsonFile(exportFileName('honmen-progress'), buildProgressExport(data, META));
    if (r !== 'cancelled') setMessage({ text: '学習記録をエクスポートしました · Progress exported' });
  };

  const exportFlags = async () => {
    const r = await saveJsonFile(exportFileName('honmen-flags'), buildFlagExport(QUESTIONS, progress, META));
    if (r !== 'cancelled') setMessage({ text: `報告 ${flagged}件をエクスポートしました · Flags exported` });
  };

  const onPickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const r = parseProgressImport(await readFileText(file));
    if (!r.ok) setMessage({ text: r.error, error: true });
    else setPendingImport(r);
  };

  const doImport = async () => {
    if (!pendingImport) return;
    try {
      await replaceAll(pendingImport.data);
      setMessage({ text: '学習記録を読み込みました · Progress imported' });
    } catch (err) {
      setMessage({ text: `読み込みに失敗しました · Import failed: ${String(err)}`, error: true });
    }
    setPendingImport(null);
  };

  const doReset = async () => {
    await resetAll();
    setConfirmReset(false);
    setMessage({ text: '学習記録をリセットしました · Progress reset' });
  };

  const checkUpdate = async () => {
    setChecking(true);
    await checkForUpdate(true);
    setTimeout(() => setChecking(false), 1500);
  };

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          設定<span className="en-sub">Settings</span>
        </span>
      }
    >
      {message && (
        <div className={`notice ${message.error ? 'notice--error' : 'notice--ok'}`} role="status">
          <span>{message.text}</span>
          <button type="button" className="link-btn" onClick={() => setMessage(null)}>
            OK
          </button>
        </div>
      )}

      <section className="settings-section">
        <h3 className="section-label">
          読みの補助<span className="en-sub">Reading aids (defaults; toggle on each card)</span>
        </h3>
        <label className="toggle-row">
          <span>
            ふりがなを表示
            <span className="en-sub">Show furigana from the start</span>
          </span>
          <input type="checkbox" className="switch" checked={settings.furigana} onChange={(e) => updateSettings({ furigana: e.target.checked })} />
        </label>
        <label className="toggle-row">
          <span>
            解答後に英語を表示
            <span className="en-sub">Show English gloss after answering</span>
          </span>
          <input type="checkbox" className="switch" checked={settings.english} onChange={(e) => updateSettings({ english: e.target.checked })} />
        </label>
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          今日の学習の問題数<span className="en-sub">Daily session size</span>
        </h3>
        <div className="segmented" role="radiogroup">
          {SESSION_SIZES.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={settings.sessionSize === n} className={settings.sessionSize === n ? 'is-on' : ''} onClick={() => updateSettings({ sessionSize: n })}>
              {n}問
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          模擬試験<span className="en-sub">Mock exam</span>
        </h3>
        <label className="toggle-row">
          <span>
            50分タイマーを使う
            <span className="en-sub">50-minute countdown on by default</span>
          </span>
          <input type="checkbox" className="switch" checked={settings.mockTimer} onChange={(e) => updateSettings({ mockTimer: e.target.checked })} />
        </label>
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          データ<span className="en-sub">Data · {answered} cards answered</span>
        </h3>
        <p className="notice small">
          iPhoneではアプリのデータが消えることがあります (ホーム画面のアイコンを削除すると消えます)。定期的にエクスポートしてください。
          <span className="en-sub">iOS can clear a web app's storage, and deleting the home-screen icon deletes it. Export your progress regularly.</span>
        </p>
        <button type="button" className="btn btn-secondary btn-block" onClick={exportProgress}>
          学習記録をエクスポート
          <small>Export progress (JSON)</small>
        </button>
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}>
          学習記録をインポート
          <small>Import progress (replaces current data)</small>
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onPickFile} />
        <button type="button" className="btn btn-secondary btn-block" disabled={flagged === 0} onClick={exportFlags}>
          報告した問題をエクスポート ({flagged})
          <small>Export flagged questions</small>
        </button>
        {persisted !== null && (
          <p className="muted small">
            永続ストレージ: {persisted ? '有効' : '無効'} · Persistent storage {persisted ? 'granted' : 'not granted'}
          </p>
        )}
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          アップデート<span className="en-sub">Updates</span>
        </h3>
        {nav.update.needRefresh ? (
          <button type="button" className="btn btn-update btn-block" onClick={nav.update.applyUpdate}>
            アップデートがあります
            <small>Update available — tap to reload</small>
          </button>
        ) : (
          <button type="button" className="btn btn-ghost btn-block" disabled={!nav.update.hasServiceWorker || checking} onClick={checkUpdate}>
            {checking ? '確認中…' : 'アップデートを確認'}
            <small>{checking ? 'Checking…' : 'Check for update (needs a connection)'}</small>
          </button>
        )}
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          情報<span className="en-sub">About</span>
        </h3>
        <dl className="about">
          <div>
            <dt>アプリ · App</dt>
            <dd>
              {APP_VERSION} <span className="muted small">({BUILD_ID})</span>
            </dd>
          </div>
          <div>
            <dt>問題データ · Data</dt>
            <dd>{DATA_VERSION}</dd>
          </div>
          <div>
            <dt>文章問題 · Text</dt>
            <dd>{TEXT_QUESTIONS.length}</dd>
          </div>
          <div>
            <dt>イラスト問題 · Illustration</dt>
            <dd>{ILLUSTRATION_QUESTIONS.length}</dd>
          </div>
          <div>
            <dt>未確認 · Unverified</dt>
            <dd>{unverified}</dd>
          </div>
          {BANK_ISSUES.length > 0 && (
            <div>
              <dt>読み込めなかった問題 · Skipped (invalid)</dt>
              <dd className="text-wrong">{BANK_ISSUES.length}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="settings-section">
        <button type="button" className="btn btn-danger btn-block" onClick={() => setConfirmReset(true)}>
          学習記録をリセット
          <small>Reset all progress</small>
        </button>
      </section>

      {pendingImport && (
        <Modal
          title="学習記録を置き換えますか？ / Replace progress?"
          onClose={() => setPendingImport(null)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setPendingImport(null)}>
                キャンセル
                <small>Cancel</small>
              </button>
              <button type="button" className="btn btn-primary" onClick={doImport}>
                置き換える
                <small>Replace</small>
              </button>
            </>
          }
        >
          <p>現在の学習記録はすべてこのファイルの内容に置き換わります。 · Current progress will be replaced.</p>
          <dl className="about">
            <div>
              <dt>エクスポート日時 · Exported</dt>
              <dd>{pendingImport.summary.exportedAt ? new Date(pendingImport.summary.exportedAt).toLocaleString('ja-JP') : '–'}</dd>
            </div>
            <div>
              <dt>解答済みの問題 · Answered</dt>
              <dd>{pendingImport.summary.answered}</dd>
            </div>
            <div>
              <dt>模擬試験 · Mocks</dt>
              <dd>{pendingImport.summary.mocks}</dd>
            </div>
            <div>
              <dt>保存 / 報告 · Bookmarks / flags</dt>
              <dd>
                {pendingImport.summary.bookmarks} / {pendingImport.summary.flags}
              </dd>
            </div>
            <div>
              <dt>データ · Data version</dt>
              <dd>{pendingImport.summary.dataVersion || '–'}</dd>
            </div>
            {pendingImport.summary.droppedEntries > 0 && (
              <div>
                <dt>読み飛ばし · Skipped entries</dt>
                <dd>{pendingImport.summary.droppedEntries}</dd>
              </div>
            )}
          </dl>
        </Modal>
      )}

      {confirmReset && (
        <Modal
          title="リセットしますか？ / Reset progress?"
          onClose={() => setConfirmReset(false)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmReset(false)}>
                キャンセル
                <small>Cancel</small>
              </button>
              <button type="button" className="btn btn-danger" onClick={doReset}>
                リセット
                <small>Reset</small>
              </button>
            </>
          }
        >
          <p>
            学習記録・模擬試験の履歴・保存・報告がすべて消えます。元に戻せません。先にエクスポートしておくと安全です。
            <span className="en-sub">All progress, mock history, bookmarks and flags will be deleted. This cannot be undone — export first.</span>
          </p>
        </Modal>
      )}
    </Screen>
  );
}
