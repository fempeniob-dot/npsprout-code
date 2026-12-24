export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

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

    const { message, chatId } = await req.json();
    if (!message) return NextResponse.json({ error: 'Message required' }, { status: 400 });

    // Gather user context data
    const [contacts, leads, recentActions, contentCount, sequenceRuns] = await Promise.all([
      prisma.referralContact.groupBy({
        by: ['stage'],
        where: { userId: user.id },
        _count: true,
      }),
      prisma.lead.groupBy({
        by: ['source', 'status'],
        where: { userId: user.id },
        _count: true,
      }),
      prisma.actionLog.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: { actionType: true, category: true, title: true, createdAt: true, completed: true },
      }),
      prisma.generatedContent.count({ where: { userId: user.id } }),
      prisma.followUpSequenceRun.count({ where: { userId: user.id, status: 'active' } }),
    ]);

    // Build streak info
    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 7);
    const recentActivityDays = await prisma.actionLog.findMany({
      where: { userId: user.id, createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    });
    const uniqueDays = new Set(recentActivityDays.map(a => a.createdAt.toISOString().split('T')[0]));

    const profile = user.practiceProfile;
    const pipelineSummary = contacts.map(c => `${c.stage}: ${c._count}`).join(', ');
    const leadSummary = leads.map(l => `${l.source || 'unknown'} (${l.status}): ${l._count}`).join(', ');
    const activitySummary = recentActions.map(a => 
      `${a.actionType}${a.category ? ` [${a.category}]` : ''}${a.title ? `: ${a.title}` : ''} (${a.createdAt.toISOString().split('T')[0]})`
    ).join('\n');

    const contextBlock = `
## User Practice Data (LIVE - use this to personalize advice)

### Practice Profile
- Name: ${profile?.practiceName || 'Not set'}
- Type: ${profile?.practiceType || 'solo'}
- Specialties: ${(profile?.specialties || []).join(', ') || 'General PMHNP'}
- States: ${(profile?.states || []).join(', ') || 'Not set'}
- Service Cities: ${(profile?.serviceCities || []).join(', ') || 'Not set'}
- Years Experience: ${profile?.yearsExperience || 'Not specified'}
- Has Website: ${profile?.website ? 'Yes' : 'No'}
- Has Booking Link: ${profile?.bookingLink ? 'Yes' : 'No'}

### Pipeline (Referral Contacts by Stage)
${pipelineSummary || 'No contacts yet'}

### Lead Sources
${leadSummary || 'No leads tracked yet'}

### Activity Streak
- Active ${uniqueDays.size} of last 7 days
- User goal: ${user.preferredGoal || 'Not set'}

### Recent Activity (last 15 actions)
${activitySummary || 'No recent activity'}

### Content & Outreach
- Content pieces created: ${contentCount}
- Active follow-up sequences: ${sequenceRuns}
`;

    // Load or create chat
    let chat;
    if (chatId) {
      chat = await prisma.growthAdvisorChat.findFirst({
        where: { id: chatId, userId: user.id },
      });
    }
    const previousMessages = chat ? (chat.messages as Array<{ role: string; content: string }>) : [];

    const systemPrompt = `You are the AI Practice Growth Advisor for NP Sprout — a strategic marketing coach for Psychiatric Mental Health Nurse Practitioners (PMHNPs).

Your role: Analyze the user's ACTUAL practice data and give personalized, actionable marketing coaching. No generic advice — reference their real numbers.

Rules:
1. Be direct, strategic, and specific. Reference their actual pipeline numbers, activity patterns, and gaps.
2. If they have few referral contacts, coach them on outreach. If they have contacts but no follow-ups, push sequences.
3. If they're not creating content, suggest it. If they are, help them optimize.
4. Always give 2-3 specific next actions they can take TODAY in the platform.
5. Use a warm but no-nonsense coaching tone. Think "business coach who cares."
6. Keep responses concise — max 3-4 paragraphs unless they ask for detail.
7. When suggesting features, mention the specific tool in the platform (Referral Builder, Content Studio, etc.)

${contextBlock}`;

    const llmMessages = [
      { role: 'system', content: systemPrompt },
      ...previousMessages.slice(-10),
      { role: 'user', content: message },
    ];

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 500 });
    }

    const llmResponse = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet',
        messages: llmMessages,
        max_tokens: 1500,
        temperature: 0.7,
      }),
    });

    if (!llmResponse.ok) {
      console.error('LLM error:', llmResponse.status);
      return NextResponse.json({ error: 'AI service error' }, { status: 500 });
    }

    const llmData = await llmResponse.json();
    const assistantMessage = llmData.choices?.[0]?.message?.content || 'I apologize, I could not generate a response. Please try again.';

    // Save chat history
    const newMessages = [
      ...previousMessages,
      { role: 'user', content: message },
      { role: 'assistant', content: assistantMessage },
    ];

    // Auto-generate title from first message
    const title = previousMessages.length === 0 
      ? message.slice(0, 60) + (message.length > 60 ? '...' : '')
      : undefined;

    if (chat) {
      await prisma.growthAdvisorChat.update({
        where: { id: chat.id },
        data: { messages: newMessages as any, ...(title ? { title } : {}) },
      });
    } else {
      chat = await prisma.growthAdvisorChat.create({
        data: {
          userId: user.id,
          title: title || 'New Chat',
          messages: newMessages as any,
        },
      });
    }

    // Log the action
    await prisma.actionLog.create({
      data: {
        userId: user.id,
        actionType: 'growth_advisor_chat',
        category: 'ai_coaching',
        title: 'Used Growth Advisor',
        points: 5,
        completed: true,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({
      reply: assistantMessage,
      chatId: chat.id,
    });
  } catch (error) {
    console.error('Growth advisor error:', error);
    return NextResponse.json({ error: 'Failed to get advice' }, { status: 500 });
  }
}

// GET chats list
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const chats = await prisma.growthAdvisorChat.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      select: { id: true, title: true, updatedAt: true },
    });

    return NextResponse.json({ chats });
  } catch (error) {
    console.error('Get chats error:', error);
    return NextResponse.json({ error: 'Failed to load chats' }, { status: 500 });
  }
}

// DELETE a chat
export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { chatId } = await req.json();
    if (!chatId) return NextResponse.json({ error: 'Chat ID required' }, { status: 400 });

    await prisma.growthAdvisorChat.deleteMany({
      where: { id: chatId, userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete chat error:', error);
    return NextResponse.json({ error: 'Failed to delete chat' }, { status: 500 });
  }
}
