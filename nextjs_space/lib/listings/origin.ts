import type { NextRequest } from 'next/server';

/** Public origin for tracked links — prefers the request host, falls back to NEXTAUTH_URL. */
export function requestOrigin(req: NextRequest): string {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') || (host?.startsWith('localhost') ? 'http' : 'https');
  if (host) return `${proto}://${host}`;
  return (process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '');
}
