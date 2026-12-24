export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { getReviewProvider } from '@/lib/integrations/reviews';
import { validateReviewRequest } from '@/lib/compliance/hipaa';

/**
 * POST /api/reviews/generate-request
 * Generate a HIPAA-compliant review request message.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { recipientFirstName, channel = 'sms' } = await req.json();

    if (!recipientFirstName) {
      return NextResponse.json({ error: 'Recipient first name is required' }, { status: 400 });
    }

    const profile = user.practiceProfile;
    const placeId = profile?.googlePlaceId;

    if (!placeId) {
      return NextResponse.json({
        error: 'Google Place ID not configured. Add it in Settings to enable review requests.',
      }, { status: 400 });
    }

    const reviewProvider = getReviewProvider('google');
    const reviewLink = reviewProvider.generateReviewLink(placeId);
    const message = reviewProvider.generateRequestMessage({
      recipientFirstName,
      practiceName: profile?.practiceName || user.name || 'our practice',
      reviewLink: reviewLink.url,
      channel,
    });

    // Run HIPAA compliance check
    const compliance = validateReviewRequest(message);

    await recordEvent(user.id, ACTIVATION_EVENTS.REVIEW_REQUEST_SENT, { channel });

    return NextResponse.json({
      message,
      reviewLink: reviewLink.url,
      compliance,
      channel,
    });
  } catch (error) {
    console.error('[Review Request] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
