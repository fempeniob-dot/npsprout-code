export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { name, email, phone, interest, transcript, honeypot } = await req.json();

    // Honeypot spam protection
    if (honeypot) {
      return NextResponse.json({ success: true }); // Silent reject
    }

    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: 'Name and email are required' }, { status: 400 });
    }

    const emailOk = /.+@.+\..+/.test(email.trim());
    if (!emailOk) {
      return NextResponse.json({ error: 'Please enter a valid email' }, { status: 400 });
    }

    const lead = await prisma.conciergeLead.create({
      data: {
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim() || null,
        interest: interest?.trim() || null,
        source: 'landing_concierge',
        status: 'new',
        transcript: transcript ?? undefined,
      },
    });

    // Notify the app owner (ADMIN notification routes to the owner automatically)
    try {
      const appUrl = process.env.NEXTAUTH_URL || '';
      const appName = 'NP Sprout';
      const when = new Date().toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

      const htmlBody = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #0b102e, #23864f); padding: 24px; border-radius: 12px 12px 0 0;">
            <h2 style="color: white; margin: 0; font-size: 20px;">💬 New Concierge Lead</h2>
            <p style="color: rgba(255,255,255,0.85); margin: 4px 0 0; font-size: 14px;">Someone asked the AI concierge to have a specialist reach out</p>
          </div>
          <div style="background: #f3faf6; padding: 24px; border: 1px solid #e3f4ea; border-top: none;">
            <div style="background: white; padding: 20px; border-radius: 8px; border: 1px solid #e3f4ea;">
              <p style="margin: 0 0 12px;"><strong style="color: #23864f;">Name:</strong> ${name}</p>
              <p style="margin: 0 0 12px;"><strong style="color: #23864f;">Email:</strong> <a href="mailto:${email}" style="color: #1c6d41;">${email}</a></p>
              ${phone ? `<p style="margin: 0 0 12px;"><strong style="color: #23864f;">Phone:</strong> <a href="tel:${phone}" style="color: #1c6d41;">${phone}</a></p>` : ''}
              ${interest ? `<p style="margin: 0 0 12px;"><strong style="color: #23864f;">Interest:</strong> ${interest}</p>` : ''}
            </div>
            <p style="color: #94a3b8; font-size: 12px; margin: 16px 0 0; text-align: center;">
              Captured by the landing-page concierge · ${when}
            </p>
          </div>
          <div style="background: #0b102e; padding: 16px; border-radius: 0 0 12px 12px; text-align: center;">
            <p style="color: rgba(255,255,255,0.7); font-size: 11px; margin: 0;">This lead is saved in your dashboard · ${appName}</p>
          </div>
        </div>
      `;

      await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}`,
        },
        body: JSON.stringify({
          app_id: process.env.WEB_APP_ID,
          notification_id: process.env.NOTIF_ID_NEW_CONCIERGE_LEAD,
          subject: `New concierge lead: ${name}`,
          body: htmlBody,
          is_html: true,
          recipient_email: 'fane.empenio@npcollaborator.com',
          reply_to: email || undefined,
          sender_email: appUrl ? `noreply@${new URL(appUrl).hostname}` : undefined,
          sender_alias: appName,
        }),
      });
    } catch (emailErr) {
      console.error('Failed to send concierge lead email:', emailErr);
      // Don't fail the request if email fails
    }

    return NextResponse.json({ success: true, id: lead.id });
  } catch (err) {
    console.error('Concierge lead error:', err);
    return NextResponse.json({ error: 'Failed to submit' }, { status: 500 });
  }
}
