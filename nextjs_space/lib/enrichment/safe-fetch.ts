/**
 * SSRF-safe page reader for enrichment (modelled on lib/mail/practice-research).
 * Public IPv4 only, DNS answer pinned on the socket, every redirect re-checked,
 * 1 MB / 9 s caps, HTML only. Tries https first, then http on port 80.
 */
import { resolve4 } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { request as httpRequest } from 'node:http';
import { BlockList, isIP } from 'node:net';

const blocked = new BlockList();
for (const [ip, prefix] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) blocked.addSubnet(ip, prefix, 'ipv4');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 9000;

export interface FetchedPage {
  html: string;
  url: URL;
}

function assertPublicUrl(url: URL) {
  const okProto = (url.protocol === 'https:' && (!url.port || url.port === '443')) || (url.protocol === 'http:' && (!url.port || url.port === '80'));
  if (!okProto || url.username || url.password || isIP(url.hostname) || !url.hostname.includes('.') || url.hostname.endsWith('.local') || url.hostname.endsWith('.internal')) {
    throw new Error('Not a public website');
  }
}

async function readOnce(url: URL, redirects: number, plainText = false): Promise<FetchedPage> {
  assertPublicUrl(url);
  const addresses = await Promise.race([
    resolve4(url.hostname),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), 3000)),
  ]);
  if (!addresses.length || addresses.some((ip) => blocked.check(ip, 'ipv4'))) throw new Error('Non-public destination');
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
  const result = await new Promise<{ html: string; location?: string }>((resolve, reject) => {
    const req = request(url, {
      method: 'GET',
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9', 'Accept-Encoding': 'identity' },
      lookup: (_host, opts, cb) => {
        const done = cb as (error: NodeJS.ErrnoException | null, address: string | { address: string; family: number }[], family?: number) => void;
        if (opts.all) done(null, [{ address: addresses[0], family: 4 }]);
        else done(null, addresses[0], 4);
      },
    }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); resolve({ html: '', location: res.headers.location }); return; }
      const type = String(res.headers['content-type'] || '');
      if (res.statusCode !== 200 || !(plainText ? /text\/plain/i : /text\/html|application\/xhtml/i).test(type)) { res.resume(); reject(new Error(`Page unavailable (${res.statusCode})`)); return; }
      let bytes = 0;
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > MAX_BYTES) { req.destroy(new Error('Page too large')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => resolve({ html: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    const timeout = setTimeout(() => req.destroy(new Error('Page timeout')), TIMEOUT_MS);
    req.on('close', () => clearTimeout(timeout));
    req.on('error', reject);
    req.end();
  });
  if (result.location) {
    if (redirects >= 3) throw new Error('Too many redirects');
    return readOnce(new URL(result.location, url), redirects + 1, plainText);
  }
  if (/<title>[^<]*(just a moment|access denied|attention required|verify you are human|captcha)[^<]*<\/title>/i.test(result.html)) {
    throw new Error('Bot challenge');
  }
  return { html: result.html, url };
}

/** "example.com/about" → URL, or null when it is not a usable web address. */
export function toSiteUrl(raw?: string | null): URL | null {
  const s = (raw || '').trim();
  if (!s || /\s/.test(s)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    assertPublicUrl(url);
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

/** Fetch a page; when https fails for the same host, retry once over http. */
export async function fetchPage(input: string | URL): Promise<FetchedPage> {
  const url = typeof input === 'string' ? toSiteUrl(input) : input;
  if (!url) throw new Error('Not a public website');
  try {
    return await readOnce(url, 0);
  } catch (e) {
    if (url.protocol !== 'https:' || (e instanceof Error && /Non-public|Not a public|Bot challenge/.test(e.message))) throw e;
    const http = new URL(url.href);
    http.protocol = 'http:';
    return readOnce(http, 0);
  }
}

/** One attempt only; callers must stop on provider blocks instead of trying another protocol. */
export async function fetchPageOnce(input: string | URL): Promise<FetchedPage> {
  const url = typeof input === 'string' ? toSiteUrl(input) : input;
  if (!url) throw new Error('Not a public website');
  return readOnce(url, 0);
}

/** Same socket-pinned reader, text/plain only, for robots policy. No protocol fallback. */
export async function fetchPublicTextOnce(url: URL): Promise<FetchedPage> { return readOnce(url, 0, true); }

/** "www.Example.com" → "example.com" (last two labels; enough for US practice domains). */
export function baseDomain(host: string): string {
  const parts = host.toLowerCase().replace(/^www\./, '').split('.').filter(Boolean);
  return parts.slice(-2).join('.');
}
