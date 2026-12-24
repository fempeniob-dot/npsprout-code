export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, getEnrichmentView, reviewEnrichmentField } from '@/lib/enrichment/server';

/** POST { action: 'accept' | 'reject' } — use a found detail on the contact, or dismiss it. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; fieldId: string }> }) {
  const { id, fieldId } = await params;
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const contact = await prisma.referralContact.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    if (action !== 'accept' && action !== 'reject') return NextResponse.json({ error: 'action must be accept or reject' }, { status: 400 });

    const outcome = await reviewEnrichmentField(user.id, id, fieldId, action);
    if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: outcome.code });
    const view = await getEnrichmentView(id);
    return NextResponse.json({ status: outcome.status, contact: outcome.contact, ...view });
  } catch (error) {
    console.error('[enrichment field] error', error);
    return NextResponse.json({ error: 'Could not update this detail right now.' }, { status: 500 });
  }
}
