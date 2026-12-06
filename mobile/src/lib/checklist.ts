/**
 * The Getting started checklist, shared by every screen that needs it (the Private tab's card, the
 * app-open refresh, and the board screens that report "seen").
 *
 * - refreshChecklist(): GET /api/onboarding/checklist. Called when the app opens and whenever the
 *   Private tab is shown. The website credits the held 9-Qoin bonus on the first response after
 *   every task is done (credited_now), so whichever call sees it starts the celebration here.
 * - reportSeen("public" | "global"): the member was shown that board. Sent at most once per app run.
 * - Skip: the website keeps {skip} in its session cookie, which a Bearer-token app doesn't send
 *   back, so the app keeps its own flag on the phone until the next sign-in or sign-out.
 */

import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Q from '@/api/qumanity';
import { celebrationAmount, type ChecklistState, type SeenTask } from '@/components/checklist.logic';

interface Snapshot {
  state: ChecklistState | null;
  skipped: boolean;
  /** Qoins to celebrate right now (0 = no celebration showing). */
  celebrate: number;
}

let snapshot: Snapshot = { state: null, skipped: false, celebrate: 0 };
const listeners = new Set<() => void>();
const reported = new Set<SeenTask>();
let skipLoaded = false;

function set(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}

function apply(s: ChecklistState) {
  const amount = celebrationAmount(s);
  set({ state: s, ...(amount ? { celebrate: amount } : {}) });
}

export function useChecklist(): Snapshot {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
  );
}

export async function refreshChecklist() {
  if (!skipLoaded) {
    skipLoaded = true;
    set({ skipped: await readSkip() });
  }
  try {
    apply(await Q.checklist());
  } catch {
    // best effort: the card simply doesn't show
  }
}

export async function reportSeen(task: SeenTask) {
  if (reported.has(task)) return;
  reported.add(task);
  try {
    apply(await Q.checklistSeen(task));
  } catch {
    reported.delete(task); // try again next time the board is shown
  }
}

export function setChecklistSkipped(skipped: boolean) {
  set({ skipped });
  writeSkip(skipped);
}

export function dismissCelebration() {
  set({ celebrate: 0 });
}

/** Sign-in or sign-out: the skip ends, and the next member on this phone starts fresh. */
export function resetChecklist() {
  reported.clear();
  skipLoaded = true;
  set({ state: null, skipped: false, celebrate: 0 });
  writeSkip(false);
}

// ---- the local "skipped until next sign-in" flag ----

const SKIP_KEY = 'qm_checklist_skipped';

async function readSkip(): Promise<boolean> {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(SKIP_KEY) : await SecureStore.getItemAsync(SKIP_KEY);
    return v === '1';
  } catch {
    return false;
  }
}

async function writeSkip(skipped: boolean) {
  try {
    if (Platform.OS === 'web') {
      if (skipped) globalThis.localStorage?.setItem(SKIP_KEY, '1');
      else globalThis.localStorage?.removeItem(SKIP_KEY);
    } else if (skipped) await SecureStore.setItemAsync(SKIP_KEY, '1');
    else await SecureStore.deleteItemAsync(SKIP_KEY);
  } catch {
    // best effort only
  }
}
