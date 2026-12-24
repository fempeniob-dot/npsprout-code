/**
 * Quarterly Pro run (§4B.6). A MailBatch is proposed by the job, approved by staff in
 * Admin → Money, then approved by the member, who submits it through /api/mail/send.
 *
 * Status flow: proposed → admin_approved → member_approved → sent | skipped | declined
 */
import { prisma } from '@/lib/db';
import { discoverPartners } from '@/lib/referrals/discover';
import { getPlanLimits } from '@/lib/plan-limits';
import { hasMailingAddress } from '@/lib/postcards';
import { currentQuarter } from '@/lib/mail/handwrite';
import { autoEnrichNewContacts } from '@/lib/enrichment/queue';

export const BATCH_STATUSES = ['proposed', 'admin_approved', 'member_approved', 'sent', 'skipped', 'declined'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface BatchRow {
  contactId: string | null;
  key: string;
  name: string;
  practiceName: string | null;
  specialty: string | null;
  partnerType: string | null;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string | null;
  npi: string | null;
  fitScore: number;
  source: 'contact' | 'discovered';
}

export interface ProposeResult {
  userId: string;
  quarter: string;
  created: boolean;
  reason?: string;
  rows: BatchRow[];
  fromContacts: number;
  fromDiscovery: number;
  warnings: string[];
}

/** Build (and unless dryRun, persist) the proposed quarterly list for one Pro member. */
export async function proposeQuarterlyBatch(userId: string, opts: { quarter?: string; dryRun?: boolean; fetchImpl?: typeof fetch } = {}): Promise<ProposeResult> {
  const quarter = opts.quarter ?? currentQuarter();
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { practiceProfile: true } });
  const base: ProposeResult = { userId, quarter, created: false, rows: [], fromContacts: 0, fromDiscovery: 0, warnings: [] };
  if (!user) return { ...base, reason: 'user not found' };
  const quota = getPlanLimits(user.plan).cardsPerQuarter;
  if (quota <= 0) return { ...base, reason: `plan ${user.plan} has no quarterly cards` };

  const existing = await prisma.mailBatch.findFirst({ where: { userId, quarter } });
  if (existing) return { ...base, reason: `batch already exists (${existing.status})` };

  const zip = user.practiceProfile?.officeZip || user.practiceProfile?.zipCode || '';
  if (!zip) return { ...base, reason: 'no practice ZIP on profile' };

  // 1. Existing CRM contacts not yet contacted, with a full address, best fit first.
  const contacts = await prisma.referralContact.findMany({
    where: { userId, stage: 'to_contact', addressStatus: { not: 'undeliverable' } },
    orderBy: [{ fitScore: 'desc' }, { createdAt: 'asc' }],
    take: 200,
  });
  const rows: BatchRow[] = contacts.filter(hasMailingAddress).slice(0, quota).map((c) => ({
    contactId: c.id,
    key: `contact:${c.id}`,
    name: c.name,
    practiceName: c.practiceName,
    specialty: c.specialty,
    partnerType: c.practiceType,
    address: c.address!,
    city: c.city!,
    state: c.state!,
    zip: c.zipCode!,
    phone: c.phone,
    npi: c.npi,
    fitScore: c.fitScore ?? 50,
    source: 'contact' as const,
  }));
  const fromContacts = rows.length;

  // 2. Fill the remainder from real discovery (NPI registry + Google Places).
  const warnings: string[] = [];
  if (rows.length < quota) {
    const all = await prisma.referralContact.findMany({ where: { userId }, select: { name: true, phone: true, npi: true } });
    try {
      const res = await discoverPartners({
        zipCode: zip,
        state: user.practiceProfile?.states?.[0],
        specialties: user.practiceProfile?.specialties ?? [],
        existing: {
          names: all.map((c) => c.name),
          phones: all.map((c) => c.phone).filter((p): p is string => Boolean(p)),
          npis: all.map((c) => c.npi).filter((n): n is string => Boolean(n)),
        },
        limit: (quota - rows.length) * 2,
        fetchImpl: opts.fetchImpl,
      });
      warnings.push(...res.stats.warnings);
      for (const p of res.providers) {
        if (rows.length >= quota) break;
        if (!p.address || !p.city || !p.state || !p.zip) continue;
        rows.push({
          contactId: null,
          key: p.key,
          name: p.name,
          practiceName: null,
          specialty: p.specialty,
          partnerType: p.partnerType,
          address: p.address,
          city: p.city,
          state: p.state,
          zip: p.zip,
          phone: p.phone || null,
          npi: p.npi,
          fitScore: p.fitScore,
          source: 'discovered',
        });
      }
    } catch (e) {
      warnings.push(`discovery failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const result: ProposeResult = { ...base, rows, fromContacts, fromDiscovery: rows.length - fromContacts, warnings };
  if (rows.length === 0) return { ...result, reason: 'no candidates with a mailing address' };
  if (opts.dryRun) return result;

  await prisma.mailBatch.create({
    data: { userId, quarter, status: 'proposed', listSnapshot: rows as unknown as object[], creditsEstimate: 0 },
  });
  return { ...result, created: true };
}

/** On member approval, make sure every row is a real contact; returns contact ids in list order. */
export async function materializeBatchContacts(userId: string, rows: BatchRow[]): Promise<{ contactIds: string[]; rows: BatchRow[] }> {
  const out: BatchRow[] = [];
  const createdIds: string[] = [];
  for (const r of rows) {
    if (r.contactId) {
      out.push(r);
      continue;
    }
    const created = await prisma.referralContact.create({
      data: {
        userId,
        name: r.name,
        practiceName: r.practiceName,
        specialty: r.specialty,
        practiceType: r.partnerType,
        address: r.address,
        city: r.city,
        state: r.state,
        zipCode: r.zip,
        phone: r.phone,
        npi: r.npi,
        fitScore: Math.round(r.fitScore),
        stage: 'to_contact',
        notes: 'Added from the quarterly handwritten-introduction run',
      },
      select: { id: true },
    });
    out.push({ ...r, contactId: created.id });
    createdIds.push(created.id);
  }
  await autoEnrichNewContacts(userId, createdIds);
  return { contactIds: out.map((r) => r.contactId!), rows: out };
}
