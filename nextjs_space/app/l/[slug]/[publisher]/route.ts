export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getPublisher } from '@/lib/listings/registry';

/** Tracked listing link: /l/{slug}/{publisher} → NP's booking link or website, tagged with UTMs. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string; publisher: string }> }) {
  const origin = new URL(req.url).origin;
  const pub = getPublisher((await params).publisher);
  const profile = await prisma.practiceProfile.findFirst({ where: { listingSlug: (await params).slug }, select: { userId: true, bookingLink: true, website: true } }).catch(() => null);
  if (!profile) return NextResponse.redirect(`${origin}/`, 302);

  const publisher = pub?.slug || (await params).publisher.slice(0, 40);
  // Smart Rotation tags each slot's link with ?a=ZIP so clicks can be compared per service area.
  const areaRaw = new URL(req.url).searchParams.get('a') || '';
  const area = /^\d{5}$/.test(areaRaw) ? areaRaw : null;
  prisma.listingClick.create({ data: { userId: profile.userId, publisher, area, referer: req.headers.get('referer')?.slice(0, 500) || null } }).catch(() => null);

  let dest = profile.bookingLink || profile.website || `${origin}/`;
  if (!/^https?:\/\//i.test(dest)) dest = `https://${dest}`;
  try {
    const u = new URL(dest);
    u.searchParams.set('utm_source', publisher);
    u.searchParams.set('utm_medium', 'listing');
    u.searchParams.set('utm_campaign', 'npc-listings');
    dest = u.toString();
  } catch { dest = `${origin}/`; }
  return NextResponse.redirect(dest, 302);
}
