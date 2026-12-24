// Server-side glue for the Practice Interview Agent: loads the canonical
// profile + interview state, and records answers/skips through the shared
// practice-profile service (one store for the form and the chat).

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { practiceInformationChecks } from '@/lib/journey';
import { practiceAssetsView, savePracticeAnswers, type SaveResult } from '@/lib/practice-profile/service';
import { answerToBody, buildStatus, type InterviewStatus } from './engine';
import { interviewField } from './field-registry';

export interface InterviewActor {
  user: { id: string; email: string | null; name: string | null };
  preview: boolean;
}

/** Resolve the signed-in member; `preview` = admin "New Free User" zero state (read-only). */
export async function interviewActor(): Promise<InterviewActor | NextResponse> {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, email: true, name: true } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  return { user, preview: freeUserPreviewActive(session) };
}

// Admin "New Free User" preview is NOT read-only here: like the Practice Information
// form, the interview reads and saves the signed-in member's own practice record
// (one source of truth). `preview` only adds a notice in the UI.
export async function loadInterviewStatus(actor: InterviewActor): Promise<InterviewStatus> {
  const [profile, website, state] = await Promise.all([
    prisma.practiceProfile.findUnique({ where: { userId: actor.user.id } }),
    prisma.websiteSettings.findUnique({ where: { userId: actor.user.id } }),
    prisma.practiceInterviewState.findUnique({ where: { userId: actor.user.id } }),
  ]);
  return { ...buildStatus(practiceAssetsView(actor.user as any, profile, website), state, practiceInformationChecks(profile)), preview: actor.preview };
}

async function touchState(userId: string, patch: { answered?: string[]; skipped?: string[]; unskip?: string[]; dismissed?: boolean | null }) {
  const existing = await prisma.practiceInterviewState.findUnique({ where: { userId } });
  const answeredKeys = new Set(existing?.answeredKeys ?? []);
  const skippedKeys = new Set(existing?.skippedKeys ?? []);
  for (const k of patch.answered ?? []) { answeredKeys.add(k); skippedKeys.delete(k); }
  for (const k of patch.skipped ?? []) skippedKeys.add(k);
  for (const k of patch.unskip ?? []) skippedKeys.delete(k);
  const data = {
    answeredKeys: [...answeredKeys],
    skippedKeys: [...skippedKeys],
    lastMessageAt: new Date(),
    ...(patch.dismissed === undefined ? {} : { dismissedAt: patch.dismissed ? new Date() : null }),
  };
  return prisma.practiceInterviewState.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

/** Record a confirmed answer. `confirm` keeps the saved value and only marks it confirmed. */
export async function recordAnswer(actor: InterviewActor, key: string, value: unknown, confirm = false, draftId?: string | null): Promise<{ status: InterviewStatus; save?: SaveResult } | { error: string; field?: string; httpStatus: number }> {
  if (!interviewField(key)) return { error: 'Unknown question.', httpStatus: 400 };
  let save: SaveResult | undefined;
  if (!confirm) {
    const mapped = answerToBody(key, value);
    if (!mapped.ok) return { error: mapped.error, field: key, httpStatus: 400 };
    save = await savePracticeAnswers(actor.user, mapped.body, { source: 'interview' });
    if (!save.ok) return { error: save.error, field: save.field ?? key, httpStatus: save.status };
    if (draftId) {
      // Owner-scoped: an AI draft counts as approved only once the member saved it (edited or not).
      await prisma.practiceContentDraft.updateMany({
        where: { id: draftId, userId: actor.user.id, fieldKey: key },
        data: { status: 'approved', approvedAt: new Date() },
      });
    }
  }
  const answered = [key];
  // "Telehealth-only" already answers "How do you see patients?" — fill it in rather than asking again.
  if (key === 'practiceType' && value === 'telehealth') {
    const profile = await prisma.practiceProfile.findUnique({ where: { userId: actor.user.id }, select: { deliveryModes: true } });
    if (!(profile?.deliveryModes ?? []).length) {
      const derived = await savePracticeAnswers(actor.user, { deliveryModes: ['Telehealth'] }, { source: 'interview' });
      if (derived.ok) answered.push('deliveryModes');
    }
  }
  await touchState(actor.user.id, { answered });
  const status = await finalize(actor);
  return { status, save };
}

export async function recordSkip(actor: InterviewActor, key: string): Promise<InterviewStatus | { error: string; httpStatus: number }> {
  if (!interviewField(key)) return { error: 'Unknown question.', httpStatus: 400 };
  await touchState(actor.user.id, { skipped: [key] });
  return finalize(actor);
}

export async function setDismissed(actor: InterviewActor, dismissed: boolean): Promise<InterviewStatus> {
  await touchState(actor.user.id, { dismissed });
  return loadInterviewStatus(actor);
}

/** Re-offer skipped questions ("Add later" chips on Home). */
export async function reopenSkipped(actor: InterviewActor, keys: string[]): Promise<InterviewStatus> {
  await touchState(actor.user.id, { unskip: keys.filter(k => !!interviewField(k)), dismissed: false });
  return loadInterviewStatus(actor);
}

/** Stamp completion once every question is answered or skipped and the basics are complete. */
async function finalize(actor: InterviewActor): Promise<InterviewStatus> {
  const status = await loadInterviewStatus(actor);
  if (status.completed) {
    const state = await prisma.practiceInterviewState.findUnique({ where: { userId: actor.user.id }, select: { completedAt: true } });
    if (!state?.completedAt) {
      await prisma.practiceInterviewState.update({ where: { userId: actor.user.id }, data: { completedAt: new Date() } });
      await savePracticeAnswers(actor.user, { interviewCompleted: true }, { source: 'interview' });
    }
  }
  return status;
}
