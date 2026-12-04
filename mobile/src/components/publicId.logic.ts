/**
 * The Public ID (website 2026-12-02, "Public ID unification"): one permanent 12-digit number per
 * member, `users.public_id_12`, printed on the Q-Card. It is the ID people share to be found.
 * The older per-Account-ID "search code" is no longer shown anywhere (the website still accepts a
 * typed one until 2027-01-31).
 *
 * A 9-digit number is the Private ID, the sign-in credential: it is never a Public ID, so it is
 * never accepted or sent from a Public ID field.
 */

export const PUBLIC_ID_LENGTH = 12;

/** Label for a field where the member types someone else's Public ID. */
export const THEIR_PUBLIC_ID_LABEL = 'Their Public ID (on their Q-Card)';

/** Digits only, at most 12: what a Public ID field keeps while the member types or pastes. */
export const publicIdDigits = (text: string): string => text.replace(/\D/g, '').slice(0, PUBLIC_ID_LENGTH);

/**
 * A complete Public ID, or null. Spaces and dashes are allowed ("4060 2408 5969",
 * "4060-2408-5969"); any other character, or any length but 12 (a 9-digit Private ID included),
 * gives null.
 */
export function parsePublicId(text: string): string | null {
  const digits = text.replace(/[\s-]/g, '');
  return new RegExp(`^\\d{${PUBLIC_ID_LENGTH}}$`).test(digits) ? digits : null;
}

/** Grouped in fours ("4060 2408 5969"); also works on a partly typed ID. */
export const formatPublicId = (text: string): string => text.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
