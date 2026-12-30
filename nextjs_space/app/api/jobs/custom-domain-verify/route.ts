/**
 * Scheduled job: re-check DNS for every member domain that is not yet live.
 * Called hourly by the platform scheduler with the `x-jobs-secret` header.
 * requested → verified when both records resolve; verified → requested if they
 * disappear. Connected domains are left alone. `?dryRun=1` probes without writing.
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { noteHourlyRun, probeDomain, runDomainCheck } from '@/lib/custom-domain/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const BATCH = 60;

export async function GET(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const dryRun = new URL(req.url).searchParams.get('dryRun') === '1';
  const rows = await prisma.websiteSettings.findMany({
    where: { customDomain: { not: null }, customDomainStatus: { in: ['requested', 'verified'] } },
    orderBy: { customDomainCheckedAt: { sort: 'asc', nulls: 'first' } },
    take: BATCH,
    select: { id: true, customDomain: true, customDomainStatus: true, customDomainToken: true, customDomainVerifiedAt: true },
  });

  const results: { domain: string; before: string | null; after: string | null; cname: boolean; txt: boolean }[] = [];
  for (const row of rows) {
    try {
      if (dryRun) {
        const c = await probeDomain(row.customDomain!, row.customDomainToken || '');
        results.push({ domain: row.customDomain!, before: row.customDomainStatus, after: row.customDomainStatus, cname: c.cname, txt: c.txt });
      } else {
        const r = await runDomainCheck(row);
        results.push({ domain: row.customDomain!, before: row.customDomainStatus, after: r.status, cname: !!r.check?.cname, txt: !!r.check?.txt });
      }
    } catch (e) {
      console.error('[custom-domain-verify]', row.customDomain, e);
    }
  }
  // A full batch can leave domains out, and then "every hour" would not be true for all of them.
  if (!dryRun && rows.length < BATCH && results.length === rows.length) await noteHourlyRun();
  return NextResponse.json({ ok: true, dryRun, checked: results.length, newlyVerified: results.filter((r) => r.before === 'requested' && r.after === 'verified').length, results });
}
