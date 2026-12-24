// Smart Rotation AI layer (Phases 1–2).
// The demand score and promote/retire rules stay deterministic. The model only
// INTERPRETS the engine's numbers (plain-English "why" cards) and DRAFTS localized
// copy for the test area. Every figure it may quote is passed in; it is told to
// invent nothing.

import { z } from 'zod';
import { generateStructured } from '@/lib/ai/structured';
import { loadSmartZipData } from '@/lib/gap-finder/smart-zip-data';
import { buildSmartZipPlan, type SmartZip, type SmartZipPlan } from '@/lib/gap-finder/smart-zip';
import type { TrendFacts } from '@/lib/advanced/rotation-live';

const MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODEL = 'gpt-5.4-mini';

export interface RotationAiProfile {
  zip: string;
  licensedStates: string[];
  visitMode: 'office' | 'telehealth' | 'both';
  practiceName?: string;
  specialties?: string[];
  insurances?: string[];
  acceptsInsurance?: boolean;
}

export interface RotationAiDecision {
  outcome: string;
  headline: string;
  reason: string;
  confidence: string;
  cycle: number;
  anchor: { views: number; clicks: number; inquiries: number; days: number };
  test?: { views: number; clicks: number; inquiries: number; days: number };
}

const explainSchema = z.object({
  anchor: z.string().min(20).max(420),
  test: z.string().min(20).max(420),
  expectation: z.string().min(20).max(360),
  decision: z.string().max(420).optional(),
});
export type RotationExplanation = z.infer<typeof explainSchema>;

const copySchema = z.object({
  serviceAreaLine: z.string().min(10).max(160),
  directoryBlurb: z.string().min(80).max(600),
  adBlurb: z.string().min(30).max(220),
});
export type RotationCopy = z.infer<typeof copySchema>;

async function plan(profile: RotationAiProfile): Promise<SmartZipPlan> {
  return buildSmartZipPlan(await loadSmartZipData(), {
    zip: profile.zip,
    licensedStates: profile.licensedStates,
    offersTelehealth: profile.visitMode !== 'office',
    inPersonRadiusMi: 30,
    practiceName: profile.practiceName,
    acceptsInsurance: profile.acceptsInsurance ?? true,
  });
}

function fmtZip(z: SmartZip | undefined, zip: string, national: SmartZipPlan['data']['nationalAverages']): string {
  if (!z) return `ZIP ${zip}: not in the engine's candidate list (no county facts available — say so plainly).`;
  const perRx = z.countyPmhnp > 0 ? Math.round(z.distressedAdultsEst / z.countyPmhnp) : null;
  return [
    `ZIP ${z.zip} (${z.city}, ${z.countyName} County, ${z.state})`,
    `- demand score: ${Math.round(z.opportunity)} of 100 (percentile of counties by need vs prescriber supply)`,
    `- tier: ${z.tier}; tags: ${z.tags.join(', ') || 'none'}; engine priority ${z.priority}`,
    `- distance from practice: ${Number.isFinite(z.distanceMi) ? `${z.distanceMi} mi` : 'n/a (telehealth-only)'}`,
    `- estimated distressed adults in county: ${Math.round(z.distressedAdultsEst).toLocaleString('en-US')}`,
    `- psychiatric NPs in county: ${z.countyPmhnp}${perRx != null ? ` (≈${perRx.toLocaleString('en-US')} distressed adults per NP vs ${Math.round(national.distressed_per_prescriber).toLocaleString('en-US')} national)` : ' (none listed)'}`,
    `- uninsured share: ${z.uninsured}%`,
    `- NP practice authority in state: ${z.practiceAuthority}`,
    `- referral score: ${Math.round(z.referral)} of 100`,
  ].join('\n');
}

const RULES = `Scoring rules you may reference (do not restate as a formula):
- Demand score = county percentile of distressed adults per prescriber (CDC PLACES 2025 need vs CMS NPI June 2025 supply). 100 = largest gap in the country, 50 = average. Every ZIP in a county shares the score.
- Ranking also weighs reach (distance decays; telehealth = flat 0.6), pay (0.8 if low-pay county and insurance-only), and county size.
- Tags: open_market = no psychiatric NPs in county; referral_hub = many therapists, few prescribers; crowded = prescribers ≥1.5× national rate; low_pay = high uninsured share.
- Cycle rules: a test area needs ≥12 clicks to be judged; promoted when its inquiry rate is ≥1.3× the anchor's with ≥2 inquiries; retired at ≤0.7× (or zero inquiries with weak clicks); otherwise extended once.`;

const SYSTEM = `You explain a mental-health practice's directory service-area rotation to the practice owner.
Rules: use ONLY the facts and numbers given. Never invent statistics, search volumes, competitor names or outcomes. If a fact is missing, say it is not available. Plain English, warm but direct, second person ("you"). No headings, no bullet lists, no markdown. Do not mention data vendors by name other than CDC and CMS.`;

export async function explainRotation(
  profile: RotationAiProfile,
  anchorZip: string,
  testZip: string,
  decision?: RotationAiDecision | null,
): Promise<{ explanation: RotationExplanation; model: string }> {
  const p = await plan(profile);
  const byZip = new Map(p.smartZips.map((z) => [z.zip, z]));
  const home = p.homeMarket;
  const user = [
    `Practice: ${profile.practiceName || 'the practice'}; visit mode: ${profile.visitMode}; licensed in ${profile.licensedStates.join(', ')}.`,
    profile.specialties?.length ? `Specialties: ${profile.specialties.join(', ')}.` : '',
    home ? `Home market: ${home.county} County, demand score ${Math.round(home.opportunityScore)}, ${home.pmhnpsInCounty} psychiatric NPs, ${Math.round(home.distressedPerPrescriber).toLocaleString('en-US')} distressed adults per prescriber (${home.vsUsAverage >= 0 ? '+' : ''}${Math.round(home.vsUsAverage)}% vs US average).` : '',
    '',
    'AREA 1 (anchor — the proven area that only changes when a test clearly beats it):',
    fmtZip(byZip.get(anchorZip), anchorZip, p.data.nationalAverages),
    '',
    'AREA 2 (test — the one slot that changes each cycle):',
    fmtZip(byZip.get(testZip), testZip, p.data.nationalAverages),
    '',
    decision
      ? `CYCLE ${decision.cycle} RESULT (from real tracked-link counts): outcome=${decision.outcome}, confidence=${decision.confidence}. Engine headline: "${decision.headline}" Engine reason: "${decision.reason}". Anchor: ${decision.anchor.views} views, ${decision.anchor.clicks} clicks, ${decision.anchor.inquiries} inquiries over ${decision.anchor.days} days.${decision.test ? ` Test: ${decision.test.views} views, ${decision.test.clicks} clicks, ${decision.test.inquiries} inquiries over ${decision.test.days} days.` : ''}`
      : 'No cycle result yet.',
    '',
    RULES,
    '',
    'Write: "anchor" (2–3 sentences: what its score means and why it holds the anchor slot), "test" (2–3 sentences: why the engine picked it — the need/supply gap, reach, pay or size trade-offs), "expectation" (1–2 sentences: what the owner should realistically expect from this cycle and what would count as a win under the cycle rules).' +
      (decision ? ' Also write "decision" (2–3 sentences: what the numbers showed, why the rule reached this outcome, and what happens next).' : ' Omit "decision".'),
  ].filter((l) => l !== undefined).join('\n');

  try {
    const r = await generateStructured(explainSchema, SYSTEM, user, { model: MODEL, temperature: 0.2, maxTokens: 900, label: 'rotation-explain' });
    return { explanation: r.data, model: r.model };
  } catch {
    const r = await generateStructured(explainSchema, SYSTEM, user, { model: FALLBACK_MODEL, temperature: 0.2, maxTokens: 900, label: 'rotation-explain-fallback' });
    return { explanation: r.data, model: r.model };
  }
}

const COPY_SYSTEM = `You write directory-listing copy for a psychiatric nurse practitioner practice. Use ONLY the facts given; never invent credentials, services, insurance names, wait times or statistics. No clinical promises or guarantees. Plain, specific, human. No markdown, no emojis, no exclamation marks.`;

export async function draftRotationCopy(profile: RotationAiProfile, testZip: string): Promise<{ copy: RotationCopy; model: string }> {
  const p = await plan(profile);
  const z = p.smartZips.find((x) => x.zip === testZip);
  const area = z ? `${z.city}, ${z.countyName} County, ${z.state}` : `ZIP ${testZip}`;
  const user = [
    `Practice name: ${profile.practiceName || 'the practice'}. Visit mode: ${profile.visitMode}.`,
    profile.specialties?.length ? `Specialties: ${profile.specialties.join(', ')}.` : 'Specialties: not provided (write generally about psychiatric care and medication management).',
    profile.insurances?.length ? `Insurance accepted: ${profile.insurances.join(', ')}.` : (profile.acceptsInsurance === false ? 'Private pay only.' : 'Insurance details: not provided (do not name any).'),
    '',
    `Test service area: ${area}.`,
    z ? fmtZip(z, testZip, p.data.nationalAverages) : 'No county facts available for this ZIP.',
    z && z.tier === 'telehealth' ? 'This area is served by telehealth only (too far to drive).' : '',
    '',
    'Write: "serviceAreaLine" (one line for the directory service-area field, e.g. "Now accepting patients in <town> and nearby <county> County"), "directoryBlurb" (2–4 sentences for the listing: who you help, that you now serve this area, how to reach you — telehealth or in person — in the practice\'s voice; mention the need gap only in gentle terms such as "few psychiatric prescribers nearby", never numbers), "adBlurb" (one or two short sentences, under 220 characters, usable as a search-ad description).',
  ].join('\n');
  try {
    const r = await generateStructured(copySchema, COPY_SYSTEM, user, { model: MODEL, temperature: 0.4, maxTokens: 700, label: 'rotation-copy' });
    return { copy: r.data, model: r.model };
  } catch {
    const r = await generateStructured(copySchema, COPY_SYSTEM, user, { model: FALLBACK_MODEL, temperature: 0.4, maxTokens: 700, label: 'rotation-copy-fallback' });
    return { copy: r.data, model: r.model };
  }
}

// ---------------------------------------------------------------- Phase 3: tie-breaker
const rankSchema = z.object({
  pick: z.string().regex(/^\d{5}$/),
  summary: z.string().min(20).max(300),
  ranking: z.array(z.object({ zip: z.string().regex(/^\d{5}$/), why: z.string().min(10).max(220) })).min(1).max(5),
});
export interface RotationRanking { pick: string; summary: string; ranking: { zip: string; why: string }[]; enginePick: string; usedFallback: boolean; }

const RANK_SYSTEM = `You help a mental-health practice choose which ONE service area to test next on its directory listings.
You are given a shortlist that a deterministic engine already approved (licensed state, in range, enough need). Your job is only to ORDER that shortlist for THIS practice using fit: specialties vs. the area's need profile, telehealth vs. drive distance, insurance mix vs. uninsured share, size of the population, and whether an area was already tried.
Rules: choose only from the shortlist. Use ONLY the facts given; invent nothing. Prefer the engine's first choice unless a concrete fact about the practice makes another area a clearly better fit, and say which fact. Plain English, second person, no markdown.`;

export async function rankShortlist(profile: RotationAiProfile, shortlist: string[], triedSimilar: string[] = []): Promise<{ ranking: RotationRanking; model: string }> {
  const p = await plan(profile);
  const byZip = new Map(p.smartZips.map((z) => [z.zip, z]));
  const valid = shortlist.filter((z, i) => shortlist.indexOf(z) === i && byZip.has(z)).slice(0, 5);
  const enginePick = valid[0] ?? shortlist[0] ?? '';
  const fallback = (): RotationRanking => ({
    pick: enginePick,
    summary: 'The engine order was kept: no practice fact changed the ranking.',
    ranking: valid.map((z, i) => ({ zip: z, why: i === 0 ? 'Highest demand score in the shortlist.' : 'Engine order.' })),
    enginePick,
    usedFallback: true,
  });
  if (valid.length < 2) return { ranking: fallback(), model: 'none' };

  const user = [
    `Practice: ${profile.practiceName || 'the practice'}; visit mode: ${profile.visitMode}; licensed in ${profile.licensedStates.join(', ')}.`,
    profile.specialties?.length ? `Specialties: ${profile.specialties.join(', ')}.` : 'Specialties: not provided.',
    profile.insurances?.length ? `Insurance accepted: ${profile.insurances.join(', ')}.` : (profile.acceptsInsurance === false ? 'Private pay only.' : 'Insurance: not provided.'),
    '',
    `SHORTLIST in engine order (first = engine's pick):`,
    ...valid.map((z, i) => `${i + 1}. ${fmtZip(byZip.get(z), z, p.data.nationalAverages)}${triedSimilar.includes(z) ? '\n- already tried a similar area before (ranks lower unless strong reason)' : ''}`),
    '',
    RULES,
    '',
    'Return "pick" (one ZIP from the shortlist), "summary" (1–2 sentences: why this one for this practice, naming the practice fact that decided it, or that the engine order stands), and "ranking" (every shortlist ZIP, best first, each with one short "why").',
  ].join('\n');

  const run = async (model: string) => generateStructured(rankSchema, RANK_SYSTEM, user, { model, temperature: 0.2, maxTokens: 800, label: 'rotation-rank' });
  let r;
  try { r = await run(MODEL); } catch { r = await run(FALLBACK_MODEL); }
  const allowed = new Set(valid);
  const ranking = r.data.ranking.filter((x, i, arr) => allowed.has(x.zip) && arr.findIndex((y) => y.zip === x.zip) === i);
  for (const z of valid) if (!ranking.some((x) => x.zip === z)) ranking.push({ zip: z, why: 'Engine order.' });
  const pick = allowed.has(r.data.pick) ? r.data.pick : enginePick;
  return { ranking: { pick, summary: r.data.summary, ranking, enginePick, usedFallback: false }, model: r.model };
}

// ---------------------------------------------------------------- Phase 4: trend nudges (live mode only)

const trendSchema = z.object({
  headline: z.string().min(10).max(120),
  nudge: z.string().min(30).max(500),
  action: z.string().min(10).max(220),
});
export interface RotationTrendNudge { headline: string; nudge: string; action: string; leaning: TrendFacts['leaning']; model: string }

const TREND_SYSTEM = `You write a short mid-cycle check-in for a mental-health practice that is testing a new service area (Area 2, the test) against its proven area (Area 1, the anchor) on directory listings.
You are given real tracked numbers computed by a deterministic engine: clicks and member-logged inquiries per area, the last-7 vs prior-7-day click pace, days since the last click, the projected clicks by the end of the cycle, the minimum clicks the engine needs to compare fairly, and the engine's current leaning.
Rules: use ONLY these numbers; invent nothing and quote them exactly. Never promise an outcome; the engine decides at the end of the cycle. Call out when a slot has no clicks for a week or more (a listing may not be live). Keep it calm and concrete. Plain English, second person, no markdown.
headline: one line (max 120 chars). nudge: 2-4 sentences reading the trend. action: one concrete thing to do this week, or "Nothing to do this week — keep collecting data." when things are on track.`;

export async function trendNudge(facts: TrendFacts, anchorLabel?: string, testLabel?: string): Promise<RotationTrendNudge> {
  const slot = (t: TrendFacts['anchor'], label?: string) =>
    `${t.zip}${label ? ` (${label})` : ''}: ${t.clicks} clicks, ${t.inquiries} inquiries; last 7 days ${t.clicksLast7} clicks vs ${t.clicksPrior7} the 7 days before; ${t.daysSinceLastClick === null ? 'no clicks yet' : `last click ${t.daysSinceLastClick} day(s) ago`}; projected ${t.projectedClicks} clicks by cycle end (${t.reachesMinClicks ? 'reaches' : 'does NOT reach'} the ${facts.minClicks}-click minimum).`;
  const user = [
    `Day ${facts.dayInCycle} of ${facts.cycleLen} (${facts.daysLeft} days left). Minimum clicks per area to compare: ${facts.minClicks}.`,
    `Area 1 anchor — ${slot(facts.anchor, anchorLabel)}`,
    `Area 2 test — ${slot(facts.test, testLabel)}`,
    `Inquiry ratio test/anchor: ${facts.inquiryRatio === null ? 'n/a (anchor has 0 inquiries)' : facts.inquiryRatio.toFixed(2)}. Click ratio: ${facts.clickRatio === null ? 'n/a' : facts.clickRatio.toFixed(2)}.`,
    `Engine leaning right now: ${facts.leaning} (promote = test ahead, retire = test behind, similar = about even, thin = not enough data yet).`,
    `Engine rules: promote when inquiries ratio ≥ 1.3 with ≥ 2 test inquiries; retire when ≤ 0.7 or no test inquiries with click ratio < 0.6; otherwise similar; needs ${facts.minClicks} clicks on each area or it extends 30 days.`,
  ].join('\n');
  const r = await generateStructured(trendSchema, TREND_SYSTEM, user, { model: MODEL, temperature: 0.2, maxTokens: 500, retries: 1, label: 'rotation-trend' })
    .then((out) => ({ out, model: MODEL }))
    .catch(() => generateStructured(trendSchema, TREND_SYSTEM, user, { model: FALLBACK_MODEL, temperature: 0.2, maxTokens: 500, retries: 1, label: 'rotation-trend' }).then((out) => ({ out, model: FALLBACK_MODEL })));
  return { ...r.out.data, leaning: facts.leaning, model: r.model };
}
