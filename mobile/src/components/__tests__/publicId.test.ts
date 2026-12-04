/** Public ID helpers (website 2026-12-02 Public ID unification: 12 digits, never a 9-digit Private ID). */

import { describe, expect, it } from 'vitest';
import { formatPublicId, parsePublicId, publicIdDigits } from '../publicId.logic';

describe('parsePublicId', () => {
  it('accepts 12 digits, with or without spaces and dashes', () => {
    expect(parsePublicId('406024085969')).toBe('406024085969');
    expect(parsePublicId('4060 2408 5969')).toBe('406024085969');
    expect(parsePublicId('4060-2408-5969')).toBe('406024085969');
    expect(parsePublicId('  4060 2408 5969 ')).toBe('406024085969');
  });

  it('rejects a 9-digit Private ID', () => {
    expect(parsePublicId('123456789')).toBeNull();
    expect(parsePublicId('123 456 789')).toBeNull();
  });

  it('rejects any other length or character', () => {
    expect(parsePublicId('')).toBeNull();
    expect(parsePublicId('40602408596')).toBeNull();
    expect(parsePublicId('4060240859691')).toBeNull();
    expect(parsePublicId('4060.2408.5969')).toBeNull();
    expect(parsePublicId('4060a2408596')).toBeNull();
  });
});

describe('publicIdDigits', () => {
  it('keeps only digits, at most 12', () => {
    expect(publicIdDigits('4060 2408-5969')).toBe('406024085969');
    expect(publicIdDigits('4060 2408 5969 77')).toBe('406024085969');
    expect(publicIdDigits('40a6')).toBe('406');
  });
});

describe('formatPublicId', () => {
  it('groups in fours', () => {
    expect(formatPublicId('406024085969')).toBe('4060 2408 5969');
    expect(formatPublicId('4060 2408 5969')).toBe('4060 2408 5969');
  });

  it('groups a partly typed ID without a trailing space', () => {
    expect(formatPublicId('40602')).toBe('4060 2');
    expect(formatPublicId('4060')).toBe('4060');
    expect(formatPublicId('')).toBe('');
  });
});
