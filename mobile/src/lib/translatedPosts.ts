/**
 * Which board posts this member chose to read translated (website decision B5: remembered per post on
 * the device, nothing stored on the server). At most REMEMBER_MAX post ids, newest first, so the value
 * stays well under SecureStore's 2 KB guidance.
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { parseRemembered, rememberTranslated } from '@/components/boardLock.logic';

const KEY = 'qm_board_translated';
let cache: number[] | null = null;

async function load(): Promise<number[]> {
  if (cache) return cache;
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY);
    cache = parseRemembered(raw);
  } catch {
    cache = [];
  }
  return cache;
}

export async function isTranslated(id: number): Promise<boolean> {
  return (await load()).includes(id);
}

export async function setTranslated(id: number, on: boolean): Promise<void> {
  cache = rememberTranslated(await load(), id, on);
  try {
    const value = JSON.stringify(cache);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, value);
    else await SecureStore.setItemAsync(KEY, value);
  } catch {
    // best-effort: the link still works, it just isn't remembered
  }
}
