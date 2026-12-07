// Simple in-app navigation (no router).

import { createContext, useContext } from 'react';
import type { CategoryId } from './data/categories';
import type { QuestionSetId } from './data/sets';
import type { AppUpdate } from './lib/pwa';

export type StudyMode = 'daily' | 'category' | 'mistakes' | 'set';

/** What to study within a mode: the category for 'category', the question set for 'set'. */
export interface StudyTarget {
  category?: CategoryId;
  set?: QuestionSetId;
}

export interface StudySession extends StudyTarget {
  mode: StudyMode;
  ids: string[];
  /** Changes for every new session so screens remount. */
  key: number;
}

export type Route =
  | { name: 'home' }
  | { name: 'categories' }
  | { name: 'study'; session: StudySession }
  | { name: 'mock-intro' }
  | { name: 'mock' }
  | { name: 'results'; entryId: string }
  | { name: 'review' }
  | { name: 'settings' };

export interface Nav {
  go: (r: Route) => void;
  home: () => void;
  /** Build a session from the current progress and open it. Returns false when there is nothing to study. */
  startStudy: (mode: StudyMode, target?: StudyTarget) => boolean;
  update: AppUpdate;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('useNav outside NavContext');
  return n;
}
