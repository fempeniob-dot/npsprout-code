import { prisma } from '@/lib/db';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';
import { WebsiteEditError } from '@/lib/visual-builder/edit';
import { saveGeneratedFile } from './files';
import { ownAuthor } from './website-actions';

/** Pictures Webster makes for the website. They count toward the plan's monthly AI photos. */
const USED = { eventType: 'feature_use', eventName: 'website_photo_generated' };
const MODEL = 'nano_banana_pro';
export const PHOTO_RULES = 'STRICT RULES: No text, words, letters, numbers, logos or watermarks anywhere in the image. No identifiable faces of real patients, no close-up portraits, no people in visible distress or crisis, no clinical/medical procedures, no needles or medication. If people appear, show them anonymously (from behind, soft focus, or cropped) and at ease. Editorial, authentic, non-cheesy stock photography look. No collages, no split frames, no borders.';
export const NOT_YOU = "I can't make a picture of you. Add your own photo instead, so it is really you.";
const OF_MEMBER = /\b(head ?shot|selfie|self[- ]portrait|(photo|picture|portrait|image) of (me|myself|us)|my (own )?(face|portrait|likeness)|(photo|picture|portrait|image) of the (provider|owner|nurse practitioner|psychiatrist|therapist|clinician|doctor))\b/i;

/** A made-up picture must never stand in for the real clinician. */
export function showsMember(description: string, names: (string | null | undefined)[]) {
  const words = description.toLowerCase();
  return OF_MEMBER.test(description) || names.some(name => { const full = name?.trim().toLowerCase(); return !!full && full.includes(' ') && words.includes(full); });
}

export async function makeWebsitePhoto(userId: string, p: Record<string, unknown>) {
  await ownAuthor(userId);
  const description = String(p.prompt || '').replace(/\s+/g, ' ').trim();
  if (!description || description.length > 1500) throw new WebsiteEditError('Describe the picture in 1 to 1,500 characters.');
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true, name: true, firstName: true, lastName: true } });
  if (showsMember(description, [user?.name, [user?.firstName, user?.lastName].filter(Boolean).join(' ')])) throw new WebsiteEditError(NOT_YOU);
  const key = process.env.ABACUSAI_API_KEY;
  if (!key) throw new WebsiteEditError('Making pictures is not set up yet. Add your own photo instead.');
  const limit = getPlanLimits(user?.plan).imageGenerationsPerMonth, now = new Date(), month = new Date(now.getFullYear(), now.getMonth(), 1);
  // Counted first, one at a time, so two requests at once can't both take the last one. Given back when no picture was made.
  const { event, used } = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const before = await tx.userEvent.count({ where: { userId, ...USED, createdAt: { gte: month } } });
    if (!isUnlimited(limit) && before >= limit) throw new WebsiteEditError(`You have used ${limit === 1 ? 'your 1 AI picture' : `all ${limit} AI pictures`} for this month. You can add your own photo now, or make another next month.`);
    return { event: await tx.userEvent.create({ data: { userId, ...USED, metadata: JSON.stringify({ by: 'webster' }), page: '/my-website' }, select: { id: true } }), used: before + 1 };
  });
  try {
    const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        model: MODEL, modalities: ['image'], image_config: { num_images: 1, aspect_ratio: '3:2' },
        messages: [{ role: 'user', content: `Create a calm, professional, photorealistic photograph for a mental health / psychiatric practice website.\nWhat to show: ${description}.\nNatural soft lighting, muted calming palette, generous negative space.\n${PHOTO_RULES}` }],
      }),
    });
    if (!response.ok) throw new Error(`Picture provider answered ${response.status}`);
    const image = (await response.json()).choices?.[0]?.message?.images?.[0], url = image?.image_url?.url || image?.url;
    const match = typeof url === 'string' ? url.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\r\n]+)$/) : null;
    if (!match) throw new Error('Picture provider returned no picture');
    const name = `${String(p.name || 'website-picture').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 80)}.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
    const artifact = await saveGeneratedFile(userId, name, Buffer.from(match[2], 'base64'), 'generated');
    return {
      artifact, placedOnWebsite: false, ...(isUnlimited(limit) ? {} : { leftThisMonth: Math.max(0, limit - used) }),
      note: `The member sees the picture with a "Use in website" button. Say it was made with AI, and that nothing on the website changed yet.${isUnlimited(limit) ? '' : ' Say how many AI pictures are left this month.'}`,
    };
  } catch (error) {
    await prisma.userEvent.delete({ where: { id: event.id } }).catch(() => {});
    console.error('[website-photo]', error instanceof Error ? error.message : error);
    throw new WebsiteEditError('The picture could not be made. Nothing was saved, and it did not count toward your month. Try again in a moment.');
  }
}
