export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const CHANNELS = [
  'referral_partner',
  'psychology_today',
  'google_business',
  'social_media',
  'website',
  'community_group',
  'word_of_mouth',
  'insurance_panel',
  'other',
];

// GET - dashboard data
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const url = new URL(req.url);
    const period = url.searchParams.get('period') || '90';
    const daysAgo = parseInt(period);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysAgo);

    const attributions = await prisma.patientAttribution.findMany({
      where: {
        userId: user.id,
        convertedAt: { gte: startDate },
      },
      orderBy: { convertedAt: 'desc' },
    });

    // Aggregate by channel
    const byChannel: Record<string, { count: number; totalValue: number }> = {};
    for (const a of attributions) {
      if (!byChannel[a.channel]) byChannel[a.channel] = { count: 0, totalValue: 0 };
      byChannel[a.channel].count++;
      byChannel[a.channel].totalValue += a.estimatedValue || 0;
    }

    // Monthly trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const allTimeAttributions = await prisma.patientAttribution.findMany({
      where: {
        userId: user.id,
        convertedAt: { gte: sixMonthsAgo },
      },
      select: { convertedAt: true, channel: true, estimatedValue: true },
    });

    const monthly: Record<string, number> = {};
    for (const a of allTimeAttributions) {
      const key = `${a.convertedAt.getFullYear()}-${String(a.convertedAt.getMonth() + 1).padStart(2, '0')}`;
      monthly[key] = (monthly[key] || 0) + 1;
    }

    return NextResponse.json({
      attributions,
      byChannel,
      monthly,
      totalPatients: attributions.length,
      totalValue: attributions.reduce((sum, a) => sum + (a.estimatedValue || 0), 0),
      channels: CHANNELS,
    });
  } catch (error) {
    console.error('Attribution fetch error:', error);
    return NextResponse.json({ error: 'Failed to load attributions' }, { status: 500 });
  }
}

// POST - record a new patient attribution
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { patientName, channel, channelDetail, estimatedValue, notes, contactId } = await req.json();

    if (!channel) {
      return NextResponse.json({ error: 'Channel is required' }, { status: 400 });
    }

    const attribution = await prisma.patientAttribution.create({
      data: {
        userId: user.id,
        patientName: patientName || null,
        channel,
        channelDetail: channelDetail || null,
        estimatedValue: estimatedValue ? parseFloat(estimatedValue) : 0,
        notes: notes || null,
        contactId: contactId || null,
      },
    });

    // If from a referral contact, update the contact stage
    if (contactId) {
      await prisma.referralContact.updateMany({
        where: { id: contactId, userId: user.id },
        data: { stage: 'converted' },
      });
    }

    await prisma.actionLog.create({
      data: {
        userId: user.id,
        actionType: 'patient_attribution_recorded',
        category: 'tracking',
        title: `New patient via ${channel}`,
        points: 20,
        completed: true,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({ attribution });
  } catch (error) {
    console.error('Attribution create error:', error);
    return NextResponse.json({ error: 'Failed to record attribution' }, { status: 500 });
  }
}

// DELETE
export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    await prisma.patientAttribution.deleteMany({
      where: { id, userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Attribution delete error:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
