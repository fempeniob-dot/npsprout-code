// Content Studio logic: item states, transitions, the compliance checker
// (blockers vs warnings), bulk-approve eligibility, backlog cap, missed sweep,
// and the per-item audit trail. Pure functions — the preview UI calls them.
//
// Shared rule: AI-written public words ALWAYS need clinician approval.
// Facts pulled straight from Practice Info do not.

import type { PracticeFacts } from './mock-data';
import type { EngineReport } from '@/lib/content-engine/types';
import { US_STATES, reviewerLine } from './mock-data';

export type ContentChannel = 'facebook' | 'instagram' | 'linkedin' | 'gbp' | 'blog' | 'website' | 'psychology_today';
export type ContentKind = 'social' | 'article' | 'gbp' | 'launch_fix';

export type ContentStatus =
  | 'needs_review'
  | 'changes_requested'
  | 'ready_to_post' // approved social / GBP — copy it, post it, mark posted
  | 'scheduled' // approved article — publishes on its date
  | 'posted'
  | 'published'
  | 'applied' // approved launch copy fix — applied to the website
  | 'rejected'
  | 'missed'; // date passed without approval — never posted

export const STATUS_META: Record<ContentStatus, { label: string; tone: 'purple' | 'amber' | 'green' | 'blue' | 'gray' | 'red' }> = {
  needs_review: { label: 'Needs review', tone: 'purple' },
  changes_requested: { label: 'Rewriting', tone: 'amber' },
  ready_to_post: { label: 'Ready to post', tone: 'blue' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  posted: { label: 'Posted', tone: 'green' },
  published: { label: 'Published', tone: 'green' },
  applied: { label: 'Applied to website', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'gray' },
  missed: { label: 'Missed · never posted', tone: 'red' },
};

export const CHANNEL_META: Record<ContentChannel, { label: string; limit: number }> = {
  facebook: { label: 'Facebook', limit: 2000 },
  instagram: { label: 'Instagram', limit: 2200 },
  linkedin: { label: 'LinkedIn', limit: 3000 },
  gbp: { label: 'Google profile', limit: 1500 },
  blog: { label: 'Blog article', limit: 20000 },
  website: { label: 'Website copy', limit: 3000 },
  psychology_today: { label: 'Psychology Today', limit: 16000 },
};

export interface Approval {
  by: string; // "Jane Doe, PMHNP-BC"
  at: string;
  version: number;
}

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  version: number;
  note?: string;
}

export interface ContentItem {
  id: string;
  kind: ContentKind;
  channel: ContentChannel;
  title: string; // internal label / article headline
  body: string;
  scheduledFor: string; // ISO
  status: ContentStatus;
  version: number;
  source: 'weekly' | 'launch' | 'gbp' | 'manual';
  dismissed: Record<string, string>; // warning rule id -> reason
  approval?: Approval;
  rejectReason?: string;
  changeNote?: string;
  pulledBackReason?: string;
  postedAt?: string;
  history: AuditEntry[];
  engine?: EngineReport; // Blog Best editorial review report (additive)
}

export const WAITING: ContentStatus[] = ['needs_review', 'changes_requested'];
export const BACKLOG_CAP = 10;

// ---------------------------------------------------------------------------
// Compliance checker
// ---------------------------------------------------------------------------

export type FlagSeverity = 'blocker' | 'warning';

export interface Flag {
  rule: string;
  severity: FlagSeverity;
  title: string;
  detail: string;
  excerpt?: string;
}

const KNOWN_INSURERS = [
  'Aetna', 'Cigna', 'Optum', 'UnitedHealthcare', 'Blue Shield', 'Blue Cross',
  'Anthem', 'Kaiser', 'Medicare', 'Medicaid', 'Medi-Cal', 'Magellan', 'Tricare', 'Humana', 'Beacon',
];

export const MEDICATIONS = [
  'sertraline', 'zoloft', 'fluoxetine', 'prozac', 'escitalopram', 'lexapro', 'citalopram', 'celexa',
  'bupropion', 'wellbutrin', 'adderall', 'vyvanse', 'ritalin', 'concerta', 'xanax', 'alprazolam',
  'klonopin', 'clonazepam', 'ativan', 'lorazepam', 'lithium', 'seroquel', 'quetiapine', 'abilify',
  'aripiprazole', 'lamictal', 'lamotrigine', 'spravato', 'ketamine', 'trazodone', 'strattera',
];

function find(re: RegExp, text: string): string | undefined {
  const m = text.match(re);
  if (!m || m.index === undefined) return undefined;
  const start = Math.max(0, m.index - 30);
  const end = Math.min(text.length, m.index + m[0].length + 30);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3),
  );
}

export function similarity(a: string, b: string): number {
  const A = words(a);
  const B = words(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  A.forEach((w) => {
    if (B.has(w)) inter += 1;
  });
  return inter / (A.size + B.size - inter);
}

export function checkContent(
  item: Pick<ContentItem, 'body' | 'title' | 'channel' | 'id'>,
  facts: PracticeFacts,
  recent: Pick<ContentItem, 'body' | 'id'>[] = [],
): Flag[] {
  const text = `${item.title}\n${item.body}`;
  const flags: Flag[] = [];

  // ---- Blockers (cannot be dismissed — edit the text) ----
  const phi =
    find(/\b(my|a|one of my)\s+(patient|client)s?\s+(named|told|said|shared|came in|who)\b/i, text) ??
    find(/\b\d{1,2}[- ]year[- ]old\s+(patient|client|woman|man|mom|dad)\b/i, text) ??
    find(/\b(DOB|date of birth|MRN)\b/i, text);
  if (phi) {
    flags.push({
      rule: 'phi',
      severity: 'blocker',
      title: 'Possible patient information',
      detail: 'Describes a specific patient. Even without a name, age plus situation can identify someone. Remove or make it general.',
      excerpt: phi,
    });
  }

  const guarantee = find(/\b(guarantee[ds]?|cure[ds]?|100% (effective|success)|permanently (fix|end)|will (fix|cure|eliminate) your)\b/i, text);
  if (guarantee) {
    flags.push({
      rule: 'guarantee',
      severity: 'blocker',
      title: 'Promises an outcome',
      detail: 'Outcome guarantees are not allowed in healthcare advertising. Describe what you offer, not what will happen.',
      excerpt: guarantee,
    });
  }

  for (const ins of KNOWN_INSURERS) {
    // "Medi-Cal" is an insurer; ordinary "medical advice" is not a coverage claim.
    const re = new RegExp(`\\b${ins === 'Medi-Cal' ? 'Medi[-\\s]Cal' : ins.replace(/[-\s]/g, '[-\\s]?')}\\b`, 'i');
    const listed = facts.insurances.some((i) => i.toLowerCase().replace(/[-\s]/g, '') === ins.toLowerCase().replace(/[-\s]/g, ''));
    if (!listed && re.test(text)) {
      flags.push({
        rule: `insurance-${ins}`,
        severity: 'blocker',
        title: `Mentions ${ins}, which is not in your Practice Info`,
        detail: `You list ${facts.insurances.join(', ')}. Remove ${ins} or add it to Practice Info first.`,
        excerpt: find(re, text),
      });
    }
  }

  if (!facts.acceptingNewPatients) {
    const acc = find(/\b(accepting|taking|welcoming) new (patients|clients)\b/i, text);
    if (acc) {
      flags.push({
        rule: 'accepting',
        severity: 'blocker',
        title: 'Says you are accepting new patients',
        detail: 'Practice Info says you are not accepting new patients right now.',
        excerpt: acc,
      });
    }
  }

  const licensedNames = facts.licenseStates.map((s) => US_STATES[s]).filter(Boolean);
  for (const [code, name] of Object.entries(US_STATES)) {
    if (facts.licenseStates.includes(code)) continue;
    const re = new RegExp(`\\b${name}\\b`, 'i');
    // Avoid "Washington" false positives on "Washington St" etc. — good enough for a preview.
    if (re.test(text)) {
      flags.push({
        rule: `state-${code}`,
        severity: 'blocker',
        title: `Mentions ${name}, where you are not licensed`,
        detail: `You are licensed in ${licensedNames.join(', ')}. Offering care elsewhere is not allowed.`,
        excerpt: find(re, text),
      });
    }
  }
  const nationwide = find(/\b(nationwide|all 50 states|anywhere in the (US|country))\b/i, text);
  if (nationwide) {
    flags.push({
      rule: 'state-nationwide',
      severity: 'blocker',
      title: 'Offers care nationwide',
      detail: `You are licensed in ${licensedNames.join(', ')} only.`,
      excerpt: nationwide,
    });
  }

  const creds = facts.credentials.join(' ').toUpperCase();
  const credClaims: { re: RegExp; label: string; has: boolean }[] = [
    { re: /\bpsychiatrist\b/i, label: '"psychiatrist"', has: false },
    { re: /\bM\.D\.?(?=\s|,|$)|\bMD\b/, label: '"MD"', has: creds.includes('MD') },
    { re: /\bPh\.?D\b/i, label: '"PhD"', has: creds.includes('PHD') },
    { re: /\bDNP\b/, label: '"DNP"', has: creds.includes('DNP') },
  ];
  for (const c of credClaims) {
    if (!c.has && c.re.test(text)) {
      flags.push({
        rule: `cred-${c.label}`,
        severity: 'blocker',
        title: `Uses the title ${c.label}`,
        detail: `Your credentials are ${facts.credentials.join(', ')}. Use "psychiatric nurse practitioner" instead.`,
        excerpt: find(c.re, text),
      });
    }
  }

  const crisis = /\b(suicid\w*|self[- ]harm|kill (myself|themselves|yourself)|overdose|crisis)\b/i;
  if (crisis.test(text) && !/\b988\b/.test(text)) {
    flags.push({
      rule: 'crisis-988',
      severity: 'blocker',
      title: 'Crisis topic without the 988 line',
      detail: 'Any post about suicide, self-harm or crisis must include: "If you are in crisis, call or text 988."',
      excerpt: find(crisis, text),
    });
  }

  // ---- Warnings (dismiss with a reason, or edit) ----
  const sup = find(/\b(best|#1|number one|top[- ]rated|leading|world[- ]class)\b/i, text);
  if (sup) {
    flags.push({
      rule: 'superlative',
      severity: 'warning',
      title: 'Superlative claim',
      detail: 'Words like "best" or "#1" need proof. Consider a specific, true statement instead.',
      excerpt: sup,
    });
  }

  const advice = /\b(you should (take|stop|start|increase|decrease|switch)|dosage|dose|\d+\s?mg\b|taper(ing)? off)\b/i;
  const disclaimer = /(educational|not medical advice|talk (to|with) your (provider|clinician|doctor|prescriber))/i;
  if (advice.test(text) && !disclaimer.test(text)) {
    flags.push({
      rule: 'advice',
      severity: 'warning',
      title: 'Medical advice without a disclaimer',
      detail: 'Add: "This is educational, not medical advice. Talk with your clinician before changing any medication."',
      excerpt: find(advice, text),
    });
  }

  const med = MEDICATIONS.find((m) => new RegExp(`\\b${m}\\b`, 'i').test(text));
  if (med) {
    flags.push({
      rule: 'medication',
      severity: 'warning',
      title: 'Names a specific medication',
      detail: 'Naming drugs can read as promotion. Keep it general unless the post is clearly educational.',
      excerpt: find(new RegExp(`\\b${med}\\b`, 'i'), text),
    });
  }

  const testimonial =
    find(/["“][^"”]{12,}["”]\s*[-–—]\s*[A-Z][a-z]*/, text) ?? find(/\b(patient|client)s? (say|says|said|review)\b/i, text);
  if (testimonial) {
    flags.push({
      rule: 'testimonial',
      severity: 'warning',
      title: 'Reads like a patient testimonial',
      detail: 'Some state boards restrict testimonials. Only use them with written consent.',
      excerpt: testimonial,
    });
  }

  if (/\bDr\.?\s+[A-Z]/.test(text) && !/(nurse practitioner|PMHNP|DNP)/i.test(text)) {
    flags.push({
      rule: 'dr-title',
      severity: 'warning',
      title: '"Dr." without "nurse practitioner"',
      detail: 'Many states require NPs who use "Dr." to say "nurse practitioner" nearby so patients are not misled.',
      excerpt: find(/\bDr\.?\s+[A-Z]\w*/, text),
    });
  }

  const twin = recent.find((r) => r.id !== item.id && similarity(r.body, item.body) >= 0.55);
  if (twin) {
    flags.push({
      rule: 'similar',
      severity: 'warning',
      title: 'Very similar to a recent post',
      detail: 'Repeating yourself lowers reach. Change the angle or skip this one.',
    });
  }

  const limit = CHANNEL_META[item.channel].limit;
  if (item.body.length > limit) {
    flags.push({
      rule: 'length',
      severity: 'warning',
      title: `Too long for ${CHANNEL_META[item.channel].label}`,
      detail: `${item.body.length.toLocaleString('en-US')} characters. The limit is ${limit.toLocaleString('en-US')}.`,
    });
  }

  return flags;
}

export function openFlags(flags: Flag[], dismissed: Record<string, string>) {
  const blockers = flags.filter((f) => f.severity === 'blocker');
  const warnings = flags.filter((f) => f.severity === 'warning' && !dismissed[f.rule]);
  const dismissedWarnings = flags.filter((f) => f.severity === 'warning' && dismissed[f.rule]);
  return { blockers, warnings, dismissedWarnings, open: blockers.length + warnings.length };
}

// Approve is allowed when: no blockers, every warning handled, attestation ticked.
export function canApprove(flags: Flag[], dismissed: Record<string, string>, attested: boolean) {
  const { blockers, warnings } = openFlags(flags, dismissed);
  if (blockers.length) return { ok: false, reason: `Fix ${blockers.length} blocker${blockers.length > 1 ? 's' : ''} first` };
  if (warnings.length) return { ok: false, reason: `Edit or dismiss ${warnings.length} warning${warnings.length > 1 ? 's' : ''}` };
  if (!attested) return { ok: false, reason: 'Tick the review box' };
  return { ok: true, reason: '' };
}

// Bulk approve only for items with zero flags of any kind.
export function bulkEligible(item: ContentItem, flags: Flag[]) {
  return item.status === 'needs_review' && flags.length === 0;
}

export function backlogState(items: ContentItem[]) {
  const waiting = items.filter((i) => WAITING.includes(i.status)).length;
  return { waiting, paused: waiting > BACKLOG_CAP, cap: BACKLOG_CAP };
}

// ---------------------------------------------------------------------------
// Transitions
// ---------------------------------------------------------------------------

function log(item: ContentItem, actor: string, action: string, at: string, note?: string): AuditEntry[] {
  return [...item.history, { at, actor, action, version: item.version, note }];
}

export function approve(item: ContentItem, facts: PracticeFacts, at: string): ContentItem {
  const by = reviewerLine(facts);
  const next: ContentStatus =
    item.kind === 'article' ? 'scheduled' : item.kind === 'launch_fix' ? 'applied' : 'ready_to_post';
  const approved = { ...item, status: next, approval: { by, at, version: item.version }, pulledBackReason: undefined };
  return { ...approved, history: log(approved, by, 'Approved', at, 'Reviewed and attested') };
}

export function requestChanges(item: ContentItem, facts: PracticeFacts, note: string, at: string): ContentItem {
  const by = reviewerLine(facts);
  const next = { ...item, status: 'changes_requested' as ContentStatus, changeNote: note };
  return { ...next, history: log(next, by, 'Requested changes', at, note) };
}

// Mock AI rewrite: applies the obvious fixes so the preview shows the loop.
export function mockRewrite(item: ContentItem, facts: PracticeFacts, at: string): ContentItem {
  let body = item.body;
  body = body.replace(/\bpsychiatrist\b/gi, 'psychiatric nurse practitioner');
  body = body.replace(/\bthe best\b/gi, (m) => (m[0] === 'T' ? 'A trusted' : 'a trusted'));
  body = body.replace(/\bbest\b/gi, (m) => (m[0] === 'B' ? 'Trusted' : 'trusted'));
  body = body.replace(/\b(guarantee[ds]?|cure[ds]?)\b/gi, 'support');
  const extraIns = KNOWN_INSURERS.filter(
    (ins) => !facts.insurances.some((i) => i.toLowerCase() === ins.toLowerCase()) && new RegExp(`\\b${ins}\\b`, 'i').test(body),
  );
  for (const ins of extraIns) body = body.replace(new RegExp(`\\s*(and|,)?\\s*${ins}\\b`, 'gi'), '');
  if (/\b(suicid\w*|self[- ]harm|crisis)\b/i.test(body) && !/\b988\b/.test(body)) {
    body += '\n\nIf you are in crisis, call or text 988 (Suicide & Crisis Lifeline). You are not alone.';
  }
  if (/\bDr\.?\s+[A-Z]/.test(body) && !/(nurse practitioner|PMHNP)/i.test(body)) {
    body = body.replace(/\bDr\.?\s+([A-Z]\w*)/, `Dr. $1, a psychiatric nurse practitioner (PMHNP-BC),`);
  }
  if (/\b(dose|dosage|mg|you should (take|stop|start))\b/i.test(body) && !/educational/i.test(body)) {
    body += '\n\nThis is educational, not medical advice. Talk with your clinician before changing any medication.';
  }
  const next: ContentItem = {
    ...item,
    body,
    version: item.version + 1,
    status: 'needs_review',
    dismissed: {},
    changeNote: undefined,
  };
  return { ...next, history: log(next, 'AI writer', 'Rewrote draft', at, item.changeNote) };
}

export function reject(item: ContentItem, facts: PracticeFacts, reason: string, at: string): ContentItem {
  const by = reviewerLine(facts);
  const next = { ...item, status: 'rejected' as ContentStatus, rejectReason: reason };
  return { ...next, history: log(next, by, 'Rejected', at, reason) };
}

export function dismissWarning(item: ContentItem, facts: PracticeFacts, rule: string, title: string, reason: string, at: string): ContentItem {
  const next = { ...item, dismissed: { ...item.dismissed, [rule]: reason } };
  return { ...next, history: log(next, reviewerLine(facts), `Dismissed warning: ${title}`, at, reason) };
}

// Editing after approval pulls the item back to review with a new version.
export function editBody(item: ContentItem, facts: PracticeFacts, body: string, at: string): ContentItem {
  if (body === item.body) return item;
  const wasApproved = ['ready_to_post', 'scheduled', 'applied'].includes(item.status);
  const next: ContentItem = {
    ...item,
    body,
    version: item.version + 1,
    status: 'needs_review',
    approval: undefined,
    dismissed: {},
    pulledBackReason: wasApproved ? 'Edited after approval' : item.pulledBackReason,
  };
  return {
    ...next,
    history: log(next, reviewerLine(facts), wasApproved ? 'Edited after approval · back to review' : 'Edited draft', at),
  };
}

export function markPosted(item: ContentItem, facts: PracticeFacts, at: string): ContentItem {
  const next = { ...item, status: 'posted' as ContentStatus, postedAt: at };
  return { ...next, history: log(next, reviewerLine(facts), 'Marked posted', at) };
}

export function publishNow(item: ContentItem, at: string): ContentItem {
  const next = { ...item, status: 'published' as ContentStatus, postedAt: at };
  return { ...next, history: log(next, 'System', 'Published to blog', at) };
}

// Practice Info fact change pulls approved-but-not-yet-public items that
// mention the old value back to review.
export function pullBackForFactChange(items: ContentItem[], oldValue: string, label: string, at: string): ContentItem[] {
  return items.map((i) => {
    if (!['ready_to_post', 'scheduled'].includes(i.status)) return i;
    if (!i.body.includes(oldValue)) return i;
    const next: ContentItem = { ...i, status: 'needs_review', approval: undefined, pulledBackReason: `${label} changed in Practice Info` };
    return { ...next, history: log(next, 'System', 'Pulled back to review', at, `${label} changed`) };
  });
}

// Anything still waiting when its date passes becomes Missed. Fail closed:
// unapproved content is never posted.
export function sweepMissed(items: ContentItem[], nowIso: string): ContentItem[] {
  const now = new Date(nowIso).getTime();
  return items.map((i) => {
    if (!WAITING.includes(i.status)) return i;
    if (i.kind === 'launch_fix') return i; // launch fixes wait as long as needed
    if (new Date(i.scheduledFor).getTime() >= now - 86_400_000) return i;
    const next = { ...i, status: 'missed' as ContentStatus };
    return { ...next, history: log(next, 'System', 'Missed: not approved in time, never posted', nowIso) };
  });
}
