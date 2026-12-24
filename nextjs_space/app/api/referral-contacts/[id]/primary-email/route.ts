export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { contactHandoffState, setPrimaryEmail } from '@/lib/lead-search/found-contacts';

/** Choose which of a contact's known email addresses to send to (or add a new one). Never sends. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (freeUserPreviewActive(session)) return NextResponse.json({ error: 'Preview mode is read-only.' }, { status: 403 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const result = await setPrimaryEmail(user.id, id, String(body?.email ?? ''));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  const state = await contactHandoffState([id]);
  const contact = await prisma.referralContact.findUnique({ where: { id }, select: { id: true, email: true } });
  return NextResponse.json({ ...contact, ...state[id] });
}
