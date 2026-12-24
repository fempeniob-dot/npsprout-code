export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireSender } from '@/lib/outreach/session';
import { unreadSummary } from '@/lib/outreach/inbox-query';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';

/** GET /api/outreach/inbox/unread-count — tab badge, stats tile and "new reply" toast (polled every 60s). */
export async function GET() {
  const { user, response } = await requireSender();
  if (!user) return response;
  if (freeUserPreviewActive(await auth())) return NextResponse.json({ unread: 0, latest: null });
  return NextResponse.json(await unreadSummary(user.id));
}
