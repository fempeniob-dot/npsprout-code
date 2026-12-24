export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

/**
 * Tracked introduction link (Referral pillar §4.4): /r/<token>
 * A click by the partner records `intro_link_click`, moves the contact to `warm`
 * (from to_contact/contacted) and lands on the member's public practice page —
 * the "For Referring Providers" page when the premium site is published.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origin = new URL(req.url).origin;
  const { token } = await params;
  if (!token || token.length > 64) return NextResponse.redirect(`${origin}/`, 302);

  const contact = await prisma.referralContact.findFirst({
    where: { introToken: token },
    select: { id: true, userId: true, stage: true },
  }).catch(() => null);
  if (!contact) return NextResponse.redirect(`${origin}/`, 302);

  const ua = req.headers.get('user-agent') || '';
  const isBot = /bot|crawl|spider|preview|facebookexternalhit|slackbot|whatsapp|telegram|linkexpander|headlesschrome/i.test(ua);

  if (!isBot) {
    const now = new Date();
    const data: { lastEngagedAt: Date; stage?: string } = { lastEngagedAt: now };
    if (contact.stage === 'to_contact' || contact.stage === 'contacted') data.stage = 'warm';
    await Promise.all([
      prisma.contactActivity.create({
        data: {
          contactId: contact.id,
          type: 'intro_link_click',
          description: 'Opened your introduction link',
          metadata: { referer: req.headers.get('referer')?.slice(0, 300) || null },
        },
      }),
      prisma.referralContact.update({ where: { id: contact.id }, data }),
      data.stage
        ? prisma.contactActivity.create({
            data: { contactId: contact.id, type: 'stage_change', description: `Moved from ${contact.stage} to warm after opening the intro link` },
          })
        : Promise.resolve(null),
    ]).catch((e) => console.error('intro link tracking failed', e));
  }

  const ws = await prisma.websiteSettings.findUnique({
    where: { userId: contact.userId },
    select: { slug: true, published: true, siteVersion: true, publishedSiteDocument: true },
  }).catch(() => null);

  let dest = `${origin}/`;
  if (ws?.slug && ws.published) {
    const doc = ws.publishedSiteDocument as any;
    const pages: any[] = Array.isArray(doc?.pages) ? doc.pages : [];
    const hasReferring = ws.siteVersion === 2 && pages.some((pg) => pg?.slug === 'referring-providers');
    dest = hasReferring ? `${origin}/practice/${ws.slug}/referring-providers` : `${origin}/practice/${ws.slug}`;
  }
  const u = new URL(dest);
  u.searchParams.set('utm_source', 'intro');
  u.searchParams.set('utm_medium', 'referral');
  u.searchParams.set('utm_campaign', 'npc-referrals');
  return NextResponse.redirect(u.toString(), 302);
}
