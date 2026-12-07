import { useMemo } from 'react';
import { BANK_ISSUES, QUESTIONS } from '../data/bank';
import { Screen } from '../components/Screen';
import { isDue, isNew, localDay } from '../lib/scheduler';
import { useNav } from '../nav';
import { useStore } from '../state';

export function Home() {
  const { data } = useStore();
  const nav = useNav();
  const { progress, mockHistory, mockSession, settings } = data;

  const stats = useMemo(() => {
    const today = localDay();
    let due = 0;
    let fresh = 0;
    let seen = 0;
    let correct = 0;
    let mistakes = 0;
    for (const q of QUESTIONS) {
      const p = progress[q.id];
      if (isDue(p, today)) due++;
      if (isNew(p)) fresh++;
      if (p) {
        seen += p.seen;
        correct += p.correct;
        if (p.inMistakes) mistakes++;
      }
    }
    return { due, fresh, accuracy: seen ? Math.round((correct / seen) * 100) : null, mistakes };
  }, [progress]);

  const last = mockHistory.at(-1);
  const empty = QUESTIONS.length === 0;
  const dailyCount = Math.min(settings.sessionSize, stats.due + stats.fresh);
  const mockAnswered = mockSession ? Object.keys(mockSession.answers).length : 0;

  return (
    <Screen
      className="home"
      title={
        <span className="app-title">
          本免学科 練習<span className="en-sub">Driving test practice</span>
        </span>
      }
    >
      <div className="home-top">
        {nav.update.needRefresh && (
          <button type="button" className="btn btn-update" onClick={nav.update.applyUpdate}>
            アップデートがあります
            <small>Update available — tap to reload</small>
          </button>
        )}
        {nav.update.offlineReady && !nav.update.needRefresh && (
          <div className="notice notice--ok">
            <span>
              オフラインで使えます
              <small className="en-sub">Ready to work offline</small>
            </span>
            <button type="button" className="link-btn" onClick={nav.update.dismissOfflineReady}>
              OK
            </button>
          </div>
        )}

        {empty && (
          <div className="notice">
            問題データがまだありません。
            <small className="en-sub">No questions in this build yet.</small>
          </div>
        )}

        <div className="stat-grid">
          <div className="stat">
            <span className="stat-value">{stats.due}</span>
            <span className="stat-label">
              今日の復習<span className="en-sub">Due today</span>
            </span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.fresh}</span>
            <span className="stat-label">
              未学習<span className="en-sub">New</span>
            </span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.accuracy === null ? '–' : `${stats.accuracy}%`}</span>
            <span className="stat-label">
              正答率<span className="en-sub">Accuracy</span>
            </span>
          </div>
          <button type="button" className="stat stat--button" disabled={!last} onClick={() => last && nav.go({ name: 'results', entryId: last.id })}>
            <span className={`stat-value ${last ? (last.passed ? 'text-right' : 'text-wrong') : ''}`}>{last ? last.score : '–'}</span>
            <span className="stat-label">
              前回の模擬試験<span className="en-sub">Last mock{last ? (last.passed ? ' · 合格' : ' · 不合格') : ''}</span>
            </span>
          </button>
        </div>

        {mockSession && (
          <button type="button" className="resume-card" onClick={() => nav.go({ name: 'mock' })}>
            <span className="resume-title">
              模擬試験を再開<span className="en-sub">Resume mock exam</span>
            </span>
            <span className="resume-detail">
              {mockAnswered} / {mockSession.questionIds.length} 解答済み
              {mockSession.timerEnabled && mockSession.remainingMs !== null && ` · 残り ${Math.ceil(mockSession.remainingMs / 60000)}分`}
            </span>
          </button>
        )}
        <p className="question-count muted">
          問題数 {QUESTIONS.length}
          {BANK_ISSUES.length > 0 && ` · 読み込めなかった問題 ${BANK_ISSUES.length}`}
        </p>
      </div>

      <nav className="home-actions" aria-label="学習モード">
        <button type="button" className="btn btn-primary btn-xl" disabled={dailyCount === 0} onClick={() => nav.startStudy('daily')}>
          今日の学習
          <small>
            Daily study · {dailyCount}問{stats.due > 0 ? ` (復習 ${Math.min(stats.due, dailyCount)})` : ''}
          </small>
        </button>
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" disabled={empty} onClick={() => nav.go({ name: 'categories' })}>
            分野別
            <small>Category drill</small>
          </button>
          <button type="button" className="btn btn-secondary" disabled={stats.mistakes === 0} onClick={() => nav.startStudy('mistakes')}>
            間違えた問題
            <small>Mistakes · {stats.mistakes}</small>
          </button>
        </div>
        <button type="button" className="btn btn-secondary btn-lg" disabled={empty && !mockSession} onClick={() => nav.go({ name: mockSession ? 'mock' : 'mock-intro' })}>
          模擬試験{mockSession ? 'を再開' : ''}
          <small>{mockSession ? 'Resume mock exam' : 'Mock exam · 95問 · 50分'}</small>
        </button>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost" onClick={() => nav.go({ name: 'review' })}>
            見直し
            <small>Review</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => nav.go({ name: 'settings' })}>
            設定
            <small>Settings</small>
          </button>
        </div>
      </nav>
    </Screen>
  );
}
