export const dynamic = 'force-dynamic';

/**
 * Voice profile for the website assistant.
 *   GET  -> the saved VoiceProfile (seeded from tone + specialties if empty).
 *   POST -> { action, ... } updates it:
 *     - 'update'  { patch }                 merge tone/words/audience/readingLevel
 *     - 'approve' { field, before?, after } learn a kept edit (FIFO)
 *     - 'reject'  { field, after }          learn a discarded edit (FIFO)
 *     - 'avoid'   { word }                  add a "never say X" rule
 * Stored in WebsiteSettings.assistantMemory. Never stores testimonials or
 * contact text (the lib strips locked fields).
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import {
  parseVoiceProfile, seedVoiceProfile, mergeVoiceProfile,
  recordApproved, recordRejected, addAvoidWord, isVoiceEmpty,
  type VoiceProfile,
} from '@/lib/website-voice-memory';

async function loadProfile(userId: string): Promise<{ profile: VoiceProfile; hasSettings: boolean; seeded: boolean }> {
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      practiceProfile: { select: { specialties: true } },
      websiteSettings: { select: { tone: true } },
    },
  });
  const settings = account?.websiteSettings;
  let storedMemory: unknown = null;
  try {
    const ws = await prisma.websiteSettings.findUnique({ where: { userId }, select: { assistantMemory: true } });
    storedMemory = ws?.assistantMemory ?? null;
  } catch { storedMemory = null; }
  let profile = parseVoiceProfile(storedMemory);
  let seeded = false;
  if (isVoiceEmpty(profile)) {
    profile = seedVoiceProfile({ tone: settings?.tone, specialties: account?.practiceProfile?.specialties || [] });
    seeded = true;
  }
  return { profile, hasSettings: !!settings, seeded };
}

async function persist(userId: string, profile: VoiceProfile): Promise<boolean> {
  const settings = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true } });
  if (!settings) return false;
  try {
    await prisma.websiteSettings.update({ where: { userId }, data: { assistantMemory: profile as any } });
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { profile, seeded } = await loadProfile(session.user.id);
    return NextResponse.json({ profile, seeded });
  } catch (error) {
    console.error('website-voice GET error:', error);
    return NextResponse.json({ error: 'Could not load your voice profile.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;
    const account = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
    if (!websitePlanAllows(account?.plan, 'ai-editing')) {
      return NextResponse.json(upgradeRequired('ai-editing'), { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action: string = (body?.action || 'update').toString();
    const { profile } = await loadProfile(userId);
    let next = profile;

    if (action === 'update') {
      next = mergeVoiceProfile(profile, body?.patch && typeof body.patch === 'object' ? body.patch : {});
    } else if (action === 'approve') {
      next = recordApproved(profile, { field: body?.field, before: body?.before, after: body?.after });
    } else if (action === 'reject') {
      next = recordRejected(profile, { field: body?.field, after: body?.after });
    } else if (action === 'avoid') {
      next = addAvoidWord(profile, (body?.word || '').toString());
    } else {
      return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }

    const saved = await persist(userId, next);
    if (!saved) {
      return NextResponse.json({ profile: next, saved: false, notes: 'Set up your website first — your voice preferences will be saved once your site exists.' });
    }
    return NextResponse.json({ profile: next, saved: true });
  } catch (error) {
    console.error('website-voice POST error:', error);
    return NextResponse.json({ error: 'Could not update your voice profile.' }, { status: 500 });
  }
}
