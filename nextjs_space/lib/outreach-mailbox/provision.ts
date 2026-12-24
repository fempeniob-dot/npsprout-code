/**
 * Outreach mailbox provisioning.
 *
 * One stable mailbox per user. The domain is chosen ONCE, at random, from the
 * set of currently eligible active domains and never changes afterwards. The
 * local part is deterministic (derived from the user), so retries never drift.
 * Collisions are resolved by trying another eligible domain in randomized
 * order — never by appending random characters to the username.
 *
 * This module also exposes the DYNAMIC sending-domain resolver used by the
 * (deferred) outbound path. It never performs an outbound send and never falls
 * back to a hardcoded domain or the recipient's domain.
 */
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import type { OutreachProvisionedMailbox } from '@prisma/client';
import { normalizeLocalPart, validateLocalPart, buildAddress } from './normalize';
import {
  eligibleProvisioningDomains,
  isSendingEligible,
  mailgunApiBaseUrl,
} from './domains';

/** Deterministic-injectable RNG: returns an integer in [0, n). */
export type Rng = (n: number) => number;
const defaultRng: Rng = (n: number) => crypto.randomInt(n);

/** Fisher–Yates shuffle using the supplied RNG (crypto by default). */
export function shuffle<T>(arr: T[], rng: Rng = defaultRng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type ProvisionUser = {
  id: string;
  email: string | null;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  role?: string | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Conservative eligibility gate. A user is eligible for an Outreach mailbox when
 * they have a syntactically valid login email (every account has one). The
 * finer checks (reserved / invalid local part) happen at provision time and
 * surface as a `skipped`/`failed` provisioning event rather than silently
 * dropping the user from backfill counts.
 */
export function isOutreachEligible(user: ProvisionUser | null | undefined): boolean {
  if (!user) return false;
  const email = String(user.email || '').trim().toLowerCase();
  return EMAIL_RE.test(email);
}

function isUniqueViolation(e: any): { hit: boolean; target: string } {
  if (e && e.code === 'P2002') {
    const t = e?.meta?.target;
    const target = Array.isArray(t) ? t.join(',') : String(t || '');
    return { hit: true, target };
  }
  return { hit: false, target: '' };
}

/** Best-effort provisioning audit trail; never throws. */
async function recordEvent(data: {
  userId?: string | null;
  mailboxId?: string | null;
  eventType: string;
  selectedDomainId?: string | null;
  selectedDomainName?: string | null;
  emailAddress?: string | null;
  outcome?: 'success' | 'failure' | 'pending' | 'skipped';
  reason?: string | null;
  actor?: string;
  meta?: any;
}): Promise<void> {
  try {
    await prisma.outreachProvisioningEvent.create({
      data: {
        userId: data.userId ?? null,
        mailboxId: data.mailboxId ?? null,
        eventType: data.eventType,
        selectedDomainId: data.selectedDomainId ?? null,
        selectedDomainName: data.selectedDomainName ?? null,
        emailAddress: data.emailAddress ?? null,
        outcome: data.outcome ?? 'success',
        reason: data.reason ?? null,
        actor: data.actor ?? 'system',
        meta: data.meta ? JSON.parse(JSON.stringify(data.meta)) : undefined,
      },
    });
  } catch {
    /* audit must never break provisioning */
  }
}

export type ProvisionResult =
  | { status: 'exists'; mailbox: OutreachProvisionedMailbox }
  | { status: 'provisioned'; mailbox: OutreachProvisionedMailbox }
  | { status: 'pending_domain'; mailbox: OutreachProvisionedMailbox }
  | { status: 'skipped'; reason: string }
  | { status: 'failed'; reason: string; mailbox?: OutreachProvisionedMailbox };

export type ProvisionOptions = {
  actor?: string; // 'system' | 'backfill' | 'admin:<email>'
  rng?: Rng; // injectable for deterministic tests
  /** When true, re-select a domain for a mailbox stuck in pending_domain/failed. */
  allowRetry?: boolean;
};

/** Upsert the mailbox row for a user with the given partial state. */
async function upsertMailbox(
  userId: string,
  data: Partial<OutreachProvisionedMailbox>,
): Promise<OutreachProvisionedMailbox> {
  const existing = await prisma.outreachProvisionedMailbox.findUnique({ where: { userId } });
  if (existing) {
    return prisma.outreachProvisionedMailbox.update({ where: { userId }, data: data as any });
  }
  return prisma.outreachProvisionedMailbox.create({ data: { userId, ...(data as any) } });
}

/**
 * Provision (or confirm) a user's Outreach mailbox. Idempotent: an already
 * active mailbox is returned unchanged — the address is NEVER overwritten.
 */
export async function provisionMailboxForUser(
  userId: string,
  opts: ProvisionOptions = {},
): Promise<ProvisionResult> {
  const actor = opts.actor ?? 'system';
  const rng = opts.rng ?? defaultRng;

  const existing = await prisma.outreachProvisionedMailbox.findUnique({ where: { userId } });
  // Active + addressed mailbox: stable, never re-roll.
  if (existing && existing.status === 'active' && existing.emailAddress) {
    return { status: 'exists', mailbox: existing };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, firstName: true, lastName: true, role: true },
  });
  if (!user) {
    await recordEvent({ userId, eventType: 'skipped', outcome: 'skipped', reason: 'user_not_found', actor });
    return { status: 'skipped', reason: 'user_not_found' };
  }
  if (!isOutreachEligible(user)) {
    await recordEvent({ userId, eventType: 'skipped', outcome: 'skipped', reason: 'ineligible', actor });
    return { status: 'skipped', reason: 'ineligible' };
  }

  // Local part is stable: reuse the one already computed for this mailbox.
  const rawLocal = existing?.normalizedLocalPart || normalizeLocalPart(user);
  const v = await validateLocalPart(rawLocal);
  if (!v.ok) {
    const mb = await upsertMailbox(userId, {
      status: 'failed',
      normalizedLocalPart: rawLocal || null,
      provisioningError: `invalid_local_part:${v.reason}`,
    });
    await recordEvent({ userId, mailboxId: mb.id, eventType: 'failed', outcome: 'failure', reason: `invalid_local_part:${v.reason}`, actor });
    return { status: 'failed', reason: `invalid_local_part:${v.reason}`, mailbox: mb };
  }
  const localPart = v.localPart;

  const domains = await eligibleProvisioningDomains();
  if (domains.length === 0) {
    const mb = await upsertMailbox(userId, {
      status: 'pending_domain',
      normalizedLocalPart: localPart,
      domainId: null,
      emailAddress: null,
      provisioningError: null,
    });
    await recordEvent({ userId, mailboxId: mb.id, eventType: 'pending_domain', outcome: 'pending', reason: 'no_eligible_domain', actor });
    return { status: 'pending_domain', mailbox: mb };
  }

  // Random, once-per-mailbox domain selection. Collisions fall through to the
  // next domain in randomized order.
  const order = shuffle(domains, rng);
  for (const d of order) {
    const address = buildAddress(localPart, d.domainName);
    const now = new Date();
    const data = {
      domainId: d.id,
      emailAddress: address,
      normalizedLocalPart: localPart,
      status: 'active' as const,
      provisionedAt: existing?.provisionedAt ?? now,
      activatedAt: now,
      provisioningError: null,
    };
    try {
      const mailbox = existing
        ? await prisma.outreachProvisionedMailbox.update({ where: { userId }, data })
        : await prisma.outreachProvisionedMailbox.create({ data: { userId, ...data } });
      await recordEvent({
        userId,
        mailboxId: mailbox.id,
        eventType: 'provisioned',
        selectedDomainId: d.id,
        selectedDomainName: d.domainName,
        emailAddress: address,
        outcome: 'success',
        actor,
        meta: { candidateDomains: order.length },
      });
      return { status: 'provisioned', mailbox };
    } catch (e: any) {
      const u = isUniqueViolation(e);
      if (u.hit && u.target.includes('userId')) {
        // Concurrent provisioning for the same user: treat as already done.
        const again = await prisma.outreachProvisionedMailbox.findUnique({ where: { userId } });
        if (again && again.status === 'active' && again.emailAddress) return { status: 'exists', mailbox: again };
      }
      if (u.hit) {
        // Address already taken on this domain — try the next one.
        continue;
      }
      throw e;
    }
  }

  // Every eligible domain already has this local part taken.
  const mb = await upsertMailbox(userId, {
    status: 'failed',
    normalizedLocalPart: localPart,
    provisioningError: 'all_addresses_taken',
  });
  await recordEvent({ userId, mailboxId: mb.id, eventType: 'failed', outcome: 'failure', reason: 'all_addresses_taken', actor, meta: { triedDomains: order.length } });
  return { status: 'failed', reason: 'all_addresses_taken', mailbox: mb };
}

export type SendingResolution =
  | {
      ok: true;
      mailboxId: string;
      fromAddress: string;
      domainName: string;
      mailgunDomain: string;
      region: string;
      apiBaseUrl: string;
    }
  | { ok: false; reason: 'no_mailbox' | 'mailbox_inactive' | 'no_domain' | 'domain_not_sending_eligible' };

/**
 * DYNAMIC sending-domain resolver (spec §4/§9). Returns the Mailgun sending
 * identity derived from the user's OWN provisioned mailbox. Never consults a
 * global MAILGUN_DOMAIN and never uses the recipient's domain. This performs no
 * outbound send — it only resolves the identity an outbound sender would use.
 */
export async function resolveSendingDomainForUser(userId: string): Promise<SendingResolution> {
  const mb = await prisma.outreachProvisionedMailbox.findUnique({
    where: { userId },
    include: { domain: true },
  });
  if (!mb) return { ok: false, reason: 'no_mailbox' };
  if (mb.status !== 'active' || !mb.emailAddress) return { ok: false, reason: 'mailbox_inactive' };
  if (!mb.domain) return { ok: false, reason: 'no_domain' };
  if (!isSendingEligible(mb.domain)) return { ok: false, reason: 'domain_not_sending_eligible' };
  return {
    ok: true,
    mailboxId: mb.id,
    fromAddress: mb.emailAddress,
    domainName: mb.domain.domainName,
    mailgunDomain: mb.domain.mailgunDomain,
    region: mb.domain.mailgunRegion,
    apiBaseUrl: mailgunApiBaseUrl(mb.domain.mailgunRegion),
  };
}
