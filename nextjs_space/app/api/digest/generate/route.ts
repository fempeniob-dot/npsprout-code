export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

/**
 * POST /api/digest/generate
 * Generate an AI weekly digest for a specific user or all users (admin).
 * Can be called from admin dashboard or via a scheduled task.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const targetUserId = body.userId || session.user.id;

    // Only admins can generate for other users
    if (targetUserId !== session.user.id) {
      const admin = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
      if (admin?.role !== 'admin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    // Calculate week boundaries (last Monday to Sunday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7) - 7); // Last Monday
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    // Check if digest already exists
    const existing = await prisma.weeklyDigest.findUnique({
      where: { userId_weekStart: { userId: targetUserId, weekStart: monday } },
    });
    if (existing) {
      return NextResponse.json({ digest: existing, cached: true });
    }

    // Gather metrics for the week
    const [events, actionLogs, courseProgress, healthScore, referralCount, nudges] = await Promise.all([
      prisma.userEvent.findMany({
        where: { userId: targetUserId, createdAt: { gte: monday, lte: sunday } },
        select: { eventType: true, eventName: true, page: true, createdAt: true },
      }),
      prisma.actionLog.findMany({
        where: { userId: targetUserId, createdAt: { gte: monday, lte: sunday } },
        select: { title: true, points: true, createdAt: true },
      }),
      prisma.userCourseProgress.findMany({
        where: { userId: targetUserId },
        select: { courseId: true, completedAt: true },
      }),
      prisma.userHealthScore.findFirst({
        where: { userId: targetUserId },
        orderBy: { calculatedAt: 'desc' },
        select: { overallScore: true, recencyScore: true, frequencyScore: true, breadthScore: true, depthScore: true, streakScore: true, segment: true },
      }),
      prisma.referralContact.count({ where: { userId: targetUserId } }),
      prisma.smartNudge.findMany({
        where: { userId: targetUserId, createdAt: { gte: monday, lte: sunday } },
        select: { nudgeType: true, status: true },
      }),
    ]);

    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { name: true, firstName: true },
    });

    // Compute metrics
    const eventsCount = events.length;
    const uniquePages = new Set(events.filter(e => e.page).map(e => e.page)).size;
    const coreActions = events.filter(e => e.eventType === 'core_action');
    const actionsCompleted = actionLogs.length;
    const pointsEarned = actionLogs.reduce((s, a) => s + (a.points || 0), 0);
    const featuresUsed = new Set(events.map(e => e.eventName)).size;
    const coursesInProgress = courseProgress.filter(cp => !cp.completedAt).length;
    const coursesCompleted = courseProgress.filter(cp => !!cp.completedAt).length;
    const nudgesClicked = nudges.filter(n => n.status === 'clicked').length;
    const nudgesDismissed = nudges.filter(n => n.status === 'dismissed').length;

    // Calculate streak days this week
    const activeDays = new Set(actionLogs.map(a => a.createdAt.toISOString().slice(0, 10))).size;

    const metrics = {
      eventsCount,
      uniquePages,
      coreActionsCount: coreActions.length,
      actionsCompleted,
      pointsEarned,
      featuresUsed,
      activeDays,
      referralCount,
      coursesInProgress,
      coursesCompleted,
      healthScore: healthScore?.overallScore ?? null,
      healthSegment: healthScore?.segment ?? null,
      nudgesClicked,
      nudgesDismissed,
    };

    // Generate AI summary
    const userName = user?.firstName || user?.name || 'there';
    const prompt = buildDigestPrompt(userName, metrics, coreActions, healthScore);

    let summary = '';
    let highlights: string[] = [];
    let recommendations: string[] = [];

    try {
      const apiKey = process.env.ABACUSAI_API_KEY;
      if (apiKey) {
        const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: 'claude-3-5-sonnet-20241022',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 800,
            temperature: 0.7,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const content = data?.choices?.[0]?.message?.content || '';
          const parsed = parseDigestResponse(content);
          summary = parsed.summary;
          highlights = parsed.highlights;
          recommendations = parsed.recommendations;
        }
      }
    } catch (err) {
      console.error('AI digest generation failed:', err);
    }

    // Fallback if AI fails
    if (!summary) {
      summary = `Hi ${userName}! This week you completed ${actionsCompleted} actions, earned ${pointsEarned} points, and were active for ${activeDays} days. ${healthScore ? `Your engagement score is ${healthScore.overallScore}/100 (${healthScore.segment}).` : ''}`;
      highlights = [
        actionsCompleted > 0 ? `Completed ${actionsCompleted} daily moves` : 'No daily moves completed this week',
        `Visited ${uniquePages} unique pages`,
        coreActions.length > 0 ? `${coreActions.length} core actions taken` : 'Try generating a bio or adding a referral!',
      ];
      recommendations = [
        activeDays < 5 ? 'Try to be active at least 5 days this week' : 'Great consistency! Keep it up.',
        coursesInProgress > 0 ? 'Continue your in-progress courses' : 'Start a course in the Growth Academy',
        referralCount < 5 ? 'Add more referral contacts to grow your network' : 'Follow up with your referral contacts',
      ];
    }

    const digest = await prisma.weeklyDigest.create({
      data: {
        userId: targetUserId,
        weekStart: monday,
        weekEnd: sunday,
        summary,
        highlights: JSON.stringify(highlights),
        recommendations: JSON.stringify(recommendations),
        metrics: JSON.stringify(metrics),
        aiModel: 'claude-3-5-sonnet-20241022',
        status: 'generated',
      },
    });

    return NextResponse.json({ digest, cached: false });
  } catch (error) {
    console.error('Digest generation error:', error);
    return NextResponse.json({ error: 'Failed to generate digest' }, { status: 500 });
  }
}

/**
 * GET /api/digest/generate — Fetch latest digest for current user
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ digest: null });
    }

    const digest = await prisma.weeklyDigest.findFirst({
      where: { userId: session.user.id },
      orderBy: { weekStart: 'desc' },
    });

    if (digest && digest.status !== 'read') {
      await prisma.weeklyDigest.update({
        where: { id: digest.id },
        data: { status: 'read', readAt: new Date() },
      });
    }

    return NextResponse.json({ digest });
  } catch {
    return NextResponse.json({ digest: null });
  }
}

function buildDigestPrompt(
  userName: string,
  metrics: Record<string, unknown>,
  coreActions: Array<{ eventName: string }>,
  healthScore: { overallScore: number; segment: string; recencyScore: number; frequencyScore: number; breadthScore: number; depthScore: number; streakScore: number } | null
) {
  const actionsList = [...new Set(coreActions.map(a => a.eventName))].join(', ') || 'none';
  return `You are a supportive practice growth coach for a PMHNP (Psychiatric Mental Health Nurse Practitioner) named ${userName}. Generate a brief, encouraging weekly digest.

Weekly Metrics:
- Events: ${metrics.eventsCount}
- Core Actions: ${actionsList}
- Daily Moves Completed: ${metrics.actionsCompleted}
- Points Earned: ${metrics.pointsEarned}
- Active Days: ${metrics.activeDays}/7
- Pages Visited: ${metrics.uniquePages}
- Features Used: ${metrics.featuresUsed}
- Referral Contacts: ${metrics.referralCount}
- Courses In Progress: ${metrics.coursesInProgress}
- Courses Completed: ${metrics.coursesCompleted}
${healthScore ? `- Health Score: ${healthScore.overallScore}/100 (${healthScore.segment})\n  Recency: ${healthScore.recencyScore}, Frequency: ${healthScore.frequencyScore}, Breadth: ${healthScore.breadthScore}, Depth: ${healthScore.depthScore}, Streak: ${healthScore.streakScore}` : '- Health Score: Not yet calculated'}

Respond in this exact JSON format:
{"summary": "2-3 sentence personalized summary", "highlights": ["highlight1", "highlight2", "highlight3"], "recommendations": ["rec1", "rec2", "rec3"]}

Guidelines:
- Be warm, brief, and actionable
- Reference specific achievements
- Recommendations should be concrete next steps
- If metrics are low, be encouraging not critical
- Keep each highlight/recommendation under 15 words`;
}

function parseDigestResponse(content: string): { summary: string; highlights: string[]; recommendations: string[] } {
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        summary: parsed.summary || '',
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      };
    }
  } catch { /* fall through */ }
  return { summary: content.slice(0, 500), highlights: [], recommendations: [] };
}
