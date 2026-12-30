/**
 * Instant (deterministic) website draft builder.
 * Produces a fully personalized, publish-safe draft from what the wizard already
 * knows — zero network calls, zero placeholders. Used as the immediate save at
 * wizard completion and as the fallback when the AI copywriter fails.
 */
import { getPlaybook, joinNatural, type PlaybookContext } from '@/lib/website-copy-playbook';

export interface InstantDraft {
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  servicesContent: string; // canvas format: one per line, "Name: description"
  faqItems: { q: string; a: string }[];
  ctaLabel: string;
  enabledSections: string[];
}

/** Lowercase for mid-sentence use, but keep short forms such as ADHD, PTSD and OCD as they are. */
const lower = (s: string) => (/^[A-Z0-9]{2,}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

const CONCERN_LINES: Record<string, string> = {
  Depression: 'Depression: evaluation and medication management, with room to talk about what is really going on',
  Anxiety: 'Anxiety & panic: evidence-based options that calm the body and the racing mind',
  Bipolar: 'Bipolar disorder: careful mood stabilization and steady follow-up',
  ADHD: 'ADHD: thorough evaluation and treatment for adults and teens',
  PTSD: 'PTSD & trauma: trauma-informed care at a pace you set',
  Trauma: 'Trauma: trauma-informed psychiatric care at a pace you set',
  OCD: 'OCD: medication support that works alongside therapy',
  Panic: 'Panic attacks: a plan to get ahead of them',
  Insomnia: 'Insomnia & sleep: getting your nights back',
  Stress: 'Stress & burnout: support before it becomes something bigger',
  Recovery: 'Recovery: medication-assisted support for substance use, without judgment',
  Grief: 'Grief & loss: care that honors what you are carrying',
};

export function buildInstantDraft(ctx: PlaybookContext, opts?: { templateSections?: string[] }): InstantDraft {
  const pb = getPlaybook('pmhnp');
  const concerns = ctx.concerns.filter(Boolean);
  const concernPhrase = joinNatural(concerns.slice(0, 2).map(lower));
  const isTele = ctx.audience === 'telehealth';
  const isYouth = ctx.audience === 'kids-teens' || ctx.audience === 'families';

  // ---- Headline: pick the playbook pattern that fits what we know ----
  let heroTitle: string;
  if (isYouth) heroTitle = 'Mental health care your child and family can trust';
  else if (concerns.length) heroTitle = `Relief from ${concernPhrase} starts with being heard`;
  else if (isTele) heroTitle = 'Psychiatric care from wherever you are';
  else if (ctx.city) heroTitle = `Compassionate psychiatric care in ${ctx.city}`;
  else heroTitle = 'Personalized psychiatric care, without the wait';

  const where = isTele
    ? (ctx.states.length ? `by secure video across ${joinNatural(ctx.states)}` : 'by secure video')
    : (ctx.city ? `in ${ctx.city}${ctx.states.length > 1 ? ` and ${joinNatural(ctx.states)}` : ''}` : (ctx.states.length ? `in ${joinNatural(ctx.states)}` : ''));
  const who = isYouth ? 'children, teens, and families' : 'adults';
  const heroSubtitle = `${ctx.providerName || ctx.practiceName} is a psychiatric nurse practitioner helping ${who}${concerns.length ? ` with ${concernPhrase}` : ''}${where ? ` ${where}` : ''}. Now accepting new patients.`;

  // ---- About: first person, validating, concrete ----
  const cred = ctx.credentials ? ` (${ctx.credentials})` : '';
  const p1 = `I'm ${ctx.providerName || 'a board-certified psychiatric mental health nurse practitioner'}${cred}${ctx.providerName ? ', a board-certified psychiatric mental health nurse practitioner' : ''}. ${
    concerns.length
      ? `I work with ${who} living with ${joinNatural(concerns.map(lower))}.`
      : `I work with ${who} who want thoughtful, personalized mental health care.`
  } If you've been putting this off, you're not alone — and you don't have to have it all figured out before you reach out.`;
  const p2 = `My approach is simple: we start where you are. I take time to understand your history, what's going on now, and what you want to be different. If medication could help, I explain your options in plain language and we decide together. You set the pace, and you're never rushed.`;
  const p3 = `${ctx.practiceName && ctx.practiceName !== ctx.providerName ? `${ctx.practiceName} offers` : 'I offer'} ${isTele ? 'secure telehealth visits' : (ctx.audience === 'in-person' ? 'in-person visits with telehealth follow-ups when that is easier' : 'in-person and telehealth visits')}${ctx.states.length ? ` for patients in ${joinNatural(ctx.states)}` : ''}.${ctx.insurances.length ? ` I accept ${joinNatural(ctx.insurances)}.` : ''} Reaching out is the hardest step — I'll take it from there.`;
  const aboutContent = [p1, p2, p3].join('\n\n');

  // ---- Services (canvas line format) ----
  const lines: string[] = [];
  lines.push('Psychiatric evaluation: a thorough, unhurried first visit to understand the whole picture');
  lines.push('Medication management: finding what works, adjusting carefully, and following up regularly');
  for (const c of concerns.slice(0, 5)) {
    const line = CONCERN_LINES[c] || `${c}: personalized evaluation and treatment`;
    if (!lines.includes(line)) lines.push(line);
  }
  if (isYouth) lines.push('Family collaboration: working with parents, schools, and therapists as one team');
  if (isTele || ctx.audience !== 'in-person') lines.push('Telehealth visits: the same careful care, from wherever you are');
  const servicesContent = lines.slice(0, 7).join('\n');

  // ---- FAQ from the playbook seeds ----
  const faqItems = pb.faqSeeds.map(s => ({ q: s.q, a: s.a(ctx) }));

  // ---- Sections: template order, minus fabricated testimonials & unsupported blocks ----
  const base = (opts?.templateSections?.length ? opts.templateSections : pb.sectionOrder)
    .filter(s => s !== 'testimonials' && s !== 'whatToExpect');
  const enabledSections = Array.from(new Set([...base, ...(ctx.bookingUrl ? ['booking'] : [])]));

  return {
    heroTitle,
    heroSubtitle,
    aboutContent,
    servicesContent,
    faqItems,
    ctaLabel: pb.ctaConventions.primary,
    enabledSections,
  };
}
