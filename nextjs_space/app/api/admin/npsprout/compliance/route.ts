import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { checkReviewReply, checkArticle } from '@/lib/npsprout/compliance';

export const dynamic = 'force-dynamic';

// Admin-only. Runs the real HIPAA guardrail on arbitrary text.
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  const body = await req.json().catch(() => ({}));
  const kind = body?.kind === 'article' ? 'article' : 'reply';

  if (kind === 'article') {
    const result = checkArticle({
      body: String(body?.text || ''),
      hasByline: Boolean(body?.hasByline),
      hasDisclaimer: Boolean(body?.hasDisclaimer),
      citationCount: Number(body?.citationCount || 0),
    });
    return NextResponse.json({ kind, ...result });
  }

  const result = checkReviewReply(String(body?.text || ''));
  return NextResponse.json({ kind, ...result });
}
