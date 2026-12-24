/**
 * GET /api/jobs/mail-quarterly-run
 * First week of each quarter: propose a MailBatch (up to the plan's cardsPerQuarter) for every
 * Pro member who does not have one yet. Staff approve in Admin → Money → Quarterly runs.
 * Auth: x-jobs-secret. `?dryRun=1` builds the lists without saving; `?userId=` limits to one member.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { proposeQuarterlyBatch } from '@/lib/mail/batches';
import { currentQuarter } from '@/lib/mail/handwrite';

export async function GET(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';
  const onlyUser = url.searchParams.get('userId');
  const quarter = url.searchParams.get('quarter') || currentQuarter();

  const users = await prisma.user.findMany({
    where: { plan: 'pro', ...(onlyUser ? { id: onlyUser } : {}) },
    select: { id: true, email: true },
    take: 200,
  });

  const results = [];
  for (const u of users) {
    const r = await proposeQuarterlyBatch(u.id, { quarter, dryRun });
    results.push({ userId: u.id, email: u.email, created: r.created, reason: r.reason, rows: r.rows.length, fromContacts: r.fromContacts, fromDiscovery: r.fromDiscovery, warnings: r.warnings });
  }
  return NextResponse.json({ ok: true, dryRun, quarter, proMembers: users.length, created: results.filter((r) => r.created).length, results });
}
