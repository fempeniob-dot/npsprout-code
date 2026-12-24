export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { verifyAddress } from '@/lib/mail/address';

/**
 * POST /api/referral-contacts/[id]/verify-address
 * Verifies the contact's mailing address (Census geocoder → ZIP fallback), stores the result
 * on the contact and returns it. `?apply=1` also writes the corrected block back to the contact.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const contact = await prisma.referralContact.findFirst({ where: { id, userId: user.id } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    const apply = new URL(req.url).searchParams.get('apply') === '1';
    const v = await verifyAddress({ address: contact.address, city: contact.city, state: contact.state, zipCode: contact.zipCode });
    const suggestion = v.suggestion ?? v.normalized;
    const updated = await prisma.referralContact.update({
      where: { id: contact.id },
      data: {
        addressStatus: v.status,
        addressVerifiedAt: new Date(),
        addressSuggestion: (suggestion ?? undefined) as object | undefined,
        ...(apply && suggestion && v.status !== 'undeliverable'
          ? { address: suggestion.street1, city: suggestion.city, state: suggestion.state, zipCode: suggestion.zip, addressStatus: 'verified' }
          : {}),
      },
      select: { id: true, address: true, city: true, state: true, zipCode: true, addressStatus: true, addressVerifiedAt: true, addressSuggestion: true },
    });
    return NextResponse.json({ verification: v, contact: updated });
  } catch (error) {
    console.error('[verify-address] error', error);
    return NextResponse.json({ error: 'Could not verify this address right now.' }, { status: 500 });
  }
}
