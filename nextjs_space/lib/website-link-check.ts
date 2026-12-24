import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

// Verifies that a member's own website link (Brand Kit "Website (optional)") points at a
// live public site before My Website shows it. Public hosts only, short timeout, cached.

export interface WebsiteLinkCheck {
  url: string;
  host: string;
  verified: boolean;
}

const TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; result: WebsiteLinkCheck }>();

export function normalizeWebsiteUrl(raw: string): URL | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    if (!url.hostname.includes('.') || url.hostname.endsWith('.local') || url.hostname.endsWith('.internal')) return null;
    return url;
  } catch {
    return null;
  }
}

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const v6 = address.toLowerCase();
  if (v6.startsWith('::ffff:')) return isPrivateAddress(v6.slice(7));
  return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80');
}

async function isPublicHost(hostname: string): Promise<boolean> {
  try {
    if (isIP(hostname)) return !isPrivateAddress(hostname);
    const addresses = await lookup(hostname, { all: true });
    return addresses.length > 0 && addresses.every((a) => !isPrivateAddress(a.address));
  } catch {
    return false;
  }
}

// A live site answers with a non-error page; 401/403/405/429 mean a live server that
// blocks automated checks, which still proves the link is real.
function isLiveStatus(status: number): boolean {
  return (status >= 200 && status < 400) || [401, 403, 405, 429].includes(status);
}

async function probe(start: URL): Promise<boolean> {
  let current = start;
  for (let hop = 0; hop < 4; hop++) {
    if (!(await isPublicHost(current.hostname))) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NPSproutLinkCheck/1.0)', Accept: 'text/html,*/*' },
        cache: 'no-store',
      });
      res.body?.cancel().catch(() => {});
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) return false;
        const next = new URL(location, current);
        if (next.protocol !== 'https:' && next.protocol !== 'http:') return false;
        current = next;
        continue;
      }
      return isLiveStatus(res.status);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
  return false;
}

export async function checkWebsiteLink(raw: string): Promise<WebsiteLinkCheck | null> {
  const url = normalizeWebsiteUrl(raw);
  if (!url) return null;
  const key = url.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.result;
  const result: WebsiteLinkCheck = { url: key, host: url.hostname.replace(/^www\./, ''), verified: await probe(url) };
  cache.set(key, { at: Date.now(), result });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return result;
}
