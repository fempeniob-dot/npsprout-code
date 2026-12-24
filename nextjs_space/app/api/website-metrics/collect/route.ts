export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { allowMetric, verifyMetricToken } from '@/lib/website-metrics';

export async function POST(request: NextRequest) {
  try {
    if (request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return new NextResponse(null, { status:204 });
    const origin = request.headers.get('origin');
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (!origin || new URL(origin).host !== host) return new NextResponse(null, { status:403 });
    if (/bot|crawl|spider|headless/i.test(request.headers.get('user-agent') || '')) return new NextResponse(null, { status:204 });
    if (Number(request.headers.get('content-length') || 0) > 1500) return new NextResponse(null, { status:413 });
    const raw = await request.text(); if (raw.length > 1500) return new NextResponse(null, { status:413 });
    const body = JSON.parse(raw);
    const siteId = typeof body.token === 'string' ? verifyMetricToken(body.token) : null;
    const event = body.event as string;
    if (!siteId || !['views','booking','phone','contact'].includes(event)) return new NextResponse(null, { status:400 });
    if (!allowMetric(request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown', siteId)) return new NextResponse(null, { status:429 });
    const site = await prisma.websiteSettings.findFirst({ where:{ id:siteId, published:true }, select:{ id:true } });
    if (!site) return new NextResponse(null, { status:404 });
    const day = new Date(); day.setUTCHours(0,0,0,0);
    const cutoff = new Date(day); cutoff.setUTCDate(cutoff.getUTCDate()-89);
    await prisma.$transaction([
      prisma.websiteDailyMetric.upsert({ where:{ websiteSettingsId_day:{ websiteSettingsId:siteId, day } }, create:{ websiteSettingsId:siteId, day, [event]:1 }, update:{ [event]:{ increment:1 } } }),
      prisma.websiteDailyMetric.deleteMany({ where:{ websiteSettingsId:siteId, day:{ lt:cutoff } } }),
    ]);
    return new NextResponse(null, { status:204 });
  } catch (error) { console.error('Website activity collection failed:', error instanceof SyntaxError ? 'Invalid request' : error); return new NextResponse(null, { status:400 }); }
}
