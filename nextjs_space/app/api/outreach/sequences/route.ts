export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { listSequencesFor, parseSteps, validateSteps, type SequenceStep } from '@/lib/outreach/sequences';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';

function shape(seq: { id: string; name: string; description: string | null; steps: unknown; isSystem: boolean; isDefault: boolean; userId: string | null; createdAt: Date }) {
  return {
    id: seq.id,
    name: seq.name,
    description: seq.description,
    steps: parseSteps(seq.steps),
    isSystem: seq.isSystem,
    isDefault: seq.isDefault,
    editable: !seq.isSystem,
    createdAt: seq.createdAt,
  };
}

/** GET /api/outreach/sequences — sequences visible to the member + their runs. */
export async function GET() {
  const { user, response } = await requireSender();
  if (!user) return response;
  const preview = freeUserPreviewActive(await auth());
  const allSeqs = await listSequencesFor(user.id);
  const sequences = preview ? allSeqs.filter((s) => s.isSystem) : allSeqs;
  const runs = preview ? [] : await prisma.followUpSequenceRun.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  const contactIds = Array.from(new Set(runs.map((r) => r.contactId)));
  const contacts = contactIds.length ? await prisma.referralContact.findMany({ where: { id: { in: contactIds } }, select: { id: true, name: true, practiceName: true, email: true, stage: true } }) : [];
  const contactById = new Map(contacts.map((c) => [c.id, c]));
  const limits = getPlanLimits(user.plan);
  const active = runs.filter((r) => r.status === 'active').length;
  return NextResponse.json({
    sequences: sequences.map(shape),
    runs: runs.map((r) => ({
      id: r.id,
      sequenceId: r.sequenceId,
      sequenceName: r.sequenceName,
      status: r.status,
      currentStep: r.currentStep,
      totalSteps: r.totalSteps,
      nextSendAt: r.nextSendAt,
      lastSentAt: r.lastSentAt,
      completedAt: r.completedAt,
      stoppedReason: r.stoppedReason,
      pausedAt: r.pausedAt,
      createdAt: r.createdAt,
      contact: contactById.get(r.contactId) ?? null,
    })),
    limits: {
      activeEnrollments: limits.activeSequenceEnrollments,
      activeNow: active,
      customSequences: limits.customSequences,
      customUsed: sequences.filter((s) => !s.isSystem).length,
      handwrittenSteps: limits.brandedEmail,
    },
  });
}

function readSteps(raw: unknown): SequenceStep[] {
  return parseSteps(raw);
}

/** POST /api/outreach/sequences — create a custom sequence { name, description?, steps[] }. */
export async function POST(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 80) : '';
  if (!name) return NextResponse.json({ error: 'Give the sequence a name.' }, { status: 400 });
  const limits = getPlanLimits(user.plan);
  const own = await prisma.outreachSequence.count({ where: { userId: user.id, isActive: true } });
  if (!isUnlimited(limits.customSequences) && own >= limits.customSequences) {
    return NextResponse.json({ error: `Your plan allows ${limits.customSequences} custom sequence${limits.customSequences === 1 ? '' : 's'}. Upgrade to add more.`, upgrade: true }, { status: 403 });
  }
  const steps = readSteps(b.steps);
  const errors = validateSteps(steps, user.plan);
  if (errors.length) return NextResponse.json({ error: errors.join(' '), errors }, { status: 422 });
  const seq = await prisma.outreachSequence.create({
    data: {
      userId: user.id,
      name,
      description: typeof b.description === 'string' ? b.description.trim().slice(0, 300) : null,
      steps: steps as unknown as object[],
      isSystem: false,
      isDefault: false,
      isActive: true,
    },
  });
  return NextResponse.json({ sequence: shape(seq) });
}

/** PATCH /api/outreach/sequences — update own sequence { id, name?, description?, steps? }. */
export async function PATCH(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  const id = typeof b.id === 'string' ? b.id : '';
  const seq = await prisma.outreachSequence.findFirst({ where: { id, userId: user.id, isSystem: false } });
  if (!seq) return NextResponse.json({ error: 'Sequence not found or not editable.' }, { status: 404 });
  const data: { name?: string; description?: string | null; steps?: object[] } = {};
  if (typeof b.name === 'string' && b.name.trim()) data.name = b.name.trim().slice(0, 80);
  if (typeof b.description === 'string') data.description = b.description.trim().slice(0, 300) || null;
  if (Array.isArray(b.steps)) {
    const steps = readSteps(b.steps);
    const errors = validateSteps(steps, user.plan);
    if (errors.length) return NextResponse.json({ error: errors.join(' '), errors }, { status: 422 });
    data.steps = steps as unknown as object[];
  }
  const updated = await prisma.outreachSequence.update({ where: { id: seq.id }, data });
  return NextResponse.json({ sequence: shape(updated) });
}

/** DELETE /api/outreach/sequences?id= — archive own sequence (runs in progress keep going). */
export async function DELETE(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const id = req.nextUrl.searchParams.get('id') || '';
  const seq = await prisma.outreachSequence.findFirst({ where: { id, userId: user.id, isSystem: false } });
  if (!seq) return NextResponse.json({ error: 'Sequence not found or not editable.' }, { status: 404 });
  await prisma.outreachSequence.update({ where: { id: seq.id }, data: { isActive: false } });
  return NextResponse.json({ ok: true });
}
