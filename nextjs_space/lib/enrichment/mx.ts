/** Does the email's domain accept mail at all? (MX record, or an A record as RFC 5321 fallback.) */
import { resolveMx, resolve4 } from 'node:dns/promises';

const cache = new Map<string, { at: number; ok: boolean | null }>();
const TTL_MS = 6 * 60 * 60 * 1000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('DNS timeout')), ms))]);
}

/** true = accepts mail, false = domain has no mail route, null = could not tell (DNS timeout). */
export async function domainAcceptsMail(domain: string): Promise<boolean | null> {
  const d = domain.toLowerCase().trim();
  const hit = cache.get(d);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.ok;
  let ok: boolean | null;
  try {
    const mx = await withTimeout(resolveMx(d), 4000);
    ok = mx.some((r) => r.exchange && r.exchange !== '.');
  } catch (e: any) {
    if (e?.code === 'ENOTFOUND' || e?.code === 'ENODATA') {
      try { ok = (await withTimeout(resolve4(d), 3000)).length > 0; } catch { ok = false; }
    } else {
      ok = null;
    }
  }
  cache.set(d, { at: Date.now(), ok });
  return ok;
}
