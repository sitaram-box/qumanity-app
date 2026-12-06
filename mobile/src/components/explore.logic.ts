/**
 * Explore: any place's Collective Board, read-only (website static/js/explore.js +
 * GET /api/explore/<Location ID>, 2026-12-04; PHONE_APP_MIGRATION_PLAN §5). Wording, ordering and
 * what an error means. No React Native here, so it is tested directly
 * (components/__tests__/explore.test.ts).
 */

import type { BoardLevel, ExploreCrumb, ExplorePost } from '@/api/qumanity';
import type { Count } from './statsCharts.logic';

export const PUBLIC_LEVELS: BoardLevel[] = ['village', 'tehsil', 'district', 'state', 'zone'];
export const GLOBAL_LEVELS: BoardLevel[] = ['country', 'continent', 'earth'];
export type ExploreTab = 'public' | 'global';

/** 503 warming_up: the place index takes about a minute after a deploy (website retries in 15 s). */
export const EXPLORE_RETRY_MS = 15000;

export type ExploreProblem = { kind: 'warming_up' | 'not_found' | 'failed'; message: string; retryMs?: number };

/** A failed load, from the ApiError status. */
export function exploreProblem(status: number, message?: string): ExploreProblem {
  if (status === 503) return { kind: 'warming_up', message: 'This place is getting ready. Trying again shortly…', retryMs: EXPLORE_RETRY_MS };
  if (status === 404) return { kind: 'not_found', message: 'This place could not be found. It may have been renamed or merged.' };
  return { kind: 'failed', message: message || 'This place could not be opened. Try again.' };
}

/** The Public / Global strip: the chain's levels on that side, top-down as the website shows them. */
export function levelStrip(crumbs: ExploreCrumb[], tab: ExploreTab): ExploreCrumb[] {
  const order = tab === 'public' ? PUBLIC_LEVELS : GLOBAL_LEVELS;
  const byLevel = new Map(crumbs.map((c) => [c.level, c]));
  return order.map((l) => byLevel.get(l)).filter((c): c is ExploreCrumb => !!c);
}

/** Open for voting (newest first, as sent) and closed (frozen or elevated, best score first). */
export function splitPosts<P extends Pick<ExplorePost, 'status' | 'score'>>(posts: P[]): { live: P[]; done: P[] } {
  return {
    live: posts.filter((p) => p.status === 'active'),
    done: posts.filter((p) => p.status !== 'active').sort((a, b) => b.score - a.score),
  };
}

export const fmtScore = (n: number) => (n > 0 ? `+${n}` : String(n));

/**
 * A website time as milliseconds. Two forms arrive: ISO with a zone ("2026-11-25T12:52:42+00:00")
 * and SQLite's CURRENT_TIMESTAMP ("2026-12-06 12:52:51", UTC with no zone, e.g. official notices),
 * which Hermes may not parse at all, so it is read as UTC here.
 */
export function parseTime(t: string): number {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/.exec(t.trim());
  return Date.parse(m ? `${m[1]}T${m[2]}Z` : t);
}

/** "5m ago", "3h ago", "2d ago", or the date. */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '';
  const at = parseTime(iso);
  if (Number.isNaN(at)) return '';
  const s = (now - at) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(at).toLocaleDateString();
}

/** Time left to vote: "40m left", "5h left", "3d left", "closing". */
export function left(iso: string, now = Date.now()): string {
  const s = (parseTime(iso) - now) / 1000;
  if (s <= 0) return 'closing';
  if (s < 3600) return `${Math.ceil(s / 60)}m left`;
  if (s < 86400) return `${Math.floor(s / 3600)}h left`;
  return `${Math.floor(s / 86400)}d left`;
}

/** "Voting · 3d left", "Elevated to District", "Frozen · closed 2d ago". */
export function statusLine(p: Pick<ExplorePost, 'status' | 'voting_end' | 'elevated_to'>, now = Date.now()): string {
  if (p.status === 'active') return `Voting · ${left(p.voting_end, now)}`;
  if (p.elevated_to) return `Elevated to ${p.elevated_to}`;
  return `Frozen · closed ${ago(p.voting_end, now)}`;
}

export const scoreLine = (p: Pick<ExplorePost, 'status' | 'score'>) => `${p.status === 'active' ? 'Score' : 'Final score'} ${fmtScore(p.score)}`;

/** The card's heading: the post's title, or its first 90 characters. */
export const postHeading = (p: Pick<ExplorePost, 'title' | 'content'>) =>
  p.title || (p.content.length > 90 ? `${p.content.slice(0, 90)}…` : p.content);

/** Council updates and test posts carry a small badge, as on the website. */
export function postBadge(p: Pick<ExplorePost, 'post_kind' | 'is_demo_post'>): string | null {
  if (p.post_kind === 'council_update') return 'Council Update';
  if (p.post_kind === 'test') return p.is_demo_post ? 'Demo · Test' : 'Admin · Test';
  return null;
}

/** "Escalated from Village to Tehsil · final score +120". */
export function originLine(origin: ExplorePost['origin']): string | null {
  if (!origin) return null;
  const from = origin.from_level ?? origin.level;
  return `Escalated from ${from}${origin.to_level ? ` to ${origin.to_level}` : ''} · final score ${fmtScore(origin.score)}`;
}

/** A count that may be "<5" (visitors never see 1-4 exactly). */
export const countText = (n: Count | null | undefined) => (n === null || n === undefined ? '0' : typeof n === 'number' ? n.toLocaleString() : String(n));

export const membersLine = (n: Count) => `${countText(n)} member${n === 1 ? '' : 's'}`;

export const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/** The line under the place name: visiting, or this is where you live. */
export function residentLine(resident: boolean, place: { level: BoardLevel; label: string; name: string }): string {
  if (!resident) return `You are visiting ${place.name}. Posting and voting are for residents.`;
  return place.level === 'earth' ? 'Everyone lives on Earth. You post and vote on your own board.' : `This is your ${place.label}. You post and vote on your own board.`;
}

/** Which of the app's own board tabs "Go to my board" opens. */
export const myBoardTab = (level: BoardLevel): '/public' | '/global' => (PUBLIC_LEVELS.includes(level) ? '/public' : '/global');
