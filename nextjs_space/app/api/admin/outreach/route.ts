export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { SANDBOX_KEY, SEQUENCE_SANDBOX_KEY, isEmailSandbox, isSequenceSandbox } from '@/lib/outreach/send';
import { emailHash, isValidEmail, normalizeEmail } from '@/lib/outreach/rules';
import { inboundMailLive } from '@/lib/outreach/reply-address';
import { releaseFactsForEmail, suppressFactsForEmails, suppressionStatusFor } from '@/lib/coref/verify';

/** GET /api/admin/outreach — sandbox flag, global suppression list, recent counts. */
export async function GET() {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [sandbox, sequenceSandbox, inboundLive, suppressions, recent] = await Promise.all([
    isEmailSandbox(),
    isSequenceSandbox(),
    inboundMailLive(),
    prisma.emailSuppression.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.outreachEmail.groupBy({ by: ['status'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
  ]);
  const runs = await prisma.followUpSequenceRun.groupBy({ by: ['status'], _count: { _all: true } });
  const memberIds = Array.from(new Set(suppressions.map((s) => s.userId).filter((x): x is string => Boolean(x))));
  const members = memberIds.length ? await prisma.user.findMany({ where: { id: { in: memberIds } }, select: { id: true, email: true } }) : [];
  const memberEmail = new Map(members.map((m) => [m.id, m.email]));
  return NextResponse.json({
    sandbox,
    sequenceSandbox,
    inboundLive,
    suppressions: suppressions.map((s) => ({ id: s.id, email: s.email, reason: s.reason, scope: s.userId ? 'member' : 'global', member: s.userId ? memberEmail.get(s.userId) ?? null : null, createdAt: s.createdAt })),
    last30Days: Object.fromEntries(recent.map((r) => [r.status, r._count._all])),
    sequenceRuns: Object.fromEntries(runs.map((r) => [r.status, r._count._all])),
  });
}

/**
 * PATCH /api/admin/outreach
 * { action: 'sandbox', enabled: boolean, confirm?: true }  — going live while incoming mail isn't working needs confirm
 * { action: 'sequence_sandbox', enabled: boolean }  — separate gate for the scheduled sequence/follow-up job
 * { action: 'suppress', email, reason? }   — global suppression (every member)
 * { action: 'unsuppress', id }
 */
export async function PATCH(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '');

  if (action === 'sandbox') {
    const enabled = body.enabled !== false;
    const inboundLive = await inboundMailLive();
    if (!enabled && !inboundLive && body.confirm !== true) {
      return NextResponse.json({
        error: 'Incoming mail on npcollaborator.io is not working yet, so replies would go to members’ own inboxes and the Inbox stays empty. Confirm to go live anyway.',
        code: 'inbound_not_live',
      }, { status: 409 });
    }
    await prisma.adminConfig.upsert({
      where: { key: SANDBOX_KEY },
      update: { value: enabled },
      create: { key: SANDBOX_KEY, value: enabled, category: 'outreach', label: 'Email outreach sandbox (emails go only to the member’s own inbox)' },
    });
    await logAdminAction(admin, { action: 'outreach.sandbox', targetType: 'AdminConfig', targetId: SANDBOX_KEY, summary: `Email outreach sandbox ${enabled ? 'on' : 'off'}${!enabled && !inboundLive ? ' (confirmed while incoming mail was not live)' : ''}` });
    return NextResponse.json({ ok: true, sandbox: enabled });
  }

  if (action === 'sequence_sandbox') {
    const enabled = body.enabled !== false;
    await prisma.adminConfig.upsert({
      where: { key: SEQUENCE_SANDBOX_KEY },
      update: { value: enabled },
      create: { key: SEQUENCE_SANDBOX_KEY, value: enabled, category: 'outreach', label: 'Scheduled sequence/follow-up sandbox (separate from interactive outreach)' },
    });
    await logAdminAction(admin, { action: 'outreach.sequence_sandbox', targetType: 'AdminConfig', targetId: SEQUENCE_SANDBOX_KEY, summary: `Scheduled sequence sandbox ${enabled ? 'on' : 'off'}` });
    return NextResponse.json({ ok: true, sequenceSandbox: enabled });
  }

  if (action === 'suppress') {
    const raw = typeof body.email === 'string' ? body.email.trim() : '';
    if (!isValidEmail(raw)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    const email = normalizeEmail(raw);
    const hash = emailHash(email);
    const existing = await prisma.emailSuppression.findFirst({ where: { userId: null, emailHash: hash } });
    const row = existing ?? (await prisma.emailSuppression.create({ data: { userId: null, emailHash: hash, email, reason: typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim().slice(0, 120) : 'admin' } }));
    // Global list → every lead fact with this address is hidden and never emailed.
    await suppressFactsForEmails([email], suppressionStatusFor(row.reason)).catch((e) => console.error('[admin/outreach] fact suppression failed', e));
    await logAdminAction(admin, { action: 'outreach.suppress', targetType: 'EmailSuppression', targetId: row.id, summary: `Suppressed ${email}` });
    return NextResponse.json({ ok: true, id: row.id });
  }

  if (action === 'unsuppress') {
    const id = typeof body.id === 'string' ? body.id : '';
    const row = await prisma.emailSuppression.findUnique({ where: { id } });
    if (!row) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    await prisma.emailSuppression.delete({ where: { id } });
    if (row.userId === null && row.email) await releaseFactsForEmail(row.email).catch((e) => console.error('[admin/outreach] fact release failed', e));
    await logAdminAction(admin, { action: 'outreach.unsuppress', targetType: 'EmailSuppression', targetId: id, summary: `Removed suppression for ${row.email ?? 'hashed address'}` });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
