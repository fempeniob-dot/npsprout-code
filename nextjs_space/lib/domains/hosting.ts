import 'server-only';
import { DomainError, hostingReady, normalizeDomain, type DomainDnsRecord } from './validation';

export type HostedDomain = {
  id: string;
  hostname: string;
  status: string;
  ssl: {
    status: string;
    method?: string;
    type?: string;
    settings?: Record<string, unknown>;
    certificate_authority?: string;
    bundle_method?: string;
    wildcard?: boolean;
    validation_records?: { txt_name?: string; txt_value?: string }[];
  };
  ownership_verification?: { type: string; name: string; value: string };
};

export interface HostingAdapter {
  addHostname(hostname: string): Promise<HostedDomain>;
  getHostnameStatus(id: string): Promise<HostedDomain>;
  refreshValidation(id: string): Promise<HostedDomain>;
  removeHostname(id: string): Promise<void>;
}

function hostnamePath(id: string): string {
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(id)) throw new DomainError('Invalid hosting reference.');
  return `/custom_hostnames/${encodeURIComponent(id)}`;
}

async function cf<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (!hostingReady()) throw new DomainError('Domain hosting is not configured yet. Please contact the NP Sprout team.', 503);
  let response: Response;
  try {
    response = await fetch(`https://api.cloudflare.com/client/v4/zones/${process.env.CLOUDFLARE_ZONE_ID}${path}`, {
      method,
      headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new DomainError('The hosting provider could not be reached. Please retry later.', 502);
  }
  if (method === 'DELETE' && response.status === 404) return undefined as T;
  const data = await response.json().catch(() => null);
  // Never pass provider payloads, headers or credentials to logs or clients.
  if (!response.ok || data?.success !== true || data.result == null) throw new DomainError('The hosting provider could not complete this request. Please retry later.', 502);
  return data.result as T;
}

function validateResult(value: HostedDomain): HostedDomain {
  if (!value || typeof value.id !== 'string' || typeof value.hostname !== 'string' || typeof value.status !== 'string' || typeof value.ssl?.status !== 'string') throw new DomainError('The hosting provider returned an incomplete response. Please retry later.', 502);
  return value;
}

export const cloudflareHosting: HostingAdapter = {
  async addHostname(hostname) {
    const normalized = normalizeDomain(hostname);
    if (normalized.hostname !== hostname) throw new DomainError('Hosting requires the normalized www address.');
    // Recover a successful provider call whose local persistence was interrupted.
    // Callers must serialize operations per domain before invoking this adapter.
    const existing = await cf<HostedDomain[]>(`/custom_hostnames?hostname=${encodeURIComponent(hostname)}`);
    if (!Array.isArray(existing)) throw new DomainError('The hosting provider returned an incomplete response.', 502);
    const match = existing.find(row => row.hostname === hostname);
    if (match) return validateResult(match);
    const created = validateResult(await cf<HostedDomain>('/custom_hostnames', 'POST', { hostname, ssl: { method: 'http', type: 'dv' } }));
    if (created.hostname !== hostname) throw new DomainError('The hosting provider returned a different address.', 502);
    return created;
  },
  async getHostnameStatus(id) {
    const value = validateResult(await cf<HostedDomain>(hostnamePath(id)));
    if (value.id !== id) throw new DomainError('The hosting provider returned a different reference.', 502);
    return value;
  },
  async refreshValidation(id) {
    const current = await cloudflareHosting.getHostnameStatus(id);
    if (!current.ssl.method || !current.ssl.type) throw new DomainError('The current certificate configuration is unavailable.', 502);
    // Configuration-neutral refresh: keep all supported writable SSL options.
    const { method, type, settings, certificate_authority, bundle_method, wildcard } = current.ssl;
    const refreshed = validateResult(await cf<HostedDomain>(hostnamePath(id), 'PATCH', {
      ssl: { method, type, ...(settings ? { settings } : {}), ...(certificate_authority ? { certificate_authority } : {}), ...(bundle_method ? { bundle_method } : {}), ...(wildcard === undefined ? {} : { wildcard }) },
    }));
    if (refreshed.id !== id || refreshed.hostname !== current.hostname) throw new DomainError('The hosting provider returned a different reference.', 502);
    return refreshed;
  },
  async removeHostname(id) { await cf(hostnamePath(id), 'DELETE'); },
};

export function validationRecords(host: HostedDomain): DomainDnsRecord[] {
  const records: DomainDnsRecord[] = [];
  if (host.ownership_verification?.type?.toLowerCase() === 'txt' && host.ownership_verification.name && host.ownership_verification.value) records.push({ type: 'TXT', host: host.ownership_verification.name, value: host.ownership_verification.value });
  for (const record of host.ssl.validation_records || []) if (record.txt_name && record.txt_value) records.push({ type: 'TXT', host: record.txt_name, value: record.txt_value });
  return records.filter((row, index) => records.findIndex(other => other.type === row.type && other.host === row.host && other.value === row.value) === index);
}
