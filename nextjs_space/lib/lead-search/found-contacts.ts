/**
 * Found-contact hand-off: everything the lead search discovered about a provider
 * (emails + phones with their ratings) is stored on the contact when it is added,
 * so the reach-out dialog and the email composer can offer those addresses instead
 * of asking the member to retype them.
 *
 * Storage is the existing ContactEnrichmentField table (one row per address):
 *   status 'applied'  = the address currently in use (contact.email / contact.phone)
 *   status 'verified' = found + verified, available to switch to
 *   status 'review'   = found but only "likely"
 *   status 'rejected' = member rejected it or it hard-bounced
 */
import { prisma } from '@/lib/db';

export const FOUND_SOURCE = 'lead_search';

export type EmailTier = 'verified' | 'likely' | 'unverified';

export interface FoundEmailInput { email: string; confidence?: number | null; status?: string | null; label?: string | null; sources?: string[] | null }
export interface FoundPhoneInput { phone: string; confidence?: number | null; label?: string | null; practice?: boolean | null; sources?: string[] | null }

export interface EmailOption {
  id: string;
  email: string;
  tier: EmailTier;
  label: string | null;      // referral | direct | billing | null
  source: string;            // lead_search | user | npi_registry | serper | website
  inUse: boolean;
  bounced: boolean;
}
export interface PhoneOption { id: string; phone: string; tier: EmailTier; label: string | null; inUse: boolean }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GENERIC_LOCAL = /^(info|contact|hello|office|admin|frontdesk|reception|mail|support|help)$/i;

export function tierFromConfidence(confidence?: number | null, status?: string | null): EmailTier {
  if (typeof confidence === 'number') return confidence >= 80 ? 'verified' : confidence >= 60 ? 'likely' : 'unverified';
  if (status === 'guessed') return 'likely';
  if (status === 'verified') return 'verified';
  return 'unverified';
}

export function tierFromStored(confidence: string, _status: string): EmailTier {
  if (confidence === 'high') return 'verified';
  if (confidence === 'medium') return 'likely';
  return 'unverified';
}

const GLUED_TLD = /\.(com|org|net|edu|gov|io)[a-z]+$/i;
const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|aol|icloud|live|msn|comcast|me)\.com$/i;

/**
 * Junk guard: an unverified free-mail address that does not resemble the provider or practice
 * name (e.g. an Instagram hit scraped from a snippet) is dropped instead of being offered.
 */
export function looksLikeJunkEmail(email: string, tier: EmailTier, names: string[]): boolean {
  if (tier !== 'unverified' || !FREE_MAIL.test(email)) return false;
  const local = (email.split('@')[0] ?? '').toLowerCase().replace(/[^a-z]/g, '');
  const tokens = names.flatMap((n) => (n || '').toLowerCase().split(/[^a-z]+/)).filter((t) => t.length >= 3);
  return !tokens.some((t) => local.includes(t));
}

function storedConfidence(tier: EmailTier): 'high' | 'medium' | 'low' {
  return tier === 'verified' ? 'high' : tier === 'likely' ? 'medium' : 'low';
}

/** Higher is better: Verified beats Likely; referral / direct inboxes beat generic ones. */
export function rankEmail(e: { email: string; tier: EmailTier; label?: string | null }, names: string[] = []): number {
  let score = e.tier === 'verified' ? 300 : e.tier === 'likely' ? 200 : 100;
  if (e.label === 'referral') score += 30;
  else if (e.label === 'direct') score += 20;
  else if (e.label === 'billing') score -= 40;
  const local = (e.email.split('@')[0] ?? '').toLowerCase();
  if (!GENERIC_LOCAL.test(local)) score += 5;
  if (OUTREACH_LOCAL.test(local)) score += 25;
  if (isRoleMailbox(e.email)) score -= 80;
  if (names.length && resemblesName(local, names)) score += 40;
  return score;
}

/** Inboxes that exist for something other than clinician outreach (billing, HR, fundraising, ...). Stored as options, never auto-primary. */
const ROLE_LOCAL = /^(feedback|communications|billing|hr|humanresources|human[-_.]?resources|volunteers?|marketing|foundation|auxiliary|recruit(ment|ing)?|physician[-_.]?recruitment|payroll|careers?|jobs|press|media|donate|donations|webmaster|no[-_.]?reply|noreply|privacy|compliance|records|medicalrecords|dentalxrays|radiologyorders|nutritiontherapy|patientrep[a-z-]*|[a-z-]*patientrep[a-z-]*|abuse|security|legal|accounting|accountspayable|ap|ar|vendors?|purchasing|it|helpdesk|support)$/i;
const OUTREACH_LOCAL = /^(refer(rals?|online)?|intake|info|contact|office|frontdesk|front[-_.]?desk|scheduling|appointments?|clinic|admin|administration|reception|newpatients?|providers?|clinical|nurse|md|doctor|care|hello|team)$/i;

export function isRoleMailbox(email: string): boolean {
  return ROLE_LOCAL.test(email.split('@')[0] ?? '');
}

function resemblesName(local: string, names: string[]): boolean {
  const l = local.replace(/[^a-z]/g, '');
  const tokens = names.flatMap((n) => (n || '').toLowerCase().split(/[^a-z]+/)).filter((t) => t.length >= 3 && !/^(the|and|md|do|llc|inc|dr|phd|aprn|crnp|fnp|np|pa|md\.)$/.test(t));
  return tokens.some((t) => l.includes(t));
}

/** Accept the loose shapes the discover cards carry and return clean, de-duplicated lists. */
export interface FoundDetails { emails: Array<FoundEmailInput & { tier: EmailTier }>; phones: Array<FoundPhoneInput & { tier: EmailTier }> }

export function normalizeFound(raw: { emails?: unknown; email?: unknown; emailStatus?: unknown; phones?: unknown; phone?: unknown; phoneConfidence?: unknown }): FoundDetails {
  const emails: Array<FoundEmailInput & { tier: EmailTier }> = [];
  const seen = new Set<string>();
  const pushEmail = (e: FoundEmailInput) => {
    const addr = String(e.email ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(addr) || seen.has(addr)) return;
    if (GLUED_TLD.test(addr)) return; // "info@clinic.comhoursmon" — a scraped address glued to the next word
    if (e.status === 'invalid' || e.status === 'suppressed') return;
    seen.add(addr);
    emails.push({ ...e, email: addr, tier: tierFromConfidence(e.confidence, e.status) });
  };
  if (Array.isArray(raw.emails)) {
    for (const e of raw.emails as unknown[]) {
      if (typeof e === 'string') pushEmail({ email: e });
      else if (e && typeof e === 'object') {
        const o = e as Record<string, unknown>;
        pushEmail({ email: String(o.email ?? ''), confidence: typeof o.confidence === 'number' ? o.confidence : null, status: typeof o.status === 'string' ? o.status : null, label: typeof o.label === 'string' ? o.label : null, sources: Array.isArray(o.sources) ? (o.sources as string[]) : null });
      }
    }
  }
  if (typeof raw.email === 'string') pushEmail({ email: raw.email, status: typeof raw.emailStatus === 'string' ? raw.emailStatus : null });

  const phones: Array<FoundPhoneInput & { tier: EmailTier }> = [];
  const seenP = new Set<string>();
  const pushPhone = (p: FoundPhoneInput) => {
    const digits = String(p.phone ?? '').replace(/\D/g, '');
    if (digits.length < 10 || seenP.has(digits)) return;
    seenP.add(digits);
    phones.push({ ...p, phone: String(p.phone).trim(), tier: tierFromConfidence(p.confidence) });
  };
  if (Array.isArray(raw.phones)) {
    for (const p of raw.phones as unknown[]) {
      if (typeof p === 'string') pushPhone({ phone: p });
      else if (p && typeof p === 'object') {
        const o = p as Record<string, unknown>;
        pushPhone({ phone: String(o.phone ?? ''), confidence: typeof o.confidence === 'number' ? o.confidence : null, label: typeof o.label === 'string' ? o.label : null, practice: Boolean(o.practice), sources: Array.isArray(o.sources) ? (o.sources as string[]) : null });
      }
    }
  }
  if (typeof raw.phone === 'string') pushPhone({ phone: raw.phone, confidence: typeof raw.phoneConfidence === 'number' ? raw.phoneConfidence : null });
  return { emails, phones };
}

/**
 * Persist the found addresses for a freshly created contact and choose the primary
 * email / phone. Returns the chosen values (null when nothing usable was found).
 * Idempotent: re-running upserts the same rows.
 */
export async function storeFoundContactDetails(userId: string, contactId: string, found: FoundDetails, current: { email: string | null; phone: string | null }, context: { names?: string[]; note?: boolean } = {}): Promise<{ email: string | null; phone: string | null; stored: { emails: number; phones: number } }> {
  const names = context.names ?? [];
  const sortedEmails = [...found.emails].filter((e) => !looksLikeJunkEmail(e.email, e.tier, names)).sort((a, b) => rankEmail(b, names) - rankEmail(a, names));
  // A member-typed address wins; an address that came from the search itself yields to the best-ranked found one.
  // Unverified addresses are stored and offered but never chosen automatically.
  const currentEmail = current.email?.trim().toLowerCase() || null;
  const currentIsFound = !!currentEmail && sortedEmails.some((e) => e.email === currentEmail);
  // Role mailboxes (billing, HR, fundraising, ...) are kept as options but never chosen automatically.
  const bestAuto = sortedEmails.find((e) => e.tier !== 'unverified' && !isRoleMailbox(e.email))?.email ?? null;
  const primaryEmail = currentEmail && !currentIsFound ? currentEmail : (bestAuto ?? currentEmail);
  for (const e of sortedEmails) {
    const inUse = e.email === primaryEmail;
    await prisma.contactEnrichmentField.upsert({
      where: { contactId_field_value: { contactId, field: 'email', value: e.email } },
      create: {
        contactId, userId, field: 'email', value: e.email, source: FOUND_SOURCE,
        confidence: storedConfidence(e.tier),
        emailType: GENERIC_LOCAL.test(e.email.split('@')[0] ?? '') ? 'business_general' : 'business_named',
        status: inUse ? 'applied' : e.tier === 'verified' ? 'verified' : 'review',
        evidence: { label: e.label ?? null, sources: e.sources ?? [], confidence: e.confidence ?? null, foundAt: new Date().toISOString() },
      },
      update: inUse ? { status: 'applied' } : {},
    });
  }
  const sortedPhones = [...found.phones].sort((a, b) => (b.practice ? 50 : 0) + (b.confidence ?? 0) - ((a.practice ? 50 : 0) + (a.confidence ?? 0)));
  const primaryPhone = current.phone?.trim() || sortedPhones[0]?.phone || null;
  for (const p of sortedPhones) {
    const inUse = p.phone === primaryPhone;
    await prisma.contactEnrichmentField.upsert({
      where: { contactId_field_value: { contactId, field: 'phone', value: p.phone } },
      create: {
        contactId, userId, field: 'phone', value: p.phone, source: FOUND_SOURCE,
        confidence: storedConfidence(p.tier),
        status: inUse ? 'applied' : p.tier === 'verified' ? 'verified' : 'review',
        evidence: { label: p.label ?? null, practice: Boolean(p.practice), sources: p.sources ?? [], confidence: p.confidence ?? null, foundAt: new Date().toISOString() },
      },
      update: inUse ? { status: 'applied' } : {},
    });
  }
  if (context.note !== false && (sortedEmails.length || sortedPhones.length)) {
    const parts = [
      sortedEmails.length ? `${sortedEmails.length} email${sortedEmails.length === 1 ? '' : 's'} (${sortedEmails.map((e) => `${e.email} · ${e.tier}`).join(', ')})` : null,
      sortedPhones.length ? `${sortedPhones.length} phone${sortedPhones.length === 1 ? '' : 's'} (${sortedPhones.map((p) => p.phone).join(', ')})` : null,
    ].filter(Boolean).join(' and ');
    await prisma.contactActivity.create({
      data: { contactId, type: 'note', description: `Saved from the search card: ${parts}.${primaryEmail ? ` Using ${primaryEmail}.` : ' No address was confident enough to use automatically — pick one when you email.'}`, metadata: { foundContacts: true, emails: sortedEmails.map((e) => ({ email: e.email, tier: e.tier, label: e.label ?? null })), phones: sortedPhones.map((p) => p.phone) } },
    }).catch(() => undefined);
  }
  return { email: primaryEmail, phone: primaryPhone, stored: { emails: sortedEmails.length, phones: sortedPhones.length } };
}

export type EmailOutcome = 'sent' | 'delivered' | 'opened' | 'clicked' | 'replied' | 'bounced' | 'scheduled';
export interface ContactEmailState { lastEmailedAt: string | null; lastEmailStatus: EmailOutcome | null; emailCount: number }

/** Per-contact: every known email/phone option plus the latest email outcome. */
export async function contactHandoffState(contactIds: string[]): Promise<Record<string, { emailOptions: EmailOption[]; phoneOptions: PhoneOption[] } & ContactEmailState>> {
  const out: Record<string, { emailOptions: EmailOption[]; phoneOptions: PhoneOption[] } & ContactEmailState> = {};
  if (!contactIds.length) return out;
  for (const id of contactIds) out[id] = { emailOptions: [], phoneOptions: [], lastEmailedAt: null, lastEmailStatus: null, emailCount: 0 };

  const [fields, emails] = await Promise.all([
    prisma.contactEnrichmentField.findMany({
      where: { contactId: { in: contactIds }, field: { in: ['email', 'phone'] } },
      select: { id: true, contactId: true, field: true, value: true, confidence: true, status: true, source: true, evidence: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.outreachEmail.findMany({
      where: { contactId: { in: contactIds }, isTest: false, status: { notIn: ['skipped', 'failed', 'queued'] } },
      select: { contactId: true, status: true, sentAt: true, scheduledFor: true, bouncedAt: true, repliedAt: true, firstClickAt: true, openedAt: true, deliveredAt: true },
      orderBy: [{ sentAt: 'desc' }],
    }),
  ]);

  for (const f of fields) {
    const bucket = out[f.contactId];
    if (!bucket) continue;
    const ev = f.evidence && typeof f.evidence === 'object' && !Array.isArray(f.evidence) ? (f.evidence as Record<string, unknown>) : {};
    const label = typeof ev.label === 'string' ? ev.label : null;
    const tier = tierFromStored(f.confidence, f.status);
    if (f.field === 'email') {
      bucket.emailOptions.push({ id: f.id, email: f.value, tier, label, source: f.source, inUse: f.status === 'applied', bounced: f.status === 'rejected' && ev.bounce === true });
    } else if (f.field === 'phone') {
      bucket.phoneOptions.push({ id: f.id, phone: f.value, tier, label: ev.practice === true ? 'practice' : label, inUse: f.status === 'applied' });
    }
  }
  // Rejected (non-bounce) options are hidden; bounced ones stay visible so the member sees why we switched.
  for (const id of contactIds) {
    const b = out[id];
    b.emailOptions = b.emailOptions.filter((o) => o.inUse || o.bounced || fields.find((f) => f.id === o.id)?.status !== 'rejected');
    b.emailOptions.sort((a, c) => Number(c.inUse) - Number(a.inUse) || rankEmail(c) - rankEmail(a));
  }

  for (const e of emails) {
    if (!e.contactId) continue;
    const bucket = out[e.contactId];
    if (!bucket) continue;
    const sentLike = Boolean(e.sentAt);
    if (sentLike) bucket.emailCount += 1;
    if (bucket.lastEmailedAt) continue; // already have the latest (ordered desc)
    if (!sentLike && e.status !== 'scheduled') continue;
    const outcome: EmailOutcome = e.bouncedAt || e.status === 'bounced' ? 'bounced'
      : e.repliedAt || e.status === 'replied' ? 'replied'
      : e.firstClickAt || e.status === 'clicked' ? 'clicked'
      : e.openedAt || e.status === 'opened' ? 'opened'
      : e.deliveredAt || e.status === 'delivered' ? 'delivered'
      : sentLike ? 'sent' : 'scheduled';
    bucket.lastEmailedAt = (e.sentAt ?? e.scheduledFor)?.toISOString() ?? null;
    bucket.lastEmailStatus = outcome;
  }
  return out;
}

/**
 * Make `email` the contact's address in use. Known option → mark applied; new address → add a
 * user-entered option. Other options drop back to their found status.
 */
export async function setPrimaryEmail(userId: string, contactId: string, email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const addr = email.trim().toLowerCase();
  if (!EMAIL_RE.test(addr)) return { ok: false, error: 'Enter a valid email address.' };
  const contact = await prisma.referralContact.findFirst({ where: { id: contactId, userId }, select: { id: true, email: true } });
  if (!contact) return { ok: false, error: 'Contact not found.' };
  await prisma.$transaction(async (tx) => {
    await tx.referralContact.update({ where: { id: contactId }, data: { email: addr } });
    const others = await tx.contactEnrichmentField.findMany({ where: { contactId, field: 'email', status: 'applied', value: { not: addr } }, select: { id: true, confidence: true } });
    for (const o of others) {
      await tx.contactEnrichmentField.update({ where: { id: o.id }, data: { status: o.confidence === 'high' ? 'verified' : 'review' } });
    }
    await tx.contactEnrichmentField.upsert({
      where: { contactId_field_value: { contactId, field: 'email', value: addr } },
      create: { contactId, userId, field: 'email', value: addr, source: 'user', confidence: 'high', emailType: 'business_named', status: 'applied', evidence: { enteredBy: 'user', at: new Date().toISOString() } },
      update: { status: 'applied' },
    });
    if (contact.email !== addr) {
      await tx.contactActivity.create({ data: { contactId, type: 'note', description: `Email address set to ${addr}.`, metadata: { field: 'email', previous: contact.email ?? null } } });
    }
  });
  return { ok: true };
}

/**
 * A hard bounce on `email`: retire that address on every contact that uses it and move
 * each one to its next best found address (or clear it). Never throws.
 */
export async function demoteBouncedEmail(email: string, reason: string): Promise<void> {
  const addr = email.trim().toLowerCase();
  if (!EMAIL_RE.test(addr)) return;
  try {
    const contacts = await prisma.referralContact.findMany({ where: { email: { equals: addr, mode: 'insensitive' }, isSample: false }, select: { id: true, userId: true } });
    for (const c of contacts) {
      await prisma.contactEnrichmentField.upsert({
        where: { contactId_field_value: { contactId: c.id, field: 'email', value: addr } },
        create: { contactId: c.id, userId: c.userId, field: 'email', value: addr, source: 'user', confidence: 'low', status: 'rejected', evidence: { bounce: true, reason, at: new Date().toISOString() } },
        update: { status: 'rejected', evidence: { bounce: true, reason, at: new Date().toISOString() } },
      });
      const candidates = await prisma.contactEnrichmentField.findMany({
        where: { contactId: c.id, field: 'email', status: { in: ['verified', 'review'] }, value: { not: addr } },
        select: { id: true, value: true, confidence: true, status: true, evidence: true },
      });
      const ranked = candidates
        .map((f) => ({ ...f, tier: tierFromStored(f.confidence, f.status), label: f.evidence && typeof f.evidence === 'object' && !Array.isArray(f.evidence) ? ((f.evidence as Record<string, unknown>).label as string | null) ?? null : null }))
        .sort((a, b) => rankEmail({ email: b.value, tier: b.tier, label: b.label }) - rankEmail({ email: a.value, tier: a.tier, label: a.label }));
      const next = ranked[0] ?? null;
      await prisma.referralContact.update({ where: { id: c.id }, data: { email: next?.value ?? null } });
      if (next) await prisma.contactEnrichmentField.update({ where: { id: next.id }, data: { status: 'applied' } });
      await prisma.contactActivity.create({
        data: {
          contactId: c.id,
          type: 'note',
          description: next ? `${addr} bounced — switched to ${next.value} (${next.tier}). Resend when ready.` : `${addr} bounced and no other address was found. Add one to reach out again.`,
          metadata: { bounce: true, from: addr, to: next?.value ?? null, reason },
        },
      });
    }
  } catch (err) {
    console.warn('[found-contacts] demoteBouncedEmail failed', err);
  }
}
