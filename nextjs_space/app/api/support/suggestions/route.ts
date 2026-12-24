export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getSupportSettings, isWithinOfficeHours, officeHoursLabel } from '@/lib/support/settings';
import { suggestedQuestions } from '@/lib/support/ava';

/** GET /api/support/suggestions?path=/referrals — chips + intro + office-hours state for the widget. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const path = new URL(req.url).searchParams.get('path') || '/';
  const s = await getSupportSettings();
  return NextResponse.json({
    chips: suggestedQuestions(path),
    intro: s.avaIntro,
    withinHours: isWithinOfficeHours(s.officeHours),
    hoursLabel: officeHoursLabel(s.officeHours),
    awayMessage: s.awayMessage,
    slaMinutes: s.slaMinutes,
  });
}
