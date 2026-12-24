export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { chatnodeStatus } from '@/lib/support/chatnode';

/** Public widget configuration; never returns credentials or agent identifiers. */
export async function GET() {
  return NextResponse.json({ provider: chatnodeStatus().provider }, { headers: { 'Cache-Control': 'no-store' } });
}
