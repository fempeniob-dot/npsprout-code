export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getKnowledgeCheck } from '@/lib/tool-knowledge-checks';
import { getToolBySlug } from '@/lib/tool-marketing-data';

/**
 * Phase 4 — Retention layer.
 *
 * Returns three things that keep the learn → act → master loop turning week
 * after week, all computed from existing data (no schema change):
 *   1. weeklyStreak   — consecutive calendar weeks with at least one completed action
 *   2. cohort         — anonymized momentum of practitioners who joined around the same time
 *   3. refresher      — the oldest "due" knowledge check to re-practice (spaced repetition)
 */

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

// Monday-start week key, e.g. "2026-W28". Used only for grouping.
function weekStart(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (x.getUTCDay() + 6) % 7; // 0 = Monday
  x.setUTCDate(x.getUTCDate() - dow);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;

    const now = new Date();

    // ---- 1. Weekly streak ------------------------------------------------
    const recentActions = await prisma.actionLog.findMany({
      where: { userId, completed: true },
      orderBy: { completedAt: 'desc' },
      select: { completedAt: true },
      take: 400,
    });

    const activeWeekKeys = new Set<number>();
    for (const a of recentActions) {
      if (a.completedAt) activeWeekKeys.add(weekStart(a.completedAt).getTime());
    }
    let weeklyStreak = 0;
    let cursor = weekStart(now).getTime();
    // Allow the streak to be "alive" if they acted this week OR last week.
    if (!activeWeekKeys.has(cursor)) cursor -= WEEK;
    while (activeWeekKeys.has(cursor)) {
      weeklyStreak += 1;
      cursor -= WEEK;
    }

    // ---- 2. Cohort momentum (anonymized) ---------------------------------
    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: { createdAt: true },
    });
    const joinedAt = me?.createdAt ?? now;

    // Start with a same-week join cohort; broaden to same-month if too small.
    const wkStart = weekStart(joinedAt);
    const wkEnd = new Date(wkStart.getTime() + WEEK);
    let cohortStart = wkStart;
    let cohortEnd = wkEnd;
    let broadened = false;

    let cohortUsers = await prisma.user.findMany({
      where: { createdAt: { gte: cohortStart, lt: cohortEnd } },
      select: { id: true },
    });

    if (cohortUsers.length < 3) {
      broadened = true;
      cohortStart = new Date(Date.UTC(joinedAt.getUTCFullYear(), joinedAt.getUTCMonth(), 1));
      cohortEnd = new Date(Date.UTC(joinedAt.getUTCFullYear(), joinedAt.getUTCMonth() + 1, 1));
      cohortUsers = await prisma.user.findMany({
        where: { createdAt: { gte: cohortStart, lt: cohortEnd } },
        select: { id: true },
      });
    }

    const cohortIds = cohortUsers.map((u) => u.id);
    const sevenDaysAgo = new Date(now.getTime() - WEEK);
    let activeThisWeek = 0;
    if (cohortIds.length > 0) {
      const activeRows = await prisma.actionLog.findMany({
        where: {
          userId: { in: cohortIds },
          completed: true,
          completedAt: { gte: sevenDaysAgo },
        },
        select: { userId: true },
        distinct: ['userId'],
      });
      activeThisWeek = activeRows.length;
    }

    const cohort = {
      size: cohortIds.length,
      activeThisWeek,
      broadened,
      label: broadened
        ? cohortStart.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
        : `week of ${cohortStart.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`,
    };

    // ---- 3. Spaced-repetition refresher ----------------------------------
    // Knowledge checks the user has passed, oldest first.
    const checks = await prisma.actionLog.findMany({
      where: { userId, actionType: 'tool_knowledge_check', completed: true },
      orderBy: { completedAt: 'asc' },
      select: { completedAt: true, metadata: true },
    });
    // Recent refreshers, to avoid re-serving the same one within a week.
    const recentRefreshers = await prisma.actionLog.findMany({
      where: {
        userId,
        actionType: 'tool_refresher',
        completed: true,
        completedAt: { gte: sevenDaysAgo },
      },
      select: { metadata: true },
    });
    const refreshedRecently = new Set<string>();
    for (const r of recentRefreshers) {
      const s = (r.metadata as any)?.slug;
      if (s) refreshedRecently.add(s);
    }

    let refresher: { slug: string; toolName: string; check: any } | null = null;
    for (const c of checks) {
      const slug = (c.metadata as any)?.slug;
      if (!slug) continue;
      const passedAt = c.completedAt ? c.completedAt.getTime() : 0;
      const isDue = now.getTime() - passedAt >= WEEK; // due after 7 days
      if (!isDue) continue;
      if (refreshedRecently.has(slug)) continue;
      const check = getKnowledgeCheck(slug);
      if (!check) continue;
      const tool = getToolBySlug(slug);
      refresher = { slug, toolName: tool?.name || slug, check };
      break;
    }

    return NextResponse.json({ weeklyStreak, cohort, refresher });
  } catch (error) {
    console.error('Error building retention data:', error);
    return NextResponse.json({ error: 'Failed to load retention data' }, { status: 500 });
  }
}
