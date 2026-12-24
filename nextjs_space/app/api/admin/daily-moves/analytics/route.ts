export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

// GET /api/admin/daily-moves/analytics?days=30
// Returns the interaction pipeline (shown -> do_now -> later -> not_relevant -> completed),
// overall and per-move, over the selected window.
export async function GET(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  void admin;

  const url = new URL(req.url);
  const days = Math.min(Math.max(parseInt(url.searchParams.get('days') || '30'), 1), 365);
  const since = new Date();
  since.setDate(since.getDate() - days);

  const [grouped, templates] = await Promise.all([
    prisma.moveInteraction.groupBy({
      by: ['actionType', 'event'],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
    }),
    prisma.moveTemplate.findMany({ select: { actionType: true, title: true, category: true, isActive: true } }),
  ]);

  const EVENTS = ['shown', 'do_now', 'later', 'not_relevant', 'completed'] as const;
  type Counts = Record<(typeof EVENTS)[number], number>;
  const emptyCounts = (): Counts => ({ shown: 0, do_now: 0, later: 0, not_relevant: 0, completed: 0 });

  const byType = new Map<string, Counts>();
  const overall = emptyCounts();
  for (const row of grouped) {
    const ev = row.event as (typeof EVENTS)[number];
    if (!EVENTS.includes(ev)) continue;
    const c = byType.get(row.actionType) ?? emptyCounts();
    c[ev] += row._count._all;
    byType.set(row.actionType, c);
    overall[ev] += row._count._all;
  }

  const titleMap = new Map(templates.map((t) => [t.actionType, t]));
  const perMove = Array.from(byType.entries())
    .map(([actionType, counts]) => {
      const tpl = titleMap.get(actionType);
      const completionRate = counts.shown > 0 ? Math.round((counts.completed / counts.shown) * 100) : 0;
      return {
        actionType,
        title: tpl?.title ?? actionType,
        category: tpl?.category ?? '—',
        isActive: tpl?.isActive ?? false,
        ...counts,
        completionRate,
      };
    })
    .sort((a, b) => b.shown - a.shown);

  const completionRate = overall.shown > 0 ? Math.round((overall.completed / overall.shown) * 100) : 0;
  const actedRate = overall.shown > 0 ? Math.round(((overall.do_now + overall.completed) / overall.shown) * 100) : 0;

  return NextResponse.json({
    days,
    overall: { ...overall, completionRate, actedRate },
    perMove,
  });
}
