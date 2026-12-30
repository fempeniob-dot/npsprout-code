/**
 * Monthly website health reports.
 * Run from the project dir:
 *   cd /home/ubuntu/marketing_app/nextjs_space && yarn tsx --require dotenv/config /home/ubuntu/daemon_scripts/monthly-website-health.ts [--dry-run]
 * For every WebsiteSettings row with published=true, calls runHealthReport(userId, 'scheduled').
 * Members are processed sequentially; failures are logged and skipped. Ends with a one-line summary.
 */
import { prisma } from '../marketing_app/nextjs_space/lib/db';
import { runHealthReport } from '../marketing_app/nextjs_space/lib/website-health-report';

const dryRun = process.argv.includes('--dry-run');

async function main() {
  const sites = await prisma.websiteSettings.findMany({
    where: { published: true },
    select: { id: true, userId: true },
    orderBy: { publishedAt: 'asc' },
  });
  console.log(`[health] ${sites.length} published website(s) found${dryRun ? ' (dry run — no reports written)' : ''}`);

  let ok = 0;
  let failed = 0;
  for (const site of sites) {
    const t0 = Date.now();
    try {
      if (dryRun) {
        console.log(`[health] would run report for user ${site.userId} (settings ${site.id})`);
        ok++;
        continue;
      }
      const report: any = await runHealthReport(site.userId, 'scheduled');
      const score = report?.score ?? report?.report?.score ?? 'n/a';
      console.log(`[health] ok user=${site.userId} score=${score} (${Date.now() - t0}ms)`);
      ok++;
    } catch (err: any) {
      failed++;
      console.error(`[health] FAILED user=${site.userId}: ${err?.message ?? err}`);
    }
  }
  console.log(`SUMMARY: ${ok} member(s) processed, ${failed} failed, ${sites.length} total`);
  await prisma.$disconnect();
  process.exit(failed > 0 && ok === 0 && sites.length > 0 ? 1 : 0);
}

main().catch(async (e) => {
  console.error(`[health] fatal: ${e?.message ?? e}`);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
