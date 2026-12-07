import { useMemo, useState } from 'react';
import { QUESTION_BY_ID, QUESTIONS } from '../data/bank';
import { Ja } from '../components/Ja';
import { BackButton, Screen } from '../components/Screen';
import { newSeed } from '../lib/random';
import { fun, mon, ten } from '../lib/ruby';
import { buildMockExam } from '../lib/scheduler';
import { maxPointsFor } from '../lib/scoring';
import { MOCK_DURATION_MS } from '../lib/storage';
import { useNav } from '../nav';
import { useStore } from '../state';

export function MockIntro() {
  const nav = useNav();
  const { data, setMockSession } = useStore();
  const [timer, setTimer] = useState(data.settings.mockTimer);

  // What the exam would look like with the current bank (exact selection happens on Start).
  const preview = useMemo(() => {
    const ids = buildMockExam(QUESTIONS, { seed: 1 });
    const qs = ids.map((id) => QUESTION_BY_ID.get(id)!);
    return {
      total: qs.length,
      text: qs.filter((q) => q.type === 'text').length,
      ill: qs.filter((q) => q.type === 'illustration').length,
      maxPoints: qs.reduce((a, q) => a + maxPointsFor(q), 0),
    };
  }, []);

  const start = () => {
    const ids = buildMockExam(QUESTIONS, { seed: newSeed() });
    if (ids.length === 0) return;
    const now = new Date().toISOString();
    setMockSession({
      id: `mock-${Date.now()}`,
      startedAt: now,
      questionIds: ids,
      answers: {},
      index: 0,
      timerEnabled: timer,
      remainingMs: timer ? MOCK_DURATION_MS : null,
      updatedAt: now,
    });
    nav.go({ name: 'mock' });
  };

  const history = data.mockHistory.slice(-5).reverse();
  const full = preview.total === 95 && preview.maxPoints === 100;

  return (
    <Screen
      left={<BackButton onClick={nav.home} />}
      title={
        <span>
          <Ja r="{模擬|もぎ}{試験|しけん}" />
          <span className="en-sub">Mock exam</span>
        </span>
      }
      footer={
        <button type="button" className="btn btn-primary btn-xl" disabled={preview.total === 0} onClick={start}>
          <Ja r="{開始|かいし}" />
          <small>Start</small>
        </button>
      }
    >
      <section className="panel">
        <ul className="rules">
          <li>
            <Ja r={`{文章|ぶんしょう}{問題|もんだい} ${mon(preview.text)} ({各|かく}${ten(1)}) + イラスト{問題|もんだい} ${mon(preview.ill)} ({各|かく}${ten(2)})`} />
            <span className="en-sub">Text questions 1 pt each; illustration questions 2 pts, only if all three statements are right</span>
          </li>
          <li>
            <Ja r={`${ten(90)}{以上|いじょう}で{合格|ごうかく} (${ten(100)}{満点|まんてん})`} />
            <span className="en-sub">Pass mark 90 / 100. Unanswered counts as wrong.</span>
          </li>
          <li>
            <Ja r="{提出|ていしゅつ}するまで、{前後|ぜんご}に{移動|いどう}して{答|こた}えを{変|か}えられます。{採点|さいてん}は{最後|さいご}だけです。" />
            <span className="en-sub">Move back and forth and change answers until you submit. No feedback until the end.</span>
          </li>
          <li>
            <Ja r="{解答|かいとう}はすぐに{保存|ほぞん}され、{中断|ちゅうだん}しても{後|あと}で{再開|さいかい}できます。" />
            <span className="en-sub">Every answer is saved — pause any time and resume later.</span>
          </li>
        </ul>
        {!full && preview.total > 0 && (
          <p className="notice">
            <Ja
              r={`{現在|げんざい}の{問題数|もんだいすう}では ${mon(preview.total)} (${ten(preview.maxPoints)}{満点|まんてん}) です。{得点|とくてん}は${ten(100)}{満点|まんてん}に{換算|かんさん}します。`}
            />
            <span className="en-sub">
              The bank is still small: this exam has {preview.total} cards ({preview.maxPoints} points), scaled to 100.
            </span>
          </p>
        )}
        {preview.total === 0 && (
          <p className="notice">
            <Ja r="{問題|もんだい}データがありません。" /> · No questions available.
          </p>
        )}
      </section>

      <label className="toggle-row">
        <span>
          <Ja r={`${fun(50)}タイマー`} />
          <span className="en-sub">50-minute countdown (pauses while the app is closed)</span>
        </span>
        <input type="checkbox" className="switch" checked={timer} onChange={(e) => setTimer(e.target.checked)} />
      </label>

      {history.length > 0 && (
        <section>
          <h3 className="section-label">
            <Ja r="これまでの{結果|けっか}" />
            <span className="en-sub">Recent results</span>
          </h3>
          <ul className="list">
            {history.map((h) => (
              <li key={h.id}>
                <button type="button" className="list-item" onClick={() => nav.go({ name: 'results', entryId: h.id })}>
                  <span className="list-main">
                    <span className="list-title">{new Date(h.date).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </span>
                  <span className="list-side">
                    <strong className={h.passed ? 'text-right' : 'text-wrong'}>
                      <Ja r={ten(h.score)} />
                    </strong>
                    <span className="small">
                      <Ja r={h.passed ? '{合格|ごうかく}' : '{不合格|ふごうかく}'} />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
