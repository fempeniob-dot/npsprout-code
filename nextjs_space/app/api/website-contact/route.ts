export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { escapeHtml } from '@/lib/jobs/email-html';
import { clientIp, isThrottled } from '@/lib/request-throttle';

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { slug, honeypot } = body ?? {};

    // Honeypot spam protection
    if (honeypot) {
      return NextResponse.json({ success: true }); // Silent reject
    }

    const name = text(body?.name, 200);
    const email = text(body?.email, 254);
    const phone = text(body?.phone, 40);
    const message = text(body?.message, 5000);
    if (typeof slug !== 'string' || !slug || !name || !message) {
      return NextResponse.json({ error: 'Name and message are required' }, { status: 400 });
    }
    if (await isThrottled('contact-ip', clientIp(req), 10, 15 * 60_000)) {
      return NextResponse.json({ error: 'Too many messages. Please try again in a few minutes.' }, { status: 429 });
    }

    // Find the website and its owner
    const website = await prisma.websiteSettings.findUnique({
      where: { slug },
      select: { userId: true, user: { select: { email: true, name: true } } },
    });

    if (!website) {
      return NextResponse.json({ error: 'Website not found' }, { status: 404 });
    }

    // Create a lead record
    await prisma.lead.create({
      data: {
        userId: website.userId,
        type: 'form',
        source: 'website',
        sourceDetail: `Contact form on ${slug}`,
        name,
        email: email || null,
        phone: phone || null,
        message,
        status: 'new',
        stage: 'new',
      },
    });

    // Send email notification to the practice owner
    try {
      const appUrl = process.env.NEXTAUTH_URL || '';
      const appName = 'NP Sprout';
      // Visitor-supplied values are escaped so they render as text, never as HTML/links.
      const safeName = escapeHtml(name);
      const safeEmail = escapeHtml(email);
      const safePhone = escapeHtml(phone);
      const safeMessage = escapeHtml(message).replace(/\r?\n/g, '<br>');

      const htmlBody = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #074469, #0a5a8c); padding: 24px; border-radius: 12px 12px 0 0;">
            <h2 style="color: white; margin: 0; font-size: 20px;">🩺 New Patient Inquiry</h2>
            <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0; font-size: 14px;">Someone contacted you through your practice website</p>
          </div>
          <div style="background: #f8fafc; padding: 24px; border: 1px solid #e2e8f0; border-top: none;">
            <div style="background: white; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;">
              <p style="margin: 0 0 12px;"><strong style="color: #074469;">Name:</strong> ${safeName}</p>
              ${email ? `<p style="margin: 0 0 12px;"><strong style="color: #074469;">Email:</strong> <a href="mailto:${encodeURIComponent(email).replace(/%40/g, '@')}" style="color: #0a5a8c;">${safeEmail}</a></p>` : ''}
              ${phone ? `<p style="margin: 0 0 12px;"><strong style="color: #074469;">Phone:</strong> <a href="tel:${phone.replace(/[^0-9+]/g, '')}" style="color: #0a5a8c;">${safePhone}</a></p>` : ''}
              <p style="margin: 0 0 8px;"><strong style="color: #074469;">Message:</strong></p>
              <div style="background: #f0f9ff; padding: 16px; border-radius: 6px; border-left: 4px solid #074469; color: #334155; line-height: 1.6;">
                ${safeMessage}
              </div>
            </div>
            <div style="text-align: center; margin: 24px 0 4px;">
              <a href="${appUrl}/inbox?tab=inquiries" style="display: inline-block; background: #23864f; color: white; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-size: 15px; font-weight: 600;">View &amp; reply in NP Sprout</a>
              <p style="color: #64748b; font-size: 12px; margin: 10px 0 0;">Reply right from your practice inbox so your messages come from your practice email.</p>
            </div>
            <p style="color: #94a3b8; font-size: 12px; margin: 16px 0 0; text-align: center;">
              Submitted via your practice website · ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div style="background: #074469; padding: 16px; border-radius: 0 0 12px 12px; text-align: center;">
            <p style="color: rgba(255,255,255,0.7); font-size: 11px; margin: 0;">This lead has been saved to your CRM · NP Sprout</p>
          </div>
        </div>
      `;

      await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deployment_token: process.env.ABACUSAI_API_KEY,
          app_id: process.env.WEB_APP_ID,
          notification_id: process.env.NOTIF_ID_WEBSITE_CONTACT_FORM_SUBMISSION,
          subject: `New patient inquiry from ${name.replace(/[\r\n]+/g, ' ').slice(0, 100)}`,
          body: htmlBody,
          is_html: true,
          recipient_email: website.user?.email || '',
          reply_to: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
          sender_email: appUrl ? `noreply@${new URL(appUrl).hostname}` : undefined,
          sender_alias: appName,
        }),
      });
    } catch (emailErr) {
      console.error('Failed to send contact notification email:', emailErr);
      // Don't fail the request if email fails
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Website contact form error:', err);
    return NextResponse.json({ error: 'Failed to submit' }, { status: 500 });
  }
}
