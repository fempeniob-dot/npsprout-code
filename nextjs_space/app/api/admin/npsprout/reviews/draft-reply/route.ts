import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/auth';
import { generateStructured } from '@/lib/ai/structured';
import { checkReviewReply } from '@/lib/npsprout/compliance';
import { DEMO_PRACTICE } from '@/lib/npsprout/demo';

export const dynamic = 'force-dynamic';

const ReplySchema = z.object({
  reply: z.string().describe('The review reply, 4 sentences or fewer, brand voice, HIPAA-safe.'),
});

// Admin-only. Drafts a HIPAA-safe review reply with the real LLM, then runs the
// compliance guardrail. If the first draft is blocked, it asks the model to redraft once.
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  const body = await req.json().catch(() => ({}));
  const rating = Number(body?.rating || 5);
  const reviewText = String(body?.reviewText || '').slice(0, 1500);
  const instruction = String(body?.instruction || '').slice(0, 300);

  const system = [
    'You write Google review replies for a US nurse-practitioner practice.',
    `Practice: ${DEMO_PRACTICE.name}, phone ${DEMO_PRACTICE.phone}.`,
    'HIPAA RULES (critical): never confirm the reviewer is or was a patient; never mention any',
    'condition, treatment, visit, appointment, medication, diagnosis or health detail. Thank them',
    'generically. For negative reviews, be empathetic and invite them to call the office to resolve it.',
    'Keep it to 4 sentences or fewer, warm and professional.',
  ].join(' ');

  async function draft(extra = ''): Promise<string> {
    const user = [
      `Review rating: ${rating} star(s).`,
      reviewText ? `Review text: "${reviewText}"` : 'The review has no text (rating only).',
      instruction ? `Also: ${instruction}.` : '',
      extra,
    ].filter(Boolean).join('\n');
    const res = await generateStructured(ReplySchema, system, user, { label: 'nps_review_reply', temperature: 0.4, maxTokens: 500 });
    return res.data.reply;
  }

  try {
    let reply = await draft();
    let check = checkReviewReply(reply);
    if (!check.pass) {
      reply = await draft(`Your previous draft violated HIPAA rules (${check.flags.map((f) => f.message).join('; ')}). Rewrite it generically with NO patient/health references.`);
      check = checkReviewReply(reply);
    }
    return NextResponse.json({ reply, compliance: check });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Could not draft a reply right now.' }, { status: 502 });
  }
}
