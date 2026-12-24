export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import crypto from 'crypto';

// GET: fetch user's referral code + stats
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { referralCode: true, name: true },
    });

    // Generate referral code if doesn't exist
    let referralCode = user?.referralCode;
    if (!referralCode) {
      const firstName = (user?.name || 'user').split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
      referralCode = `${firstName}_${suffix}`;
      await prisma.user.update({
        where: { id: session.user.id },
        data: { referralCode },
      });
    }

    // Get referral stats
    const referrals = await prisma.academyReferral.findMany({
      where: { referrerId: session.user.id },
      include: {
        referredUser: {
          select: {
            name: true,
            createdAt: true,
            courseProgress: {
              include: { course: { select: { title: true } } },
            },
            certificates: {
              select: { id: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get share events for this user
    const shareCount = await prisma.shareEvent.count({
      where: { userId: session.user.id },
    });

    const totalReferred = referrals.length;
    const totalConverted = referrals.filter(r => r.converted).length;
    const referralDetails = referrals.map(r => ({
      id: r.id,
      source: r.source,
      courseSlug: r.courseSlug,
      converted: r.converted,
      convertedAt: r.convertedAt,
      createdAt: r.createdAt,
      referredUser: r.referredUser ? {
        name: r.referredUser.name,
        joinedAt: r.referredUser.createdAt,
        coursesStarted: r.referredUser.courseProgress.length,
        coursesCompleted: r.referredUser.courseProgress.filter((cp: any) => cp.completedAt).length,
        certificatesEarned: r.referredUser.certificates.length,
      } : null,
    }));

    return NextResponse.json({
      referralCode,
      totalReferred,
      totalConverted,
      totalShares: shareCount,
      referrals: referralDetails,
    });
  } catch (error) {
    console.error('Error fetching referral data:', error);
    return NextResponse.json({ error: 'Failed to fetch referral data' }, { status: 500 });
  }
}
