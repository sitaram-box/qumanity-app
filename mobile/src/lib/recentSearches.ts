/**
 * Recent searches, kept on this phone only (never sent to the website), one list per signed-in
 * member (keyed by their own Public ID, which is public by design) so a family sharing a phone
 * doesn't see each other's searches. At most 8 small entries
 * (a place's id/name/level/context, or a person's Public ID and shown name), which keeps the value
 * well under SecureStore's 2 KB guidance. Rules in components/search.logic.ts.
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { addRecent, parseRecent, type RecentSearch } from '@/components/search.logic';

// SecureStore keys allow only letters, digits, ".", "-" and "_".
const keyFor = (publicId: string) => `qm_search_recent_${publicId.replace(/\D/g, '')}`;

export async function loadRecent(publicId: string): Promise<RecentSearch[]> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(keyFor(publicId)) ?? null : await SecureStore.getItemAsync(keyFor(publicId));
    return parseRecent(raw);
  } catch {
    return [];
  }
}

async function save(publicId: string, list: RecentSearch[]) {
  try {
    const value = JSON.stringify(list);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(keyFor(publicId), value);
    else await SecureStore.setItemAsync(keyFor(publicId), value);
  } catch {
    // best-effort only: search still works without the list
  }
}

/** Adds the entry (newest first) and returns the new list. */
export async function rememberSearch(publicId: string, entry: RecentSearch): Promise<RecentSearch[]> {
  const list = addRecent(await loadRecent(publicId), entry);
  await save(publicId, list);
  return list;
}

export async function clearRecent(publicId: string) {
  await save(publicId, []);
}
