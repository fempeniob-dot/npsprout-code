export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { withWebsiteAllowance } from '@/lib/website-allowance';
import { prisma } from '@/lib/db';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { buildPracticeFacts, slugForPractice } from '@/lib/site/facts';
import { generateSiteDocument, reviseSection, EDIT_INTENTS, type QuickAnswers } from '@/lib/site/generate';
import { lintSiteDocument } from '@/lib/site/lint';
import { parseSiteDocument, PALETTES, type SiteDocument } from '@/lib/site/schema';
import { StructuredGenerationError } from '@/lib/ai/structured';

function lintCtx(facts: { yearsExperience?: number | null; testimonials: unknown[] }) {
  const knownNumbers = [facts.yearsExperience ?? -1].filter((n) => n > 0);
  return { knownNumbers, hasRealTestimonials: facts.testimonials.length > 0 };
}

async function loadSettings(userId: string) {
  return prisma.websiteSettings.findUnique({
    where: { userId },
    select: {
      id: true,
      slug: true,
      published: true,
      publishedAt: true,
      siteVersion: true,
      siteDocument: true,
      publishedSiteDocument: true,
      siteQuality: true,
      hideBuiltWith: true,
    },
  });
}

export async function GET() {
  const session = await auth();
  const userId = (session?.user as any)?.id as string | undefined;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [settings, built] = await Promise.all([loadSettings(userId), buildPracticeFacts(userId)]);
  const draft = parseSiteDocument(settings?.siteDocument);
  const published = parseSiteDocument(settings?.publishedSiteDocument);
  const lint = draft && built ? lintSiteDocument(draft, lintCtx(built.facts)) : null;

  return NextResponse.json({
    slug: settings?.slug ?? null,
    published: Boolean(settings?.published),
    siteVersion: settings?.siteVersion ?? 1,
    hasDraft: Boolean(draft),
    hasPublishedV2: Boolean(published),
    draft,
    lint,
    quality: settings?.siteQuality ?? null,
    missing: built?.missing ?? [],
    facts: built ? { practiceName: built.facts.practiceName, providerName: built.facts.providerName, city: built.facts.city, specialties: built.facts.specialties, testimonials: built.facts.testimonials.length } : null,
    palettes: PALETTES,
    editIntents: Object.keys(EDIT_INTENTS),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.clone().json().catch(() => ({}));
  return withWebsiteAllowance(req, updateSite, ['generate', 'revise'].includes(body?.mode));
}

async function updateSite(req: NextRequest) {
  const session = await auth();
  const user = session?.user as any;
  const userId = user?.id as string | undefined;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const mode = String(body?.mode || '');

  const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  const built = await buildPracticeFacts(userId);
  if (!built) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  const { facts, missing } = built;

  try {
    /* ---------------- generate ---------------- */
    if (mode === 'generate') {
      if (!websitePlanAllows(dbUser?.plan, 'ai-editing')) {
        return NextResponse.json(upgradeRequired('ai-editing'), { status: 402 });
      }
      if (missing.length) {
        return NextResponse.json(
          { error: 'incomplete_profile', missing, message: 'Add these profile details first so the site only says true things.' },
          { status: 422 }
        );
      }
      const answers: QuickAnswers = {
        idealPatient: body?.answers?.idealPatient ? String(body.answers.idealPatient).slice(0, 400) : undefined,
        differentiator: body?.answers?.differentiator ? String(body.answers.differentiator).slice(0, 400) : undefined,
        primaryGoal: body?.answers?.primaryGoal ? String(body.answers.primaryGoal).slice(0, 200) : undefined,
        soundsLikeYou: body?.answers?.soundsLikeYou ? String(body.answers.soundsLikeYou).slice(0, 1500) : undefined,
        includeReferringProviders: Boolean(body?.answers?.includeReferringProviders),
        palette: PALETTES.includes(body?.answers?.palette) ? body.answers.palette : undefined,
      };

      const out = await generateSiteDocument(facts, answers);
      const quality = { lint: out.trace.lint, trace: { brief: out.trace.brief, pages: out.trace.pages, totalMs: out.trace.totalMs }, generatedAt: new Date().toISOString() };

      const settings = await prisma.websiteSettings.upsert({
        where: { userId },
        create: {
          userId,
          slug: slugForPractice(facts.practiceName, userId),
          published: false,
          siteDocument: out.document as any,
          siteQuality: quality as any,
        },
        update: { siteDocument: out.document as any, siteQuality: quality as any },
        select: { slug: true },
      });

      await recordEvent(userId, ACTIVATION_EVENTS.WEBSITE_GENERATED, { mode: 'site-v2', slug: settings.slug });
      return NextResponse.json({ ok: true, slug: settings.slug, draft: out.document, brief: out.brief, lint: out.trace.lint, trace: quality.trace });
    }

    const settings = await loadSettings(userId);
    const draft = parseSiteDocument(settings?.siteDocument);

    /* ---------------- lint ---------------- */
    if (mode === 'lint') {
      if (!draft) return NextResponse.json({ error: 'No draft yet' }, { status: 404 });
      return NextResponse.json({ ok: true, lint: lintSiteDocument(draft, lintCtx(facts)) });
    }

    /* ---------------- update (manual edits from the studio) ---------------- */
    if (mode === 'update') {
      const next = parseSiteDocument(body?.document);
      if (!next) return NextResponse.json({ error: 'Document failed validation' }, { status: 422 });
      const lint = lintSiteDocument(next, lintCtx(facts));
      await prisma.websiteSettings.upsert({
        where: { userId },
        create: { userId, slug: slugForPractice(facts.practiceName, userId), published: false, siteDocument: next as any, siteQuality: { lint, updatedAt: new Date().toISOString() } as any },
        update: { siteDocument: next as any, siteQuality: { ...((settings?.siteQuality as any) ?? {}), lint, updatedAt: new Date().toISOString() } as any },
      });
      return NextResponse.json({ ok: true, draft: next, lint });
    }

    /* ---------------- revise one section with AI ---------------- */
    if (mode === 'revise') {
      if (!websitePlanAllows(dbUser?.plan, 'ai-editing')) return NextResponse.json(upgradeRequired('ai-editing'), { status: 402 });
      if (!draft) return NextResponse.json({ error: 'No draft yet' }, { status: 404 });
      const pageSlug = String(body?.pageSlug ?? '');
      const index = Number(body?.sectionIndex);
      const intent = String(body?.intent || 'tighten').slice(0, 300);
      const page = draft.pages.find(p => p.slug === pageSlug);
      if (!page || !Number.isInteger(index) || index < 0 || index >= page.sections.length) {
        return NextResponse.json({ error: 'Section not found' }, { status: 404 });
      }
      const revised = await reviseSection(page.sections[index], intent, facts);
      const nextDoc: SiteDocument = {
        ...draft,
        pages: draft.pages.map(p => (p.slug === pageSlug ? { ...p, sections: p.sections.map((s, i) => (i === index ? revised : s)) } : p)),
      };
      const parsed = parseSiteDocument(nextDoc);
      if (!parsed) return NextResponse.json({ error: 'Revised section failed validation' }, { status: 422 });
      const lint = lintSiteDocument(parsed, lintCtx(facts));
      await prisma.websiteSettings.update({ where: { userId }, data: { siteDocument: parsed as any, siteQuality: { ...((settings?.siteQuality as any) ?? {}), lint, updatedAt: new Date().toISOString() } as any } });
      return NextResponse.json({ ok: true, draft: parsed, section: revised, lint });
    }

    /* ---------------- publish ---------------- */
    if (mode === 'publish') {
      if (!draft) return NextResponse.json({ error: 'Generate a site before publishing' }, { status: 404 });
      const lint = lintSiteDocument(draft, lintCtx(facts));
      if (!lint.ok && !body?.force) {
        return NextResponse.json({ error: 'quality_gate', message: 'Fix the flagged issues before publishing.', lint }, { status: 422 });
      }
      const updated = await prisma.websiteSettings.update({
        where: { userId },
        data: {
          publishedSiteDocument: draft as any,
          siteVersion: 2,
          published: true,
          publishedAt: new Date(),
          seoTitle: draft.pages[0]?.seoTitle ?? undefined,
          seoDescription: draft.pages[0]?.seoDescription ?? undefined,
        },
        select: { slug: true },
      });
      await recordEvent(userId, ACTIVATION_EVENTS.WEBSITE_PUBLISHED, { slug: updated.slug, via: 'site-v2' });
      return NextResponse.json({ ok: true, slug: updated.slug, url: `/practice/${updated.slug}`, lint });
    }

    /* ---------------- revert to the classic site ---------------- */
    if (mode === 'revert') {
      if (!settings) return NextResponse.json({ error: 'No website yet' }, { status: 404 });
      await prisma.websiteSettings.update({ where: { userId }, data: { siteVersion: 1 } });
      return NextResponse.json({ ok: true, siteVersion: 1 });
    }

    return NextResponse.json({ error: 'Unknown mode' }, { status: 400 });
  } catch (err: any) {
    if (err instanceof StructuredGenerationError) {
      console.error('[site-v2] structured generation failed', err.issues?.slice(0, 5));
      return NextResponse.json({ error: 'generation_failed', message: 'The writer could not produce a valid page. Please try again.', issues: err.issues?.slice(0, 5) }, { status: 502 });
    }
    console.error('[site-v2] error', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Something went wrong' }, { status: 500 });
  }
}
