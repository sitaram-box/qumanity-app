/**
 * Native place names (2026-12-07, U5): with a language set, requests carry ?lang= and name_local
 * is shown, but it never reaches the registration payload (toStruct).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
vi.mock('../client', () => ({
  api: vi.fn(async (path: string) => {
    calls.push(path);
    const hindi = path.includes('lang=hi');
    if (path.startsWith('/api/world-data')) {
      return {
        continents: [
          {
            id: 'O_AS',
            code: 'AS',
            name: 'Asia',
            ...(hindi ? { name_local: 'एशिया' } : {}),
            countries: [{ id: 'O_AS_IND', code: 'IND', name: 'India', ...(hindi ? { name_local: 'भारत' } : {}) }],
          },
        ],
      };
    }
    throw new Error(`unexpected ${path}`);
  }),
}));

describe('native place names', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('asks in English and shows English names when no language is set', async () => {
    const L = await import('../locations');
    L.setPlaceLanguage(null);
    const [asia] = await L.childrenOf(null);
    expect(calls).toEqual(['/api/world-data']);
    expect(asia.nameLocal).toBeUndefined();
    expect(L.placeLabel(asia)).toBe('Asia');
  });

  it('asks with ?lang= and keeps name_local out of the payload', async () => {
    const L = await import('../locations');
    L.setPlaceLanguage('hi');
    const [asia] = await L.childrenOf(null);
    const [india] = await L.childrenOf(asia);
    expect(calls).toEqual(['/api/world-data?lang=hi']);
    expect(india.nameLocal).toBe('भारत');
    expect(L.placeLabel(india)).toBe('India · भारत');
    const struct = L.toStruct([asia, india]);
    expect(struct.country).toEqual({ id: 'O_AS_IND', code: 'IND', name: 'India' });
    expect(JSON.stringify(struct)).not.toContain('name_local');
    L.setPlaceLanguage(null);
  });

  it('treats English as no language', async () => {
    const L = await import('../locations');
    L.setPlaceLanguage('en');
    expect(L.withLang('/api/subcontinent')).toBe('/api/subcontinent');
    L.setPlaceLanguage(null);
  });
});
