export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logActivity } from '@/lib/admin/sitebot/ops';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    const { name, frequency, priority, dueDate, completed } = (await request.json()) ?? {};
    const existing = await prisma.siteBotTask.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    const isCompleting = completed === true && !existing.completed;
    const task = await prisma.siteBotTask.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(frequency !== undefined && { frequency }),
        ...(priority !== undefined && { priority }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        ...(completed !== undefined && { completed, completedAt: completed ? new Date() : null, ...(isCompleting && { streak: existing.streak + 1 }) }),
      },
    });
    if (isCompleting) await logActivity('task_completed', `Completed task: "${task.name}"`, gate.admin.name || gate.admin.email);
    return NextResponse.json(task);
  } catch (err) {
    console.error('[sitebot] update task failed', err);
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    await prisma.siteBotTask.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
