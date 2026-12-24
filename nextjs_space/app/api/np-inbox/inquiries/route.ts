export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { listInquiries } from '@/lib/np-inbox/inquiries';

// GET /api/np-inbox/inquiries — all website "Contact us" inquiries for the kanban board.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { items, counts } = await listInquiries(userId);
  return NextResponse.json({ items, counts });
}
