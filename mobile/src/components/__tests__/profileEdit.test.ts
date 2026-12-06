/**
 * Edit Profile add-vs-change (website profile_edit_core.py: classify/_same). The response shape is
 * the one documented in the website's PHONE_APP_MIGRATION_PLAN.md §3.
 */

import { describe, expect, it } from 'vitest';
import { changedFields, pendingText, saveSummary, touchedFields, type ContactValues } from '../profileEdit.logic';

const saved: ContactValues = { name: 'Meera Joshi', middle_name: '', email: 'm@example.com', phone: '' };

describe('touchedFields', () => {
  it('sends nothing when nothing changed', () => {
    expect(touchedFields(saved, { ...saved })).toEqual({});
  });

  it('ignores the same value written differently, as the website does', () => {
    expect(touchedFields(saved, { ...saved, name: '  Meera   Joshi ', email: 'M@Example.com' })).toEqual({});
    const withPhone = { ...saved, phone: '+91 98765 43210' };
    expect(touchedFields(withPhone, { ...withPhone, phone: '+91-9876543210' })).toEqual({});
  });

  it('sends only the touched fields, tidied', () => {
    expect(touchedFields(saved, { ...saved, phone: ' +91 98765 43210 ', name: 'Meera  J' })).toEqual({ name: 'Meera J', phone: '+91 98765 43210' });
  });

  it('sends an emptied field as "" (a request to clear it)', () => {
    expect(touchedFields(saved, { ...saved, email: '  ' })).toEqual({ email: '' });
  });
});

describe('changedFields', () => {
  it('a value added to an empty field needs no reason', () => {
    expect(changedFields(saved, { phone: '9876543210', middle_name: 'Rani' })).toEqual([]);
  });

  it('changing or clearing a filled field needs a reason', () => {
    expect(changedFields(saved, { name: 'Meera J', phone: '9876543210' })).toEqual(['name']);
    expect(changedFields(saved, { email: '' })).toEqual(['email']);
  });
});

describe('saveSummary', () => {
  it('says what saved now and what went for approval, with the PC- number', () => {
    expect(saveSummary({ saved: ['email'], queued: ['name'], ref: 'PC-000001' })).toEqual([
      'Saved now: Email.',
      'Sent for approval as PC-000001: Name. The old value stays until a Mentor approves it.',
    ]);
    expect(saveSummary({ saved: ['middle_name', 'phone'], queued: [], ref: null })).toEqual(['Saved now: Middle name, Phone.']);
  });
});

describe('pendingText', () => {
  it('shows the waiting value, or that it will be removed', () => {
    expect(pendingText('Meera J')).toBe('Waiting for approval: Meera J');
    expect(pendingText(null)).toBe('Waiting for approval: remove it');
  });
});
