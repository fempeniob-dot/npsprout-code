export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { logActivity } from '@/lib/admin/sitebot/ops';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const clients = await prisma.siteBotClient.findMany({ include: { listings: true }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json(clients, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { name, email, phone, specialty, notes } = (await request.json()) ?? {};
    if (!name || !String(name).trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    const client = await prisma.siteBotClient.create({
      data: { name: String(name).trim(), email: email || null, phone: phone || null, specialty: specialty || null, notes: notes ?? '', createdById: gate.admin.id },
    });
    await logActivity('client_created', `Added client: "${client.name}"`, gate.admin.name || gate.admin.email);
    return NextResponse.json(client, { status: 201 });
  } catch (err) {
    console.error('[sitebot] create client failed', err);
    return NextResponse.json({ error: 'Failed to create client' }, { status: 500 });
  }
}
