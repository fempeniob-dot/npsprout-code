import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';

export const MEMBER_LOGIN_COOKIE = 'np_member_login';
export const MEMBER_LOGIN_DURATION = 60 * 60_000;
const PREFIX = 'member-login:';
const TICKET_DURATION = 60_000;
export class MemberLoginDenied extends Error {}
export type MemberLoginContext = { adminId: string; memberId: string; expiresAt: number };
type Ticket = { adminId: string; memberId: string; mode: 'enter' | 'return' };
type LoginSession = { user?: { id?: string; impersonation?: MemberLoginContext | null } } | null;
export const memberIdentitySelect = {
  id: true, email: true, name: true, firstName: true, role: true, plan: true,
  onboardingStage: true, signupSource: true,
} as const;
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

/** Called only by a CSRF-protected server action. Never trust a caller's role or admin ID. */
export async function issueMemberLogin(session: LoginSession, memberId?: string) {
  if (!session?.user?.id) throw new MemberLoginDenied('Please sign in first.');
  const current = session.user;
  let payload: Ticket;
  if (memberId !== undefined) {
    if (typeof memberId !== 'string' || !memberId || memberId.length > 128) throw new MemberLoginDenied('Choose a member.');
    if (current.impersonation) throw new MemberLoginDenied('Return to admin before switching members.');
    const admin = await prisma.user.findUnique({ where: { id: current.id }, select: { role: true, email: true } });
    if (admin?.role !== 'admin' || !isInternalEmail(admin.email)) throw new MemberLoginDenied('Only NP Sprout admins can log in as a member.');
    const member = await prisma.user.findUnique({ where: { id: memberId }, select: { role: true } });
    if (member?.role !== 'user' || memberId === current.id) throw new MemberLoginDenied('Choose an active member account, not an admin or team account.');
    payload = { mode: 'enter', adminId: current.id!, memberId };
  } else {
    const context = current.impersonation;
    if (!context || context.memberId !== current.id) throw new MemberLoginDenied('No member login is active.');
    const admin = await prisma.user.findUnique({ where: { id: context.adminId }, select: { role: true } });
    if (admin?.role !== 'admin') throw new MemberLoginDenied('Admin access is no longer available. Please sign out.');
    payload = { mode: 'return', adminId: context.adminId, memberId: context.memberId };
  }
  const ticket = randomBytes(32).toString('hex');
  const identifier = PREFIX + JSON.stringify(payload);
  // Bound abandoned tickets per admin/member pair; no schema or member data changes.
  await prisma.verificationToken.deleteMany({ where: { identifier } });
  await prisma.verificationToken.create({ data: { identifier, token: digest(ticket), expires: new Date(Date.now() + TICKET_DURATION) } });
  return ticket;
}

/** One-use ticket, bound to the browser's HttpOnly cookie and audited atomically. */
export async function consumeMemberLogin(ticket: unknown, cookie: unknown) {
  if (typeof ticket !== 'string' || typeof cookie !== 'string' || !/^[a-f0-9]{64}$/.test(ticket) || !/^[a-f0-9]{64}$/.test(cookie)) return null;
  if (!timingSafeEqual(Buffer.from(ticket), Buffer.from(cookie))) return null;
  const hash = digest(ticket);
  const record = await prisma.verificationToken.findUnique({ where: { token: hash } });
  if (!record || record.expires.getTime() <= Date.now() || !record.identifier.startsWith(PREFIX)) return null;
  let p: Ticket;
  try { p = JSON.parse(record.identifier.slice(PREFIX.length)); } catch { return null; }
  if (!p.adminId || !p.memberId || !['enter', 'return'].includes(p.mode)) return null;
  const expiresAt = Date.now() + MEMBER_LOGIN_DURATION;
  const [admin, member] = await Promise.all([
    prisma.user.findUnique({ where: { id: p.adminId }, select: memberIdentitySelect }),
    prisma.user.findUnique({ where: { id: p.memberId }, select: memberIdentitySelect }),
  ]);
  if (admin?.role !== 'admin' || (p.mode === 'enter' && (member?.role !== 'user' || !isInternalEmail(admin.email)))) return null;
  const accepted = await prisma.$transaction(async (tx) => {
    const used = await tx.verificationToken.deleteMany({ where: { token: hash, expires: { gt: new Date() } } });
    if (used.count !== 1) return false;
    await tx.adminAuditLog.create({ data: {
      adminId: admin.id, adminEmail: admin.email, action: `user.impersonation.${p.mode}`,
      targetType: 'user', targetId: p.memberId,
      summary: p.mode === 'enter' ? 'Logged in as member' : 'Returned to admin from member account',
      meta: { expiresAt },
    } });
    return true;
  });
  if (!accepted) return null;
  const user = p.mode === 'enter' ? member! : admin;
  return { ...user, name: user.name ?? user.firstName ?? 'User', impersonation: p.mode === 'enter' ? { adminId: p.adminId, memberId: p.memberId, expiresAt } : null };
}

/** Runs on session reads: no preview overrides, elevated member roles, or revoked admins. */
export async function refreshMemberLogin(token: any) {
  const context = token.impersonation as MemberLoginContext | undefined;
  if (!context) return token;
  const users = await prisma.user.findMany({ where: { id: { in: [context.adminId, context.memberId] } }, select: memberIdentitySelect });
  const admin = users.find(user => user.id === context.adminId);
  const member = users.find(user => user.id === context.memberId);
  if (admin?.role !== 'admin' || token.id !== context.memberId) return {};
  const ended = Date.now() >= context.expiresAt || member?.role !== 'user' || !isInternalEmail(admin.email);
  const user = ended ? admin : member!;
  if (ended) await prisma.adminAuditLog.create({ data: {
    adminId: admin.id, adminEmail: admin.email, action: 'user.impersonation.expired',
    targetType: 'user', targetId: context.memberId, summary: 'Member login ended automatically',
  } });
  return { ...token, ...user, sub: user.id, name: user.name ?? user.firstName ?? 'User', impersonation: ended ? null : context };
}
