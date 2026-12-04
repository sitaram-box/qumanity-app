/**
 * First sign-in order (website 2026-12-02 registration redesign): the "Keep your key" welcome while
 * it is pending, then the app tour, then the one-time rating. The website decides each status
 * (GET /api/onboarding); this only picks the next screen from it.
 */

export interface OnboardingStatus {
  tour: 'done' | 'skipped' | null;
  review_done: boolean;
  /** null = joined before the welcome existed (2026-12-03), so there is nothing to show. */
  welcome: 'pending' | 'done' | null;
}

export type OnboardingStep = 'welcome' | 'tour' | 'rate' | null;

/**
 * `hasWelcomeCode`: this phone has just registered the member and still holds their new Private
 * ID in memory, so "Keep your key" is shown even if the status could not be fetched.
 */
export function nextOnboardingStep(status: OnboardingStatus | null, hasWelcomeCode = false): OnboardingStep {
  if (hasWelcomeCode || status?.welcome === 'pending') return 'welcome';
  if (!status) return null;
  if (!status.tour) return 'tour';
  if (!status.review_done) return 'rate';
  return null;
}

/** A Private ID is 9 digits, shown in threes: "123 456 789". */
export const formatPrivateId = (code: string): string => code.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');

/** True when `typed` is exactly the last 3 digits of the 9-digit Private ID. */
export const matchesLastThree = (code: string, typed: string): boolean =>
  /^\d{9}$/.test(code) && /^\d{3}$/.test(typed) && code.slice(-3) === typed;
