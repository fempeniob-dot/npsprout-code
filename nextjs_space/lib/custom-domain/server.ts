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
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import type { DomainView } from '@/lib/website-workspace/contract';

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

export const DOMAIN_SELECT = { id: true, customDomain: true, customDomainStatus: true, customDomainToken: true, customDomainCheck: true } as const;
type ViewRow = { id: string; customDomain: string | null; customDomainStatus: string | null; customDomainToken: string | null; customDomainCheck: unknown };

/** Domain companies want the name without the domain itself: "www", not "www.willow.com". */
function shortHost(domain: string, name: string): string {
  const parts = domain.split('.'), ending = parts.length > 2 && parts[parts.length - 1].length === 2 && /^(co|com|org|net|ac|gov|edu)$/.test(parts[parts.length - 2]) ? 2 : 1;
  return [name, ...parts.slice(0, -(ending + 1))].join('.');
}

const LAST_RUN = 'website_domain_check_last_run';
/** The hourly job writes down that it looked at every waiting domain, so the screen only says "We check every hour" when that is so. */
export async function noteHourlyRun(): Promise<void> {
  const value = { at: new Date().toISOString() };
  await prisma.adminConfig.upsert({ where: { key: LAST_RUN }, create: { key: LAST_RUN, category: 'website', label: 'Last time every waiting domain was checked', value }, update: { value } });
}
async function checkedHourly(): Promise<boolean> {
  const at = ((await prisma.adminConfig.findUnique({ where: { key: LAST_RUN }, select: { value: true } }))?.value as { at?: string } | null)?.at;
  return !!at && Date.now() - new Date(at).getTime() < 2 * 60 * 60_000;
}

/** What the website settings show. */
export async function domainView(row: ViewRow | null | undefined): Promise<DomainView> {
  const name = row?.customDomain;
  if (!row || !name || !row.customDomainStatus) return { state: 'none' };
  if (row.customDomainStatus === 'connected') return { state: 'live', name };
  if (row.customDomainStatus === 'verified') return { state: 'team', name };
  const [cname, txt] = expectedRecords(name, row.customDomainToken ?? (await ensureToken(row.id))), check = row.customDomainCheck as Partial<DomainCheck> | null;
  return {
    state: 'records', name, hourly: await checkedHourly(),
    records: [{ type: 'TXT', host: shortHost(name, '_npsprout'), value: txt.value, found: check?.txt === true }, { type: 'CNAME', host: shortHost(name, 'www'), value: cname.value, found: check?.cname === true }],
  };
}

export const DOMAIN_REFUSED = 'This domain cannot be used. Check the spelling or try another one.';
/** Our own names are not a member's domain. */
export const usableDomain = (domain: string) => DOMAIN_RE.test(domain) && !/(^|\.)(npsprout\.com|abacusai\.app)$/.test(domain);
/** Saves the domain with new records. False: another practice uses it. One lock for all domains, so two members cannot save the same one at the same moment. */
export async function saveDomain(websiteId: string, domain: string): Promise<{ saved: boolean; isNew: boolean }> {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('website-custom-domain'))`;
    if (await tx.websiteSettings.findFirst({ where: { customDomain: domain, NOT: { id: websiteId } }, select: { id: true } })) return { saved: false, isNew: false };
    const site = await tx.websiteSettings.findUnique({ where: { id: websiteId }, select: { customDomain: true, customDomainToken: true } });
    if (site?.customDomain === domain && site.customDomainToken) return { saved: true, isNew: false };
    await tx.websiteSettings.update({ where: { id: websiteId }, data: { customDomain: domain, customDomainStatus: 'requested', customDomainRequestedAt: new Date(), customDomainToken: newToken(), customDomainCheckedAt: null, customDomainVerifiedAt: null, customDomainCheck: Prisma.DbNull } });
    return { saved: true, isNew: true };
  }, { maxWait: 5000, timeout: 15_000 });
}

/** Public origin for a member site: their domain once connected, else null. */
export function connectedOrigin(s: { customDomain?: string | null; customDomainStatus?: string | null } | null | undefined): string | null {
  return s?.customDomain && s.customDomainStatus === 'connected' ? `https://${s.customDomain}` : null;
}
