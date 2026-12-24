export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import crypto from 'crypto';

// Public endpoint — no auth required
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const certificate = await prisma.certificate.findUnique({
      where: { shareToken: (await params).token },
      include: {
        user: { select: { id: true, name: true, referralCode: true } },
        course: { select: { title: true, certificateTitle: true, description: true, slug: true, estimatedMinutes: true, lessons: { select: { id: true } } } },
      },
    });

    if (!certificate) return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });

    // Ensure the certificate holder has a referral code so viewers who sign up
    // from this shared page are attributed back to them (the growth loop).
    let referralCode = certificate.user.referralCode;
    if (!referralCode) {
      const firstName = (certificate.user.name || 'user').split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
      referralCode = `${firstName || 'USER'}_${suffix}`;
      try {
        await prisma.user.update({ where: { id: certificate.user.id }, data: { referralCode } });
      } catch {
        const fresh = await prisma.user.findUnique({ where: { id: certificate.user.id }, select: { referralCode: true } });
        referralCode = fresh?.referralCode || referralCode;
      }
    }

    return NextResponse.json({
      certificateNumber: certificate.certificateNumber,
      holderName: certificate.user.name || 'Healthcare Professional',
      courseTitle: certificate.course.title,
      certificateTitle: certificate.course.certificateTitle,
      courseDescription: certificate.course.description,
      courseSlug: certificate.course.slug,
      estimatedMinutes: certificate.course.estimatedMinutes,
      lessonCount: certificate.course.lessons.length,
      completedAt: certificate.completedAt,
      referralCount: certificate.referralCount,
      referralCode,
    });
  } catch (error) {
    console.error('Error fetching certificate:', error);
    return NextResponse.json({ error: 'Failed to fetch certificate' }, { status: 500 });
  }
}
