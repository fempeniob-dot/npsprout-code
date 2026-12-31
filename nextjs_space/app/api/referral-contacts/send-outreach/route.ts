export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { deliveryNow, readReceipt, requireOwnSession, respond, sendFirstEmail } from '@/lib/outreach/followup-review';

/**
 * GET /api/referral-contacts/send-outreach → { sandbox, deliveryTo }. deliveryTo is the member's own inbox in test mode,
 * and null otherwise, because the email then goes to the partner address in the form.
 * GET ?requestId= → what happened to that request. status 'queued' means that it is not known whether the email was sent.
 */
export async function GET(request: NextRequest) {
  return respond('reading a first email', 'This could not be loaded, so please try again.', async () => {
    const userId = await requireOwnSession(request);
    const requestId = new URL(request.url).searchParams.get('requestId');
    if (requestId !== null) return readReceipt(userId, requestId);
    const { sandbox, deliveryTo } = await deliveryNow(userId);
    return NextResponse.json({ sandbox, deliveryTo });
  });
}

/**
 * Sends one email from the contact sheet or the coach dialog, at most once for each requestId, and only to the address
 * the member was shown. It never approves or starts follow-ups.
 * Body: { contactId, recipientEmail, subject, message, format?, requestId, expectedSavedEmail, expectedDeliveryTo, expectedSandbox, reviewAfter }
 */
export async function POST(request: NextRequest) {
  return respond('sending a first email', 'Something went wrong. Check the result before you try again.', async () => {
    const userId = await requireOwnSession(request);
    return sendFirstEmail(userId, request, await request.json().catch(() => null));
  });
}
