export const dynamic = 'force-dynamic';
export const maxDuration = 60;
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { ensureDefaultSkills, renderSkillPrompt, generateWithLLM } from '@/lib/admin/sitebot/skills';

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { clientName, clientId, specialty, specialties, directory, existingContent } = (await request.json()) ?? {};
    await ensureDefaultSkills();
    const directoryName = directory ?? 'Psychology Today';
    const skill =
      (await prisma.siteBotSkill.findFirst({ where: { name: directoryName } })) ?? {
        name: directoryName,
        promptTemplate: `Write a directory listing profile for {{name}} on {{directory}}.\nSpecialty: {{specialty}}. Focus areas: {{specialties}}.\nBackground notes: {{notes}}\n\nHighlight expertise and approach, use inviting language, and end with an invitation to reach out.`,
        minWords: 150,
        maxWords: 250,
        tone: 'warm, professional',
        mustInclude: [] as string[],
        avoid: [] as string[],
      };

    let notes: string | null = null;
    let name = clientName;
    let spec = specialty;
    if (clientId) {
      const client = await prisma.siteBotClient.findUnique({ where: { id: clientId } });
      if (client) {
        notes = client.notes;
        name = name ?? client.name;
        spec = spec ?? client.specialty;
      }
    }

    const prompt = renderSkillPrompt(skill, {
      name: name ?? 'Healthcare Professional',
      specialty: spec,
      specialties: Array.isArray(specialties) ? specialties : typeof specialties === 'string' ? specialties.split(',').map((s: string) => s.trim()) : [],
      notes,
      existing: existingContent ?? null,
    });
    const content = await generateWithLLM(prompt);
    return NextResponse.json({ content, skill: skill.name });
  } catch (err) {
    console.error('[sitebot] generate listing error:', err);
    return NextResponse.json({ error: 'Failed to generate listing content' }, { status: 500 });
  }
}
