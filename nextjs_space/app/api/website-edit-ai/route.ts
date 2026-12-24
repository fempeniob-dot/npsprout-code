export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { withWebsiteAllowance } from '@/lib/website-allowance';
import { AI_FACT_RULES, factualWarnings, TONES } from '@/lib/website-experience';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import { prisma } from '@/lib/db';
import { SECTION_VARIANTS } from '@/lib/website-section-variants';
import { FONT_PAIRINGS } from '@/lib/website-theme-presets';
import { STYLABLE_SECTIONS, sanitizeSectionStyle, sanitizeSectionStyles } from '@/lib/website-section-styles';
import { scopeFields, resolveTarget } from '@/lib/website-editor-targets';
import { parseVoiceProfile, buildVoiceBlock } from '@/lib/website-voice-memory';

// Fields the Site assistant is allowed to change. Kept intentionally narrow to
// copy + appearance so the AI can never touch slugs, publish state, photos
// (those go through an explicit, confirmed photo request) or testimonials.
const EDITABLE_FIELDS = [
  'heroTitle',
  'heroSubtitle',
  'aboutContent',
  'servicesContent',
  'contactEmail',
  'contactPhone',
  'bookingUrl',
  'tone',
  'primaryColor',
  'enabledSections',
  'ctaLabel',
  'faqItems',
  'sectionVariants',
  'fontPairing',
  'sectionStyles',
] as const;

const VALID_SECTIONS = ['hero', 'credentials', 'about', 'services', 'whatToExpect', 'process', 'insurance', 'faq', 'testimonials', 'booking', 'contact'];
const VALID_TONES = ['warm', 'professional', 'clinical', 'approachable', 'calm'];
const HEX = /^#[0-9a-fA-F]{6}$/;

function parseJSON(text: string): any {
  const jsonMatch =
    text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  const jsonStr = jsonMatch ? jsonMatch[1].trim() : text.trim();
  try {
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[<>]/g, '').trim().slice(0, max) : '');

function sanitizeFaq(val: unknown): Array<{ q: string; a: string }> {
  if (!Array.isArray(val)) return [];
  return val
    .map((item: any) => ({ q: clean(item?.q ?? item?.question, 200), a: clean(item?.a ?? item?.answer, 1200) }))
    .filter((item) => item.q && item.a)
    .slice(0, 12);
}

export async function POST(req: NextRequest) {
  return withWebsiteAllowance(req, editWebsite);
}

async function editWebsite(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const account = await prisma.user.findUnique({ where: { id: session.user.id }, select: { plan: true } });
    if (!websitePlanAllows(account?.plan, 'ai-editing')) {
      return NextResponse.json(upgradeRequired('ai-editing'), { status: 403 });
    }
    const userId = session.user.id;

    const body = await req.json().catch(() => ({}));
    const instruction: string = (body?.instruction || '').toString().trim();
    const current = body?.current || {};
    const audit = body?.audit === true;
    // Optional: restrict the edit to what the user highlighted on the page.
    const scopeKeys: string[] | null = Array.isArray(body?.scope)
      ? body.scope.filter((s: any) => typeof s === 'string' && s.length < 80).slice(0, 40)
      : null;
    const scopeInfo = scopeKeys && scopeKeys.length ? scopeFields(scopeKeys) : null;
    const scopedFields = scopeInfo ? EDITABLE_FIELDS.filter((f) => scopeInfo.fields.includes(f)) : null;
    const activeFields: readonly string[] = scopedFields ? scopedFields : EDITABLE_FIELDS;
    const photoTargets = scopeInfo ? scopeInfo.photoTargets : ['hero', ...STYLABLE_SECTIONS.map((s) => `bg:${s}`)];
    if (!instruction) return NextResponse.json({ error: 'Please describe the change you want.' }, { status: 400 });
    if (instruction.length > 800) return NextResponse.json({ error: 'That request is a bit long — try one or two changes at a time.' }, { status: 400 });

    // Only locked items marked (testimonials / your headshot): explain, change nothing.
    if (scopeInfo && !activeFields.length && !photoTargets.length) {
      const lockedNote = scopeInfo.locked.some((l) => l.startsWith('Testimonial'))
        ? 'Testimonials must be in your patients’ own words, so the assistant won’t rewrite them. You can edit or remove them yourself.'
        : 'Your headshot must be a real photo of you. Use Upload to replace it — the assistant never generates or edits it.';
      return NextResponse.json({ changes: {}, summary: '', notes: lockedNote, warnings: [], applied: 0, intent: null });
    }

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'AI service is not configured.' }, { status: 500 });

    // Light profile context so edits stay grounded in the real practice.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        firstName: true,
        practiceProfile: {
          select: { practiceName: true, specialties: true, states: true, tagline: true, certifications: true, credentials: true, yearsExperience: true, insurances: true, acceptingNewPatients: true, officeHours: true, deliveryModes: true, education: true },
        },
      },
    });
    const p = user?.practiceProfile;
    // Voice profile loaded defensively (see website-agent route).
    let voiceBlock = '';
    try {
      const ws = await prisma.websiteSettings.findUnique({ where: { userId }, select: { assistantMemory: true } });
      voiceBlock = buildVoiceBlock(parseVoiceProfile(ws?.assistantMemory));
    } catch { voiceBlock = ''; }
    const voiceNote = voiceBlock ? `\n\nVOICE (the practitioner's saved style — follow it):\n${voiceBlock}` : '';
    const profileContext = `Practitioner: ${user?.name || user?.firstName || 'PMHNP'}\nPractice: ${p?.practiceName || 'their practice'}\nSpecialties: ${(p?.specialties || []).join(', ') || 'general psychiatric care'}\nStates: ${(p?.states || []).join(', ') || 'not specified'}`;

    const snapshotFields = Array.from(new Set([...activeFields, 'enabledSections']));
    const currentSnapshot = snapshotFields.map((f) => {
      const v = (current as any)?.[f];
      const display = v == null || v === '' ? '(empty)'
        : Array.isArray(v) && v.every((x) => typeof x === 'string') ? v.join(', ')
        : typeof v === 'object' ? JSON.stringify(v).slice(0, 3000)
        : v;
      return `- ${f}: ${display}`;
    }).join('\n');

    const variantList = Object.entries(SECTION_VARIANTS).map(([sec, vs]) => `${sec}(${vs.map((v) => v.id).join('|')})`).join(', ');
    const fontList = FONT_PAIRINGS.map((f) => `${f.id} (${f.name})`).join(', ');

    const tone = TONES.find(t => t.id === current.tone) || TONES[0];
    const systemPrompt = `${AI_FACT_RULES}
Preferred voice: ${tone.name}. ${tone.hint}
You are the Site assistant for a Psychiatric Mental Health Nurse Practitioner's (PMHNP) practice website. The user describes a change in plain language. Translate it into a precise set of field updates.

STRICT RULES:
- Only return fields that should actually change. Do NOT restate unchanged fields.
- You may ONLY use these field keys: ${activeFields.join(', ') || '(none — only photoIntent is possible)'}.
- "tone" must be one of: ${VALID_TONES.join(', ')}.
- "enabledSections" is the ordered list of visible sections, using only: ${VALID_SECTIONS.join(', ')}. To show, hide or reorder sections return the FULL updated array based on the current one. "hero" stays first.
- "primaryColor" must be a hex string like "#074469".
- "ctaLabel" is the appointment button text: 2-5 words, no exclamation marks.
- "faqItems" is an array of {"q": string, "a": string}. Return the FULL updated list. Never invent prices, insurance, availability or outcomes in answers.
- "sectionVariants" maps a section to a layout id. Allowed: ${variantList}. Only include sections whose layout changes.
- "fontPairing" must be one of: ${fontList}.
- "sectionStyles" maps a section id (${STYLABLE_SECTIONS.join(', ')}) to a background: {"type": "color"|"gradient"|"default", "color": "#hex", "color2": "#hex (gradient only)", "tone": "auto"|"light"|"dark"}. Only include sections that change; "default" resets. Keep backgrounds calm and readable. The hero's background is its photo.
- PHOTOS: you cannot put image URLs in changes. When the user wants a new, different or edited photo (the hero photo or a PHOTO background for a section), add "photoIntent": {"target": one of [${photoTargets.join(', ') || 'none'}], "mode": "new"|"edit" (edit = adjust the existing hero photo), "prompt": "short visual description"}. Prompts must be calm, healthcare-appropriate, with no text, logos or identifiable patients. Never for the provider's own headshot.
- Never write or change patient testimonials.
- Writing must be warm, trustworthy, clinically appropriate, and HIPAA-safe. NEVER invent patient testimonials, specific outcomes, statistics, guarantees, or credentials that were not provided.
- Never add or change services, accepted insurance, credentials, availability or medical outcomes unless explicitly provided in the current content or practice context. If a fact is missing, leave it unchanged and ask for it in notes.
- Keep hero titles short (under ~8 words) and subtitles under ~20 words.
- If the request is unclear, impossible, or would require data you don't have, make no change and explain in "notes".
- If the user asks for something outside website editing, set changes to {} and explain in "notes".

Respond with ONLY valid JSON in this exact shape:
{
  "changes": { /* only the fields to update */ },
  "photoIntent": null,
  "summary": "one short sentence describing what you changed, in plain language",
  "notes": "optional: anything you could not do or assumptions you made; empty string if none",
  "unverifiedClaims": ["specific claims in the proposed changes that require owner confirmation; empty if none"]
}`;

    const markedLabels = scopeKeys ? scopeKeys.map((k) => resolveTarget(k).label).join(', ') : '';
    const scopeNote = scopeInfo
      ? `\n\nSCOPE: The user highlighted: ${markedLabels}. Only modify what relates to that highlight, using only these field(s): ${activeFields.join(', ') || '(none)'}${scopeInfo.sections.length ? `; sections: ${scopeInfo.sections.join(', ')}` : ''}. When a single FAQ line is highlighted, return the full faqItems array with every other item unchanged.${scopeInfo.locked.length ? ` These highlighted items are locked and must not change: ${scopeInfo.locked.join(', ')}.` : ''}`
      : '';
    const auditNote = audit
      ? '\n\nAUDIT MODE: Review the whole page as a calm, experienced website editor. Make up to 4 concrete improvements that help a nervous first-time patient understand the practice and book (clearer headline, friendlier button text, better section order or layout, tighter copy). Make the changes directly in "changes" and explain each one briefly in "notes". Do not change facts, photos or testimonials.'
      : '';
    const userPrompt = `PRACTICE CONTEXT:\n${profileContext}\nVerified profile fields: ${JSON.stringify(p)}\n\nCURRENT WEBSITE CONTENT:\n${currentSnapshot}\n\nUSER REQUEST:\n"${instruction}"${scopeNote}${auditNote}${voiceNote}`;

    const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-5.4-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 2400,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error('website-edit-ai LLM error:', err);
      return NextResponse.json({ error: 'The AI editor had trouble with that. Please try rephrasing.' }, { status: 502 });
    }

    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || '';
    const parsed = parseJSON(raw);
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json({ error: 'The AI editor returned an unexpected response. Please try again.' }, { status: 502 });
    }

    // Sanitize: keep only allowed fields with valid values.
    const rawChanges = parsed.changes && typeof parsed.changes === 'object' ? parsed.changes : {};
    const changes: Record<string, any> = {};
    const scopedSections = scopeInfo && scopeInfo.sections.length ? scopeInfo.sections : null;
    for (const key of activeFields) {
      if (!(key in rawChanges)) continue;
      const val = rawChanges[key];
      if (key === 'enabledSections') {
        if (!Array.isArray(val)) continue;
        const cleaned = val.filter((s: any) => typeof s === 'string' && VALID_SECTIONS.includes(s));
        if (cleaned.length === 0) continue;
        changes[key] = Array.from(new Set(['hero', ...cleaned, 'contact']));
      } else if (key === 'tone') {
        if (typeof val === 'string' && VALID_TONES.includes(val)) changes[key] = val;
      } else if (key === 'primaryColor') {
        if (typeof val === 'string' && HEX.test(val.trim())) changes[key] = val.trim();
      } else if (key === 'ctaLabel') {
        const label = clean(val, 40);
        if (label) changes[key] = label;
      } else if (key === 'fontPairing') {
        if (typeof val === 'string' && FONT_PAIRINGS.some((f) => f.id === val)) changes[key] = val;
      } else if (key === 'faqItems') {
        let items = sanitizeFaq(val);
        if (!items.length) continue;
        // A single highlighted FAQ line may only change that line.
        const faqKeys = (scopeKeys || []).filter((k) => k.startsWith('faq:'));
        const wholeFaq = (scopeKeys || []).includes('section:faq');
        if (faqKeys.length && !wholeFaq) {
          const base = sanitizeFaq(current.faqItems);
          for (const k of faqKeys) {
            const [, idxRaw, part] = k.split(':');
            const idx = Number(idxRaw);
            if (!base[idx] || !items[idx]) continue;
            if (part === 'q') base[idx] = { ...base[idx], q: items[idx].q };
            else base[idx] = { ...base[idx], a: items[idx].a };
          }
          items = base;
        }
        if (JSON.stringify(items) !== JSON.stringify(sanitizeFaq(current.faqItems))) changes[key] = items;
      } else if (key === 'sectionVariants') {
        if (!val || typeof val !== 'object') continue;
        const base: Record<string, string> = current.sectionVariants && typeof current.sectionVariants === 'object' ? { ...current.sectionVariants } : {};
        let changed = false;
        for (const [sec, v] of Object.entries(val as Record<string, unknown>)) {
          if (scopedSections && !scopedSections.includes(sec)) continue;
          if (typeof v === 'string' && (SECTION_VARIANTS[sec] || []).some((x) => x.id === v) && base[sec] !== v) { base[sec] = v; changed = true; }
        }
        if (changed) changes[key] = base;
      } else if (key === 'sectionStyles') {
        if (!val || typeof val !== 'object') continue;
        const base = sanitizeSectionStyles(current.sectionStyles, { allowImage: true });
        const before = JSON.stringify(base);
        for (const [sec, st] of Object.entries(val as Record<string, any>)) {
          if (!STYLABLE_SECTIONS.includes(sec)) continue;
          if (scopedSections && !scopedSections.includes(sec)) continue;
          if (st?.type === 'default') { delete base[sec]; continue; }
          const s = sanitizeSectionStyle(st, { allowImage: false });
          if (s) base[sec] = s;
        }
        if (JSON.stringify(base) !== before) changes[key] = base;
      } else if (typeof val === 'string') {
        changes[key] = val.trim();
      }
    }

    // Photo requests are returned as an intent so the editor can confirm before
    // spending the monthly AI-photo allowance.
    let intent: { kind: 'photo'; target: string; mode: 'new' | 'edit'; prompt: string } | null = null;
    const pi = parsed.photoIntent;
    if (pi && typeof pi === 'object' && typeof pi.prompt === 'string' && pi.prompt.trim() && typeof pi.target === 'string' && photoTargets.includes(pi.target)) {
      intent = { kind: 'photo', target: pi.target, mode: pi.mode === 'edit' && pi.target === 'hero' ? 'edit' : 'new', prompt: clean(pi.prompt, 400) };
    }

    const lockedNote = scopeInfo?.locked.length ? ` ${scopeInfo.locked.join(', ')} ${scopeInfo.locked.length > 1 ? 'were' : 'was'} left as is.` : '';
    return NextResponse.json({
      changes,
      intent,
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      notes: (typeof parsed.notes === 'string' ? parsed.notes : '') + lockedNote,
      warnings: [...factualWarnings(changes, p).map(issue => issue.message), ...(Array.isArray(parsed.unverifiedClaims) ? parsed.unverifiedClaims.filter((x:unknown) => typeof x === 'string').slice(0, 8) : [])],
      applied: Object.keys(changes).length,
    });
  } catch (error) {
    console.error('website-edit-ai error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
