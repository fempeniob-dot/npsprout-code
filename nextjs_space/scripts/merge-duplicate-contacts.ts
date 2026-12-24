/**
 * One-off, idempotent merge of duplicate referral contacts inside ONE member account.
 *
 * Duplicates = non-sample contacts of the same user sharing an NPI (or, when no NPI, a
 * Google place id). The OLDEST row is kept; activities, enrichment fields, outreach
 * emails/replies, mail campaigns and enrichment runs are moved onto it, notes are
 * concatenated, missing scalar fields are filled from the duplicates, then the
 * duplicates are deleted.
 *
 * Run from nextjs_space:
 *   set -a && . ./.env && set +a && node_modules/.bin/tsx scripts/merge-duplicate-contacts.ts --user <userId> [--apply]
 * Without --apply it only prints what WOULD be merged.
 */
import { prisma } from '@/lib/db';

const args = process.argv.slice(2);
const userId = args[args.indexOf('--user') + 1];
const apply = args.includes('--apply');
if (!userId || args.indexOf('--user') < 0) {
  console.error('usage: --user <userId> [--apply]');
  process.exit(1);
}

const FILL_FIELDS = ['email', 'phone', 'practiceName', 'practiceType', 'specialty', 'address', 'city', 'state', 'zipCode', 'website', 'placeId', 'npi', 'rating', 'reviewCount', 'fitScore', 'leadGrade', 'source'] as const;

async function main() {
  const contacts = await prisma.referralContact.findMany({
    where: { userId, isSample: false, OR: [{ npi: { not: null } }, { placeId: { not: null } }] },
    orderBy: { createdAt: 'asc' },
  });
  const groups = new Map<string, typeof contacts>();
  for (const c of contacts) {
    const key = c.npi ? `npi:${c.npi}` : c.placeId ? `place:${c.placeId}` : null;
    if (!key) continue;
    const g = groups.get(key) ?? [];
    g.push(c);
    groups.set(key, g);
  }
  const dupeGroups = [...groups.entries()].filter(([, g]) => g.length > 1);
  if (!dupeGroups.length) {
    console.log(`No duplicate contacts for user ${userId}.`);
    return;
  }
  for (const [key, g] of dupeGroups) {
    const [keep, ...dupes] = g;
    console.log(`\n${key} — ${g.length} rows. KEEP ${keep.id} (${keep.name}, created ${keep.createdAt.toISOString()}, stage ${keep.stage})`);
    for (const d of dupes) console.log(`  DELETE ${d.id} (${d.name}, created ${d.createdAt.toISOString()}, stage ${d.stage}, email ${d.email ?? '—'})`);
    if (!apply) continue;

    await prisma.$transaction(async (tx) => {
      const dupeIds = dupes.map((d) => d.id);
      const fill: Record<string, unknown> = {};
      for (const f of FILL_FIELDS) {
        if (keep[f] == null || keep[f] === '') {
          const src = dupes.find((d) => d[f] != null && d[f] !== '');
          if (src) fill[f] = src[f];
        }
      }
      const notes = [keep.notes, ...dupes.map((d) => d.notes)].filter((n): n is string => Boolean(n && n.trim()));
      if (notes.length > 1) fill.notes = [...new Set(notes)].join('\n\n');
      // Keep the furthest-along stage.
      const order = ['to_contact', 'contacted', 'meeting', 'active', 'referring'];
      const best = g.reduce((acc, c) => (order.indexOf(c.stage) > order.indexOf(acc) ? c.stage : acc), keep.stage);
      if (best !== keep.stage) fill.stage = best;
      const latest = (f: 'lastContactedAt' | 'lastEngagedAt' | 'repliedAt' | 'enrichedAt') => {
        const vals = g.map((c) => c[f]).filter((v): v is Date => v instanceof Date);
        return vals.length ? new Date(Math.max(...vals.map((v) => v.getTime()))) : null;
      };
      for (const f of ['lastContactedAt', 'lastEngagedAt', 'repliedAt', 'enrichedAt'] as const) {
        const v = latest(f);
        if (v && (!keep[f] || keep[f]!.getTime() < v.getTime())) fill[f] = v;
      }

      await tx.contactActivity.updateMany({ where: { contactId: { in: dupeIds } }, data: { contactId: keep.id } });
      await tx.outreachEmail.updateMany({ where: { contactId: { in: dupeIds } }, data: { contactId: keep.id } });
      await tx.outreachReply.updateMany({ where: { contactId: { in: dupeIds } }, data: { contactId: keep.id } });
      await tx.mailCampaign.updateMany({ where: { contactId: { in: dupeIds } }, data: { contactId: keep.id } });
      await tx.enrichmentRun.updateMany({ where: { contactId: { in: dupeIds } }, data: { contactId: keep.id } });
      const fields = await tx.contactEnrichmentField.findMany({ where: { contactId: { in: dupeIds } } });
      for (const f of fields) {
        const exists = await tx.contactEnrichmentField.findFirst({ where: { contactId: keep.id, field: f.field, value: f.value }, select: { id: true } });
        if (exists) await tx.contactEnrichmentField.delete({ where: { id: f.id } });
        else await tx.contactEnrichmentField.update({ where: { id: f.id }, data: { contactId: keep.id } });
      }
      await tx.contactActivity.create({
        data: {
          contactId: keep.id,
          type: 'note',
          description: `Merged ${dupes.length} duplicate ${dupes.length === 1 ? 'card' : 'cards'} into this contact.`,
          metadata: { merge: true, removed: dupeIds },
        },
      });
      if (Object.keys(fill).length) await tx.referralContact.update({ where: { id: keep.id }, data: fill });
      await tx.referralContact.deleteMany({ where: { id: { in: dupeIds }, userId } });
    });
    console.log(`  merged → ${keep.id}`);
  }
  if (!apply) console.log('\nDry run only. Re-run with --apply to merge.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
