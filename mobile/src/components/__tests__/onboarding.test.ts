/** First sign-in order (welcome → tour → rating) and the "Keep your key" last-3-digits check. */

import { describe, expect, it } from 'vitest';
import { formatPrivateId, matchesLastThree, nextOnboardingStep, type OnboardingStatus } from '../onboarding.logic';

const status = (s: Partial<OnboardingStatus>): OnboardingStatus => ({ tour: null, review_done: false, welcome: null, ...s });

describe('nextOnboardingStep', () => {
  it('shows the welcome first while it is pending, even before the tour', () => {
    expect(nextOnboardingStep(status({ welcome: 'pending' }))).toBe('welcome');
    expect(nextOnboardingStep(status({ welcome: 'pending', tour: 'done', review_done: true }))).toBe('welcome');
  });

  it('then the tour, then the rating', () => {
    expect(nextOnboardingStep(status({ welcome: 'done' }))).toBe('tour');
    expect(nextOnboardingStep(status({ welcome: 'done', tour: 'skipped' }))).toBe('rate');
    expect(nextOnboardingStep(status({ welcome: 'done', tour: 'done', review_done: true }))).toBeNull();
  });

  it('treats a member from before the welcome (welcome: null) like before', () => {
    expect(nextOnboardingStep(status({ welcome: null }))).toBe('tour');
    expect(nextOnboardingStep(status({ welcome: null, tour: 'done' }))).toBe('rate');
  });

  it('shows the welcome after registering on this phone, even if the status failed to load', () => {
    expect(nextOnboardingStep(null, true)).toBe('welcome');
    expect(nextOnboardingStep(null)).toBeNull();
  });
});

describe('matchesLastThree', () => {
  it('accepts exactly the last 3 digits', () => {
    expect(matchesLastThree('123456789', '789')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(matchesLastThree('123456789', '78')).toBe(false);
    expect(matchesLastThree('123456789', '123')).toBe(false);
    expect(matchesLastThree('123456789', '7890')).toBe(false);
    expect(matchesLastThree('', '789')).toBe(false);
    expect(matchesLastThree('12345678', '678')).toBe(false);
  });
});

describe('formatPrivateId', () => {
  it('groups 9 digits in threes', () => {
    expect(formatPrivateId('123456789')).toBe('123 456 789');
  });
});
