import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { commandSchema, createSchema, preferencesSchema, canonicalChannel, channelSchema, StudioError } from '@/lib/content-studio/contracts';
import { applyCommand, createDraft, loadFacts, payload, presented, requireStudio, studioFailure } from '@/lib/content-studio/server';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const userId = await requireStudio();
    const q = req.nextUrl.searchParams;
    const cursor = z.string().max(100).optional().parse(q.get('cursor') || undefined);
    const facts = await loadFacts(userId);
    const rows = await prisma.studioDraft.findMany({ where: { userId }, orderBy: { id: 'asc' }, take: 51, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
    const preferences = await prisma.studioPreferences.findUnique({ where: { userId }, select: { tone: true, audience: true, avoidWords: true } });
    const recent = await prisma.studioDraft.findMany({ where: { userId, status: { in: ['ready_to_post', 'posted'] } }, orderBy: { updatedAt: 'desc' }, take: 20 });
    return NextResponse.json({ items: rows.slice(0, 50).map(row => presented(row, facts, recent.map(payload))), nextCursor: rows.length > 50 ? rows[49].id : null, facts, preferences, generationEnabled: process.env.CONTENT_STUDIO_GENERATION_ENABLED !== 'false' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return studioFailure(error); }
}
export async function POST(req: NextRequest) {
  try {
    const userId = await requireStudio();
    const body = await req.json();
    if (body.action === 'preferences') {
      const data = z.object({ action: z.literal('preferences'), preferences: preferencesSchema }).strict().parse(body);
      await prisma.studioPreferences.upsert({ where: { userId }, create: { userId, ...data.preferences }, update: data.preferences });
      return NextResponse.json({ success: true });
    }
    if (body.action === 'create') {
      const data = z.object({ action: z.literal('create'), draft: createSchema }).strict().parse(body);
      const facts = await loadFacts(userId);
      const item = await prisma.$transaction(async tx => {
        // Lock this user's row so simultaneous create/import/generation requests cannot exceed the cap.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const waiting = await tx.studioDraft.count({ where: { userId, status: 'needs_review', archived: false } });
        if (waiting >= 10) throw new StudioError(409, 'Review or archive drafts first. The review queue is limited to 10.');
        return createDraft(tx, userId, data.draft, facts);
      });
      return NextResponse.json({ item: presented(item, facts) }, { status: 201 });
    }
    if (body.action === 'import') {
      const data = z.object({ action: z.literal('import'), calendarId: z.string().min(1).max(100) }).strict().parse(body);
      const facts = await loadFacts(userId);
      const row = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const legacyKey = `calendar:${data.calendarId}`;
        const existing = await tx.studioDraft.findUnique({ where: { userId_legacyKey: { userId, legacyKey } } });
        if (existing) return existing;
        const source = await tx.contentCalendarItem.findFirst({ where: { id: data.calendarId, userId } });
        if (!source) throw new StudioError(404, 'Calendar item not found.');
        const channel = channelSchema.safeParse(canonicalChannel(source.platform));
        if (!channel.success) throw new StudioError(422, 'This channel is retained in your legacy calendar but is not in the manual pilot.');
        const count = await tx.studioDraft.count({ where: { userId, status: 'needs_review', archived: false } });
        if (count >= 10) throw new StudioError(409, 'Review or archive drafts first. The review queue is limited to 10.');
        return createDraft(tx, userId, { title: source.category || 'Imported calendar draft', body: source.content, channel: channel.data }, facts, legacyKey);
      });
      return NextResponse.json({ item: presented(row, facts) });
    }
    const command = commandSchema.parse(body);
    const result = await prisma.$transaction(tx => applyCommand(tx, userId, command));
    return NextResponse.json(result);
  } catch (error) { return studioFailure(error); }
}
