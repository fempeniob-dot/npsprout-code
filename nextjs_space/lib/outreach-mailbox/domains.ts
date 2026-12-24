/**
 * Outreach domain registry + verification helpers.
 *
 * Domains are configured in Mailgun MANUALLY by an admin first; adding a domain
 * here never touches DNS or registers anything in Mailgun. A domain becomes
 * eligible for random provisioning only when every gate below is satisfied.
 */
import { prisma } from '@/lib/db';
import type { OutreachDomain } from '@prisma/client';

export type DomainStatus = 'draft' | 'pending_verification' | 'verified' | 'active' | 'disabled' | 'failed';
export type MailgunRegion = 'us' | 'eu';

/** Resolve the Mailgun API base URL for a domain's region. */
export function mailgunApiBaseUrl(region: string | null | undefined): string {
  const explicit = (process.env.MAILGUN_API_BASE_URL || '').trim();
  if (explicit) return explicit.replace(/\/$/, '');
  return (region || 'us').toLowerCase() === 'eu'
    ? 'https://api.eu.mailgun.net'
    : 'https://api.mailgun.net';
}

/**
 * A domain is eligible for provisioning NEW mailboxes only when all gates pass.
 * Inbound routing must have been proven by a real delivery test — not merely a
 * reachable webhook URL.
 */
export function isProvisioningEligible(d: OutreachDomain): boolean {
  return (
    d.status === 'active' &&
    d.randomProvisioningEnabled &&
    d.sendingVerified &&
    d.receivingVerified &&
    d.inboundRouteVerified
  );
}

/** A domain may send outbound only when active, sending-enabled and sending-verified. */
export function isSendingEligible(d: OutreachDomain): boolean {
  return d.status === 'active' && d.sendingEnabled && d.sendingVerified;
}

/** All domains currently eligible for random provisioning of new mailboxes. */
export async function eligibleProvisioningDomains(): Promise<OutreachDomain[]> {
  const rows = await prisma.outreachDomain.findMany({
    where: {
      status: 'active',
      randomProvisioningEnabled: true,
      sendingVerified: true,
      receivingVerified: true,
      inboundRouteVerified: true,
    },
  });
  return rows.filter(isProvisioningEligible);
}

/** Validate a bare domain name (no scheme, no path). */
export function isValidDomainName(name: string): boolean {
  const d = (name || '').trim().toLowerCase();
  if (!d || d.length > 253) return false;
  return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d);
}

/**
 * The manual Mailgun setup checklist an admin must complete BEFORE activation.
 * Surfaced read-only in AdminHub so nothing is silently assumed to be done.
 */
export function setupChecklist(webhookUrl: string): { key: string; label: string; detail: string }[] {
  return [
    { key: 'register', label: 'Register the domain in Mailgun', detail: 'Add the domain under Sending → Domains in your Mailgun account.' },
    { key: 'sending_dns', label: 'Configure sending DNS records', detail: 'Add the TXT/CNAME records Mailgun lists for the domain.' },
    { key: 'spf_dkim', label: 'Configure SPF and DKIM', detail: 'Verify SPF and DKIM show as verified in Mailgun.' },
    { key: 'mx', label: 'Configure receiving MX records', detail: 'Point MX to Mailgun. WARNING: changing MX can disrupt existing email for this domain.' },
    { key: 'route', label: 'Create an inbound catch-all / forward route', detail: 'Create a Mailgun Route that matches all recipients on this domain.' },
    { key: 'forward', label: 'Forward inbound mail to the application webhook', detail: `Set the route action to forward to: ${webhookUrl}` },
    { key: 'verify_send', label: 'Verify sending', detail: 'Confirm Mailgun reports the domain as verified for sending.' },
    { key: 'verify_receive', label: 'Verify receiving', detail: 'Send a real test email to any address on the domain and confirm it arrives at the webhook (inbound delivery test).' },
    { key: 'activate', label: 'Activate the domain in AdminHub', detail: 'Only after the above, activate and enable random provisioning here.' },
  ];
}

/** Derive the next lifecycle status from the current verification flags. */
export function deriveStatus(d: Pick<OutreachDomain, 'sendingVerified' | 'receivingVerified' | 'inboundRouteVerified' | 'status'>): DomainStatus {
  if (d.status === 'disabled' || d.status === 'active' || d.status === 'failed') return d.status as DomainStatus;
  if (d.sendingVerified && d.receivingVerified && d.inboundRouteVerified) return 'verified';
  if (d.sendingVerified || d.receivingVerified || d.inboundRouteVerified) return 'pending_verification';
  return 'draft';
}
