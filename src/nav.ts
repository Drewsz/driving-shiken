// Simple in-app navigation (no router).

import { createContext, useContext } from 'react';
import type { CategoryId } from './data/categories';
import type { NumberTopicId } from './data/numberFacts';
import type { QuestionSetId } from './data/sets';
import type { AppUpdate } from './lib/pwa';

/** 'facts' = the questions behind 数字まとめ facts (one topic, or one fact). */
export type StudyMode = 'daily' | 'category' | 'mistakes' | 'set' | 'facts';

/** What to study within a mode: the category for 'category', the question set for 'set', a topic or fact for 'facts'. */
export interface StudyTarget {
  category?: CategoryId;
  set?: QuestionSetId;
  /** 'facts': the cheat-sheet topic (also where to return to). */
  topic?: NumberTopicId;
  /** 'facts': a single fact id (`nf-NNNN`); takes precedence over `topic`. */
  fact?: string;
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
  /** `from: 'stats'` = opened from the stats screen (← goes back there). */
  | { name: 'results'; entryId: string; from?: 'stats' }
  | { name: 'review' }
  | { name: 'settings' }
  | { name: 'stats' }
  /** 数字まとめ; `topic` scrolls to that section (e.g. back from a drill). */
  | { name: 'numbers'; topic?: NumberTopicId };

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
