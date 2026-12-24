import { domainToASCII } from 'node:url';
import { isIP } from 'node:net';

export class DomainError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

/** Normalize user input; never interpret credentials, paths or internal hosts as domains. */
export function normalizeDomain(input: unknown): { domain: string; hostname: string } {
  if (typeof input !== 'string') throw new DomainError('Enter a domain name only, such as yourpractice.com.');
  const value = input.trim();
  if (!value || value.length > 253 || /[\s/:@?#\\]/.test(value)) throw new DomainError('Enter a domain name only, such as yourpractice.com.');
  const domain = domainToASCII(value.toLowerCase().replace(/^www\./, ''));
  if (!domain || domain.length > 249 || isIP(domain) || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(domain)) throw new DomainError('Enter a valid public domain name.');
  const reserved = ['npsprout.com', 'abacusai.app', 'abacus.ai', 'localhost', 'local', 'internal', 'test', 'invalid', 'example', 'onion', 'home.arpa'];
  for (const value of [process.env.SITES_CNAME_TARGET, process.env.NEXTAUTH_URL]) {
    if (!value) continue;
    try { reserved.push(new URL(value.includes('://') ? value : `https://${value}`).hostname); } catch { /* readiness is checked separately */ }
  }
  if (reserved.some(host => domain === host || domain.endsWith(`.${host}`) || host.endsWith(`.${domain}`))) throw new DomainError('Use your own practice domain, not an NP Sprout or internal address.');
  return { domain, hostname: `www.${domain}` };
}

/** Presence/format only, never a claim that credentials or hosting have been verified. */
export function hostingReady(): boolean {
  const target = process.env.SITES_CNAME_TARGET || '';
  return Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim() && /^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ZONE_ID || '') && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(target) && target.length <= 253 && (process.env.SITES_PROXY_SECRET?.length || 0) >= 32 && (process.env.CRON_SECRET?.length || 0) >= 32);
}

export type DomainDnsRecord = { type: 'CNAME' | 'TXT'; host: string; value: string };
