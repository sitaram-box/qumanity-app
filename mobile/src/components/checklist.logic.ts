/**
 * "Getting started" checklist (website getting_started_core.py + static/js/getting_started.js,
 * 2026-12-02). Five tasks shown on the Private tab until all are done. The website decides which
 * are done and credits the held 9-Qoin welcome bonus itself; this file only words and orders what
 * it sends. Wording is the website's English (its 12 language files don't have these yet).
 */

export type ChecklistTaskKey = 'key' | 'family' | 'public' | 'global' | 'contact';
export type SeenTask = 'public' | 'global';
export type TaskTag = 'private' | 'personal' | 'public' | 'global';

export interface ChecklistState {
  tasks: { key: ChecklistTaskKey; done: boolean }[];
  done_count: number;
  total: number;
  /** Stays true once finished, even if an email is later removed. */
  complete: boolean;
  /** amount 0 (status null): joined before 2026-12-03, so no bonus is offered or mentioned. */
  bonus: { amount: number; status: 'held' | 'credited' | null };
  /** True on exactly one response: the one that credited the bonus. */
  credited_now: boolean;
  global_account: boolean;
  /** Kept in the website's session cookie, which the app doesn't keep: use the local flag instead. */
  skipped: boolean;
}

/** The member's own place names, for the website's named labels ("…in Rohini Sector 25"). */
export interface PlaceNames {
  village?: string;
  country?: string;
}

export function taskLabel(key: ChecklistTaskKey, globalAccount: boolean, names: PlaceNames = {}): string {
  switch (key) {
    case 'key':
      return 'Save your Private ID';
    case 'family':
      return 'Add one family member';
    case 'public':
      if (globalAccount) return 'Explore your country';
      return names.village ? `Read or vote on a post in ${names.village}` : 'Read or vote on a post in your village';
    case 'global':
      return names.country ? `See how ${names.country} compares on Earth` : 'See how your country compares on Earth';
    case 'contact':
      return 'Add an email or phone for account recovery';
  }
}

/** Which timeline the task belongs to (the coloured tag beside it). */
export function taskTag(key: ChecklistTaskKey, globalAccount: boolean): TaskTag {
  switch (key) {
    case 'key':
    case 'contact':
      return 'private';
    case 'family':
      return 'personal';
    case 'public':
      return globalAccount ? 'global' : 'public';
    case 'global':
      return 'global';
  }
}

/**
 * Which "seen" tasks a board that has just loaded completes (website getting_started_core:
 * "public" = their own Public board, or their country board for a Global Account; "global" = their
 * country on Earth, i.e. any board on the Global tab).
 *
 * isOwnFirstPublicBoard: the first board on the member's Public tab -- their village, or the
 * deepest place they have when their location ends above a village (e.g. a tehsil with no
 * villages). The website's guide ticks "public" on opening that board, whatever its level.
 */
export function seenTasksForBoard(level: string, globalAccount: boolean, isOwnFirstPublicBoard = false): SeenTask[] {
  if (level === 'country') return globalAccount ? ['public', 'global'] : ['global'];
  if (isOwnFirstPublicBoard) return globalAccount ? [] : ['public'];
  if (level === 'continent' || level === 'earth') return ['global'];
  return [];
}

/** Where tapping an unfinished task takes the member. */
export function taskRoute(key: ChecklistTaskKey, globalAccount: boolean): string {
  switch (key) {
    case 'key':
      return '/keep-key';
    case 'family':
      return '/family-tree';
    case 'public':
      return globalAccount ? '/global' : '/public';
    case 'global':
      return '/global';
    case 'contact':
      return '/profile-change';
  }
}

/** The card shows until every task is done, unless skipped on this phone since the last sign-in. */
export const showChecklist = (s: ChecklistState | null, skippedLocally: boolean): boolean =>
  !!s && !s.complete && !skippedLocally;

/** The held-bonus line, or null when there is no bonus to mention (amount 0) or it is credited. */
export function bonusLine(s: ChecklistState): string | null {
  if (!s.bonus.amount || s.bonus.status !== 'held') return null;
  const left = s.total - s.done_count;
  return left === 1
    ? `One task left for your ${s.bonus.amount} welcome Qoins.`
    : `Your ${s.bonus.amount} welcome Qoins are waiting. Finish all ${s.total} tasks to get them.`;
}

/** The amount to celebrate, or 0: only on the one response that credited the bonus. */
export const celebrationAmount = (s: ChecklistState): number => (s.credited_now && s.bonus.amount > 0 ? s.bonus.amount : 0);

export const creditedText = (amount: number): string =>
  `${amount} welcome Qoins are now in your wallet. Use them to request a service, trade, or support your village.`;
