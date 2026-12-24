import { createHmac, timingSafeEqual } from 'crypto';
const secret = () => process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
export function metricToken(siteId: string, now = Date.now()) {
  const key = secret(); if (!key) return null;
  const payload = `${siteId}.${Math.floor(now / 86400000)}`;
  return `${payload}.${createHmac('sha256', key).update(`website-metrics:${payload}`).digest('hex')}`;
}
export function verifyMetricToken(token: string, now = Date.now()): string | null {
  const [id, day, signature, extra] = token.split('.');
  const age = Math.floor(now / 86400000) - Number(day);
  if (!id || !/^[a-z0-9]+$/i.test(id) || extra || !signature || !/^[a-f0-9]{64}$/.test(signature) || !Number.isInteger(Number(day)) || age < 0 || age > 1) return null;
  const expected = metricToken(id, Number(day) * 86400000)?.split('.')[2];
  return expected && timingSafeEqual(Buffer.from(expected), Buffer.from(signature)) ? id : null;
}
const buckets = new Map<string, { start: number; count: number }>();
// Transient hashed rate-limit keys only. No visitor identifiers are stored in analytics.
export function allowMetric(address: string, siteId: string, now = Date.now()) {
  const key = createHmac('sha256', secret() || 'local').update(`${siteId}:${address}`).digest('hex');
  const prior = buckets.get(key);
  if (prior && now - prior.start < 60000) { prior.count++; return prior.count <= 60; }
  if (buckets.size >= 5000) { for (const [k,v] of buckets) if (now - v.start >= 60000) buckets.delete(k); if (buckets.size >= 5000) return false; }
  buckets.set(key, { start:now, count:1 }); return true;
}
