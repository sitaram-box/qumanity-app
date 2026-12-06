/**
 * Getting started checklist wording and rules. The fixture is the response shape documented in the
 * website's PHONE_APP_MIGRATION_PLAN.md §2 (getting_started_core.state + global_account/skipped).
 */

import { describe, expect, it } from 'vitest';
import {
  bonusLine,
  celebrationAmount,
  seenTasksForBoard,
  showChecklist,
  taskLabel,
  taskRoute,
  taskTag,
  type ChecklistState,
} from '../checklist.logic';

const base: ChecklistState = {
  tasks: [
    { key: 'key', done: false },
    { key: 'family', done: false },
    { key: 'public', done: false },
    { key: 'global', done: false },
    { key: 'contact', done: true },
  ],
  done_count: 1,
  total: 5,
  complete: false,
  bonus: { amount: 9, status: 'held' },
  credited_now: false,
  global_account: false,
  skipped: false,
};
const state = (s: Partial<ChecklistState>): ChecklistState => ({ ...base, ...s });

describe('taskLabel', () => {
  it('uses the website wording', () => {
    expect(taskLabel('key', false)).toBe('Save your Private ID');
    expect(taskLabel('family', false)).toBe('Add one family member');
    expect(taskLabel('contact', false)).toBe('Add an email or phone for account recovery');
  });

  it('names the village and country when known', () => {
    expect(taskLabel('public', false, { village: 'Rohini Sector 24' })).toBe('Read or vote on a post in Rohini Sector 24');
    expect(taskLabel('public', false)).toBe('Read or vote on a post in your village');
    expect(taskLabel('global', false, { country: 'India' })).toBe('See how India compares on Earth');
    expect(taskLabel('global', false)).toBe('See how your country compares on Earth');
  });

  it('asks a Global Account to explore their country instead', () => {
    expect(taskLabel('public', true, { village: 'X' })).toBe('Explore your country');
  });
});

describe('taskTag and taskRoute', () => {
  it('sends a Public Account to the Public tab and a Global Account to the Global tab', () => {
    expect(taskTag('public', false)).toBe('public');
    expect(taskRoute('public', false)).toBe('/public');
    expect(taskTag('public', true)).toBe('global');
    expect(taskRoute('public', true)).toBe('/global');
  });

  it('routes the other tasks', () => {
    expect(taskRoute('key', false)).toBe('/keep-key');
    expect(taskRoute('family', false)).toBe('/family-tree');
    expect(taskRoute('global', false)).toBe('/global');
    expect(taskRoute('contact', false)).toBe('/profile-change');
    expect(taskTag('key', false)).toBe('private');
    expect(taskTag('family', false)).toBe('personal');
  });
});

describe('seenTasksForBoard', () => {
  it('a Public Account: their own first Public board is "public", every Global board is "global"', () => {
    expect(seenTasksForBoard('village', false, true)).toEqual(['public']);
    expect(seenTasksForBoard('country', false)).toEqual(['global']);
    expect(seenTasksForBoard('continent', false)).toEqual(['global']);
    expect(seenTasksForBoard('earth', false)).toEqual(['global']);
  });

  it('a member whose location ends at a tehsil (no villages there): the tehsil board is "public"', () => {
    expect(seenTasksForBoard('tehsil', false, true)).toEqual(['public']);
    expect(seenTasksForBoard('district', false, true)).toEqual(['public']);
  });

  it('a Global Account: the country board is both "Explore your country" and "global"', () => {
    expect(seenTasksForBoard('country', true)).toEqual(['public', 'global']);
    expect(seenTasksForBoard('earth', true)).toEqual(['global']);
    expect(seenTasksForBoard('village', true, true)).toEqual([]);
  });

  it('the boards above their own one complete nothing', () => {
    for (const l of ['tehsil', 'district', 'state', 'zone']) expect(seenTasksForBoard(l, false)).toEqual([]);
  });
});

describe('showChecklist', () => {
  it('shows until complete, unless skipped on this phone', () => {
    expect(showChecklist(base, false)).toBe(true);
    expect(showChecklist(base, true)).toBe(false);
    expect(showChecklist(state({ complete: true }), false)).toBe(false);
    expect(showChecklist(null, false)).toBe(false);
  });

  it("ignores the website's cookie-based skipped field", () => {
    expect(showChecklist(state({ skipped: true }), false)).toBe(true);
  });
});

describe('bonusLine', () => {
  it('mentions the held bonus', () => {
    expect(bonusLine(base)).toBe('Your 9 welcome Qoins are waiting. Finish all 5 tasks to get them.');
    expect(bonusLine(state({ done_count: 4 }))).toBe('One task left for your 9 welcome Qoins.');
  });

  it('says nothing about a bonus for members who joined before it (amount 0), or once credited', () => {
    expect(bonusLine(state({ bonus: { amount: 0, status: null } }))).toBeNull();
    expect(bonusLine(state({ bonus: { amount: 9, status: 'credited' } }))).toBeNull();
  });
});

describe('celebrationAmount', () => {
  it('celebrates only the response that credited it', () => {
    expect(celebrationAmount(state({ credited_now: true, complete: true, bonus: { amount: 9, status: 'credited' } }))).toBe(9);
    expect(celebrationAmount(state({ complete: true, bonus: { amount: 9, status: 'credited' } }))).toBe(0);
    expect(celebrationAmount(state({ credited_now: true, bonus: { amount: 0, status: null } }))).toBe(0);
  });
});
