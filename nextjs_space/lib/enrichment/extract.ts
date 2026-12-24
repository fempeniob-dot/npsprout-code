/**
 * Pull contact details out of one HTML page: mailto/tel links, plain-text
 * emails, bracket-obfuscated emails (name [at] domain [dot] com), Cloudflare
 * protected emails (data-cfemail), JSON-LD email/telephone/address, plus the
 * same-site links worth reading next (contact / about / team / locations).
 * Fax numbers are skipped. Junk addresses are filtered (spec §4.5).
 */
import { load, type CheerioAPI } from 'cheerio';
import { normalizePhone } from '@/lib/listings/nap';
import { baseDomain } from './safe-fetch';

export type EmailVia = 'mailto' | 'text' | 'obfuscated' | 'cfemail' | 'jsonld';
export interface ExtractedEmail { email: string; via: EmailVia }
export interface ExtractedPhone { e164: string; via: 'tel' | 'jsonld' | 'text' }
export interface PageExtract {
  title: string;
  text: string;
  emails: ExtractedEmail[];
  phones: ExtractedPhone[];
  addresses: string[];
  links: URL[];
}

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const JUNK_DOMAINS = /(^|\.)(example\.(com|org|net)|sentry(\.io|-next\.wixpress\.com)?|wixpress\.com|wpengine\.com|godaddy\.com|domain\.com|yourdomain\.com|email\.com|test\.com|sentry\.io|mysite\.com|website\.com|company\.com|squarespace\.com|wix\.com|schema\.org|w3\.org)$/i;
const JUNK_LOCAL = /^(no-?reply|do-?not-?reply|donotreply|mailer-daemon|postmaster|webmaster|abuse|user|username|name|email|your-?name|yourname|first\.?last|john\.?doe|jane\.?doe|test|example|someone)$/i;
const PAGE_HINT = /(contact|about|team|staff|provider|our-?doctors|physicians|clinicians|meet|location|office|referr|practice)/i;

export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase().replace(/^mailto:/, '').split('?')[0].replace(/[.,;:]+$/, '');
  if (email.length > 80 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain || JUNK_LOCAL.test(local) || JUNK_DOMAINS.test(domain)) return null;
  if (/\.(png|jpe?g|gif|svg|webp|css|js|ico)$/.test(email) || /@\dx\./.test(email) || /^[0-9a-f]{16,}$/.test(local)) return null;
  return email;
}

function decodeCfEmail(hex: string): string | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length < 4 || hex.length % 2) return null;
  const key = parseInt(hex.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return out;
}

function walkJsonLd(node: unknown, out: { emails: string[]; phones: string[]; addresses: string[] }, depth = 0) {
  if (!node || depth > 6) return;
  if (Array.isArray(node)) { node.forEach((n) => walkJsonLd(n, out, depth + 1)); return; }
  if (typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if (typeof o.email === 'string') out.emails.push(o.email);
  if (typeof o.telephone === 'string') out.phones.push(o.telephone);
  const a = o.address as Record<string, unknown> | undefined;
  if (a && typeof a === 'object' && !Array.isArray(a) && typeof a.streetAddress === 'string') {
    const line = [a.streetAddress, a.addressLocality, [a.addressRegion, a.postalCode].filter(Boolean).join(' ')].filter((x) => typeof x === 'string' && x.trim()).join(', ');
    if (line) out.addresses.push(line);
  }
  for (const v of Object.values(o)) if (v && typeof v === 'object') walkJsonLd(v, out, depth + 1);
}

function textPhones(text: string): string[] {
  const out: string[] = [];
  const re = /(?:\+?1[\s.-]?)?\(?([2-9]\d{2})\)?[\s.-]?([2-9]\d{2})[\s.-]?(\d{4})\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.length < 8) {
    const before = text.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    if (/fax|\bf\s*[:.]\s*$/.test(before)) continue;
    out.push(m[0]);
  }
  return out;
}

function sameSiteLinks($: CheerioAPI, pageUrl: URL): URL[] {
  const site = baseDomain(pageUrl.hostname);
  const seen = new Set<string>();
  const out: URL[] = [];
  $('a[href]').each((_, el) => {
    const href = String($(el).attr('href') || '');
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) return;
    let u: URL;
    try { u = new URL(href, pageUrl); } catch { return; }
    if (!/^https?:$/.test(u.protocol) || baseDomain(u.hostname) !== site) return;
    if (/\.(pdf|jpe?g|png|gif|svg|webp|docx?|zip|mp4)$/i.test(u.pathname)) return;
    const label = `${u.pathname} ${$(el).text()}`;
    if (!PAGE_HINT.test(label)) return;
    u.hash = '';
    u.search = '';
    const key = u.href.replace(/\/$/, '');
    if (key === pageUrl.href.replace(/\/$/, '') || seen.has(key)) return;
    seen.add(key);
    out.push(u);
  });
  // Contact pages first, then about/team, then the rest.
  const rank = (u: URL) => (/contact|referr/i.test(u.pathname) ? 0 : /about|team|staff|provider|meet|doctor|physician|clinician/i.test(u.pathname) ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, 8);
}

export function extractPage(html: string, pageUrl: URL): PageExtract {
  const $ = load(html);
  const emails = new Map<string, EmailVia>();
  const add = (raw: string | null | undefined, via: EmailVia) => {
    const e = raw ? cleanEmail(raw) : null;
    if (e && !emails.has(e)) emails.set(e, via);
  };
  const ld = { emails: [] as string[], phones: [] as string[], addresses: [] as string[] };
  $('script[type="application/ld+json"]').each((_, el) => {
    try { walkJsonLd(JSON.parse($(el).contents().text()), ld); } catch { /* malformed JSON-LD */ }
  });
  ld.emails.forEach((e) => add(e, 'jsonld'));

  $('[data-cfemail]').each((_, el) => add(decodeCfEmail(String($(el).attr('data-cfemail') || '')), 'cfemail'));
  $('a[href*="/cdn-cgi/l/email-protection#"]').each((_, el) => add(decodeCfEmail(String($(el).attr('href') || '').split('#')[1] || ''), 'cfemail'));
  $('a[href^="mailto:" i]').each((_, el) => add(String($(el).attr('href') || ''), 'mailto'));

  const phones = new Map<string, ExtractedPhone['via']>();
  const addPhone = (raw: string, via: ExtractedPhone['via']) => {
    const e164 = normalizePhone(raw);
    if (e164 && !phones.has(e164)) phones.set(e164, via);
  };
  $('a[href^="tel:" i]').each((_, el) => {
    const context = `${$(el).parent().text()}`.toLowerCase();
    if (/\bfax\b/.test(context) && !/\b(phone|call|tel)\b/.test(context)) return;
    addPhone(String($(el).attr('href') || '').replace(/^tel:/i, ''), 'tel');
  });
  ld.phones.forEach((p) => addPhone(p, 'jsonld'));

  const links = sameSiteLinks($, pageUrl);
  const title = $('title').first().text().replace(/\s+/g, ' ').trim();
  $('script,style,noscript,svg,iframe,template').remove();
  const text = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 30000);

  (text.match(EMAIL_RE) || []).forEach((e) => add(e, 'text'));
  const deobfuscated = text
    .replace(/\s*[[({]\s*at\s*[\])}]\s*/gi, '@')
    .replace(/\s*[[({]\s*dot\s*[\])}]\s*/gi, '.');
  if (deobfuscated !== text) (deobfuscated.match(EMAIL_RE) || []).forEach((e) => add(e, 'obfuscated'));
  textPhones(text).forEach((p) => addPhone(p, 'text'));

  return {
    title,
    text,
    emails: [...emails].map(([email, via]) => ({ email, via })),
    phones: [...phones].map(([e164, via]) => ({ e164, via })).slice(0, 6),
    addresses: [...new Set(ld.addresses)].slice(0, 3),
    links,
  };
}
