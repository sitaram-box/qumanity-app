/**
 * Location API for the registration wizard, built on the website's own
 * endpoints so app and website always use the same place ids:
 *   /api/world-data               continents → 229 countries
 *   /api/subcontinent             the 10 Sub-continent countries → zones → states (+ tier labels)
 *   /api/subcontinent/districts   states → districts → tehsils
 *   /api/india-villages/<id>      villages of a tehsil (or of a district without tehsils)
 * Tiers a country does not have (label null, e.g. Nepal's single zone) are
 * passed through automatically.
 *
 * Native names (2026-12-07, U5): after setPlaceLanguage('hi') every request carries ?lang=hi and
 * the website adds `name_local` (the place's name in that language) where it has one
 * (location_i18n_core.localize; English or no language = no name_local). It is kept on the Place
 * for display only and never put in `node`, so the registration payload is unchanged.
 */

import { api } from './client';
import type { LocationStruct, PlaceNode } from './qumanity';

export type Tier = 'continent' | 'country' | 'zone' | 'state' | 'district' | 'tehsil' | 'village';
const ORDER: Tier[] = ['continent', 'country', 'zone', 'state', 'district', 'tehsil', 'village'];

export interface Place {
  tier: Tier;
  id: string;
  name: string;
  /** The place's name in the language set by setPlaceLanguage(), when the website has one. Display only. */
  nameLocal?: string;
  /** Local name of this tier, e.g. "Ward" in Nepal; null = hidden tier. */
  label: string | null;
  /** The node as the website sent it (nested lists removed) — goes into the registration payload. */
  node: PlaceNode;
  countryCode?: string;
  /** Parent id where the website's data is keyed by it (districts → their state). */
  parentId?: string;
}

interface WorldData {
  continents: { id: string; code: string; name: string; countries: { id: string; code: string; name: string }[] }[];
}
interface SubCountry {
  id: string;
  code: string;
  name: string;
  labels: Record<'zone' | 'state' | 'district' | 'tehsil' | 'village', string | null>;
  zones: { id: string; name: string; states: { id: string; name: string }[] }[];
}
interface Districts {
  states: Record<string, { districts: { id: string; name: string; direct_villages?: number; tehsils: { id: string; name: string }[] }[] }>;
}

/** The language native names are asked for ('' = English only, no name_local). */
let lang = '';
/** One cache per language: the same file in another language is a different answer. */
const cache = new Map<string, Promise<unknown>>();

/**
 * Ask the website for place names in this language too (a website language code, e.g. 'hi'),
 * or pass null for English only. Registration sets it from the mother tongue.
 */
export function setPlaceLanguage(code: string | null) {
  lang = code && code !== 'en' ? code : '';
}

/** `path` with ?lang= when a language is set. */
export const withLang = (path: string) => (lang ? `${path}${path.includes('?') ? '&' : '?'}lang=${encodeURIComponent(lang)}` : path);

function cached<T>(path: string, timeoutMs: number): Promise<T> {
  const key = `${lang}|${path}`;
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = api<T>(withLang(path), { timeoutMs });
    // A failed load is not kept, so the next try fetches again.
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

const loadWorld = () => cached<WorldData>('/api/world-data', 60_000);
const loadSub = () => cached<{ countries: SubCountry[] }>('/api/subcontinent', 60_000);
const loadDistricts = () => cached<Districts>('/api/subcontinent/districts', 90_000);

export const SUBCONTINENT_IDS = ['O_AS_IND', 'O_AS_NPL', 'O_AS_BTN', 'O_AS_BGD', 'O_AS_MMR', 'O_AS_LKA', 'O_AS_PAK', 'O_AS_BLC', 'O_AS_AFG', 'O_AS_MDV'];

/** The node as sent, without nested lists and without name_local (display only, never sent back). */
function strip(n: Record<string, unknown>): PlaceNode {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(n)) if (k !== 'name_local' && !Array.isArray(v) && (typeof v !== 'object' || v === null)) out[k] = v;
  return out as PlaceNode;
}

function place(tier: Tier, n: Record<string, unknown>, label: string | null, countryCode?: string): Place {
  const local = typeof n.name_local === 'string' && n.name_local && n.name_local !== n.name ? n.name_local : undefined;
  return { tier, id: String(n.id), name: String(n.name), ...(local ? { nameLocal: local } : {}), label, node: strip(n), countryCode };
}

/** "Tamil Nadu · தமிழ்நாடு" when there is a native name, else the English name. */
export const placeLabel = (p: Pick<Place, 'name' | 'nameLocal'>) => (p.nameLocal ? `${p.name} · ${p.nameLocal}` : p.name);

async function subCountry(code: string | undefined): Promise<SubCountry | undefined> {
  return (await loadSub()).countries.find((c) => c.code === code);
}

/**
 * The opposite of `onlySubcontinent`: drops the 10 Public Account countries from a list of
 * places (anything that isn't a country passes through). For a Global Account's Account ID
 * request: the website refuses any move across the Global<->Public boundary
 * (account_core.validate_present_location_change, 2026-11-08), so a Global member is only
 * offered countries the server can accept. The server still enforces the rule either way.
 */
export function excludeSubcontinent(places: Place[]): Place[] {
  return places.filter((p) => p.tier !== 'country' || !SUBCONTINENT_IDS.includes(p.id));
}

/** A flat, country-only list -- for a simple picker that doesn't need the full wizard's
 * continent-then-country drill-down (2026-11-25, Recover Private ID's PIN/Family-OTP tabs: the
 * person already roughly knows where they were born, so one flat list is faster than a 2-step
 * pick). Subcontinent countries sorted first (most registrants are from one of them), same
 * convention the website's own recover_id.html uses for this exact list. Reuses loadWorld()'s
 * cached promise via childrenOf(), so visiting both this and the registration wizard in one
 * session never double-fetches /api/world-data. */
export async function allCountries(): Promise<{ id: string; name: string }[]> {
  const continents = await childrenOf(null);
  const perContinent = await Promise.all(continents.map((c) => childrenOf(c)));
  const countries = perContinent.flat().map((p) => ({ id: p.id, name: p.name }));
  countries.sort((a, b) => {
    const ia = SUBCONTINENT_IDS.indexOf(a.id);
    const ib = SUBCONTINENT_IDS.indexOf(b.id);
    const ra = ia === -1 ? 999 : ia;
    const rb = ib === -1 ? 999 : ib;
    return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
  });
  return countries;
}

/** Children of a place (null = the top of the tree). `onlySubcontinent` limits countries to the 10. */
export async function childrenOf(parent: Place | null, onlySubcontinent = false): Promise<Place[]> {
  if (!parent) {
    if (onlySubcontinent) {
      const asia = (await loadWorld()).continents.find((c) => c.id === 'O_AS')!;
      return [place('continent', asia, 'Continent')];
    }
    return (await loadWorld()).continents.map((c) => place('continent', c, 'Continent'));
  }
  const cc = parent.countryCode;
  switch (parent.tier) {
    case 'continent': {
      const c = (await loadWorld()).continents.find((x) => x.id === parent.id);
      const list = (c?.countries ?? []).filter((k) => !onlySubcontinent || SUBCONTINENT_IDS.includes(k.id));
      return list.map((k) => place('country', k, 'Country', k.code));
    }
    case 'country': {
      const c = await subCountry(cc);
      return (c?.zones ?? []).map((z) => place('zone', z, c!.labels.zone, cc));
    }
    case 'zone': {
      const c = await subCountry(cc);
      const z = c?.zones.find((x) => x.id === parent.id);
      return (z?.states ?? []).map((s) => place('state', s, c!.labels.state, cc));
    }
    case 'state': {
      const c = await subCountry(cc);
      const ds = (await loadDistricts()).states[parent.id]?.districts ?? [];
      return ds.map((d) => ({ ...place('district', d, c?.labels.district ?? 'District', cc), parentId: parent.id }));
    }
    case 'district': {
      const c = await subCountry(cc);
      const d = (await loadDistricts()).states[parent.parentId ?? '']?.districts.find((x) => x.id === parent.id);
      if (d && d.tehsils.length) return d.tehsils.map((t) => place('tehsil', t, c?.labels.tehsil ?? 'Tehsil', cc));
      return villages(parent.id, c?.labels.village ?? 'Village', cc);
    }
    case 'tehsil': {
      const c = await subCountry(cc);
      return villages(parent.id, c?.labels.village ?? 'Village', cc);
    }
    default:
      return [];
  }
}

async function villages(parentId: string, label: string, cc?: string): Promise<Place[]> {
  const r = await api<{ villages: { id: string; name: string; name_local?: string }[] }>(withLang(`/api/india-villages/${encodeURIComponent(parentId)}`), { timeoutMs: 30_000 });
  return r.villages.map((v) => place('village', v, label, cc));
}

/** Whether a picked path is complete: inside the Sub-continent down to the village; abroad the country. */
export function isComplete(path: Place[], leafHasChildren: boolean, stopAtState = false): boolean {
  const leaf = path[path.length - 1];
  if (!leaf) return false;
  if (leaf.tier === 'country' && !SUBCONTINENT_IDS.includes(leaf.id)) return true;
  // Birth location (website 2026-11-19, account_core.validate_birth_location): a Sub-continent birth
  // ends at the State (or Province, Division…); the website refuses District/Tehsil/Village there.
  if (stopAtState) return leaf.tier === 'state';
  return leaf.tier === 'village' || (!leafHasChildren && ORDER.indexOf(leaf.tier) >= ORDER.indexOf('district'));
}

/** The registration payload for a picked path: { continent, country, zone, state, … } as the website stores it. */
export function toStruct(path: Place[]): LocationStruct {
  const out: LocationStruct = {};
  for (const p of path) out[p.tier] = p.node;
  return out;
}

/** Walks down when a tier has exactly one hidden option (label null), e.g. Nepal's zone. */
export async function autoDescend(path: Place[], onlySubcontinent: boolean, stopAtState = false): Promise<Place[]> {
  let current = path;
  for (let i = 0; i < 3; i++) {
    const leaf = current[current.length - 1];
    if (!leaf || leaf.tier === 'village' || (stopAtState && leaf.tier === 'state')) return current;
    const kids = await childrenOf(leaf, onlySubcontinent);
    if (kids.length === 1 && kids[0].label === null) current = [...current, kids[0]];
    else return current;
  }
  return current;
}

