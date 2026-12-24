export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import type { Prisma } from '@prisma/client';
import { liveMetrics, looksLikeRotState } from '@/lib/advanced/rotation-live';
import { rotationEntitled } from '@/lib/advanced/rotation-access';

const ZIP_RE = /^\d{5}$/;
const MAX_STATE_BYTES = 200_000;

async function userId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

function cycleInput(uid: string, s: Record<string, unknown>) {
  return {
    userId: uid,
    cycle: Number(s.cycle) || 1,
    anchorZip: String(s.anchorZip),
    testZip: String(s.testZip),
    liveAt: typeof s.liveAt === 'string' ? s.liveAt : null,
    cycleLen: Number(s.cycleLen) || 60,
  };
}

async function payload(uid: string) {
  const [program, profile] = await Promise.all([
    prisma.rotationProgram.findUnique({ where: { userId: uid } }),
    prisma.practiceProfile.findUnique({ where: { userId: uid }, select: { listingSlug: true } }),
  ]);
  const state = program && looksLikeRotState(program.state) ? program.state : null;
  let metrics: Awaited<ReturnType<typeof liveMetrics>> | null = null;
  let inquiries: { id: string; zip: string; slot: string; note: string | null; createdAt: string }[] = [];
  if (state && program?.live) {
    const input = cycleInput(uid, state);
    const [m, q] = await Promise.all([
      liveMetrics(input),
      prisma.rotationInquiry.findMany({ where: { userId: uid, cycle: input.cycle }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, zip: true, slot: true, note: true, createdAt: true } }),
    ]);
    metrics = m;
    inquiries = q.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  }
  return { state, live: program?.live ?? false, listingSlug: profile?.listingSlug ?? null, metrics, inquiries, updatedAt: program?.updatedAt?.toISOString() ?? null };
}

/** GET → persisted rotation state + real metrics (live mode) for the signed-in member. */
export async function GET() {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!(await rotationEntitled({ id: uid }))) return NextResponse.json({ error: 'Smart Rotation is a Pro feature.' }, { status: 403 });
  try {
    return NextResponse.json(await payload(uid));
  } catch (e) {
    console.error('[smart-rotation/state GET]', e);
    return NextResponse.json({ error: 'Could not load your rotation program.' }, { status: 500 });
  }
}

/** PUT { state, live? } → persist the rotation state (server copy wins on other devices). */
export async function PUT(req: NextRequest) {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!(await rotationEntitled({ id: uid }))) return NextResponse.json({ error: 'Smart Rotation is a Pro feature.' }, { status: 403 });
  let body: { state?: unknown; live?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  if (!looksLikeRotState(body.state)) return NextResponse.json({ error: 'Invalid rotation state' }, { status: 400 });
  if (JSON.stringify(body.state).length > MAX_STATE_BYTES) return NextResponse.json({ error: 'State too large' }, { status: 413 });
  const live = typeof body.live === 'boolean' ? body.live : undefined;
  const state = body.state as Prisma.InputJsonValue;
  try {
    const program = await prisma.rotationProgram.upsert({
      where: { userId: uid },
      create: { userId: uid, state, live: live ?? false },
      update: { state, ...(live === undefined ? {} : { live }) },
      select: { live: true, updatedAt: true },
    });
    return NextResponse.json({ ok: true, live: program.live, updatedAt: program.updatedAt.toISOString() });
  } catch (e) {
    console.error('[smart-rotation/state PUT]', e);
    return NextResponse.json({ error: 'Could not save your rotation program.' }, { status: 500 });
  }
}

/**
 * POST { action: 'inquiry', slot, zip, note? } → log an inquiry for the current cycle.
 * POST { action: 'inquiry_delete', id }        → remove one.
 * Returns the refreshed payload.
 */
export async function POST(req: NextRequest) {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!(await rotationEntitled({ id: uid }))) return NextResponse.json({ error: 'Smart Rotation is a Pro feature.' }, { status: 403 });
  let body: { action?: string; slot?: string; zip?: string; note?: string; id?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  try {
    const program = await prisma.rotationProgram.findUnique({ where: { userId: uid } });
    const state = program && looksLikeRotState(program.state) ? program.state : null;
    if (!state || !program?.live) return NextResponse.json({ error: 'Turn on live tracking first.' }, { status: 400 });
    const cycle = Number(state.cycle) || 1;

    if (body.action === 'inquiry') {
      const slot = body.slot === 'anchor' || body.slot === 'test' ? body.slot : null;
      const zip = String(body.zip || '');
      if (!slot || !ZIP_RE.test(zip)) return NextResponse.json({ error: 'Pick the area the inquiry came from.' }, { status: 400 });
      const expected = slot === 'anchor' ? state.anchorZip : state.testZip;
      if (zip !== expected) return NextResponse.json({ error: 'That ZIP is not in the current cycle.' }, { status: 400 });
      const count = await prisma.rotationInquiry.count({ where: { userId: uid, cycle } });
      if (count >= 500) return NextResponse.json({ error: 'Inquiry limit reached for this cycle.' }, { status: 429 });
      await prisma.rotationInquiry.create({ data: { userId: uid, cycle, zip, slot, note: body.note ? String(body.note).slice(0, 200) : null } });
      return NextResponse.json(await payload(uid));
    }
    if (body.action === 'inquiry_delete') {
      const id = String(body.id || '');
      if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
      await prisma.rotationInquiry.deleteMany({ where: { id, userId: uid } });
      return NextResponse.json(await payload(uid));
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e) {
    console.error('[smart-rotation/state POST]', e);
    return NextResponse.json({ error: 'Could not update your rotation program.' }, { status: 500 });
  }
}
