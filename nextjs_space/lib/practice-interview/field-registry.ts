// Field registry for the Practice Interview Agent.
//
// One entry per Practice Information answer, in the order of the existing hub
// sections. Keys are the exact keys accepted by savePracticeAnswers (the hub's
// PUT body), so the form and the interview write the same canonical record.
// Composite fields (address, insurances) expand into several body keys.

import { INSURANCE_OPTIONS } from '@/lib/insurance-options';
import {
  AGE_GROUP_OPTIONS, POPULATION_OPTIONS, DELIVERY_OPTIONS, SPECIALTY_OPTIONS,
  CREDENTIAL_OPTIONS, LANGUAGE_OPTIONS, PRACTICE_TYPE_OPTIONS,
} from '@/lib/practice-answer-options';

export type InterviewInputType =
  | 'text'      // single line
  | 'textarea'  // multi-line
  | 'number'    // whole number
  | 'single'    // one card from options (+ Other)
  | 'chips'     // many chips from options (+ Other / Add my own)
  | 'tags'      // free list: type a value, add as a chip (no comma-separated input)
  | 'states'    // StateMultiSelect
  | 'address'   // AddressCascade (state → city → ZIP)
  | 'phone'     // PhoneInput
  | 'hours'     // OfficeHoursEditor
  | 'insurance' // InsuranceChoices
  | 'yesno'     // two cards
  | 'consent';  // exact authorization sentence, checkbox

export interface InterviewSection {
  id: number;
  title: string;
  hint: string;
}

export interface InterviewField {
  key: string;
  section: number;
  label: string;
  question: string;
  help?: string;
  placeholder?: string;
  type: InterviewInputType;
  required?: boolean;
  options?: string[] | { value: string; label: string }[];
  allowOther?: boolean;
  /** Never confirmed from free text; only typed by the member into its own field. */
  sensitive?: boolean;
  /** Generate-with-AI is offered (descriptive copy only). */
  descriptive?: boolean;
  /** Private unless the member consents to a public address. */
  privateByDefault?: boolean;
  maxLength?: number;
}

export const INTERVIEW_SECTIONS: InterviewSection[] = [
  { id: 0, title: 'The basics', hint: 'Practice name and specialties — these unlock everything else.' },
  { id: 1, title: '1 · Credentials & licensing', hint: "Used on your website's About page, referral emails and every directory profile." },
  { id: 2, title: '2 · Practice address & hours', hint: 'Powers your website contact page, Google visibility and the map on directory listings.' },
  { id: 3, title: '3 · Who you see & how', hint: 'Drives your website services page, referral targeting and directory filters.' },
  { id: 4, title: '4 · Insurance & fees', hint: 'The #1 thing patients and referring providers check before reaching out.' },
  { id: 5, title: '5 · About your practice', hint: 'We turn this into your website bio, referral intro paragraph and directory "About" copy.' },
];

export const INTERVIEW_FIELDS: InterviewField[] = [
  // 0 · Basics
  { key: 'practiceName', section: 0, label: 'Practice name', question: 'What is your practice called?', help: 'Use the name patients and referral partners will see.', placeholder: 'e.g. Riverside Psychiatric Wellness', type: 'text', required: true, maxLength: 120 },
  { key: 'specialties', section: 0, label: 'Specialties', question: 'Which focus areas do you treat most?', help: 'Pick 2–4. These power your website copy, listings and referral emails.', type: 'chips', required: true, options: SPECIALTY_OPTIONS, allowOther: true },

  // 1 · Credentials & licensing
  { key: 'practiceType', section: 1, label: 'Practice type', question: 'How is your practice set up?', type: 'single', options: PRACTICE_TYPE_OPTIONS },
  { key: 'credentials', section: 1, label: 'Credentials', question: 'Which credentials do you hold?', help: 'Shown after your name on your website and directory profiles.', type: 'chips', options: CREDENTIAL_OPTIONS, allowOther: true },
  { key: 'licensedStates', section: 1, label: 'Licensed states', question: 'Which states are you licensed to practise in?', help: 'Where you are licensed can differ from where your office is — we ask about the office next.', type: 'states', required: true },
  { key: 'yearsExperience', section: 1, label: 'Years in practice', question: 'How many years have you been in practice?', type: 'number', placeholder: 'e.g. 8' },
  { key: 'education', section: 1, label: 'Education', question: 'Where did you train?', placeholder: 'e.g. MSN, Johns Hopkins University', type: 'text', maxLength: 200 },
  // Board certifications (PMHNP-BC etc.) are already covered by `credentials` above; this one is only for extra training.
  { key: 'certifications', section: 1, label: 'Specialised training', question: 'Any specialised training or fellowships to list?', help: 'Beyond the credentials you picked above — e.g. a psychopharmacology fellowship or EMDR training. Add one at a time.', type: 'tags' },
  { key: 'npi', section: 1, label: 'NPI number', question: 'What is your NPI number?', help: 'Optional. Used only for directory listings; never shown in AI prompts.', type: 'text', sensitive: true, maxLength: 20 },
  { key: 'licenseNumber', section: 1, label: 'License number', question: 'What is your license number?', help: 'Optional. Kept private; only used when our team claims listings for you.', type: 'text', sensitive: true, maxLength: 40 },

  // 2 · Practice address & hours
  { key: 'address', section: 2, label: 'Practice location', question: 'Where is your practice located?', help: 'Pick your state and city; the ZIP code fills in for you.', type: 'address', required: true },
  // One question for the street line: suite/unit is typed here rather than asked separately
  // (the `suite` column stays on the record and is still editable in the Practice Information form).
  { key: 'streetAddress', section: 2, label: 'Street address', question: 'What is the street address?', help: 'Include the suite or unit if you have one. Kept private unless you choose to show it publicly.', placeholder: '123 Main Street, Suite 200', type: 'text', privateByDefault: true, maxLength: 160 },
  { key: 'phone', section: 2, label: 'Contact number', question: 'What number should patients and partners call?', help: 'No dedicated practice line? A free Google Voice number keeps personal and practice calls separate.', type: 'phone' },
  { key: 'officeHours', section: 2, label: 'Office hours', question: 'When are you open?', type: 'hours' },

  // 3 · Who you see & how
  { key: 'deliveryModes', section: 3, label: 'How you see patients', question: 'How do you see patients?', type: 'chips', options: DELIVERY_OPTIONS },
  { key: 'ageGroups', section: 3, label: 'Age groups', question: 'Which age groups do you treat?', type: 'chips', options: AGE_GROUP_OPTIONS },
  { key: 'populations', section: 3, label: 'Populations served', question: 'Any populations you especially serve?', help: 'Optional.', type: 'chips', options: POPULATION_OPTIONS, allowOther: true },
  { key: 'languages', section: 3, label: 'Languages spoken', question: 'Which languages do you offer care in?', type: 'chips', options: LANGUAGE_OPTIONS, allowOther: true },
  { key: 'acceptingNewPatients', section: 3, label: 'Accepting new patients', question: 'Are you accepting new patients right now?', type: 'yesno' },

  // 4 · Insurance & fees
  // The insurance picker already includes the payment arrangements (self-pay, sliding scale,
  // out-of-network), so there is no separate "How do patients pay?" question.
  { key: 'insurances', section: 4, label: 'Insurance & payment options', question: 'Which insurance plans do you accept, and how else can patients pay?', help: 'Pick the plans plus any payment arrangements (self-pay, sliding scale, superbills). "Not sure yet" is a fine answer — you can update it any time.', type: 'insurance', options: INSURANCE_OPTIONS },

  // 5 · About your practice
  { key: 'bio', section: 5, label: 'About your practice', question: 'Tell us about your practice — who you help, your approach, and what makes it different.', help: '3–5 sentences is plenty. Or let AI draft it from the facts you have confirmed.', type: 'textarea', required: true, descriptive: true, maxLength: 2000 },
  { key: 'tagline', section: 5, label: 'Tagline', question: 'Do you have a short tagline?', help: 'e.g. "Compassionate psychiatric care, close to home".', type: 'text', descriptive: true, maxLength: 140 },
  { key: 'intakeNote', section: 5, label: 'Anything our team should know?', question: 'Anything our team should know?', help: 'Optional — e.g. "Don\'t list my home office address", preferred directory names, etc.', type: 'textarea', maxLength: 1000 },
  { key: 'authorized', section: 5, label: 'Authorization', question: 'Last one: may our team act on your behalf?', help: 'Optional here. It is only needed before our team builds, writes or claims anything for you.', type: 'consent' },
];

export const INTERVIEW_FIELD_KEYS = INTERVIEW_FIELDS.map(f => f.key);

/** Keys the free-text extractor may propose (never credentials numbers or payers). */
export const EXTRACTABLE_KEYS = INTERVIEW_FIELDS
  .filter(f => !f.sensitive && !['insurance', 'consent', 'address', 'hours'].includes(f.type))
  .map(f => f.key);

export function interviewField(key: string): InterviewField | undefined {
  return INTERVIEW_FIELDS.find(f => f.key === key);
}

export function optionValues(field: InterviewField): string[] {
  if (!field.options) return [];
  return field.options.map(o => (typeof o === 'string' ? o : o.value));
}
