export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const DEDUPE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const PURGE_AFTER_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PURGE_EVERY_MS = 60 * 60 * 1000; // at most once an hour per server process
let lastPurgeAt = 0;

// Drop resolved-or-not rows older than 30 days so the table stays small. Runs in
// the background at most hourly; failures are ignored.
function purgeOldErrors() {
  const now = Date.now();
  if (now - lastPurgeAt < PURGE_EVERY_MS) return;
  lastPurgeAt = now;
  prisma.errorLog
    .deleteMany({ where: { createdAt: { lt: new Date(now - PURGE_AFTER_MS) } } })
    .catch(() => {});
}

// POST /api/errors — log client-side errors (deduped per message+page per hour)
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id || null;
    const body = await req.json();
    const { errorType, message, stack, page, metadata, severity } = body;

    if (!errorType || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const trimmedMessage: string = message.substring(0, 2000); // limit length
    const pageValue: string | null = page || null;

    // Dedupe: the same message on the same page within the last hour bumps a
    // counter in metadata instead of adding a row (a flaky endpoint used to
    // produce dozens of identical rows per minute).
    const recent = await prisma.errorLog.findFirst({
      where: {
        errorType,
        message: trimmedMessage,
        page: pageValue,
        userId,
        createdAt: { gte: new Date(Date.now() - DEDUPE_WINDOW_MS) },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, metadata: true },
    });

    if (recent) {
      let prev: Record<string, unknown> = {};
      try {
        prev = recent.metadata ? JSON.parse(recent.metadata) : {};
      } catch {
        prev = {};
      }
      const count = typeof prev.count === 'number' ? prev.count + 1 : 2;
      const merged = { ...prev, ...(metadata && typeof metadata === 'object' ? metadata : {}), count, lastSeen: new Date().toISOString() };
      await prisma.errorLog.update({
        where: { id: recent.id },
        data: { metadata: JSON.stringify(merged).substring(0, 2000) },
      });
    } else {
      await prisma.errorLog.create({
        data: {
          userId,
          errorType,
          message: trimmedMessage,
          stack: stack ? stack.substring(0, 5000) : null,
          page: pageValue,
          metadata: metadata ? JSON.stringify(metadata).substring(0, 2000) : null,
          severity: severity || 'error',
        },
      });
    }

    purgeOldErrors();

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[Error Log API] Error:', error);
    return NextResponse.json({ ok: true }); // fail silently
  }
}
