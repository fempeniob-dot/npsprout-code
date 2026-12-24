// Issue / list / revoke extension connection tokens. Issuing needs the signed-in
// web session; revoking works with either the session or the token itself.
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { issueToken, requireCopilotUser, copilotJson, copilotOptions } from '@/lib/copilot/auth';

export const dynamic = 'force-dynamic';

export async function OPTIONS() { return copilotOptions(); }

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { label?: string };
  const active = await prisma.copilotToken.count({ where: { userId: session.user.id, revokedAt: null } });
  if (active >= 10) return NextResponse.json({ error: 'You already have 10 connected devices. Disconnect one first.' }, { status: 409 });
  const { token, id } = await issueToken(session.user.id, body.label);
  return NextResponse.json({ token, id }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const rows = await prisma.copilotToken.findMany({ where: { userId: session.user.id, revokedAt: null }, select: { id: true, label: true, createdAt: true, lastUsedAt: true }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ devices: rows }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const session = await auth();
  if (session?.user?.id) {
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    await prisma.copilotToken.updateMany({ where: { id, userId: session.user.id }, data: { revokedAt: new Date() } });
    return NextResponse.json({ ok: true });
  }
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  await prisma.copilotToken.update({ where: { id: gate.user.tokenId }, data: { revokedAt: new Date() } });
  return copilotJson({ ok: true });
}
