import { load } from 'cheerio';
import { prisma } from '@/lib/db';
import { domainView, DOMAIN_SELECT } from '@/lib/custom-domain/server';
import { appUrl } from '@/lib/jobs/auth';
import { getInboxFlags } from '@/lib/messaging/flags';
import { stable } from '@/lib/visual-builder/comparison';
import { isBookingLink, nodeText, rootOf, tagOf } from '@/lib/visual-builder/edit';
import { validateDocument } from '@/lib/visual-builder/render';
import { ensureHistory, lockWebsite, mutateWebsite, type Author } from '@/lib/visual-builder/revisions';
import { clone, linkWorks, walk, type Node, type WebsiteDocument } from '@/lib/visual-builder/types';
import { changeAddress, cleanAddress } from './address';
import { SEARCH_DESCRIPTION_MAX, SEARCH_TITLE_MAX, type SettingsProblem, type SettingsView } from './contract';
import { healthView } from './health';

/** The website settings. The address changes at once. The booking link, the search details and the website chat switch change the newest draft. */
const DAY = 86_400_000;

export async function readSettings(userId: string): Promise<SettingsView | null> {
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { slug: true, published: true, healthCheck: true, ...DOMAIN_SELECT } });
  const site = website && (await prisma.visualWebsite.findFirst({ where: { id: website.id, userId }, select: { draft: true, publishedAt: true, published: true } }));
  if (!website || !site) return null;
  const draft = validateDocument(site.draft), base = appUrl(), prefix = `${base.replace(/^https?:\/\//, '')}/practice/`;
  const chat = draft.websiteChat === true, chatLive = !!site.publishedAt && (site.published as { websiteChat?: unknown } | null)?.websiteChat === true;
  const { _sum } = await prisma.websiteDailyMetric.aggregate({ where: { websiteSettingsId: website.id, day: { gte: new Date((Math.floor(Date.now() / DAY) - 29) * DAY) } }, _sum: { views: true, booking: true, phone: true, contact: true } });
  return {
    websiteId: website.id, live: site.published || site.publishedAt ? !!site.publishedAt : website.published, first: !site.published,
    address: { slug: website.slug, prefix, shown: prefix + website.slug, link: `${base}/practice/${website.slug}` },
    domain: await domainView(website),
    booking: { link: bookingLinks(draft).find(link => /^https:\/\//i.test(link)) ?? null },
    // Left out while the feature is off, so the screen has nothing to show.
    ...(getInboxFlags().webChat ? { websiteChat: { enabled: chat, live: chatLive, needsPublish: chat !== chatLive } } : {}),
    search: draft.project.pages.map(page => ({ pageId: page.id, name: page.name, title: page.seoTitle || '', description: page.description || '' })),
    visits: { views: _sum.views ?? 0, booking: _sum.booking ?? 0, phone: _sum.phone ?? 0, contact: _sum.contact ?? 0 },
    health: healthView(website.healthCheck),
  };
}

type Link = { href: string; books: boolean; set: (href: string) => void; mark: (name: string, value: string) => void };
/** Every link in the draft, also one inside a line of text. */
export function eachLink(document: WebsiteDocument, fn: (link: Link) => void) {
  // A menu link to the member's own "Appointments" page is not a booking button.
  const menu = (href: string, words: string) => document.project.pages.some(page => href === `page:${page.id}` && page.name.trim().toLowerCase() === words.trim().toLowerCase());
  const books = (node: Node) => isBookingLink(node) && !menu(String(node.attributes?.href || ''), nodeText(node));
  const look = (node: Node) => {
    if (tagOf(node) === 'a') fn({ href: String(node.attributes?.href || ''), books: books(node), set: href => { node.attributes = { ...node.attributes, href }; }, mark: (name, value) => { node.attributes = { ...node.attributes, [name]: value }; } });
    for (const key of ['content', 'components'] as const) {
      const html = node[key];
      if (typeof html !== 'string' || !/<a\b/i.test(html)) continue;
      const $ = load(html, null, false); let changed = false;
      $('a').each((_, item) => { const link = $(item), attributes = link.attr() || {}; fn({ href: attributes.href || '', books: books({ tagName: 'a', content: link.html() || '', attributes }), set: href => { link.attr('href', href); changed = true; }, mark: (name, value) => { link.attr(name, value); changed = true; } }); });
      if (changed) node[key] = $.html();
    }
  };
  for (const page of document.project.pages) walk(rootOf(page), look);
  for (const saved of document.reusable) walk(saved.node, look);
}
const reaches = (href: string) => /^(tel|mailto|sms):/i.test(href);
export function bookingLinks(document: WebsiteDocument): string[] { const found: string[] = []; eachLink(document, ({ href, books }) => { if (books && href && !reaches(href)) found.push(href); }); return found; }

/** Every booking button opens the new address. So does any other link that opened the old one. Null: there is no booking button. */
export function withBooking(document: WebsiteDocument, to: string): WebsiteDocument | null {
  const next = clone(document), old = new Set(bookingLinks(document).filter(link => /^https?:\/\//i.test(link)));
  let found = false;
  eachLink(next, ({ href, books, set }) => { if (reaches(href) || !(books || old.has(href))) return; found = true; if (href !== to) set(to); });
  return found ? next : null;
}
export function cleanBooking(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  const link = value.trim();
  if (!/^https:\/\//i.test(link) || !linkWorks(link)) return null;
  try { const url = new URL(link); return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.') ? link : null; } catch { return null; }
}
/** One line of plain text. Null when it is too long or holds code. */
const line = (value: unknown, max: number): string | null => { if (typeof value !== 'string' || value.length > max * 4) return null; const text = value.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim(); return text.length <= max && !/<[a-z!/?]/i.test(text) ? text : null; };

type Field = SettingsProblem['field'];
const problem = (field: Field, code: SettingsProblem['code'], error: string): SettingsProblem => ({ ok: false, field, code, error });
/** For when something breaks. The change itself may have been saved just before, so it never says that it was not. */
export const NOT_CONFIRMED = "I couldn't confirm that this was saved. Reload the page to check, then try again.";

/** Changes the newest draft inside the website lock, so work that was saved a moment ago is never lost. Then reads it back. */
async function changeDraft(websiteId: string, author: Author, field: Field, change: (draft: WebsiteDocument) => WebsiteDocument | SettingsProblem): Promise<SettingsProblem | null> {
  const done = await prisma.$transaction(async tx => {
    const site = await ensureHistory(tx, await lockWebsite(tx, websiteId, author.id), author), next = change(validateDocument(site.draft));
    if ('ok' in next) return next as SettingsProblem;
    const document = validateDocument(next);
    await mutateWebsite(tx, websiteId, author, { action: 'save', document, revision: site.revision });
    return { document };
  }, { maxWait: 5000, timeout: 20_000 });
  if (!('document' in done)) return done;
  const saved = await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId: author.id }, select: { draft: true } });
  return saved && stable(validateDocument(saved.draft)) === stable(done.document) ? null : problem(field, 'changed', 'Your website changed at the same moment. Look at this setting again before you go on.');
}

/** One change. Null when it was saved and read back. */
export async function changeSettings(websiteId: string, author: Author, body: any): Promise<SettingsProblem | null> {
  const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body) : [], field = keys[0] as Field;
  if (keys.length !== 1 || !['address', 'booking', 'search', 'websiteChat'].includes(field)) return problem('address', 'invalid', 'That request was not complete, so nothing was changed. Reload the page and try again.');
  if (field === 'address') {
    const address = cleanAddress(body.address);
    if (!address) return problem(field, 'invalid', 'Use small letters, numbers and dashes. Start and end with a letter or a number, with 3 to 60 in total.');
    const result = await changeAddress(websiteId, author.id, address);
    return result === 'ok' ? null : result === 'taken' ? problem(field, 'taken', 'This address is already in use. Try another one.') : problem(field, 'failed', "I couldn't confirm that your address changed. Reload the page to check.");
  }
  if (field === 'booking') {
    const link = cleanBooking(body.booking);
    if (!link) return problem(field, 'invalid', typeof body.booking === 'string' && /^\s*https:\/\//i.test(body.booking) ? 'This link does not look right. Copy it again from your booking page.' : 'Start the link with https://');
    return changeDraft(websiteId, author, field, draft => withBooking(draft, link) ?? problem(field, 'invalid', 'There is no booking button on your website yet. Add one first, then come back.'));
  }
  if (field === 'websiteChat') {
    const on = body.websiteChat;
    if (typeof on !== 'boolean') return problem(field, 'invalid', 'Choose on or off for website chat.');
    if (on && !getInboxFlags().webChat) return problem(field, 'invalid', 'Website chat is not available yet.');
    // Off leaves no trace in the draft, so switching on and off again is not a change to put live.
    return changeDraft(websiteId, author, field, draft => { const next = clone(draft); if (on) next.websiteChat = true; else delete next.websiteChat; return next; });
  }
  const title = line(body.search?.title, SEARCH_TITLE_MAX), description = line(body.search?.description, SEARCH_DESCRIPTION_MAX), pageId = body.search?.pageId;
  if (title === null || description === null || typeof pageId !== 'string') return problem(field, 'invalid', `Use plain text, with at most ${SEARCH_TITLE_MAX} characters in the title and ${SEARCH_DESCRIPTION_MAX} in the description.`);
  return changeDraft(websiteId, author, field, draft => {
    const next = clone(draft), page = next.project.pages.find(item => item.id === pageId);
    if (!page) return problem(field, 'invalid', 'This page is not on your website any more. Reload the page.');
    page.seoTitle = title; page.description = description;
    return next;
  });
}
