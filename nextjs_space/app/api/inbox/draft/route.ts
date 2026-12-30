export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import { isAddressSuppressed, splitQuoted } from '@/lib/outreach/inbox';
import { isThrottled } from '@/lib/request-throttle';
import { generateStructured } from '@/lib/ai/structured';
import { practiceSnapshot } from '@/lib/content-studio/facts';
import { DRAFTS_PER_HOUR, draftInput, draftPrompt, draftRefusal, draftSchema } from '@/lib/inbox-draft';

/** POST /api/inbox/draft { replyId, instruction?, current? } → { draft }. Writes a reply to a referral partner. Never sends it. */
export async function POST(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const parsed = draftInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'I could not read that. Please try again.' }, { status: 400 });
  const { replyId, ...input } = parsed.data;
  const reply = await prisma.outreachReply.findFirst({ where: { id: replyId, userId: user.id }, include: { contact: { select: { name: true, practiceName: true, email: true } } } });
  if (!reply) return NextResponse.json({ error: 'This message is no longer in your inbox.' }, { status: 404 });
  const addresses = [reply.fromEmail, reply.contact?.email].filter((email): email is string => !!email);
  const optedOut = (await Promise.all(addresses.map(email => isAddressSuppressed(user.id, email)))).some(Boolean);
  const source = { message: splitQuoted(reply.textBody).main, subject: reply.subject || '', intent: reply.intent, senderName: reply.fromName || reply.fromEmail, contact: reply.contact, optedOut };
  const refused = draftRefusal(source, input);
  if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status });
  if (!process.env.ABACUSAI_API_KEY) return NextResponse.json({ error: 'I cannot write right now. You can still write the reply yourself.' }, { status: 503 });
  if (await isThrottled('inbox-draft', user.id, DRAFTS_PER_HOUR, 3_600_000)) return NextResponse.json({ error: 'I have written a lot this hour. Please try again later, or write this one yourself.' }, { status: 429 });
  const owner = await prisma.user.findUnique({ where: { id: user.id }, include: { practiceProfile: true } });
  if (!owner) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  const facts = practiceSnapshot(owner, owner.practiceProfile);
  const { system, user: prompt } = draftPrompt(source, { clinician: facts.clinicianName, practice: facts.practiceName, acceptsNewPatients: facts.acceptingNewPatients, bookingUrl: facts.bookingUrl, phone: facts.phone }, input);
  try {
    const result = await generateStructured(draftSchema, system, prompt, { label: 'inbox_draft_reply', temperature: 0.3, maxTokens: 700 });
    return NextResponse.json({ draft: result.data.reply.trim() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    // The message itself is never logged.
    console.error('[inbox/draft] writing failed');
    return NextResponse.json({ error: 'I could not write it just now. Please try again.' }, { status: 502 });
  }
}
