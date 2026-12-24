// NP Sprout Copilot — extension authentication.
// The extension holds a long random token (`cpt_…`) issued from /copilot/connect
// while the user is signed in. Only its SHA-256 digest is stored.
import { createHash, randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export type CopilotUser = { id: string; email: string; name: string | null; role: string | null; tokenId: string };

export const COPILOT_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '600',
  'Cache-Control': 'no-store',
};

export function copilotJson(body: unknown, init?: { status?: number }) {
  return NextResponse.json(body, { status: init?.status ?? 200, headers: COPILOT_CORS_HEADERS });
}

export function copilotOptions() {
  return new NextResponse(null, { status: 204, headers: COPILOT_CORS_HEADERS });
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function newToken() {
  return `cpt_${randomBytes(32).toString('base64url')}`;
}

export async function issueToken(userId: string, label?: string) {
  const token = newToken();
  const row = await prisma.copilotToken.create({ data: { userId, tokenHash: hashToken(token), label: label?.slice(0, 80) || null } });
  return { token, id: row.id };
}

/** Resolve the extension user from `Authorization: Bearer cpt_…`. */
export async function requireCopilotUser(req: Request): Promise<{ user: CopilotUser; response?: undefined } | { user?: undefined; response: NextResponse }> {
  const header = req.headers.get('authorization') || '';
  const match = /^Bearer\s+(cpt_[A-Za-z0-9_-]{20,})$/.exec(header.trim());
  if (!match) return { response: copilotJson({ error: 'Not connected. Open /copilot/connect on NP Sprout to connect the extension.' }, { status: 401 }) };
  const row = await prisma.copilotToken.findUnique({ where: { tokenHash: hashToken(match[1]) } });
  if (!row || row.revokedAt) return { response: copilotJson({ error: 'This connection was revoked. Reconnect from /copilot/connect.' }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: row.userId }, select: { id: true, email: true, name: true, role: true } });
  if (!user) return { response: copilotJson({ error: 'Account not found.' }, { status: 401 }) };
  // Touch lastUsedAt at most once a minute to keep writes low.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    prisma.copilotToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  return { user: { id: user.id, email: user.email, name: user.name, role: user.role ?? null, tokenId: row.id } };
}
