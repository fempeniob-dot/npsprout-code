export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { stopActiveRuns } from '@/lib/outreach/send';

/**
 * Click redirect: /api/t/c/<trackingToken>?l=<index>
 * Destinations come from the stored `links` array (index-based, so this is
 * not an open redirect). A real click moves the contact to `warm` and stops
 * any active sequence.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origin = new URL(req.url).origin;
  const { token } = await params;
  const idx = parseInt(new URL(req.url).searchParams.get('l') || '0', 10);
  if (!token || token.length > 64) return NextResponse.redirect(`${origin}/`, 302);

  const email = await prisma.outreachEmail.findUnique({ where: { trackingToken: token }, select: { id: true, contactId: true, links: true, firstClickAt: true, isTest: true, status: true } }).catch(() => null);
  if (!email) return NextResponse.redirect(`${origin}/`, 302);
  const links = Array.isArray(email.links) ? (email.links as unknown[]).filter((l): l is string => typeof l === 'string') : [];
  const rawDest = links[Number.isFinite(idx) ? idx : 0] || links[0];
  let dest = `${origin}/`;
  if (rawDest) {
    const abs = /^https?:\/\//i.test(rawDest) ? rawDest : `https://${rawDest}`;
    try { dest = new URL(abs).toString(); } catch { dest = `${origin}/`; }
  }

  const ua = req.headers.get('user-agent') || '';
  const isBot = /bot|crawl|spider|preview|facebookexternalhit|slackbot|whatsapp|telegram|linkexpander|headlesschrome|GoogleImageProxy/i.test(ua);
  if (!isBot && !email.isTest) {
    const now = new Date();
    try {
      await prisma.outreachEmail.update({
        where: { id: email.id },
        data: { firstClickAt: email.firstClickAt ?? now, clickCount: { increment: 1 }, ...(['sent', 'delivered', 'opened'].includes(email.status) ? { status: 'clicked' } : {}) },
      });
      if (email.contactId) {
        const contact = await prisma.referralContact.findUnique({ where: { id: email.contactId }, select: { id: true, stage: true } });
        if (contact) {
          const data: { lastEngagedAt: Date; stage?: string } = { lastEngagedAt: now };
          if (contact.stage === 'to_contact' || contact.stage === 'contacted') data.stage = 'warm';
          await prisma.referralContact.update({ where: { id: contact.id }, data });
          await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'intro_link_click', description: `Clicked a link in your email (${new URL(dest).hostname})`, metadata: { emailId: email.id, url: dest.slice(0, 300) } } });
          if (data.stage) await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'stage_change', description: `Moved from ${contact.stage} to warm after clicking your email` } });
          await stopActiveRuns(contact.id, 'clicked');
        }
      }
    } catch (e) {
      console.error('click tracking failed', e);
    }
  }
  return NextResponse.redirect(dest, 302);
}
