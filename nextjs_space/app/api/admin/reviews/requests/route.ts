export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { requestEmailHtml, requestMessage, reviewLinkFor, sendRequestEmail } from '@/lib/reviews/server';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalisePhone(s: string) {
  const digits = s.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const userId = gate.admin.id;
  const body = await req.json().catch(() => ({}));
  const recipientName = String(body?.recipientName || '').trim().slice(0, 80);
  const contact = String(body?.contact || '').trim();
  const channel = body?.channel === 'sms' ? 'sms' : 'email';
  if (!recipientName) return NextResponse.json({ error: 'Add the patient’s name.' }, { status: 400 });

  const profile = await prisma.practiceProfile.findUnique({ where: { userId }, select: { googlePlaceId: true, practiceName: true } });
  if (!profile?.googlePlaceId) return NextResponse.json({ error: 'Connect your Google listing first.' }, { status: 409 });
  const practiceName = profile.practiceName || 'our practice';
  const reviewLink = reviewLinkFor(profile.googlePlaceId);

  if (channel === 'email') {
    if (!EMAIL.test(contact)) return NextResponse.json({ error: 'That email doesn’t look right.' }, { status: 400 });
    const sent = await sendRequestEmail({
      to: contact,
      subject: `A quick favour from ${practiceName}`,
      html: requestEmailHtml({ recipientName, practiceName, reviewLink }),
      baseUrl: process.env.NEXTAUTH_URL || '',
    });
    const row = await prisma.reviewRequest.create({
      data: { userId, recipientName, email: contact, channel, reviewLink, status: sent.ok ? 'sent' : 'failed', error: sent.ok ? null : sent.error },
    });
    if (!sent.ok) return NextResponse.json({ error: sent.error || 'Email failed.', request: row }, { status: 502 });
    return NextResponse.json({ request: row });
  }

  const phone = normalisePhone(contact);
  if (!phone) return NextResponse.json({ error: 'Enter a 10-digit US mobile number.' }, { status: 400 });
  const message = requestMessage({ recipientName, practiceName, reviewLink, channel: 'sms' });
  const row = await prisma.reviewRequest.create({ data: { userId, recipientName, phone, channel, reviewLink, status: 'sent' } });
  return NextResponse.json({ request: row, message });
}

export async function PATCH(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const userId = gate.admin.id;
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '');
  const action = String(body?.action || '');
  const row = await prisma.reviewRequest.findFirst({ where: { id, userId } });
  if (!row) return NextResponse.json({ error: 'Request not found.' }, { status: 404 });

  if (action === 'reviewed') {
    const updated = await prisma.reviewRequest.update({ where: { id }, data: { status: 'reviewed', reviewedAt: new Date() } });
    return NextResponse.json({ request: updated });
  }

  if (action === 'remind') {
    const profile = await prisma.practiceProfile.findUnique({ where: { userId }, select: { practiceName: true } });
    const practiceName = profile?.practiceName || 'our practice';
    if (row.channel === 'email' && row.email) {
      const sent = await sendRequestEmail({
        to: row.email,
        subject: `A quick follow-up from ${practiceName}`,
        html: requestEmailHtml({ recipientName: row.recipientName, practiceName, reviewLink: row.reviewLink, reminder: true }),
        baseUrl: process.env.NEXTAUTH_URL || '',
      });
      if (!sent.ok) return NextResponse.json({ error: sent.error || 'Email failed.' }, { status: 502 });
      const updated = await prisma.reviewRequest.update({ where: { id }, data: { status: 'reminded', remindedAt: new Date() } });
      return NextResponse.json({ request: updated });
    }
    const message = requestMessage({ recipientName: row.recipientName, practiceName, reviewLink: row.reviewLink, channel: 'sms', reminder: true });
    const updated = await prisma.reviewRequest.update({ where: { id }, data: { status: 'reminded', remindedAt: new Date() } });
    return NextResponse.json({ request: updated, message });
  }

  if (action === 'delete') {
    await prisma.reviewRequest.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
