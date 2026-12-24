export const dynamic = 'force-dynamic';
export const maxDuration = 120;
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { ensureDefaultSkills, renderSkillPrompt, generateWithLLM } from '@/lib/admin/sitebot/skills';
import { logActivity } from '@/lib/admin/sitebot/ops';

// Batch pipeline: for one client, run every active directory skill. Creates a draft listing per
// directory (or fills in the existing one if it has no content / needs_update).
export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { clientId, overwrite } = (await request.json()) ?? {};
    if (!clientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    const client = await prisma.siteBotClient.findUnique({ where: { id: clientId }, include: { listings: true } });
    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

    await ensureDefaultSkills();
    const skills = await prisma.siteBotSkill.findMany({ where: { pillar: 'directory', active: true }, orderBy: { sortOrder: 'asc' } });

    const results = await Promise.all(
      skills.map(async (skill) => {
        const existing = client.listings.find((l) => l.directory === skill.name);
        const shouldGenerate = !existing || overwrite || !(existing.content ?? '').trim() || existing.status === 'needs_update';
        if (!shouldGenerate) return { directory: skill.name, status: 'skipped' as const };
        try {
          const prompt = renderSkillPrompt(skill, {
            name: client.name,
            specialty: client.specialty,
            specialties: existing?.specialties ?? [],
            notes: client.notes,
            existing: existing?.status === 'needs_update' ? existing.content : null,
          });
          const content = await generateWithLLM(prompt);
          if (existing) {
            await prisma.siteBotListing.update({ where: { id: existing.id }, data: { content, status: 'draft', generatedAt: new Date() } });
          } else {
            await prisma.siteBotListing.create({ data: { directory: skill.name, content, status: 'draft', generatedAt: new Date(), clientId, createdById: gate.admin.id } });
          }
          return { directory: skill.name, status: 'generated' as const };
        } catch (err) {
          console.error(`[sitebot] generate-all ${skill.name} failed:`, err);
          return { directory: skill.name, status: 'failed' as const };
        }
      }),
    );

    const generated = results.filter((r) => r.status === 'generated').length;
    await logActivity('listings_generated', `Generated ${generated} directory listing(s) for ${client.name}`, gate.admin.name || gate.admin.email);
    return NextResponse.json({ results, generated });
  } catch (err) {
    console.error('[sitebot] generate-all error:', err);
    return NextResponse.json({ error: 'Batch generation failed' }, { status: 500 });
  }
}
