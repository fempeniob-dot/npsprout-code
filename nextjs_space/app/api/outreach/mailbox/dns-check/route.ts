export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns/promises';
import { requireSender } from '@/lib/outreach/session';
import { isValidDomainName } from '@/lib/outreach-mailbox/domains';

/**
 * Read-only DNS probe for a member's mail domain. Looks up the live MX and
 * SPF records at the public resolver and reports which of the expected Mailgun
 * records are present. Nothing is registered or stored here.
 */
const MAIL_MX_HOSTS = ['mxa.mailgun.org', 'mxb.mailgun.org'] as const;

export async function GET(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const domain = String(req.nextUrl.searchParams.get('domain') || '').trim().toLowerCase();
  if (!isValidDomainName(domain)) return NextResponse.json({ error: 'Enter a domain like yourpractice.com' }, { status: 400 });

  const [mx, txt] = await Promise.all([
    dns.resolveMx(domain).catch(() => [] as { exchange: string; priority: number }[]),
    dns.resolveTxt(domain).catch(() => [] as string[][]),
  ]);
  const mxHosts = mx.map((m) => m.exchange.toLowerCase().replace(/\.$/, ''));
  const spf = txt.map((parts) => parts.join('')).find((v) => v.toLowerCase().startsWith('v=spf1')) || null;

  return NextResponse.json({
    domain,
    checkedAt: new Date().toISOString(),
    records: {
      mxa: mxHosts.includes(MAIL_MX_HOSTS[0]),
      mxb: mxHosts.includes(MAIL_MX_HOSTS[1]),
      spf: !!spf && /include:mailgun\.org/i.test(spf),
    },
    found: { mx: mxHosts, spf },
  });
}
