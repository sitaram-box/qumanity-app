/**
 * The new member's Private ID, held in memory only between "Create my account" and "Keep your key"
 * (like the website's sessionStorage "qm_welcome_code"). Never written to the phone's storage: it
 * is the sign-in credential. If the app restarts in between, "Keep your key" asks for the PIN
 * instead, as the Private tab does.
 */

let code: string | null = null;

export function stashWelcomeCode(value: string) {
  code = value;
}

/** Whether a code is waiting (does not clear it). */
export const hasWelcomeCode = () => code !== null;

/** Hands the code over once and forgets it. */
export function takeWelcomeCode(): string | null {
  const value = code;
  code = null;
  return value;
}
