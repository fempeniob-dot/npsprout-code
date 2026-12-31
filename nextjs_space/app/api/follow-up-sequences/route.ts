export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { activeDefaultSequence, fail, listRuns, logFailure, requireOwnSession, respond, resumeRefusal } from '@/lib/outreach/followup-review';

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

// GET - the member's sequence runs, the reviews that never started, and the default sequence that can be reviewed
export async function GET(req: NextRequest) {
  return respond('listing sequences', 'Failed to load sequences', async () => {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return fail(401, 'signed_out', 'Unauthorized');

    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return fail(404, 'no_account', 'User not found');

    // New-free-user preview: no saved pipelines (system sequences still listed below).
    if (freeUserPreviewActive(session)) {
      const sys = await prisma.outreachSequence.findMany({ where: { isSystem: true }, orderBy: { createdAt: 'desc' } });
      return NextResponse.json({ runs: [], reviews: [], defaultSequence: null, sequences: sys, defaultSteps: DEFAULT_SEQUENCE_STEPS });
    }

    const { runs, reviews } = await listRuns(user.id, new URL(req.url).searchParams.get('status'));
    const sequences = await prisma.outreachSequence.findMany({
      where: { OR: [{ userId: user.id }, { isSystem: true }] },
      orderBy: { createdAt: 'desc' },
    });
    const main = await activeDefaultSequence();
    return NextResponse.json({ runs, reviews, defaultSequence: main && { sequenceId: main.id, name: main.name }, sequences, defaultSteps: DEFAULT_SEQUENCE_STEPS });
  });
}

// POST - used to start sequences for many contacts without showing the emails. Closed for good: each partner's emails
// are reviewed first (POST /api/outreach/followups/review). It answers before it reads or writes anything.
export async function POST() {
  return fail(410, 'review_required', 'Follow-ups now start after you review the emails for each partner. Reload the page to continue.');
}

type RunAction = 'pause' | 'resume' | 'cancel';
const isRunAction = (v: unknown): v is RunAction => v === 'pause' || v === 'resume' || v === 'cancel';
/** The only statuses each action may start from. */
const ALLOWED_FROM: Record<RunAction, string[]> = { pause: ['active'], resume: ['paused'], cancel: ['active', 'paused'] };

/** Why nothing was changed, in words for the member. */
function refusal(action: RunAction, status: string): string {
  if (ALLOWED_FROM[action].includes(status)) return 'This sequence just changed, so please try again.';
  const word = status === 'cancelled' ? 'canceled' : status;
  if (action === 'cancel' || status === (action === 'pause' ? 'paused' : 'active')) return `This sequence is already ${word}.`;
  return `This sequence is ${word}, so it can't be ${action === 'pause' ? 'paused' : 'resumed'}.`;
}

// PUT - pause/resume/cancel a run. Same rules as PATCH /api/outreach/sequences/runs/[id].
export async function PUT(req: NextRequest) {
  return respond('changing a sequence', 'The sequence could not be changed, so please try again.', async () => {
    const userId = await requireOwnSession(req);

    const body = await req.json().catch(() => null);
    const runId: unknown = body?.runId;
    const action: unknown = body?.action;
    if (typeof runId !== 'string' || !runId || !isRunAction(action)) return fail(400, 'bad_input', 'This request could not be read, so nothing was changed.');

    const mine = { id: runId, userId };
    const run = await prisma.followUpSequenceRun.findFirst({ where: mine });
    if (!run) return fail(404, 'not_found', 'This sequence was not found.');
    // Held: the approval is missing, the address changed, or the last send is not settled. Only Stop is left.
    if (action === 'resume' && run.status === 'paused') {
      const held = await resumeRefusal(run);
      if (held) return held;
    }

    const now = new Date();
    // A date that has passed, or none, becomes now. Active without a date would never send.
    const resumeAt = run.nextSendAt && run.nextSendAt > now ? run.nextSendAt : now;
    const change = {
      pause: { status: 'paused', pausedAt: now, pausedReason: 'member' },
      resume: { status: 'active', pausedAt: null, pausedReason: null, nextSendAt: resumeAt },
      cancel: { status: 'cancelled', stoppedReason: 'member', completedAt: now, nextSendAt: null },
    }[action];
    // The hourly job or another tab can be faster. Resume also needs the date and the pause reason it was decided on.
    const changed = await prisma.followUpSequenceRun.updateMany({
      where: { ...mine, status: { in: ALLOWED_FROM[action] }, ...(action === 'resume' ? { nextSendAt: run.nextSendAt, pausedReason: run.pausedReason } : {}) },
      data: change,
    });
    if (!changed.count) {
      const latest = await prisma.followUpSequenceRun.findFirst({ where: mine, select: { status: true } });
      return latest ? fail(409, ALLOWED_FROM[action].includes(latest.status) ? 'changed' : 'not_allowed', refusal(action, latest.status)) : fail(404, 'not_found', 'This sequence was not found.');
    }

    // The sequence has changed by now. A failure below is logged and must not tell the member that it did not work.
    // Only the code: the full error can repeat names and email addresses.
    const logged = (part: string) => (e: unknown) => logFailure(part, e, { runId: run.id });
    if (action !== 'pause') {
      await prisma.referralContact.updateMany({
        where: { id: run.contactId, userId },
        data: action === 'resume' ? { nextFollowUpAt: resumeAt } : { enrolledSequenceId: null, nextFollowUpAt: null },
      }).catch(logged('contact'));
    }
    const activity = {
      pause: { type: 'sequence_paused', description: `"${run.sequenceName}" paused` },
      resume: { type: 'sequence_resumed', description: `"${run.sequenceName}" resumed` },
      cancel: { type: 'sequence_stopped', description: `"${run.sequenceName}" canceled by you`, metadata: { reason: 'member' } },
    }[action];
    await prisma.contactActivity.create({ data: { contactId: run.contactId, ...activity } }).catch(logged('history'));

    return NextResponse.json({ success: true });
  });
}
