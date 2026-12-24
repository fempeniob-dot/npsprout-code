export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Called by scheduled task to send stale contact nudges
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.authToken !== process.env.ABACUSAI_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const users = await prisma.user.findMany({ select: { id: true, name: true, email: true } });
    const results: Array<{ userId: string; sent: boolean; staleCount: number }> = [];

    const now = new Date();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    for (const user of users) {
      try {
        // Check notification preferences
        const pref = await prisma.notificationPreference.findUnique({ where: { userId: user.id } });
        // If user opted out of market alerts (we reuse this for stale reminders), skip
        if (pref && !pref.marketAlerts) {
          results.push({ userId: user.id, sent: false, staleCount: 0 });
          continue;
        }

        // Find stale contacts
        const staleContacts = await prisma.referralContact.findMany({
          where: {
            userId: user.id,
            stage: { not: 'referring' },
            OR: [
              {
                activities: { every: { createdAt: { lt: fourteenDaysAgo } } },
                updatedAt: { lt: fourteenDaysAgo },
              },
              {
                activities: { none: {} },
                createdAt: { lt: fourteenDaysAgo },
              },
            ],
          },
          select: {
            id: true,
            name: true,
            specialty: true,
            stage: true,
            updatedAt: true,
            activities: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { createdAt: true },
            },
          },
          take: 5, // Limit to 5 per email
        });

        if (staleContacts.length === 0) {
          results.push({ userId: user.id, sent: false, staleCount: 0 });
          continue;
        }

        const firstName = (user.name || 'there').split(' ')[0];
        const appUrl = process.env.NEXTAUTH_URL || '';

        const contactRows = staleContacts.map((c: any) => {
          const lastActivity = c.activities[0]?.createdAt || c.updatedAt;
          const daysSince = Math.floor((now.getTime() - new Date(lastActivity).getTime()) / (1000 * 60 * 60 * 24));
          return `
            <tr>
              <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; font-size: 14px; font-weight: 500;">${c.name}</td>
              <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; font-size: 13px; color: #6b7280;">${c.specialty || c.stage}</td>
              <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; font-size: 13px; color: #d97706; font-weight: 500;">${daysSince} days</td>
            </tr>
          `;
        }).join('');

        const htmlBody = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #074469; padding: 24px; border-radius: 12px 12px 0 0;">
              <h1 style="color: #fff; margin: 0; font-size: 20px;">⏰ Stale Contacts Need Your Attention</h1>
              <p style="color: #b8d4e8; margin: 8px 0 0; font-size: 14px;">Hi ${firstName}, ${staleContacts.length} referral contact${staleContacts.length !== 1 ? 's have' : ' has'}n't been touched in over 2 weeks.</p>
            </div>
            <div style="padding: 24px;">
              <p style="font-size: 14px; color: #374151; line-height: 1.6; margin: 0 0 16px;">Referral relationships need consistent nurturing. A quick email, call, or note can keep the connection alive and eventually turn into patient referrals.</p>
              <table style="width: 100%; border-collapse: collapse; background: #f9fafb; border-radius: 8px; overflow: hidden;">
                <thead>
                  <tr style="background: #f0f4f8;">
                    <th style="padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; letter-spacing: 0.5px;">Contact</th>
                    <th style="padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; letter-spacing: 0.5px;">Type</th>
                    <th style="padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; letter-spacing: 0.5px;">Last Activity</th>
                  </tr>
                </thead>
                <tbody>${contactRows}</tbody>
              </table>
              <div style="text-align: center; padding: 24px 0 8px;">
                <a href="${appUrl}/referrals" style="display: inline-block; background: #074469; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600;">Open Referral Builder →</a>
              </div>
              <p style="font-size: 12px; color: #9ca3af; text-align: center; margin: 16px 0 0;">Tip: Even a quick "thinking of you" email keeps the relationship warm.</p>
            </div>
          </div>
        `;

        await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deployment_token: process.env.ABACUSAI_API_KEY,
            app_id: process.env.WEB_APP_ID,
            notification_id: process.env.NOTIF_ID_STALE_CONTACT_REMINDER,
            subject: `${staleContacts.length} referral contact${staleContacts.length !== 1 ? 's' : ''} need${staleContacts.length === 1 ? 's' : ''} your attention`,
            body: htmlBody,
            is_html: true,
            recipient_email: user.email,
            sender_email: `noreply@${appUrl ? new URL(appUrl).hostname : 'mail.abacusai.app'}`,
            sender_alias: 'NP Sprout',
          }),
        });

        results.push({ userId: user.id, sent: true, staleCount: staleContacts.length });
      } catch (userErr) {
        console.error(`Stale contact email error for ${user.id}:`, userErr);
        results.push({ userId: user.id, sent: false, staleCount: 0 });
      }
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      sent: results.filter(r => r.sent).length,
    });
  } catch (error: any) {
    console.error('Stale contacts email error:', error);
    return NextResponse.json({ error: error?.message }, { status: 500 });
  }
}
