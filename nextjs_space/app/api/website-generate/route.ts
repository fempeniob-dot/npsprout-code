export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { buildWebsiteArchitecture } from '@/lib/website-architecture';
import { auth } from '@/auth';
import { withWebsiteAllowance } from '@/lib/website-allowance';
import { AI_FACT_RULES, factualWarnings, websiteChecks, publicationSnapshot } from '@/lib/website-experience';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { profileFactsForPrompt } from '@/lib/website-from-profile';

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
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
      temperature: 0.2,
      max_tokens: 3500,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM API error: ${err}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function parseJSON(text: string): any {
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  const jsonStr = jsonMatch ? jsonMatch[1].trim() : text.trim();
  try {
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

// Strip stray markdown/HTML that must never leak onto a published page.
function cleanText(s: any): string {
  if (typeof s !== 'string') return '';
  return s
    .replace(/<\/?[a-z][^>]*>/gi, '')      // strip HTML tags like <p>, <br>
    .replace(/\*\*(.*?)\*\*/g, '$1')       // **bold** -> bold
    .replace(/\*(.*?)\*/g, '$1')           // *italic* -> italic
    .replace(/^#{1,6}\s+/gm, '')            // heading markers
    .replace(/^\s*[-*+]\s+/gm, '')          // list bullets
    .replace(/`{1,3}/g, '')                 // code ticks
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')     // markdown links -> text
    .replace(/\n{3,}/g, '\n\n')             // collapse blank lines
    .trim();
}

function slugify(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'service';
}

const THEME_COLORS: Record<string, string> = {
  professional: '#074469',
  calming: '#0e7490',
  warm: '#b45309',
  modern: '#4f46e5',
  nature: '#047857',
};

// Curated, bundled imagery (lives in /public/site-images) keyed by theme mood.
const THEME_HERO_IMAGE: Record<string, string> = {
  professional: '/site-images/consultation.jpeg',
  calming: '/site-images/wellness-light.webp',
  warm: '/site-images/therapy-office.webp',
  modern: '/site-images/abstract-calm.jpg',
  nature: '/site-images/wellness-light.webp',
};

// Detect junk / placeholder / empty profile data so we never publish a broken site.
function looksLikeJunk(v?: string | null): boolean {
  if (!v) return true;
  const s = v.trim();
  if (s.length < 2) return true;
  if (/^(test|asdf|qwer|abc|xyz|na|n\/a|none|tbd|todo|xxx|placeholder|example)$/i.test(s)) return true;
  // Mostly-consonant gibberish (e.g. "Gfgb huj", "Snip" is short but real-ish) — flag strings with no vowels
  const letters = s.replace(/[^a-z]/gi, '');
  if (letters.length >= 3 && !/[aeiou]/i.test(letters)) return true;
  return false;
}

function validateProfile(user: any, p: any): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  const practiceName = p?.practiceName || `${user.firstName || ''} ${user.lastName || ''}`.trim();
  if (looksLikeJunk(practiceName)) missing.push('practiceName');
  const city = p?.serviceCities?.[0] || p?.states?.[0];
  if (looksLikeJunk(city)) missing.push('city');
  const specialties = p?.specialties || [];
  if (!specialties.length) missing.push('specialties');
  const contact = user?.email || p?.phone;
  if (looksLikeJunk(contact) && !/@/.test(user?.email || '')) missing.push('contact');
  return { ok: missing.length === 0, missing };
}

// Shared normalizer so generate + refine always produce identical, clean shapes.
function finalizeGenerated(
  parsed: any,
  opts: { forcedTheme?: string; fallbackTheme?: string; toneChoice?: string; city: string; hasBooking: boolean; maxServicePages?: number }
) {
  const theme = opts.forcedTheme || (THEME_COLORS[parsed?.theme] ? parsed.theme : (opts.fallbackTheme || 'professional'));
  const maxPages = opts.maxServicePages || 3;

  const servicesList = (Array.isArray(parsed?.servicesList) ? parsed.servicesList : [])
    .slice(0, 6)
    .map((s: any) => ({ name: cleanText(s?.name), description: cleanText(s?.description) }))
    .filter((s: any) => s.name);

  const whatToExpect = (Array.isArray(parsed?.whatToExpect) ? parsed.whatToExpect : [])
    .slice(0, 3)
    .map((s: any) => ({ title: cleanText(s?.title), description: cleanText(s?.description) }))
    .filter((s: any) => s.title);

  return {
    heroTitle: cleanText(parsed?.heroTitle) || `Compassionate care in ${opts.city}`,
    heroSubtitle: cleanText(parsed?.heroSubtitle),
    aboutContent: cleanText(parsed?.aboutContent),
    servicesList,
    whatToExpect,
    faqItems: (Array.isArray(parsed?.faqItems) ? parsed.faqItems.slice(0, 6) : []).map((f: any) => ({
      question: cleanText(f?.question),
      answer: cleanText(f?.answer),
    })).filter((f: any) => f.question),
    theme,
    tone: opts.toneChoice || parsed?.tone || 'warm',
    primaryColor: THEME_COLORS[theme],
    heroImageUrl: THEME_HERO_IMAGE[theme] || THEME_HERO_IMAGE.professional,
    ctaLabel: cleanText(parsed?.ctaLabel) || 'Schedule a Consultation',
    metaTitle: cleanText(parsed?.metaTitle),
    metaDescription: cleanText(parsed?.metaDescription),
    enabledSections: ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'insurance', 'faq', 'contact', ...(opts.hasBooking ? ['booking'] : [])],
    servicePages: (Array.isArray(parsed?.servicePages) ? parsed.servicePages.slice(0, maxPages) : []).map((sp: any, i: number) => ({
      title: cleanText(sp?.title) || `Service ${i + 1}`,
      slug: slugify(sp?.title || `service-${i + 1}`),
      heroHeadline: cleanText(sp?.heroHeadline) || cleanText(sp?.title),
      content: cleanText(sp?.content),
      seoTitle: cleanText(sp?.seoTitle) || cleanText(sp?.title),
      seoDescription: cleanText(sp?.seoDescription),
      sortOrder: i,
    })),
    city: opts.city,
  };
}

export async function POST(request: NextRequest) {
  const body = await request.clone().json().catch(() => ({}));
  return withWebsiteAllowance(request, generateWebsite, ['autofill', 'suggest', 'generate', 'refine'].includes(body?.mode || 'generate'));
}

async function generateWebsite(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    if (!websitePlanAllows(user?.plan, 'ai-editing')) return NextResponse.json(upgradeRequired('ai-editing'), { status: 403 });
    const body = await request.json().catch(() => ({}));
    const mode = body?.mode || 'generate';
    const p = user.practiceProfile;

    // ============ VALIDATE (used by wizard before generating) ============
    if (mode === 'validate') {
      const v = validateProfile(user, p);
      return NextResponse.json({
        ok: v.ok,
        missing: v.missing,
        profile: {
          practiceName: p?.practiceName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || '',
          providerName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          city: p?.serviceCities?.[0] || '',
          state: p?.states?.[0] || '',
          zip: p?.zipCode || p?.officeZip || '',
          phone: p?.phone || '',
          email: user.email || '',
          specialties: p?.specialties || [],
          insurances: p?.insurances || [],
          yearsExperience: p?.yearsExperience || null,
          bio: p?.bio || '',
          bookingLink: p?.bookingLink || '',
          preferredGoal: user?.preferredGoal || '',
          hasVideo: p?.hasVideo || false,
        },
      });
    }

    const practiceName = p?.practiceName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'My Practice';
    const specialties = (p?.specialties || []).join(', ') || 'psychiatric mental health care';
    const city = (p?.serviceCities?.[0]) || (p?.states?.[0]) || 'your area';
    const zip = p?.zipCode || p?.officeZip || '';

    // ============ AUTOFILL (conversational quick-start: one sentence -> wizard answers) ============
    if (mode === 'autofill') {
      const description = (body?.description || '').toString().trim().slice(0, 800);
      if (description.length < 8) {
        return NextResponse.json({ error: 'Please describe your practice in a sentence or two.' }, { status: 400 });
      }
      const sys = `You are helping a psychiatric nurse practitioner (PMHNP) set up a marketing website. Read their short description and extract structured intake answers. Return ONLY valid JSON with these exact keys:
{
  "idealPatient": string,        // 1 short sentence describing who they help, patient-facing
  "differentiator": string,      // 1 short phrase on what makes the practice different
  "agesServed": string[],        // any of: "Adults", "Teens / Adolescents", "Children", "Seniors", "Couples & Families"
  "careModel": string,           // exactly one of: "Telehealth", "In-person", "Both", or "" if unclear
  "primaryGoal": string,         // exactly one of: "Get patients to book", "Build trust & credibility", "Attract more referrals", "Showcase my specialties"
  "theme": string,               // one of: "professional", "calming", "warm", "modern", "nature"
  "tone": string,                // one of: "warm", "professional", "approachable"
  "specialties": string[]        // conditions/services mentioned, e.g. ["Anxiety","ADHD"] (empty if none clear)
}
Rules: Be HIPAA-safe (no outcome guarantees, no PHI, no medical claims). Keep text plain (no markdown). If a practice fact is not stated, return an empty value. Only appearance preferences may use a conservative default. Never invent a specific practice name.`;
      const raw = await callLLM(sys, `Their existing specialties on file: ${specialties}.\nCity: ${city}.\nTheir description: "${description}"`);
      const parsed = parseJSON(raw) || {};
      const AGES = ['Adults', 'Teens / Adolescents', 'Children', 'Seniors', 'Couples & Families'];
      const GOALS = ['Get patients to book', 'Build trust & credibility', 'Attract more referrals', 'Showcase my specialties'];
      const THEMES = ['professional', 'calming', 'warm', 'modern', 'nature'];
      const TONES = ['warm', 'professional', 'approachable'];
      const CARE = ['Telehealth', 'In-person', 'Both'];
      const fields = {
        idealPatient: cleanText(parsed?.idealPatient).slice(0, 240),
        differentiator: cleanText(parsed?.differentiator).slice(0, 240),
        agesServed: Array.isArray(parsed?.agesServed) ? parsed.agesServed.filter((a: string) => AGES.includes(a)) : [],
        careModel: CARE.includes(parsed?.careModel) ? parsed.careModel : '',
        primaryGoal: GOALS.includes(parsed?.primaryGoal) ? parsed.primaryGoal : 'Get patients to book',
        theme: THEMES.includes(parsed?.theme) ? parsed.theme : 'professional',
        tone: TONES.includes(parsed?.tone) ? parsed.tone : 'warm',
        specialties: Array.isArray(parsed?.specialties) ? parsed.specialties.map((s: string) => cleanText(s)).filter(Boolean).slice(0, 12) : [],
      };
      return NextResponse.json({ fields });
    }

    // ============ SUGGEST (AI per-field starter phrases, practice-specific) ============
    if (mode === 'suggest') {
      const field = (body?.field || '').toString();
      if (field !== 'idealPatient' && field !== 'differentiator') {
        return NextResponse.json({ error: 'Unknown suggestion field' }, { status: 400 });
      }
      const ages = Array.isArray(body?.context?.agesServed) ? body.context.agesServed.join(', ') : '';
      const careModel = (body?.context?.careModel || '').toString();
      const ask = field === 'idealPatient'
        ? `Write 6 short, distinct "ideal patient" starter phrases (each 4-9 words, patient-facing, no period) that this PMHNP could use to describe who they help.`
        : `Write 6 short, distinct "what makes us different" starter phrases (each 3-8 words, no period) a PMHNP practice could highlight.`;
      const sys = `You generate concise, HIPAA-safe website intake suggestions for a psychiatric nurse practitioner. No outcome guarantees, no PHI, no medical claims, no markdown. Return ONLY valid JSON: { "suggestions": string[] } with exactly 6 items.`;
      const raw = await callLLM(sys, `${ask}\nContext — specialties: ${specialties}. Ages served: ${ages || 'not specified'}. Care model: ${careModel || 'not specified'}. City: ${city}.`);
      const parsed = parseJSON(raw) || {};
      const suggestions = Array.isArray(parsed?.suggestions)
        ? parsed.suggestions.map((s: string) => cleanText(s).replace(/[.;]+$/, '').trim()).filter(Boolean).slice(0, 6)
        : [];
      return NextResponse.json({ suggestions });
    }

    // ============ GENERATE (preview, no write) ============
    if (mode === 'generate') {
      // Block generation on junk/empty data — "garbage in" should be impossible.
      const v = validateProfile(user, p);
      if (!v.ok) {
        return NextResponse.json(
          { error: 'incomplete_profile', missing: v.missing, message: 'Please complete a few key details before generating your website.' },
          { status: 422 }
        );
      }

      const quick = body?.quickAnswers || {};
      // Full structured practice facts so generated copy reflects EVERYTHING the
      // NP recorded (ages, populations, delivery, hours, languages, fees), not
      // just name + city. Quick-start answers still win when the provider gave them.
      const facts = profileFactsForPrompt(user, p);
      const idealPatient = quick?.idealPatient || 'adults seeking compassionate psychiatric care';
      const differentiator = quick?.differentiator || 'a warm, personalized approach to mental health';
      const primaryGoal = quick?.primaryGoal || 'help patients book an appointment';
      // Default ages/care model straight from Practice Information when the wizard didn't ask.
      const agesServed = quick?.agesServed || facts.ageGroups.join(', ') || '';
      const careModel = quick?.careModel || facts.deliveryModel || ''; // telehealth / in-person / both
      const themeChoice = quick?.theme && THEME_COLORS[quick.theme] ? quick.theme : '';
      const toneChoice = quick?.tone || '';
      const includeReferring = !!quick?.includeReferringProviders;

      const systemPrompt = `You are an expert healthcare website copywriter and conversion designer for psychiatric mental health nurse practitioner (PMHNP) private practices. You produce a COMPLETE, publish-ready, high-converting website.

Rules (Premium Web 150K copy discipline):
- Patient-facing, warm, human, accessible. Write like a thoughtful clinician talking to one person, not a brochure. Plain language, grade 7-8, short sentences. Never clinical jargon, never fear-based language.
- No exclamation marks. No em-dashes or en-dashes. No rhetorical questions in headings.
- Banned words/phrases (do NOT use): unlock, unleash, embark, journey, elevate, empower, transformative, seamless, cutting-edge, holistic, robust, leverage, thrive, your best self, whole person, passionate about, dedicated to providing, comprehensive care, compassionate care, welcome to, safe space, take the first step, you deserve, in today's fast-paced world.
- Headline rhythm: heroTitle runs 3-9 words; service/section titles 8 words or fewer; ctaLabel is verb-first and 1-4 words. Never use the generic labels "Get Started" or "Learn More" — name the real action (e.g. "Schedule a consultation", "Request an appointment").
- SEO-optimized with natural local keywords (specialty + city).
- Include E-E-A-T trust signals; HIPAA-safe: NO outcome guarantees, NO superlatives ("best", "#1"), NO fake testimonials, NO PHI, NO medical claims, NO invented years/patients/percentages. The only numbers allowed are ones provided in the practice facts.
- Plain text only in every field — NO markdown, NO asterisks, NO HTML tags. Write clean sentences.
- Recommend ONE theme from: professional, calming, warm, modern, nature.
- Generate 3 service pages tied to the practice's specialties (or 4 if a referring-providers page is requested).
- CRITICAL: The provider told you WHO they help and WHAT makes them different. Treat these as the heart of the site. Reflect their ideal patient's specific concerns in the heroTitle, heroSubtitle, aboutContent, and FAQ. Turn each differentiator they listed into concrete benefit-driven copy (in whatToExpect, servicesList, or about) — speak to those exact points in the patient's own emotional language. Do NOT ignore or generically paraphrase them.

Return ONLY valid JSON (no markdown fences):
{
  "heroTitle": string (short, benefit-driven, warm; NOT the practice name),
  "heroSubtitle": string (1 sentence, who you help + where),
  "aboutContent": string (2-3 short plain-text paragraphs separated by \n\n; first person or practice voice),
  "servicesList": [{"name": string, "description": string (1 warm sentence)}] (4-6 items),
  "whatToExpect": [{"title": string, "description": string (1 sentence)}] (exactly 3 steps describing a patient's journey from first contact to ongoing care),
  "faqItems": [{"question": string, "answer": string}] (5 items, include insurance + first-visit + telehealth if relevant),
  "theme": one of professional|calming|warm|modern|nature,
  "tone": one of warm|professional|approachable,
  "ctaLabel": string (short booking CTA, e.g. "Schedule a Consultation"),
  "metaTitle": string (<=60 chars, includes specialty + city),
  "metaDescription": string (<=155 chars),
  "servicePages": [{"title": string, "heroHeadline": string, "content": string (2 short plain-text paragraphs), "seoTitle": string, "seoDescription": string}] (3, or 4 if a referring-providers page is requested)
}`;

      const userMsg = `Practice: ${practiceName}
Specialties: ${specialties}
City/Area: ${city}${zip ? ` (ZIP ${zip})` : ''}
Provider: ${user.firstName || ''} ${user.lastName || ''} (PMHNP)
Bio: ${p?.bio || 'Not set'}
Years experience: ${p?.yearsExperience || 'Not specified'}
Insurances: ${(p?.insurances || []).join(', ') || 'Major plans'}

Practice Information on file (use only what is stated; omit anything blank, never invent):
${[
        facts.tagline && `- Tagline: ${facts.tagline}`,
        facts.credentials && `- Credentials: ${facts.credentials}`,
        facts.education && `- Education: ${facts.education}`,
        facts.ageGroups.length && `- Ages served: ${facts.ageGroups.join(', ')}`,
        facts.populations.length && `- Populations: ${facts.populations.join(', ')}`,
        facts.deliveryModel && `- Delivery model: ${facts.deliveryModel}`,
        typeof facts.acceptingNewPatients === 'boolean' && `- Accepting new patients: ${facts.acceptingNewPatients ? 'yes' : 'not at this time'}`,
        facts.officeHours && `- Office hours: ${facts.officeHours}`,
        facts.languages.length && `- Languages: ${facts.languages.join(', ')}`,
        (facts.feeModel || facts.feeModels.length) && `- Fees: ${[facts.feeModel, ...facts.feeModels].filter(Boolean).join(', ')}`,
        facts.licenseStates.length && `- Licensed states: ${facts.licenseStates.join(', ')}`,
        (facts.streetAddress || facts.suite) && `- Address: ${[facts.streetAddress, facts.suite].filter(Boolean).join(', ')}`,
      ].filter(Boolean).join('\n') || '- No additional details on file'}

Provider's answers:
- Ideal patient: ${idealPatient}
- What makes them different: ${differentiator}
- Primary goal of the site: ${primaryGoal}${agesServed ? `\n- Ages served: ${agesServed}` : ''}${careModel ? `\n- Care model: ${careModel}` : ''}${themeChoice ? `\n- Preferred theme: ${themeChoice}` : ''}${toneChoice ? `\n- Preferred tone: ${toneChoice}` : ''}${includeReferring ? `\n\nIMPORTANT: Also include a 4th service page titled "For Referring Providers" written to fellow clinicians (psychiatrists, therapists, primary-care providers). Explain which conditions/ages you accept, your collaborative and communicative approach, typical availability, and exactly how to refer a patient. Return 4 service pages total.` : ''}`;

      const raw = await callLLM(systemPrompt, userMsg);
      const parsed = parseJSON(raw);
      if (!parsed) return NextResponse.json({ error: 'Generation failed. Please try again.' }, { status: 502 });

      const result = finalizeGenerated(parsed, {
        forcedTheme: themeChoice || undefined,
        fallbackTheme: 'professional',
        toneChoice: toneChoice || undefined,
        city,
        hasBooking: !!p?.bookingLink,
        maxServicePages: includeReferring ? 4 : 3,
      });

      return NextResponse.json({ generated: result, warnings: factualWarnings(result, p).map(issue => issue.message) });
    }

    // ============ PUBLISH (write settings + service pages) ============
    if (mode === 'publish') {
      const g = body?.generated;
      if (!g) return NextResponse.json({ error: 'Nothing to publish' }, { status: 400 });

      // Re-validate to be safe.
      const v = validateProfile(user, p);
      if (!v.ok) {
        return NextResponse.json(
          { error: 'incomplete_profile', missing: v.missing, message: 'Please complete a few key details before publishing.' },
          { status: 422 }
        );
      }

      const existing = await prisma.websiteSettings.findUnique({ where: { userId: user.id } });
      const publishingContent = { ...existing, ...g, siteArchitecture: existing?.siteArchitecture || buildWebsiteArchitecture(g, p || {}), seoTitle: g.metaTitle || existing?.seoTitle, seoDescription: g.metaDescription || existing?.seoDescription, contactEmail: user.email, contactPhone: p?.phone, bookingUrl: p?.bookingLink };
      const issues = websiteChecks(publishingContent, p);
      if (issues.some(issue => issue.severity === 'error')) return NextResponse.json({ error: 'Review the highlighted items before publishing.', issues }, { status: 422 });
      const slug = slugify(practiceName) + '-' + (user.id?.slice(0, 6) || 'site');
      const theme = g.theme || 'professional';

      const settings = await prisma.websiteSettings.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          slug,
          siteArchitecture: publishingContent.siteArchitecture,
          published: true,
          publishedContent: publicationSnapshot(publishingContent),
          publishedAt: new Date(),
          seoTitle: publishingContent.seoTitle,
          seoDescription: publishingContent.seoDescription,
          theme,
          tone: g.tone || 'warm',
          enabledSections: g.enabledSections || ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'insurance', 'faq', 'contact'],
          heroTitle: g.heroTitle ?? null,
          heroSubtitle: g.heroSubtitle ?? null,
          aboutContent: g.aboutContent ?? null,
          servicesList: g.servicesList ?? undefined,
          whatToExpect: g.whatToExpect ?? undefined,
          faqItems: g.faqItems ?? undefined,
          heroImageUrl: g.heroImageUrl || null,
          providerPhotoUrl: g.providerPhotoUrl || null,
          ctaLabel: g.ctaLabel ?? null,
          // Clear any legacy free-text services so stale markdown can never linger.
          servicesContent: (g.servicesList?.length ? null : (g.servicesContent ?? null)),
          contactEmail: user.email,
          contactPhone: p?.phone ?? null,
          primaryColor: g.primaryColor || THEME_COLORS[theme] || '#074469',
          bookingUrl: p?.bookingLink ?? null,
        },
        update: {
          siteArchitecture: publishingContent.siteArchitecture,
          published: true,
          publishedContent: publicationSnapshot(publishingContent),
          publishedAt: new Date(),
          seoTitle: publishingContent.seoTitle,
          seoDescription: publishingContent.seoDescription,
          theme,
          tone: g.tone || 'warm',
          enabledSections: g.enabledSections || ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'insurance', 'faq', 'contact'],
          heroTitle: g.heroTitle ?? undefined,
          heroSubtitle: g.heroSubtitle ?? undefined,
          aboutContent: g.aboutContent ?? undefined,
          servicesList: g.servicesList ?? undefined,
          whatToExpect: g.whatToExpect ?? undefined,
          faqItems: g.faqItems ?? undefined,
          heroImageUrl: g.heroImageUrl || null,
          providerPhotoUrl: g.providerPhotoUrl || null,
          ctaLabel: g.ctaLabel ?? undefined,
          // Clear any legacy free-text services so stale markdown can never linger.
          servicesContent: (g.servicesList?.length ? null : undefined),
          primaryColor: g.primaryColor || THEME_COLORS[theme] || '#074469',
        },
      });

      // Create service pages (skip duplicates by slug)
      const pages = Array.isArray(g.servicePages) ? g.servicePages : [];
      for (const sp of pages) {
        try {
          await prisma.servicePage.upsert({
            where: { websiteSettingsId_slug: { websiteSettingsId: settings.id, slug: sp.slug } },
            create: {
              websiteSettingsId: settings.id,
              title: sp.title,
              slug: sp.slug,
              heroHeadline: sp.heroHeadline || null,
              content: sp.content || null,
              seoTitle: sp.seoTitle || null,
              seoDescription: sp.seoDescription || null,
              sortOrder: sp.sortOrder ?? 0,
              published: true,
            },
            update: {
              title: sp.title,
              heroHeadline: sp.heroHeadline || null,
              content: sp.content || null,
              seoTitle: sp.seoTitle || null,
              seoDescription: sp.seoDescription || null,
            },
          });
        } catch (e) {
          console.error('Service page upsert failed:', e);
        }
      }

      await prisma.userMilestone.upsert({
        where: { userId_milestone: { userId: user.id, milestone: 'website_generated' } },
        create: { userId: user.id, milestone: 'website_generated' },
        update: {},
      });
      await recordEvent(user.id, ACTIVATION_EVENTS.WEBSITE_GENERATED, { mode: 'generate', slug: settings.slug });
      await recordEvent(user.id, ACTIVATION_EVENTS.WEBSITE_PUBLISHED, { slug: settings.slug, via: 'generate' });

      return NextResponse.json({ ok: true, slug: settings.slug, url: `/practice/${settings.slug}`, pagesCreated: pages.length });
    }

    // ============ REFINE (conversational edit of the preview, no write) ============
    if (mode === 'refine') {
      const g = body?.generated;
      const instruction = (body?.instruction || '').toString().trim().slice(0, 500);
      if (!g || !instruction) return NextResponse.json({ error: 'Nothing to refine' }, { status: 400 });

      const systemPrompt = `You are editing an existing PMHNP private-practice website. Apply ONLY the user's requested change and return the COMPLETE updated website as JSON in the same schema. Preserve everything the user did not ask to change.
Rules: plain text only in every field (NO markdown, NO asterisks, NO HTML tags), warm patient-facing tone, HIPAA-safe (no outcome guarantees, no fake testimonials, no PHI, no medical claims).
Return ONLY valid JSON (no fences):
{
  "heroTitle": string,
  "heroSubtitle": string,
  "aboutContent": string (plain-text paragraphs separated by \n\n),
  "servicesList": [{"name": string, "description": string}],
  "whatToExpect": [{"title": string, "description": string}] (3),
  "faqItems": [{"question": string, "answer": string}],
  "ctaLabel": string,
  "metaTitle": string,
  "metaDescription": string,
  "theme": one of professional|calming|warm|modern|nature,
  "tone": one of warm|professional|approachable,
  "servicePages": [{"title": string, "heroHeadline": string, "content": string, "seoTitle": string, "seoDescription": string}]
}`;

      const current = {
        heroTitle: g.heroTitle,
        heroSubtitle: g.heroSubtitle,
        aboutContent: g.aboutContent,
        servicesList: g.servicesList,
        whatToExpect: g.whatToExpect,
        faqItems: g.faqItems,
        ctaLabel: g.ctaLabel,
        metaTitle: g.metaTitle,
        metaDescription: g.metaDescription,
        theme: g.theme,
        tone: g.tone,
        servicePages: (Array.isArray(g.servicePages) ? g.servicePages : []).map((sp: any) => ({
          title: sp?.title,
          heroHeadline: sp?.heroHeadline,
          content: sp?.content,
          seoTitle: sp?.seoTitle,
          seoDescription: sp?.seoDescription,
        })),
      };

      const userMsg = `Current website JSON:\n${JSON.stringify(current)}\n\nRequested change: ${instruction}\n\nReturn the full updated JSON with the change applied.`;

      const raw = await callLLM(systemPrompt, userMsg);
      const parsed = parseJSON(raw);
      if (!parsed) return NextResponse.json({ error: 'Could not apply that change. Please try rephrasing.' }, { status: 502 });

      const result = finalizeGenerated(parsed, {
        fallbackTheme: g.theme || 'professional',
        city: g.city || city,
        hasBooking: !!p?.bookingLink,
        maxServicePages: Math.max(3, Array.isArray(g.servicePages) ? g.servicePages.length : 3),
      });

      return NextResponse.json({ generated: result, warnings: factualWarnings(result, p).map(issue => issue.message) });
    }

    return NextResponse.json({ error: 'Unknown mode' }, { status: 400 });
  } catch (error: any) {
    console.error('website-generate error:', error);
    return NextResponse.json({ error: error?.message || 'Internal error' }, { status: 500 });
  }
}
