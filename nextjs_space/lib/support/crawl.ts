import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { load } from 'cheerio';

export type CrawlMode = 'page' | 'site';
export type CrawledPage = { url: string; title: string; text: string };
export type CrawlResult = { pages: CrawledPage[]; skipped: { url: string; reason: string }[] };
export type CrawlOptions = { excludePaths?: string[]; onProgress?: (pagesRead: number) => void };

export const MAX_EXCLUDE_PATHS = 20;

/** Turn admin-entered "/blog, /careers" (string or list) into clean path prefixes. Ignores blanks and anything that is not a path. */
export function normalizeExcludePaths(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(/[,\n]/);
  const out = new Set<string>();
  for (const p of parts) {
    let s = p.trim();
    if (!s) continue;
    if (/^https?:\/\//i.test(s)) { try { s = new URL(s).pathname; } catch { continue; } }
    if (!s.startsWith('/')) s = `/${s}`;
    s = s.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    if (s && s !== '/' && s.length <= 200) out.add(s);
    if (out.size >= MAX_EXCLUDE_PATHS) break;
  }
  return Array.from(out);
}

export const MAX_CRAWL_PAGES = 50;
const UA_TOKEN = 'npcollaboratorknowledgebot';
const UA = 'NPCollaboratorKnowledgeBot/1.0 (+https://npcollaborator.io)';
const PAGE_TIMEOUT_MS = 15_000;
const TIME_BUDGET_MS = 90_000;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_PAGE_CHARS = 30_000;
const MIN_PAGE_CHARS = 80;
const CONCURRENCY = 4;
/** Free reading service that loads a page in a real browser and returns its text — used only for pages whose text appears after scripts run. */
const READER_ENDPOINT = 'https://r.jina.ai/';
const READER_TIMEOUT_MS = 25_000;
const MAX_READER_PAGES = 8;
const SKIP_EXT = /\.(pdf|jpe?g|png|gif|webp|svg|ico|bmp|zip|gz|rar|mp4|mov|webm|mp3|wav|docx?|xlsx?|pptx?|csv|css|js|mjs|json|xml|rss|txt|woff2?|ttf)$/i;
const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|_hs)/i;

/** Parse and validate an admin-entered address. Adds https:// when missing. Throws a friendly message. */
export function normalizeStartUrl(raw: string): URL {
  const trimmed = (raw || '').trim();
  if (!trimmed) throw new Error('Enter a website address.');
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) throw new Error('Only http and https addresses can be crawled.');
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new Error('That does not look like a website address.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only http and https addresses can be crawled.');
  if (url.username || url.password) throw new Error('Addresses with a username or password cannot be crawled.');
  url.hash = '';
  return url;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith('::ffff:')) return isPrivateIp(v6.slice(7));
  return v6 === '::1' || v6 === '::' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80');
}

const hostChecks = new Map<string, Promise<void>>();

/** Refuse to fetch internal / private network addresses. */
export function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  let p = hostChecks.get(host);
  if (!p) {
    p = (async () => {
      if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Private network addresses cannot be crawled.');
      const ips = net.isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => { throw new Error(`Could not find the website ${host}.`); })).map((r) => r.address);
      if (!ips.length || ips.some(isPrivateIp)) throw new Error('Private network addresses cannot be crawled.');
    })();
    hostChecks.set(host, p);
    p.catch(() => hostChecks.delete(host));
  }
  return p;
}

const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, '');

function cleanUrl(u: URL): string {
  u.hash = '';
  for (const k of Array.from(u.searchParams.keys())) if (TRACKING.test(k)) u.searchParams.delete(k);
  return u.toString();
}

const visitKey = (href: string) => href.replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();

/** Fetch with manual redirects so every hop is re-checked against private addresses. */
async function safeFetch(href: string, accept: string): Promise<Response> {
  let current = href;
  for (let hop = 0; hop < 5; hop++) {
    const u = new URL(current);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Unsupported redirect');
    await assertPublicHost(u.hostname);
    const res = await fetch(current, {
      redirect: 'manual',
      headers: { 'User-Agent': UA, Accept: accept },
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location') as string, current).toString();
      continue;
    }
    Object.defineProperty(res, 'finalUrl', { value: current });
    return res;
  }
  throw new Error('Too many redirects');
}

async function fetchHtml(href: string): Promise<{ finalUrl: string; html: string } | { error: string }> {
  try {
    const res = await safeFetch(href, 'text/html,application/xhtml+xml');
    if (!res.ok) return { error: `returned ${res.status}` };
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct && !ct.includes('html')) return { error: 'not a web page' };
    const len = Number(res.headers.get('content-length') || 0);
    if (len > MAX_HTML_BYTES) return { error: 'page is too large' };
    const buf = await res.arrayBuffer();
    const html = new TextDecoder('utf-8').decode(buf.byteLength > MAX_HTML_BYTES ? buf.slice(0, MAX_HTML_BYTES) : buf);
    return { finalUrl: (res as Response & { finalUrl: string }).finalUrl, html };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'could not load';
    return { error: /timeout|abort/i.test(msg) ? 'timed out' : msg };
  }
}

type Rule = { allow: boolean; path: string };

async function loadRobots(origin: string): Promise<(path: string) => boolean> {
  let body = '';
  try {
    const res = await safeFetch(`${origin}/robots.txt`, 'text/plain');
    if (!res.ok) return () => true;
    body = (await res.text()).slice(0, 200_000);
  } catch {
    return () => true;
  }
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let lastWasAgent = false;
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, '').trim();
    const i = line.indexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();
    if (key === 'user-agent') {
      if (!lastWasAgent || !groups.length) groups.push({ agents: [], rules: [] });
      groups[groups.length - 1].agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      if ((key === 'allow' || key === 'disallow') && groups.length) groups[groups.length - 1].rules.push({ allow: key === 'allow', path: value });
      lastWasAgent = false;
    }
  }
  const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && UA_TOKEN.includes(a)));
  const rules = (specific.length ? specific : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules).filter((r) => r.path);
  const compiled = rules.map((r) => ({
    allow: r.allow,
    len: r.path.length,
    re: new RegExp('^' + r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')),
  }));
  return (path: string) => {
    let best: { allow: boolean; len: number } | null = null;
    for (const r of compiled) if (r.re.test(path) && (!best || r.len > best.len || (r.len === best.len && r.allow))) best = r;
    return best ? best.allow : true;
  };
}

/** Page text a browser would load via scripts but some sites also embed in the HTML: page data blobs, structured data, noscript fallbacks. */
function embeddedText($: ReturnType<typeof load>): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  let total = 0;
  const add = (raw: string) => {
    let s = raw.includes('<') && /<\/?[a-z][^>]*>/i.test(raw) ? load(raw).text() : raw;
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length < 40 || !s.includes(' ') || seen.has(s) || total > MAX_PAGE_CHARS) return;
    if (/^(https?:|\/|data:|#)/i.test(s) || /[{};=]{3,}|function\s*\(|=>/.test(s)) return;
    const letters = (s.match(/[a-z]/gi) || []).length;
    if (letters / s.length < 0.6) return;
    seen.add(s);
    parts.push(s);
    total += s.length;
  };
  const walk = (v: unknown, depth: number) => {
    if (depth > 40 || total > MAX_PAGE_CHARS) return;
    if (typeof v === 'string') add(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach((x) => walk(x, depth + 1));
  };
  for (const m of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) add($(m).attr('content') || '');
  $('script#__NEXT_DATA__, script[type="application/ld+json"], script[type="application/json"]').each((_, el) => {
    const raw = $(el).html() || '';
    if (raw.length > MAX_HTML_BYTES) return;
    try { walk(JSON.parse(raw), 0); } catch { /* not JSON */ }
  });
  $('noscript').each((_, el) => add($(el).text()));
  return parts.join('\n\n').slice(0, MAX_PAGE_CHARS);
}

/** Load a page through the reading service (renders scripts) and return its title + text. */
async function readViaReader(href: string): Promise<{ title: string; text: string; links: string[] } | null> {
  try {
    const res = await fetch(READER_ENDPOINT + href, {
      headers: { Accept: 'application/json', 'X-Return-Format': 'text', 'X-With-Links-Summary': 'true' },
      signal: AbortSignal.timeout(READER_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const j = (await res.json().catch(() => null)) as { data?: { title?: string; text?: string; links?: Record<string, string> } } | null;
    const text = (j?.data?.text || '').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) return null;
    const links = Object.values(j?.data?.links || {}).filter((l): l is string => typeof l === 'string').slice(0, 500);
    return { title: (j?.data?.title || '').replace(/\s+/g, ' ').trim().slice(0, 200), text: text.slice(0, MAX_PAGE_CHARS), links };
  } catch {
    return null;
  }
}

const BLOCKS = 'p,div,section,article,li,tr,blockquote,pre,dd,dt,figcaption,address,table,ul,ol,main,aside,details,summary';

function extract(html: string, pageUrl: string, keepFooter: boolean) {
  const $ = load(html);
  const title = ($('meta[property="og:title"]').attr('content') || $('title').first().text() || $('h1').first().text() || pageUrl).replace(/\s+/g, ' ').trim().slice(0, 200);
  const description = ($('meta[name="description"]').attr('content') || '').replace(/\s+/g, ' ').trim();

  const links: string[] = [];
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    if (/^(mailto:|tel:|javascript:|#)/i.test(href)) return;
    try {
      links.push(cleanUrl(new URL(href, pageUrl)));
    } catch { /* ignore malformed links */ }
  });

  const embedded = embeddedText($);
  const jsNotice = /enable javascript|javascript (is )?(required|enabled|disabled)|requires javascript|turn on javascript/i.test($('noscript').text());
  $('script,style,noscript,svg,iframe,template,canvas,nav,[role="navigation"],[aria-hidden="true"],form button').remove();
  if (!keepFooter) $('footer,[role="contentinfo"]').remove();
  const main = $('main,[role="main"],article').first();
  const root = main.length ? main : $('body');
  if (main.length && keepFooter) root.append($('footer').clone());

  root.find('br').replaceWith('\n');
  root.find('h1,h2,h3,h4,h5,h6').each((_, el) => { $(el).prepend('\n\n').append('\n\n'); });
  root.find('li').each((_, el) => { $(el).prepend('- '); });
  root.find('td,th').each((_, el) => { $(el).append(' | '); });
  root.find(BLOCKS).each((_, el) => { $(el).append('\n'); });

  const lines = root.text().split('\n').map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim());
  const out: string[] = [];
  for (const l of lines) {
    if (!l) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    if (l !== out[out.length - 1]) out.push(l);
  }
  let text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const bodyChars = text.length;
  if (description && !text.includes(description)) text = `${description}\n\n${text}`;
  // A near-empty body (or a short one with a "turn on JavaScript" notice) means the real text is drawn by scripts.
  const needsScripts = bodyChars < MIN_PAGE_CHARS || (jsNotice && bodyChars < 400);
  return { title, text: text.slice(0, MAX_PAGE_CHARS), links, embedded, bodyChars, needsScripts };
}

function scopeFor(start: URL): { host: string; prefix: string } {
  const prefix = start.pathname.endsWith('/') ? start.pathname : start.pathname.replace(/[^/]*$/, '');
  return { host: bareHost(start.hostname), prefix: prefix || '/' };
}

/** Crawl one page, or the pages under the start address on the same website (breadth-first, sitemap as fallback). */
export async function crawlWebsite(startRaw: string, mode: CrawlMode, maxPages: number, opts: CrawlOptions = {}): Promise<CrawlResult> {
  const start = normalizeStartUrl(startRaw);
  await assertPublicHost(start.hostname);
  const limit = mode === 'page' ? 1 : Math.max(1, Math.min(MAX_CRAWL_PAGES, Math.floor(maxPages) || 25));
  const scope = scopeFor(start);
  const excluded = normalizeExcludePaths(opts.excludePaths ?? []);
  const isExcluded = (pathname: string) => {
    const p = pathname.toLowerCase();
    return excluded.some((x) => p === x || p.startsWith(`${x}/`));
  };
  const inScope = (href: string) => {
    try {
      const u = new URL(href);
      return ['http:', 'https:'].includes(u.protocol) && bareHost(u.hostname) === scope.host && u.pathname.startsWith(scope.prefix) && !SKIP_EXT.test(u.pathname) && !isExcluded(u.pathname);
    } catch {
      return false;
    }
  };
  const allowed = await loadRobots(start.origin);

  const startHref = cleanUrl(new URL(start.toString()));
  const queue: string[] = [startHref];
  const seen = new Set<string>([visitKey(startHref)]);
  const pages: CrawledPage[] = [];
  const skipped: { url: string; reason: string }[] = [];
  const texts = new Set<string>();
  const deadline = Date.now() + TIME_BUDGET_MS;
  let inFlight = 0;
  let sitemapUsed = mode === 'page';
  let readerUsed = 0;

  const enqueue = (href: string) => {
    const key = visitKey(href);
    if (seen.has(key) || !inScope(href) || queue.length > limit * 10) return;
    seen.add(key);
    queue.push(href);
  };

  const seedFromSitemap = async () => {
    try {
      const res = await safeFetch(`${start.origin}/sitemap.xml`, 'application/xml,text/xml');
      if (!res.ok) return;
      const xml = (await res.text()).slice(0, 2_000_000);
      for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
        if (!/\.xml(\?|$)/i.test(m[1])) enqueue(cleanUrl(new URL(m[1])));
      }
    } catch { /* no sitemap */ }
  };

  const visit = async (href: string) => {
    const u = new URL(href);
    if (!allowed(u.pathname + u.search)) { skipped.push({ url: href, reason: 'blocked by the site’s robots.txt' }); return; }
    const r = await fetchHtml(href);
    if ('error' in r) { skipped.push({ url: href, reason: r.error }); return; }
    if (bareHost(new URL(r.finalUrl).hostname) !== scope.host) { skipped.push({ url: href, reason: 'redirected to another website' }); return; }
    if (r.finalUrl !== href) seen.add(visitKey(r.finalUrl));
    const extracted = extract(r.html, r.finalUrl, pages.length === 0);
    let { title, text } = extracted;
    if (mode === 'site') extracted.links.forEach(enqueue);
    if (extracted.needsScripts) {
      const fallback = [text, extracted.embedded].filter(Boolean).join('\n\n').slice(0, MAX_PAGE_CHARS);
      const limitHit = readerUsed >= MAX_READER_PAGES;
      if (!limitHit) readerUsed++;
      const rendered = limitHit ? null : await readViaReader(r.finalUrl);
      if (rendered && rendered.text.length >= MIN_PAGE_CHARS && rendered.text.length > extracted.bodyChars) {
        text = rendered.text;
        if (rendered.title && (!title || title === r.finalUrl)) title = rendered.title;
        if (mode === 'site') {
          for (const l of rendered.links) {
            try { enqueue(cleanUrl(new URL(l, r.finalUrl))); } catch { /* ignore malformed links */ }
          }
        }
      } else if (fallback.length >= MIN_PAGE_CHARS) {
        text = fallback;
      } else {
        skipped.push({ url: r.finalUrl, reason: limitHit ? 'needs JavaScript to show its text (browser-reading limit for this crawl reached)' : 'no readable text, even after loading it in a browser' });
        return;
      }
    }
    const fingerprint = text.slice(0, 1500);
    if (texts.has(fingerprint)) return;
    texts.add(fingerprint);
    if (pages.length < limit) {
      pages.push({ url: r.finalUrl, title, text });
      try { opts.onProgress?.(pages.length); } catch { /* progress is best-effort */ }
    }
  };

  const worker = async () => {
    while (pages.length < limit && Date.now() < deadline) {
      const next = queue.shift();
      if (!next) {
        if (inFlight === 0) {
          if (sitemapUsed) return;
          sitemapUsed = true;
          inFlight++;
          try { await seedFromSitemap(); } finally { inFlight--; }
          continue;
        }
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      inFlight++;
      try { await visit(next); } finally { inFlight--; }
    }
  };

  await Promise.all(Array.from({ length: mode === 'page' ? 1 : CONCURRENCY }, worker));
  return { pages, skipped };
}
