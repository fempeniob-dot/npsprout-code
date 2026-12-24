export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { probeEmbed } from '@/lib/website-embed-probe';

/** POST { url } → can this scheduler link be shown inside the practice website? */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const url = typeof body?.url === 'string' ? body.url.trim().slice(0, 2000) : '';
  if (!url) return NextResponse.json({ error: 'Paste a scheduler link to check.' }, { status: 400 });
  try {
    const result = await probeEmbed(url);
    return NextResponse.json(result);
  } catch (error) {
    console.error('website-embed-probe error:', error);
    return NextResponse.json({ error: 'The link could not be checked right now.' }, { status: 500 });
  }
}
