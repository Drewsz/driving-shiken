// Simple in-app navigation (no router).

import { createContext, useContext } from 'react';
import type { CategoryId } from './data/categories';
import type { AppUpdate } from './lib/pwa';

export type StudyMode = 'daily' | 'category' | 'mistakes';

export interface StudySession {
  mode: StudyMode;
  category?: CategoryId;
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
  startStudy: (mode: StudyMode, category?: CategoryId) => boolean;
  update: AppUpdate;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('useNav outside NavContext');
  return n;
}
