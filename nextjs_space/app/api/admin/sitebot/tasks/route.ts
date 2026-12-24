export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logActivity } from '@/lib/admin/sitebot/ops';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const tasks = await prisma.siteBotTask.findMany({ orderBy: [{ completed: 'asc' }, { createdAt: 'desc' }] });
  return NextResponse.json(tasks, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { name, frequency, priority, dueDate } = (await request.json()) ?? {};
    if (!name || !String(name).trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    const task = await prisma.siteBotTask.create({
      data: { name: String(name).trim(), frequency: frequency ?? 'one-time', priority: priority ?? 'medium', dueDate: dueDate ? new Date(dueDate) : null, createdById: gate.admin.id },
    });
    await logActivity('task_created', `Created task: "${task.name}"`, gate.admin.name || gate.admin.email);
    return NextResponse.json(task, { status: 201 });
  } catch (err) {
    console.error('[sitebot] create task failed', err);
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
  }
}
