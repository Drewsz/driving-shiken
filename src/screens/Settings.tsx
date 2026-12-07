import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { APP_VERSION, BANK_ISSUES, BUILD_ID, DATA_VERSION, ILLUSTRATION_QUESTIONS, QUESTIONS, TEXT_QUESTIONS } from '../data/bank';
import { Ja } from '../components/Ja';
import { Modal } from '../components/Modal';
import { BackButton, Screen } from '../components/Screen';
import { readFileText, saveJsonFile } from '../lib/files';
import { daysSinceExport } from '../lib/backup';
import { examPlan } from '../lib/plan';
import { checkForUpdate } from '../lib/pwa';
import { ken, mon, nichi } from '../lib/ruby';
import { localDay } from '../lib/scheduler';
import { cardsToMaster } from '../lib/stats';
import { buildFlagExport, exportFileName, parseProgressImport, SESSION_SIZES, type ImportResult } from '../lib/storage';
import { useNav } from '../nav';
import { useStore } from '../state';

const META = { appVersion: APP_VERSION, dataVersion: DATA_VERSION };

export function Settings() {
  const nav = useNav();
  const { data, updateSettings, replaceAll, resetAll, backup, exportProgress: saveProgressFile, persisted, persistSupported, requestPersist } = useStore();
  const { settings, progress } = data;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<Extract<ImportResult, { ok: true }> | null>(null);
  /** `text` uses furigana markup. */
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [checking, setChecking] = useState(false);
  /** Result of the last "request storage protection" tap this visit. */
  const [persistAsked, setPersistAsked] = useState(false);

  const flagged = Object.values(progress).filter((p) => p.flagNote !== null).length;
  const answered = Object.values(progress).filter((p) => p.seen > 0).length;

  const today = localDay();
  const toMaster = useMemo(() => cardsToMaster(QUESTIONS, progress), [progress]);
  const plan = examPlan(settings.examDate, today, toMaster);
  const sinceExport = daysSinceExport(backup);

  const exportProgress = async () => {
    const r = await saveProgressFile();
    if (r !== 'cancelled') setMessage({ text: '{学習|がくしゅう}{記録|きろく}をエクスポートしました · Progress exported' });
  };

  const askPersist = async () => {
    await requestPersist();
    setPersistAsked(true);
  };

  const exportFlags = async () => {
    const r = await saveJsonFile(exportFileName('honmen-flags'), buildFlagExport(QUESTIONS, progress, META));
    if (r !== 'cancelled') setMessage({ text: `{報告|ほうこく} ${ken(flagged)}をエクスポートしました · Flags exported` });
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
      setMessage({ text: '{学習|がくしゅう}{記録|きろく}を{読|よ}み{込|こ}みました · Progress imported' });
    } catch (err) {
      setMessage({ text: `{読|よ}み{込|こ}みに{失敗|しっぱい}しました · Import failed: ${String(err)}`, error: true });
    }
    setPendingImport(null);
  };

  const doReset = async () => {
    await resetAll();
    setConfirmReset(false);
    setMessage({ text: '{学習|がくしゅう}{記録|きろく}をリセットしました · Progress reset' });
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
          <Ja r="{設定|せってい}" />
          <span className="en-sub">Settings</span>
        </span>
      }
    >
      {message && (
        <div className={`notice ${message.error ? 'notice--error' : 'notice--ok'}`} role="status">
          <span>
            <Ja r={message.text} />
          </span>
          <button type="button" className="link-btn" onClick={() => setMessage(null)}>
            OK
          </button>
        </div>
      )}

      <section className="settings-section">
        <h3 className="section-label">
          <Ja r="{読|よ}みの{補助|ほじょ}" />
          <span className="en-sub">Reading aids</span>
        </h3>
        <label className="toggle-row">
          <span>
            <Ja r="ふりがなを{表示|ひょうじ}" />
            <span className="en-sub">Furigana on all Japanese text. Cards start with it and can switch it with あ.</span>
          </span>
          <input type="checkbox" className="switch" checked={settings.furigana} onChange={(e) => updateSettings({ furigana: e.target.checked })} />
        </label>
        <label className="toggle-row">
          <span>
            <Ja r="{解答後|かいとうご}に{英語|えいご}を{表示|ひょうじ}" />
            <span className="en-sub">Show English gloss after answering (cards: En)</span>
          </span>
          <input type="checkbox" className="switch" checked={settings.english} onChange={(e) => updateSettings({ english: e.target.checked })} />
        </label>
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          <Ja r="{学習|がくしゅう}1{回|かい}の{問題数|もんだいすう}" />
          <span className="en-sub">Questions per session</span>
        </h3>
        <div className="segmented" role="radiogroup">
          {SESSION_SIZES.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={settings.sessionSize === n} className={settings.sessionSize === n ? 'is-on' : ''} onClick={() => updateSettings({ sessionSize: n })}>
              <Ja r={mon(n)} />
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          <Ja r="{試験日|しけんび}" />
          <span className="en-sub">Exam date</span>
        </h3>
        <div className="date-row">
          <input
            type="date"
            className="date-input"
            aria-label="試験日 / Exam date"
            value={settings.examDate ?? ''}
            onChange={(e) => updateSettings({ examDate: /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) ? e.target.value : null })}
          />
          {settings.examDate && (
            <button type="button" className="btn btn-small btn-ghost" onClick={() => updateSettings({ examDate: null })}>
              クリア
              <small>Clear</small>
            </button>
          )}
        </div>
        <p className="muted small date-note">
          {plan.kind === 'upcoming' && (
            <>
              <Ja r={`あと${nichi(plan.daysLeft)} · {今日|きょう}の{目標|もくひょう} ${mon(plan.target)}`} />
              <span className="en-sub">
                {plan.daysLeft} days left · daily target {plan.target} (cards not yet mastered ÷ days left)
              </span>
            </>
          )}
          {plan.kind === 'today' && (
            <>
              <Ja r="{今日|きょう}が{試験日|しけんび}です。" />
              <span className="en-sub">The exam is today — good luck!</span>
            </>
          )}
          {plan.kind === 'past' && (
            <>
              <Ja r="{試験日|しけんび}が{過|す}ぎています。{新|あたら}しい{日付|ひづけ}を{選|えら}んでください。" />
              <span className="en-sub">This date has passed — pick a new one.</span>
            </>
          )}
          {plan.kind === 'none' && (
            <>
              <Ja r="{設定|せってい}すると、ホームにカウントダウンと{今日|きょう}の{目標|もくひょう}が{出|で}ます。" />
              <span className="en-sub">Optional: shows a countdown and a daily target on Home.</span>
            </>
          )}
        </p>
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          <Ja r="{模擬|もぎ}{試験|しけん}" />
          <span className="en-sub">Mock exam</span>
        </h3>
        <label className="toggle-row">
          <span>
            <Ja r="50{分|ぷん}タイマーを{使|つか}う" />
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
          <Ja r="iPhoneではアプリのデータが{消|き}えることがあります (ホーム{画面|がめん}のアイコンを{削除|さくじょ}すると{消|き}えます)。{定期的|ていきてき}にエクスポートしてください。" />
          <span className="en-sub">iOS can clear a web app's storage, and deleting the home-screen icon deletes it. Export your progress regularly.</span>
        </p>
        <button type="button" className="btn btn-secondary btn-block" onClick={exportProgress}>
          <Ja r="{学習|がくしゅう}{記録|きろく}をエクスポート" />
          <small>
            Export progress (JSON) ·{' '}
            {sinceExport === null ? 'never exported' : sinceExport === 0 ? 'last: today' : `last: ${sinceExport} day${sinceExport === 1 ? '' : 's'} ago`}
          </small>
        </button>
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}>
          <Ja r="{学習|がくしゅう}{記録|きろく}をインポート" />
          <small>Import progress (replaces current data)</small>
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onPickFile} />
        <button type="button" className="btn btn-secondary btn-block" disabled={flagged === 0} onClick={exportFlags}>
          <Ja r={`{報告|ほうこく}した{問題|もんだい}をエクスポート (${flagged})`} />
          <small>Export flagged questions</small>
        </button>
        <div className="status-row">
          <span>
            <Ja r="{保存|ほぞん}データの{保護|ほご}" />
            <span className="en-sub">Persistent storage: asks the browser not to clear your data when space runs low</span>
          </span>
          <span className={`status-pill ${persisted ? 'is-on' : ''}`}>
            {!persistSupported ? (
              <>
                <Ja r="{非対応|ひたいおう}" />
                <small>N/A</small>
              </>
            ) : persisted ? (
              <>
                オン<small>On</small>
              </>
            ) : (
              <>
                オフ<small>Off</small>
              </>
            )}
          </span>
        </div>
        {persistSupported && !persisted && (
          <>
            <button type="button" className="btn btn-secondary btn-block" onClick={askPersist}>
              <Ja r="{保護|ほご}をリクエスト" />
              <small>Request storage protection</small>
            </button>
            {persistAsked && persisted === false && (
              <p className="muted small">
                <Ja r="ブラウザが{許可|きょか}しませんでした。ホーム{画面|がめん}に{追加|ついか}すると{許可|きょか}されやすくなります。" />
                <span className="en-sub">The browser said no. Adding the app to the home screen usually helps. Keep exporting either way.</span>
              </p>
            )}
          </>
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
            <Ja r={checking ? '{確認中|かくにんちゅう}…' : 'アップデートを{確認|かくにん}'} />
            <small>{checking ? 'Checking…' : 'Check for update (needs a connection)'}</small>
          </button>
        )}
      </section>

      <section className="settings-section">
        <h3 className="section-label">
          <Ja r="{情報|じょうほう}" />
          <span className="en-sub">About</span>
        </h3>
        <dl className="about">
          <div>
            <dt>アプリ · App</dt>
            <dd>
              {APP_VERSION} <span className="muted small">({BUILD_ID})</span>
            </dd>
          </div>
          <div>
            <dt>
              <Ja r="{問題|もんだい}データ · Data" />
            </dt>
            <dd>{DATA_VERSION}</dd>
          </div>
          <div>
            <dt>
              <Ja r="{文章|ぶんしょう}{問題|もんだい} · Text" />
            </dt>
            <dd>{TEXT_QUESTIONS.length}</dd>
          </div>
          <div>
            <dt>
              <Ja r="イラスト{問題|もんだい} · Illustration" />
            </dt>
            <dd>{ILLUSTRATION_QUESTIONS.length}</dd>
          </div>
          {BANK_ISSUES.length > 0 && (
            <div>
              <dt>
                <Ja r="{読|よ}み{込|こ}めなかった{問題|もんだい} · Skipped (invalid)" />
              </dt>
              <dd className="text-wrong">{BANK_ISSUES.length}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="settings-section">
        <button type="button" className="btn btn-danger btn-block" onClick={() => setConfirmReset(true)}>
          <Ja r="{学習|がくしゅう}{記録|きろく}をリセット" />
          <small>Reset all progress</small>
        </button>
      </section>

      {pendingImport && (
        <Modal
          title={<Ja r="{学習|がくしゅう}{記録|きろく}を{置|お}き{換|か}えますか？ / Replace progress?" />}
          onClose={() => setPendingImport(null)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setPendingImport(null)}>
                キャンセル
                <small>Cancel</small>
              </button>
              <button type="button" className="btn btn-primary" onClick={doImport}>
                <Ja r="{置|お}き{換|か}える" />
                <small>Replace</small>
              </button>
            </>
          }
        >
          <p>
            <Ja r="{現在|げんざい}の{学習|がくしゅう}{記録|きろく}はすべてこのファイルの{内容|ないよう}に{置|お}き{換|か}わります。" /> · Current progress will be replaced.
          </p>
          <dl className="about">
            <div>
              <dt>
                <Ja r="エクスポート{日時|にちじ} · Exported" />
              </dt>
              <dd>{pendingImport.summary.exportedAt ? new Date(pendingImport.summary.exportedAt).toLocaleString('ja-JP') : '–'}</dd>
            </div>
            <div>
              <dt>
                <Ja r="{解答|かいとう}{済|ず}みの{問題|もんだい} · Answered" />
              </dt>
              <dd>{pendingImport.summary.answered}</dd>
            </div>
            <div>
              <dt>
                <Ja r="{模擬|もぎ}{試験|しけん} · Mocks" />
              </dt>
              <dd>{pendingImport.summary.mocks}</dd>
            </div>
            <div>
              <dt>
                <Ja r="{保存|ほぞん} / {報告|ほうこく} · Bookmarks / flags" />
              </dt>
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
                <dt>
                  <Ja r="{読|よ}み{飛|と}ばし · Skipped entries" />
                </dt>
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
            <Ja r="{学習|がくしゅう}{記録|きろく}・{模擬|もぎ}{試験|しけん}の{履歴|りれき}・{保存|ほぞん}・{報告|ほうこく}がすべて{消|き}えます。{元|もと}に{戻|もど}せません。{先|さき}にエクスポートしておくと{安全|あんぜん}です。" />
            <span className="en-sub">All progress, mock history, bookmarks and flags will be deleted. This cannot be undone — export first.</span>
          </p>
        </Modal>
      )}
    </Screen>
  );
}
