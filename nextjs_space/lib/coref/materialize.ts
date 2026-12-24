/**
 * Materializer (plan §3.3): every row in a coreferent group gets the group's best
 * values in its flat columns — but only where the row is blank. Emails are unioned
 * atomically in SQL so a concurrent pool write is never lost. Nothing is overwritten.
 */
import { prisma } from '@/lib/db';
import { BLOCKED_EMAIL_STATUS, isGuessOnly, LIKELY_MIN } from '@/lib/enrichment/confidence';
import { normalizePhone } from '@/lib/listings/nap';
import type { CorefRow } from './keys';

const NOT_PRIMARY = new Set(['switchboard', 'directory_forwarding']);
/** Statuses the row's email JSON understands (mx_ok etc. live only on facts). */
const ROW_STATUS = new Set(['unchecked', 'safe', 'risky', 'unknown']);

export async function materializeGroups(groups: Map<string, CorefRow[]>): Promise<number> {
  const multi = [...groups.values()].filter((g) => g.length > 1);
  if (!multi.length) return 0;
  const ids = multi.flat().map((r) => r.id);
  const facts = await prisma.leadFact.findMany({ where: { entityId: { in: ids }, field: { in: ['email', 'phone', 'website'] } } });
  const byEntity = new Map<string, typeof facts>();
  for (const f of facts) byEntity.set(f.entityId, [...(byEntity.get(f.entityId) ?? []), f]);
  let filled = 0;
  for (const group of multi) {
    const gf = group.flatMap((r) => byEntity.get(r.id) ?? []);
    const best = (field: string, ok: (f: (typeof facts)[number]) => boolean) =>
      gf.filter((f) => f.field === field && ok(f)).sort((a, b) => b.confidence - a.confidence || b.observations - a.observations)[0];
    const phone = best('phone', (f) => f.confidence >= LIKELY_MIN && !NOT_PRIMARY.has(f.label));
    const site = best('website', (f) => Boolean(f.display));
    const emails = new Map<string, (typeof facts)[number]>();
    // Blocked addresses and pattern guesses (even mailbox-confirmed ones) are never copied into rows.
    for (const f of gf) if (f.field === 'email' && !BLOCKED_EMAIL_STATUS.has(f.verification) && !isGuessOnly(f.sources) && !emails.has(f.value)) emails.set(f.value, f);
    const evidence = JSON.stringify(
      [...emails.values()].map((f) => ({
        email: f.value, sourceUrl: f.sourceUrl, status: ROW_STATUS.has(f.verification) ? f.verification : 'unchecked', checkedAt: null, reason: null,
        ...(f.method ? { via: f.method } : {}), ...(f.sources.length ? { sources: f.sources } : {}),
      })),
    );
    for (const r of group) {
      if (phone && !normalizePhone(r.phone)) {
        const patch = JSON.stringify({ phoneSources: phone.sources });
        filled += await prisma.$executeRaw`UPDATE "LeadPoolEntry" SET phone = ${phone.display}, enrichment = COALESCE(enrichment, '{}'::jsonb) || ${patch}::jsonb, "updatedAt" = now() WHERE id = ${r.id} AND phone = ''`;
      }
      if (site && !r.website) {
        filled += (await prisma.leadPoolEntry.updateMany({ where: { id: r.id, website: null }, data: { website: site.display } })).count;
      }
      if (emails.size) {
        filled += await prisma.$executeRaw`
          UPDATE "LeadPoolEntry" SET emails = COALESCE(emails, '[]'::jsonb) || add.items, "updatedAt" = now()
          FROM (
            SELECT COALESCE(jsonb_agg(x), '[]'::jsonb) AS items FROM jsonb_array_elements(${evidence}::jsonb) x
            WHERE NOT EXISTS (
              SELECT 1 FROM "LeadPoolEntry" cur, jsonb_array_elements(COALESCE(cur.emails, '[]'::jsonb)) y
              WHERE cur.id = ${r.id} AND lower(y->>'email') = lower(x->>'email')
            )
          ) add
          WHERE id = ${r.id} AND jsonb_array_length(add.items) > 0`;
      }
    }
  }
  return filled;
}
