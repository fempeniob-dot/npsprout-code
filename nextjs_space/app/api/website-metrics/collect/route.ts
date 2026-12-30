export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { allowMetric, verifyMetricToken } from '@/lib/website-metrics';
import { isLive } from '@/lib/website-workspace/health';

/** Stops reading as soon as it is too much, also when the sender did not say how much is coming. Null: too much. */
async function readSmall(request: NextRequest, max: number): Promise<string | null> {
  const reader = request.body?.getReader(), decoder = new TextDecoder(); let text = '', size = 0;
  for (;;) {
    const part = await reader?.read(); if (!part || part.done) return text + decoder.decode();
    size += part.value.byteLength; if (size > max) { await reader!.cancel().catch(() => {}); return null; }
    text += decoder.decode(part.value, { stream:true });
  }
}

export async function POST(request: NextRequest) {
  try {
    // What was sent is never written to the log, also not as part of an error: only the kind of error is.
    if (request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return new NextResponse(null, { status:204 });
    const origin = request.headers.get('origin');
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (!origin || new URL(origin).host !== host) return new NextResponse(null, { status:403 });
    if (/bot|crawl|spider|headless/i.test(request.headers.get('user-agent') || '')) return new NextResponse(null, { status:204 });
    if (Number(request.headers.get('content-length') || 0) > 1500) return new NextResponse(null, { status:413 });
    const raw = await readSmall(request, 1500); if (raw === null) return new NextResponse(null, { status:413 });
    const body = JSON.parse(raw);
    const siteId = typeof body.token === 'string' ? verifyMetricToken(body.token) : null;
    const event = body.event as string;
    if (!siteId || !['views','booking','phone','contact'].includes(event)) return new NextResponse(null, { status:400 });
    if (!allowMetric(request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown', siteId)) return new NextResponse(null, { status:429 });
    if (!(await isLive(prisma, siteId))) return new NextResponse(null, { status:404 });
    const day = new Date(); day.setUTCHours(0,0,0,0);
    const cutoff = new Date(day); cutoff.setUTCDate(cutoff.getUTCDate()-89);
    await prisma.$transaction([
      prisma.websiteDailyMetric.upsert({ where:{ websiteSettingsId_day:{ websiteSettingsId:siteId, day } }, create:{ websiteSettingsId:siteId, day, [event]:1 }, update:{ [event]:{ increment:1 } } }),
      prisma.websiteDailyMetric.deleteMany({ where:{ websiteSettingsId:siteId, day:{ lt:cutoff } } }),
    ]);
    return new NextResponse(null, { status:204 });
  } catch (error) { console.error('Website activity collection failed:', error instanceof Error ? error.name : 'failed'); return new NextResponse(null, { status:400 }); }
}
