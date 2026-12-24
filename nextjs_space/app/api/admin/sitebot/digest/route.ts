export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { buildDigest } from '@/lib/admin/sitebot/ops';

// Submission digest: what needs a human this week (ready to submit, needs update, missing directories).
export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  return NextResponse.json(await buildDigest(), { headers: { 'Cache-Control': 'no-store' } });
}
