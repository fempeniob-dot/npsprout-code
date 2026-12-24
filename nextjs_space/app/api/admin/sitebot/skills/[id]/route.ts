export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    const body = await request.json();
    const data: Record<string, unknown> = {};
    for (const k of ['name', 'pillar', 'description', 'promptTemplate', 'tone'] as const) {
      if (typeof body?.[k] === 'string') data[k] = body[k];
    }
    if (body?.minWords !== undefined) data.minWords = Number(body.minWords);
    if (body?.maxWords !== undefined) data.maxWords = Number(body.maxWords);
    if (Array.isArray(body?.mustInclude)) data.mustInclude = body.mustInclude;
    if (Array.isArray(body?.avoid)) data.avoid = body.avoid;
    if (typeof body?.active === 'boolean') data.active = body.active;
    const skill = await prisma.siteBotSkill.update({ where: { id }, data });
    return NextResponse.json(skill);
  } catch (err) {
    console.error('[sitebot] update skill error:', err);
    return NextResponse.json({ error: 'Failed to update skill' }, { status: 500 });
  }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    await prisma.siteBotSkill.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete skill' }, { status: 500 });
  }
}
