export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { loadGapDataset } from '@/lib/gap-finder/dataset';

/** GET /api/admin/gap-finder — county snapshot, methodology meta and pre-projected map paths. */
export async function GET() {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const data = await loadGapDataset();
  return NextResponse.json(data, { headers: { 'Cache-Control': 'private, max-age=3600' } });
}
