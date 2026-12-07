import { useCallback, useMemo, useState } from 'react';
import { QUESTIONS } from './data/bank';
import type { CategoryId } from './data/categories';
import { useAppUpdate } from './lib/pwa';
import { newSeed } from './lib/random';
import { buildCategorySession, buildDailySession, buildMistakesSession, localDay } from './lib/scheduler';
import { NavContext, type Nav, type Route, type StudyMode } from './nav';
import { CategoryPicker } from './screens/CategoryPicker';
import { Home } from './screens/Home';
import { MockExam } from './screens/MockExam';
import { MockIntro } from './screens/MockIntro';
import { Results } from './screens/Results';
import { Review } from './screens/Review';
import { Settings } from './screens/Settings';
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
    (mode: StudyMode, category?: CategoryId) => {
      const seed = newSeed();
      const ids =
        mode === 'daily'
          ? buildDailySession(QUESTIONS, progress, { size: settings.sessionSize, today: localDay(), seed })
          : mode === 'category' && category
            ? buildCategorySession(QUESTIONS, progress, category, seed)
            : buildMistakesSession(QUESTIONS, progress, seed);
      if (ids.length === 0) return false;
      setRoute({ name: 'study', session: { mode, category, ids, key: seed } });
      return true;
    },
    [progress, settings.sessionSize],
  );

  const nav = useMemo<Nav>(() => ({ go, home, startStudy, update }), [go, home, startStudy, update]);

  if (!store.ready) {
    return (
      <div className="screen screen--center">
        <p className="muted">読み込み中… / Loading…</p>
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
      screen = <Results key={route.entryId} entryId={route.entryId} />;
      break;
    case 'review':
      screen = <Review />;
      break;
    case 'settings':
      screen = <Settings />;
      break;
  }

  return (
    <NavContext.Provider value={nav}>
      {screen}
      {store.saveError && (
        <div className="toast toast--error" role="alert">
          {store.saveError}
        </div>
      )}
    </NavContext.Provider>
  );
}
