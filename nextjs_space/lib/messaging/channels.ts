import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { cleanOrigins, newWidgetKey } from '@/lib/brand-voice/admin';
import { DEFAULT_TEMPLATES, DEFAULT_TONE } from '@/lib/brand-voice/playbook';
import { connectedOrigin } from '@/lib/custom-domain/server';
import { getNpMailbox } from '@/lib/np-inbox/mailbox';
import { fakeProvidersEnabled, getInboxFlags, type InboxFlags } from './flags';
import { formatPhone, twilioConfigured } from './twilio';
import { pretendNumberFor, pretendTextsEnabled } from './providers/simulated';
import { isPretendId, pretendMetaEnabled } from './providers/simulated-meta';
import type { ChannelKind, ChannelStatus, ChannelView, ChannelsResponse, MetaSignInKind } from './channel-contracts';

type DbLike = typeof prisma | Prisma.TransactionClient;

type WebsiteDomainRow = {
  customDomain?: string | null;
  customDomainStatus?: string | null;
};

type SafeChannelRow = {
  id: string;
  kind: string;
  name: string;
  widgetKey: string | null;
  status: string;
  lastError: string | null;
  meta: unknown;
  externalId?: string | null;
};

export interface WebsiteChatState {
  hasWebsite: boolean;
  websiteId: string | null;
  draftEnabled: boolean;
  liveEnabled: boolean;
  needsPublish: boolean;
  websiteSettings: WebsiteDomainRow | null;
}

/** Allowed browser origins for a member's website chat: their connected domain, with and without www (the DNS record we ask for is on www). */
export function memberWebsiteOrigins(websiteSettings: WebsiteDomainRow | null | undefined): string[] {
  const origin = connectedOrigin(websiteSettings);
  return origin ? cleanOrigins([origin, origin.replace('https://', 'https://www.')]) : [];
}

/**
 * One BrandVoiceAgent per member, only as a holder for their channels. Automatic AI replies are switched off
 * again on every call (D43). Admin rows (`userId: null`) are untouched. An upsert, because this also runs inside
 * the publishing transaction, where a failed insert would undo the whole publish.
 */
export async function ensureMemberAgent(userId: string, db: DbLike = prisma) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, firstName: true, lastName: true, practiceProfile: { select: { practiceName: true } } },
  });
  const practiceName =
    user?.practiceProfile?.practiceName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.name?.trim() ||
    'Your practice';
  const current = { name: practiceName.slice(0, 80), practiceName: practiceName.slice(0, 120), mode: 'off', voiceApproved: false, crisisAutoSend: false };
  return db.brandVoiceAgent.upsert({
    where: { userId },
    update: current,
    create: { ...current, userId, createdById: userId, tone: { ...DEFAULT_TONE }, templates: { ...DEFAULT_TEMPLATES } },
  });
}

function sameOrigins(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/**
 * Ensures the member's `kind: 'website'` BrandVoiceChannel exists with a widget key and synced origins.
 * Does NOT change `status` unless `opts.active` is explicitly passed, so draft-only toggles never publish live.
 */
export async function ensureWebsiteChannel(
  userId: string,
  opts: { active?: boolean; websiteSettings?: WebsiteDomainRow | null; db?: DbLike } = {},
) {
  const db = opts.db ?? prisma;
  const agent = await ensureMemberAgent(userId, db);
  const ws =
    opts.websiteSettings !== undefined
      ? opts.websiteSettings
      : await db.websiteSettings.findUnique({
          where: { userId },
          select: { customDomain: true, customDomainStatus: true },
        });
  const allowedOrigins = memberWebsiteOrigins(ws);

  const existing = await db.brandVoiceChannel.findFirst({
    where: { userId, kind: 'website' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, kind: true, name: true, widgetKey: true, allowedOrigins: true, status: true, lastError: true, meta: true },
  });

  if (existing) {
    const widgetKey = existing.widgetKey || newWidgetKey();
    const nextStatus = opts.active === undefined ? existing.status : opts.active ? 'active' : 'disabled';
    if (widgetKey !== existing.widgetKey || nextStatus !== existing.status || !sameOrigins(existing.allowedOrigins, allowedOrigins)) {
      return db.brandVoiceChannel.update({
        where: { id: existing.id },
        data: {
          widgetKey,
          allowedOrigins,
          status: nextStatus,
          ...(nextStatus === 'active' ? { lastError: null } : {}),
        },
        select: { id: true, kind: true, name: true, widgetKey: true, allowedOrigins: true, status: true, lastError: true, meta: true },
      });
    }
    return existing;
  }

  return db.brandVoiceChannel.create({
    data: {
      agentId: agent.id,
      userId,
      kind: 'website',
      name: 'Website chat',
      widgetKey: newWidgetKey(),
      allowedOrigins,
      status: opts.active ? 'active' : 'disabled',
      tokenSealed: null,
    },
    select: { id: true, kind: true, name: true, widgetKey: true, allowedOrigins: true, status: true, lastError: true, meta: true },
  });
}

/** Called from website publishing (`markLive` / `markOffline`) to keep the website chat channel in sync. */
export async function syncWebsiteChatLiveStatus(
  db: DbLike,
  userId: string,
  opts: { liveEnabled: boolean; websiteSettings?: WebsiteDomainRow | null },
) {
  if (opts.liveEnabled) {
    await ensureWebsiteChannel(userId, { active: true, websiteSettings: opts.websiteSettings ?? null, db });
    return;
  }
  const existing = await db.brandVoiceChannel.findFirst({
    where: { userId, kind: 'website' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, status: true, allowedOrigins: true },
  });
  if (!existing) return;
  const allowedOrigins = memberWebsiteOrigins(opts.websiteSettings ?? null);
  if (existing.status !== 'disabled' || !sameOrigins(existing.allowedOrigins, allowedOrigins)) {
    await db.brandVoiceChannel.update({
      where: { id: existing.id },
      data: { status: 'disabled', allowedOrigins },
    });
  }
}

/** Reads website chat draft/live status from `VisualWebsite` for one member. */
export async function readWebsiteChatState(userId: string, db: DbLike = prisma): Promise<WebsiteChatState> {
  const ws = await db.websiteSettings.findUnique({
    where: { userId },
    select: { id: true, published: true, customDomain: true, customDomainStatus: true },
  });
  if (!ws) {
    return { hasWebsite: false, websiteId: null, draftEnabled: false, liveEnabled: false, needsPublish: false, websiteSettings: null };
  }
  const visual = await db.visualWebsite.findFirst({
    where: { id: ws.id, userId },
    select: { id: true, draft: true, published: true, publishedAt: true },
  });
  if (!visual) {
    return { hasWebsite: false, websiteId: null, draftEnabled: false, liveEnabled: false, needsPublish: false, websiteSettings: ws };
  }
  const draftEnabled = (visual.draft as { websiteChat?: unknown } | null)?.websiteChat === true;
  const isPublished = Boolean(visual.published && visual.publishedAt);
  const liveEnabled = isPublished && (visual.published as { websiteChat?: unknown } | null)?.websiteChat === true;
  return {
    hasWebsite: true,
    websiteId: visual.id,
    draftEnabled,
    liveEnabled,
    needsPublish: draftEnabled !== liveEnabled,
    websiteSettings: ws,
  };
}

/** WhatsApp also keeps its account, the readable number, and the number's PIN. The PIN is sealed like a token and never leaves the server. */
type AccountMeta = { accountId?: string; tokenEndsAt?: string; wabaId?: string; displayPhone?: string; pinSealed?: string };
export const accountMeta = (meta: unknown): AccountMeta => (meta && typeof meta === 'object' && !Array.isArray(meta) ? (meta as AccountMeta) : {});
/** Meta told us when the permission ends, and that moment has passed. */
export function tokenEnded(meta: unknown, now = Date.now()): boolean {
  const ends = accountMeta(meta).tokenEndsAt;
  return !!ends && !(new Date(ends).getTime() > now);
}
/** Which account this row is for. A disconnected row keeps the id in `meta`, so the account is free for others but we still know it. */
export const accountOf = (row: { externalId?: string | null; meta: unknown }) => row.externalId ?? accountMeta(row.meta).accountId ?? null;

/** The member's connected Messenger, Instagram or WhatsApp account, or null. Earlier, disconnected accounts keep a row of their own for their conversations. */
export const connectedAccount = <T extends { kind: string; status: string; externalId?: string | null }>(rows: T[], kind: string, pretend = pretendMetaEnabled()): T | null =>
  rows.find((row) => row.kind === kind && (row.status === 'active' || row.status === 'error') && !!row.externalId && isPretendId(row.externalId) === pretend) ?? null;

/** Plain words, always ours: Meta's own text is never shown. */
export const needsConnectingAgain = (kind: MetaSignInKind) => `${kind === 'whatsapp' ? 'WhatsApp' : kind === 'facebook' ? 'Messenger' : 'Instagram'} no longer lets us send your replies. Connect it again.`;

function mapSocialStatus(row: SafeChannelRow | null | undefined): ChannelStatus {
  if (!row || row.status === 'disabled') return 'not_connected';
  if (row.status === 'pending') return 'waiting';
  if (row.status === 'error') return 'needs_attention';
  if (row.status === 'active') return tokenEnded(row.meta) ? 'needs_attention' : 'connected';
  return 'not_connected';
}

function displayMetaPhone(meta: unknown): string | null {
  if (!meta || typeof meta !== 'object') return null;
  const v = (meta as { displayPhone?: unknown }).displayPhone;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/**
 * Strictly serializes one channel to `ChannelView` without `tokenSealed` or raw tokens.
 */
export function serializeChannelView(
  kind: ChannelKind,
  opts: {
    flags: InboxFlags;
    canSimulate: boolean;
    channel?: SafeChannelRow | null;
    websiteState?: WebsiteChatState;
    sms?: { number: string; provider: string } | null;
    mailbox?: { address: string | null; live: boolean } | null;
  },
): ChannelView {
  const { flags, canSimulate, channel, websiteState, sms, mailbox } = opts;

  if (kind === 'website') {
    if (!flags.webChat) {
      return { kind: 'website', status: 'not_available', live: false, needsPublish: false, widgetKey: null, lastError: null };
    }
    const draftEnabled = Boolean(websiteState?.draftEnabled);
    const live = Boolean(websiteState?.liveEnabled);
    const needsPublish = draftEnabled !== live;
    return {
      kind: 'website',
      status: draftEnabled ? 'on' : 'off',
      live,
      needsPublish,
      accountName: channel?.name ?? 'Website chat',
      widgetKey: channel?.widgetKey ?? null,
      lastError: channel?.lastError ?? null,
    };
  }

  if (kind === 'sms') {
    if (!flags.sms) return { kind: 'sms', status: 'not_available', accountName: null, canSimulate: false };
    // A pretend number exists only in pretend mode. A real number is not used there.
    const pretend = sms?.provider === 'simulated';
    if (sms && (canSimulate || !pretend)) {
      const ok = canSimulate ? pretend : twilioConfigured();
      return {
        kind: 'sms',
        status: ok ? 'connected' : 'needs_attention',
        accountName: formatPhone(sms.number),
        lastError: ok ? null : 'Texting credentials need attention.',
        canSimulate,
      };
    }
    return { kind: 'sms', status: 'not_connected', accountName: null, lastError: null, canSimulate };
  }

  if (kind === 'email') {
    if (mailbox?.live && mailbox.address) return { kind: 'email', status: 'connected', accountName: mailbox.address };
    if (mailbox?.address) return { kind: 'email', status: 'waiting', accountName: mailbox.address };
    return { kind: 'email', status: 'not_connected', accountName: null };
  }

  const enabled = kind === 'whatsapp' ? flags.whatsapp : flags.meta;
  if (!enabled) return { kind, status: 'not_available', accountName: null, lastError: null, canSimulate: false };
  const status = mapSocialStatus(channel);
  const accountName = kind === 'whatsapp' ? displayMetaPhone(channel?.meta) ?? channel?.name ?? null : channel?.name ?? null;
  return {
    kind,
    status,
    accountName: status === 'not_connected' ? null : accountName,
    lastError: status !== 'needs_attention' ? null : needsConnectingAgain(kind),
    canSimulate,
  };
}

/** Zero-state channel list for admin "New Free User" preview sessions. */
export function previewMemberChannels(env: Record<string, string | undefined> = process.env): ChannelsResponse {
  const flags = getInboxFlags(env);
  const kinds: ChannelKind[] = ['website', 'facebook', 'instagram', 'whatsapp', 'sms', 'email'];
  return {
    channels: kinds.map((kind) => serializeChannelView(kind, { flags, canSimulate: false })),
    flags,
  };
}

/** Lists all six channels for the signed-in practice without ever selecting or returning `tokenSealed`. */
export async function listMemberChannels(
  userId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<ChannelsResponse> {
  const flags = getInboxFlags(env);
  const canSimulate = fakeProvidersEnabled(env), canSimulateHere = pretendTextsEnabled(env);
  const [rows, sms, mailbox, websiteState] = await Promise.all([
    prisma.brandVoiceChannel.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, kind: true, name: true, widgetKey: true, status: true, lastError: true, meta: true, externalId: true },
    }),
    prisma.msgPhoneNumber.findUnique({ where: { userId }, select: { number: true, provider: true } }),
    getNpMailbox(userId),
    readWebsiteChatState(userId),
  ]);

  const byKind = new Map<string, SafeChannelRow>();
  for (const row of rows) if (!byKind.has(row.kind)) byKind.set(row.kind, row);
  const isSocial = (kind: ChannelKind) => kind === 'facebook' || kind === 'instagram' || kind === 'whatsapp';
  const social = (kind: ChannelKind) => (isSocial(kind) ? connectedAccount(rows, kind, canSimulateHere) : byKind.get(kind) ?? null);

  const kinds: ChannelKind[] = ['website', 'facebook', 'instagram', 'whatsapp', 'sms', 'email'];
  const channels = kinds.map((kind) =>
    serializeChannelView(kind, {
      flags,
      canSimulate: kind === 'sms' || isSocial(kind) ? canSimulateHere : canSimulate,
      channel: social(kind),
      websiteState,
      sms,
      mailbox,
    }),
  );
  return { channels, flags };
}

/**
 * Disconnects a member's Meta/WhatsApp channel by clearing `tokenSealed` and disabling it while preserving past threads.
 * The account or number is then free again: nothing comes in for this practice any more, and another practice that
 * manages the account may connect it. The row keeps the account's id in `meta`, so connecting the same account again brings its conversations back.
 * A WhatsApp number also keeps its sealed PIN: without it, the number could not be registered again.
 */
export async function disconnectMemberChannel(
  userId: string,
  kind: MetaSignInKind,
  env: Record<string, string | undefined> = process.env,
): Promise<ChannelView> {
  await prisma.brandVoiceChannel.updateMany({
    where: { userId, kind },
    data: { tokenSealed: null, status: 'disabled', lastError: null },
  });
  const rows = await prisma.brandVoiceChannel.findMany({ where: { userId, kind, status: 'disabled', externalId: { not: null } }, select: { id: true, externalId: true, meta: true } });
  for (const row of rows) {
    const { pinSealed } = accountMeta(row.meta);
    // Only while it is still disconnected: a sign-in that finished at this very moment stays.
    await prisma.brandVoiceChannel.updateMany({ where: { id: row.id, status: 'disabled' }, data: { externalId: null, meta: { accountId: row.externalId!, ...(pinSealed ? { pinSealed } : {}) } } });
  }
  const flags = getInboxFlags(env);
  return serializeChannelView(kind, { flags, canSimulate: pretendTextsEnabled(env), channel: null });
}

type SmsChange = { ok: true; channel: ChannelView } | { ok: false; error: string };
const smsView = (sms: { number: string; provider: string } | null) => serializeChannelView('sms', { flags: getInboxFlags(), canSimulate: pretendTextsEnabled(), sms });

/** Gives the member one pretend number of their own. Asking again returns the same one. */
export async function connectPretendNumber(userId: string): Promise<SmsChange> {
  if (!pretendTextsEnabled()) return { ok: false, error: 'Simulated texting is not enabled.' };
  for (let attempt = 0; attempt < 100; attempt++) {
    const existing = await prisma.msgPhoneNumber.findUnique({ where: { userId }, select: { number: true, provider: true } });
    if (existing && existing.provider !== 'simulated') return { ok: false, error: 'This practice already has a texting number.' };
    if (existing) return { ok: true, channel: smsView(existing) };
    try {
      const made = await prisma.msgPhoneNumber.create({ data: { userId, number: pretendNumberFor(userId, attempt), provider: 'simulated' }, select: { number: true, provider: true } });
      return { ok: true, channel: smsView(made) };
    } catch (e) {
      // Taken by another member, or a second press was a moment earlier: look again, then try the next number.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
  }
  return { ok: false, error: 'No test number is free. Try again.' };
}

/** Removes a pretend number; the conversations stay. A real number is kept: without it, a STOP could no longer be matched to this practice. */
export async function disconnectSmsNumber(userId: string): Promise<SmsChange> {
  await prisma.msgPhoneNumber.deleteMany({ where: { userId, provider: 'simulated' } });
  const real = await prisma.msgPhoneNumber.findUnique({ where: { userId }, select: { number: true } });
  return real ? { ok: false, error: 'Ask our team to disconnect this number.' } : { ok: true, channel: smsView(null) };
}
