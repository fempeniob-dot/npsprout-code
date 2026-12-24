export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const ids = searchParams.get('ids');

    if (!ids) {
      // Return all system templates
      const templates = await prisma.template.findMany({
        where: { isSystem: true },
        orderBy: { name: 'asc' },
      });
      return NextResponse.json({ templates });
    }

    // Return specific templates by IDs
    const idList = ids.split(',').map(id => id.trim()).filter(Boolean);
    const templates = await prisma.template.findMany({
      where: { id: { in: idList } },
    });

    return NextResponse.json({ templates });
  } catch (error) {
    console.error('Templates fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}
