export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const existing = await prisma.referralContact.findFirst({ where: { id: id, userId: user.id } });
    if (!existing) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    const body = await request.json();
    const addressKeys = ['address', 'city', 'state', 'zipCode'] as const;
    const addressChanged = addressKeys.some((k) => body?.[k] !== undefined && (body[k] || null) !== (existing[k] || null));
    const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
    const updated = await prisma.referralContact.update({
      where: { id: id },
      data: {
        ...(body?.name !== undefined && { name: body.name }),
        ...(body?.email !== undefined && { email: body.email }),
        ...(body?.phone !== undefined && { phone: body.phone }),
        ...(body?.stage !== undefined && { stage: body.stage }),
        ...(body?.notes !== undefined && { notes: body.notes }),
        ...(body?.practiceName !== undefined && { practiceName: body.practiceName }),
        ...(body?.specialty !== undefined && { specialty: body.specialty }),
        ...(body?.address !== undefined && { address: clean(body.address) }),
        ...(body?.city !== undefined && { city: clean(body.city) }),
        ...(body?.state !== undefined && { state: clean(body.state)?.toUpperCase().slice(0, 2) ?? null }),
        ...(body?.zipCode !== undefined && { zipCode: clean(body.zipCode) }),
        // A new address has to be checked again before anything is mailed to it.
        ...(addressChanged && { addressStatus: null, addressVerifiedAt: null, addressSuggestion: Prisma.JsonNull }),
        ...(body?.nextFollowUpAt !== undefined && { nextFollowUpAt: body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null }),
        ...(body?.lastContactedAt !== undefined && { lastContactedAt: body.lastContactedAt ? new Date(body.lastContactedAt) : null }),
      },
    });

    if (body?.stage && body.stage !== existing.stage) {
      await prisma.contactActivity.create({
        data: {
          contactId: id,
          type: 'stage_change',
          description: `Stage changed from ${existing.stage} to ${body.stage}`,
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Update contact error:', error);
    return NextResponse.json({ error: 'Failed to update contact' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const existing = await prisma.referralContact.findFirst({ where: { id: id, userId: user.id } });
    if (!existing) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    await prisma.referralContact.delete({ where: { id: id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete contact error:', error);
    return NextResponse.json({ error: 'Failed to delete contact' }, { status: 500 });
  }
}
