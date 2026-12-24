// Launch Center logic: 16 one-time readiness checks that power "Go live",
// the exact listing details (NAP) we will publish, who does what after launch,
// and the weekly Visibility health recheck. Pure functions, no I/O.

import type { PracticeFacts } from './mock-data';
import { addBusinessDays } from './mock-data';

export type CheckGroup = 'practice' | 'website' | 'search' | 'google' | 'directories';

// done              — finished
// fix_for_me        — the app can do it in minutes (one click)
// needs_you         — only the clinician can do it
// team              — our team handles it (has a due date after launch)
// working           — app is doing it right now
// awaiting_approval — AI wrote public words; waiting in the Content Studio review queue
export type CheckStatus = 'done' | 'fix_for_me' | 'needs_you' | 'team' | 'working' | 'awaiting_approval';

export type FixKind = 'auto' | 'copy' | 'you' | 'team';

export interface LaunchCheckDef {
  id: string;
  group: CheckGroup;
  title: string;
  why: string;
  fixKind: FixKind;
  requiredForGoLive?: boolean;
  youAction?: string;
  teamDays?: number; // business days our team needs
  dependsOn?: string;
}

export const CHECK_GROUPS: { id: CheckGroup; label: string }[] = [
  { id: 'practice', label: 'Practice details' },
  { id: 'website', label: 'Website' },
  { id: 'search', label: 'Search engines' },
  { id: 'google', label: 'Google profile' },
  { id: 'directories', label: 'Directories' },
];

export const LAUNCH_CHECKS: LaunchCheckDef[] = [
  {
    id: 'practice-info',
    group: 'practice',
    title: 'Practice Info is complete',
    why: 'Every listing, page and post is built from these facts. Missing facts mean blank fields everywhere.',
    fixKind: 'you',
    requiredForGoLive: true,
    youAction: 'Open Practice Info',
  },
  {
    id: 'nap',
    group: 'practice',
    title: 'Listing details confirmed',
    why: 'Your name, address and phone must read exactly the same everywhere. You confirm them once when you press Go live.',
    fixKind: 'you',
    requiredForGoLive: true,
    youAction: 'Confirm in Go live',
  },
  {
    id: 'site-published',
    group: 'website',
    title: 'Website is published',
    why: 'Directories and Google need a page to send patients to.',
    fixKind: 'auto',
  },
  {
    id: 'meta',
    group: 'website',
    title: 'Page title and description',
    why: 'This is the headline and blurb patients see in Google results.',
    fixKind: 'copy',
  },
  {
    id: 'schema',
    group: 'website',
    title: 'Structured data',
    why: 'Hidden labels that tell Google you are a medical practice, where you see patients and your hours.',
    fixKind: 'auto',
  },
  {
    id: 'service-pages',
    group: 'website',
    title: 'A page for each service',
    why: 'People search "ADHD evaluation near me", not "psychiatric practice". One page per service matches those searches.',
    fixKind: 'copy',
  },
  {
    id: 'booking-test',
    group: 'website',
    title: 'Booking link tested',
    why: 'A broken booking link loses the patient at the last step.',
    fixKind: 'auto',
  },
  {
    id: 'photo-alt',
    group: 'website',
    title: 'Headshot with alt text',
    why: 'Profiles with a real photo get chosen more often. Alt text makes it readable to search engines and screen readers.',
    fixKind: 'you',
    youAction: 'Add a headshot',
  },
  {
    id: 'sitemap',
    group: 'search',
    title: 'Listed in the sitemap',
    why: 'The sitemap is the list Google reads to find your pages.',
    fixKind: 'auto',
  },
  {
    id: 'robots',
    group: 'search',
    title: 'Search engines allowed',
    why: 'Confirms nothing is telling Google to skip your site.',
    fixKind: 'auto',
  },
  {
    id: 'gbp-created',
    group: 'google',
    title: 'Google Business Profile created',
    why: 'The map listing that shows up when someone searches "psychiatric NP near me".',
    fixKind: 'team',
    teamDays: 2,
  },
  {
    id: 'gbp-verified',
    group: 'google',
    title: 'Google profile verified',
    why: 'Google only shows verified profiles. Verification is a short video only you can record.',
    fixKind: 'you',
    youAction: 'Record the video',
    dependsOn: 'gbp-created',
  },
  {
    id: 'gbp-details',
    group: 'google',
    title: 'Categories, services and hours',
    why: 'The right primary category is the single biggest factor in which searches you appear for.',
    fixKind: 'team',
    teamDays: 3,
    dependsOn: 'gbp-created',
  },
  {
    id: 'dirs-live',
    group: 'directories',
    title: 'All directories in your plan are live',
    why: 'Each live directory is one more place a patient can find and book you.',
    fixKind: 'team',
    teamDays: 7,
  },
  {
    id: 'nap-match',
    group: 'directories',
    title: 'Details match everywhere',
    why: 'Mismatched phone numbers or suites make Google trust your listing less, and patients call the wrong number.',
    fixKind: 'team',
    teamDays: 5,
  },
  {
    id: 'tracked-links',
    group: 'directories',
    title: 'Tracked booking links',
    why: 'Each listing gets its own booking link so you can see which one sends patients.',
    fixKind: 'auto',
  },
];

export const CHECK_BY_ID: Record<string, LaunchCheckDef> = Object.fromEntries(
  LAUNCH_CHECKS.map((c) => [c.id, c]),
);

// Starting point for the sample practice.
export const SAMPLE_CHECK_STATUS: Record<string, CheckStatus> = {
  'practice-info': 'done',
  nap: 'needs_you',
  'site-published': 'done',
  meta: 'fix_for_me',
  schema: 'fix_for_me',
  'service-pages': 'fix_for_me',
  'booking-test': 'fix_for_me',
  'photo-alt': 'needs_you',
  sitemap: 'fix_for_me',
  robots: 'done',
  'gbp-created': 'team',
  'gbp-verified': 'needs_you',
  'gbp-details': 'team',
  'dirs-live': 'team',
  'nap-match': 'team',
  'tracked-links': 'fix_for_me',
};

export function readiness(status: Record<string, CheckStatus>) {
  const total = LAUNCH_CHECKS.length;
  const done = LAUNCH_CHECKS.filter((c) => status[c.id] === 'done').length;
  const byStatus = (s: CheckStatus) => LAUNCH_CHECKS.filter((c) => status[c.id] === s).length;
  return {
    total,
    done,
    percent: Math.round((done / total) * 100),
    fixForMe: byStatus('fix_for_me'),
    needsYou: byStatus('needs_you'),
    team: byStatus('team'),
    awaiting: byStatus('awaiting_approval'),
    working: byStatus('working'),
  };
}

// ---------------------------------------------------------------------------
// Listing details (NAP)
// ---------------------------------------------------------------------------

export interface NapPreview {
  name: string;
  addressLine: string | null; // null when hidden
  addressHidden: boolean;
  hiddenReason?: string;
  phone: string;
  website: string;
  line: string; // the exact one-line string we publish
}

export function buildNap(p: PracticeFacts): NapPreview {
  const name = `${p.practiceName} · ${p.clinicianName}, ${p.credentials.join(', ')}`;
  const addressHidden = p.visitMode === 'telehealth' || p.hideAddress;
  const addressLine = addressHidden ? null : `${p.street}, ${p.city}, ${p.state} ${p.zip}`;
  const hiddenReason =
    p.visitMode === 'telehealth'
      ? 'Telehealth only, so no street address is published.'
      : p.hideAddress
        ? 'You chose to hide your address (home office).'
        : undefined;
  const where = addressLine ?? `Telehealth · serving ${p.licenseStates.join(', ')}`;
  return {
    name,
    addressLine,
    addressHidden,
    hiddenReason,
    phone: p.phone,
    website: p.websiteUrl,
    line: `${name} | ${where} | ${p.phone}`,
  };
}

// Required facts: the Go live button is disabled ONLY when one of these is missing.
export function missingFacts(p: PracticeFacts): string[] {
  const missing: string[] = [];
  if (!p.practiceName.trim()) missing.push('Practice name');
  if (!p.clinicianName.trim()) missing.push('Your name');
  if (!p.phone.trim()) missing.push('Phone number');
  if (p.licenseStates.length === 0) missing.push('Licensed states');
  if (!p.bookingUrl.trim()) missing.push('Booking link');
  if (p.visitMode !== 'telehealth' && !p.hideAddress && (!p.street.trim() || !p.zip.trim())) {
    missing.push('Office address');
  }
  return missing;
}

export interface LaunchDirectory {
  slug: string;
  name: string;
  requiresAddress: boolean;
}

export const LAUNCH_DIRECTORIES: LaunchDirectory[] = [
  { slug: 'google', name: 'Google Business Profile', requiresAddress: false },
  { slug: 'psychology-today', name: 'Psychology Today', requiresAddress: false },
  { slug: 'bing', name: 'Bing Places', requiresAddress: false },
  { slug: 'apple', name: 'Apple Business Connect', requiresAddress: true },
  { slug: 'healthgrades', name: 'Healthgrades', requiresAddress: true },
  { slug: 'zocdoc', name: 'Zocdoc', requiresAddress: true },
  { slug: 'therapyden', name: 'TherapyDen', requiresAddress: false },
  { slug: 'webmd', name: 'WebMD Care', requiresAddress: true },
];

export function directoryPlan(p: PracticeFacts) {
  const hidden = buildNap(p).addressHidden;
  return LAUNCH_DIRECTORIES.map((d) => ({
    ...d,
    skipped: hidden && d.requiresAddress,
  }));
}

// ---------------------------------------------------------------------------
// After Go live: three tracks side by side
// ---------------------------------------------------------------------------

export interface TrackItem {
  checkId: string;
  title: string;
  detail: string;
  dueIso?: string;
}

export interface LaunchPlan {
  app: TrackItem[];
  team: TrackItem[];
  you: TrackItem[];
}

export function planLaunch(status: Record<string, CheckStatus>, nowIso: string): LaunchPlan {
  const plan: LaunchPlan = { app: [], team: [], you: [] };
  for (const c of LAUNCH_CHECKS) {
    const s = status[c.id];
    if (s === 'done') continue;
    if (c.id === 'nap') continue; // confirmed inside the Go live sheet
    if (c.fixKind === 'auto') {
      plan.app.push({ checkId: c.id, title: c.title, detail: 'A few minutes' });
    } else if (c.fixKind === 'copy') {
      plan.app.push({ checkId: c.id, title: c.title, detail: 'Draft written, then sent to your review queue' });
      plan.you.push({ checkId: c.id, title: `Approve: ${c.title.toLowerCase()}`, detail: 'In Content Studio → Review queue' });
    } else if (c.fixKind === 'team') {
      plan.team.push({
        checkId: c.id,
        title: c.title,
        detail: `${c.teamDays ?? 3} business days`,
        dueIso: addBusinessDays(nowIso, c.teamDays ?? 3),
      });
    } else {
      const blocked = c.dependsOn && status[c.dependsOn] !== 'done';
      plan.you.push({
        checkId: c.id,
        title: c.title,
        detail: blocked ? `After "${CHECK_BY_ID[c.dependsOn!].title}"` : c.youAction ?? 'Needs you',
      });
    }
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Weekly Visibility health (after launch)
// ---------------------------------------------------------------------------

export type HealthState = 'ok' | 'warn' | 'fixing';

export interface HealthItem {
  id: string;
  label: string;
  detail: string;
  state: HealthState;
  fix?: 'team' | 'you' | 'app';
}

export const SAMPLE_HEALTH: HealthItem[] = [
  { id: 'nap', label: 'Details match on 9 of 10 listings', detail: 'Healthgrades still shows Suite 200 instead of Suite 210.', state: 'warn', fix: 'team' },
  { id: 'speed', label: 'Website loads in 1.8 seconds on phones', detail: 'Under 2.5 seconds is good.', state: 'ok' },
  { id: 'booking', label: 'Booking link works', detail: 'Tested this morning from 3 listings.', state: 'ok' },
  { id: 'gbp-qa', label: '2 unanswered questions on your Google profile', detail: 'Unanswered questions can be answered by strangers. We drafted replies for you to approve.', state: 'warn', fix: 'you' },
  { id: 'index', label: '6 of 6 pages found by Google', detail: 'Every page on your site is in Google\'s index.', state: 'ok' },
  { id: 'reviews', label: '1 new review this week', detail: 'Average rating 4.9 across 14 reviews.', state: 'ok' },
];

// ---------------------------------------------------------------------------
// Sync everywhere — offered when identity fields in Practice Info change
// ---------------------------------------------------------------------------

export const IDENTITY_FIELDS: { key: keyof PracticeFacts; label: string }[] = [
  { key: 'practiceName', label: 'Practice name' },
  { key: 'phone', label: 'Phone' },
  { key: 'street', label: 'Street address' },
  { key: 'zip', label: 'ZIP' },
  { key: 'bookingUrl', label: 'Booking link' },
];

export function identityChanges(before: PracticeFacts, after: PracticeFacts) {
  return IDENTITY_FIELDS.filter((f) => String(before[f.key]) !== String(after[f.key])).map((f) => ({
    label: f.label,
    from: String(before[f.key]),
    to: String(after[f.key]),
  }));
}

export function syncTargets(p: PracticeFacts): string[] {
  const live = directoryPlan(p).filter((d) => !d.skipped).map((d) => d.name);
  return ['Your website (header, footer, contact page)', 'Structured data on your website', ...live];
}

// ---------------------------------------------------------------------------
// "Fix it for me" on copy checks: the app writes a draft, which goes to the
// Content Studio review queue. Nothing reaches the website until approved.
// ---------------------------------------------------------------------------

function whereLine(p: PracticeFacts, stateNames: string): string {
  if (p.visitMode === 'telehealth') return `by telehealth across ${stateNames}`;
  if (p.visitMode === 'office') return `in person in ${p.city}`;
  return `in ${p.city} and by telehealth across ${stateNames}`;
}

export function launchFixDraft(checkId: string, p: PracticeFacts, stateNames: string): { title: string; body: string } {
  const creds = p.credentials.join(', ');
  const where = whereLine(p, stateNames);
  const specialties = p.specialties.map((s) => (s === 'Adult ADHD' ? 'adult ADHD' : s.toLowerCase()));
  if (checkId === 'meta') {
    return {
      title: 'Website: page title and description',
      body: [
        `Title: ${p.practiceName} | Psychiatric Nurse Practitioner in ${p.city}, ${p.state}`,
        '',
        `Description: ${p.clinicianName}, ${creds}, offers care for ${specialties.join(', ')} ${where}. ${p.acceptingNewPatients ? 'Accepting new patients. ' : ''}In network with ${p.insurances.join(', ')}. Book online.`,
      ].join('\n'),
    };
  }
  const first = p.specialties[0] ?? 'Anxiety';
  return {
    title: 'Website: one page per service',
    body: [
      'Pages to add:',
      ...p.specialties.map((s, i) => `${i + 1}. ${s === 'Adult ADHD' ? 'Adult ADHD evaluation' : `${s} care`} in ${p.city}`),
      '',
      `Opening for "${first} care in ${p.city}":`,
      `Feeling on edge most days, or worrying in a way that gets in the way of work and sleep, is common and treatable. ${p.clinicianName}, a psychiatric nurse practitioner (${creds}), sees adults ${where}. Your first visit is a conversation about what you have noticed, your history and your goals. Together you decide on next steps.`,
    ].join('\n'),
  };
}

// ---------------------------------------------------------------------------
// Pause: take a break without deleting anything. Listings, reviews and search
// history stay; only new-patient intake changes. Resume puts everything back.
// Pausing never deletes a listing: a deleted Google profile loses its reviews
// and has to be verified again.
// ---------------------------------------------------------------------------

export type PauseMode = 'new_patients' | 'closed';
export type PauseLength = '2w' | '1m' | 'date' | 'open';

export interface PauseState {
  mode: PauseMode;
  startedAt: string;
  resumeAt?: string; // ISO, 8:00 local on the resume day. Missing = until I resume.
}

export const PAUSE_MAX_DAYS = 180;

export const PAUSE_MODES: { id: PauseMode; title: string; best: string; detail: string; recommended?: boolean }[] = [
  {
    id: 'new_patients',
    title: 'Stop new patients',
    best: 'Best for a full caseload',
    detail: 'You stay open. Your site and listings say you are not taking new patients, and booking becomes a waitlist.',
    recommended: true,
  },
  {
    id: 'closed',
    title: 'Temporarily closed',
    best: 'Best for leave, travel or a move',
    detail: 'Google shows you as temporarily closed, your site shows your return date, and booking turns off everywhere.',
  },
];

export const PAUSE_LENGTHS: { value: PauseLength; label: string }[] = [
  { value: '2w', label: '2 weeks' },
  { value: '1m', label: '1 month' },
  { value: 'date', label: 'Pick a date' },
  { value: 'open', label: 'Until I resume' },
];

function atEight(d: Date): string {
  const x = new Date(d);
  x.setHours(8, 0, 0, 0);
  return x.toISOString();
}

/** Local yyyy-mm-dd for date inputs. */
export function toYmd(iso: string): string {
  const d = new Date(iso);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function fromYmd(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function pauseDateBounds(nowIso: string): { min: string; max: string } {
  const min = new Date(nowIso);
  min.setDate(min.getDate() + 1);
  const max = new Date(nowIso);
  max.setDate(max.getDate() + PAUSE_MAX_DAYS);
  return { min: toYmd(min.toISOString()), max: toYmd(max.toISOString()) };
}

/** Returns an error message for a custom resume date, or null when it is fine. */
export function pauseDateError(ymd: string, nowIso: string): string | null {
  const d = fromYmd(ymd);
  if (!d) return 'Pick the day you want to be back.';
  const { min, max } = pauseDateBounds(nowIso);
  if (ymd < min) return 'Pick a day from tomorrow on.';
  if (ymd > max) return `A pause can last up to ${PAUSE_MAX_DAYS} days. Pick an earlier day or choose "Until I resume".`;
  return null;
}

/** When the pause ends (8:00 local), or undefined for "until I resume". */
export function resumeAtFor(length: PauseLength, customYmd: string, nowIso: string): string | undefined {
  const now = new Date(nowIso);
  if (length === 'open') return undefined;
  if (length === '2w') {
    now.setDate(now.getDate() + 14);
    return atEight(now);
  }
  if (length === '1m') {
    now.setMonth(now.getMonth() + 1);
    return atEight(now);
  }
  const d = fromYmd(customYmd);
  return d ? atEight(d) : undefined;
}

export function pauseIsOver(p: PauseState | undefined, nowIso: string): boolean {
  return !!p?.resumeAt && new Date(p.resumeAt).getTime() <= new Date(nowIso).getTime();
}

export function dayDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** What changes and what is kept, per mode. Shown before the user confirms. */
export function pauseEffects(mode: PauseMode, directoryCount: number): { changes: { where: string; what: string }[]; kept: string[] } {
  const changes =
    mode === 'new_patients'
      ? [
          { where: 'Your website', what: 'A notice at the top. The booking button becomes a waitlist.' },
          { where: 'Google profile', what: 'Stays open. The booking link turns off.' },
          { where: `${directoryCount} directories`, what: 'Set to not taking new patients within 5 business days.' },
        ]
      : [
          { where: 'Your website', what: 'A closed notice with your return date. Booking turns off.' },
          { where: 'Google profile', what: 'Shows "Temporarily closed". Your reviews stay.' },
          { where: `${directoryCount} directories`, what: 'Set to not taking new patients within 5 business days.' },
        ];
  return {
    changes,
    kept: [
      'Every listing, review and search ranking. Nothing is deleted.',
      'Your phone number, so current patients can reach you.',
      'Weekly visibility checks, so everything is ready when you come back.',
    ],
  };
}

/** The exact notice patients see on the website while paused. */
export function pauseNotice(mode: PauseMode, p: PracticeFacts, resumeAt?: string): { title: string; body: string; crisis: string } {
  const back = resumeAt ? dayDate(resumeAt) : null;
  if (mode === 'closed') {
    return {
      title: back ? `Temporarily closed until ${back}` : 'Temporarily closed',
      body: `${p.practiceName} is not seeing patients right now. Current patients can still call ${p.phone}.`,
      crisis: 'In crisis? Call or text 988, or call 911.',
    };
  }
  return {
    title: 'Not taking new patients right now',
    body: `${p.practiceName} is full at the moment${back ? ` and plans to open again on ${back}` : ''}. Join the waitlist and we will contact you when a spot opens. Current patients can call ${p.phone}.`,
    crisis: 'In crisis? Call or text 988, or call 911.',
  };
}
