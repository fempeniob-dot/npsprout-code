export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';

const DEFAULT_SEQUENCE_STEPS = [
  {
    day: 1,
    name: 'Introduction',
    subject: 'Quick Introduction — {{senderName}} at {{practiceName}}',
    template: `Hi {{contactName}},\n\nI'm {{senderName}}, a Psychiatric Mental Health Nurse Practitioner at {{practiceName}}. I'd love to explore how we might collaborate to better serve patients in our community.\n\nI specialize in {{specialties}} and believe there's a great opportunity for us to create a referral relationship that benefits both our patients.\n\nWould you be open to a brief 10-minute call this week?\n\nBest,\n{{senderName}}`,
  },
  {
    day: 7,
    name: 'Follow-Up',
    subject: 'Following Up — Referral Partnership',
    template: `Hi {{contactName}},\n\nI wanted to follow up on my note last week about exploring a referral partnership. I know how busy things get!\n\nMany providers I work with find that having a trusted PMHNP for psychiatric referrals helps their patients get faster access to care. I'd love to share how that could work for your practice.\n\nAny time this week for a quick chat?\n\nBest,\n{{senderName}}`,
  },
  {
    day: 14,
    name: 'Check-In',
    subject: 'One More Thought — {{practiceName}}',
    template: `Hi {{contactName}},\n\nI wanted to share a quick insight: Many of the patients I see were initially referred by providers like yourself who noticed signs of anxiety, depression, or ADHD during routine visits.\n\nHaving a streamlined referral pathway means your patients get seen faster, and you get updates on their progress. It's a win-win.\n\nHere's my direct booking link if you ever want to refer a patient: {{bookingLink}}\n\nWarm regards,\n{{senderName}}`,
  },
  {
    day: 30,
    name: 'Value-Add',
    subject: 'Resource for Your Patients — Mental Health Screening Tips',
    template: `Hi {{contactName}},\n\nI put together a quick reference on mental health screening tips that some of my referral partners have found helpful:\n\n• PHQ-9 for depression screening\n• GAD-7 for anxiety assessment\n• Vanderbilt for ADHD in pediatric patients\n\nFeel free to use these in your practice. And if any patients score high, I'm always here for a warm handoff.\n\nLooking forward to connecting when the time is right.\n\nBest,\n{{senderName}}`,
  },
];

// GET - list active sequence runs
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const url = new URL(req.url);
    const status = url.searchParams.get('status');

    // New-free-user preview: no saved pipelines (system sequences still listed below).
    if (freeUserPreviewActive(session)) {
      const sys = await prisma.outreachSequence.findMany({ where: { isSystem: true }, orderBy: { createdAt: 'desc' } });
      return NextResponse.json({ runs: [], sequences: sys, defaultSteps: DEFAULT_SEQUENCE_STEPS });
    }

    const runs = await prisma.followUpSequenceRun.findMany({
      where: {
        userId: user.id,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    // Enrich with contact info
    const contactIds = [...new Set(runs.map(r => r.contactId))];
    const contacts = await prisma.referralContact.findMany({
      where: { id: { in: contactIds } },
      select: { id: true, name: true, email: true, practiceName: true, stage: true },
    });
    const contactMap = Object.fromEntries(contacts.map(c => [c.id, c]));

    const enriched = runs.map(r => ({
      ...r,
      contact: contactMap[r.contactId] || null,
    }));

    // Also get sequences
    const sequences = await prisma.outreachSequence.findMany({
      where: { OR: [{ userId: user.id }, { isSystem: true }] },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ runs: enriched, sequences, defaultSteps: DEFAULT_SEQUENCE_STEPS });
  } catch (error) {
    console.error('Follow-up fetch error:', error);
    return NextResponse.json({ error: 'Failed to load sequences' }, { status: 500 });
  }
}

// POST - enroll contacts in a sequence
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

    const { contactIds, sequenceId } = await req.json();
    if (!contactIds?.length) {
      return NextResponse.json({ error: 'Select at least one contact' }, { status: 400 });
    }

    // Get contacts
    const contacts = await prisma.referralContact.findMany({
      where: { id: { in: contactIds }, userId: user.id },
    });

    if (contacts.length === 0) {
      return NextResponse.json({ error: 'No valid contacts found' }, { status: 400 });
    }

    // Get or create sequence
    let sequence;
    if (sequenceId) {
      sequence = await prisma.outreachSequence.findFirst({
        where: { id: sequenceId, OR: [{ userId: user.id }, { isSystem: true }] },
      });
    }

    const steps = sequence ? (sequence.steps as any[]) : DEFAULT_SEQUENCE_STEPS;
    const seqName = sequence?.name || 'Default Follow-Up Sequence';

    // Create runs for each contact
    const created = [];
    for (const contact of contacts) {
      // Check if already enrolled
      const existing = await prisma.followUpSequenceRun.findFirst({
        where: { contactId: contact.id, userId: user.id, status: 'active' },
      });
      if (existing) continue;

      if (!contact.email) continue;

      const firstStepDelay = (steps[0]?.day || 1) * 24 * 60 * 60 * 1000;
      const nextSendAt = new Date(Date.now() + firstStepDelay);

      const run = await prisma.followUpSequenceRun.create({
        data: {
          userId: user.id,
          contactId: contact.id,
          sequenceId: sequenceId || 'default',
          sequenceName: seqName,
          currentStep: 0,
          totalSteps: steps.length,
          status: 'active',
          nextSendAt,
          stepHistory: [],
        },
      });

      // Update contact
      await prisma.referralContact.update({
        where: { id: contact.id },
        data: {
          enrolledSequenceId: run.id,
          currentStepIndex: 0,
          nextFollowUpAt: nextSendAt,
        },
      });

      created.push(run);
    }

    await prisma.actionLog.create({
      data: {
        userId: user.id,
        actionType: 'follow_up_sequence_enroll',
        category: 'outreach',
        title: `Enrolled ${created.length} contacts in ${seqName}`,
        points: 15,
        completed: true,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({ created: created.length, skipped: contacts.length - created.length });
  } catch (error) {
    console.error('Follow-up enroll error:', error);
    return NextResponse.json({ error: 'Failed to enroll contacts' }, { status: 500 });
  }
}

// PUT - pause/resume/cancel a run
export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { runId, action } = await req.json();
    if (!runId || !action) {
      return NextResponse.json({ error: 'Run ID and action required' }, { status: 400 });
    }

    const run = await prisma.followUpSequenceRun.findFirst({
      where: { id: runId, userId: user.id },
    });
    if (!run) return NextResponse.json({ error: 'Run not found' }, { status: 404 });

    const updates: any = {};
    if (action === 'pause') {
      updates.status = 'paused';
      updates.pausedReason = 'Manual pause';
    } else if (action === 'resume') {
      updates.status = 'active';
      updates.pausedReason = null;
    } else if (action === 'cancel') {
      updates.status = 'cancelled';
      updates.completedAt = new Date();
    }

    await prisma.followUpSequenceRun.update({
      where: { id: runId },
      data: updates,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Follow-up update error:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}
