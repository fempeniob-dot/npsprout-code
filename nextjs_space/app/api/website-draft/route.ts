export const dynamic = 'force-dynamic';

/**
 * Guided setup saves deterministic starter copy on every plan.
 * Paid rewrite requests return a suggestion only; the editor explicitly accepts it.
 * Existing publication snapshots and uploaded identity assets are retained.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { withWebsiteAllowance } from '@/lib/website-allowance';
import { AI_FACT_RULES, factualWarnings, TONES } from '@/lib/website-experience';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import { isPremiumDesign, GALLERY_TEMPLATES } from '@/lib/website-template-gallery';
import { prisma } from '@/lib/db';
import { buildInstantDraft } from '@/lib/website-draft';
import { buildWebsiteArchitecture } from '@/lib/website-architecture';
import { contentSnapshot } from '@/lib/website-experience';
import { getPlaybook, playbookToPromptRules, estimateGradeLevel, type PlaybookContext } from '@/lib/website-copy-playbook';
import { websiteContextFromProfile, profileSignature, deriveAudience, type ProfileOverrides } from '@/lib/website-from-profile';

const AI_TIMEOUT_MS = 28_000;

const arr = (v: any): string[] => Array.isArray(v) ? v.map(x => String(x || '').trim()).filter(Boolean) : [];
const str = (v: any): string => (typeof v === 'string' ? v.trim() : '');

function cleanText(s: any): string {
  if (typeof s !== 'string') return '';
  return s
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/`{1,3}/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseJSON(text: string): any {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  try { return JSON.parse((m ? m[1] : text).trim()); } catch { return null; }
}

async function callLLM(system: string, user: string, signal: AbortSignal): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');
  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      temperature: 0.2,
      max_tokens: 2200,
    }),
    signal,
  });
  if (!res.ok) throw new Error(`LLM API error ${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

interface AiCopy {
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  servicesContent: string;
  faqItems: { q: string; a: string }[];
  ctaLabel: string;
}

/** Run the AI copywriter with a timeout; returns null on any failure or weak output. */
async function aiCopy(ctx: PlaybookContext, toneId: string, profile: any): Promise<{ copy: AiCopy; grade: number } | null> {
  const pb = getPlaybook('pmhnp');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const tone = TONES.find(t => t.id === toneId) || TONES[0];
    const system = `${AI_FACT_RULES}
Preferred voice: ${tone.name}. ${tone.hint}
Verified practice fields: ${JSON.stringify(profile)}
You write homepage copy for independent ${pb.label} private practices. Follow every rule below exactly.

${playbookToPromptRules(pb)}

OUTPUT: Return ONLY valid JSON (no markdown fences, no commentary):
{
  "heroTitle": string (max 9 words, benefit-first, names the main concern; NOT the practice name),
  "heroSubtitle": string (1 sentence: who you help + known location; mention new-patient availability ONLY if explicitly confirmed),
  "aboutContent": string (3 short first-person paragraphs separated by \\n\\n; paragraph 1 validates the reader and states name + credential; paragraph 2 describes how the first visit and decisions work; paragraph 3 covers telehealth/in-person, states, insurance, and a gentle invitation),
  "services": [{"name": string, "description": string (one plain sentence)}] (only services explicitly listed in the practice facts; do not add services to reach a target count),
  "faqItems": [{"q": string, "a": string}] (5-6 items; must include first visit, telehealth, insurance, "will I have to take medication", and a crisis/988 note),
  "ctaLabel": string (2-4 words)
}`;
    const user = `Provider: ${ctx.providerName || 'Not given'}${ctx.credentials ? ` (${ctx.credentials})` : ''}
Practice name: ${ctx.practiceName}
Main concerns treated: ${ctx.concerns.join(', ') || 'general psychiatric care'}
Who they see: ${ctx.audience}
City: ${ctx.city || 'Not given'}
States licensed: ${ctx.states.join(', ') || 'Not given'}
Insurance accepted: ${ctx.insurances.join(', ') || 'Not given (say to reach out about insurance and self-pay)'}
Online booking available: ${ctx.bookingUrl ? 'yes' : 'no'}
Contact: ${ctx.phone || ''} ${ctx.email || ''}`.trim();

    const raw = await callLLM(system, user, controller.signal);
    const parsed = parseJSON(raw);
    if (!parsed) { console.warn('website-draft: AI output was not valid JSON', raw.slice(0, 300)); return null; }

    const services = (Array.isArray(parsed.services) ? parsed.services : [])
      .map((s: any) => ({ name: cleanText(s?.name), description: cleanText(s?.description) }))
      .filter((s: any) => s.name)
      .slice(0, 7);
    const faqItems = (Array.isArray(parsed.faqItems) ? parsed.faqItems : [])
      .map((f: any) => ({ q: cleanText(f?.q ?? f?.question), a: cleanText(f?.a ?? f?.answer) }))
      .filter((f: any) => f.q && f.a)
      .slice(0, 6);
    const copy: AiCopy = {
      heroTitle: cleanText(parsed.heroTitle),
      heroSubtitle: cleanText(parsed.heroSubtitle),
      aboutContent: cleanText(parsed.aboutContent),
      servicesContent: services.map((s: any) => (s.description ? `${s.name}: ${s.description}` : s.name)).join('\n'),
      faqItems,
      ctaLabel: cleanText(parsed.ctaLabel) || pb.ctaConventions.primary,
    };

    // Validation: weak or unsafe output falls back to the instant draft.
    const banned = pb.vocabulary.avoid.filter(w => /^(guaranteed|cure)$/i.test(w));
    const all = `${copy.heroTitle} ${copy.heroSubtitle} ${copy.aboutContent}`.toLowerCase();
    const fail = (why: string) => { console.warn(`website-draft: AI draft rejected (${why}), keeping instant draft`); return null; };
    if (!copy.heroTitle || copy.heroTitle.length > 90) return fail(`heroTitle len=${copy.heroTitle.length}`);
    if (copy.aboutContent.length < 250) return fail(`about len=${copy.aboutContent.length}`);
    if (ctx.concerns.length && services.length < 1) return fail(`services=${services.length}`);
    if (faqItems.length < 3) return fail(`faq=${faqItems.length}`);
    if (banned.some(w => all.includes(w.toLowerCase()))) return fail('banned word');
    const grade = estimateGradeLevel(copy.aboutContent);
    if (grade > pb.readingLevel.maxGrade + 4) return fail(`grade=${grade.toFixed(1)}`); // far too dense for the reader
    return { copy, grade };
  } catch (e: any) {
    console.warn('website-draft: AI call failed, keeping instant draft:', e?.name || e?.message || e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Canonical mapper lives in lib/website-from-profile.ts so the instant draft,
// the AI rewrite, and the full-generate path all read the SAME profile fields
// (including ages, delivery model, etc.) and can never drift. `audience` is
// derived from the real profile unless an explicit override is passed.
function ctxFromProfile(user: any, p: any, overrides: Partial<PlaybookContext> = {}): PlaybookContext {
  return websiteContextFromProfile(user, p, overrides as ProfileOverrides);
}

export async function POST(request: NextRequest) {
  const body = await request.clone().json().catch(() => ({}));
  return withWebsiteAllowance(request, createDraft, body?.mode === 'rewrite');
}

async function createDraft(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const mode = body?.mode === 'rewrite' ? 'rewrite' : (body?.mode === 'sync' ? 'sync' : 'wizard');
    const p = user.practiceProfile;

    // ---------------- SYNC (deterministic "update from my Practice Information") ----------------
    // No AI, no allowance spend, no DB write. Rebuilds the instant draft from the
    // current profile and returns it as a suggestion the editor explicitly accepts.
    // This is what powers the "update from my info" action for every plan.
    if (mode === 'sync') {
      const ctx = ctxFromProfile(user, p, {});
      const existing = await prisma.websiteSettings.findUnique({ where: { userId: user.id }, select: { enabledSections: true } });
      const instant = buildInstantDraft(ctx, { templateSections: arr(existing?.enabledSections) });
      const changes: Record<string, any> = {
        heroTitle: instant.heroTitle,
        heroSubtitle: instant.heroSubtitle,
        aboutContent: instant.aboutContent,
        servicesContent: instant.servicesContent,
        faqItems: instant.faqItems,
        ctaLabel: instant.ctaLabel,
      };
      // Factual fields pulled straight from the profile (no copywriting involved).
      if (ctx.phone) changes.contactPhone = ctx.phone;
      if (ctx.bookingUrl) changes.bookingUrl = ctx.bookingUrl;
      return NextResponse.json({
        ok: true,
        source: 'sync',
        changes,
        signature: profileSignature(user, p),
        notes: 'These details come straight from your Practice Information. Review before applying.',
        warnings: factualWarnings(changes, p).map(issue => issue.message),
      });
    }

    // ---------------- REWRITE (AI only, never blanks the site) ----------------
    if (mode === 'rewrite') {
      if (!websitePlanAllows(user.plan, 'ai-editing')) return NextResponse.json(upgradeRequired('ai-editing'), { status: 403 });
      const ctx = ctxFromProfile(user, p, { audience: str(body?.audience) || deriveAudience(p) });
      const saved = await prisma.websiteSettings.findUnique({ where: { userId: user.id }, select: { tone: true } });
      const result = await aiCopy(ctx, str(body.tone) || saved?.tone || 'warm', p);
      if (!result) {
        return NextResponse.json({ ok: false, source: 'instant', message: 'The AI writer did not come back in time. Your current draft is unchanged — try again in a moment.' }, { status: 502 });
      }
      const changes = {
        heroTitle: result.copy.heroTitle, heroSubtitle: result.copy.heroSubtitle,
        aboutContent: result.copy.aboutContent, servicesContent: result.copy.servicesContent,
        faqItems: result.copy.faqItems, ctaLabel: result.copy.ctaLabel,
      };
      return NextResponse.json({ ok: true, source: 'ai', grade: result.grade, changes, warnings: factualWarnings(changes, p).map(issue => issue.message), notes: 'Check all practice facts before applying. Unknown details should be omitted, not assumed.' });
    }

    // ---------------- WIZARD (manual starter draft) ----------------
    const ctx = ctxFromProfile(user, p, {
      practiceName: str(body?.practiceName) || undefined,
      providerName: str(body?.providerName) || undefined,
      credentials: str(body?.credentials),
      concerns: arr(body?.conditions),
      audience: str(body?.audience) || 'adults',
      city: str(body?.city),
      states: arr(body?.states),
      insurances: arr(body?.insurances),
      bookingUrl: str(body?.bookingUrl),
      phone: str(body?.phone),
    });
    const t = body?.template || {};
    if (isPremiumDesign(t.designStyle) && !websitePlanAllows(user.plan, 'premium-templates')) return NextResponse.json(upgradeRequired('premium-templates'), { status: 403 });
    const selectedDesign = GALLERY_TEMPLATES.find(template => template.designStyle === t.designStyle);
    const existing = await prisma.websiteSettings.findUnique({ where: { userId: user.id } });
    const instant = buildInstantDraft(ctx, { templateSections: arr(t?.enabledSections) });
    const slug = str(body?.slug) || user.id.slice(0, 8);

    const baseData = {
      published: existing?.published ?? false,
      theme: str(t?.theme) || 'professional',
      tone: str(t?.tone) || 'warm',
      // The Practice Brand Kit is the design guide: its brand color wins over the template default.
      primaryColor: str(p?.brandColor) || str(t?.primaryColor) || '#074469',
      fontPairing: str(t?.fontPairing) || undefined,
      designStyle: str(t?.designStyle) || undefined,
      heroImageUrl: existing?.heroImageUrl || selectedDesign?.demo.heroImageUrl || null,
      sectionVariants: t?.sectionVariants ?? undefined,
      enabledSections: instant.enabledSections,
      heroTitle: instant.heroTitle,
      heroSubtitle: instant.heroSubtitle,
      aboutContent: instant.aboutContent,
      servicesContent: instant.servicesContent,
      faqItems: instant.faqItems,
      testimonials: [] as any[], // never ship fabricated testimonials
      // The guided wizard may pass a plain-language goal label ("Call the practice"); otherwise the starter default.
      ctaLabel: str(body?.ctaLabel).slice(0, 40) || instant.ctaLabel,
      // Headshot chosen in the guided wizard; never clears an existing photo.
      ...(str(body?.providerPhotoUrl) ? { providerPhotoUrl: str(body?.providerPhotoUrl) } : {}),
      bookingUrl: ctx.bookingUrl || null,
      contactEmail: str(p?.contactEmail) || ctx.email || null,
      contactPhone: ctx.phone || null,
      copySource: 'instant',
      // Baseline for the "update from my info" nudge: records the profile state this build came from.
      profileSyncSignature: profileSignature(user, p),
    };

    // New sites receive the entire page map. Re-running setup never replaces existing inner-page edits.
    const architecture = existing?.siteArchitecture || buildWebsiteArchitecture(baseData, { ...p, practiceName: ctx.practiceName, specialties: ctx.concerns, insurances: ctx.insurances }, selectedDesign?.id === 'vantage' ? 'Admissions' : 'New Patients');
    const dataWithPages = { ...baseData, siteArchitecture: architecture };
    // Step 1: instant draft is on disk before anything slow happens.
    const settings = await prisma.websiteSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id, slug, ...dataWithPages },
      update: { slug, ...dataWithPages, ...(existing?.published && !existing.publishedContent ? { publishedContent: contentSnapshot(existing) } : {}) },
    }).catch(async (e: any) => {
      // Slug collision with another user → make it unique and retry once.
      if (e?.code === 'P2002') {
        const alt = `${slug}-${user.id.slice(0, 4)}`;
        return prisma.websiteSettings.upsert({
          where: { userId: user.id },
          create: { userId: user.id, slug: alt, ...dataWithPages },
          update: { slug: alt, ...dataWithPages, ...(existing?.published && !existing.publishedContent ? { publishedContent: contentSnapshot(existing) } : {}) },
        });
      }
      throw e;
    });

    // Keep the profile in step with what the provider just confirmed (best effort).
    try {
      await prisma.practiceProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          practiceName: ctx.practiceName,
          specialties: ctx.concerns,
          states: ctx.states,
          serviceCities: ctx.city ? [ctx.city] : [],
          insurances: ctx.insurances,
          bookingLink: ctx.bookingUrl || null,
          certifications: ctx.credentials ? ctx.credentials.split(',').map(s => s.trim()).filter(Boolean) : [],
        },
        update: {
          practiceName: ctx.practiceName,
          specialties: ctx.concerns.length ? ctx.concerns : undefined,
          states: ctx.states.length ? ctx.states : undefined,
          serviceCities: ctx.city ? [ctx.city] : undefined,
          insurances: ctx.insurances.length ? ctx.insurances : undefined,
          bookingLink: ctx.bookingUrl || undefined,
          certifications: ctx.credentials ? ctx.credentials.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        },
      });
    } catch (e) {
      console.error('website-draft: profile sync failed (non-fatal)', e);
    }

    const source = 'instant';
    const grade = null;

    await prisma.userMilestone.upsert({
      where: { userId_milestone: { userId: user.id, milestone: 'website_generated' } },
      create: { userId: user.id, milestone: 'website_generated' },
      update: {},
    }).catch(() => null);

    return NextResponse.json({ ok: true, source, grade, slug: settings.slug, settings });
  } catch (error) {
    console.error('website-draft error:', error);
    return NextResponse.json({ error: 'Could not build your draft. Please try again.' }, { status: 500 });
  }
}
