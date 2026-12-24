import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { recommendPath, type ReadinessAnswers } from '@/lib/google-readiness';

export const dynamic = 'force-dynamic';

// GET — current readiness state for the signed-in user (or null-ish defaults).
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const readiness = await prisma.googleReadiness
      .findUnique({ where: { userId: user.id } })
      .catch(() => null);

    // Also surface whether they already have a Google review link configured.
    const profile = await prisma.practiceProfile
      .findUnique({ where: { userId: user.id }, select: { googlePlaceId: true } })
      .catch(() => null);

    let recommendation = null;
    if (readiness && readiness.completed) {
      recommendation = recommendPath({
        hasProfile: readiness.hasProfile as any,
        officeType: readiness.officeType as any,
        addressConcern: readiness.addressConcern,
        verified: readiness.verified as any,
        primaryGoal: readiness.primaryGoal as any,
      });
    }

    return NextResponse.json({
      readiness,
      recommendation,
      hasGooglePlaceId: !!profile?.googlePlaceId,
    });
  } catch (e) {
    console.error('[google-readiness][GET]', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST — save questionnaire answers (action:'save') or dismiss the prompt (action:'dismiss').
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'save';

    if (action === 'dismiss') {
      const saved = await prisma.googleReadiness.upsert({
        where: { userId: user.id },
        update: { dismissed: true },
        create: { userId: user.id, dismissed: true },
      });
      return NextResponse.json({ ok: true, readiness: saved });
    }

    // Toggle a single guided-setup step done/undone and persist progress.
    if (action === 'step') {
      const stepId: string = body.stepId;
      const done: boolean = body.done === true || body.done === 'true';
      if (!stepId) {
        return NextResponse.json({ error: 'Missing stepId' }, { status: 400 });
      }
      const existing = await prisma.googleReadiness
        .findUnique({ where: { userId: user.id }, select: { completedSteps: true, setupStartedAt: true } })
        .catch(() => null);
      const current = new Set(existing?.completedSteps ?? []);
      if (done) current.add(stepId);
      else current.delete(stepId);
      const nextSteps = Array.from(current);

      const saved = await prisma.googleReadiness.upsert({
        where: { userId: user.id },
        update: {
          completedSteps: nextSteps,
          setupStartedAt: existing?.setupStartedAt ?? new Date(),
        },
        create: {
          userId: user.id,
          completedSteps: nextSteps,
          setupStartedAt: new Date(),
        },
      });

      if (done) {
        prisma.actionLog
          .create({
            data: {
              userId: user.id,
              actionType: 'google_setup_step_completed',
              points: 5,
              metadata: { stepId } as any,
            },
          })
          .catch(() => {});
      }
      return NextResponse.json({ ok: true, readiness: saved });
    }

    const answers: ReadinessAnswers = {
      hasProfile: body.hasProfile,
      officeType: body.officeType,
      addressConcern: body.addressConcern === true || body.addressConcern === 'true',
      verified: body.verified,
      primaryGoal: body.primaryGoal,
    };
    const rec = recommendPath(answers);

    const saved = await prisma.googleReadiness.upsert({
      where: { userId: user.id },
      update: {
        hasProfile: answers.hasProfile ?? null,
        officeType: answers.officeType ?? null,
        addressConcern: !!answers.addressConcern,
        verified: answers.verified ?? null,
        primaryGoal: answers.primaryGoal ?? null,
        recommendedPath: rec.path,
        completed: true,
        dismissed: false,
        completedAt: new Date(),
      },
      create: {
        userId: user.id,
        hasProfile: answers.hasProfile ?? null,
        officeType: answers.officeType ?? null,
        addressConcern: !!answers.addressConcern,
        verified: answers.verified ?? null,
        primaryGoal: answers.primaryGoal ?? null,
        recommendedPath: rec.path,
        completed: true,
        completedAt: new Date(),
      },
    });

    // Best-effort activity log (non-blocking, no schema dependency).
    prisma.actionLog
      .create({
        data: {
          userId: user.id,
          actionType: 'google_readiness_completed',
          points: 10,
          metadata: { path: rec.path } as any,
        },
      })
      .catch(() => {});

    return NextResponse.json({ ok: true, readiness: saved, recommendation: rec });
  } catch (e) {
    console.error('[google-readiness][POST]', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
