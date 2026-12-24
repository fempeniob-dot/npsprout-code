import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';
import { playground } from '@/lib/brand-voice/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const schema = z.object({
  text: z.string().trim().min(1, 'Type a message').max(2000),
  history: z.array(z.object({ role: z.enum(['contact', 'bot', 'admin']), content: z.string().max(4000) })).max(40).optional().default([]),
});

/** Runs the live decision pipeline without saving, sending, alerting or counting toward the monthly cap. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const decision = await playground(id, parsed.data.text, parsed.data.history);
  if (!decision) return bad('Agent not found', 404);
  return NextResponse.json({ decision });
}
