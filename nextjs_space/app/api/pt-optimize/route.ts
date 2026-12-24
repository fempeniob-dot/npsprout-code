export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// ---- Profile strength (deterministic, mirrors results-summary) ----
function computeStrength(profile: any, milestones: Set<string>): number {
  if (!profile) return 0;
  let score = 0;
  const fieldChecks: [boolean, number][] = [
    [!!profile.practiceName, 6],
    [(profile.specialties || []).length > 0, 8],
    [!!profile.zipCode, 6],
    [(profile.states || []).length > 0, 5],
    [(profile.insurances || []).length > 0, 6],
    [!!profile.bio && profile.bio.length > 80, 10],
    [!!profile.tagline, 4],
    [!!profile.phone, 3],
    [!!profile.website, 4],
    [(profile.topSpecialties || []).length >= 3, 4],
    [!!profile.listingArea1Zip || !!profile.listingArea2Zip, 4],
    [profile.hasHeadshot, 5],
    [profile.hasVideo, 5],
  ];
  for (const [ok, pts] of fieldChecks) if (ok) score += pts;
  const milestoneChecks: [string, number][] = [
    ['first_bio_generated', 8],
    ['pt_profile_optimized', 10],
    ['website_published', 10],
    ['first_gbp_post', 6],
    ['first_referral_added', 6],
  ];
  for (const [key, pts] of milestoneChecks) if (milestones.has(key)) score += pts;
  return Math.min(100, Math.round(score));
}

function buildProfileContext(user: any) {
  const p = user?.practiceProfile;
  if (!p) return 'No practice profile set up yet. Use general PMHNP defaults.';
  return `
Practitioner: ${user?.name || user?.firstName || 'PMHNP Practitioner'}
Practice Name: ${p?.practiceName || 'My Practice'}
Specialties: ${(p?.specialties || []).join(', ') || 'General psychiatry'}
Top Specialties (to feature): ${(p?.topSpecialties || []).join(', ') || 'Not set'}
States/Locations: ${(p?.states || []).join(', ') || 'Not specified'}
Service Cities: ${(p?.serviceCities || []).join(', ') || 'Not specified'}
Insurance Plans: ${(p?.insurances || []).join(', ') || 'Major insurances accepted'}
Years Experience: ${p?.yearsExperience || 'Not specified'}
Education: ${p?.education || 'Not specified'}
Certifications: ${(p?.certifications || []).join(', ') || 'PMHNP-BC'}
Bio: ${p?.bio || 'Not set'}
Tagline: ${p?.tagline || 'Not set'}
Office ZIP: ${p?.zipCode || p?.officeZip || 'Not set'}
`.trim();
}

async function callLLM(systemPrompt: string, userPrompt: string, maxTokens = 2500): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');
  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.6,
      max_tokens: maxTokens,
    }),
  });
  if (!res.ok) throw new Error(`LLM API error: ${await res.text()}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function parseJSON(text: string): any {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  const s = m ? m[1].trim() : text.trim();
  try { return JSON.parse(s); } catch { return null; }
}

// Keep only fields we DON'T already have on the profile, so enrichment never
// overwrites data the practitioner already gave us. Returns null if nothing new.
// Canonical, multi-select fee/payment options (practices routinely combine several).
const FEE_OPTIONS = [
  'In-network with insurance',
  'Out-of-network',
  'Sliding scale available',
  'Self-pay / private pay',
  'Free initial consult',
];

function sanitizeExtracted(raw: any, profile: any): any | null {
  const out: Record<string, any> = {};
  const cleanArr = (v: any) =>
    Array.isArray(v) ? Array.from(new Set(v.map((x) => String(x).trim()).filter(Boolean))).slice(0, 12) : [];

  if (!(profile?.insurances?.length) ) {
    const ins = cleanArr(raw.insurances);
    if (ins.length) out.insurances = ins;
  }
  // feeModels is multi-select; only surface if the profile has none yet.
  if (!(profile?.feeModels?.length)) {
    const rawFees = Array.isArray(raw.feeModels)
      ? raw.feeModels
      : (typeof raw.feeModel === 'string' ? [raw.feeModel] : []);
    const fees = Array.from(new Set(
      rawFees.map((f: any) => String(f).trim()).filter((f: string) => FEE_OPTIONS.includes(f)),
    ));
    if (fees.length) out.feeModels = fees;
  }
  if (!(typeof profile?.yearsExperience === 'number' && profile.yearsExperience > 0)) {
    const n = parseInt(String(raw.yearsExperience), 10);
    if (!Number.isNaN(n) && n > 0 && n < 80) out.yearsExperience = n;
  }
  if (!profile?.education && typeof raw.education === 'string' && raw.education.trim()) {
    out.education = raw.education.trim().slice(0, 200);
  }
  if (!(profile?.certifications?.length)) {
    const certs = cleanArr(raw.certifications);
    if (certs.length) out.certifications = certs;
  }
  const langs = cleanArr(raw.languages).filter((l: string) => l.toLowerCase() !== 'english');
  if (langs.length) out.languages = langs; // informational only (no dedicated column)

  return Object.keys(out).length ? out : null;
}

function clamp(s: string, max: number) {
  if (!s) return '';
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max - 40 ? cut.slice(0, lastSpace) : cut).trim();
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const mode = body?.mode || 'generate';

    // ============= APPLY ZIP PLAN + STARRED SPECIALTIES =============
    if (mode === 'apply') {
      const data: Record<string, any> = {};
      if (body?.officeZip !== undefined) data.officeZip = body.officeZip || null;
      if (body?.listingArea1Zip !== undefined) data.listingArea1Zip = body.listingArea1Zip || null;
      if (body?.listingArea2Zip !== undefined) data.listingArea2Zip = body.listingArea2Zip || null;
      if (Array.isArray(body?.topSpecialties)) data.topSpecialties = body.topSpecialties.slice(0, 3);
      if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: 'Nothing to apply' }, { status: 400 });
      }
      await prisma.practiceProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...data },
        update: data,
      });
      const milestoneRows = await prisma.userMilestone.findMany({
        where: { userId: user.id }, select: { milestone: true },
      });
      const fresh = await prisma.practiceProfile.findUnique({ where: { userId: user.id } });
      const strength = computeStrength(fresh, new Set(milestoneRows.map((m) => m.milestone)));
      return NextResponse.json({ success: true, profileStrength: strength });
    }

    // ============= REGENERATE ONE SECTION (with user feedback) =============
    if (mode === 'regenerate') {
      const section = String(body?.section || '');
      const feedback = String(body?.feedback || '').slice(0, 300);
      const current = String(body?.current || '').slice(0, 1400);
      const limits: Record<string, number> = { headline: 100, whatIHelp: 640, myApproach: 360, aboutMe: 360 };
      const labels: Record<string, string> = {
        headline: 'the PT profile headline (max 100 characters)',
        whatIHelp: 'the "What can I help you with?" box (max 640 characters, lead with client pain, name specific conditions)',
        myApproach: 'the "What\'s my approach?" box (max 360 characters, warm plain-language description of how you work)',
        aboutMe: 'the "About me" box (max 360 characters, brief trust + credentials + populations served)',
      };
      if (!limits[section]) return NextResponse.json({ error: 'invalid_section' }, { status: 400 });
      const ctx = buildProfileContext(user);
      const sys = `You are a Psychology Today profile copy expert for PMHNPs. Rewrite ONE section only, honoring its exact character limit. Sound human, warm, approachable, first person — never clinical or robotic. Use the practitioner's real specialties, populations, and location. Return STRICT JSON only: {"text": string${section === 'headline' ? ', "alternates": [string, string]' : ''}}.`;
      const usr = `Practitioner profile:\n${ctx}\n\nRewrite ${labels[section]}.\nCurrent version:\n"""${current || '(none yet)'}"""\n\nRequested change from the practitioner: ${feedback || 'Improve clarity, warmth, and search appeal while keeping it accurate.'}\n\nReturn the improved section within its character limit.`;
      let rParsed: any = null;
      try { rParsed = parseJSON(await callLLM(sys, usr, 900)); } catch (e) { console.error('pt-optimize regenerate error:', e); }
      if (!rParsed?.text) return NextResponse.json({ error: 'generation_failed' }, { status: 502 });
      return NextResponse.json({
        text: clamp(String(rParsed.text), limits[section]),
        alternates: section === 'headline' && Array.isArray(rParsed.alternates) ? rParsed.alternates.slice(0, 2) : [],
      });
    }

    // ============= EXTRACT ONLY (pre-fill gaps from a pasted profile, no rewrite) =============
    // Lightweight path used by the "paste to auto-fill" flow in the profile gap card.
    // Returns ONLY facts we don't already have, so it never overwrites existing data.
    if (mode === 'extract') {
      const p = body?.pastedProfile && typeof body.pastedProfile === 'object' ? body.pastedProfile : null;
      const anyText = !!p && [p.headline, p.whatIHelp, p.myApproach, p.aboutMe]
        .some((v: any) => v && String(v).trim());
      if (!anyText) return NextResponse.json({ error: 'nothing_pasted' }, { status: 400 });
      const profile = user.practiceProfile;
      const sys = `You extract structured facts from a Psychology Today profile a practitioner pasted. Return STRICT JSON only: {"extractedProfile": { ... }}. Only include a key when the fact is EXPLICITLY stated in the pasted text — OMIT the key entirely otherwise. Never guess or fabricate. Shape: { "insurances": string[] (insurance panel/plan names listed, e.g. "Aetna", "Blue Cross"), "feeModels": string[] (zero or more of EXACTLY these, matching what they describe: ${FEE_OPTIONS.map((f) => `"${f}"`).join(', ')}), "yearsExperience": number (only if a specific number of years is stated), "education": string (degree(s)/school if stated), "certifications": string[] (credentials/licenses/certified modalities, e.g. "LICSW", "EMDR Certified", "PMHNP-BC"), "languages": string[] (session languages other than English unless English is explicitly stated) }.`;
      const usr = `PASTED PROFILE TEXT:\nHEADLINE: ${String(p.headline || '(blank)').slice(0, 400)}\n"What can I help you with?": ${String(p.whatIHelp || '(blank)').slice(0, 4000)}\n"What's my approach?": ${String(p.myApproach || '(blank)').slice(0, 800)}\n"About me": ${String(p.aboutMe || '(blank)').slice(0, 800)}\n\nExtract the facts explicitly present above.`;
      let eParsed: any = null;
      try { eParsed = parseJSON(await callLLM(sys, usr, 1200)); } catch (e) { console.error('pt-optimize extract error:', e); }
      const extracted = eParsed?.extractedProfile && typeof eParsed.extractedProfile === 'object'
        ? sanitizeExtracted(eParsed.extractedProfile, profile) : null;
      return NextResponse.json({ extractedProfile: extracted });
    }

    // ============= GENERATE (one LLM call) =============
    const profile = user.practiceProfile;
    const milestoneRows = await prisma.userMilestone.findMany({
      where: { userId: user.id }, select: { milestone: true },
    });
    const milestones = new Set(milestoneRows.map((m) => m.milestone));
    const strengthBefore = computeStrength(profile, milestones);

    const profileCtx = buildProfileContext(user);

    // Optional: user pasted their CURRENT live PT profile for a before→after gap analysis.
    const pasted = body?.pastedProfile && typeof body.pastedProfile === 'object' ? body.pastedProfile : null;
    const hasPasted = !!pasted && [pasted.headline, pasted.whatIHelp, pasted.myApproach, pasted.aboutMe]
      .some((v: any) => v && String(v).trim());

    const systemPrompt = `You are the top Psychology Today profile optimization expert for Psychiatric Mental Health Nurse Practitioners (PMHNPs). In ONE pass, rewrite a practitioner's entire PT directory profile so it ranks higher in directory search and converts more therapy-seekers into booked inquiries.

HARD Psychology Today rules you MUST follow:
- "What can I help you with?" (whatIHelp): MAX 640 characters. Lead with the client's pain and lived experience (Pain-Agitate-Solution), NOT credentials. Name specific conditions ("generalized anxiety disorder", "postpartum depression") not vague terms.
- "What's my approach?" (myApproach): MAX 360 characters. Warm, plain-language description of how you work and what a first session feels like.
- "About me" (aboutMe): MAX 360 characters. Brief trust + credentials + populations served.
- The FIRST ~270 characters of whatIHelp appear in the search-results preview — front-load the most compelling, searchable hook there.
- Sound human, warm, and approachable — never clinical or robotic. Write in first person.
- Use the practitioner's real specialties, populations, and location.

Return STRICT JSON ONLY (no commentary) in exactly this shape:
{
  "headline": string,                       // primary recommended headline
  "headlineAlternates": [string, string],   // 2 alternates
  "whatIHelp": string,                       // <=640 chars
  "myApproach": string,                      // <=360 chars
  "aboutMe": string,                         // <=360 chars
  "searchPreview": string,                   // first ~270 chars hook as it appears in search
  "recommendedSpecialtiesToStar": [{ "specialty": string, "why": string }],  // top 3
  "zipPlan": { "officeZip": string, "listingZips": [string, string], "rationale": string },
  "checklist": [{ "item": string, "done": boolean, "impact": "high"|"medium"|"low" }]
}${hasPasted ? `

BECAUSE the practitioner pasted their CURRENT live profile, ALSO include a "gapAnalysis" field: an array of up to 4 objects, one per section, shaped { "section": "headline"|"whatIHelp"|"myApproach"|"aboutMe", "before": string (their current text trimmed, or "" if they left it blank), "whatChanged": string (one sentence on what you improved), "why": string (one encouraging sentence on how it helps them get found and booked) }. Use a warm, constructive coaching tone — affirm what already works, frame gaps as easy wins, never harsh. Never invent facts not supported by their profile data.

ALSO include an "extractedProfile" field: an object capturing any of these facts that are EXPLICITLY stated in their pasted profile text, so we can fill gaps in our records. Only include a key when you clearly find it — OMIT the key entirely otherwise. Never guess or fabricate. Shape: { "insurances": string[] (insurance panel/plan names they list, e.g. "Aetna", "Blue Cross"), "feeModels": string[] (zero or more of EXACTLY these, matching what they describe: "In-network with insurance", "Out-of-network", "Sliding scale available", "Self-pay / private pay", "Free initial consult"), "yearsExperience": number (only if a specific number of years is stated), "education": string (degree(s)/school if stated), "certifications": string[] (credentials, licenses, or certified modalities they mention, e.g. "LICSW", "EMDR Certified", "PMHNP-BC"), "languages": string[] (languages they say they offer sessions in, other than English unless explicitly stated) }.` : ''}`;

    const pastedBlock = hasPasted ? `\n\nThe practitioner PASTED their CURRENT live Psychology Today profile — analyze it against your rewrite for the gapAnalysis:\nCURRENT HEADLINE: ${String(pasted.headline || '(blank)').slice(0, 300)}\nCURRENT "What can I help you with?": ${String(pasted.whatIHelp || '(blank)').slice(0, 1000)}\nCURRENT "What's my approach?": ${String(pasted.myApproach || '(blank)').slice(0, 600)}\nCURRENT "About me": ${String(pasted.aboutMe || '(blank)').slice(0, 600)}` : '';

    const userMsg = `Practitioner profile:\n${profileCtx}\n\nMissing assets — headshot uploaded: ${profile?.hasHeadshot ? 'yes' : 'no'}; intro video: ${profile?.hasVideo ? 'yes' : 'no'}; website: ${profile?.website ? 'yes' : 'no'}.${pastedBlock}\n\nProduce the optimized profile now. For the checklist, include profile-completeness items (professional headshot, intro video, 3 starred specialties, complete narrative boxes, accurate ZIP/locations) and mark done=true for ones already present.`;

    let parsed: any = null;
    try {
      const raw = await callLLM(systemPrompt, userMsg, hasPasted ? 3200 : 2500);
      parsed = parseJSON(raw);
    } catch (e) {
      console.error('pt-optimize LLM error:', e);
    }
    if (!parsed) {
      return NextResponse.json({ error: 'generation_failed' }, { status: 502 });
    }

    // Enforce char limits server-side as a safety net
    const whatIHelp = clamp(String(parsed.whatIHelp || ''), 640);
    const myApproach = clamp(String(parsed.myApproach || ''), 360);
    const aboutMe = clamp(String(parsed.aboutMe || ''), 360);
    const searchPreview = String(parsed.searchPreview || whatIHelp.slice(0, 270));

    // Mark milestone — profile has now been optimized
    try {
      await prisma.userMilestone.upsert({
        where: { userId_milestone: { userId: user.id, milestone: 'pt_profile_optimized' } },
        create: { userId: user.id, milestone: 'pt_profile_optimized' },
        update: {},
      });
    } catch {}

    // Strength after assumes the narrative boxes + 3 starred specialties get applied
    const projectedMilestones = new Set(milestones);
    projectedMilestones.add('pt_profile_optimized');
    const projectedProfile = {
      ...profile,
      bio: whatIHelp,
      tagline: parsed.headline || profile?.tagline,
      topSpecialties: (parsed.recommendedSpecialtiesToStar || []).slice(0, 3).map((s: any) => s.specialty),
    };
    const strengthAfter = computeStrength(projectedProfile, projectedMilestones);

    return NextResponse.json({
      headline: parsed.headline || '',
      headlineAlternates: Array.isArray(parsed.headlineAlternates) ? parsed.headlineAlternates.slice(0, 2) : [],
      whatIHelp,
      myApproach,
      aboutMe,
      searchPreview,
      recommendedSpecialtiesToStar: Array.isArray(parsed.recommendedSpecialtiesToStar)
        ? parsed.recommendedSpecialtiesToStar.slice(0, 3) : [],
      gapAnalysis: hasPasted && Array.isArray(parsed.gapAnalysis) ? parsed.gapAnalysis.slice(0, 4) : [],
      extractedProfile: hasPasted && parsed.extractedProfile && typeof parsed.extractedProfile === 'object'
        ? sanitizeExtracted(parsed.extractedProfile, profile) : null,
      zipPlan: parsed.zipPlan || { officeZip: profile?.zipCode || '', listingZips: ['', ''], rationale: '' },
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      profileStrengthBefore: strengthBefore,
      profileStrengthAfter: Math.max(strengthAfter, strengthBefore),
    });
  } catch (error) {
    console.error('pt-optimize error:', error);
    return NextResponse.json({ error: 'Failed to optimize profile' }, { status: 500 });
  }
}
