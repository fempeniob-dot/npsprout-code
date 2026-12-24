export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { emailHash } from '@/lib/outreach/rules';
import { stopActiveRuns } from '@/lib/outreach/send';
import { esc } from '@/lib/referral-email-template';

function page(title: string, body: string, status = 200) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="robots" content="noindex"/><title>${esc(title)}</title>
<style>body{margin:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a}.card{max-width:520px;margin:12vh auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px 28px;box-shadow:0 10px 30px rgba(15,23,42,.06)}h1{font-size:22px;margin:0 0 10px}p{color:#475569;line-height:1.6;margin:0 0 10px;font-size:15px}</style></head>
<body><div class="card"><h1>${esc(title)}</h1>${body}</div></body></html>`;
  return new NextResponse(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

/**
 * One-click opt-out: /u/<trackingToken>
 * Adds the address to the member's suppression list, stops sequences, marks
 * the email. Safe to hit repeatedly. Bots that prefetch links do not opt out.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length > 64) return page('Link not recognized', '<p>This opt-out link is not valid. You can simply reply to the email and ask not to be contacted.</p>', 404);
  const email = await prisma.outreachEmail.findUnique({ where: { trackingToken: token }, include: { user: { select: { id: true, name: true, practiceProfile: { select: { practiceName: true } } } } } }).catch(() => null);
  if (!email) return page('Link not recognized', '<p>This opt-out link is not valid. You can simply reply to the email and ask not to be contacted.</p>', 404);

  const practice = email.user.practiceProfile?.practiceName || email.user.name || 'this practice';
  const ua = req.headers.get('user-agent') || '';
  const isBot = /bot|crawl|spider|preview|facebookexternalhit|slackbot|whatsapp|telegram|linkexpander|headlesschrome|GoogleImageProxy/i.test(ua);
  if (isBot) return page('Opt out', `<p>Open this link in your browser to stop receiving introductions from ${esc(practice)}.</p>`);

  const hash = emailHash(email.recipientEmail);
  const exists = await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId: email.userId } });
  if (!exists) {
    await prisma.emailSuppression.create({ data: { userId: email.userId, emailHash: hash, email: email.recipientEmail, reason: 'unsubscribed' } });
  }
  const now = new Date();
  await prisma.outreachEmail.update({ where: { id: email.id }, data: { unsubscribedAt: email.unsubscribedAt ?? now, status: 'unsubscribed' } });
  if (email.contactId && !exists) {
    await prisma.contactActivity.create({ data: { contactId: email.contactId, type: 'email_unsubscribed', description: 'Asked not to receive further emails', metadata: { emailId: email.id } } });
    await prisma.referralContact.update({ where: { id: email.contactId }, data: { stage: 'not_interested' } }).catch(() => undefined);
    await stopActiveRuns(email.contactId, 'unsubscribed');
  }
  return page("You're opted out", `<p><strong>${esc(practice)}</strong> will not send you further email introductions.</p><p>If you change your mind, just reply to any earlier message.</p>`);
}
