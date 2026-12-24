export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { slug, score, feedback, name } = await req.json();

    if (!slug || score === undefined || score === null) {
      return NextResponse.json({ error: 'Slug and score are required' }, { status: 400 });
    }

    const numScore = parseInt(score, 10);
    if (isNaN(numScore) || numScore < 1 || numScore > 5) {
      return NextResponse.json({ error: 'Score must be 1-5' }, { status: 400 });
    }

    // Find website owner
    const website = await prisma.websiteSettings.findUnique({
      where: { slug },
      select: {
        userId: true,
        user: { select: { email: true, name: true, practiceProfile: { select: { googlePlaceId: true } } } },
      },
    });

    if (!website) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    // For low scores (1-3), save as private feedback and alert provider
    if (numScore <= 3 && feedback?.trim()) {
      // Save as a lead/feedback record
      await prisma.lead.create({
        data: {
          userId: website.userId,
          type: 'form',
          source: 'nps_feedback',
          sourceDetail: `NPS Score: ${numScore}/5`,
          name: name?.trim() || 'Anonymous',
          message: feedback.trim(),
          status: 'new',
        },
      });

      // Send alert to provider
      try {
        const appUrl = process.env.NEXTAUTH_URL || '';
        const htmlBody = `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #dc2626, #b91c1c); padding: 24px; border-radius: 12px 12px 0 0;">
              <h2 style="color: white; margin: 0; font-size: 20px;">⚠️ Patient Feedback Alert</h2>
              <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0; font-size: 14px;">A patient left feedback that needs your attention</p>
            </div>
            <div style="background: #fef2f2; padding: 24px; border: 1px solid #fecaca; border-top: none;">
              <div style="background: white; padding: 20px; border-radius: 8px; border: 1px solid #fecaca;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 16px;">
                  <span style="font-size: 24px; font-weight: bold; color: #dc2626;">${numScore}/5</span>
                  <span style="color: #6b7280;">satisfaction score</span>
                </div>
                ${name ? `<p style="margin: 0 0 12px;"><strong style="color: #374151;">From:</strong> ${name}</p>` : ''}
                <p style="margin: 0 0 8px;"><strong style="color: #374151;">Feedback:</strong></p>
                <div style="background: #fff7ed; padding: 16px; border-radius: 6px; border-left: 4px solid #dc2626; color: #334155; line-height: 1.6;">
                  ${feedback}
                </div>
              </div>
              <p style="color: #9ca3af; font-size: 12px; margin: 16px 0 0; text-align: center;">
                This feedback was collected privately and will not appear publicly. Consider reaching out to address their concerns.
              </p>
            </div>
            <div style="background: #374151; padding: 16px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: rgba(255,255,255,0.7); font-size: 11px; margin: 0;">Private feedback collected via NPS micro-survey · NP Sprout</p>
            </div>
          </div>
        `;

        await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deployment_token: process.env.ABACUSAI_API_KEY,
            app_id: process.env.WEB_APP_ID,
            notification_id: process.env.NOTIF_ID_NEGATIVE_FEEDBACK_ALERT,
            subject: `⚠️ Patient feedback alert (${numScore}/5 score)`,
            body: htmlBody,
            is_html: true,
            recipient_email: website.user?.email || '',
            sender_email: appUrl ? `noreply@${new URL(appUrl).hostname}` : undefined,
            sender_alias: 'NP Sprout',
          }),
        });
      } catch (emailErr) {
        console.error('Failed to send feedback alert:', emailErr);
      }
    }

    // Build response - COMPLIANT: ALL respondents get the Google review link
    // This avoids review gating (FTC/Google policy violation)
    const googlePlaceId = website.user?.practiceProfile?.googlePlaceId;
    const reviewUrl = googlePlaceId
      ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(googlePlaceId)}`
      : null;

    return NextResponse.json({
      success: true,
      reviewUrl,
      isHighScore: numScore >= 4,
    });
  } catch (err) {
    console.error('NPS feedback error:', err);
    return NextResponse.json({ error: 'Failed to submit' }, { status: 500 });
  }
}
