export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { interviewActor, recordAnswer } from '@/lib/practice-interview/server';

// POST { key, value } saves one confirmed answer through the shared
// practice-profile service; { key, confirm: true } keeps a saved fact as-is.

export async function POST(req: NextRequest) {
  try {
    const actor = await interviewActor();
    if (actor instanceof NextResponse) return actor;
    const body = await req.json().catch(() => ({}));
    const key = String(body?.key ?? '');
    const draftId = typeof body?.draftId === 'string' && body.draftId ? body.draftId : null;
    const result = await recordAnswer(actor, key, body?.value, body?.confirm === true, draftId);
    if ('error' in result) return NextResponse.json({ error: result.error, field: result.field }, { status: result.httpStatus });
    return NextResponse.json(result.status);
  } catch (error) {
    console.error('Practice interview answer error:', error);
    return NextResponse.json({ error: 'Failed to save your answer' }, { status: 500 });
  }
}
