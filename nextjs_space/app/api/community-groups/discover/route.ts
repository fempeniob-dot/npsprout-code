export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'AI not configured' }, { status: 500 });

    const body = await req.json();
    const city = body.city || '';
    const state = body.state || '';
    const platform = body.platform || 'facebook';

    const profile = user.practiceProfile;
    const specialties = profile?.specialties || [];
    const practiceName = profile?.practiceName || user.name || 'a PMHNP practice';

    const systemPrompt = `You are a marketing advisor for psychiatric mental health nurse practitioners (PMHNPs). Your job is to help a PMHNP find community groups to join for building referral relationships and local visibility.

CRITICAL HONESTY RULES:
- You CANNOT browse the internet, so you must NOT claim any specific named group definitely exists.
- NEVER invent precise member counts. Do not output fake numbers.
- Instead, describe realistic group TYPES/archetypes a PMHNP should look for, plus a good search phrase to find them.
- Use commonly-real patterns for names (e.g. "[City] Moms", "[City] Small Business Network", "[County] Therapists & Counselors", "[State] Mental Health Professionals"), framed as what to search for, not a guaranteed listing.
- Focus on OPEN groups where providers can build visibility, never closed clinical/patient forums or anything that could expose protected health information.
- Include a mix: provider/professional networking, parent & family, community wellness, local business, mental health advocacy.`;

    const userPrompt = `Suggest community group search ideas for a PMHNP in ${city}${state ? ', ' + state : ''} on ${platform}.

Practice: ${practiceName}
Specialties: ${specialties.join(', ') || 'General psychiatry, anxiety, depression, ADHD'}

Return EXACTLY a JSON array of 6-8 suggestions. Each object must have:
- "name": a realistic group name to search for (localized to the city where sensible)
- "searchQuery": the exact phrase to type into ${platform}'s search box to find this kind of group
- "category": one of "Provider Networking", "Parent & Family", "Community Wellness", "Professional Development", "Local Business", "Mental Health Advocacy"
- "sizeHint": a QUALITATIVE size label only, one of "Local / small", "Mid-size", "Large community" (never a number)
- "reason": 1-2 sentences on why this type of group is valuable for referrals or visibility
- "postIdea": a brief suggestion for a respectful first post (introduce yourself, offer value, no hard selling)

Return ONLY the JSON array, no other text.`;

    const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
      }),
    });

    if (!res.ok) {
      console.error('LLM error:', res.status);
      return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
    }

    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || '[]';

    // Parse JSON from response
    let groups: any[] = [];
    try {
      const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      groups = JSON.parse(cleaned);
    } catch {
      console.error('Failed to parse LLM response:', raw);
      return NextResponse.json({ error: 'Failed to parse AI suggestions' }, { status: 500 });
    }

    // Build reliable, platform-native search deep-links server-side (never trust the LLM to construct URLs).
    const buildSearchUrl = (query: string) => {
      const q = encodeURIComponent(query || '');
      if (platform === 'facebook') return `https://www.facebook.com/search/groups/?q=${q}`;
      if (platform === 'linkedin') return `https://www.linkedin.com/search/results/groups/?keywords=${q}`;
      return `https://www.google.com/search?q=${q}`;
    };

    const normalized = (Array.isArray(groups) ? groups : []).map((g: any) => {
      const searchQuery = g?.searchQuery || g?.name || '';
      return {
        name: g?.name || searchQuery,
        searchQuery,
        platform,
        category: g?.category || null,
        sizeHint: g?.sizeHint || null,
        searchUrl: buildSearchUrl(searchQuery),
        reason: g?.reason || null,
        postIdea: g?.postIdea || null,
      };
    });

    return NextResponse.json({ groups: normalized });
  } catch (e) {
    console.error('POST /api/community-groups/discover error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
