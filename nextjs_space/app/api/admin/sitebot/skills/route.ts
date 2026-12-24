export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { ensureDefaultSkills } from '@/lib/admin/sitebot/skills';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  await ensureDefaultSkills();
  const skills = await prisma.siteBotSkill.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  return NextResponse.json(skills, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const body = await request.json();
    const name = String(body?.name ?? '').trim();
    if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const existing = await prisma.siteBotSkill.findUnique({ where: { key } });
    if (existing) return NextResponse.json({ error: 'A skill with this name already exists' }, { status: 409 });
    const max = await prisma.siteBotSkill.aggregate({ _max: { sortOrder: true } });
    const skill = await prisma.siteBotSkill.create({
      data: {
        key, name,
        pillar: body?.pillar ?? 'directory',
        description: body?.description ?? '',
        promptTemplate: body?.promptTemplate ?? '',
        minWords: Number(body?.minWords ?? 150),
        maxWords: Number(body?.maxWords ?? 250),
        tone: body?.tone ?? 'warm, professional',
        mustInclude: Array.isArray(body?.mustInclude) ? body.mustInclude : [],
        avoid: Array.isArray(body?.avoid) ? body.avoid : [],
        active: body?.active ?? true,
        sortOrder: (max._max.sortOrder ?? 0) + 1,
      },
    });
    return NextResponse.json(skill, { status: 201 });
  } catch (err) {
    console.error('[sitebot] create skill error:', err);
    return NextResponse.json({ error: 'Failed to create skill' }, { status: 500 });
  }
}
