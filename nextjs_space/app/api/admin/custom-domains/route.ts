export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { runDomainCheck } from '@/lib/custom-domain/server';

const SELECT = {
  id: true, slug: true, published: true, customDomain: true, customDomainStatus: true, customDomainRequestedAt: true,
  customDomainToken: true, customDomainCheckedAt: true, customDomainVerifiedAt: true, customDomainCheck: true,
  user: { select: { email: true, name: true, plan: true } },
} as const;

export async function GET() {
  const a = await requireAdmin();
  if (a.response) return a.response;
  const rows = await prisma.websiteSettings.findMany({
    where: { customDomain: { not: null } },
    orderBy: [{ customDomainVerifiedAt: { sort: 'desc', nulls: 'last' } }, { customDomainRequestedAt: 'desc' }],
    take: 300,
    select: SELECT,
  });
  return NextResponse.json({ items: rows });
}

/** actions: check (probe now) | activate (verified → connected, after the hostname is added at the host) | deactivate */
export async function POST(req: NextRequest) {
  const a = await requireAdmin();
  if (a.response) return a.response;
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '');
  const action = String(body?.action || '');
  const row = await prisma.websiteSettings.findUnique({ where: { id }, select: SELECT });
  if (!row?.customDomain) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  if (action === 'check') {
    await runDomainCheck(row);
  } else if (action === 'activate') {
    if (row.customDomainStatus !== 'verified') return NextResponse.json({ error: 'Records must verify before activation.' }, { status: 400 });
    await prisma.websiteSettings.update({ where: { id }, data: { customDomainStatus: 'connected' } });
  } else if (action === 'deactivate') {
    await prisma.websiteSettings.update({ where: { id }, data: { customDomainStatus: 'verified' } });
  } else {
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }
  const fresh = await prisma.websiteSettings.findUnique({ where: { id }, select: SELECT });
  return NextResponse.json({ item: fresh });
}
