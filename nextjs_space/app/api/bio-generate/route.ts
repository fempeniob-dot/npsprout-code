export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const tone = body?.tone ?? 'professional';
    const platform = body?.platform ?? 'psychology_today';
    const focus = body?.focus ?? 'general';

    const profile = user?.practiceProfile;
    const profileContext = profile ? `
Practice Name: ${profile?.practiceName ?? 'Not set'}
Specialties: ${(profile?.specialties ?? []).join(', ') || 'General psychiatry'}
States: ${(profile?.states ?? []).join(', ') || 'Not specified'}
Years Experience: ${profile?.yearsExperience ?? 'Not specified'}
Education: ${profile?.education ?? 'Not specified'}
Credentials: ${(profile?.credentials ?? []).join(', ') || 'Not specified'}
Certifications: ${(profile?.certifications ?? []).join(', ') || 'Not specified'}
Existing Bio: ${profile?.bio ?? 'None'}
` : 'No practice profile set up yet.';

    const systemPrompt = `You are an expert healthcare marketing copywriter specializing in psychiatric mental health.
Generate a compelling professional bio for a nurse practitioner. Use only the credentials, specialties and facts in the profile below; never invent credentials, numbers, prices, insurance plans or services. Write 'Not specified' details out rather than guessing them.

The bio should be optimized for ${platform === 'psychology_today' ? 'Psychology Today' : platform === 'google_business' ? 'Google Business Profile' : 'a professional website'}.

Tone: ${tone}
Focus Area: ${focus}

Practitioner Profile:
${profileContext}

Please respond in JSON format with the following structure:
{
  "bio": "The generated bio text (2-3 paragraphs)",
  "headline": "A compelling one-line headline",
  "keywords": ["keyword1", "keyword2", "keyword3"],
  "tips": ["tip1", "tip2"]
}
Respond with raw JSON only. Do not include code blocks, markdown, or any other formatting.`;

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 500 });
    }

    const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-5.4-mini',
        messages: [{ role: 'user', content: systemPrompt }],
        stream: true,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('LLM API error:', errorText);
      return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let buffer = '';
        let partialRead = '';
        try {
          while (true) {
            const { done, value } = await reader!.read();
            if (done) break;
            partialRead += decoder.decode(value, { stream: true });
            const lines = partialRead.split('\n');
            partialRead = lines.pop() ?? '';
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data === '[DONE]') {
                  try {
                    const finalResult = JSON.parse(buffer);
                    // Save to database
                    await prisma.generatedContent.create({
                      data: {
                        userId: user.id,
                        platform,
                        contentType: 'bio',
                        content: JSON.stringify(finalResult),
                        keywords: finalResult?.keywords ?? [],
                        specialties: profile?.specialties ?? [],
                        tone,
                      },
                    });
                    const finalData = JSON.stringify({ status: 'completed', result: finalResult });
                    controller.enqueue(encoder.encode(`data: ${finalData}\n\n`));
                  } catch (parseErr) {
                    const errorData = JSON.stringify({ status: 'completed', result: { bio: buffer, headline: '', keywords: [], tips: [] } });
                    controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
                  }
                  return;
                }
                try {
                  const parsed = JSON.parse(data);
                  buffer += parsed?.choices?.[0]?.delta?.content ?? '';
                  const progressData = JSON.stringify({ status: 'processing', message: 'Generating your bio...' });
                  controller.enqueue(encoder.encode(`data: ${progressData}\n\n`));
                } catch (e) {
                  // Skip invalid JSON
                }
              }
            }
          }
        } catch (error) {
          console.error('Stream error:', error);
          const errData = JSON.stringify({ status: 'error', message: 'Stream processing failed' });
          controller.enqueue(encoder.encode(`data: ${errData}\n\n`));
        } finally {
          controller.close();
        }
      },
    });

    // Track milestone
    try {
      await prisma.userMilestone.upsert({
        where: { userId_milestone: { userId: user.id, milestone: 'first_bio_generated' } },
        create: { userId: user.id, milestone: 'first_bio_generated' },
        update: {},
      });
    } catch {}

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Bio generate error:', error);
    return NextResponse.json({ error: 'Failed to generate bio' }, { status: 500 });
  }
}
