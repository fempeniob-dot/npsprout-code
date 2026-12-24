import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { networkCommandSchema } from '@/lib/content-network/review';
import { applyNetworkCommand } from '@/lib/content-network/server';
import { studioFailure } from '@/lib/content-studio/server';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: Promise<{ cid: string; channel: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { cid, channel } = await params;
    const body = await req.json();
    // Never reinterpret a publishing request as a manual assertion.
    if (body?.action === 'publish') return NextResponse.json({ error: 'External publishing is disabled. Post approved text yourself, then explicitly record a manual post.', blocked: true, providerConfirmed: false }, { status: 409 });
    const command = networkCommandSchema.parse(body);
    const draft = await prisma.$transaction(db => applyNetworkCommand(db, cid, channel, command, gate.admin.id));
    return NextResponse.json({ draft, providerConfirmed: false });
  } catch (error) { return studioFailure(error); }
}
