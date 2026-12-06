/**
 * Explore rules (website static/js/explore.js + GET /api/explore/<id>, PHONE_APP_MIGRATION_PLAN
 * §5). Fixtures follow the website's explore_core / board_core answer.
 */

import { describe, expect, it } from 'vitest';
import type { ExploreCrumb } from '@/api/qumanity';
import {
  EXPLORE_RETRY_MS,
  ago,
  countText,
  exploreProblem,
  left,
  parseTime,
  levelStrip,
  membersLine,
  myBoardTab,
  originLine,
  postBadge,
  postHeading,
  residentLine,
  scoreLine,
  splitPosts,
  statusLine,
} from '../explore.logic';

const NOW = Date.parse('2026-12-06T12:00:00Z');
const H = 3600 * 1000;
const iso = (ms: number) => new Date(ms).toISOString();

const crumbs: ExploreCrumb[] = [
  { level: 'earth', label: 'Earth', id: 'EARTH', name: 'Earth' },
  { level: 'continent', label: 'Continent', id: 'O_AS', name: 'Asia' },
  { level: 'country', label: 'Country', id: 'O_AS_IND', name: 'India' },
  { level: 'zone', label: 'Zone', id: 'IND/CS', name: 'Central State' },
  { level: 'state', label: 'State', id: 'CS.DL', name: 'Delhi' },
  { level: 'district', label: 'District', id: 'CS.DL.3', name: 'North West Delhi' },
  { level: 'tehsil', label: 'Tehsil', id: 'CS.DL.3.4', name: 'Bawana' },
];

describe('exploreProblem', () => {
  it('503 is the place index warming up, retried by itself', () => {
    const p = exploreProblem(503, 'Places are still loading.');
    expect(p.kind).toBe('warming_up');
    expect(p.retryMs).toBe(EXPLORE_RETRY_MS);
  });

  it('404 is an unknown Location ID, not retried', () => {
    const p = exploreProblem(404, 'No place has the Location ID X');
    expect(p.kind).toBe('not_found');
    expect(p.retryMs).toBeUndefined();
  });

  it('anything else shows the website message', () => {
    expect(exploreProblem(0, 'Cannot reach Qumanity')).toEqual({ kind: 'failed', message: 'Cannot reach Qumanity' });
    expect(exploreProblem(500).message).toMatch(/could not be opened/);
  });
});

describe('level strip', () => {
  it('Public lists Village up to Zone, Global Country up to Earth, only levels in the chain', () => {
    expect(levelStrip(crumbs, 'public').map((c) => c.level)).toEqual(['tehsil', 'district', 'state', 'zone']);
    expect(levelStrip(crumbs, 'global').map((c) => c.level)).toEqual(['country', 'continent', 'earth']);
  });

  it('a country has no Public levels of its own', () => {
    expect(levelStrip(crumbs.slice(0, 3), 'public')).toEqual([]);
  });
});

describe('posts', () => {
  const posts = [
    { id: 1, status: 'freeze', score: 40 },
    { id: 2, status: 'active', score: 3 },
    { id: 3, status: 'freeze', score: 120 },
    { id: 4, status: 'active', score: -1 },
  ];

  it('open for voting first (as sent), then closed ones by best score', () => {
    const { live, done } = splitPosts(posts);
    expect(live.map((p) => p.id)).toEqual([2, 4]);
    expect(done.map((p) => p.id)).toEqual([3, 1]);
  });

  it('describes where each post stands', () => {
    expect(statusLine({ status: 'active', voting_end: iso(NOW + 3 * 24 * H), elevated_to: null }, NOW)).toBe('Voting · 3d left');
    expect(statusLine({ status: 'freeze', voting_end: iso(NOW - 2 * 24 * H), elevated_to: 'District' }, NOW)).toBe('Elevated to District');
    expect(statusLine({ status: 'freeze', voting_end: iso(NOW - 2 * 24 * H), elevated_to: null }, NOW)).toBe('Frozen · closed 2d ago');
    expect(scoreLine({ status: 'active', score: 5 })).toBe('Score +5');
    expect(scoreLine({ status: 'freeze', score: -2 })).toBe('Final score -2');
  });

  it('time left and time ago', () => {
    expect(left(iso(NOW - 1), NOW)).toBe('closing');
    expect(left(iso(NOW + 30 * 60 * 1000), NOW)).toBe('30m left');
    expect(left(iso(NOW + 5 * H), NOW)).toBe('5h left');
    expect(ago(iso(NOW - 10 * 1000), NOW)).toBe('just now');
    expect(ago(iso(NOW - 5 * 60 * 1000), NOW)).toBe('5m ago');
    expect(ago(iso(NOW - 3 * H), NOW)).toBe('3h ago');
    expect(ago(null, NOW)).toBe('');
    expect(ago('not a time', NOW)).toBe('');
  });

  it('reads both website time forms, the zoneless SQLite one as UTC', () => {
    expect(parseTime('2026-12-06 09:00:00')).toBe(Date.parse('2026-12-06T09:00:00Z'));
    expect(parseTime('2026-11-25T12:52:42+00:00')).toBe(Date.parse('2026-11-25T12:52:42Z'));
    expect(ago('2026-12-06 09:00:00', NOW)).toBe('3h ago');
  });

  it('the card heading is the title, or the first 90 characters', () => {
    expect(postHeading({ title: 'Fix the well', content: 'long text' })).toBe('Fix the well');
    expect(postHeading({ title: null, content: 'short' })).toBe('short');
    expect(postHeading({ title: null, content: 'x'.repeat(100) })).toBe(`${'x'.repeat(90)}…`);
  });

  it('badges council updates and test posts only', () => {
    expect(postBadge({ post_kind: 'member' })).toBeNull();
    expect(postBadge({ post_kind: 'council_update' })).toBe('Council Update');
    expect(postBadge({ post_kind: 'test', is_demo_post: true })).toBe('Demo · Test');
    expect(postBadge({ post_kind: 'test', is_demo_post: false })).toBe('Admin · Test');
  });

  it('says where an escalated post came from', () => {
    expect(originLine(null)).toBeNull();
    expect(originLine({ level: 'Village', score: 120, from_level: 'Village', to_level: 'Tehsil' })).toBe('Escalated from Village to Tehsil · final score +120');
    expect(originLine({ level: 'Village', score: 120 })).toBe('Escalated from Village · final score +120');
  });
});

describe('counts and residents', () => {
  it('keeps "<5" as it came', () => {
    expect(countText('<5')).toBe('<5');
    expect(countText(1234)).toBe((1234).toLocaleString());
    expect(countText(null)).toBe('0');
    expect(membersLine('<5')).toBe('<5 members');
    expect(membersLine(1)).toBe('1 member');
  });

  it('tells a visitor and a resident apart', () => {
    const tehsil = { level: 'tehsil' as const, label: 'Tehsil', name: 'Bawana' };
    expect(residentLine(false, tehsil)).toBe('You are visiting Bawana. Posting and voting are for residents.');
    expect(residentLine(true, tehsil)).toBe('This is your Tehsil. You post and vote on your own board.');
    expect(residentLine(true, { level: 'earth', label: 'Earth', name: 'Earth' })).toMatch(/^Everyone lives on Earth/);
  });

  it('"Go to my board" opens the Public tab for Village to Zone, Global above', () => {
    expect(myBoardTab('village')).toBe('/public');
    expect(myBoardTab('zone')).toBe('/public');
    expect(myBoardTab('country')).toBe('/global');
    expect(myBoardTab('earth')).toBe('/global');
  });
});
