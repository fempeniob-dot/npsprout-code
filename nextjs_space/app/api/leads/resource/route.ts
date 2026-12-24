export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

/**
 * Lead capture for resource downloads (lead magnets).
 * Works for both authenticated and anonymous users.
 */
export async function POST(request: NextRequest) {
  try {
    const { email, resourceId } = await request.json();

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email required' }, { status: 400 });
    }

    const session = await getServerSession(authOptions);

    if (session?.user?.id) {
      // Authenticated user — create lead record
      await prisma.lead.create({
        data: {
          userId: session.user.id,
          type: 'resource_download',
          source: 'lead_magnet',
          sourceDetail: resourceId,
          email: email.toLowerCase().trim(),
          status: 'captured',
        },
      });
    } else {
      // Anonymous user — find or create a system lead-tracking user
      // Use UserEvent for anonymous tracking (no userId required)
      await prisma.userEvent.create({
        data: {
          eventType: 'lead_capture',
          eventName: 'resource_download',
          metadata: JSON.stringify({ email: email.toLowerCase().trim(), resourceId }),
          page: '/resources',
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Lead capture error:', error);
    return NextResponse.json({ success: true }); // Non-blocking — still unlock content
  }
}
