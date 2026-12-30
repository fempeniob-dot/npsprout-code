export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { findRequests, refusal, requireMember, saveRequest } from '@/lib/outreach/allow-again-save';

/** GET /api/outreach/allow-again?contactId= : opt-out date and partner emails since then (name and date only). */
export async function GET(req: NextRequest) {
  try {
    const userId = await requireMember(req);
    return NextResponse.json(await findRequests(userId, new URL(req.url).searchParams.get('contactId')), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return refusal(e, 'This did not load. Try again.');
  }
}

/**
 * POST /api/outreach/allow-again : saves the partner's written request. Sends nothing, restarts nothing.
 * { contactId, replyId, ticket } for an inbox email, or { contactId, text, date: 'YYYY-MM-DD', timeZone }.
 */
export async function POST(req: NextRequest) {
  try {
    const userId = await requireMember(req);
    const body = await req.json().catch(() => null);
    return NextResponse.json(await saveRequest(userId, body && typeof body === 'object' ? body : {}));
  } catch (e) {
    return refusal(e, 'This was not saved. This partner is still blocked. Try again.');
  }
}
