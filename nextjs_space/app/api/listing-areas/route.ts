export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/listing-areas - Get user's current listing areas + settings
 * PATCH /api/listing-areas - Update listing areas or cadence
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });

    if (!user?.practiceProfile) {
      return NextResponse.json({ 
        officeZip: null,
        listingArea1Zip: null,
        listingArea2Zip: null,
        rotationCadenceDays: 30,
        lastListingAreaChangedAt: null,
        hasProfile: false,
      });
    }

    const p = user.practiceProfile;
    return NextResponse.json({
      officeZip: p.officeZip ?? p.zipCode,
      listingArea1Zip: p.listingArea1Zip,
      listingArea2Zip: p.listingArea2Zip,
      rotationCadenceDays: p.rotationCadenceDays,
      lastListingAreaChangedAt: p.lastListingAreaChangedAt,
      insurancePanels: p.insurancePanels,
      topSpecialties: p.topSpecialties,
      feeModel: p.feeModel,
      hasVideo: p.hasVideo,
      hasHeadshot: p.hasHeadshot,
      hasProfile: true,
    });
  } catch (error) {
    console.error('Listing areas GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch listing areas' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });

    if (!user?.practiceProfile) {
      return NextResponse.json({ error: 'Create a practice profile first' }, { status: 400 });
    }

    const body = await request.json();
    const updates: Record<string, any> = {};

    // Update listing areas
    if (body.listingArea1Zip !== undefined) {
      const oldZip = user.practiceProfile.listingArea1Zip;
      const newZip = body.listingArea1Zip?.trim() || null;
      if (newZip && !/^\d{5}$/.test(newZip)) {
        return NextResponse.json({ error: 'Invalid ZIP format for listing area 1' }, { status: 400 });
      }
      updates.listingArea1Zip = newZip;
      // Log the change
      if (oldZip !== newZip && newZip) {
        await prisma.listingAreaChange.create({
          data: {
            userId: user.id,
            slot: 1,
            previousZip: oldZip,
            newZip,
          },
        });
        updates.lastListingAreaChangedAt = new Date();
      }
    }

    if (body.listingArea2Zip !== undefined) {
      const oldZip = user.practiceProfile.listingArea2Zip;
      const newZip = body.listingArea2Zip?.trim() || null;
      if (newZip && !/^\d{5}$/.test(newZip)) {
        return NextResponse.json({ error: 'Invalid ZIP format for listing area 2' }, { status: 400 });
      }
      updates.listingArea2Zip = newZip;
      if (oldZip !== newZip && newZip) {
        await prisma.listingAreaChange.create({
          data: {
            userId: user.id,
            slot: 2,
            previousZip: oldZip,
            newZip,
          },
        });
        updates.lastListingAreaChangedAt = new Date();
      }
    }

    if (body.officeZip !== undefined) {
      const zip = body.officeZip?.trim() || null;
      if (zip && !/^\d{5}$/.test(zip)) {
        return NextResponse.json({ error: 'Invalid office ZIP format' }, { status: 400 });
      }
      updates.officeZip = zip;
    }

    if (body.rotationCadenceDays !== undefined) {
      const days = parseInt(body.rotationCadenceDays);
      if (![30, 60, 90].includes(days)) {
        return NextResponse.json({ error: 'Cadence must be 30, 60, or 90 days' }, { status: 400 });
      }
      updates.rotationCadenceDays = days;
    }

    if (body.hasVideo !== undefined) updates.hasVideo = !!body.hasVideo;
    if (body.hasHeadshot !== undefined) updates.hasHeadshot = !!body.hasHeadshot;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No updates provided' }, { status: 400 });
    }

    const updated = await prisma.practiceProfile.update({
      where: { userId: user.id },
      data: updates,
    });

    return NextResponse.json({
      officeZip: updated.officeZip ?? updated.zipCode,
      listingArea1Zip: updated.listingArea1Zip,
      listingArea2Zip: updated.listingArea2Zip,
      rotationCadenceDays: updated.rotationCadenceDays,
      lastListingAreaChangedAt: updated.lastListingAreaChangedAt,
    });
  } catch (error) {
    console.error('Listing areas PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update listing areas' }, { status: 500 });
  }
}
