export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const now = new Date();

    // Contacts whose nextFollowUpAt is today or earlier, OR who have never been contacted
    const contacts = await prisma.referralContact.findMany({
      where: {
        userId: session.user.id,
        stage: { not: 'referring' }, // Don't nag about active referrers
        OR: [
          { nextFollowUpAt: { lte: now } },
          { lastContactedAt: null, nextFollowUpAt: null }, // Never contacted
        ],
      },
      orderBy: [
        { nextFollowUpAt: 'asc' },
        { createdAt: 'asc' },
      ],
      take: 5,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        specialty: true,
        practiceName: true,
        stage: true,
        notes: true,
        lastContactedAt: true,
        nextFollowUpAt: true,
        currentStepIndex: true,
      },
    });

    return NextResponse.json({ contacts });
  } catch (error) {
    console.error('Follow-up queue error:', error);
    return NextResponse.json({ error: 'Failed to load follow-ups' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { contactId, action } = body;

    if (!contactId) return NextResponse.json({ error: 'Contact ID required' }, { status: 400 });

    const contact = await prisma.referralContact.findFirst({
      where: { id: contactId, userId: session.user.id },
    });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    if (action === 'generate_message') {
      // Generate AI-drafted follow-up messages
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { practiceProfile: true },
      });

      const daysSinceContact = contact.lastContactedAt
        ? Math.floor((Date.now() - new Date(contact.lastContactedAt).getTime()) / (1000 * 60 * 60 * 24))
        : null;

      const prompt = `You are a marketing assistant for psychiatric nurse practitioners (PMHNPs).

Draft 2 short outreach messages for the following referral contact:
- Name: ${contact.name}
- Specialty: ${contact.specialty || 'Unknown'}
- Practice: ${contact.practiceName || 'Unknown'}
- Current relationship stage: ${contact.stage}
- Last contacted: ${daysSinceContact !== null ? `${daysSinceContact} days ago` : 'Never'}
- Notes: ${contact.notes || 'None'}

About the sender (PMHNP):
- Name: ${user?.name || 'NP'}
- Practice: ${user?.practiceProfile?.practiceName || 'Private practice'}
- Specialties: ${user?.practiceProfile?.specialties || 'General psychiatry'}

Generate 2 messages:
1. A professional email (include subject line)
2. A brief text/SMS message

Keep messages warm, professional, concise. Focus on building the referral relationship.
The tone should be collegial, not salesy. Mention something specific if possible.

Respond in JSON format:
{"messages": [{"channel": "email", "subject": "...", "body": "...", "tone": "professional"}, {"channel": "text", "body": "...", "tone": "friendly"}]}`;

      try {
        const llmRes = await fetch('https://apps.abacus.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'claude-3-5-sonnet',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 600,
            temperature: 0.7,
          }),
        });

        const llmData = await llmRes.json();
        const content = llmData?.choices?.[0]?.message?.content || '';

        // Parse JSON from response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return NextResponse.json({ messages: parsed.messages || [] });
        }

        return NextResponse.json({ messages: [{ channel: 'email', subject: 'Quick hello', body: content, tone: 'professional' }] });
      } catch (llmErr) {
        console.error('LLM error for follow-up message:', llmErr);
        // Fallback template
        return NextResponse.json({
          messages: [
            {
              channel: 'email',
              subject: `Following up — ${user?.name || 'your PMHNP colleague'}`,
              body: `Hi ${contact.name},\n\nI wanted to touch base and see how things are going at ${contact.practiceName || 'your practice'}. I'm always happy to be a resource for any patients who might benefit from psychiatric care.\n\nWould you be open to a quick call or coffee sometime?\n\nBest,\n${user?.name || 'Your NP colleague'}`,
              tone: 'professional',
            },
            {
              channel: 'text',
              body: `Hi ${contact.name}! Just checking in from ${user?.practiceProfile?.practiceName || 'my practice'}. Let me know if you ever need a PMHNP referral for your patients. Hope you're having a great week!`,
              tone: 'friendly',
            },
          ],
        });
      }
    }

    if (action === 'mark_contacted') {
      const { channel, followUpDays } = body;
      const nextFollowUp = new Date();
      nextFollowUp.setDate(nextFollowUp.getDate() + (followUpDays || 14));

      // Advance stage if needed
      let newStage = contact.stage;
      if (contact.stage === 'to_contact') newStage = 'introduced';
      else if (contact.stage === 'introduced') newStage = 'in_conversation';

      await prisma.referralContact.update({
        where: { id: contactId },
        data: {
          lastContactedAt: new Date(),
          nextFollowUpAt: nextFollowUp,
          stage: newStage,
          currentStepIndex: contact.currentStepIndex + 1,
        },
      });

      // Log as action
      await prisma.actionLog.create({
        data: {
          userId: session.user.id,
          actionType: 'follow_up',
          category: 'Referral Building',
          title: `Follow-up: ${contact.name}`,
          description: `Contacted via ${channel || 'outreach'}`,
          completed: true,
          completedAt: new Date(),
          points: 15,
          metadata: { contactId, channel } as any,
        },
      });

      return NextResponse.json({ success: true, nextFollowUpAt: nextFollowUp.toISOString(), newStage });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Follow-up queue POST error:', error);
    return NextResponse.json({ error: 'Failed to process follow-up' }, { status: 500 });
  }
}
