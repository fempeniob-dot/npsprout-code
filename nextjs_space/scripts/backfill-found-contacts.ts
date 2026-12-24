/**
 * Idempotent backfill: referral contacts saved from the search card WITHOUT an email
 * get the addresses / numbers that the lead pool (LeadPoolEntry + identity graph)
 * already knows for the same NPI or Google place, stored as options. Verified /
 * Likely addresses become the primary email; Unverified ones are stored and
 * offered but never auto-selected.
 *
 * Run from nextjs_space:
 *   set -a && . ./.env && set +a && node_modules/.bin/tsx scripts/backfill-found-contacts.ts [--user <userId>] [--apply]
 */
import { prisma } from '@/lib/db';
import { attachGraphFacts } from '@/lib/coref/read';
import { normalizeFound, storeFoundContactDetails } from '@/lib/lead-search/found-contacts';
import type { DiscoveredProvider } from '@/lib/referrals/discover';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const userArg = args.indexOf('--user') >= 0 ? args[args.indexOf('--user') + 1] : null;

async function main() {
  const contacts = await prisma.referralContact.findMany({
    where: {
      isSample: false,
      email: null,
      OR: [{ npi: { not: null } }, { placeId: { not: null } }],
      ...(userArg ? { userId: userArg } : {}),
    },
    select: { id: true, userId: true, name: true, practiceName: true, npi: true, placeId: true, email: true, phone: true },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`${contacts.length} contact(s) without an email${userArg ? ` for user ${userArg}` : ''}.`);
  let updated = 0;
  for (const c of contacts) {
    const entry = await prisma.leadPoolEntry.findFirst({
      where: c.npi ? { npi: c.npi } : { placeId: c.placeId! },
      select: { key: true, npi: true, placeId: true, name: true, phone: true, emails: true },
    });
    if (!entry) {
      console.log(`- ${c.name} (${c.id}): no pool entry`);
      continue;
    }
    const provider = {
      key: entry.key,
      name: entry.name,
      npi: entry.npi,
      placeId: entry.placeId,
      specialty: '',
      partnerType: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      phone: entry.phone,
      website: '',
      rating: null,
      reviewCount: null,
      emails: Array.isArray(entry.emails) ? (entry.emails as DiscoveredProvider['emails']) : [],
      sources: [],
      fitScore: 0,
      fit: { taxonomy: 0, distance: 0, completeness: 0 },
      phoneFacts: [],
    } as unknown as DiscoveredProvider;
    await attachGraphFacts([provider]);
    const found = normalizeFound({
      emails: provider.emails,
      phones: (provider.phoneFacts ?? []).map((p) => ({ phone: p.phone, confidence: p.confidence, label: p.label, practice: p.practice, sources: p.sources })),
      phone: provider.phone || undefined,
      phoneConfidence: provider.phoneConfidence,
    });
    const summary = `${found.emails.map((e) => `${e.email} [${e.tier}]`).join(', ') || 'no emails'}; ${found.phones.map((p) => `${p.phone} [${p.tier}]`).join(', ') || 'no phones'}`;
    if (!found.emails.length && !found.phones.length) {
      console.log(`- ${c.name} (${c.id}): pool has nothing usable`);
      continue;
    }
    if (!apply) {
      console.log(`- ${c.name} (${c.id}): would store ${summary}`);
      continue;
    }
    const picked = await storeFoundContactDetails(c.userId, c.id, found, { email: c.email, phone: c.phone }, { names: [c.name, c.practiceName ?? ''] });
    const data: { email?: string | null; phone?: string | null } = {};
    if (picked.email && picked.email !== c.email) data.email = picked.email;
    if (picked.phone && picked.phone !== c.phone) data.phone = picked.phone;
    if (Object.keys(data).length) await prisma.referralContact.update({ where: { id: c.id }, data });
    updated += 1;
    console.log(`- ${c.name} (${c.id}): stored ${picked.stored.emails} email(s), ${picked.stored.phones} phone(s); primary email ${picked.email ?? '—'}, phone ${picked.phone ?? '—'} — ${summary}`);
  }
  console.log(apply ? `\nUpdated ${updated} contact(s).` : '\nDry run only. Re-run with --apply.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
