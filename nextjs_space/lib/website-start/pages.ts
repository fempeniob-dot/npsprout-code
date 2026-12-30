import { designSection, digits, type Content, type Ground, type Item, type Site } from '@/lib/visual-builder/design-library';
import { DESIGN_STYLES, styleTokens } from '@/lib/visual-builder/design-styles';
import { validateDocument } from '@/lib/visual-builder/render';
import { DEFAULT_TOKENS, pageSlug, walk, type Node, type WebsiteDocument } from '@/lib/visual-builder/types';
import { MISSING_ATTRIBUTE, type RequiredPart, type StartChoice } from '@/lib/website-workspace/contract';
import { list, lower, psychiatric, signed, whereSeen, whoFor, type StartFacts } from './facts';
import { wishesOf, type Button, type Wishes } from './questions';

/**
 * The first draft, laid out from the practice's own facts with the designed sections of the chosen look.
 * Nothing is guessed: a fact that is not there is left out, and one a website needs is marked as missing.
 */

/** The lines that may be worded more freely. Everything else on the pages is copied from the facts. */
export type Words = {
  /** At most nine words. */
  headline: string;
  /** Who, how and where, in one or two sentences. */
  intro: string;
  /** One sentence for each service, in the same order. Can be empty. */
  services: string[];
  /** The last invitation on the inner pages. At most nine words, and one sentence. */
  closing: string; closingText: string;
};

const GROUPS: Record<string, string> = { 'LGBTQ+': 'LGBTQ+ people', 'Perinatal/Postpartum': 'people during pregnancy and after birth' };
const groupWords = (facts: StartFacts) => list(facts.groups.map(item => GROUPS[item] || lower(item)));
/** "I see" for one person, "We see" for a group practice. */
const we = (facts: StartFacts) => (facts.team ? { see: 'We see', take: 'We take', speak: 'We speak', are: 'We are', me: 'us', help: 'What we help with' } : { see: 'I see', take: 'I take', speak: 'I speak', are: 'I am', me: 'me', help: 'What I help with' });
const seen = (facts: StartFacts) => { const who = whoFor(facts), where = whereSeen(facts); return who || where ? `${we(facts).see} ${who || 'patients'}${where ? ` ${where}` : ''}.` : ''; };
/** A service can be a condition or a treatment, so without the credentials the services speak for themselves. */
const care = (facts: StartFacts) => (psychiatric(facts) ? 'Psychiatric care' : list(facts.services.slice(0, 2).map((item, index) => (index ? lower(item) : item))));

/** Plain wording from the facts alone. It is what stays when a better line is not to be trusted. */
export function plainWords(facts: StartFacts): Words {
  const who = whoFor(facts), first = psychiatric(facts) && who ? `Psychiatric care for ${who}` : care(facts);
  return {
    headline: first.split(' ').length > 9 ? care(facts).split(' ').slice(0, 9).join(' ') : first,
    intro: [`I'm ${signed(facts)}.`, seen(facts)].filter(Boolean).join(' '),
    services: facts.services.map(() => ''),
    closing: facts.booking ? 'Book a visit' : `Get in touch with ${we(facts).me}`,
    closingText: waysToReach(facts),
  };
}

/** "Call, write or book online.", with only the ways this practice has. */
function waysToReach(facts: StartFacts): string {
  const ways = [...(facts.phone ? ['call'] : []), ...(facts.email ? ['write'] : []), ...(facts.booking ? ['book online'] : [])];
  const text = ways.length > 1 ? `${ways.slice(0, -1).join(', ')} or ${ways[ways.length - 1]}` : ways[0] || '';
  return text && `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

const insurance = (facts: StartFacts) => [facts.plans.length ? `${we(facts).take} ${list(facts.plans)}.` : '', facts.payment.length ? `${facts.plans.length ? 'Other ways to pay' : 'Ways to pay'}: ${facts.payment.join('; ')}.` : ''].filter(Boolean).join(' ');
const visits = (facts: StartFacts) => (facts.video && facts.office ? 'By video or in person' : facts.video ? 'By video' : facts.office ? 'In person' : '');

/** Three or four short facts, the most useful first. Fewer than three is not a band worth showing. */
function quickFacts(facts: StartFacts): Item[] {
  const who = whoFor(facts), words = we(facts), all: Item[] = [
    ...(who ? [{ title: who.charAt(0).toUpperCase() + who.slice(1), text: `Who ${facts.team ? 'we' : 'I'} see` }] : []),
    ...(visits(facts) ? [{ title: visits(facts), text: 'How visits work' }] : []),
    ...(facts.states.length ? [{ title: facts.states.length > 4 ? `${facts.states.length} states` : list(facts.states), text: facts.licensed ? `Where ${words.are.toLowerCase().replace(/^i\b/, 'I')} licensed` : `Where ${facts.team ? 'we' : 'I'} see patients` }] : []),
    ...(facts.accepting ? [{ title: 'New patients', text: `${words.are} taking new patients` }] : []),
    ...(facts.plans.length ? [{ title: facts.plans.length > 3 ? `${facts.plans.slice(0, 2).join(', ')} and ${facts.plans.length - 2} more` : list(facts.plans), text: 'Insurance' }] : []),
    ...(facts.languages.length > 1 ? [{ title: list(facts.languages), text: 'Languages' }] : []),
  ];
  return all.length < 3 ? [] : all.slice(0, 4);
}

/** Questions a visitor has, answered only with what is known. For one service, they name that service. */
function questions(facts: StartFacts, button: { label: string }, service?: string): Item[] {
  const words = we(facts), who = whoFor(facts), about = service ? lower(service) : '';
  const items: Item[] = [];
  if (who || facts.groups.length) items.push({ title: service ? `Who do you see for ${about}?` : 'Who do you see?', text: [who ? `${words.see} ${who}.` : '', facts.groups.length ? `${words.see}${who ? ' also' : ''} ${groupWords(facts)}.`.replace(/^(I|We) see also/, '$1 also see') : ''].filter(Boolean).join(' ') });
  if (facts.video || facts.office) items.push(service
    ? { title: `Can I get help with ${about} by video?`, text: facts.video ? `Yes. ${seen(facts)}` : `No. Visits are in person${facts.cities[0] ? ` in ${facts.cities[0]}` : ''}.` }
    : { title: 'How do visits work?', text: `Visits are ${visits(facts).toLowerCase()}.${facts.licensed && facts.states.length ? ` ${words.are} licensed in ${list(facts.states)}.` : ''}` });
  if (insurance(facts)) items.push({ title: facts.plans.length ? 'Which insurance do you take?' : 'How can I pay?', text: insurance(facts) });
  if (facts.accepting !== null) items.push({ title: 'Are you taking new patients?', text: facts.accepting ? `Yes, ${words.are.replace(/^We/, 'we')} taking new patients.` : 'Not at the moment.' });
  if (!service && facts.languages.length && list(facts.languages) !== 'English') items.push({ title: 'Which languages do you speak?', text: `${words.speak} ${list(facts.languages)}.` });
  if (!service && facts.hours) items.push({ title: 'When are you open?', text: facts.hours });
  if (facts.booking || facts.phone || facts.email) items.push({ title: 'How do I start?', text: facts.booking && button.label === BOOK ? `Press “${BOOK}”${facts.phone ? `, or call ${facts.phone}` : ''}.` : waysToReach(facts) });
  items.push({ title: 'What should I do in a crisis?', text: 'Call or text 988. If someone is in danger, call 911. This practice is not an emergency service.' });
  // One or two answers are not a section. Crisis help is at the bottom of every page anyway.
  return items.length < 3 ? [] : items.slice(0, 10);
}

/** How to reach the practice, for the closing section and the contact page. */
function details(facts: StartFacts): Item[] {
  return [
    ...(facts.phone ? [{ title: 'Phone', href: digits(facts.phone), link: facts.phone }] : []),
    ...(facts.email ? [{ title: 'Email', href: `mailto:${facts.email}`, link: facts.email }] : []),
    ...(facts.address ? [{ title: 'Office', text: facts.address }] : facts.office && facts.cities[0] ? [{ title: 'Office', text: facts.cities[0] }] : []),
    ...(facts.hours ? [{ title: 'Hours', text: facts.hours }] : []),
    ...(visits(facts) ? [{ title: 'Visits', text: `${visits(facts)}.` }] : []),
    ...(insurance(facts) ? [{ title: facts.plans.length ? 'Insurance' : 'Payment', text: insurance(facts) }] : []),
  ].slice(0, 6);
}
/** What a visitor can look up about the nurse practitioner. */
function credentialsList(facts: StartFacts): Item[] {
  return [
    ...(facts.credentials.length ? [{ title: 'Credentials', text: facts.credentials.join(', ') }] : []),
    ...(facts.education ? [{ title: 'Education', text: facts.education }] : []),
    ...(facts.licensed && facts.states.length ? [{ title: 'Licensed in', text: list(facts.states) }] : []),
    ...(facts.years ? [{ title: 'Experience', text: `${facts.years} ${facts.years === 1 ? 'year' : 'years'}` }] : []),
    ...(facts.languages.length ? [{ title: 'Languages', text: list(facts.languages) }] : []),
  ].slice(0, 5);
}

const BOOK = 'Book a visit';
const mainButton = (facts: StartFacts, button: Button): { label: string; href: string } => button === 'booking' ? { label: BOOK, href: facts.booking }
  : button === 'call' ? { label: `Call ${facts.phone}`, href: digits(facts.phone) }
  : button === 'email' ? { label: `Email ${we(facts).me}`, href: `mailto:${facts.email}` } : { label: `Contact ${we(facts).me}`, href: 'page:contact' };
/** Next to it: another way that works, never the same one twice. */
function buttons(facts: StartFacts, main: Button, here = '') {
  const second: Button | undefined = main !== 'call' && facts.phone ? 'call' : main !== 'booking' && facts.booking ? 'booking' : main !== 'contact' && !facts.phone && here !== 'contact' ? 'contact' : undefined;
  return [main, second].filter((item): item is Button => !!item && !(item === 'contact' && here === 'contact')).map(item => mainButton(facts, item));
}

/** Seen by the owner in the draft, never by a visitor, and it keeps the website from going live the first time. */
const mark = (part: RequiredPart, what: string): Node => ({ type: 'text', tagName: 'p', name: 'Missing', classes: ['vbd-missing'], attributes: { [MISSING_ATTRIBUTE]: part }, content: `Missing: ${what}` });
const NO_WORDS = ' ';
/** Puts the mark where the missing words would be: right under the heading of the section. */
function markIn(section: Node, note: Node): Node {
  let done = false;
  walk(section, node => {
    if (done || !Array.isArray(node.components)) return;
    const heading = node.components.findIndex(item => /^h[12]$/.test(item.tagName || ''));
    if (heading < 0) return;
    // The story has its words in a column of their own.
    const column = section.vbCategory === 'About Story' ? node.components[node.components.length - 1] : undefined;
    if (column && Array.isArray(column.components)) column.components.unshift(note); else node.components.splice(heading + 1, 0, note);
    done = true;
  });
  if (!done) throw new Error('This section has no heading to put a mark under.');
  return section;
}

/** The first line under the pages' name in Google, cut between words. */
const cut = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '')}…`);
const fitting = (max: number, ...options: string[]) => options.find(item => item && item.length <= max) || cut(options[options.length - 1], max);

type Plan = { design: string; content: Content; note?: Node };
type PagePlan = { id: string; name: string; slug: string; seoTitle: string; description: string; plan: Plan[] };
const MOST_SERVICE_PAGES = 12;

export function draftPages(facts: StartFacts, wishes: Wishes, words: Words): PagePlan[] {
  const name = facts.practice || facts.owner, said = we(facts), main = mainButton(facts, wishes.button), quick = quickFacts(facts), asked = questions(facts, main), known = details(facts);
  const bio = facts.bio.split(/\n\s*\n|\n/).map(item => item.trim()).filter(Boolean), about = `About ${said.me}`;
  const noBio = bio.length ? undefined : mark('about', 'a few words about you');
  const noContact = facts.phone || facts.email ? undefined : mark('contact', 'phone number or email');
  const noLetters = facts.credentials.length ? undefined : mark('name', 'your credentials');
  const taken = ['about', 'services', 'contact'], own = wishes.each ? facts.services.slice(0, MOST_SERVICE_PAGES).map(service => { const slug = pageSlug(service, taken) || pageSlug('service', taken); taken.push(slug); return { service, slug }; }) : [];
  const service = (index: number, link = true): Item => ({ title: facts.services[index], ...(words.services[index] ? { text: words.services[index] } : {}), ...(link && own[index] ? { href: `page:${own[index].slug}`, link: `More about ${lower(facts.services[index])}` } : {}) });
  const all = facts.services.map((_, index) => service(index));
  // The home page shows a choice. The rest is one press away.
  const some: Item[] = all.length > 8 ? [...all.slice(0, 7), { title: 'And more', href: 'page:services', link: 'See everything' }] : all;
  const facts4: Plan[] = quick.length ? [{ design: 'facts-bar', content: { items: quick } }] : [];
  const person = { name: facts.owner, role: facts.credentials.join(', ') || undefined };
  const invite: Plan = { design: 'closing-band', content: { headline: words.closing, text: words.closingText || NO_WORDS, buttons: buttons(facts, wishes.button) } };
  const place = whereSeen(facts), short = (text: string) => cut(text, 155);
  const page = (id: string, title: string, description: string, plan: Plan[], pageName: string, slug = id): PagePlan => ({ id, name: pageName, slug, seoTitle: title, description: short(description), plan });

  return [
    page('home', fitting(60, `${name} | ${care(facts)} ${place}`, `${name} | ${care(facts)}`, name), words.intro, [
      { design: 'hero-split', content: { headline: words.headline, text: words.intro, buttons: buttons(facts, wishes.button) }, note: noLetters },
      ...facts4,
      { design: some.length > 2 && some.length < 7 ? 'service-mosaic' : 'service-index', content: { headline: said.help, items: some } },
      { design: 'about-story', content: { headline: about, text: bio.slice(0, 2).join('\n\n') || NO_WORDS, person }, note: noBio },
      ...(asked.length ? [{ design: asked.length > 3 ? 'questions-split' : 'questions-open', content: { headline: 'Good to know', items: asked } }] : []),
      // Without a single detail to list, the closing is only the invitation and the mark.
      { ...(known.length ? { design: 'closing-details', content: { headline: facts.booking ? BOOK : `How to reach ${said.me}`, text: NO_WORDS, items: known, buttons: buttons(facts, wishes.button) } } : invite), note: noContact },
    ], 'Home', ''),
    page('about', fitting(60, `About ${facts.owner} | ${name}`, `About ${facts.owner}`), [`About ${signed(facts)}.`, seen(facts)].filter(Boolean).join(' '), [
      { design: 'hero-letter', content: { headline: about, text: bio.join('\n\n') || NO_WORDS, person, buttons: buttons(facts, wishes.button) }, note: noBio },
      ...(credentialsList(facts).length > 2 ? [{ design: 'proof-split', content: { headline: 'Facts you can check', items: credentialsList(facts) } }] : []),
      invite,
    ], 'About'),
    page('services', fitting(60, `Services | ${name}`, 'Services'), `${list(facts.services.slice(0, 6))}. ${seen(facts)}`.trim(), [
      { design: 'hero-words', content: { headline: said.help, text: seen(facts) || NO_WORDS, buttons: buttons(facts, wishes.button) } },
      { design: 'service-index', content: { headline: 'Services', items: all } },
      ...facts4, invite,
    ], 'Services'),
    ...own.map(({ service: title, slug }, index) => { const more = questions(facts, main, title); return page(slug, fitting(60, `${title} | ${care(facts)} | ${name}`, `${title} | ${name}`, title), `${title}. ${words.services[index] || seen(facts)}`, [
      { design: 'hero-words', content: { headline: title, text: words.services[index] || seen(facts) || NO_WORDS, buttons: buttons(facts, wishes.button) } },
      ...facts4,
      ...(more.length ? [{ design: 'questions-open', content: { headline: `Questions about ${lower(title)}`, items: more } }] : []),
      invite,
    ], title); }),
    page('contact', fitting(60, `Contact | ${name}`, 'Contact'), [`Contact ${signed(facts)}.`, waysToReach(facts)].filter(Boolean).join(' '), [
      { design: 'hero-words', content: { headline: `Contact ${said.me}`, text: words.closingText || NO_WORDS, buttons: buttons(facts, wishes.button, 'contact') }, note: noContact },
      ...(known.length ? [{ design: 'closing-details', content: { headline: 'Details', text: NO_WORDS, items: known, buttons: buttons(facts, wishes.button, 'contact') } }] : []),
    ], 'Contact'),
  ];
}

/** One page as builder items: header, the planned sections on changing backgrounds, footer. */
function sections(plan: Plan[], site: Site, tokens: Record<string, string>, nav: { label: string; href: string }[], grounds: Record<string, Ground[]>): Node[] {
  let before: Ground | '' = '';
  const taken = new Set<string>();
  return [{ design: 'header-bar', content: {} } as Plan, ...plan, { design: 'footer-full', content: {} } as Plan].map((item, index) => {
    const choices = grounds[item.design], ground = choices?.find(value => value !== before) || choices?.[0];
    before = item.design === 'header-bar' ? '' : ground || '';
    const made = designSection(item.design, item.content, { tokens, site, nav, seed: index + 1, ...(ground ? { ground } : {}) });
    let id = String(made.attributes?.id || 'section'); for (let n = 2; taken.has(id); n += 1) id = `${made.attributes?.id}-${n}`;
    taken.add(id); made.attributes = { ...made.attributes, id };
    return item.note ? markIn(made, item.note) : made;
  });
}

/** The whole first draft, checked the way every saved website is checked. */
export function buildDraft(facts: StartFacts, choice: StartChoice, words: Words = plainWords(facts)): WebsiteDocument {
  const look = DESIGN_STYLES.find(style => style.id === choice.look) || DESIGN_STYLES[0], tokens = styleTokens(look), wishes = wishesOf(facts, choice);
  const pages = draftPages(facts, wishes, words), name = facts.practice || facts.owner;
  const site: Site = { practice: name, provider: signed(facts), ...(facts.phone ? { phone: facts.phone } : {}), book: mainButton(facts, wishes.button) };
  const nav = ['home', 'about', 'services', 'contact'].map(id => ({ label: pages.find(page => page.id === id)!.name, href: `page:${id}` }));
  return validateDocument({
    version: 1, name, homePage: 'home', tokens: { ...DEFAULT_TOKENS, ...tokens }, reusable: [],
    context: { business: [name, list(facts.services)].filter(Boolean).join(': '), audience: [whoFor(facts), groupWords(facts)].filter(Boolean).join('; '), tone: wishes.voice, purpose: wishes.goal },
    project: { styles: [], pages: pages.map(({ plan, ...page }) => ({ ...page, visible: true, ogImage: '', frames: [{ component: { type: 'wrapper', components: sections(plan, site, tokens, nav, GROUNDS) } }] })) },
  });
}
/** The backgrounds each section looks right on, so two neighbours never share one. */
const GROUNDS: Record<string, Ground[]> = {
  'hero-split': ['tint', 'soft'], 'hero-words': ['tint'], 'hero-letter': ['page', 'soft'], 'facts-bar': ['page', 'soft', 'deep'], 'service-mosaic': ['page', 'soft'], 'service-index': ['deep', 'soft', 'page'],
  'about-story': ['page', 'soft', 'tint'], 'proof-split': ['soft', 'page'], 'questions-split': ['page', 'soft'], 'questions-open': ['soft', 'page'], 'closing-band': ['deep', 'tint'], 'closing-details': ['soft', 'page', 'tint'],
};
