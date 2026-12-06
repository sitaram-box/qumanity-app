/**
 * App-wide state: server address, sign-in (9-digit Private ID + PIN → token),
 * the signed-in person's profile, and the registration draft.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { currentServer, loadStoredSession, setServer as saveServer, setToken, setUnauthorizedHandler } from '@/api/client';
import type { Place } from '@/api/locations';
import * as Q from '@/api/qumanity';
import { resetChecklist } from '@/lib/checklist';
import { setRememberedPublicId } from '@/lib/remembered';
import type { Religion } from '@/components/registration.logic';

export type Stage = 'loading' | 'signedOut' | 'ready';

export interface Draft {
  /** Sent as `name` (first + " " + last, as the website's register.js does). */
  name: string;
  /** The website's First / Last name boxes (2026-12-07, U5), kept to refill the form on Back. */
  firstName: string;
  lastName: string;
  /** Optional; the website uses it for family naming (2026-10-20). */
  middleName: string;
  /** 12-digit Public ID of the referrer (pre-filled with this phone's remembered member). */
  referredBy: string;
  gender: 'male' | 'female' | 'both' | '';
  dob: string;
  tob: string;
  /** "I don't remember my exact birth time": no tob is sent (website tob_unknown). */
  tobUnknown: boolean;
  /** Optional, private; '' = not answered. A one-time choice on the server. */
  religion: Religion;
  language: string;
  email: string;
  phone: string;
  pin: string;
  birth: Place[];
  present: Place[];
  /** Registering someone else: the helper (this phone's member) becomes their referrer. */
  helping: boolean;
  helperId: string;
  helperPin: string;
}

export const emptyDraft: Draft = {
  name: '',
  firstName: '',
  lastName: '',
  middleName: '',
  referredBy: '',
  gender: '',
  dob: '',
  tob: '',
  tobUnknown: false,
  religion: '',
  language: 'Hindi',
  email: '',
  phone: '',
  pin: '',
  birth: [],
  present: [],
  helping: false,
  helperId: '',
  helperPin: '',
};

interface AppState {
  stage: Stage;
  server: string;
  me: Q.Me | null;
  draft: Draft;
  setDraft: (patch: Partial<Draft>) => void;
  resetDraft: () => void;
  setServer: (url: string) => Promise<void>;
  signIn: (privateId: string, pin: string) => Promise<void>;
  /** After registration or a PIN change, the website hands over a fresh token. */
  acceptToken: (token: string) => Promise<void>;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

/** Keep the signed-in member's Public ID on this phone for "Referred By" (best effort). */
function rememberPublicId() {
  Q.peopleMe().then(
    (p) => {
      if (p.public_id) setRememberedPublicId(p.public_id);
    },
    () => undefined,
  );
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<Stage>('loading');
  const [server, setServerState] = useState(currentServer());
  const [me, setMe] = useState<Q.Me | null>(null);
  const [draft, setDraftState] = useState<Draft>(emptyDraft);

  const signOut = useCallback(async () => {
    resetChecklist();
    await setToken(null);
    setMe(null);
    setStage('signedOut');
  }, []);

  const loadMe = useCallback(async () => {
    const profile = await Q.me();
    setMe(profile);
    setStage('ready');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
    });
    loadStoredSession().then(async ({ token, server: s }) => {
      setServerState(s);
      if (!token) return setStage('signedOut');
      try {
        await loadMe();
        rememberPublicId();
      } catch {
        setStage('signedOut'); // offline or token expired: sign in again
      }
    });
  }, [loadMe, signOut]);

  const value = useMemo<AppState>(
    () => ({
      stage,
      server,
      me,
      draft,
      setDraft: (patch) => setDraftState((d) => ({ ...d, ...patch })),
      resetDraft: () => setDraftState(emptyDraft),
      setServer: async (url) => {
        await saveServer(url);
        setServerState(currentServer());
      },
      signIn: async (privateId, pin) => {
        const { token } = await Q.login(privateId, pin);
        resetChecklist(); // a sign-in ends "Skip for now"
        await setToken(token);
        await loadMe();
        rememberPublicId();
      },
      acceptToken: async (token) => {
        await setToken(token);
        await loadMe();
      },
      refreshMe: loadMe,
      signOut,
    }),
    [stage, server, me, draft, loadMe, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}
