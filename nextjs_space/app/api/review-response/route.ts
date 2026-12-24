export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');

  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.6,
      max_tokens: 1000,
    }),
  });

  if (!res.ok) throw new Error('LLM API error');
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { reviewText, starRating, platform } = await req.json();

    if (!reviewText?.trim()) {
      return NextResponse.json({ error: 'Review text is required' }, { status: 400 });
    }

    // Get practice profile for personalization
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { practiceProfile: true },
    });

    const practiceName = user?.practiceProfile?.practiceName || user?.name || 'our practice';
    const providerName = user?.name || 'Provider';

    const systemPrompt = `You are a review response specialist for healthcare practices, specifically for Psychiatric Mental Health Nurse Practitioners (PMHNPs).

RULES — YOU MUST FOLLOW THESE STRICTLY:
1. NEVER confirm or deny a provider-patient relationship (HIPAA)
2. NEVER reference specific treatments, diagnoses, or medications
3. NEVER use the reviewer's name unless they signed publicly
4. Keep responses professional, empathetic, and concise (2-4 sentences)
5. For positive reviews: Express gratitude, reinforce the value mentioned
6. For negative reviews: Acknowledge concern, invite offline resolution, provide contact info
7. Never be defensive or argumentative
8. Sign off with the provider's first name only

Practice: ${practiceName}
Provider: ${providerName}`;

    const userPrompt = `Generate a HIPAA-compliant response to this ${starRating ? starRating + '-star ' : ''}review${platform ? ' on ' + platform : ''}:

"${reviewText.trim()}"

Provide ONLY the response text, no explanations or labels.`;

    const response = await callLLM(systemPrompt, userPrompt);

    return NextResponse.json({ response: response.trim() });
  } catch (err) {
    console.error('Review response error:', err);
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}
