import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Ja, UiFuriganaContext } from './components/Ja';
import { QUESTION_BY_ID, QUESTIONS } from './data/bank';
import { NUMBER_FACTS } from './data/numberFactsData';
import { QUESTION_SETS } from './data/sets';
import { drillQuestionIds, selectFacts } from './lib/numberSheet';
import { useAppUpdate } from './lib/pwa';
import { newSeed } from './lib/random';
import { buildCategorySession, buildDailySession, buildIdsSession, buildMistakesSession, buildSetSession, localDay } from './lib/scheduler';
import { NavContext, type Nav, type Route, type StudyMode, type StudyTarget } from './nav';
import { CategoryPicker } from './screens/CategoryPicker';
import { Home } from './screens/Home';
import { MockExam } from './screens/MockExam';
import { MockIntro } from './screens/MockIntro';
import { NumberSheet } from './screens/NumberSheet';
import { Results } from './screens/Results';
import { Review } from './screens/Review';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { Study } from './screens/Study';
import { StoreProvider, useStore } from './state';

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const store = useStore();
  const update = useAppUpdate();
  const [route, setRoute] = useState<Route>({ name: 'home' });

  const go = useCallback((r: Route) => setRoute(r), []);
  const home = useCallback(() => setRoute({ name: 'home' }), []);

  const { progress, settings } = store.data;
  const startStudy = useCallback(
    (mode: StudyMode, target: StudyTarget = {}) => {
      const seed = newSeed();
      const { category, set, topic, fact } = target;
      const inSet = QUESTION_SETS.find((s) => s.id === set)?.test;
      let ids: string[] = [];
      if (mode === 'daily') ids = buildDailySession(QUESTIONS, progress, { size: settings.sessionSize, today: localDay(), seed });
      else if (mode === 'category' && category) ids = buildCategorySession(QUESTIONS, progress, category, seed);
      else if (mode === 'set' && inSet) ids = buildSetSession(QUESTIONS, progress, inSet, { size: settings.sessionSize, seed });
      else if (mode === 'mistakes') ids = buildMistakesSession(QUESTIONS, progress, seed);
      else if (mode === 'facts') {
        const wanted = drillQuestionIds(selectFacts(NUMBER_FACTS, { topic, fact }), (id) => QUESTION_BY_ID.has(id));
        ids = buildIdsSession(QUESTIONS, progress, wanted, { size: settings.sessionSize, seed });
      }
      if (ids.length === 0) return false;
      setRoute({ name: 'study', session: { mode, category, set, topic, fact, ids, key: seed } });
      return true;
    },
    [progress, settings.sessionSize],
  );

  const nav = useMemo<Nav>(() => ({ go, home, startStudy, update }), [go, home, startStudy, update]);

  // Settings → ふりがな is the global switch for furigana on UI labels (cards start from it too).
  // Until the settings are loaded, furigana is shown (the default).
  const furigana = store.ready ? settings.furigana : true;
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('furigana', furigana);
  }, [furigana]);

  if (!store.ready) {
    return (
      <div className="screen screen--center">
        <p className="muted">
          <Ja r="{読|よ}み{込|こ}み{中|ちゅう}… / Loading…" />
        </p>
      </div>
    );
  }

  let screen;
  switch (route.name) {
    case 'home':
      screen = <Home />;
      break;
    case 'categories':
      screen = <CategoryPicker />;
      break;
    case 'study':
      screen = <Study key={route.session.key} session={route.session} />;
      break;
    case 'mock-intro':
      screen = <MockIntro />;
      break;
    case 'mock':
      screen = <MockExam />;
      break;
    case 'results':
      screen = <Results key={route.entryId} entryId={route.entryId} from={route.from} />;
      break;
    case 'review':
      screen = <Review />;
      break;
    case 'settings':
      screen = <Settings />;
      break;
    case 'stats':
      screen = <Stats />;
      break;
    case 'numbers':
      screen = <NumberSheet topic={route.topic} />;
      break;
  }

  return (
    <UiFuriganaContext.Provider value={furigana}>
      <NavContext.Provider value={nav}>
        {screen}
        {store.saveError && (
          <div className="toast toast--error" role="alert">
            <Ja r={store.saveError} />
          </div>
        )}
      </NavContext.Provider>
    </UiFuriganaContext.Provider>
  );
}
