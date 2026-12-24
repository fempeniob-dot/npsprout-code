export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';

// GET /api/admin/daily-moves — list all move templates (the library)
export async function GET() {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  void admin;

  const templates = await prisma.moveTemplate.findMany({
    orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }],
  });
  return NextResponse.json({ templates });
}

// POST /api/admin/daily-moves — create a new move template
export async function POST(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (response) return response;

  const body = await req.json().catch(() => ({}));
  const {
    category, title, description, whyItAppears, actionType,
    points, difficulty, duration, proOnly, sortOrder, isActive,
  } = body ?? {};

  if (!title || !actionType || !category) {
    return NextResponse.json({ error: 'title, category and actionType are required' }, { status: 400 });
  }

  // actionType must be unique-ish for completion matching; reject exact duplicates.
  const existing = await prisma.moveTemplate.findFirst({ where: { actionType } });
  if (existing) {
    return NextResponse.json({ error: `A move with action type "${actionType}" already exists.` }, { status: 409 });
  }

  const created = await prisma.moveTemplate.create({
    data: {
      category: String(category),
      title: String(title),
      description: String(description ?? ''),
      whyItAppears: whyItAppears ? String(whyItAppears) : null,
      actionType: String(actionType),
      points: Number.isFinite(points) ? Math.max(0, Math.round(points)) : 10,
      difficulty: ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'easy',
      duration: String(duration ?? '5 min'),
      proOnly: Boolean(proOnly),
      sortOrder: Number.isFinite(sortOrder) ? Math.round(sortOrder) : 0,
      isActive: isActive === undefined ? true : Boolean(isActive),
    },
  });

  await logAdminAction(admin, {
    action: 'daily_move.create',
    targetType: 'move_template',
    targetId: created.id,
    summary: `created Daily Move “${created.title}”`,
    meta: { actionType: created.actionType, isActive: created.isActive },
  });

  return NextResponse.json({ template: created });
}
