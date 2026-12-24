export const dynamic = 'force-dynamic';

/**
 * POST /api/upgrade-request { plan: 'starter' | 'pro' }
 *
 * Billing is not wired yet, so a member cannot switch plans themselves
 * (plan changes are admin-only — see /api/subscription). Instead, one tap:
 *   1. opens (or resumes) the member's support conversation with the request,
 *   2. emails the admin(s) so the change is confirmed with the member.
 */
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { PLAN_LIMITS } from '@/lib/plan-limits';
import { sendEmail, appUrl } from '@/lib/jobs/auth';
import { escapeHtml } from '@/lib/support/conversations';
import { getSupportSettings, isWithinOfficeHours } from '@/lib/support/settings';
import { isPlaceholderEmail } from '@/lib/email-audience';
import { teamName } from '@/lib/listings/auto-assign';

const PLAN_NAMES: Record<string, string> = { pro: 'Pro' };

export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const plan = typeof body?.plan === 'string' ? body.plan : '';
  if (!PLAN_NAMES[plan] || !PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS]) {
    return NextResponse.json({ error: 'Choose Pro' }, { status: 400 });
  }

  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, firstName: true, lastName: true, plan: true },
  });
  if (!me) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  if (me.plan === plan) return NextResponse.json({ error: `You are already on ${PLAN_NAMES[plan]}` }, { status: 409 });

  const planName = PLAN_NAMES[plan];
  const memberName = teamName(me);
  const text = `I'd like to upgrade to the ${planName} plan (currently on ${me.plan}). Please confirm the change and let me know the next step.`;

  // 1. Support conversation — resume the open one or start a new one.
  const existing = await prisma.supportConversation.findFirst({
    where: { userId, status: { in: ['waiting', 'active'] } },
    select: { id: true, lastMessageAt: true },
  });
  let conversationId: string;
  let duplicate = false;
  if (existing) {
    conversationId = existing.id;
    const recent = await prisma.supportMessage.findFirst({
      where: { conversationId, senderType: 'member', body: text, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) } },
      select: { id: true },
    });
    duplicate = !!recent;
    if (!duplicate) {
      await prisma.supportMessage.create({ data: { conversationId, senderId: userId, senderType: 'member', body: text } });
      await prisma.supportConversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date(), memberTypingAt: null } });
    }
  } else {
    const settings = await getSupportSettings();
    const within = isWithinOfficeHours(settings.officeHours);
    const c = await prisma.supportConversation.create({
      data: { userId, status: 'waiting', subject: `Upgrade request: ${planName}`, pageUrl: '/settings?tab=subscription', lastReadByUserAt: new Date() },
      select: { id: true },
    });
    conversationId = c.id;
    await prisma.supportMessage.create({ data: { conversationId, senderId: userId, senderType: 'member', body: text } });
    await prisma.supportMessage.create({
      data: {
        conversationId,
        senderType: 'system',
        body: within
          ? `Got it — a teammate will confirm your ${planName} upgrade shortly (usually within ${settings.slaMinutes} minutes during office hours). Nothing is charged until you confirm with them.`
          : `Got it — your ${planName} upgrade request is in. ${settings.awayMessage}`,
      },
    });
  }

  // 2. Email the admin(s) — skipped when this exact request was already sent today.
  let emailed = 0;
  if (!duplicate) {
    const admins = await prisma.user.findMany({ where: { role: 'admin', email: { not: '' } }, select: { email: true } });
    const recipients = admins.map((a) => a.email).filter((e): e is string => !!e && !isPlaceholderEmail(e));
    const link = `${appUrl()}/admin/support`;
    const html = `<p><strong>${escapeHtml(memberName)}</strong> (${escapeHtml(me.email ?? '')}) asked to move from <strong>${escapeHtml(me.plan)}</strong> to <strong>${planName}</strong>.</p>
<p>Billing is not self-serve yet: confirm with them in the support chat, then change the plan under Admin Hub → People.</p>
<p><a href="${link}">Open the support board</a></p>`;
    for (const to of recipients) {
      const r = await sendEmail({ notificationId: process.env.NOTIF_ID_UPGRADE_REQUEST, to, subject: `Upgrade request: ${memberName} → ${planName}`, html });
      if (r.ok) emailed += 1;
    }
  }

  return NextResponse.json({ ok: true, conversationId, duplicate, emailed });
}
