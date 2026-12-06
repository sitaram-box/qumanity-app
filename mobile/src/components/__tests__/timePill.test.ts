import { describe, expect, it } from 'vitest';
import { clockIn, shortDate, signOnly } from '../timePill.logic';

describe('signOnly', () => {
  it('keeps the bracketed sign', () => {
    expect(signOnly('Vrishchika (Scorpio)')).toBe('Scorpio');
  });
  it('passes other text through, and a dash for nothing', () => {
    expect(signOnly('Leo')).toBe('Leo');
    expect(signOnly(undefined)).toBe('—');
  });
});

describe('shortDate', () => {
  it('shortens the weekday and month', () => {
    expect(shortDate('Monday, 07 December 2026')).toBe('Mon, 07 Dec 2026');
  });
  it('passes an unknown shape through', () => {
    expect(shortDate('7/12/2026')).toBe('7/12/2026');
    expect(shortDate('')).toBe('—');
  });
});

describe('clockIn', () => {
  const noonUtc = new Date('2026-12-07T12:00:00Z');
  it('shows the time in the given zone', () => {
    expect(clockIn('Asia/Kolkata', '00:00', noonUtc)).toBe('17:30');
  });
  it('falls back without a zone or with a bad one', () => {
    expect(clockIn(undefined, '09:15', noonUtc)).toBe('09:15');
    expect(clockIn('Not/AZone', '09:15', noonUtc)).toBe('09:15');
  });
});
