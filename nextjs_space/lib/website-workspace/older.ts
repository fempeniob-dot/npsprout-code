import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import { cleanText, toListItems, toParagraphs } from '@/lib/sanitize-content';
import { parseSiteDocument, type SiteDocument } from '@/lib/site/schema';
import { ATELIER_PALETTES } from '@/lib/site/atelier';
import { stable } from '@/lib/visual-builder/comparison';
import { parseArchitecture, publishedArchitecture, visiblePages, type ArchitecturePage, type WebsiteArchitecture } from '@/lib/website-architecture';
import { contentSnapshot, publicationSnapshot, validEmbedUrl } from '@/lib/website-experience';
import { realTestimonials } from '@/lib/website-placeholder-testimonials';
import type { MoveOffer, OlderPage } from './contract';
import type { Db } from './facts';

/**
 * A website from the Basic, Standard or Premium builder: what visitors can open today, what a copy of it
 * has to contain, and whether it changed. Reads only. The move never changes the older website.
 */

/** Premium websites move the same way as the others. Set to false if a test shows that something is lost. */
export const MOVE_PREMIUM = true;
/** Shows an older website that was never live to its signed-in owner. */
export const OLDER_DRAFT_PATH = '/site-preview/older';

const INCLUDE = {
  servicePages: { where: { published: true }, orderBy: { sortOrder: 'asc' } },
  user: {
    select: {
      name: true, firstName: true, lastName: true, email: true, plan: true,
      practiceProfile: { select: { practiceName: true, logoUrl: true, specialties: true, insurances: true, states: true, serviceCities: true, googlePlaceId: true, zipCode: true, phone: true, certifications: true, education: true, yearsExperience: true, bookingLink: true } },
    },
  },
} satisfies Prisma.WebsiteSettingsInclude;
export type OlderRow = Prisma.WebsiteSettingsGetPayload<{ include: typeof INCLUDE }>;
export const loadOlder = (db: Db, userId: string): Promise<OlderRow | null> => db.websiteSettings.findUnique({ where: { userId }, include: INCLUDE });

const has = (value: unknown) => typeof value === 'string' && !!value.trim();
type StartedRow = Pick<OlderRow, 'published' | 'publishedAt' | 'publishedContent' | 'publishedSiteDocument' | 'siteDocument' | 'builderHtml' | 'heroTitle' | 'aboutContent' | 'servicesContent'>;
/** It was live, or something was made in an older builder. Contact details or a color alone also come from the Practice Information. */
export const isOlder = (row: StartedRow) => row.published || !!row.publishedAt || !!row.publishedContent || !!row.publishedSiteDocument || !!row.siteDocument || [row.builderHtml, row.heroTitle, row.aboutContent, row.servicesContent].some(has);

type Service = OlderRow['servicePages'][number];
export type OlderSource =
  | { kind: 'premium'; live: boolean; doc: SiteDocument }
  /** `content` is what the older page is drawn from, `architecture` its page map. */
  | { kind: 'pages'; live: boolean; content: Record<string, any>; architecture: WebsiteArchitecture | null; services: Service[] }
  | { kind: 'html'; live: false; html: string };

/** A live website is what visitors see (the same rules as app/practice/[slug]). Any other is the saved draft. */
export function olderSource(row: OlderRow): OlderSource {
  const pages = (live: boolean, content: Record<string, any>, architecture: WebsiteArchitecture | null): OlderSource =>
    ({ kind: 'pages', live, content, architecture, services: row.servicePages.filter(service => !architecture?.pages.some(page => page.slug === service.slug)) });
  if (row.published) {
    const doc = row.siteVersion === 2 ? parseSiteDocument(row.publishedSiteDocument) : null;
    if (doc) return { kind: 'premium', live: true, doc };
    return pages(true, liveContent(row), publishedArchitecture(row));
  }
  const doc = parseSiteDocument(row.siteDocument), architecture = parseArchitecture(row.siteArchitecture);
  // Someone who went back from Premium has a published Premium document, but version 1 again.
  if (doc && (row.siteVersion === 2 || !row.publishedSiteDocument)) return { kind: 'premium', live: false, doc };
  if (has(row.builderHtml) && !architecture && ![row.heroTitle, row.aboutContent, row.servicesContent].some(has)) return { kind: 'html', live: false, html: row.builderHtml! };
  return pages(false, row, architecture);
}
/** Fields that are missing in the published copy never fall back to newer draft values. */
const liveContent = (row: OlderRow): Record<string, any> => (row.publishedContent ? { ...row, brandStyle: null, stickyBooking: false, seoTitle: null, seoDescription: null, siteArchitecture: null, ...(row.publishedContent as Record<string, any>) } : row);

const practiceOf = (row: OlderRow) => row.user?.practiceProfile?.practiceName || row.user?.name || 'Practice';
const SLUG = /^([a-z0-9]+(-[a-z0-9]+)*)?$/;

type Listed = { id: string; name: string; slug: string; seoTitle: string; description: string; arch?: ArchitecturePage; service?: Service; premium?: SiteDocument['pages'][number] };
/** Every page visitors can open, the home page first. */
function listed(row: OlderRow, source: OlderSource): Listed[] {
  const found: Listed[] = [];
  if (source.kind === 'html') found.push({ id: 'home', name: 'Home', slug: '', seoTitle: practiceOf(row), description: '' });
  else if (source.kind === 'premium') for (const [index, page] of source.doc.pages.entries()) found.push({ id: page.slug || 'home', name: page.navLabel, slug: index ? page.slug : '', seoTitle: page.seoTitle, description: page.seoDescription, premium: page });
  else {
    const { content, architecture, services } = source, who = row.user?.name ?? 'PMHNP Practice', practice = practiceOf(row);
    const home = { seoTitle: cleanText(content.seoTitle) || cleanText(content.heroTitle) || `${who} – Psychiatric Mental Health Services`, description: cleanText(content.seoDescription) || cleanText(content.heroSubtitle) || cleanText(content.aboutContent).slice(0, 160) };
    const map = architecture ? visiblePages(architecture) : [], first = map.find(page => page.kind === 'home');
    found.push({ id: first?.id || 'home', name: first?.title || 'Home', slug: '', ...home });
    for (const page of map) if (page !== first) found.push({ id: page.id, name: page.title, slug: page.slug, seoTitle: page.seoTitle || page.title, description: page.seoDescription || page.description, arch: page });
    for (const page of services) found.push({ id: page.id, name: page.title, slug: page.slug, seoTitle: page.seoTitle || `${page.title} | ${practice}`, description: page.seoDescription || cleanText(page.content).slice(0, 160), service: page });
  }
  const ids = new Set<string>(), slugs = new Set<string>();
  return found.filter(page => !slugs.has(page.slug) && slugs.add(page.slug)).map(page => {
    const base = page.id.replace(/[^\w-]+/g, '-') || 'page'; let id = base;
    for (let n = 2; ids.has(id); n += 1) id = `${base}-${n}`;
    ids.add(id);
    return { ...page, id, name: page.name.trim().slice(0, 100) || 'Page', seoTitle: page.seoTitle.slice(0, 100), description: page.description.slice(0, 300) };
  });
}

/** Changes that were saved in the older builder and that visitors do not see. */
function hasUnpublished(row: OlderRow, source: OlderSource): boolean {
  if (!source.live) return false;
  const filled = (value: unknown): unknown => (Array.isArray(value) ? value.map(filled) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, filled(item)] as const).filter(([, item]) => !(item === null || item === undefined || item === false || item === '' || (typeof item === 'object' && !Object.keys(item as object).length)))) : value);
  const same = (a: unknown, b: unknown) => stable(filled(JSON.parse(JSON.stringify(a ?? null)))) === stable(filled(JSON.parse(JSON.stringify(b ?? null))));
  const doc = parseSiteDocument(row.siteDocument);
  if (source.kind === 'premium') return !!doc && !same(doc, source.doc);
  // A Premium draft beside a live website that is not Premium was never put live. Going back from Premium leaves a published one.
  if (doc && !row.publishedSiteDocument) return true;
  const hidden = parseArchitecture(row.siteArchitecture)?.pages.some(page => !page.enabled);
  return !!row.publishedContent && (!!hidden || !same(publicationSnapshot(row), publicationSnapshot(liveContent(row))));
}

const LOOM = /^https:\/\/(www\.)?loom\.com\//i;
const videosOf = (source: OlderSource): string[] => (source.kind === 'pages' && Array.isArray(source.content.videoBlocks) ? source.content.videoBlocks.map((block: any) => String(block?.embedUrl || '')).filter(Boolean) : []);

/** Made from what is copied. `updatedAt` also moves when, for example, a domain is checked. */
function stampOf(row: OlderRow, source: OlderSource): string {
  const content = source.kind === 'pages' ? { ...contentSnapshot(source.content), siteArchitecture: source.architecture, services: source.services.map(({ title, slug, heroHeadline, content: words, seoTitle, seoDescription }) => ({ title, slug, heroHeadline, content: words, seoTitle, seoDescription })) } : source.kind === 'premium' ? source.doc : source.html;
  const { name, firstName, lastName, practiceProfile } = row.user;
  return createHash('sha256').update(stable(JSON.parse(JSON.stringify({ slug: row.slug, kind: source.kind, live: source.live, content, by: { name, firstName, lastName, practiceProfile } })))).digest('hex').slice(0, 40);
}

const hex = (value: unknown, otherwise: string) => {
  const found = String(value || '').trim().toLowerCase(), short = found.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  return short ? `#${short.slice(1).map(part => part + part).join('')}` : /^#[0-9a-f]{6}$/.test(found) ? found : otherwise;
};

export function moveOffer(row: OlderRow): MoveOffer {
  const source = olderSource(row), list = listed(row, source), base = source.live ? `/practice/${row.slug}` : OLDER_DRAFT_PATH;
  const pages: OlderPage[] = list.map(({ id, name, slug, seoTitle, description }) => ({ id, name, slug, visible: true, seoTitle, description, path: slug ? `${base}/${encodeURIComponent(slug)}` : base }));
  return {
    // A page address the new builder cannot keep would break links patients already have.
    can: (source.kind !== 'premium' || MOVE_PREMIUM) && pages.length <= 50 && pages.every(page => SLUG.test(page.slug)),
    changes: [
      ...videosOf(source).filter(url => LOOM.test(url)).map(() => `The Loom video on ${pages[0].name} is not copied.`),
      ...(hasUnpublished(row, source) ? ['Changes you saved but did not put live are not copied.'] : []),
      'Some parts may look different. You can compare before you put it live.',
    ],
    pages, stamp: stampOf(row, source),
    name: (source.kind === 'premium' ? source.doc.meta.practiceName : row.user?.practiceProfile?.practiceName || row.user?.name || 'My website').slice(0, 160),
    color: source.kind === 'premium' ? hex(ATELIER_PALETTES[source.doc.design.palette]?.accent, '#23864f') : hex(source.kind === 'pages' ? source.content.primaryColor : null, '#6b46c1'),
  };
}

/** What each older page shows, to compare with the copy. Only what its owner wrote or chose, and only where the older page really shows it. */
export type PageContents = { id: string; name: string; slug: string; words: string[]; reviews: string[]; pictures: string[]; videos: string[]; calendar: string | null };
/** The same as DEFAULT_SECTIONS in components/public-site-view.tsx. */
const SECTIONS = ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'testimonials', 'insurance', 'faq', 'contact'];

export function olderContents(row: OlderRow): PageContents[] {
  const source = olderSource(row);
  return listed(row, source).map(page => {
    const words: unknown[] = [], pictures: unknown[] = [], reviews: string[] = [];
    let videos: string[] = [], calendar: string | null = null;
    if (page.premium && source.kind === 'premium') {
      const { design } = source.doc;
      pictures.push(design.logoUrl);
      for (const section of page.premium.sections) {
        if (section.kind === 'testimonials') { reviews.push(...section.items.map(item => item.quote)); continue; }
        if (design.providerPhotoUrl && (section.kind === 'about' || (section.kind === 'hero' && section.imageRole === 'provider'))) pictures.push(design.providerPhotoUrl);
        words.push(section.headline);
        if (section.kind === 'hero') words.push(section.subheadline);
        if (section.kind === 'intro') words.push(section.body);
        if (section.kind === 'services') words.push(...section.items.flatMap(item => [item.title, item.description]));
        if (section.kind === 'approach') words.push(...section.steps.flatMap(item => [item.title, item.description]));
        if (section.kind === 'about') words.push(...section.paragraphs);
        if (section.kind === 'trust') words.push(...section.points.flatMap(item => [item.title, item.description]));
        if (section.kind === 'faq') words.push(...section.items.flatMap(item => [item.question, item.answer]));
      }
    } else if (source.kind === 'html') words.push(...toParagraphs(source.html));
    else if (source.kind === 'pages') {
      const { content } = source;
      if (page.service) words.push(cleanText(page.service.heroHeadline) || cleanText(page.service.title), ...toParagraphs(page.service.content));
      else if (page.arch) {
        words.push(page.arch.headline || page.arch.title, page.arch.description, ...page.arch.blocks.flatMap(block => [block.heading, ...block.body.split(/\n\n+/)]));
        pictures.push(page.arch.kind === 'about' ? content.providerPhotoUrl || content.heroImageUrl : content.heroImageUrl);
      } else {
        const shown = new Set<string>(content.enabledSections?.length ? content.enabledSections : SECTIONS), variant = (section: string) => content.sectionVariants?.[section];
        const list = (value: unknown): any[] => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);
        if (shown.has('hero')) { words.push(cleanText(content.heroTitle), cleanText(content.heroSubtitle)); pictures.push(content.heroImageUrl); }
        if (shown.has('about') && content.aboutContent) { words.push(...toParagraphs(content.aboutContent)); if (variant('about') !== 'text-only') pictures.push(content.providerPhotoUrl || content.heroImageUrl); }
        if (shown.has('whatToExpect')) words.push(...list(content.whatToExpect).filter(step => step.title).flatMap(step => [cleanText(step.title), cleanText(step.description)]));
        if (shown.has('services')) {
          const services = list(content.servicesList).filter(service => service.name);
          words.push(...services.map(service => cleanText(service.name)));
          if (variant('services') !== 'compact') words.push(...(services.length ? services.map(service => cleanText(service.description)) : toListItems(content.servicesContent)));
        }
        if (shown.has('testimonials')) reviews.push(...realTestimonials(list(content.testimonials)).map(item => String(item.quote)));
        if (shown.has('faq')) words.push(...list(content.faqItems).flatMap(item => [item.q || item.question, item.a || item.answer]));
        if (shown.has('booking') && content.bookingType === 'embed' && validEmbedUrl(content.bookingEmbedUrl)) calendar = String(content.bookingEmbedUrl).trim();
        for (const [section, style] of Object.entries<any>(content.sectionStyles || {})) if (shown.has(section) && section !== 'hero' && style?.type === 'image') pictures.push(style.imageUrl);
        videos = videosOf(source);
      }
      if (!page.service) pictures.push(row.user?.practiceProfile?.logoUrl);
    }
    const strings = (list: unknown[]) => [...new Set(list.filter(has) as string[])];
    return { id: page.id, name: page.name, slug: page.slug, words: strings(words), reviews: strings(reviews), pictures: strings(pictures), videos, calendar };
  });
}
export const isLoom = (url: string) => LOOM.test(url);
