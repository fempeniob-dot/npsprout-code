export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// GET: Fetch user's card order history
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const orders = await prisma.cardOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    // Summary stats
    const totalOrders = orders.length;
    const totalPremium = orders.filter(o => o.tier === 'premium').length;
    const totalSmart = orders.filter(o => o.tier === 'smart').length;
    const delivered = orders.filter(o => o.status === 'delivered' || o.status === 'mailed').length;

    return NextResponse.json({
      orders: orders.map(o => ({
        ...o,
        recipientAddress: o.recipientAddress ? JSON.parse(o.recipientAddress) : null,
      })),
      stats: {
        totalOrders,
        totalPremium,
        totalSmart,
        delivered,
      },
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}
