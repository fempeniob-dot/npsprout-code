import { resolve4 } from 'node:dns/promises';
import { request } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { load } from 'cheerio';

export type PracticeResearch = { status: 'read' | 'unavailable' | 'missing'; url: string | null; text: string; note: string };
const blocked = new BlockList();
for (const [ip, prefix] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) blocked.addSubnet(ip, prefix, 'ipv4');

// Only HTTPS public IPv4 destinations. Pin the checked DNS answer on the actual
// socket to prevent DNS rebinding; check every redirect, cap response size/time.
async function readPage(url: URL, redirects = 0): Promise<{ html: string; url: URL }> {
  if (url.protocol !== 'https:' || (url.port && url.port !== '443') || url.username || url.password || isIP(url.hostname) || !url.hostname.includes('.')) throw new Error('Not a public HTTPS website');
  const addresses = await Promise.race([resolve4(url.hostname), new Promise<never>((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), 3000))]);
  if (!addresses.length || addresses.some(ip => blocked.check(ip, 'ipv4'))) throw new Error('Non-public destination');
  const result = await new Promise<{ html: string; location?: string }>((resolve, reject) => {
    const req = request(url, { method: 'GET', headers: { 'User-Agent': 'PracticeIntroduction/1.0', Accept: 'text/html', 'Accept-Encoding': 'identity' }, lookup: (_host, opts, cb) => {
      const done = cb as (error: NodeJS.ErrnoException | null, address: string | { address: string; family: number }[], family?: number) => void;
      if (opts.all) done(null, [{ address: addresses[0], family: 4 }]);
      else done(null, addresses[0], 4);
    } }, res => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); resolve({ html: '', location: res.headers.location }); return; }
      if (res.statusCode !== 200 || !res.headers['content-type']?.includes('text/html')) { res.resume(); reject(new Error(`Website unavailable (${res.statusCode})`)); return; }
      let bytes = 0; const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => { bytes += chunk.length; if (bytes > 1024 * 1024) { req.destroy(new Error('Website too large')); return; } chunks.push(chunk); });
      res.on('end', () => resolve({ html: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    const timeout = setTimeout(() => req.destroy(new Error('Website timeout')), 6500);
    req.on('close', () => clearTimeout(timeout)); req.on('error', reject); req.end();
  });
  if (result.location) {
    if (redirects >= 2) throw new Error('Too many redirects');
    return readPage(new URL(result.location, url), redirects + 1);
  }
  return { html: result.html, url };
}

export async function researchPractice(website?: string | null): Promise<PracticeResearch> {
  if (!website?.trim()) return { status: 'missing', url: null, text: '', note: 'No public website saved for this practice. AI will use the saved practice details only.' };
  try {
    const raw = website.trim().replace(/^http:\/\//i, 'https://');
    const url = new URL(raw.startsWith('https://') ? raw : `https://${raw}`);
    const page = await readPage(url);
    const $ = load(page.html);
    $('script,style,nav,footer,form,iframe,noscript,svg, [hidden], [aria-hidden="true"]').remove();
    const title = $('title').text();
    const description = $('meta[name="description"]').attr('content') || '';
    const text = `${title}\n${description}\n${$('main').length ? $('main').text() : $('body').text()}`.replace(/\s+/g, ' ').trim().slice(0, 6000);
    if (text.length < 100 || /verify you are human|access denied|just a moment|captcha/i.test(title)) throw new Error('Website content unavailable');
    return { status: 'read', url: page.url.href, text, note: 'Read the saved public practice website for this draft. Check that this source belongs to your recipient.' };
  } catch (error) {
    console.error('[Mail research] public website unavailable:', error instanceof Error ? error.message : 'Unknown error');
    return { status: 'unavailable', url: null, text: '', note: 'The saved website could not be read. AI used saved practice details only; no online claims were added.' };
  }
}
