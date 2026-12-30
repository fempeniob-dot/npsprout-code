export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { openRequest, refusal, requireMember } from '@/lib/outreach/allow-again-save';

/** POST /api/outreach/allow-again/read { contactId, replyId } : "Read". Returns the email and the ticket saving needs. */
export async function POST(req: NextRequest) {
  try {
    const userId = await requireMember(req);
    const body = await req.json().catch(() => null);
    return NextResponse.json(await openRequest(userId, body?.contactId, body?.replyId), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return refusal(e, 'This did not open. Try again.');
  }
}
