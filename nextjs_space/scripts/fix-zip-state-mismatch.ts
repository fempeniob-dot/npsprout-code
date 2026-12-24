/**
 * NPS-BUG-001 data cleanup — clear ZIP codes that do not belong to the practice's primary state.
 *
 *   cd nextjs_space && yarn tsx --require dotenv/config scripts/fix-zip-state-mismatch.ts [--apply]
 *
 * Default is a dry run: it lists every PracticeProfile row whose zipCode resolves to a different
 * state than the first entry in `states`. With --apply it clears ONLY `zipCode` on those rows and
 * leaves city/state untouched, so the member re-picks a valid ZIP. It never guesses a replacement.
 */
import { prisma } from '../lib/db';
import { lookupZip } from '../lib/us-geo';
import { toStateCode, stateName } from '../lib/us-states';

async function main() {
  const apply = process.argv.includes('--apply');
  const rows = await prisma.practiceProfile.findMany({
    where: { zipCode: { not: null } },
    select: { id: true, userId: true, zipCode: true, states: true, serviceCities: true },
  });

  const mismatched = rows.filter((r) => {
    const primary = (r.states ?? []).map((s) => String(s || '').trim()).filter(Boolean)[0];
    const code = toStateCode(primary || '');
    if (!code || !r.zipCode) return false;
    const found = lookupZip(r.zipCode);
    return !!found && found.state !== code;
  });

  console.log(`Scanned ${rows.length} profile(s) with a ZIP; ${mismatched.length} mismatch(es).`);
  for (const r of mismatched) {
    const primary = (r.states ?? [])[0] || '(none)';
    const found = lookupZip(r.zipCode || '');
    console.log(
      `  profile ${r.id} · user ${r.userId} · states=${primary} · zip=${r.zipCode}` +
        (found ? ` (${found.city}, ${found.state})` : '') +
        ` · expected ${stateName(toStateCode(primary)) || primary}`,
    );
  }

  if (!mismatched.length) return;
  if (!apply) {
    console.log('Dry run — re-run with --apply to clear zipCode on these rows.');
    return;
  }

  const result = await prisma.practiceProfile.updateMany({
    where: { id: { in: mismatched.map((r) => r.id) } },
    data: { zipCode: null },
  });
  console.log(`Cleared zipCode on ${result.count} profile(s). City and state were left untouched.`);
}

main()
  .catch((e) => {
    console.error('Cleanup failed:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
