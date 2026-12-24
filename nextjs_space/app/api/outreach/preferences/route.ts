export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { EMAIL_FORMATS, EMAIL_LAYOUTS, isValidEmail, normalizeEmail, type EmailFormat, type EmailLayout } from '@/lib/outreach/rules';
import { getPlanLimits } from '@/lib/plan-limits';
import { brandedAllowance } from '@/lib/outreach/quota';
import { isEmailSandbox } from '@/lib/outreach/send';
import { identityFor, publicBaseUrl } from '@/lib/outreach/send';
import { ensureOutreachMailbox, inboundMailLive } from '@/lib/outreach/reply-address';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';

const DEFAULTS = { defaultFormat: 'plain', defaultLayout: 'letter', replyToEmail: null as string | null, sendWindowStart: 8, sendWindowEnd: 17, skipRecentDays: 14 };

export async function GET(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const pref = freeUserPreviewActive(await auth()) ? DEFAULTS : (user.outreachPreference ?? DEFAULTS);
  const limits = getPlanLimits(user.plan);
  const identity = identityFor(user, publicBaseUrl(req));
  const [box, live, sandbox] = await Promise.all([ensureOutreachMailbox(user.id), inboundMailLive(), isEmailSandbox()]);
  return NextResponse.json({
    preference: {
      defaultFormat: pref.defaultFormat,
      defaultLayout: pref.defaultLayout,
      replyToEmail: pref.replyToEmail,
      sendWindowStart: pref.sendWindowStart,
      sendWindowEnd: pref.sendWindowEnd,
      skipRecentDays: pref.skipRecentDays,
    },
    entitlements: { brandedEmail: limits.brandedEmail, emailsPerDay: limits.emailsPerDay, plan: user.plan, branded: await brandedAllowance(user.id, user.plan) },
    identity: { senderName: identity.senderName, practiceName: identity.practiceName, postalAddress: identity.postalAddress, missing: identity.missing, replyTo: pref.replyToEmail || user.email },
    sandbox,
    inbox: { address: box.address, forwardCopy: box.forwardCopy, live },
  });
}

export async function PUT(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  const limits = getPlanLimits(user.plan);
  const errors: string[] = [];

  const defaultFormat: EmailFormat = EMAIL_FORMATS.includes(b.defaultFormat) ? b.defaultFormat : 'plain';
  if (defaultFormat === 'branded' && !limits.brandedEmail) errors.push('Branded HTML is available on the Pro plan.');
  const defaultLayout: EmailLayout = EMAIL_LAYOUTS.includes(b.defaultLayout) ? b.defaultLayout : 'letter';

  let replyToEmail: string | null = null;
  if (typeof b.replyToEmail === 'string' && b.replyToEmail.trim()) {
    if (!isValidEmail(b.replyToEmail.trim())) errors.push('Reply-to address is not a valid email.');
    else replyToEmail = normalizeEmail(b.replyToEmail.trim());
  }
  const start = Number.isInteger(b.sendWindowStart) ? Number(b.sendWindowStart) : DEFAULTS.sendWindowStart;
  const end = Number.isInteger(b.sendWindowEnd) ? Number(b.sendWindowEnd) : DEFAULTS.sendWindowEnd;
  if (start < 0 || start > 23 || end < 1 || end > 24 || end <= start) errors.push('Send window must be within the day and end after it starts.');
  const skipRecentDays = Number.isInteger(b.skipRecentDays) ? Number(b.skipRecentDays) : DEFAULTS.skipRecentDays;
  if (skipRecentDays < 0 || skipRecentDays > 90) errors.push('Skip window must be between zero and ninety days.');

  if (errors.length) return NextResponse.json({ error: errors.join(' '), errors }, { status: 422 });

  const data = { defaultFormat, defaultLayout, replyToEmail, sendWindowStart: start, sendWindowEnd: end, skipRecentDays };
  const pref = await prisma.outreachPreference.upsert({ where: { userId: user.id }, update: data, create: { userId: user.id, ...data } });
  return NextResponse.json({ preference: pref });
}
