import { describe, expect, it } from 'vitest';
import {
  cardPreview,
  closeNeedsVote,
  parseRemembered,
  pendingFromError,
  pendingLabel,
  releasedMessage,
  rememberTranslated,
  REMEMBER_MAX,
  translateErrorMessage,
  votesOnCard,
} from '../boardLock.logic';

// The shape of api/client's ApiError (importing it would load React Native).
const apiError = (message: string, status: number, code?: string, data?: unknown) => Object.assign(new Error(message), { status, code, data });

const pending = { post_id: 7, level: 'village' as const, group_id: 'X', title: null, teaser: 'Fix the well', lang_code: 'hi', voting_end: null, opened_at: '', minimized: true };

describe('board voting lock', () => {
  it('a 409 board.vote_pending gives the waiting post', () => {
    expect(pendingFromError(apiError('Vote first', 409, 'board.vote_pending', { pending }))).toEqual(pending);
  });
  it('other errors are not a pending post', () => {
    expect(pendingFromError(apiError('Not found', 404, undefined, {}))).toBeNull();
    expect(pendingFromError(apiError('x', 409, 'other', { pending }))).toBeNull();
    expect(pendingFromError(new Error('offline'))).toBeNull();
  });
  it('closing asks for the vote only while locked and not yet voted', () => {
    expect(closeNeedsVote(true, false)).toBe(true);
    expect(closeNeedsVote(true, true)).toBe(false);
    expect(closeNeedsVote(false, false)).toBe(false);
  });
  it('a first vote is never on the card; changing a vote is', () => {
    expect(votesOnCard({ can_vote: true, my_vote: null })).toBe(false);
    expect(votesOnCard({ can_vote: true, my_vote: 0 })).toBe(true);
    expect(votesOnCard({ can_vote: false, my_vote: 1 })).toBe(false);
  });
  it('the released notice follows its reason', () => {
    expect(releasedMessage({ post_id: 1, reason: 'closed', title: null })).toMatch(/Voting closed/);
    expect(releasedMessage({ post_id: 1, reason: 'gone', title: null })).toMatch(/removed/);
    expect(releasedMessage({ post_id: 1, reason: 'moved', title: null })).toMatch(/moved away/);
  });
  it('the waiting bar names the post by title, else its start', () => {
    expect(pendingLabel({ title: 'Road', teaser: 'x' })).toBe('Road');
    expect(pendingLabel({ title: null, teaser: 'Fix the well' })).toBe('Fix the well');
    expect(pendingLabel({ title: null, teaser: null })).toBe('Untitled post');
  });
  it('a withheld body shows only the teaser of an untitled post', () => {
    expect(cardPreview({ content: null, locked_body: true, teaser: 'Start…', title: null })).toBe('Start…');
    expect(cardPreview({ content: null, locked_body: true, teaser: null, title: 'T' })).toBeNull();
    expect(cardPreview({ content: 'Body', locked_body: false, teaser: null, title: 'T' })).toBe('Body');
  });
});

describe('board translation', () => {
  it('maps the website error codes', () => {
    expect(translateErrorMessage('translate.limit')).toMatch(/this hour/);
    expect(translateErrorMessage('translate.paused')).toMatch(/next month/);
    expect(translateErrorMessage('translate.unavailable')).toMatch(/not available/);
    expect(translateErrorMessage('translate.failed')).toMatch(/not available/);
    expect(translateErrorMessage(undefined)).toMatch(/not available/);
    expect(translateErrorMessage('translate.bad_language')).toBeNull();
    expect(translateErrorMessage('translate.too_long')).toBeNull();
  });
  it('remembers "show translated" per post, newest first, capped', () => {
    expect(rememberTranslated([1, 2], 3, true)).toEqual([3, 1, 2]);
    expect(rememberTranslated([3, 1, 2], 1, false)).toEqual([3, 2]);
    expect(rememberTranslated([3, 1], 1, true)).toEqual([1, 3]);
    const many = Array.from({ length: REMEMBER_MAX }, (_, i) => i);
    expect(rememberTranslated(many, 999, true)).toHaveLength(REMEMBER_MAX);
    expect(parseRemembered('[1,"x",2.5,3]')).toEqual([1, 3]);
    expect(parseRemembered('nope')).toEqual([]);
    expect(parseRemembered(null)).toEqual([]);
  });
});
