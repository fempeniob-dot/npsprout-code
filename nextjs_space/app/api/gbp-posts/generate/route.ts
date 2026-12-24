export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const SEASONAL_CONTEXT: Record<number, string> = {
  0: 'New Year resolutions, fresh starts, setting mental health goals for the year ahead',
  1: 'Valentine\'s/relationship stress, seasonal depression continuing, self-love and self-care',
  2: 'Spring anxiety, daylight saving adjustment, seasonal transitions, women\'s history month',
  3: 'Stress Awareness Month, spring cleaning for mental health, seasonal mood shifts',
  4: 'Mental Health Awareness Month, end-of-school stress, maternal mental health',
  5: 'Summer transitions, kids home from school, PTSD Awareness Month, men\'s mental health',
  6: 'Summer self-care, social anxiety around gatherings, Independence Day stress',
  7: 'Back-to-school anxiety, transition planning, late-summer burnout',
  8: 'Suicide Prevention Month, back-to-school adjustment, fall routine building',
  9: 'World Mental Health Day, seasonal depression onset, ADHD Awareness Month',
  10: 'Daylight saving depression, holiday anxiety starting, gratitude practices',
  11: 'Holiday stress, family dynamics, seasonal affective disorder, year-end reflection',
};

const POST_CATEGORIES = ['educational_tip', 'seasonal_relevance', 'community_engagement'] as const;

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;
    const { category } = await req.json();

    const month = new Date().getMonth();
    const monthName = new Date().toLocaleString('en-US', { month: 'long' });
    const seasonalContext = SEASONAL_CONTEXT[month] || '';

    const providerName = user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Provider';
    const specialties = profile?.specialties?.join(', ') || 'mental health';
    const practiceName = profile?.practiceName || '';
    const location = profile?.zipCode || '';

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'LLM API not configured' }, { status: 500 });
    }

    const systemPrompt = `You are an expert Google Business Profile post writer for mental health providers. You write short, engaging posts that drive local patient engagement.

CRITICAL RULES:
- Each post MUST be 150–300 characters (this is total character count, not word count)
- Front-load value in the first 80 characters (this shows in preview)
- NO phone numbers or URLs in the text body (GBP uses separate CTA buttons)
- NO hashtags (GBP doesn't support them)
- NO excessive capitalization
- Write for PATIENTS, not providers — avoid clinical jargon
- NEVER reference specific patients or use any PHI
- Be warm, approachable, and actionable
- Include a natural call-to-action phrase at the end
- Each post should feel like it was written by a real person, not AI

Return ONLY valid JSON array with exactly 3 posts. Each post object must have:
- "text": the post content (150-300 chars)
- "cta": one of "Book", "Call", "Learn More"
- "category": one of "educational_tip", "seasonal_relevance", "community_engagement"
- "angle": a 3-5 word description of the post's angle

Example format:
[{"text":"...","cta":"Book","category":"educational_tip","angle":"ADHD coping strategies"}]`;

    const userPrompt = `Generate 3 Google Business Profile posts for this mental health provider:

Provider: ${providerName}
Practice: ${practiceName}
Specialties: ${specialties}
Location: ${location}
Current Month: ${monthName}
Seasonal Context: ${seasonalContext}
${category ? `Focus Category: ${category}` : 'Generate one of each category: educational_tip, seasonal_relevance, community_engagement'}

Make each post unique with a different angle. The posts should feel natural and human-written.`;

    const response = await fetch('https://api.abacus.ai/api/v0/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        llmName: 'CLAUDE_V3_5_SONNET',
        temperature: 0.8,
      }),
    });

    if (!response.ok) {
      console.error('LLM API error:', response.status, await response.text());
      return NextResponse.json({ error: 'Failed to generate posts' }, { status: 500 });
    }

    const data = await response.json();
    const content = data?.response || data?.choices?.[0]?.message?.content || '';

    // Parse JSON from the response
    let posts;
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      posts = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      console.error('Failed to parse GBP posts JSON:', content);
      return NextResponse.json({ error: 'Failed to parse generated posts' }, { status: 500 });
    }

    // Validate and store each post
    const storedPosts = [];
    for (const post of posts) {
      const stored = await prisma.generatedContent.create({
        data: {
          userId: user.id,
          platform: 'gbp_post',
          contentType: post.category || 'educational_tip',
          content: JSON.stringify({
            text: post.text,
            cta: post.cta || 'Learn More',
            angle: post.angle || '',
            charCount: post.text?.length || 0,
          }),
          specialties: profile?.specialties || [],
          tone: 'professional',
        },
      });
      storedPosts.push({
        id: stored.id,
        text: post.text,
        cta: post.cta || 'Learn More',
        category: post.category || 'educational_tip',
        angle: post.angle || '',
        charCount: post.text?.length || 0,
        createdAt: stored.createdAt,
      });
    }

    // Update lastActiveAt
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    return NextResponse.json({ posts: storedPosts });
  } catch (error) {
    console.error('GBP post generation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
