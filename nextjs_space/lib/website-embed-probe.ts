/**
 * Server-only network probe for scheduler embeds.
 *
 * Follows up to 5 redirects manually (https only, every hop DNS-checked so a
 * public name can't point at a private address), normalises the final URL to
 * the provider's embed URL, then fetches that URL and reads its framing
 * headers. Whole probe is bounded to ~4 seconds per request.
 */
import { promises as dns } from 'dns';
import {
  normalizeEmbedUrl, framingVerdict, parseHttpsUrl, isPrivateHostname, isPrivateIp,
  detectProvider, PROVIDER_LABELS, PROVIDER_EMBED_HELP, type EmbedProvider,
} from '@/lib/website-embed-providers';

export interface EmbedProbeResult {
  ok: boolean;
  embeddable: boolean;
  inputUrl: string;
  finalUrl: string | null;
  embedUrl: string | null;
  provider: EmbedProvider;
  providerLabel: string;
  reason?: string;
  help?: string;
}

const MAX_HOPS = 5;
const TIMEOUT_MS = 4000;

async function hostIsSafe(host: string): Promise<boolean> {
  if (isPrivateHostname(host)) return false;
  try {
    const addrs = await dns.lookup(host, { all: true });
    return addrs.length > 0 && addrs.every((a) => !isPrivateIp(a.address));
  } catch {
    return false;
  }
}

async function fetchOnce(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PracticeSiteEmbedCheck/1.0)', Accept: 'text/html' },
      cache: 'no-store',
    });
  } finally {
    clearTimeout(t);
  }
}

/** Follow redirects (https only). Returns the final response + URL. */
async function follow(start: string): Promise<{ url: string; res: Response } | { error: string }> {
  let current = start;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const u = parseHttpsUrl(current);
    if (!u) return { error: 'the link redirected to a non-https address' };
    if (!(await hostIsSafe(u.hostname))) return { error: 'that address can’t be reached from your website' };
    let res: Response;
    try {
      res = await fetchOnce(u.toString());
    } catch {
      return { error: 'the scheduler did not answer in time' };
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      try { await res.body?.cancel(); } catch { /* ignore */ }
      if (!loc) return { error: 'the link redirected without a destination' };
      current = new URL(loc, u).toString();
      continue;
    }
    return { url: u.toString(), res };
  }
  return { error: 'the link redirected too many times' };
}

export async function probeEmbed(input: string): Promise<EmbedProbeResult> {
  const parsed = parseHttpsUrl(input);
  const base = {
    inputUrl: input,
    provider: parsed ? detectProvider(parsed) : ('other' as EmbedProvider),
  };
  const fail = (reason: string, extra: Partial<EmbedProbeResult> = {}): EmbedProbeResult => ({
    ok: false, embeddable: false, finalUrl: null, embedUrl: null, ...base,
    providerLabel: PROVIDER_LABELS[extra.provider || base.provider], reason, help: PROVIDER_EMBED_HELP[extra.provider || base.provider], ...extra,
  });
  if (!parsed) return fail('the link must be a complete https:// address');

  // 1) Resolve short links / redirects to the real page.
  const first = await follow(parsed.toString());
  if ('error' in first) return fail(first.error);
  try { await first.res.body?.cancel(); } catch { /* ignore */ }
  const finalUrl = first.url;
  if (first.res.status >= 400) return fail(`the page answered with an error (${first.res.status})`, { finalUrl });

  // 2) Normalise to the provider's embeddable URL.
  const norm = normalizeEmbedUrl(finalUrl);
  if (!norm) return fail('the link could not be read', { finalUrl });
  const provider = norm.provider;

  // 3) Fetch the embed URL and read its framing headers.
  const second = norm.embedUrl === finalUrl ? first : await follow(norm.embedUrl);
  if ('error' in second) return fail(second.error, { finalUrl, provider });
  try { await second.res.body?.cancel(); } catch { /* ignore */ }
  if (second.res.status >= 400) return fail(`the embed page answered with an error (${second.res.status})`, { finalUrl, provider });
  const verdict = framingVerdict({ xfo: second.res.headers.get('x-frame-options'), csp: second.res.headers.get('content-security-policy') });
  return {
    ok: true,
    embeddable: verdict.embeddable,
    inputUrl: input,
    finalUrl,
    embedUrl: verdict.embeddable ? second.url : null,
    provider,
    providerLabel: PROVIDER_LABELS[provider],
    reason: verdict.reason,
    help: verdict.embeddable ? undefined : PROVIDER_EMBED_HELP[provider],
  };
}
