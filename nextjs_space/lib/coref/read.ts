/**
 * Read side of the identity graph (plan §3.3). Before the member view is trimmed, each
 * Discover result picks up the contacts its coreferent rows carry (the same practice
 * seen under another key) and the numbers of the practice a clinician works at, with
 * labels (front desk, NPI-registered, switchboard, referral inbox, …).
 */
import type { LeadFact } from '@prisma/client';
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, isGuessOnly, LIKELY_MIN, SHOW_MIN, phoneConfidence, scoreProviderContacts } from '@/lib/enrichment/confidence';
import type { EmailEvidence } from '@/lib/lead-generation/core';
import { normalizePhone } from '@/lib/listings/nap';
import { mergeEmails, type DiscoveredProvider, type PhoneFact } from '@/lib/referrals/discover';

const MAX_PHONES = 8;
const EMAIL_STATUS = new Set<string>(['unchecked', 'safe', 'risky', 'invalid', 'unknown', 'suppressed']);
const SPECIFIC_EMAIL_LABEL = new Set(['referral', 'billing', 'direct']);
const NOT_PRIMARY = new Set(['switchboard', 'directory_forwarding']);

type Fact = Pick<LeadFact, 'entityId' | 'field' | 'value' | 'display' | 'label' | 'confidence' | 'sources' | 'verification' | 'sourceUrl' | 'method'>;

export interface GraphAttachStats { grouped: number; emailsAdded: number; phonesFilled: number; practiceLines: number }

const rootOf = (r: { id: string; canonicalId: string | null }) => r.canonicalId ?? r.id;
/** Blocked addresses (bounced, invalid, no mail route, …) and unconfirmed pattern guesses never reach members. */
const hiddenEmailFact = (f: Fact) => BLOCKED_EMAIL_STATUS.has(f.verification) || (isGuessOnly(f.sources) && f.verification !== 'safe');

export async function attachGraphFacts(providers: DiscoveredProvider[]): Promise<GraphAttachStats> {
  const stats: GraphAttachStats = { grouped: 0, emailsAdded: 0, phonesFilled: 0, practiceLines: 0 };
  if (!providers.length) return stats;
  const rows = await prisma.leadPoolEntry.findMany({
    where: { key: { in: providers.map((p) => p.key) } },
    select: { id: true, key: true, canonicalId: true, worksAtId: true },
  });
  if (!rows.length) return stats;
  const practiceIds = [...new Set(rows.map((r) => r.worksAtId).filter((id): id is string => Boolean(id)))];
  const practices = practiceIds.length
    ? await prisma.leadPoolEntry.findMany({ where: { id: { in: practiceIds } }, select: { id: true, canonicalId: true } })
    : [];
  const practiceRoot = new Map(practices.map((p) => [p.id, rootOf(p)]));
  const roots = [...new Set([...rows.map(rootOf), ...practiceRoot.values()])];
  const members = await prisma.leadPoolEntry.findMany({
    where: { OR: [{ id: { in: roots } }, { canonicalId: { in: roots } }] },
    select: { id: true, canonicalId: true },
  });
  const group = new Map<string, string[]>();
  for (const m of members) group.set(rootOf(m), [...(group.get(rootOf(m)) ?? []), m.id]);
  const facts: Fact[] = await prisma.leadFact.findMany({
    where: { entityId: { in: members.map((m) => m.id) }, field: { in: ['email', 'phone'] } },
    select: { entityId: true, field: true, value: true, display: true, label: true, confidence: true, sources: true, verification: true, sourceUrl: true, method: true },
  });
  if (!facts.length) return stats;
  const byEntity = new Map<string, Fact[]>();
  for (const f of facts) byEntity.set(f.entityId, [...(byEntity.get(f.entityId) ?? []), f]);
  const factsOfRoot = (root: string) => (group.get(root) ?? [root]).flatMap((id) => byEntity.get(id) ?? []);
  const rowByKey = new Map(rows.map((r) => [r.key, r]));

  for (const p of providers) {
    const row = rowByKey.get(p.key);
    if (!row) continue;
    const root = rootOf(row);
    if ((group.get(root)?.length ?? 1) > 1) stats.grouped++;
    const own = factsOfRoot(root);
    const pRoot = row.worksAtId ? practiceRoot.get(row.worksAtId) : undefined;
    const practice = pRoot && pRoot !== root ? factsOfRoot(pRoot) : [];

    // Emails of the same entity (the practice's own inboxes stay on the practice card).
    const graphEmails: EmailEvidence[] = own
      .filter((f) => f.field === 'email' && !hiddenEmailFact(f))
      .map((f) => ({
        email: f.value, sourceUrl: f.sourceUrl, checkedAt: null, reason: null,
        status: (EMAIL_STATUS.has(f.verification) ? f.verification : 'unchecked') as EmailEvidence['status'],
        ...(f.method ? { via: f.method } : {}), ...(f.sources.length ? { sources: f.sources } : {}),
      }));
    const before = p.emails.length;
    // The graph's verification outranks the row's copy: a blocked verdict on any fact wins.
    const verdict = new Map<string, string>();
    for (const f of own) if (f.field === 'email' && !BLOCKED_EMAIL_STATUS.has(verdict.get(f.value) ?? '')) verdict.set(f.value, f.verification);
    p.emails = mergeEmails(p.emails ?? [], graphEmails).filter((e) => !BLOCKED_EMAIL_STATUS.has(verdict.get(e.email.toLowerCase()) ?? ''));
    stats.emailsAdded += Math.max(0, p.emails.length - before);
    const emailLabel = new Map(own.filter((f) => f.field === 'email').map((f) => [f.value, f.label]));
    p.emails = p.emails.map((e) => {
      const k = e.email.toLowerCase();
      const label = emailLabel.get(k);
      const v = verdict.get(k);
      const status = e.status === 'unchecked' && (v === 'safe' || v === 'risky') ? (v as EmailEvidence['status']) : e.status;
      return { ...e, status, ...(label && SPECIFIC_EMAIL_LABEL.has(label) ? { label } : {}) };
    });

    // Phones keyed by E.164; the same number seen on several rows unions its sources.
    const phones = new Map<string, PhoneFact>();
    // Numbers two or more members rejected never reach the member view.
    const rejectedPhones = new Set([...own, ...practice].filter((f) => f.field === 'phone' && f.verification === 'rejected').map((f) => f.value));
    const add = (f: Fact, fromPractice: boolean) => {
      if (rejectedPhones.has(f.value)) return;
      const prior = phones.get(f.value);
      if (!prior) {
        phones.set(f.value, { phone: f.display || f.value, label: f.label, confidence: f.confidence, sources: [...f.sources], ...(fromPractice ? { practice: true } : {}) });
        return;
      }
      prior.sources = [...new Set([...prior.sources, ...f.sources])];
      prior.confidence = Math.max(prior.confidence, f.confidence, phoneConfidence(prior.sources));
      if (f.label === 'switchboard' || (prior.label === 'general' && f.label !== 'general')) prior.label = f.label;
    };
    own.filter((f) => f.field === 'phone').forEach((f) => add(f, false));
    const ownPhones = new Set(phones.keys());
    practice.filter((f) => f.field === 'phone' && !ownPhones.has(f.value)).forEach((f) => add(f, true));

    let main = normalizePhone(p.phone);
    if (main && rejectedPhones.has(main)) {
      p.phone = '';
      p.phoneSources = [];
      main = null;
    }
    const known = main ? phones.get(main) : undefined;
    if (known) {
      p.phoneSources = [...new Set([...(p.phoneSources ?? []), ...known.sources])];
    } else if (!main) {
      const best = [...phones.values()]
        .filter((f) => !f.practice && f.confidence >= LIKELY_MIN && !NOT_PRIMARY.has(f.label))
        .sort((a, b) => b.confidence - a.confidence)[0];
      if (best) { p.phone = best.phone; p.phoneSources = best.sources; stats.phonesFilled++; }
    }
    // Re-score with the unioned sources (more independent sightings → higher confidence).
    scoreProviderContacts(p);

    const mainNow = normalizePhone(p.phone);
    const list: PhoneFact[] = [];
    for (const [value, f] of phones) {
      const isMain = value === mainNow;
      const confidence = isMain ? (p.phoneConfidence ?? f.confidence) : f.confidence;
      if (confidence < SHOW_MIN) continue;
      list.push({ ...f, confidence, ...(isMain ? { main: true, sources: p.phoneSources ?? f.sources } : {}) });
    }
    list.sort((a, b) => Number(Boolean(b.main)) - Number(Boolean(a.main)) || Number(Boolean(a.practice)) - Number(Boolean(b.practice)) || b.confidence - a.confidence);
    const shown = list.slice(0, MAX_PHONES);
    if (shown.some((f) => f.practice)) stats.practiceLines++;
    if (shown.length) p.phoneFacts = shown;
  }
  return stats;
}
