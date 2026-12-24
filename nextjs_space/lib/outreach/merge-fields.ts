// Friendly "block" definitions for the merge-field editor.
// Each block maps to a {{token}} the server resolver (lib/outreach/render.ts)
// knows how to fill. We only expose tokens the resolver actually supports, so a
// dropped block never produces an unresolved send.

export type MergeGroup = 'recipient' | 'you';

export interface MergeFieldDef {
  /** The {{token}} key written into the message text. */
  key: string;
  /** Short label shown on the block / pill. */
  label: string;
  /** Plain-English tooltip: what the block turns into when the email is sent. */
  hint: string;
  group: MergeGroup;
  /**
   * Optional wording used when the detail is not on file for a contact, so the
   * message still sends (e.g. “your office” when we have no phone number).
   */
  defaultFallback?: string;
}

// Keep keys in sync with MergeContext in lib/outreach/render.ts.
export const MERGE_FIELDS: MergeFieldDef[] = [
  { key: 'salutation', label: 'Greeting', hint: 'How the recipient is greeted, e.g. “Dr. Smith”', group: 'recipient' },
  { key: 'first_name', label: 'First name', hint: "The recipient's first name", group: 'recipient' },
  { key: 'name', label: 'Full name', hint: "The recipient's full name", group: 'recipient' },
  { key: 'practice', label: 'Their practice', hint: "The recipient's practice name", group: 'recipient' },
  { key: 'specialty', label: 'Their specialty', hint: "The recipient's specialty", group: 'recipient' },
  { key: 'city', label: 'Their city', hint: "The recipient's city", group: 'recipient' },
  { key: 'phone', label: 'Their phone', hint: "The recipient's office phone (only when found and confirmed)", group: 'recipient', defaultFallback: 'your office' },
  { key: 'website', label: 'Their website', hint: "The recipient's practice website (only when found and confirmed)", group: 'recipient', defaultFallback: 'your website' },
  { key: 'address', label: 'Their address', hint: "The recipient's practice address (only when found and confirmed)", group: 'recipient', defaultFallback: 'your practice' },
  { key: 'my_name', label: 'My name', hint: 'Your name', group: 'you' },
  { key: 'my_credential', label: 'My credential', hint: 'Your credential, e.g. PMHNP', group: 'you' },
  { key: 'my_practice', label: 'My practice', hint: 'Your practice name', group: 'you' },
  { key: 'my_specialty', label: 'My specialty', hint: 'Your specialty', group: 'you' },
  { key: 'my_phone', label: 'My phone', hint: 'Your phone number', group: 'you' },
  { key: 'booking_link', label: 'Booking link', hint: 'Your online booking link', group: 'you' },
];

export const MERGE_FIELD_MAP: Record<string, MergeFieldDef> = Object.fromEntries(
  MERGE_FIELDS.map((f) => [f.key, f]),
);

/** Friendly label for a token key (falls back to a humanised key). */
export function fieldLabel(key: string): string {
  return MERGE_FIELD_MAP[key]?.label ?? key.replace(/_/g, ' ');
}

/** Tooltip text for a token key. */
export function fieldHint(key: string): string {
  return MERGE_FIELD_MAP[key]?.hint ?? fieldLabel(key);
}
