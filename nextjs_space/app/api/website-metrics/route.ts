export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error:'Unauthorized' }, { status:401 });
  try {
    const days = request.nextUrl.searchParams.get('days') === '7' ? 7 : 30;
    const start = new Date(); start.setUTCHours(0,0,0,0); start.setUTCDate(start.getUTCDate()-days+1);
    const rows = freeUserPreviewActive(session) ? [] : await prisma.websiteDailyMetric.findMany({ where:{ websiteSettings:{ userId:session.user.id }, day:{ gte:start } }, orderBy:{ day:'asc' } });
    const totals = rows.reduce((sum,row) => ({ views:sum.views+row.views, booking:sum.booking+row.booking, phone:sum.phone+row.phone, contact:sum.contact+row.contact }), { views:0, booking:0, phone:0, contact:0 });
    const daily = Array.from({ length:days }, (_,i) => { const day = new Date(start); day.setUTCDate(day.getUTCDate()+i); const key = day.toISOString().slice(0,10); const row = rows.find(row => row.day.toISOString().slice(0,10) === key); return { day:key, views:row?.views || 0, booking:row?.booking || 0, phone:row?.phone || 0, contact:row?.contact || 0 }; });
    return NextResponse.json({ totals, daily, days });
  } catch (error) { console.error('Website results:', error); return NextResponse.json({ error:'Could not load website results.' }, { status:500 }); }
}
