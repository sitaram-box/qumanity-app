/**
 * Universal search (website static/js/search.js + search_core.py, 2026-12-04): wording, what to
 * send, what an error means, and the recent-searches list. No React Native here, so it is tested
 * directly (components/__tests__/search.test.ts).
 */

import type { BoardLevel, SearchPerson, SearchPlace } from '@/api/qumanity';
import { formatPublicId } from './publicId.logic';

/** Wait this long after the last keystroke before searching (website: 220 ms; plan: about 250). */
export const DEBOUNCE_MS = 250;
/** 429: the website asks for one second (Retry-After: 1), then only the latest query is sent. */
export const RATE_LIMIT_RETRY_MS = 1000;
/** 503 warming_up: the place index takes about a minute after a deploy. Try again every few seconds. */
export const WARMING_UP_RETRY_MS = 5000;
export const RECENT_MAX = 8;

export const LEVEL_PLURAL: Record<BoardLevel, string> = {
  earth: 'Earth',
  continent: 'Continents',
  country: 'Countries',
  zone: 'Zones',
  state: 'States',
  district: 'Districts',
  tehsil: 'Tehsils',
  village: 'Villages',
};
export const LEVEL_ONE: Record<BoardLevel, string> = {
  earth: 'Earth',
  continent: 'Continent',
  country: 'Country',
  zone: 'Zone',
  state: 'State',
  district: 'District',
  tehsil: 'Tehsil',
  village: 'Village',
};
const MATCH_NOTE: Record<string, string> = { inside: 'part of the name', variant: 'sounds like', typo: 'closest spelling' };

export const levelPlural = (level: string) => LEVEL_PLURAL[level as BoardLevel] ?? level;
export const levelOne = (level: string) => LEVEL_ONE[level as BoardLevel] ?? level;

/**
 * What the box holds right now:
 * - 'recent': empty, so show the recent searches;
 * - 'short': fewer than 2 characters (spaces ignored), so "Keep typing…";
 * - 'search': send it. A 9-digit Private ID is sent too: the website never looks one up and
 *   answers "nothing found", exactly as for any other unmatched text.
 */
export function queryState(text: string): 'recent' | 'short' | 'search' {
  const q = text.trim();
  if (!q) return 'recent';
  return q.replace(/\s/g, '').length < 2 ? 'short' : 'search';
}

export type SearchProblem = { kind: 'warming_up' | 'rate_limited' | 'failed'; message: string; retryMs?: number };

/** A failed search, from the ApiError status. */
export function searchProblem(status: number, message?: string): SearchProblem {
  if (status === 503) return { kind: 'warming_up', message: 'Search is getting ready. Try again in a minute.', retryMs: WARMING_UP_RETRY_MS };
  if (status === 429) return { kind: 'rate_limited', message: 'You are searching very fast. Wait a moment and try again.', retryMs: RATE_LIMIT_RETRY_MS };
  return { kind: 'failed', message: message || 'Search failed. Try again.' };
}

/** "Rohini Sector 25" row's second line: "Village · Bawana, North West Delhi, Delhi". */
export const placeLine = (p: Pick<SearchPlace, 'level' | 'context'>) => [levelOne(p.level), p.context].filter(Boolean).join(' · ');

/** The small tags after a place name: near you, formerly/also, how it matched. */
export function placeTags(p: Pick<SearchPlace, 'near' | 'via' | 'match'>): string[] {
  const tags: string[] = [];
  if (p.near) tags.push('near you');
  if (p.via?.name) tags.push(p.via.kind === 'former' ? `formerly ${p.via.name}` : `also ${p.via.name}`);
  const note = MATCH_NOTE[p.match];
  if (note) tags.push(note);
  return tags;
}

/** A folded row: "Rampur" + "5 tehsils with this name". */
export const groupLine = (count: number, level: string) => `${count} ${levelPlural(level).toLowerCase()} with this name`;

/** "Inside Odisha (you typed Orissa)" for a "Puri, Orissa" qualifier, or null. */
export function readAsLine(readAs: { typed: string; places: { name: string }[] }[]): string | null {
  if (!readAs.length) return null;
  return `Inside ${readAs
    .map((r) => {
      const names = r.places.map((x) => x.name).join(' or ');
      return names.toLowerCase() !== String(r.typed).toLowerCase() ? `${names} (you typed ${r.typed})` : names;
    })
    .join(', ')}`;
}

export const PRIVATE_MEMBER = 'Private member';
/** Never the stand-in name of a hidden member (it's their Account ID). */
export const personName = (p: Pick<SearchPerson, 'hidden' | 'name'>) => (p.hidden ? PRIVATE_MEMBER : p.name);

/** A person row's second line: their circle (or "Found by ID") and where they live. */
export function personLine(p: Pick<SearchPerson, 'circle_label' | 'match' | 'location'>): string {
  const bits: string[] = [];
  if (p.circle_label) bits.push(p.circle_label);
  else if (p.match === 'id') bits.push('Found by ID');
  if (p.location) bits.push(p.location);
  return bits.join(' · ');
}

/** "Lives in (staff view): Delhi › North West Delhi › Bawana", or null. */
export function staffChainLine(chain: SearchPerson['chain']): string | null {
  if (!chain) return null;
  const names = (['zone', 'state', 'district', 'tehsil', 'village'] as const).map((l) => chain[l]?.name).filter(Boolean);
  return names.length ? `Lives in (staff view): ${names.join(' › ')}` : null;
}

export const publicIdLine = (id?: string | null) => (id ? `Public ID ${formatPublicId(id)}` : null);

export function noResultsLine(detected: string, query: string): string {
  return detected === 'public_id' ? 'No one has that Public ID.' : `Nothing matches “${query}”.`;
}
export const PEOPLE_HINT =
  'People are found by name only in your Family, Friends and Second degree circles. Anyone can be found by their 12-digit Public ID.';
/** The hint shows under text searches only, not under an ID lookup. */
export const showPeopleHint = (detected: string) => detected === 'text' || detected === 'empty';

// ---- recent searches (this phone only) ----

export type RecentSearch =
  | { kind: 'place'; id: string; name: string; level: BoardLevel; context: string }
  | { kind: 'person'; public_id: string; name: string };

const recentKey = (r: RecentSearch) => (r.kind === 'place' ? `place:${r.id}` : `person:${r.public_id}`);

/** Newest first, no duplicates, at most RECENT_MAX. */
export const addRecent = (list: RecentSearch[], entry: RecentSearch): RecentSearch[] =>
  [entry, ...list.filter((r) => recentKey(r) !== recentKey(entry))].slice(0, RECENT_MAX);

/** Read back what was stored, dropping anything malformed (storage written by another version). */
export function parseRecent(raw: string | null): RecentSearch[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter(
        (r): r is RecentSearch =>
          !!r &&
          typeof r === 'object' &&
          typeof (r as RecentSearch).name === 'string' &&
          (((r as RecentSearch).kind === 'place' && typeof (r as { id?: unknown }).id === 'string') ||
            ((r as RecentSearch).kind === 'person' && typeof (r as { public_id?: unknown }).public_id === 'string')),
      )
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

/** A hidden member is remembered as "Private member", never by the name the website masked. */
export function recentFromPerson(p: Pick<SearchPerson, 'public_id' | 'hidden' | 'name'>): RecentSearch | null {
  return p.public_id ? { kind: 'person', public_id: p.public_id, name: personName(p) } : null;
}
export const recentFromPlace = (p: Pick<SearchPlace, 'id' | 'name' | 'level' | 'context'>): RecentSearch => ({
  kind: 'place',
  id: p.id,
  name: p.name,
  level: p.level,
  context: p.context,
});
