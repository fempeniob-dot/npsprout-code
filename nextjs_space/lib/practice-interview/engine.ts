// Interview engine: decides what to ask next from the canonical profile, never
// re-asks a saved fact, and turns a confirmed answer into a savePracticeAnswers
// body. Pure functions over the shared PracticeAssetsView + interview state.

import type { PracticeInterviewState } from '@prisma/client';
import { insuranceList, insuranceAnswered, insuranceSummary } from '@/lib/insurance-options';
import { hasAnswer, sameAnswer } from '@/lib/practice-answer-options';
import type { PracticeAssetsView } from '@/lib/practice-profile/service';
import { INTERVIEW_FIELDS, INTERVIEW_SECTIONS, type InterviewField, interviewField, optionValues } from './field-registry';

export type FieldSource = 'From onboarding' | 'Saved answer' | null;

export interface FieldStatus extends InterviewField {
  value: unknown;
  hasValue: boolean;
  skipped: boolean;
  /** Confirmed or answered inside the interview this session or earlier. */
  confirmed: boolean;
  source: FieldSource;
  summary: string;
}

export interface InterviewStatus {
  sections: { id: number; title: string; hint: string; fields: FieldStatus[]; done: number; total: number }[];
  fields: FieldStatus[];
  current: FieldStatus | null;
  saved: FieldStatus[];
  answeredCount: number;
  total: number;
  percent: number;
  informationComplete: boolean;
  missingInformation: string[];
  completed: boolean;
  dismissed: boolean;
  started: boolean;
  /** Member pressed "Skip for now" on the form earlier. */
  skippedForNow: boolean;
  lastSavedAt: string | null;
  /** Admin previewing as a new member: answers still save to their own record. */
  preview?: boolean;
}

const ZIP5 = /^\d{5}$/;

/** Current value of a registry field as seen in the flat profile view. */
export function fieldValue(field: InterviewField, view: PracticeAssetsView): unknown {
  switch (field.key) {
    case 'address':
      return { state: view.state, city: view.city, zipCode: view.zipCode };
    case 'insurances':
      return { insurances: insuranceList(view.insurances), insuranceNotSure: view.insuranceNotSure };
    case 'licensedStates':
      return view.licensedStates;
    case 'certifications':
      return view.certifications ? view.certifications.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean) : [];
    case 'fees':
      return view.fees ? view.fees.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean) : [];
    case 'acceptingNewPatients':
      return view.acceptingNewPatients;
    case 'authorized':
      return view.authorized;
    default:
      return (view as Record<string, unknown>)[field.key];
  }
}

export function fieldHasValue(field: InterviewField, value: unknown): boolean {
  switch (field.type) {
    case 'address': {
      const v = (value ?? {}) as { state?: string; city?: string; zipCode?: string };
      return !!v.state && !!v.city && ZIP5.test((v.zipCode ?? '').trim());
    }
    case 'insurance': {
      const v = (value ?? {}) as { insurances?: string[]; insuranceNotSure?: boolean };
      return insuranceAnswered(v.insurances, v.insuranceNotSure);
    }
    case 'yesno':
      return typeof value === 'boolean';
    case 'consent':
      return value === true;
    case 'number':
      return typeof value === 'string' ? value.trim() !== '' : typeof value === 'number';
    default:
      return hasAnswer(value);
  }
}

export function fieldSummary(field: InterviewField, value: unknown): string {
  if (!fieldHasValue(field, value)) return '';
  switch (field.type) {
    case 'address': {
      const v = value as { state?: string; city?: string; zipCode?: string };
      return [v.city, v.state, v.zipCode].filter(Boolean).join(', ');
    }
    case 'insurance': {
      const v = value as { insurances?: string[]; insuranceNotSure?: boolean };
      return insuranceSummary(v.insurances, v.insuranceNotSure);
    }
    case 'yesno':
      return value ? 'Yes, accepting' : 'Waitlist / not right now';
    case 'consent':
      return 'Authorized';
    case 'single': {
      const opt = (field.options ?? []).find(o => (typeof o === 'string' ? o : o.value) === value);
      return opt ? (typeof opt === 'string' ? opt : opt.label) : String(value);
    }
    case 'hours':
      return 'Hours saved';
    default:
      if (Array.isArray(value)) return value.join(', ');
      if (field.sensitive) return '•••• saved';
      return String(value);
  }
}

function fieldSource(field: InterviewField, view: PracticeAssetsView, value: unknown): FieldSource {
  if (!fieldHasValue(field, value)) return null;
  const onboarding = (view.onboardingAnswers ?? {}) as Record<string, unknown>;
  const fromOnboarding =
    field.key === 'address'
      ? sameAnswer(onboarding.city, view.city) && sameAnswer(onboarding.zipCode, view.zipCode) && hasAnswer(onboarding.city)
      : field.key === 'insurances'
        ? sameAnswer(onboarding.insurances, view.insurances) && hasAnswer(onboarding.insurances)
        : sameAnswer(onboarding[field.key], (view as Record<string, unknown>)[field.key]) && hasAnswer(onboarding[field.key]);
  return fromOnboarding ? 'From onboarding' : 'Saved answer';
}

export function buildStatus(
  view: PracticeAssetsView,
  state: Pick<PracticeInterviewState, 'answeredKeys' | 'skippedKeys' | 'completedAt' | 'dismissedAt' | 'lastMessageAt' | 'startedAt'> | null,
  checks: { label: string; done: boolean }[],
): InterviewStatus {
  const answered = new Set(state?.answeredKeys ?? []);
  const skipped = new Set(state?.skippedKeys ?? []);
  const fields: FieldStatus[] = INTERVIEW_FIELDS.map(field => {
    const value = fieldValue(field, view);
    // practiceType carries a database default ('solo'); only count it as a fact once
    // the member actually chose it (interview answer or onboarding), never from the default.
    const isUnchosenDefault =
      field.key === 'practiceType' && value === 'solo' && !answered.has(field.key) &&
      !hasAnswer(((view.onboardingAnswers ?? {}) as Record<string, unknown>).practiceType);
    const hasValue = fieldHasValue(field, value) && !isUnchosenDefault;
    return {
      ...field,
      value,
      hasValue,
      skipped: skipped.has(field.key) && !hasValue,
      confirmed: answered.has(field.key),
      source: fieldSource(field, view, value),
      summary: fieldSummary(field, value),
    };
  });

  // Next question: first field with no saved value that was not skipped; then
  // any required field still missing (skips never hide a required basic).
  const current =
    fields.find(f => !f.hasValue && !f.skipped) ??
    fields.find(f => f.required && !f.hasValue) ??
    null;

  const answeredCount = fields.filter(f => f.hasValue).length;
  const total = fields.length;
  const missingInformation = checks.filter(c => !c.done).map(c => c.label);
  const informationComplete = missingInformation.length === 0;
  const sections = INTERVIEW_SECTIONS.map(section => {
    const own = fields.filter(f => f.section === section.id);
    return { ...section, fields: own, done: own.filter(f => f.hasValue).length, total: own.length };
  });
  return {
    sections,
    fields,
    current,
    saved: fields.filter(f => f.hasValue),
    answeredCount,
    total,
    percent: total ? Math.round((answeredCount / total) * 100) : 0,
    informationComplete,
    missingInformation,
    completed: current === null && informationComplete,
    dismissed: !!state?.dismissedAt,
    started: !!state,
    skippedForNow: !!view.practiceInfoSkipped,
    lastSavedAt: state?.lastMessageAt ? new Date(state.lastMessageAt).toISOString() : null,
  };
}

export type AnswerBody = Record<string, unknown>;

/**
 * Validate an interview answer and translate it into a savePracticeAnswers body.
 * Returns an error string for the member when the answer cannot be stored.
 */
export function answerToBody(key: string, raw: unknown): { ok: true; body: AnswerBody } | { ok: false; error: string } {
  const field = interviewField(key);
  if (!field) return { ok: false, error: 'Unknown question.' };
  const clean = (v: unknown, max = 500) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const list = (v: unknown, max = 30): string[] => {
    const items = Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? [v] : [];
    const seen = new Set<string>();
    return items.map(i => clean(i, 80)).filter(i => i && !seen.has(i.toLowerCase()) && seen.add(i.toLowerCase())).slice(0, max);
  };

  switch (field.type) {
    case 'text':
    case 'textarea': {
      const value = clean(raw, field.maxLength ?? 500);
      if (!value) return { ok: false, error: 'Type an answer, or skip this one for now.' };
      return { ok: true, body: { [key]: value } };
    }
    case 'number': {
      const n = Number.parseInt(String(raw ?? '').trim(), 10);
      if (!Number.isFinite(n) || n < 0 || n > 80) return { ok: false, error: 'Enter a whole number of years (0–80).' };
      return { ok: true, body: { [key]: String(n) } };
    }
    case 'single': {
      const value = clean(raw, 60);
      const allowed = optionValues(field);
      if (!value || (allowed.length && !allowed.includes(value) && !field.allowOther)) return { ok: false, error: 'Pick one of the options.' };
      return { ok: true, body: { [key]: value } };
    }
    case 'chips':
    case 'tags': {
      const values = list(raw);
      if (!values.length) return { ok: false, error: 'Pick at least one, or skip this one for now.' };
      return { ok: true, body: { [key]: values } };
    }
    case 'states': {
      const values = list(typeof raw === 'string' ? raw.split(/[,;\n]+/) : raw, 60).map(s => s.toUpperCase()).filter(s => /^[A-Z]{2}$/.test(s));
      if (!values.length) return { ok: false, error: 'Choose at least one state.' };
      return { ok: true, body: { licensedStates: values } };
    }
    case 'address': {
      const v = (raw ?? {}) as { state?: unknown; city?: unknown; zipCode?: unknown; zip?: unknown };
      const state = clean(v.state, 2).toUpperCase();
      const city = clean(v.city, 80);
      const zipCode = clean(v.zipCode ?? v.zip, 10);
      if (!/^[A-Z]{2}$/.test(state) || !city) return { ok: false, error: 'Choose your state and city.' };
      if (!ZIP5.test(zipCode)) return { ok: false, error: 'Choose a five-digit US ZIP code.' };
      return { ok: true, body: { state, city, zipCode } };
    }
    case 'phone': {
      const value = clean(raw, 30);
      if (!value) return { ok: false, error: 'Enter a phone number, or skip this one for now.' };
      return { ok: true, body: { phone: value } };
    }
    case 'hours': {
      const value = clean(raw, 1000);
      if (!value) return { ok: false, error: 'Set at least one day, or skip this one for now.' };
      return { ok: true, body: { officeHours: value } };
    }
    case 'insurance': {
      const v = (raw ?? {}) as { insurances?: unknown; insuranceNotSure?: unknown };
      const notSure = v.insuranceNotSure === true;
      const insurances = notSure ? [] : insuranceList(v.insurances);
      if (!notSure && !insurances.length) return { ok: false, error: 'Pick the plans you accept, or choose "Not sure yet".' };
      return { ok: true, body: { insurances, insuranceNotSure: notSure } };
    }
    case 'yesno': {
      if (typeof raw !== 'boolean') return { ok: false, error: 'Choose yes or not right now.' };
      return { ok: true, body: { acceptingNewPatients: raw } };
    }
    case 'consent': {
      if (raw !== true) return { ok: false, error: 'Tick the box to authorize, or skip for now.' };
      return { ok: true, body: { authorized: true } };
    }
    default:
      return { ok: false, error: 'Unsupported question.' };
  }
}
