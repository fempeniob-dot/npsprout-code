/**
 * Outreach V2 go-live setup (idempotent, command-driven).
 *
 * Registers the verified Mailgun domain `lynkaro.com` as the active Outreach
 * domain, creates the Mailgun inbound route that forwards all mail on the
 * domain to the deployed webhook, runs a REAL inbound delivery test to prove
 * inbound routing, and provisions mailboxes for every eligible user.
 *
 * Usage (run from nextjs_space):
 *   yarn tsx --require dotenv/config scripts/setup-outreach-live.ts <command>
 * Commands:
 *   domain    upsert the lynkaro.com domain row + create the Mailgun inbound route
 *   test      send a real inbound test email (token in local part + subject)
 *   status    print the domain verification flags and mailbox counts
 *   provision provision mailboxes for all eligible users (needs inbound verified)
 *
 * The Mailgun API key is read from the environment and NEVER printed.
 */
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { mailgunApiBaseUrl, eligibleProvisioningDomains } from '@/lib/outreach-mailbox/domains';
import { provisionMailboxForUser, isOutreachEligible } from '@/lib/outreach-mailbox/provision';

const DOMAIN = 'lynkaro.com';
const REGION = 'us';
const WEBHOOK_URL = 'https://npc-marketing-preview.abacusai.app/api/webhooks/mailgun/inbound';

function key(): string {
  const k = (process.env.MAILGUN_API_KEY || '').trim();
  if (!k) throw new Error('MAILGUN_API_KEY is not set in the environment.');
  return k;
}
function authHeader(): string {
  return 'Basic ' + Buffer.from(`api:${key()}`).toString('base64');
}
function base(): string {
  return mailgunApiBaseUrl(REGION);
}

async function upsertDomain() {
  const existing = await prisma.outreachDomain.findUnique({ where: { domainName: DOMAIN } });
  const token = existing?.inboundTestToken || crypto.randomBytes(8).toString('hex');
  const data = {
    mailgunDomain: DOMAIN,
    mailgunRegion: REGION,
    sendingVerified: true,
    receivingVerified: true,
    sendingEnabled: true,
    receivingEnabled: true,
    randomProvisioningEnabled: true,
    status: 'active',
    inboundTestToken: token,
    inboundTestRequestedAt: existing?.inboundTestRequestedAt ?? new Date(),
    notes: 'Outreach V2 primary domain (go-live setup script).',
    updatedBy: 'admin:setup-outreach-live',
  };
  const row = existing
    ? await prisma.outreachDomain.update({ where: { domainName: DOMAIN }, data })
    : await prisma.outreachDomain.create({ data: { domainName: DOMAIN, createdBy: 'admin:setup-outreach-live', ...data } });
  console.log(`[domain] upserted ${row.domainName} status=${row.status} inboundRouteVerified=${row.inboundRouteVerified} token=<set:${(row.inboundTestToken || '').length} chars>`);
  return row;
}

async function ensureRoute() {
  // Look for an existing route that already forwards lynkaro.com recipients.
  const list = await fetch(`${base()}/v3/routes?limit=1000`, { headers: { Authorization: authHeader() } });
  const body: any = await list.json().catch(() => ({}));
  if (!list.ok) throw new Error(`Mailgun GET /routes failed: HTTP ${list.status} ${JSON.stringify(body).slice(0, 300)}`);
  const routes: any[] = Array.isArray(body?.items) ? body.items : [];
  const match = routes.find((r) => typeof r?.expression === 'string' && r.expression.includes(DOMAIN));
  if (match) {
    const fwd = (match.actions || []).join(' ');
    const pointsHere = fwd.includes(WEBHOOK_URL);
    console.log(`[route] existing route id=${match.id} priority=${match.priority} forwardsToWebhook=${pointsHere}`);
    if (!pointsHere) {
      console.log('[route] WARNING: existing route does not forward to this webhook URL. Leaving it untouched; review in Mailgun.');
    }
    return match;
  }
  const form = new URLSearchParams();
  form.set('priority', '10');
  form.set('description', 'Outreach V2 inbound → app webhook (lynkaro.com)');
  form.set('expression', `match_recipient("^.*@${DOMAIN.replace(/\./g, '\\.')}$")`);
  form.append('action', `forward("${WEBHOOK_URL}")`);
  form.append('action', 'stop()');
  const res = await fetch(`${base()}/v3/routes`, {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const created: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Mailgun POST /routes failed: HTTP ${res.status} ${JSON.stringify(created).slice(0, 300)}`);
  console.log(`[route] created route id=${created?.route?.id || created?.id || '(unknown)'} → webhook`);
  return created;
}

async function sendInboundTest() {
  const row = await prisma.outreachDomain.findUnique({ where: { domainName: DOMAIN } });
  if (!row?.inboundTestToken) throw new Error('No inboundTestToken on domain; run `domain` first.');
  const token = row.inboundTestToken;
  const to = `inbound-test-${token}@${DOMAIN}`;
  const form = new URLSearchParams();
  form.set('from', `Lynkaro Setup <setup@${DOMAIN}>`);
  form.set('to', to);
  form.set('subject', `Inbound delivery test ${token}`);
  form.set('text', `Automated inbound delivery test. token=${token}`);
  form.set('o:tracking', 'no');
  const res = await fetch(`${base()}/v3/${DOMAIN}/messages`, {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Mailgun send test failed: HTTP ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
  console.log(`[test] sent inbound test to inbound-test-<token>@${DOMAIN} (msg id present=${typeof data?.id === 'string'})`);
  console.log('[test] Mailgun will forward it to the deployed webhook; detectInboundTest flips inboundRouteVerified on arrival.');
}

async function status() {
  const row = await prisma.outreachDomain.findUnique({ where: { domainName: DOMAIN } });
  if (!row) { console.log('[status] domain not found; run `domain` first.'); return; }
  console.log(`[status] ${row.domainName} status=${row.status} sendingVerified=${row.sendingVerified} receivingVerified=${row.receivingVerified} inboundRouteVerified=${row.inboundRouteVerified} inboundTestPassedAt=${row.inboundTestPassedAt?.toISOString() || 'null'}`);
  const eligible = await eligibleProvisioningDomains();
  console.log(`[status] eligibleProvisioningDomains=${eligible.map((d) => d.domainName).join(', ') || '(none)'}`);
  const mb = await prisma.outreachProvisionedMailbox.groupBy({ by: ['status'], _count: true });
  console.log(`[status] provisioned mailboxes: ${mb.map((g) => `${g.status}=${g._count}`).join(', ') || '(none)'}`);
}

async function provisionAll() {
  const eligible = await eligibleProvisioningDomains();
  if (eligible.length === 0) {
    console.log('[provision] ABORT: no eligible provisioning domain (inbound route not verified yet). Run `test` + wait, then retry.');
    return;
  }
  const users = await prisma.user.findMany({ select: { id: true, email: true, name: true, firstName: true, lastName: true, role: true } });
  const tally: Record<string, number> = {};
  for (const u of users) {
    if (!isOutreachEligible(u)) { tally['ineligible'] = (tally['ineligible'] || 0) + 1; continue; }
    const r = await provisionMailboxForUser(u.id, { actor: 'admin:setup-outreach-live' });
    tally[r.status] = (tally[r.status] || 0) + 1;
  }
  console.log(`[provision] users=${users.length} results: ${Object.entries(tally).map(([k, v]) => `${k}=${v}`).join(', ')}`);
}

async function main() {
  const cmd = (process.argv[2] || '').trim();
  switch (cmd) {
    case 'domain': await upsertDomain(); await ensureRoute(); await status(); break;
    case 'test': await sendInboundTest(); break;
    case 'status': await status(); break;
    case 'provision': await provisionAll(); await status(); break;
    default:
      console.log('Usage: setup-outreach-live.ts <domain|test|status|provision>');
  }
  await prisma.$disconnect();
}

main().catch(async (e) => { console.error('[setup] error:', e instanceof Error ? e.message : e); await prisma.$disconnect(); process.exit(1); });
