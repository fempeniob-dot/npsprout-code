import { z } from 'zod';
import { generateStructured } from '@/lib/ai/structured';
import { fillPlaceholders, getThread, practiceFacts } from './conversations';

/**
 * IN-05: one suggested reply for a thread. Uses the practice name / booking link that are on file and the
 * last few messages; never invents hours, prices, clinical advice or availability. Falls back to a plain
 * acknowledgement when the LLM is unavailable.
 */
const Schema = z.object({ reply: z.string() });

export async function suggestReply(userId: string, threadId: string, staffName?: string | null) {
  const thread = await getThread(userId, threadId);
  if (!thread) return { ok: false as const, error: 'Thread not found.' };
  const facts = await practiceFacts(userId);
  const firstName = thread.contact.name?.split(/\s+/)[0] ?? '';
  const recent = thread.messages.filter((m) => m.kind !== 'system').slice(-8);
  const lastInbound = [...recent].reverse().find((m) => m.direction === 'inbound');
  const fallback = fillPlaceholders(
    `Hi {{first_name}}, this is {{staff_name}} from {{practice_name}}. Thanks for your message — we'll get back to you shortly.${facts.bookingLink ? ' You can also book here: {{booking_link}}' : ''}`,
    { firstName, practiceName: facts.practiceName || 'our office', bookingLink: facts.bookingLink, staffName: staffName || 'the team' },
  );
  if (!lastInbound || !process.env.ABACUSAI_API_KEY) return { ok: true as const, suggestion: fallback, source: 'fallback' as const };

  const system = [
    'You draft one short SMS reply (max 300 characters) from a healthcare practice staff member to a patient or lead.',
    'Use ONLY the facts provided. Do not invent hours, prices, availability, diagnoses, medication advice or names.',
    'If the message asks for something you cannot confirm, say the team will follow up. No emojis. Plain text, one paragraph, no sign-off line.',
    `Start with "Hi ${firstName || 'there'}, this is ${staffName || 'the team'} from ${facts.practiceName || 'the practice'}." only if this is the first staff reply in the thread; otherwise reply naturally.`,
  ].join(' ');
  const user = [
    `Practice: ${facts.practiceName || 'unknown'}`,
    `Booking link: ${facts.bookingLink || 'none on file'}`,
    `Thread tags: ${thread.tags.join(', ') || 'none'}`,
    `First staff reply: ${recent.some((m) => m.direction === 'outbound' && m.authorType === 'staff') ? 'no' : 'yes'}`,
    'Conversation (oldest first):',
    ...recent.map((m) => `${m.direction === 'inbound' ? 'Contact' : m.authorType === 'ai' ? 'AI' : 'Staff'}: ${m.body.slice(0, 400)}`),
  ].join('\n');
  try {
    const res = await generateStructured(Schema, system, user, { label: 'inbox_suggest_reply', temperature: 0.2, maxTokens: 300 });
    const reply = res.data.reply.trim().replace(/\s+/g, ' ').slice(0, 320);
    return { ok: true as const, suggestion: reply || fallback, source: reply ? ('ai' as const) : ('fallback' as const) };
  } catch {
    return { ok: true as const, suggestion: fallback, source: 'fallback' as const };
  }
}
