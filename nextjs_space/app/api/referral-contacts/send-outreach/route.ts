export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { deliverToContact, identityFor, isEmailSandbox, publicBaseUrl, remainingFor } from '@/lib/outreach/send';
import { SKIP_LABELS, isValidEmail, normalizeEmail } from '@/lib/outreach/rules';

const CONTACT_SELECT = { id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true, city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true } as const;

/**
 * Legacy single-send endpoint used by the coach dialog and the contact detail sheet.
 * Now runs through the shared Email Outreach engine (plain by default, Pro-gated branded,
 * eligibility, daily cap, compliance, sandbox, tracking). Response keeps `success`.
 * Body: { contactId, recipientEmail?, subject, message, branded?, format?, layout?, requestId? }
 */
export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireSender();
    if (!user) return response;
    const b = await request.json().catch(() => ({}));
    const contactId = typeof b.contactId === 'string' ? b.contactId : '';
    const message = typeof b.message === 'string' ? b.message.trim() : '';
    if (!contactId || !message) return NextResponse.json({ error: 'Contact and message are required' }, { status: 400 });

    let contact = await prisma.referralContact.findFirst({ where: { id: contactId, userId: user.id }, select: CONTACT_SELECT });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    // The legacy form let the member type an address for contacts that had none: save it on the contact.
    const typed = typeof b.recipientEmail === 'string' ? b.recipientEmail.trim() : '';
    if (typed && isValidEmail(typed) && (!contact.email || normalizeEmail(contact.email) !== normalizeEmail(typed))) {
      contact = await prisma.referralContact.update({ where: { id: contact.id }, data: { email: normalizeEmail(typed) }, select: CONTACT_SELECT });
    }

    const baseUrl = publicBaseUrl(request);
    const identity = identityFor(user, baseUrl);
    const senderLabel = identity.practiceName || identity.senderName;
    const subject = (typeof b.subject === 'string' && b.subject.trim()) || `Referral partnership — ${senderLabel}`;
    const requestedFormat = typeof b.format === 'string' ? b.format : b.branded === true ? 'branded' : null;
    const sandbox = await isEmailSandbox();

    const outcome = await deliverToContact({
      user, identity, contact, subject, body: message, requestedFormat, requestedLayout: typeof b.layout === 'string' ? b.layout : null,
      baseUrl, sandbox, requestId: typeof b.requestId === 'string' ? b.requestId : null, remaining: await remainingFor(user),
    });

    if (outcome.kind === 'sent') {
      return NextResponse.json({ success: true, emailId: outcome.emailId, status: outcome.status, format: outcome.format, downgraded: outcome.downgraded, downgradeReason: outcome.downgradeReason ?? null, sandbox, sandboxTarget: outcome.sandboxTarget ?? null });
    }
    if (outcome.kind === 'skipped') {
      const detail = outcome.detail ? ` ${outcome.detail}` : '';
      return NextResponse.json({ error: `${SKIP_LABELS[outcome.reason]}${detail}`, reason: outcome.reason }, { status: outcome.reason === 'daily_cap' ? 429 : 422 });
    }
    return NextResponse.json({ error: outcome.error || 'Failed to send email' }, { status: 502 });
  } catch (error) {
    console.error('Send outreach error:', error);
    return NextResponse.json({ error: 'Send failed' }, { status: 500 });
  }
}
