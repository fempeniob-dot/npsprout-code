export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { AI_FACT_RULES } from '@/lib/website-experience';
import { getPlaybook, playbookToPromptRules } from '@/lib/website-copy-playbook';
import { profileFactsForPrompt, deriveAudience } from '@/lib/website-from-profile';
import { getPublicPracticeEmail } from '@/lib/np-inbox/mailbox';

// Items the AI can draft for the publish checklist. Factual rows (contact, name)
// are NEVER AI-written — they are autofilled from the profile below.
type AiItem = 'hero' | 'about' | 'services';
const AI_ITEMS: AiItem[] = ['hero', 'about', 'services'];

async function callLLM(systemPrompt: string, userPrompt: string, maxTokens = 900): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');
  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      messages: [
        { role: 'system', content: `${systemPrompt}\n\n${AI_FACT_RULES}` },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: maxTokens,
    }),
  });
  if (!res.ok) throw new Error(`LLM API error: ${await res.text()}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function parseJSON(text: string): any {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  try { return JSON.parse((m ? m[1] : text).trim()); } catch { return null; }
}

// Strip any markdown/HTML so nothing but clean sentence text ever reaches a page.
function cleanText(s: any): string {
  if (typeof s !== 'string') return '';
  return s
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/`{1,3}/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const p = user.practiceProfile;

    const body = await request.json().catch(() => ({}));
    const requested: AiItem[] = Array.isArray(body?.items)
      ? body.items.filter((i: any): i is AiItem => AI_ITEMS.includes(i))
      : [];

    // ---- Factual autofill (NEVER invented) ------------------------------------
    // Contact order (owner decision): profile phone → profile contact email →
    // provisioned mailbox. getPublicPracticeEmail still overrides at render, so
    // autofilling the email here never bypasses provisioned-email routing.
    const provisioned = await getPublicPracticeEmail(user.id).catch(() => null);
    const contact: { phone?: string; email?: string } = {};
    if (p?.phone && p.phone.trim()) contact.phone = p.phone.trim();
    else if (p?.contactEmail && p.contactEmail.trim()) contact.email = p.contactEmail.trim();
    else if (provisioned) contact.email = provisioned;

    const nameValue = (user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || p?.practiceName || '').trim();
    const credentialsValue = ((p?.certifications || []).join(', ') || (p?.credentials || []).join(', ') || '').trim();

    const facts = {
      contact: (contact.phone || contact.email) ? contact : null,
      name: nameValue ? { name: nameValue, credentials: credentialsValue || undefined } : null,
    };

    const generated: Partial<Record<AiItem, string | string[]>> = {};

    if (requested.length) {
      const pf = profileFactsForPrompt(user, p);
      const audience = deriveAudience(p);
      const audienceLabel = audience === 'families' ? 'children, teens and their families'
        : audience === 'telehealth' ? 'adults via telehealth'
        : audience === 'in-person' ? 'adults seen in person'
        : 'adults';
      const playbook = getPlaybook('pmhnp');

      const factLines = [
        pf.practiceName && `Practice name: ${pf.practiceName}`,
        pf.providerName && `Provider: ${pf.providerName}`,
        pf.specialties.length && `Specialties / concerns treated: ${pf.specialties.join(', ')}`,
        pf.ageGroups.length && `Ages served: ${pf.ageGroups.join(', ')}`,
        pf.populations.length && `Populations: ${pf.populations.join(', ')}`,
        pf.deliveryModel && `Delivery model: ${pf.deliveryModel}`,
        pf.city && `City / area: ${pf.city}`,
        pf.states.length && `States: ${pf.states.join(', ')}`,
      ].filter(Boolean).join('\n') || 'No additional practice details on file.';

      const spec: Record<AiItem, string> = {
        hero: '"hero": a website headline of 6 to 12 words naming who you help and where (benefit-first, second person, no practice name, no period).',
        about: '"about": an About introduction between 80 and 150 characters (hard minimum 80). Warm, plain, first or practice voice, one or two sentences.',
        services: '"services": an array of 4 to 6 strings, each one common PMHNP service and who it is for (default to adults when the ages served are unknown), e.g. "Medication management for adults".',
      };

      const systemPrompt = `You are a healthcare website copywriter for a psychiatric mental health nurse practitioner (PMHNP) private practice. Fill ONLY the requested checklist fields, in plain US English at an 8th-grade reading level.

${playbookToPromptRules(playbook)}

HARD RULES:
- No outcome guarantees, no "cure", no "best" or other superlatives.
- No fake reviews, testimonials, statistics, insurance, awards or diagnosis claims.
- Supportive and non-stigmatizing. No emojis. No markdown. No HTML. Plain sentences only.
- Use ONLY the practice facts provided. If ages served are unknown, assume adults.
- Default audience: ${audienceLabel}.

Return ONLY valid JSON (no fences) with exactly these keys: ${requested.map(i => `"${i}"`).join(', ')}.
${requested.map(i => `- ${spec[i]}`).join('\n')}`;

      const run = async () => parseJSON(await callLLM(systemPrompt, `Practice facts on file:\n${factLines}\n\nGenerate the requested fields now.`));
      let parsed = (await run()) || {};

      const extract = (src: any) => {
        const out: Partial<Record<AiItem, string | string[]>> = {};
        if (requested.includes('hero')) out.hero = cleanText(src?.hero).replace(/[.;]+$/, '').trim();
        if (requested.includes('about')) out.about = cleanText(src?.about);
        if (requested.includes('services')) {
          const arr = Array.isArray(src?.services) ? src.services : String(src?.services || '').split('\n');
          out.services = arr.map((s: any) => cleanText(s)).filter(Boolean).slice(0, 6);
        }
        return out;
      };

      let draft = extract(parsed);
      const needsRetry =
        (requested.includes('hero') && (wordCount(draft.hero as string) < 6 || wordCount(draft.hero as string) > 12)) ||
        (requested.includes('about') && ((draft.about as string).length < 80 || (draft.about as string).length > 150)) ||
        (requested.includes('services') && (draft.services as string[]).length < 4);

      if (needsRetry) {
        parsed = (await run()) || parsed;
        const retry = extract(parsed);
        // Keep whichever draft best satisfies the length rules, field by field.
        if (requested.includes('hero')) {
          const ok = (v: string) => wordCount(v) >= 6 && wordCount(v) <= 12;
          draft.hero = ok(retry.hero as string) ? retry.hero : (ok(draft.hero as string) ? draft.hero : retry.hero);
        }
        if (requested.includes('about')) {
          const ok = (v: string) => v.length >= 80 && v.length <= 150;
          draft.about = ok(retry.about as string) ? retry.about : (ok(draft.about as string) ? draft.about : retry.about);
        }
        if (requested.includes('services')) {
          draft.services = (retry.services as string[]).length >= 4 ? retry.services : draft.services;
        }
      }

      // Final safety floor for the About field so it can never fail the editor's
      // existing >=80-character validation.
      if (requested.includes('about') && (draft.about as string).length < 80) {
        const city = profileFactsForPrompt(user, p).city;
        draft.about = (`${draft.about} We offer personalized psychiatric care${city ? ` for ${audienceLabel} in ${city}` : ` for ${audienceLabel}`}, at a pace that fits your life.`).trim().slice(0, 150);
      }

      Object.assign(generated, draft);
    }

    return NextResponse.json({ generated, facts });
  } catch (error: any) {
    console.error('website-generate-missing error:', error);
    return NextResponse.json({ error: error?.message || 'Internal error' }, { status: 500 });
  }
}
