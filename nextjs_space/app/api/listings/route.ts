export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { buildListingsState, getOrCreateCopyPack, loadMasterProfile, markListingsSeen } from '@/lib/listings/server';
import { requestOrigin } from '@/lib/listings/origin';
import { freeUserPreviewActive } from '@/lib/preview-actor';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const preview = freeUserPreviewActive(session);
    const state = await buildListingsState(session.user.id, requestOrigin(req), { empty: preview });
    // Stamp "seen by member" after the payload is built so the response is never delayed by it.
    if (!preview) void markListingsSeen(session.user.id);
    return NextResponse.json(state);
  } catch (e: any) {
    console.error('[listings GET]', e);
    return NextResponse.json({ error: e?.message || 'Failed to load listings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');

    if (action === 'generate-pack') {
      const { mp } = await loadMasterProfile(session.user.id);
      if (!mp.bio && !mp.specialties.length) {
        return NextResponse.json({ error: 'Add a short bio or your specialties to your profile first — the copy is written from it.' }, { status: 400 });
      }
      const result = await getOrCreateCopyPack(session.user.id, mp, !!body?.force);
      return NextResponse.json(result);
    }

    if (action === 'approve-pack') {
      const row = await prisma.listingCopyPack.findUnique({ where: { userId: session.user.id } });
      if (!row) return NextResponse.json({ error: 'No copy pack yet' }, { status: 404 });
      await prisma.listingCopyPack.update({ where: { userId: session.user.id }, data: { approvedAt: new Date() } });
      return NextResponse.json({ ok: true });
    }

    if (action === 'save-pack') {
      const pack = body?.pack;
      if (!pack || typeof pack !== 'object') return NextResponse.json({ error: 'Missing pack' }, { status: 400 });
      const { sanitizePack } = await import('@/lib/listings/copy-pack');
      const clean = sanitizePack(pack);
      const { mp } = await loadMasterProfile(session.user.id);
      const { profileHash } = await import('@/lib/listings/copy-pack');
      const saved = await prisma.listingCopyPack.upsert({
        where: { userId: session.user.id },
        update: { pack: clean as any, approvedAt: new Date() },
        create: { userId: session.user.id, pack: clean as any, profileHash: profileHash(mp), version: 1, approvedAt: new Date() },
      });
      return NextResponse.json({ pack: clean, version: saved.version, stale: false, approvedAt: saved.approvedAt });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('[listings POST]', e);
    return NextResponse.json({ error: e?.message || 'Request failed' }, { status: 500 });
  }
}
