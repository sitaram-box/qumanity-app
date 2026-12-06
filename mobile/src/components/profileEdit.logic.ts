/**
 * Edit Profile: add now, change with approval (website profile_edit_core.py, 2026-12-03). For
 * name, middle name, email and phone: an empty field given a value is saved at once; a filled
 * field changed or cleared waits for a Mentor as a PC- ticket, with a reason. The website decides
 * this again on every save; these helpers only decide what to send and how to word the result,
 * using the same comparison the website uses (spaces collapsed, email case ignored, phone digits).
 */

export const CONTACT_FIELDS = ['name', 'middle_name', 'email', 'phone'] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type ContactValues = Record<ContactField, string>;

export const FIELD_LABELS: Record<ContactField, string> = { name: 'Name', middle_name: 'Middle name', email: 'Email', phone: 'Phone' };

export interface ProfileSaveState {
  values: ContactValues;
  verified: { email: boolean; phone: boolean };
  /** The member's one waiting change. A cleared field is null. */
  pending: null | { ref: string; fields: Partial<Record<ContactField, string | null>>; reason: string; created_at: string };
}

export interface ProfileSaveResult {
  saved: ContactField[];
  queued: ContactField[];
  ref: string | null;
  state: ProfileSaveState;
}

const clean = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim();
const digits = (v: string) => v.replace(/\D/g, '');

function same(field: ContactField, a: string, b: string): boolean {
  const x = clean(a);
  const y = clean(b);
  if (field === 'email') return x.toLowerCase() === y.toLowerCase();
  if (field === 'phone') return digits(x) === digits(y);
  return x === y;
}

/** Only the fields the member actually changed, tidied; a field emptied is sent as "" (clear it). */
export function touchedFields(initial: ContactValues, current: ContactValues): Partial<ContactValues> {
  const out: Partial<ContactValues> = {};
  for (const f of CONTACT_FIELDS) if (!same(f, initial[f], current[f])) out[f] = clean(current[f]);
  return out;
}

/** Touched fields that already had a value: these are changes, so they need a reason. */
export const changedFields = (initial: ContactValues, touched: Partial<ContactValues>): ContactField[] =>
  CONTACT_FIELDS.filter((f) => f in touched && clean(initial[f]) !== '');

const list = (fields: ContactField[]) => fields.map((f) => FIELD_LABELS[f]).join(', ');

/** "Saved now: Email." / "Sent for approval as PC-000001: Name." (one line each, as applies). */
export function saveSummary(r: Pick<ProfileSaveResult, 'saved' | 'queued' | 'ref'>): string[] {
  const lines: string[] = [];
  if (r.saved.length) lines.push(`Saved now: ${list(r.saved)}.`);
  if (r.queued.length) lines.push(`Sent for approval${r.ref ? ` as ${r.ref}` : ''}: ${list(r.queued)}. The old value stays until a Mentor approves it.`);
  return lines;
}

/** How a waiting value reads under the live one. */
export const pendingText = (value: string | null | undefined): string => (clean(value) ? `Waiting for approval: ${clean(value)}` : 'Waiting for approval: remove it');
