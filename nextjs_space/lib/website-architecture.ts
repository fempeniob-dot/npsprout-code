import { z } from 'zod';

export const PAGE_KINDS = ['home', 'about', 'services', 'service', 'conditions', 'condition', 'admissions', 'insurance', 'resources', 'contact', 'custom'] as const;
const BlockSchema = z.object({ heading: z.string().max(180), body: z.string().max(10000) });
export const ArchitecturePageSchema = z.object({
  id: z.string().min(1).max(80), slug: z.string().max(90).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$|^$/),
  title: z.string().min(1).max(90), kind: z.enum(PAGE_KINDS), parentId: z.string().max(80).nullable(),
  enabled: z.boolean(), headline: z.string().max(180), description: z.string().max(700),
  blocks: z.array(BlockSchema).max(16), seoTitle: z.string().max(100), seoDescription: z.string().max(300),
});
export const ArchitectureSchema = z.object({ version: z.literal(1), pages: z.array(ArchitecturePageSchema).min(1).max(60) }).superRefine((doc, ctx) => {
  const ids = new Set<string>(), slugs = new Set<string>();
  const homes = doc.pages.filter(p => p.kind === 'home');
  if (homes.length !== 1 || homes[0]?.slug !== '' || !homes[0]?.enabled || homes[0]?.parentId) ctx.addIssue({ code: 'custom', message: 'Keep one enabled Home page at the site root.' });
  for (const p of doc.pages) {
    if (ids.has(p.id) || slugs.has(p.slug)) ctx.addIssue({ code: 'custom', message: 'Page addresses and IDs must be unique.' });
    ids.add(p.id); slugs.add(p.slug);
    if (p.kind !== 'home' && !p.slug) ctx.addIssue({ code: 'custom', message: 'Inner pages need an address.' });
    if (p.parentId) {
      const parent = doc.pages.find(q => q.id === p.parentId);
      if (!parent || parent.parentId || parent.id === p.id || parent.kind === 'home') ctx.addIssue({ code: 'custom', message: 'Choose a top-level page as the menu group.' });
    }
  }
});
export type WebsiteArchitecture = z.infer<typeof ArchitectureSchema>;
export type ArchitecturePage = z.infer<typeof ArchitecturePageSchema>;
export function parseArchitecture(value: unknown): WebsiteArchitecture | null {
  const result = ArchitectureSchema.safeParse(value); return result.success ? result.data : null;
}
export function visiblePages(doc: WebsiteArchitecture): ArchitecturePage[] {
  return doc.pages.filter(p => p.enabled && (!p.parentId || doc.pages.some(q => q.id === p.parentId && q.enabled)));
}
export function pageAddress(base: string, slug: string) { return `${base}${slug ? `/${slug}` : ''}`; }
export function slugifyPage(value: string) { return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 75); }
const text = (v: any) => typeof v === 'string' ? v.trim() : '';
const block = (heading: string, body: string) => ({ heading: heading.slice(0, 180), body: body.slice(0, 10000) });

/** Reference-derived structure, filled ONLY with supplied practice facts. No competitor contact, review or clinical claims. */
export function buildWebsiteArchitecture(settings: any, profile: any = {}, label = 'New Patients'): WebsiteArchitecture {
  const practice = text(profile.practiceName) || text(settings.user?.practiceProfile?.practiceName) || 'Our practice';
  const pages: ArchitecturePage[] = [];
  const add = (id: string, title: string, kind: ArchitecturePage['kind'], headline: string, description: string, blocks: ArchitecturePage['blocks'], parentId: string | null = null) => {
    pages.push({ id, slug: kind === 'home' ? '' : id, title: title.slice(0, 90), kind, parentId, enabled: true, headline: headline.slice(0, 180), description: description.slice(0, 700), blocks,
      seoTitle: `${title} | ${practice}`.slice(0, 100), seoDescription: description.slice(0, 160) });
  };
  add('home', 'Home', 'home', text(settings.heroTitle), text(settings.heroSubtitle), []);
  add('about', 'About Us', 'about', 'Care starts with a conversation.', `Get to know ${practice} and the approach behind your care.`, [block('Our approach', text(settings.aboutContent) || text(profile.bio) || 'Choosing a mental health practice is personal. Contact us to discuss your needs, ask about our approach and decide whether this practice is a good fit.'), block('Before you decide', 'You can ask about the clinician’s background, appointment format and approach to follow-up before making an appointment.')]);
  const services = Array.isArray(settings.servicesList) && settings.servicesList.length ? settings.servicesList : text(settings.servicesContent).split('\n').filter(Boolean).map(s => { const i = s.indexOf(':'); return { name: i > 0 ? s.slice(0, i) : s, description: i > 0 ? s.slice(i + 1).trim() : '' }; });
  add('services', 'Services', 'services', 'Understand your options.', 'Explore the services listed by the practice and discuss the next step for your care.', [block('Finding the right fit', 'Different concerns call for different conversations. Ask the practice which service fits your needs, what an appointment involves and how follow-up is arranged.')]);
  const taken = new Set(['home','about','services','conditions','admissions','first-visit','insurance','resources','contact']);
  const uniqueId = (prefix: string, name: string) => { let id = `${prefix}-${slugifyPage(name) || 'care'}`; const base = id; let n = 2; while (taken.has(id)) id = `${base}-${n++}`; taken.add(id); return id; };
  for (const s of services.slice(0, 15)) {
    const name = text(s.name).slice(0, 90); if (!name) continue;
    add(uniqueId('service', name), name, 'service', name, text(s.description) || `Explore ${name.toLowerCase()} at ${practice}.`, [block('About this service', text(s.description) || `Contact the practice to discuss what ${name.toLowerCase()} involves and whether it is appropriate for your needs.`), block('What to discuss', 'Bring your questions, your goals and relevant history. Ask about the appointment format, available options, fees and how follow-up works.'), block('Your next step', 'Use the contact or appointment link to ask about availability. An appointment request does not confirm an appointment or establish a treatment plan.')], 'services');
  }
  const conditions: string[] = Array.isArray(profile.specialties) ? profile.specialties.filter((s: any) => typeof s === 'string' && s.trim()).slice(0, 15) : [];
  if (conditions.length) {
    add('conditions', 'What We Treat', 'conditions', 'A place to talk about what matters.', 'Explore the areas of care listed by the practice.', [block('Your experience comes first', 'A condition name is only a starting point. Discuss what you have been experiencing, your history and your goals with a qualified clinician.')]);
    for (const name of conditions) add(uniqueId('care', name), name.slice(0, 90), 'condition', name.slice(0, 180), `Talk with ${practice} about ${name.toLowerCase()}.`, [block('Start with your experience', `If ${name.toLowerCase()} is affecting your daily life, bring your questions and concerns to an appointment. The practice can discuss whether its services are a fit for your needs.`), block('A considered next step', 'An assessment can help clarify your concerns and guide a discussion of care options. Recommendations depend on your individual situation; outcomes are not guaranteed.')], 'conditions');
  }
  add('admissions', label, 'admissions', 'Your first step, made clearer.', 'Know what to ask, what to prepare and how to get in touch.', [block('1. Ask about care', 'Contact the practice to confirm that its services, appointment format and availability fit your needs.'), block('2. Confirm the details', 'Ask about fees, insurance participation and any paperwork before your visit. Coverage and out-of-pocket costs depend on your plan.'), block('3. Prepare for your visit', 'Have your questions, relevant history and current medication list available. The practice will confirm any specific preparation instructions.')]);
  add('first-visit', 'Your First Visit', 'custom', 'Arrive with questions. Leave with clarity on next steps.', 'A practical guide to preparing for your first conversation.', [block('What to bring', 'Prepare a list of current medications, relevant health history and any questions or goals you would like to discuss. Confirm with the practice which records or forms are required.'), block('What to ask', 'Ask how appointments are structured, how decisions are made together, how to contact the practice between visits and how follow-up is arranged.')], 'admissions');
  const insurances = Array.isArray(profile.insurances) ? profile.insurances.filter(Boolean) : [];
  add('insurance', 'Insurance & Fees', 'insurance', 'Understand the practical details.', 'Confirm fees and coverage before scheduling your appointment.', [block('Insurance', insurances.length ? `Plans listed by the practice: ${insurances.join(', ')}. Participation does not guarantee coverage for every service. Confirm your benefits with the practice and your insurer.` : 'Contact the practice to ask which insurance plans, if any, are accepted. Do not assume coverage until your benefits have been checked.'), block('Fees and payment', 'Ask the practice about appointment fees, payment options and cancellation policies before booking. No fee or coverage estimate is confirmed by this website.')], 'admissions');
  add('resources', 'Patient Resources', 'resources', 'A little preparation can help.', 'Useful questions and practical guidance before you get started.', [block('Before an appointment', 'Write down your questions, goals and anything you want your clinician to understand. Contact the practice if you need help preparing.'), ...(Array.isArray(settings.faqItems) ? settings.faqItems.filter((f: any) => f?.q && f?.a).slice(0, 10).map((f: any) => block(text(f.q), text(f.a))) : []), block('Urgent support', 'This website is not monitored for emergencies. In the United States, call 911 for an immediate emergency or call or text 988 for suicide and crisis support.')]);
  add('contact', 'Contact', 'contact', 'Let’s find your next step.', 'Ask about appointments, fees or whether the practice is a fit for your needs.', [block('Before you send a message', 'Use this page for general appointment questions. Please do not include sensitive medical information. For urgent or emergency needs, seek immediate help rather than waiting for a reply.')]);
  return { version: 1, pages };
}

/** Missing snapshot fields must NOT fall through to newer draft values. */
export function publishedArchitecture(settings: any): WebsiteArchitecture | null {
  return parseArchitecture(settings.publishedContent ? settings.publishedContent.siteArchitecture : settings.siteArchitecture);
}
