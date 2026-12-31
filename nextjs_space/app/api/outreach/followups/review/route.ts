export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { prepareReview, requireOwnSession, respond } from '@/lib/outreach/followup-review';

/**
 * POST /api/outreach/followups/review → { messageId, status, preview } for one named partner.
 * Body: { source: 'picker', contactId, sequenceId, requestId }, the same with 'contact' or 'coach' and initialEmailId, or
 * { source: 'remaining', fromRunId, requestId }. It starts nothing: only an approval in ai-team/actions/confirm does.
 */
export async function POST(request: NextRequest) {
  return respond('preparing a review', 'The follow-ups could not be prepared, so please try again. Nothing was scheduled.', async () => {
    const userId = await requireOwnSession(request);
    return prepareReview(userId, request, await request.json().catch(() => null));
  });
}
