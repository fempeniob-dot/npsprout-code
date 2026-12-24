export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

const SEASONAL_ANGLES: Record<number, { theme: string; angle: string }> = {
  0: { theme: 'New Year', angle: 'New Year resolutions, fresh starts, goal-setting for mental wellness' },
  1: { theme: 'Heart Health & Relationships', angle: 'Relationship stress, self-love, Valentine anxiety' },
  2: { theme: 'Spring Renewal', angle: 'Spring transitions, daylight saving adjustment, renewed energy for growth' },
  3: { theme: 'Stress Awareness', angle: 'Stress Awareness Month, spring cleaning your mental health routines' },
  4: { theme: 'Mental Health Awareness', angle: 'Mental Health Awareness Month, breaking stigma, reaching out for help' },
  5: { theme: 'Summer Transitions', angle: 'Kids home from school, PTSD Awareness Month, summer schedule changes' },
  6: { theme: 'Mid-Year Reset', angle: 'Summer self-care, social anxiety around gatherings, mid-year check-in' },
  7: { theme: 'Back-to-School', angle: 'Back-to-school anxiety, transition planning, ADHD assessment season' },
  8: { theme: 'Suicide Prevention', angle: 'Suicide Prevention Month, asking for help, building support systems' },
  9: { theme: 'World Mental Health Day', angle: 'World Mental Health Day, seasonal depression onset, ADHD Awareness' },
  10: { theme: 'Holiday Prep', angle: 'Daylight saving depression, holiday anxiety beginning, gratitude practices' },
  11: { theme: 'Holiday Season', angle: 'Holiday stress, family dynamics, seasonal affective disorder, year-end reflection' },
};

// GET: Retrieve freshness status
export async function GET() {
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

    const lastRefreshAt = user.practiceProfile?.lastPtRefreshAt;
    const daysSinceRefresh = lastRefreshAt
      ? Math.floor((Date.now() - new Date(lastRefreshAt).getTime()) / (1000 * 60 * 60 * 24))
      : null;

    let status: 'fresh' | 'aging' | 'stale' | 'unknown' = 'unknown';
    if (daysSinceRefresh === null) status = 'unknown';
    else if (daysSinceRefresh < 30) status = 'fresh';
    else if (daysSinceRefresh < 60) status = 'aging';
    else status = 'stale';

    const month = new Date().getMonth();
    const seasonal = SEASONAL_ANGLES[month];

    return NextResponse.json({
      lastRefreshAt,
      daysSinceRefresh,
      status,
      seasonal,
      ptProfileUrl: user.practiceProfile?.ptProfileUrl || null,
    });
  } catch (error) {
    console.error('PT freshness GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST: Mark as refreshed OR generate seasonal refresh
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

    const { action } = await req.json();

    if (action === 'mark_refreshed') {
      if (user.practiceProfile) {
        await prisma.practiceProfile.update({
          where: { userId: user.id },
          data: { lastPtRefreshAt: new Date() },
        });
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { lastActiveAt: new Date() },
      });
      return NextResponse.json({ success: true, lastRefreshAt: new Date() });
    }

    if (action === 'generate_seasonal_refresh') {
      const apiKey = process.env.ABACUSAI_API_KEY;
      if (!apiKey) {
        return NextResponse.json({ error: 'LLM API not configured' }, { status: 500 });
      }

      const profile = user.practiceProfile;
      const providerName = user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Provider';
      const specialties = profile?.specialties?.join(', ') || 'mental health';
      const month = new Date().getMonth();
      const monthName = new Date().toLocaleString('en-US', { month: 'long' });
      const seasonal = SEASONAL_ANGLES[month];

      const systemPrompt = `You are an expert Psychology Today profile writer for psychiatric nurse practitioners. Generate refreshed bio sections that incorporate seasonal relevance.

Return ONLY valid JSON:
{
  "whatIHelp": { "text": "...", "charCount": N },
  "myApproach": { "text": "...", "charCount": N },
  "aboutMe": { "text": "...", "charCount": N },
  "seasonalNote": "A 1-sentence explanation of what seasonal angle was woven in"
}

CRITICAL RULES:
- whatIHelp ("What can I help with?") MUST be ≤640 characters
- myApproach ("What's my approach?") MUST be ≤360 characters
- aboutMe ("About me") MUST be ≤360 characters
- Write in first person
- Be warm, empathetic, professional
- Weave in the seasonal theme naturally — don't force it
- Lead with conditions, not credentials
- Include specific populations and treatment approaches
- NEVER mention specific patients or include PHI`;

      const userPrompt = `Generate seasonally-refreshed Psychology Today bio sections for:

Provider: ${providerName}
Specialties: ${specialties}
Month: ${monthName}
Seasonal Theme: ${seasonal.theme}
Seasonal Angle: ${seasonal.angle}

Make the seasonal relevance feel natural, not forced. The bio should stand on its own while subtly incorporating the seasonal context.`;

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
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        console.error('LLM error:', response.status);
        return NextResponse.json({ error: 'Failed to generate refresh' }, { status: 500 });
      }

      const data = await response.json();
      const content = data?.response || data?.choices?.[0]?.message?.content || '';

      let result;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        result = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch {
        return NextResponse.json({ error: 'Failed to parse generated bio' }, { status: 500 });
      }

      // Store the generated content
      await prisma.generatedContent.create({
        data: {
          userId: user.id,
          platform: 'psychology_today',
          contentType: 'seasonal_refresh',
          content: JSON.stringify(result),
          specialties: profile?.specialties || [],
          tone: 'professional',
        },
      });

      await prisma.user.update({
        where: { id: user.id },
        data: { lastActiveAt: new Date() },
      });

      return NextResponse.json({ refresh: result });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('PT freshness POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
