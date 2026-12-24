export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { LISTING_MAIL_DOMAIN } from '@/lib/listings/mailbox';
import { inboundMailLive } from '@/lib/outreach/reply-address';
import {
  FORWARD_EMAIL_WEBHOOK_PATH, createDomain, ensureCatchAllAlias, ensureForwardEmailAlias, forwardEmailConfigured,
  getAlias, getDomain, listingWebhookUrl, verifyDomainRecords, webhookBase,
} from '@/lib/mail/forward-email';

const BATCH = 40;

function maskedWebhook() {
  const url = listingWebhookUrl();
  return url ? url.replace(/([?&]key=)[^&]+/, '$1•••') : null;
}

async function counts() {
  const [listings, listingsAliased, replies, repliesAliased] = await Promise.all([
    prisma.listingMailbox.count(),
    prisma.listingMailbox.count({ where: { forwardEmailAliasId: { not: null } } }),
    prisma.outreachMailbox.count(),
    prisma.outreachMailbox.count({ where: { forwardEmailAliasId: { not: null } } }),
  ]);
  return { listings, listingsAliased, replies, repliesAliased };
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function GET() {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const base = webhookBase();
  const status: Record<string, unknown> = {
    configured: forwardEmailConfigured(),
    webhookKeySet: !!process.env.FORWARD_EMAIL_WEBHOOK_KEY?.trim(),
    sharedKeySet: !!process.env.LISTING_MAIL_SECRET?.trim(),
    domain: LISTING_MAIL_DOMAIN,
    webhookUrl: maskedWebhook(),
    webhookProblem: base.problem,
    inboundLive: await inboundMailLive(),
    counts: await counts(),
  };
  if (!status.configured) return NextResponse.json(status);
  try {
    const d = await getDomain();
    status.domainAdded = !!d;
    if (d) {
      status.domainInfo = { plan: d.plan ?? null, hasMx: d.has_mx_record ?? null, hasTxt: d.has_txt_record ?? null, zoneFile: typeof d.zone_file === 'string' ? d.zone_file : null };
      const catchAll = await getAlias('*');
      status.catchAll = catchAll
        ? { present: true, enabled: catchAll.is_enabled !== false, toApp: (catchAll.recipients || []).some((r) => r.includes(FORWARD_EMAIL_WEBHOOK_PATH)), otherRecipients: (catchAll.recipients || []).filter((r) => !r.includes(FORWARD_EMAIL_WEBHOOK_PATH)) }
        : { present: false };
    }
  } catch (e) {
    status.apiError = errMsg(e);
  }
  return NextResponse.json(status);
}

export async function POST(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  if (!forwardEmailConfigured()) return NextResponse.json({ error: 'Add the Forward Email API token first.' }, { status: 400 });
  const { action } = await req.json().catch(() => ({ action: null }));

  if (action === 'verify') {
    try {
      const result = await verifyDomainRecords();
      const message = typeof result === 'string' ? result : (result as { message?: string })?.message || 'DNS records look good.';
      return NextResponse.json({ ok: true, message });
    } catch (e) {
      return NextResponse.json({ ok: false, error: errMsg(e) }, { status: 200 });
    }
  }

  if (action !== 'sync') return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  const base = webhookBase();
  if (!base.base) return NextResponse.json({ error: base.problem }, { status: 400 });

  try {
    let domainCreated = false;
    if (!(await getDomain())) { await createDomain(); domainCreated = true; }
    await ensureCatchAllAlias();

    const failures: string[] = [];
    let created = 0;
    const listingBoxes = await prisma.listingMailbox.findMany({ where: { forwardEmailAliasId: null }, select: { id: true, address: true }, take: BATCH, orderBy: { createdAt: 'asc' } });
    for (const box of listingBoxes) {
      try {
        const alias = await ensureForwardEmailAlias(box.address, 'listings');
        await prisma.listingMailbox.update({ where: { id: box.id }, data: { forwardEmailAliasId: alias.id } });
        created++;
      } catch (e) { failures.push(`${box.address}: ${errMsg(e)}`); }
    }
    const replyBoxes = await prisma.outreachMailbox.findMany({ where: { forwardEmailAliasId: null }, select: { id: true, address: true }, take: BATCH, orderBy: { createdAt: 'asc' } });
    for (const box of replyBoxes) {
      try {
        const alias = await ensureForwardEmailAlias(box.address, 'replies');
        await prisma.outreachMailbox.update({ where: { id: box.id }, data: { forwardEmailAliasId: alias.id } });
        created++;
      } catch (e) { failures.push(`${box.address}: ${errMsg(e)}`); }
    }

    const c = await counts();
    const remaining = (c.listings - c.listingsAliased) + (c.replies - c.repliesAliased);
    await logAdminAction(admin, {
      action: 'forward_email.sync', targetType: 'mail_domain', targetId: LISTING_MAIL_DOMAIN,
      summary: `Forward Email sync: catch-all ready, ${created} member address${created === 1 ? '' : 'es'} registered${failures.length ? `, ${failures.length} failed` : ''}`,
      meta: { domainCreated, created, failures: failures.slice(0, 10), remaining },
    });
    return NextResponse.json({ ok: true, domainCreated, created, failed: failures.length, firstError: failures[0] || null, remaining, counts: c });
  } catch (e) {
    console.error('[admin/forward-email] sync failed', e);
    return NextResponse.json({ error: errMsg(e) }, { status: 502 });
  }
}
