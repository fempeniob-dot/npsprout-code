/**
 * Self-serve custom domains for member practice sites.
 *
 * Flow: member enters a domain → we store it with a fresh ownership token and
 * show two DNS records → the member adds them at their registrar → a probe
 * (member "Check now" or the hourly job) reads public DNS → status moves
 * requested → verified. The final hop (serving the site on that hostname with
 * a certificate) is activated by an admin, which sets status 'connected'.
 * Nothing here calls a hosting or DNS provider; it only reads public DNS.
 */
import dns from 'node:dns/promises';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';

export const DOMAIN_RE = /^(?=.{4,253}$)(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;

export type DomainStatus = 'requested' | 'verified' | 'connected';

export type DnsRecord = { type: 'CNAME' | 'TXT'; host: string; value: string; note: string };

export type DomainCheck = {
  txt: boolean;
  cname: boolean;
  foundCname: string | null;
  foundTxt: string[];
  checkedAt: string;
};

/** Hostname member sites are served from once Cloudflare for SaaS is wired; CNAME target until then. */
export function cnameTarget(): string {
  return (process.env.CUSTOM_DOMAIN_CNAME_TARGET || 'sites.npsprout.com').toLowerCase();
}

export function cleanDomain(raw: string): string {
  return String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
}

export function newToken(): string {
  return randomBytes(12).toString('hex');
}

export function txtHost(domain: string): string {
  return `_npsprout.${domain}`;
}

export function expectedRecords(domain: string, token: string): DnsRecord[] {
  return [
    { type: 'CNAME', host: `www.${domain}`, value: cnameTarget(), note: 'Points your site at us.' },
    { type: 'TXT', host: txtHost(domain), value: `npsprout-verify=${token}`, note: 'Proves the domain is yours.' },
  ];
}

function stripDot(s: string) {
  return s.toLowerCase().replace(/\.$/, '');
}

/** Read-only probe of public DNS for the two expected records. */
export async function probeDomain(domain: string, token: string): Promise<DomainCheck> {
  const target = cnameTarget();
  const [cnames, txts] = await Promise.all([
    dns.resolveCname(`www.${domain}`).catch(() => [] as string[]),
    dns.resolveTxt(txtHost(domain)).catch(() => [] as string[][]),
  ]);
  const foundCname = cnames.length ? stripDot(cnames[0]) : null;
  const foundTxt = txts.map((parts) => parts.join(''));
  return {
    cname: cnames.some((c) => stripDot(c) === target),
    txt: foundTxt.some((v) => v.trim() === `npsprout-verify=${token}`),
    foundCname,
    foundTxt,
    checkedAt: new Date().toISOString(),
  };
}

type Row = {
  id: string;
  customDomain: string | null;
  customDomainStatus: string | null;
  customDomainToken: string | null;
  customDomainVerifiedAt: Date | null;
};

/** Persist a fresh verification token for a legacy request that has none. */
export async function ensureToken(id: string): Promise<string> {
  const token = newToken();
  await prisma.websiteSettings.update({ where: { id }, data: { customDomainToken: token } });
  return token;
}

/**
 * Probe one site's domain and persist the result.
 * requested → verified when both records resolve; verified → requested if they
 * later disappear. 'connected' is never changed by a probe.
 */
export async function runDomainCheck(row: Row): Promise<{ status: DomainStatus | null; check: DomainCheck | null }> {
  if (!row.customDomain || !row.customDomainStatus) return { status: null, check: null };
  // Requests made before verification existed have no token yet: mint one so the
  // member sees a TXT value and the probe has something to look for.
  const token = row.customDomainToken ?? (await ensureToken(row.id));
  const check = await probeDomain(row.customDomain, token);
  const passes = check.cname && check.txt;
  let status = row.customDomainStatus as DomainStatus;
  if (status === 'requested' && passes) status = 'verified';
  else if (status === 'verified' && !passes) status = 'requested';
  await prisma.websiteSettings.update({
    where: { id: row.id },
    data: {
      customDomainStatus: status,
      customDomainCheckedAt: new Date(),
      customDomainCheck: check,
      customDomainVerifiedAt: passes && !row.customDomainVerifiedAt ? new Date() : undefined,
    },
  });
  return { status, check };
}

/** Public origin for a member site: their domain once connected, else null. */
export function connectedOrigin(s: { customDomain?: string | null; customDomainStatus?: string | null } | null | undefined): string | null {
  return s?.customDomain && s.customDomainStatus === 'connected' ? `https://${s.customDomain}` : null;
}
