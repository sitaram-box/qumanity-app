/**
 * The post waiting for this member's vote, shared by every board on screen (the lock spans all
 * boards, so switching Village → District must not lose the waiting bar). The website is the source
 * of truth (GET /api/board/pending); this only holds its last answer between screens.
 */

import { useSyncExternalStore } from 'react';
import * as Q from '@/api/qumanity';

interface State {
  pending: Q.BoardPending | null;
  released: Q.BoardReleased | null;
}

let state: State = { pending: null, released: null };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

/** Asks the website again. A failure keeps the last answer: the bar is a reminder, not a gate. */
export async function refreshPending(): Promise<void> {
  try {
    const r = await Q.boardPending();
    // `released` is sent once only, so keep a notice until the member closes it.
    set({ pending: r.pending, released: r.released ?? state.released });
  } catch {
    // offline: keep what we had
  }
}

export function setPending(p: Q.BoardPending | null) {
  set({ pending: p });
}

export function dismissReleased() {
  set({ released: null });
}

export function useBoardPending(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
