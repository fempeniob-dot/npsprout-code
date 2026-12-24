export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { addStaff, listStaff, removeStaff } from '@/lib/messaging/conversations';

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ staff: await listStaff(userId) });
}

// POST /api/messaging/staff { name, email? }
export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { name?: string; email?: string };
  const r = await addStaff(userId, { name: String(body.name || ''), email: body.email ? String(body.email) : null });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ staff: await listStaff(userId), added: r.staff });
}

// DELETE /api/messaging/staff?id=
export async function DELETE(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  await removeStaff(userId, id);
  return NextResponse.json({ staff: await listStaff(userId) });
}
