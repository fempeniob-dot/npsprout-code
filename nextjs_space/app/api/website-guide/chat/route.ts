/**
 * POST /api/website-guide/chat
 *
 * Lets a member answer the Sprout Guide in plain language ("we take Aetna and
 * see adults in Texas", "book online and call me", "decide for me").
 *
 * The model only maps the message onto the CURRENT question's fields and
 * never invents facts: anything not said stays untouched, and the client
 * previews every change in the normal controls before the member continues.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { generateStructured } from '@/lib/ai/structured';

export const dynamic = 'force-dynamic';

const GOALS = ['book', 'call', 'message'] as const;
const AUDIENCES = ['adults', 'kids-teens', 'families', 'telehealth', 'in-person'] as const;
const VIBES = ['calm', 'warm', 'modern', 'bold', 'classic'] as const;

const Updates = z.object({
  practiceName: z.string().max(80).nullable(),
  providerName: z.string().max(80).nullable(),
  credentials: z.string().max(80).nullable(),
  city: z.string().max(60).nullable(),
  states: z.array(z.string().max(40)).max(20).nullable(),
  goals: z.array(z.enum(GOALS)).max(3).nullable(),
  bookingUrl: z.string().max(300).nullable(),
  phone: z.string().max(40).nullable(),
  conditions: z.array(z.string().max(40)).max(12).nullable(),
  audience: z.enum(AUDIENCES).nullable(),
  vibe: z.enum(VIBES).nullable(),
  decideForMe: z.boolean(),
  skip: z.boolean(),
  continue: z.boolean(),
});

const Reply = z.object({
  reply: z.string().min(1).max(240),
  updates: Updates,
});

export type GuideChatUpdates = z.infer<typeof Updates>;

const QUESTION_FIELDS: Record<string, (keyof GuideChatUpdates)[]> = {
  basics: ['practiceName', 'providerName', 'credentials', 'city', 'states', 'continue'],
  goal: ['goals', 'bookingUrl', 'phone', 'decideForMe', 'continue'],
  focus: ['conditions', 'audience', 'decideForMe', 'continue'],
  logo: ['skip', 'continue'],
  photo: ['skip', 'continue'],
  look: ['vibe', 'decideForMe', 'continue'],
  confirm: ['bookingUrl', 'phone', 'continue'],
};

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const question = String(body?.question || '');
  const text = String(body?.text || '').trim().slice(0, 600);
  if (!text) return NextResponse.json({ error: 'Say something first.' }, { status: 400 });
  const fields = QUESTION_FIELDS[question];
  if (!fields) return NextResponse.json({ error: 'This question does not take typed answers.' }, { status: 400 });

  const context = (body?.context && typeof body.context === 'object') ? body.context : {};
  const options = (body?.options && typeof body.options === 'object') ? body.options : {};

  const system = `You are the Sprout Guide, a friendly assistant that helps a psychiatric nurse practitioner set up their practice website one question at a time.
The member just typed an answer to the question "${question}". Map ONLY what they actually said onto the allowed fields for this question: ${fields.join(', ')}.
Rules:
- Every other field in the schema must be null (or false for booleans). Never guess or invent names, phone numbers, links, insurances, credentials or locations that were not stated.
- Keep existing answers unless the member clearly changes them. Adding ("also Texas") means merge with the current value; replacing ("only Texas") means replace.
- states: US state names or 2-letter codes. goals: 'book' = book online / schedule, 'call' = phone / call me, 'message' = contact form / message / email. Several goals may be chosen at once.
- conditions: pick from the known options when they match (case-insensitive); otherwise keep the member's own short wording (max 3 words each).
- audience and vibe: only one of the allowed values.
- decideForMe: true when they ask you to choose / decide / pick for them. skip: true when they want to skip this question. continue: true when they say next / continue / looks good / done and change nothing.
- reply: ONE short, warm sentence (max 140 characters) confirming what you set, or asking for the one missing piece. Never promise anything about their website's results.`;

  const user = `Question: ${question}
Current answers (JSON): ${JSON.stringify(context).slice(0, 2500)}
Known options (JSON): ${JSON.stringify(options).slice(0, 1500)}
Member's message: """${text}"""`;

  try {
    const result = await generateStructured(Reply, system, user, { temperature: 0.1, maxTokens: 600, retries: 1, label: 'sprout_guide_chat' });
    // Belt and braces: drop anything outside this question's allowed fields.
    const updates = { ...result.data.updates } as Record<string, unknown>;
    for (const key of Object.keys(updates)) {
      if (!fields.includes(key as keyof GuideChatUpdates)) updates[key] = typeof updates[key] === 'boolean' ? false : null;
    }
    return NextResponse.json({ ok: true, reply: result.data.reply, updates });
  } catch (error) {
    console.error('[website-guide/chat]', error);
    return NextResponse.json({ error: "I couldn't read that — try the buttons, or say it another way." }, { status: 502 });
  }
}
