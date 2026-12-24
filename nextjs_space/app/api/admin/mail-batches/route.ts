export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { sendEmail, appUrl } from '@/lib/jobs/auth';
import { emailShell } from '@/lib/jobs/email-html';
import { proposeQuarterlyBatch, type BatchRow } from '@/lib/mail/batches';

/** GET /api/admin/mail-batches — quarterly runs, newest first. */
export async function GET() {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const batches = await prisma.mailBatch.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { user: { select: { id: true, email: true, name: true, plan: true } } },
  });
  const sandbox = await prisma.adminConfig.findUnique({ where: { key: 'mail_sandbox' } });
  return NextResponse.json({
    sandbox: sandbox ? sandbox.value !== false && sandbox.value !== 'false' : true,
    batches: batches.map((b) => ({
      id: b.id,
      quarter: b.quarter,
      status: b.status,
      rows: (b.listSnapshot as unknown as BatchRow[]).length,
      list: b.listSnapshot,
      adminNote: b.adminNote,
      approvedByAdminAt: b.approvedByAdminAt,
      approvedByMemberAt: b.approvedByMemberAt,
      sentAt: b.sentAt,
      createdAt: b.createdAt,
      user: b.user,
    })),
  });
}

/**
 * PATCH /api/admin/mail-batches
 * { action: 'approve'|'skip', id, adminNote?, removeKeys?: string[] }
 * { action: 'propose', userId }           — build a batch for one member now
 * { action: 'sandbox', enabled: boolean } — flip AdminConfig.mail_sandbox
 */
export async function PATCH(req: NextRequest) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '');

  if (action === 'sandbox') {
    const enabled = body.enabled !== false;
    await prisma.adminConfig.upsert({
      where: { key: 'mail_sandbox' },
      update: { value: enabled },
      create: { key: 'mail_sandbox', value: enabled, category: 'mail', label: 'Handwritten mail sandbox (no real cards, no credits)' },
    });
    await logAdminAction(admin, { action: 'mail.sandbox', targetType: 'AdminConfig', targetId: 'mail_sandbox', summary: `Mail sandbox ${enabled ? 'on' : 'off'}` });
    return NextResponse.json({ ok: true, sandbox: enabled });
  }

  if (action === 'propose') {
    const r = await proposeQuarterlyBatch(String(body.userId || ''));
    await logAdminAction(admin, { action: 'mail.batch.propose', targetType: 'MailBatch', targetId: r.userId, summary: r.created ? `Proposed ${r.rows.length} cards` : `Not proposed: ${r.reason}` });
    return NextResponse.json({ ok: r.created, ...r });
  }

  const batch = await prisma.mailBatch.findUnique({ where: { id: String(body.id || '') }, include: { user: { select: { email: true, name: true } } } });
  if (!batch) return NextResponse.json({ error: 'Batch not found' }, { status: 404 });

  if (action === 'skip') {
    await prisma.mailBatch.update({ where: { id: batch.id }, data: { status: 'skipped', adminNote: body.adminNote ?? batch.adminNote } });
    await logAdminAction(admin, { action: 'mail.batch.skip', targetType: 'MailBatch', targetId: batch.id, summary: `Skipped ${batch.quarter} run for ${batch.user.email}` });
    return NextResponse.json({ ok: true });
  }

  if (action === 'approve') {
    if (batch.status !== 'proposed') return NextResponse.json({ error: `Batch is ${batch.status}` }, { status: 400 });
    const remove = new Set<string>(Array.isArray(body.removeKeys) ? body.removeKeys.map(String) : []);
    const rows = (batch.listSnapshot as unknown as BatchRow[]).filter((r) => !remove.has(r.key));
    if (rows.length === 0) return NextResponse.json({ error: 'Nothing left in the list' }, { status: 400 });
    await prisma.mailBatch.update({
      where: { id: batch.id },
      data: { status: 'admin_approved', approvedByAdminAt: new Date(), adminNote: body.adminNote ?? batch.adminNote, listSnapshot: rows as unknown as object[] },
    });
    await logAdminAction(admin, { action: 'mail.batch.approve', targetType: 'MailBatch', targetId: batch.id, summary: `Approved ${rows.length} cards for ${batch.user.email} (${batch.quarter})`, meta: { removed: remove.size } });

    const mail = await sendEmail({
      notificationId: process.env.NOTIF_ID_QUARTERLY_INTRODUCTIONS_READY,
      to: batch.user.email,
      subject: `Your ${batch.quarter} handwritten introductions are ready to approve`,
      html: emailShell({
        heading: 'Your quarterly introductions are ready',
        intro: `We picked ${rows.length} nearby clinicians for this quarter's handwritten introductions. Review the list, tweak the note, and approve — the cards are written with a real pen and mailed for you.`,
        sections: [{ title: 'A few of the recipients', items: rows.slice(0, 5).map((r) => `${r.name}${r.partnerType ? ` · ${r.partnerType}` : ''} — ${r.city}, ${r.state}`) }],
        cta: { label: 'Review and approve', href: `${appUrl()}/referrals?tab=cards&batch=${batch.id}` },
        settingsUrl: `${appUrl()}/settings`,
      }),
    });
    return NextResponse.json({ ok: true, rows: rows.length, emailed: mail.ok, emailError: mail.error });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
