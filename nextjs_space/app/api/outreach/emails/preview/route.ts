export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { decideFormat, identityFor, publicBaseUrl, isEmailSandbox, remainingFor } from '@/lib/outreach/send';
import { renderOutreachEmail, lintEmail } from '@/lib/outreach/render';
import { getPlanLimits } from '@/lib/plan-limits';

/**
 * POST /api/outreach/emails/preview
 * { contactId?, subject, body, format?, layout? }
 * → { subject, html, text, format, layout, requested, downgraded, reason, lint, identity, remaining, sandbox, entitlements }
 * Renders with the SAME function the real send uses. Never sends.
 */
export async function POST(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  const subject = typeof b.subject === 'string' ? b.subject : '';
  const body = typeof b.body === 'string' ? b.body : '';
  const contact = typeof b.contactId === 'string' && b.contactId
    ? await prisma.referralContact.findFirst({ where: { id: b.contactId, userId: user.id } })
    : null;

  const baseUrl = publicBaseUrl(req);
  const identity = identityFor(user, baseUrl);
  // Preview shows what the member ASKED for (so Free members can see Branded)
  // but reports the decision the send would make.
  const decision = decideFormat(user, b.format, b.layout);
  const previewFormat = b.format === 'branded' ? 'branded' : decision.format;
  const rendered = renderOutreachEmail({
    identity,
    contact,
    subject,
    body,
    format: previewFormat,
    layout: decision.layout,
    baseUrl,
    trackingToken: 'preview',
    includeTracking: false,
  });
  const lint = lintEmail({ subject: rendered.subject, body: rendered.text, unresolved: rendered.unresolved, links: rendered.links, postalAddress: identity.postalAddress });
  const [remaining, sandbox] = await Promise.all([remainingFor(user), isEmailSandbox()]);
  const limits = getPlanLimits(user.plan);
  return NextResponse.json({
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    format: previewFormat,
    layout: decision.layout,
    willSendAs: decision.format,
    requested: decision.requested,
    downgraded: decision.downgraded,
    reason: decision.reason ?? null,
    unresolved: rendered.unresolved,
    links: rendered.links,
    lint,
    identity: { senderName: identity.senderName, practiceName: identity.practiceName, postalAddress: identity.postalAddress, missing: identity.missing, replyTo: user.outreachPreference?.replyToEmail || user.email },
    remaining,
    dailyCap: limits.emailsPerDay,
    sandbox,
    entitlements: { brandedEmail: limits.brandedEmail, plan: user.plan },
  });
}
