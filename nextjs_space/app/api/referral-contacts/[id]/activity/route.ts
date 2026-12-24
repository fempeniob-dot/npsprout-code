export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { stopActiveRuns } from '@/lib/outreach/send';

// GET: Fetch activity timeline for a contact
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const contact = await prisma.referralContact.findFirst({ where: { id: id, userId: user.id } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    const activities = await prisma.contactActivity.findMany({
      where: { contactId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({ activities });
  } catch (error) {
    console.error('Get activities error:', error);
    return NextResponse.json({ error: 'Failed to load activities' }, { status: 500 });
  }
}

// POST: Log a new activity for a contact
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const contact = await prisma.referralContact.findFirst({ where: { id: id, userId: user.id } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    const body = await request.json();
    const { type, description, metadata } = body;

    if (!type) return NextResponse.json({ error: 'Activity type required' }, { status: 400 });

    // Create the activity
    const activity = await prisma.contactActivity.create({
      data: {
        contactId: id,
        type,
        description: description || null,
        metadata: metadata || null,
      },
    });

    // Update lastContactedAt on the contact
    const contactUpdateData: any = { lastContactedAt: new Date() };

    // One-tap "They replied" (§4.4): mark engaged and move to warm if earlier in the pipeline.
    if (type === 'reply_received') {
      contactUpdateData.repliedAt = new Date();
      contactUpdateData.lastEngagedAt = new Date();
      if (contact.stage === 'to_contact' || contact.stage === 'contacted') {
        contactUpdateData.stage = 'warm';
        await prisma.contactActivity.create({
          data: { contactId: id, type: 'stage_change', description: `Moved from ${contact.stage} to warm after a reply` },
        });
      }
      // Email Outreach: attribute the reply to the latest sent email and stop any running sequence.
      try {
        const latest = await prisma.outreachEmail.findFirst({ where: { contactId: id, status: { in: ['sent', 'delivered', 'opened', 'clicked', 'test'] } }, orderBy: { sentAt: 'desc' }, select: { id: true } });
        if (latest) await prisma.outreachEmail.update({ where: { id: latest.id }, data: { repliedAt: new Date(), status: 'replied' } });
        await stopActiveRuns(id, 'replied');
      } catch (e) {
        console.error('reply attribution failed', e);
      }
    }

    // Auto-advance stage suggestion based on activity
    // A received referral means the contact IS a referring partner — move them there directly.
    if (type === 'referral_received' && contact.stage !== 'referring') {
      contactUpdateData.stage = 'referring';
      await prisma.contactActivity.create({
        data: { contactId: id, type: 'stage_change', description: `Moved from ${contact.stage} to referring after a referral was received` },
      });
    } else if (body?.autoAdvance && type !== 'referral_received') {
      const stageOrder = ['to_contact', 'contacted', 'warm', 'referring'];
      const currentIdx = stageOrder.indexOf(contact.stage);
      if (currentIdx >= 0 && currentIdx < stageOrder.length - 1) {
        contactUpdateData.stage = stageOrder[currentIdx + 1];
        // Log the stage change too
        await prisma.contactActivity.create({
          data: {
            contactId: id,
            type: 'stage_change',
            description: `Auto-advanced from ${contact.stage} to ${contactUpdateData.stage} after ${type}`,
          },
        });
      }
    }

    // Schedule next follow-up if provided
    if (body?.followUpDays) {
      const nextFollowUp = new Date();
      nextFollowUp.setDate(nextFollowUp.getDate() + body.followUpDays);
      contactUpdateData.nextFollowUpAt = nextFollowUp;
    }

    await prisma.referralContact.update({
      where: { id: id },
      data: contactUpdateData,
    });

    // Log action for points
    try {
      await prisma.actionLog.create({
        data: {
          userId: user.id,
          actionType: 'referral_touchpoint',
          category: 'Referral Building',
          title: `${type}: ${contact.name}`,
          description: description || `Logged ${type} with ${contact.name}`,
          completed: true,
          completedAt: new Date(),
          points: 15,
          metadata: { contactId: id, type, autoAdvanced: !!body?.autoAdvance } as any,
        },
      });
    } catch {}

    return NextResponse.json({ activity, autoAdvanced: !!body?.autoAdvance });
  } catch (error) {
    console.error('Create activity error:', error);
    return NextResponse.json({ error: 'Failed to log activity' }, { status: 500 });
  }
}
