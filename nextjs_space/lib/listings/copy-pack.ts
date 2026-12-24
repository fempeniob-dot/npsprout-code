/**
 * Copy pack — one LLM call turns the master profile into every length of bio
 * a directory could ask for. Publishers pull from it via registry field maps.
 */
import { createHash } from 'crypto';
import type { Publisher } from './registry';

export interface CopyPack {
  tagline: string;         // ≤ 60
  short150: string;        // ≤ 150
  aboutMe360: string;      // ≤ 360 (PT "About me")
  approach360: string;     // ≤ 360 (PT "What's my approach")
  whatIHelp640: string;    // ≤ 640 (PT "What can I help with")
  about500: string;        // ≤ 500 (Healthgrades / WebMD / TherapyDen)
  description750: string;  // ≤ 750 (Google / Facebook)
  specialtyTags: string[];
  conditionTags: string[];
  serviceList: string[];
}

export const PACK_LIMITS: Record<keyof CopyPack, number | null> = {
  tagline: 60, short150: 150, aboutMe360: 360, approach360: 360, whatIHelp640: 640, about500: 500, description750: 750,
  specialtyTags: null, conditionTags: null, serviceList: null,
};

export interface MasterProfile {
  displayName: string;
  credential: string;
  practiceName?: string | null;
  states: string[];
  city?: string | null;
  specialties: string[];
  insurancePanels: string[];
  feeModels: string[];
  yearsExperience?: number | null;
  bio?: string | null;
  tagline?: string | null;
  phone?: string | null;
  website?: string | null;
  bookingLink?: string | null;
  telehealth: boolean;
}

export function profileHash(mp: MasterProfile): string {
  return createHash('sha1').update(JSON.stringify(mp)).digest('hex').slice(0, 16);
}

export function buildPackPrompt(mp: MasterProfile): { system: string; user: string } {
  const system = `You write directory-profile copy for psychiatric mental health nurse practitioners (PMHNPs) in private practice.
Rules:
- Warm, plain, first person ("I"). No hype, no guarantees, no clinical jargon dumps, no emojis.
- Never claim credentials, insurance, or services not in the profile. If insurance is empty, do not mention insurance.
- Use "nurse practitioner" / "PMHNP" correctly; never imply the provider is a physician. Do not use "Dr." unless the credential contains DNP or PhD, and then only as "Dr. Name, DNP, PMHNP-BC".
- Mention telehealth and the states served when telehealth is true.
- Every text field MUST respect its character limit (count characters, not words). Aim for 85–100% of the limit.
- Return ONLY JSON with keys: tagline, short150, aboutMe360, approach360, whatIHelp640, about500, description750, specialtyTags (array, 6–12 short items), conditionTags (array, 6–12 short items, patient-facing condition names), serviceList (array, 4–8 short service names such as "Medication management").`;
  const user = `PROFILE
Name: ${mp.displayName}
Credential: ${mp.credential}
Practice: ${mp.practiceName || '(none)'}
States: ${mp.states.join(', ') || '(unknown)'}
City: ${mp.city || '(unknown)'}
Telehealth: ${mp.telehealth ? 'yes' : 'no'}
Specialties / focus: ${mp.specialties.join(', ') || '(unspecified)'}
Insurance panels: ${mp.insurancePanels.join(', ') || '(none listed)'}
Fee models: ${mp.feeModels.join(', ') || '(unspecified)'}
Years in practice: ${mp.yearsExperience ?? '(unspecified)'}
Existing tagline: ${mp.tagline || '(none)'}
Existing bio (source of truth for voice and facts):
${mp.bio || '(none — write from the fields above)'}

Limits: tagline 60, short150 150, aboutMe360 360, approach360 360, whatIHelp640 640, about500 500, description750 750.`;
  return { system, user };
}

function clamp(s: unknown, limit: number | null): string {
  let t = typeof s === 'string' ? s.trim() : '';
  if (limit && t.length > limit) {
    t = t.slice(0, limit);
    const cut = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? '));
    t = cut > limit * 0.6 ? t.slice(0, cut + 1) : t.slice(0, t.lastIndexOf(' ')).trim();
  }
  return t;
}
function arr(v: unknown, max = 12): string[] {
  return Array.isArray(v) ? Array.from(new Set(v.map((x) => String(x).trim()).filter(Boolean))).slice(0, max) : [];
}

export function sanitizePack(raw: any): CopyPack {
  return {
    tagline: clamp(raw?.tagline, 60),
    short150: clamp(raw?.short150, 150),
    aboutMe360: clamp(raw?.aboutMe360, 360),
    approach360: clamp(raw?.approach360, 360),
    whatIHelp640: clamp(raw?.whatIHelp640, 640),
    about500: clamp(raw?.about500, 500),
    description750: clamp(raw?.description750, 750),
    specialtyTags: arr(raw?.specialtyTags),
    conditionTags: arr(raw?.conditionTags),
    serviceList: arr(raw?.serviceList, 8),
  };
}

export interface ResolvedField { label: string; value: string; limit?: number; hint?: string; over: boolean }

/** Turn a publisher's field map into paste-ready values. */
export function resolveFields(pub: Publisher, pack: CopyPack | null, profile: Record<string, any>, link: string): ResolvedField[] {
  return pub.fields.map((f) => {
    let value = '';
    if (f.source === 'link') value = link;
    else if (f.source.startsWith('pack.')) {
      const v = pack ? (pack as any)[f.source.slice(5)] : '';
      value = Array.isArray(v) ? v.join('\n') : (v || '');
    } else if (f.source.startsWith('profile.')) {
      const v = profile[f.source.slice(8)];
      value = Array.isArray(v) ? v.join('\n') : (v ?? '');
    }
    if (f.limit && value.length > f.limit) value = clamp(value, f.limit);
    return { label: f.label, value: String(value), limit: f.limit, hint: f.hint, over: !!f.limit && String(value).length > f.limit };
  });
}
