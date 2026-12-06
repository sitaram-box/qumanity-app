/**
 * Universal search rules (website static/js/search.js + GET /api/search, PHONE_APP_MIGRATION_PLAN
 * §4). Fixtures are rows from the website's search_core.search() answer.
 */

import { describe, expect, it } from 'vitest';
import {
  DEBOUNCE_MS,
  PRIVATE_MEMBER,
  RECENT_MAX,
  addRecent,
  groupLine,
  noResultsLine,
  parseRecent,
  personLine,
  personName,
  placeLine,
  placeTags,
  publicIdLine,
  queryState,
  readAsLine,
  recentFromPerson,
  recentFromPlace,
  searchProblem,
  showPeopleHint,
  staffChainLine,
  type RecentSearch,
} from '../search.logic';

const rohini25 = {
  type: 'place' as const,
  id: 'CS.DL.3.4.1B',
  level: 'village' as const,
  name: 'Rohini Sector 25',
  context: 'Bawana, North West Delhi, Delhi',
  match: 'prefix',
  near: true,
};

describe('queryState', () => {
  it('shows recent searches for an empty box, asks for more below 2 characters, else searches', () => {
    expect(queryState('')).toBe('recent');
    expect(queryState('   ')).toBe('recent');
    expect(queryState('p')).toBe('short');
    expect(queryState(' p ')).toBe('short');
    expect(queryState('pu')).toBe('search');
    expect(queryState('7881 8304 1907')).toBe('search');
  });

  it('debounces about 250 ms', () => {
    expect(DEBOUNCE_MS).toBe(250);
  });
});

describe('searchProblem', () => {
  it('503 is the place index warming up, retried later', () => {
    const p = searchProblem(503, 'Search is getting ready. Please try again in a minute.');
    expect(p.kind).toBe('warming_up');
    expect(p.message).toMatch(/^Search is getting ready/);
    expect(p.retryMs).toBeGreaterThan(0);
  });

  it('429 is searching too fast, retried after one second', () => {
    const p = searchProblem(429);
    expect(p.kind).toBe('rate_limited');
    expect(p.message).toBe('You are searching very fast. Wait a moment and try again.');
    expect(p.retryMs).toBe(1000);
  });

  it('anything else shows the website message and is not retried', () => {
    expect(searchProblem(0, 'Cannot reach Qumanity')).toEqual({ kind: 'failed', message: 'Cannot reach Qumanity' });
    expect(searchProblem(500).message).toBe('Search failed. Try again.');
  });
});

describe('place rows', () => {
  it('names the level and context', () => {
    expect(placeLine(rohini25)).toBe('Village · Bawana, North West Delhi, Delhi');
    expect(placeLine({ level: 'country', context: '' })).toBe('Country');
  });

  it('tags near you, former names and loose matches', () => {
    expect(placeTags(rohini25)).toEqual(['near you']);
    expect(placeTags({ near: false, match: 'exact', via: { name: 'Orissa', kind: 'former' } })).toEqual(['formerly Orissa']);
    expect(placeTags({ near: false, match: 'inside' })).toEqual(['part of the name']);
    expect(placeTags({ near: false, match: 'variant', via: { name: 'Bombay', kind: 'alias' } })).toEqual(['also Bombay', 'sounds like']);
  });

  it('a folded row counts its places', () => {
    expect(groupLine(5, 'tehsil')).toBe('5 tehsils with this name');
    expect(groupLine(11, 'village')).toBe('11 villages with this name');
  });

  it('explains a "Puri, Orissa" qualifier', () => {
    expect(readAsLine([])).toBeNull();
    expect(readAsLine([{ typed: 'Orissa', places: [{ name: 'Odisha' }] }])).toBe('Inside Odisha (you typed Orissa)');
    expect(readAsLine([{ typed: 'delhi', places: [{ name: 'Delhi' }] }])).toBe('Inside Delhi');
  });
});

describe('people', () => {
  const asha = { name: 'Asha Test', hidden: false, circle_label: 'Family', match: 'prefix', location: 'Rohini Sector 25, Delhi' };

  it('never shows the stand-in name of a hidden member', () => {
    expect(personName(asha)).toBe('Asha Test');
    expect(personName({ name: 'IN-DL-0042', hidden: true })).toBe(PRIVATE_MEMBER);
  });

  it('says how they were found and where they live', () => {
    expect(personLine(asha)).toBe('Family · Rohini Sector 25, Delhi');
    expect(personLine({ match: 'id', location: 'Delhi' })).toBe('Found by ID · Delhi');
    expect(personLine({ match: 'id' })).toBe('Found by ID');
  });

  it('spaces the Public ID', () => {
    expect(publicIdLine('788183041907')).toBe('Public ID 7881 8304 1907');
    expect(publicIdLine(null)).toBeNull();
  });

  it('shows staff the place chain, top down', () => {
    expect(staffChainLine(undefined)).toBeNull();
    expect(
      staffChainLine({ state: { id: 'CS.DL', name: 'Delhi' }, district: { id: 'CS.DL.3', name: 'North West Delhi' }, village: { id: 'CS.DL.3.4.1B', name: 'Rohini Sector 25' } }),
    ).toBe('Lives in (staff view): Delhi › North West Delhi › Rohini Sector 25');
  });

  it('no results, and the circles hint for text searches only', () => {
    expect(noResultsLine('public_id', '7881 8304 1907')).toBe('No one has that Public ID.');
    expect(noResultsLine('text', 'xyzzy')).toBe('Nothing matches “xyzzy”.');
    expect(showPeopleHint('text')).toBe(true);
    expect(showPeopleHint('public_id')).toBe(false);
    expect(showPeopleHint('location_id')).toBe(false);
  });
});

describe('recent searches', () => {
  const place = recentFromPlace(rohini25);
  const person: RecentSearch = { kind: 'person', public_id: '788183041907', name: 'Asha Test' };

  it('keeps only what is needed to reopen a place', () => {
    expect(place).toEqual({ kind: 'place', id: 'CS.DL.3.4.1B', name: 'Rohini Sector 25', level: 'village', context: 'Bawana, North West Delhi, Delhi' });
  });

  it('remembers a hidden member as "Private member", and someone without a Public ID not at all', () => {
    expect(recentFromPerson({ public_id: '111122223333', hidden: true, name: 'IN-DL-0042' })).toEqual({ kind: 'person', public_id: '111122223333', name: PRIVATE_MEMBER });
    expect(recentFromPerson({ public_id: null, hidden: false, name: 'X' })).toBeNull();
  });

  it('newest first, no duplicates, at most 8', () => {
    let list: RecentSearch[] = [];
    list = addRecent(list, place);
    list = addRecent(list, person);
    list = addRecent(list, place);
    expect(list).toEqual([place, person]);
    for (let i = 0; i < 20; i++) list = addRecent(list, { kind: 'place', id: `X.${i}`, name: `P${i}`, level: 'village', context: '' });
    expect(list).toHaveLength(RECENT_MAX);
    expect(list[0]).toMatchObject({ id: 'X.19' });
  });

  it('reads back stored lists and drops anything malformed', () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent(JSON.stringify([place, { kind: 'person', name: 'no id' }, 42, person]))).toEqual([place, person]);
  });
});
