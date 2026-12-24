export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { draftReply } from '@/lib/reviews/server';
import { checkReviewReply } from '@/lib/npsprout/compliance';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await ctx.params;
  const userId = gate.admin.id;
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '');

  const review = await prisma.practiceReview.findFirst({ where: { id, userId } });
  if (!review) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });

  if (action === 'draft') {
    const profile = await prisma.practiceProfile.findUnique({ where: { userId }, select: { practiceName: true, phone: true } });
    const { reply, compliance } = await draftReply({
      practiceName: profile?.practiceName || 'our practice',
      phone: profile?.phone,
      rating: review.rating,
      reviewText: review.text,
      authorName: review.authorName,
      instruction: typeof body?.instruction === 'string' ? body.instruction : undefined,
    });
    const updated = await prisma.practiceReview.update({
      where: { id },
      data: { replyDraft: reply, replyStatus: review.replyStatus === 'needs_reply' ? 'drafted' : review.replyStatus },
    });
    return NextResponse.json({ review: updated, compliance });
  }

  if (action === 'approve') {
    const text = String(body?.text ?? review.replyDraft ?? '').trim();
    if (!text) return NextResponse.json({ error: 'Nothing to approve yet.' }, { status: 400 });
    const compliance = checkReviewReply(text);
    if (!compliance.pass) return NextResponse.json({ error: compliance.flags[0]?.message || 'Reply mentions patient details.', compliance }, { status: 422 });
    const updated = await prisma.practiceReview.update({
      where: { id },
      data: { replyText: text, replyDraft: text, replyStatus: 'approved', repliedAt: new Date() },
    });
    return NextResponse.json({ review: updated });
  }

  if (action === 'posted') {
    const updated = await prisma.practiceReview.update({ where: { id }, data: { replyStatus: 'posted', repliedAt: review.repliedAt ?? new Date() } });
    return NextResponse.json({ review: updated });
  }

  if (action === 'skip') {
    const updated = await prisma.practiceReview.update({ where: { id }, data: { replyStatus: 'skipped' } });
    return NextResponse.json({ review: updated });
  }

  if (action === 'reopen') {
    const updated = await prisma.practiceReview.update({
      where: { id },
      data: { replyStatus: review.replyDraft ? 'drafted' : 'needs_reply', replyText: null, repliedAt: null },
    });
    return NextResponse.json({ review: updated });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
