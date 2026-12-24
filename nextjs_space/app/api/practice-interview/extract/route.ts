export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isThrottled } from '@/lib/request-throttle';
import { practiceAssetsView } from '@/lib/practice-profile/service';
import { interviewActor } from '@/lib/practice-interview/server';
import { extractAnswers } from '@/lib/practice-interview/ai';

// POST { text, currentKey? } -> { proposals: [{ key, label, value, summary }], note? }
// Proposes answers from one typed message. Nothing is saved until the member confirms.

export async function POST(req: NextRequest) {
  try {
    const actor = await interviewActor();
    if (actor instanceof NextResponse) return actor;
    const body = await req.json().catch(() => ({}));
    const text = String(body?.text ?? '').slice(0, 2000);
    if (!text.trim()) return NextResponse.json({ error: 'Type something first.' }, { status: 400 });
    if (await isThrottled('practice-extract', actor.user.id, 30, 3_600_000)) {
      return NextResponse.json({ error: 'You have sent a lot of messages — give it a few minutes and try again, or use the choices above.' }, { status: 429 });
    }
    const [profile, website] = await Promise.all([
      prisma.practiceProfile.findUnique({ where: { userId: actor.user.id } }),
      prisma.websiteSettings.findUnique({ where: { userId: actor.user.id } }),
    ]);
    const view = practiceAssetsView({ ...actor.user, email: actor.user.email ?? '' } as Parameters<typeof practiceAssetsView>[0], profile, website);
    const currentKey = typeof body?.currentKey === 'string' ? body.currentKey : null;
    const result = await extractAnswers(text, currentKey, view);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Practice interview extract error:', error);
    return NextResponse.json({ error: "I couldn't read that just now. Use the choices above, or try again in a moment." }, { status: 500 });
  }
}
