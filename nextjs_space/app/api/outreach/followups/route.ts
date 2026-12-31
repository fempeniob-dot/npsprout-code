export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireSender } from '@/lib/outreach/session';
import { publicBaseUrl } from '@/lib/outreach/send';
import { listFollowups, markFollowupSeen } from '@/lib/outreach/followups';
import { fail, readReview, requireOwnSession, respond } from '@/lib/outreach/followup-review';

const signedOut = (response: Response) => (response.status === 404 ? fail(404, 'no_account', 'User not found') : fail(401, 'signed_out', 'Unauthorized'));

/**
 * GET /api/outreach/followups[?runId=|?contactId=] → { runs } for the signed-in member. Stop, pause and resume use sequences/runs/[id].
 * GET /api/outreach/followups?messageId= → { status, runId?, preview } of one review. The text and dates are the saved ones; what still has to be set up is today's.
 */
export async function GET(req: NextRequest) {
  return respond('reading follow-ups', 'Your follow-ups could not be loaded, so please try again.', async () => {
    const q = new URL(req.url).searchParams;
    const messageId = q.get('messageId');
    if (messageId) return readReview(await requireOwnSession(req), messageId, publicBaseUrl(req));
    const { user, response } = await requireSender();
    if (!user) return signedOut(response);
    return NextResponse.json({ runs: await listFollowups(user, { runId: q.get('runId') || undefined, contactId: q.get('contactId') || undefined, baseUrl: publicBaseUrl(req) }) });
  });
}

/** POST /api/outreach/followups { runId, action: 'seen' } closes the message about a reply or an opt-out. */
export async function POST(req: NextRequest) {
  return respond('closing a message', 'This could not be saved, so please try again.', async () => {
    const { user, response } = await requireSender();
    if (!user) return signedOut(response);
    const b = await req.json().catch(() => null);
    if (b?.action !== 'seen' || typeof b.runId !== 'string') return fail(400, 'bad_input', 'Unknown action.');
    return (await markFollowupSeen(user.id, b.runId)) ? NextResponse.json({ ok: true }) : fail(404, 'not_found', 'Not found.');
  });
}
