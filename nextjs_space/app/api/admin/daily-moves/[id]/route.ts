export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';

// PATCH /api/admin/daily-moves/[id] — update a move template
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const existing = await prisma.moveTemplate.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Move not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};
  if (typeof body.category === 'string') data.category = body.category;
  if (typeof body.title === 'string') data.title = body.title;
  if (typeof body.description === 'string') data.description = body.description;
  if ('whyItAppears' in body) data.whyItAppears = body.whyItAppears ? String(body.whyItAppears) : null;
  if (typeof body.duration === 'string') data.duration = body.duration;
  if (['easy', 'medium', 'hard'].includes(body.difficulty)) data.difficulty = body.difficulty;
  if (Number.isFinite(body.points)) data.points = Math.max(0, Math.round(body.points));
  if (Number.isFinite(body.sortOrder)) data.sortOrder = Math.round(body.sortOrder);
  if (typeof body.proOnly === 'boolean') data.proOnly = body.proOnly;
  if (typeof body.isActive === 'boolean') data.isActive = body.isActive;

  // actionType can change but must stay unique.
  if (typeof body.actionType === 'string' && body.actionType !== existing.actionType) {
    const dup = await prisma.moveTemplate.findFirst({ where: { actionType: body.actionType, id: { not: id } } });
    if (dup) return NextResponse.json({ error: `A move with action type "${body.actionType}" already exists.` }, { status: 409 });
    data.actionType = body.actionType;
  }

  const updated = await prisma.moveTemplate.update({ where: { id }, data });

  await logAdminAction(admin, {
    action: 'daily_move.update',
    targetType: 'move_template',
    targetId: id,
    summary: `updated Daily Move “${updated.title}”`,
    meta: { changed: Object.keys(data) },
  });

  return NextResponse.json({ template: updated });
}

// DELETE /api/admin/daily-moves/[id] — remove a move template.
// Safe because member completions live in ActionLog (keyed by actionType), not here.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { admin, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const existing = await prisma.moveTemplate.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Move not found' }, { status: 404 });

  await prisma.moveTemplate.delete({ where: { id } });

  await logAdminAction(admin, {
    action: 'daily_move.delete',
    targetType: 'move_template',
    targetId: id,
    summary: `deleted Daily Move “${existing.title}”`,
    meta: { actionType: existing.actionType },
  });

  return NextResponse.json({ success: true });
}
