/**
 * Pattern inference (plan §4.2). When a practice domain carries a clinician's own address
 * (jane.doe@practice.com), the same shape is guessed for the other clinicians linked to that
 * domain (their website, the practice they work at, or another address on the domain).
 * Guesses are hidden LeadFacts (method/sources 'inferred', verification 'inferred',
 * confidence 40): never copied into LeadPoolEntry.emails, never shown to members and never
 * emailed until a mailbox check (lib/coref/verify.ts) says 'safe'.
 */
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, isGuessOnly } from '@/lib/enrichment/confidence';
import { nameTokens } from '@/lib/listings/nap';
import { FREEMAIL, isPerson, ownDomain } from './keys';

const INFERRED_CONFIDENCE = 40;

const PATTERNS: Record<string, (f: string, l: string) => string> = {
  'first.last': (f, l) => `${f}.${l}`,
  flast: (f, l) => `${f[0]}${l}`,
  firstlast: (f, l) => `${f}${l}`,
  'f.last': (f, l) => `${f[0]}.${l}`,
  first_last: (f, l) => `${f}_${l}`,
  'first-last': (f, l) => `${f}-${l}`,
  firstl: (f, l) => `${f}${l[0]}`,
  'last.first': (f, l) => `${l}.${f}`,
  lastf: (f, l) => `${l}${f[0]}`,
  first: (f) => f,
  last: (_f, l) => l,
};
/** One-token shapes (jane@, doe@) also fit solo practices' only inbox: need two clinicians agreeing. */
const WEAK = new Set(['first', 'last']);

function personName(name: string): { f: string; l: string } | null {
  const t = nameTokens(name).map((s) => s.replace(/[^a-z]/g, '')).filter((s) => s.length >= 2);
  return t.length >= 2 ? { f: t[0], l: t[t.length - 1] } : null;
}

function patternOf(local: string, n: { f: string; l: string }): string | null {
  for (const [key, make] of Object.entries(PATTERNS)) if (make(n.f, n.l) === local) return key;
  return null;
}

const domainOf = (email: string) => email.split('@')[1] ?? '';

export interface InferResult { domains: number; patterns: Record<string, number>; candidates: number; inferred: number; collisions: number }

export async function inferPatterns(): Promise<InferResult> {
  const out: InferResult = { domains: 0, patterns: {}, candidates: 0, inferred: 0, collisions: 0 };
  const rows = await prisma.leadPoolEntry.findMany({ select: { id: true, key: true, npi: true, name: true, website: true, worksAtId: true } });
  const facts = await prisma.leadFact.findMany({ where: { field: 'email' }, select: { entityId: true, value: true, verification: true, sources: true, sourceUrl: true } });
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const allEmails = new Set(facts.map((f) => f.value));
  // Observed (not guessed, not blocked) addresses teach patterns; any address on the domain means "already has one".
  const observed = facts.filter((f) => !isGuessOnly(f.sources) && !BLOCKED_EMAIL_STATUS.has(f.verification));
  const emailsOf = new Map<string, typeof facts>();
  for (const f of facts) emailsOf.set(f.entityId, [...(emailsOf.get(f.entityId) ?? []), f]);

  // Domain → rows linked to it.
  const members = new Map<string, Set<string>>();
  const link = (domain: string | null | undefined, id: string) => {
    if (!domain || FREEMAIL.has(domain)) return;
    members.set(domain, (members.get(domain) ?? new Set()).add(id));
  };
  for (const r of rows) {
    link(ownDomain(r.website), r.id);
    const practice = r.worksAtId ? rowById.get(r.worksAtId) : undefined;
    if (practice) link(ownDomain(practice.website), r.id);
  }
  for (const f of observed) link(domainOf(f.value), f.entityId);

  const toCreate: { entityId: string; field: string; value: string; display: string; label: string; method: string; source: string; sourceUrl: string; sources: string[]; confidence: number; verification: string }[] = [];
  for (const [domain, ids] of members) {
    // One entry per clinician (the npi:<n> row when the same NPI sits on several rows).
    const people = new Map<string, { id: string; n: { f: string; l: string } }>();
    for (const id of ids) {
      const r = rowById.get(id);
      if (!r || !isPerson(r)) continue;
      const n = personName(r.name);
      if (!n) continue;
      const prior = people.get(r.npi as string);
      if (!prior || r.key === `npi:${r.npi}`) people.set(r.npi as string, { id: r.id, n });
    }
    if (people.size < 2) continue;
    const domainEmails = observed.filter((f) => domainOf(f.value) === domain);
    const votes = new Map<string, { count: number; sourceUrl: string }>();
    const covered = new Set<string>();
    for (const e of domainEmails) {
      const local = e.value.split('@')[0];
      for (const [npi, p] of people) {
        const key = patternOf(local, p.n);
        if (!key) continue;
        covered.add(npi);
        const v = votes.get(key) ?? { count: 0, sourceUrl: e.sourceUrl };
        v.count++;
        votes.set(key, v);
      }
    }
    const ranked = [...votes.entries()].sort((a, b) => b[1].count - a[1].count);
    const [best, second] = ranked;
    if (!best || (second && second[1].count === best[1].count) || (WEAK.has(best[0]) && best[1].count < 2)) continue;
    out.domains++;
    out.patterns[best[0]] = (out.patterns[best[0]] ?? 0) + 1;
    const guesses = new Map<string, string[]>();
    for (const [npi, p] of people) {
      if (covered.has(npi)) continue;
      if ((emailsOf.get(p.id) ?? []).some((f) => domainOf(f.value) === domain)) continue;
      const value = `${PATTERNS[best[0]](p.n.f, p.n.l)}@${domain}`;
      guesses.set(value, [...(guesses.get(value) ?? []), p.id]);
    }
    for (const [value, owners] of guesses) {
      // Two clinicians producing the same guess, or the address already belongs to someone: skip.
      if (owners.length > 1 || allEmails.has(value)) { out.collisions++; continue; }
      out.candidates++;
      toCreate.push({
        entityId: owners[0], field: 'email', value, display: value, label: 'direct', method: 'inferred', source: 'inferred',
        sourceUrl: best[1].sourceUrl, sources: ['inferred'], confidence: INFERRED_CONFIDENCE, verification: 'inferred',
      });
    }
  }
  for (let i = 0; i < toCreate.length; i += 200) {
    const r = await prisma.leadFact.createMany({ data: toCreate.slice(i, i + 200), skipDuplicates: true });
    out.inferred += r.count;
  }
  return out;
}
