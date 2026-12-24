/**
 * Controlled production verification: send a real Mailgun test email from a user's
 * provisioned @lynkaro.com mailbox to their OWN inbox (no real contact emailed),
 * then confirm the send went through Mailgun (provider + providerMessageId).
 * Run: yarn tsx --require dotenv/config scripts/verify-outreach-live.ts
 */
import { prisma } from '@/lib/db';
import { loadSender, identityFor, sendTestToMe, isEmailSandbox } from '@/lib/outreach/send';
import { resolveSendingDomainForUser } from '@/lib/outreach-mailbox/provision';

async function main() {
  const sandbox = await isEmailSandbox();
  console.log('interactive sandbox:', sandbox, '(expect false)');

  const user = await loadSender({ email: 'vince@npcollaborator.com' });
  if (!user) { console.error('vince user not found'); process.exit(1); }

  const mg = await resolveSendingDomainForUser(user.id);
  console.log('resolved sending:', mg.ok ? { from: (mg as any).fromAddress, domain: (mg as any).mailgunDomain } : mg);

  const baseUrl = process.env.NEXTAUTH_URL?.replace(/\/$/, '') || 'https://npc-marketing-preview.abacusai.app';
  const identity = identityFor(user, baseUrl);
  const res = await sendTestToMe({
    user, identity, contact: null,
    subject: 'Production outbound verification',
    body: 'This is a controlled production test of the Mailgun outbound path.',
    baseUrl,
  });
  console.log('sendTestToMe result:', { ok: res.ok, error: res.error, emailId: res.emailId });

  const row = await prisma.outreachEmail.findUnique({ where: { id: res.emailId }, select: { status: true, provider: true, providerMessageId: true, recipientEmail: true, subject: true, isTest: true } });
  console.log('OutreachEmail row:', row);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
