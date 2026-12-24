/**
 * Scheduler / booking providers the Site Agent knows how to embed.
 *
 * Pure helpers (client- AND server-safe): detect the provider from a URL,
 * normalise a share link to the provider's embeddable URL, and read the
 * framing headers a probe returned. The network probe itself lives in
 * lib/website-embed-probe.ts (server only).
 */

export type EmbedProvider = 'google' | 'calendly' | 'acuity' | 'simplepractice' | 'intakeq' | 'jane' | 'other';

export const PROVIDER_LABELS: Record<EmbedProvider, string> = {
  google: 'Google Calendar appointment schedule',
  calendly: 'Calendly',
  acuity: 'Acuity Scheduling',
  simplepractice: 'SimplePractice',
  intakeq: 'IntakeQ',
  jane: 'Jane',
  other: 'your scheduler',
};

/** Where to find the official embed link when a share link can't be framed. */
export const PROVIDER_EMBED_HELP: Record<EmbedProvider, string> = {
  google: 'In Google Calendar open your appointment schedule → Share → Website embed, and paste that link.',
  calendly: 'In Calendly open the event → Share → Add to website → Inline embed, and paste the link from that code.',
  acuity: 'In Acuity open Scheduling Page Link → Embed, and paste the link from that code.',
  simplepractice: 'In SimplePractice open Client Portal → Booking widget → Website embed, and paste that link.',
  intakeq: 'In IntakeQ open Booking → Booking widget → Embed, and paste that link.',
  jane: 'In Jane open Settings → Online Booking → Embed, and paste that link.',
  other: 'Look for an “embed” or “add to website” option in your scheduler and paste that link.',
};

const HOSTS: Array<[EmbedProvider, RegExp]> = [
  ['google', /(^|\.)calendar\.app\.google$|(^|\.)calendar\.google\.com$/i],
  ['calendly', /(^|\.)calendly\.com$/i],
  ['acuity', /(^|\.)acuityscheduling\.com$|(^|\.)as\.me$/i],
  ['simplepractice', /(^|\.)clientsecure\.me$|(^|\.)simplepractice\.com$/i],
  ['intakeq', /(^|\.)intakeq\.com$/i],
  ['jane', /(^|\.)janeapp\.com$/i],
];

export function parseHttpsUrl(raw: unknown): URL | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(/[)\].,;]+$/, '');
  if (!s || s.length > 2000) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' || !u.hostname || u.username || u.password) return null;
    return u;
  } catch {
    return null;
  }
}

export function detectProvider(raw: string | URL): EmbedProvider {
  const u = typeof raw === 'string' ? parseHttpsUrl(raw) : raw;
  if (!u) return 'other';
  for (const [p, re] of HOSTS) if (re.test(u.hostname)) return p;
  return 'other';
}

/** True for links that must be followed (short links) before they can be normalised. */
export function needsRedirectResolution(raw: string): boolean {
  const u = parseHttpsUrl(raw);
  if (!u) return false;
  return /(^|\.)calendar\.app\.google$/i.test(u.hostname) || /(^|\.)as\.me$/i.test(u.hostname);
}

/**
 * Turn a share link into the provider's embeddable URL. Never invents a URL:
 * when nothing is known about the provider the link is returned unchanged.
 */
export function normalizeEmbedUrl(raw: string): { provider: EmbedProvider; embedUrl: string } | null {
  const u = parseHttpsUrl(raw);
  if (!u) return null;
  const provider = detectProvider(u);
  if (provider === 'google' && /calendar\.google\.com$/i.test(u.hostname)) {
    // .../appointments/schedules/<ID>  (with or without /calendar and /u/<n>)
    const m = u.pathname.match(/appointments\/schedules\/([A-Za-z0-9_-]+)/);
    if (m) return { provider, embedUrl: `https://calendar.google.com/calendar/appointments/schedules/${m[1]}?gv=true` };
    return { provider, embedUrl: u.toString() };
  }
  if (provider === 'calendly') {
    u.searchParams.set('hide_gdpr_banner', '1');
    return { provider, embedUrl: u.toString() };
  }
  return { provider, embedUrl: u.toString() };
}

/** Read X-Frame-Options / CSP frame-ancestors. Returns a reason when framing is blocked. */
export function framingVerdict(headers: { xfo?: string | null; csp?: string | null }): { embeddable: boolean; reason?: string } {
  const xfo = (headers.xfo || '').trim().toLowerCase();
  if (xfo === 'deny' || xfo === 'sameorigin' || xfo.startsWith('allow-from')) {
    return { embeddable: false, reason: `the page sends X-Frame-Options: ${xfo.toUpperCase()}` };
  }
  const csp = (headers.csp || '').toLowerCase();
  const fa = csp.split(/[;,]/).map((d) => d.trim()).find((d) => d.startsWith('frame-ancestors'));
  if (fa) {
    const sources = fa.replace('frame-ancestors', '').trim().split(/\s+/).filter(Boolean);
    if (!sources.length || sources.includes("'none'") || (sources.every((s) => s === "'self'"))) {
      return { embeddable: false, reason: 'the page only allows itself to be framed (CSP frame-ancestors)' };
    }
    if (!sources.includes('*') && !sources.some((s) => s.startsWith('https:') && !s.includes('.'))) {
      return { embeddable: false, reason: 'the page only allows specific sites to frame it (CSP frame-ancestors)' };
    }
  }
  return { embeddable: true };
}

/** Blocks localhost / private-network hostnames written literally (SSRF guard, step 1). */
export function isPrivateHostname(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  return isPrivateIp(h);
}

export function isPrivateIp(ip: string): boolean {
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(ip)) return true;
  const m = ip.match(/^172\.(\d+)\./);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip)) return true;
  if (ip === '::1' || ip === '::' || /^f[cd][0-9a-f]{2}:/i.test(ip) || /^fe80:/i.test(ip) || /^::ffff:(127|10|192\.168)\./i.test(ip)) return true;
  return false;
}

/** Find the first scheduler-looking https link in free text. */
export function findSchedulerUrl(text: string): string | null {
  const urls = text.match(/https:\/\/[^\s<>"']+/gi) || [];
  for (const raw of urls) {
    const u = parseHttpsUrl(raw);
    if (u && detectProvider(u) !== 'other') return u.toString();
  }
  return null;
}
