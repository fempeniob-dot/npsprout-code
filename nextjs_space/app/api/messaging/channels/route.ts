export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { fakeProvidersEnabled, getInboxFlags } from '@/lib/messaging/flags';
import {
  connectPretendNumber,
  disconnectMemberChannel,
  disconnectSmsNumber,
  ensureWebsiteChannel,
  listMemberChannels,
  previewMemberChannels,
  readWebsiteChatState,
  serializeChannelView,
} from '@/lib/messaging/channels';
import { pretendTextsEnabled } from '@/lib/messaging/providers/simulated';
import { BuilderError } from '@/lib/visual-builder/server';
import { changeSettings, NOT_CONFIRMED } from '@/lib/website-workspace/settings';
import type { ChannelPatchRequest } from '@/lib/messaging/channel-contracts';

const HEADERS = { 'Cache-Control': 'private, no-store' };

// GET /api/messaging/channels — channel statuses and feature flags for the signed-in practice.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: HEADERS });
  if (freeUserPreviewActive(session)) {
    return NextResponse.json(previewMemberChannels(), { status: 200, headers: HEADERS });
  }
  return NextResponse.json(await listMemberChannels(userId), { status: 200, headers: HEADERS });
}

// PATCH /api/messaging/channels — toggle website chat draft switch, connect a pretend texting number, or safely disconnect a channel.
export async function PATCH(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: HEADERS });
  if (freeUserPreviewActive(session)) {
    return NextResponse.json({ error: 'Changes cannot be saved in preview mode.' }, { status: 403, headers: HEADERS });
  }

  const raw = (await req.json().catch(() => null)) as Partial<ChannelPatchRequest> | null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return NextResponse.json({ error: 'Invalid channel request.' }, { status: 400, headers: HEADERS });
  }

  const flags = getInboxFlags();

  if (raw.kind === 'website') {
    if (typeof (raw as { enabled?: unknown }).enabled !== 'boolean') {
      return NextResponse.json({ error: 'Choose on or off for website chat.' }, { status: 400, headers: HEADERS });
    }
    if (!flags.webChat) {
      return NextResponse.json({ error: 'Website chat is not available yet.' }, { status: 403, headers: HEADERS });
    }
    const enabled = (raw as { enabled: boolean }).enabled;
    const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true } });
    const visual = website
      ? await prisma.visualWebsite.findFirst({ where: { id: website.id, userId }, select: { id: true } })
      : null;
    if (!website || !visual) {
      return NextResponse.json({ error: 'Create a website draft first before turning on website chat.' }, { status: 404, headers: HEADERS });
    }

    try {
      // The channel first: if the draft then fails, nothing has changed for the member and the same request can be repeated.
      const channelRow = await ensureWebsiteChannel(userId);
      const problem = await changeSettings(website.id, { id: userId, name: session.user?.name ?? null }, { websiteChat: enabled });
      if (problem) {
        const status = problem.code === 'changed' || problem.code === 'taken' ? 409 : problem.code === 'failed' ? 500 : 400;
        return NextResponse.json({ error: problem.error }, { status, headers: HEADERS });
      }
      const websiteState = await readWebsiteChatState(userId);
      const channel = serializeChannelView('website', { flags, canSimulate: fakeProvidersEnabled(), channel: channelRow, websiteState });
      return NextResponse.json(
        { ok: true, channel, live: websiteState.liveEnabled, needsPublish: websiteState.needsPublish },
        { status: 200, headers: HEADERS },
      );
    } catch (e) {
      if (e instanceof BuilderError && e.status < 500) return NextResponse.json({ error: e.message }, { status: e.status, headers: HEADERS });
      console.error('[messaging/channels]', e instanceof Error ? e.name : 'failed');
      return NextResponse.json({ error: NOT_CONFIRMED }, { status: 500, headers: HEADERS });
    }
  }

  if (raw.kind === 'facebook' || raw.kind === 'instagram' || raw.kind === 'whatsapp') {
    if ((raw as { action?: unknown }).action !== 'disconnect') {
      return NextResponse.json({ error: 'Invalid channel action.' }, { status: 400, headers: HEADERS });
    }
    try {
      const channel = await disconnectMemberChannel(userId, raw.kind);
      return NextResponse.json({ ok: true, channel }, { status: 200, headers: HEADERS });
    } catch (e) {
      console.error('[messaging/channels]', e instanceof Error ? e.name : 'failed');
      return NextResponse.json({ error: 'The channel was not disconnected. Try again.' }, { status: 500, headers: HEADERS });
    }
  }

  if (raw.kind === 'sms') {
    const action = (raw as { action?: unknown }).action;
    if (action !== 'connect_simulated' && action !== 'disconnect') {
      return NextResponse.json({ error: 'Invalid channel action.' }, { status: 400, headers: HEADERS });
    }
    if (!flags.sms) {
      return NextResponse.json({ error: 'Texting is not available yet.' }, { status: 403, headers: HEADERS });
    }
    if (action === 'connect_simulated' && !pretendTextsEnabled()) {
      return NextResponse.json({ error: 'Simulated texting is not enabled.' }, { status: 403, headers: HEADERS });
    }
    try {
      const r = action === 'disconnect' ? await disconnectSmsNumber(userId) : await connectPretendNumber(userId);
      return NextResponse.json(r.ok ? { ok: true, channel: r.channel } : { error: r.error }, { status: r.ok ? 200 : 409, headers: HEADERS });
    } catch (e) {
      console.error('[messaging/channels]', e instanceof Error ? e.name : 'failed');
      return NextResponse.json({ error: 'The texting number was not changed. Try again.' }, { status: 500, headers: HEADERS });
    }
  }

  return NextResponse.json({ error: 'Unknown channel.' }, { status: 400, headers: HEADERS });
}
