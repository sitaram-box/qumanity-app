/**
 * The Collective Board's voting lock and translation rules, as plain functions (tested in
 * __tests__/boardLock.test.ts). The website decides who is locked (board_lock_core.py); this file only
 * decides what the app shows. Wording from the website's catalog (static/locales/en/board.json,
 * en/dash.json) and docs/PHONE_APP_MIGRATION_PLAN.md §7.
 */

import type { BoardPending, BoardPost, BoardReleased } from '@/api/qumanity';

export type VoteValue = -1 | 0 | 1;

/** The popup's three buttons: a word on each, so colour is never the only signal. */
export const VOTE_CHOICES: { value: VoteValue; sign: string; word: string; tone: 'support' | 'neutral' | 'oppose' }[] = [
  { value: 1, sign: '+1', word: 'Support', tone: 'support' },
  { value: 0, sign: '0', word: 'Neutral', tone: 'neutral' },
  { value: -1, sign: '−1', word: 'Oppose', tone: 'oppose' },
];

export const LOCK_TEXT = {
  title: 'Vote to close this post',
  hint: 'Your vote is needed before you can close this post or open another one. You can change it until voting ends.',
  backToReading: 'Back to reading',
  minimize: 'Minimise',
  open: 'Open',
  waitingOne: '1 post is waiting for your vote',
  translating: 'Translating…',
  showOriginal: 'Show original',
} as const;

export const translateLink = (native: string) => `Translate to ${native}`;
export const machineTranslation = (langName: string | null | undefined) =>
  langName ? `Machine translation from ${langName}` : 'Machine translation';

/** board.released_* — shown once, when a lock ended without a vote. */
export function releasedMessage(r: BoardReleased): string {
  switch (r.reason) {
    case 'closed':
      return 'Voting closed on this post before you voted.';
    case 'gone':
      return 'This post was removed before you voted.';
    case 'moved':
      return 'You moved away from this place, so this post no longer needs your vote.';
  }
}

/** What a failed translation shows under the original text; null = hide the link (400s). */
export function translateErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case 'translate.limit':
      return 'You have translated many posts this hour. Please try again later.';
    case 'translate.paused':
      return 'Translation is paused until next month.';
    case 'translate.bad_language':
    case 'translate.too_long':
      return null;
    default:
      // translate.unavailable, translate.failed, network trouble
      return 'Translation is not available right now.';
  }
}

/** The heading line of a waiting post: its title, else the start of its text. */
export function pendingLabel(p: Pick<BoardPending, 'title' | 'teaser'>): string {
  return p.title?.trim() || p.teaser?.trim() || 'Untitled post';
}

/** What a post card shows before it is opened: the body, or (body withheld) the teaser. */
export function cardPreview(post: Pick<BoardPost, 'content' | 'locked_body' | 'teaser' | 'title'>): string | null {
  if (post.locked_body) return post.title ? null : (post.teaser ?? null);
  return post.content ?? null;
}

/** A first vote on a live post happens inside the opened post (the website needs /open first when
 * QM_BOARD_STRICT_OPEN is on). Changing a vote already cast never needs a new open (B9). */
export function votesOnCard(post: Pick<BoardPost, 'can_vote' | 'my_vote'>): boolean {
  return post.can_vote && post.my_vote !== null && post.my_vote !== undefined;
}

/** Closing the opened post (X, Android Back, tapping elsewhere) shows the vote popup instead while
 * the website says it is locked and no vote has been cast in it yet. */
export function closeNeedsVote(locked: boolean, votedHere: boolean): boolean {
  return locked && !votedHere;
}

/** 409 board.vote_pending → the post still waiting (ApiError.data.pending), else null. */
export function pendingFromError(e: unknown): BoardPending | null {
  const err = e as { status?: number; code?: string; data?: { pending?: BoardPending } } | null;
  if (err?.status === 409 && err.code === 'board.vote_pending' && err.data?.pending) return err.data.pending;
  return null;
}

/** "Show translated" is remembered per post on this phone (B5): at most this many post ids. */
export const REMEMBER_MAX = 150;

export function rememberTranslated(list: number[], id: number, on: boolean): number[] {
  const rest = list.filter((x) => x !== id);
  return on ? [id, ...rest].slice(0, REMEMBER_MAX) : rest;
}

export function parseRemembered(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)).slice(0, REMEMBER_MAX) : [];
  } catch {
    return [];
  }
}
