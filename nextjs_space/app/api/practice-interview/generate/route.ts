export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isThrottled } from '@/lib/request-throttle';
import { practiceAssetsView } from '@/lib/practice-profile/service';
import { interviewActor } from '@/lib/practice-interview/server';
import { factsHash, generateDrafts, generationFacts } from '@/lib/practice-interview/ai';

// POST { key: 'bio' | 'tagline' } -> { drafts: [{ id, style, label, content }], note? }
// Drafts are built only from confirmed facts and stored as PracticeContentDraft
// rows (status 'draft'). A draft becomes 'approved' only when the member saves
// it through /api/practice-interview/answer with its draftId.

const MIN_FACTS = ['practiceName', 'specialties'];

export async function POST(req: NextRequest) {
  try {
    const actor = await interviewActor();
    if (actor instanceof NextResponse) return actor;
    const body = await req.json().catch(() => ({}));
    const key = body?.key === 'tagline' ? 'tagline' : body?.key === 'bio' ? 'bio' : null;
    if (!key) return NextResponse.json({ error: 'Generate with AI is only available for your bio and tagline.' }, { status: 400 });
    if (await isThrottled('practice-generate', actor.user.id, 10, 3_600_000)) {
      return NextResponse.json({ error: 'You have generated a lot of drafts this hour — edit one of the earlier drafts, or try again later.' }, { status: 429 });
    }
    const [profile, website] = await Promise.all([
      prisma.practiceProfile.findUnique({ where: { userId: actor.user.id } }),
      prisma.websiteSettings.findUnique({ where: { userId: actor.user.id } }),
    ]);
    const view = practiceAssetsView({ ...actor.user, email: actor.user.email ?? '' } as Parameters<typeof practiceAssetsView>[0], profile, website);
    const facts = generationFacts(view, key);
    const missing = MIN_FACTS.filter(k => !facts[k]);
    if (missing.length) {
      return NextResponse.json({ error: 'Answer your practice name and specialties first so the drafts are built from your facts.', missing }, { status: 422 });
    }
    const generated = await generateDrafts(key, facts);
    if (!generated.drafts.length) {
      return NextResponse.json({ error: 'The drafts added details that are not in your profile, so we set them aside. Try again, or write it yourself.' }, { status: 502 });
    }
    const hash = factsHash(facts);
    const rows = await prisma.$transaction(
      generated.drafts.map(d => prisma.practiceContentDraft.create({
        data: { userId: actor.user.id, fieldKey: key, style: d.style, content: d.content, factsHash: hash, model: generated.model ?? null },
        select: { id: true, style: true, content: true },
      })),
    );
    const drafts = rows.map(r => ({ id: r.id, style: r.style, label: generated.drafts.find(d => d.style === r.style)?.label ?? r.style, content: r.content }));
    const note = generated.rejected ? `${generated.rejected} draft${generated.rejected > 1 ? 's were' : ' was'} set aside for adding details not in your profile.` : undefined;
    return NextResponse.json({ drafts, note });
  } catch (error) {
    console.error('Practice interview generate error:', error);
    return NextResponse.json({ error: 'Could not generate drafts right now. You can still write it yourself.' }, { status: 500 });
  }
}
