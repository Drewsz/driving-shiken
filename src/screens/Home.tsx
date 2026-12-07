import { useMemo } from 'react';
import { BANK_ISSUES, QUESTIONS } from '../data/bank';
import { QUESTION_SETS } from '../data/sets';
import { Ja } from '../components/Ja';
import { Screen } from '../components/Screen';
import { fun, mon } from '../lib/ruby';
import { isDue, isNew, localDay } from '../lib/scheduler';
import { useNav } from '../nav';
import { useStore } from '../state';

// Size of each cross-category set (the bank is fixed for a build).
const SET_COUNTS = QUESTION_SETS.map((s) => ({ ...s, count: QUESTIONS.filter((q) => s.test(q)).length }));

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
          <Ja r="{本免|ほんめん}{学科|がっか} {練習|れんしゅう}" />
          <span className="en-sub">Driving test practice</span>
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
              <Ja r="オフラインで{使|つか}えます" />
              <small className="en-sub">Ready to work offline</small>
            </span>
            <button type="button" className="link-btn" onClick={nav.update.dismissOfflineReady}>
              OK
            </button>
          </div>
        )}

        {empty && (
          <div className="notice">
            <Ja r="{問題|もんだい}データがまだありません。" />
            <small className="en-sub">No questions in this build yet.</small>
          </div>
        )}

        <div className="stat-grid">
          <div className="stat">
            <span className="stat-value">{stats.due}</span>
            <span className="stat-label">
              <Ja r="{今日|きょう}の{復習|ふくしゅう}" />
              <span className="en-sub">Due today</span>
            </span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.fresh}</span>
            <span className="stat-label">
              <Ja r="{未学習|みがくしゅう}" />
              <span className="en-sub">New</span>
            </span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.accuracy === null ? '–' : `${stats.accuracy}%`}</span>
            <span className="stat-label">
              <Ja r="{正答率|せいとうりつ}" />
              <span className="en-sub">Accuracy</span>
            </span>
          </div>
          <button type="button" className="stat stat--button" disabled={!last} onClick={() => last && nav.go({ name: 'results', entryId: last.id })}>
            <span className={`stat-value ${last ? (last.passed ? 'text-right' : 'text-wrong') : ''}`}>{last ? last.score : '–'}</span>
            <span className="stat-label">
              <Ja r="{前回|ぜんかい}の{模擬|もぎ}{試験|しけん}" />
              <span className="en-sub">
                Last mock{last && <Ja r={last.passed ? ' · {合格|ごうかく}' : ' · {不合格|ふごうかく}'} />}
              </span>
            </span>
          </button>
        </div>

        {mockSession && (
          <button type="button" className="resume-card" onClick={() => nav.go({ name: 'mock' })}>
            <span className="resume-title">
              <Ja r="{模擬|もぎ}{試験|しけん}を{再開|さいかい}" />
              <span className="en-sub">Resume mock exam</span>
            </span>
            <span className="resume-detail">
              <Ja
                r={`${mockAnswered} / ${mockSession.questionIds.length} {解答|かいとう}{済|ず}み${
                  mockSession.timerEnabled && mockSession.remainingMs !== null ? ` · {残|のこ}り ${fun(Math.ceil(mockSession.remainingMs / 60000))}` : ''
                }`}
              />
            </span>
          </button>
        )}
        <p className="question-count muted">
          <Ja r={`{問題数|もんだいすう} ${QUESTIONS.length}${BANK_ISSUES.length > 0 ? ` · {読|よ}み{込|こ}めなかった{問題|もんだい} ${BANK_ISSUES.length}` : ''}`} />
        </p>
      </div>

      <nav className="home-actions" aria-label="学習モード">
        <button type="button" className="btn btn-primary btn-xl" disabled={dailyCount === 0} onClick={() => nav.startStudy('daily')}>
          <Ja r="{今日|きょう}の{学習|がくしゅう}" />
          <small>
            <Ja r={`Daily study · ${mon(dailyCount)}${stats.due > 0 ? ` ({復習|ふくしゅう} ${Math.min(stats.due, dailyCount)})` : ''}`} />
          </small>
        </button>
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" disabled={empty} onClick={() => nav.go({ name: 'categories' })}>
            <Ja r="{分野別|ぶんやべつ}" />
            <small>Category drill</small>
          </button>
          <button type="button" className="btn btn-secondary" disabled={stats.mistakes === 0} onClick={() => nav.startStudy('mistakes')}>
            <Ja r="{間違|まちが}えた{問題|もんだい}" />
            <small>Mistakes · {stats.mistakes}</small>
          </button>
        </div>
        <div className="set-grid">
          {SET_COUNTS.map((s) => (
            <button key={s.id} type="button" className="btn btn-secondary btn-set" disabled={s.count === 0} onClick={() => nav.startStudy('set', { set: s.id })}>
              <Ja r={s.reading} />
              <small>{s.count === 0 ? `${s.en} · coming soon` : <Ja r={`${s.en} · ${mon(s.count)}`} />}</small>
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-lg" disabled={empty && !mockSession} onClick={() => nav.go({ name: mockSession ? 'mock' : 'mock-intro' })}>
          <Ja r={mockSession ? '{模擬|もぎ}{試験|しけん}を{再開|さいかい}' : '{模擬|もぎ}{試験|しけん}'} />
          <small>{mockSession ? 'Resume mock exam' : <Ja r={`Mock exam · ${mon(95)} · ${fun(50)}`} />}</small>
        </button>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost" onClick={() => nav.go({ name: 'review' })}>
            <Ja r="{見直|みなお}し" />
            <small>Review</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => nav.go({ name: 'settings' })}>
            <Ja r="{設定|せってい}" />
            <small>Settings</small>
          </button>
        </div>
      </nav>
    </Screen>
  );
}
