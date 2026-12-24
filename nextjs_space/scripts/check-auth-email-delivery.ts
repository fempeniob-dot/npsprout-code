import { randomBytes } from 'crypto';
import { requestEmailChallenge } from '../lib/email-auth';
import { prisma } from '../lib/db';

async function main() {
  const recipient = process.env.AUTH_MAIL_QA_RECIPIENT;
  if (!recipient) throw new Error('Set AUTH_MAIL_QA_RECIPIENT to an inbox you own.');
  let id: string | undefined;
  try {
    const result = await requestEmailChallenge(recipient, 'code', randomBytes(32).toString('hex'), 'owner-delivery-check', process.env.PREVIEW_URL || 'http://localhost:3000');
    id = result.challengeId;
    console.log(JSON.stringify({ deliveryServiceAccepted: true, inboxReceiptConfirmed: false, userAccountChanged: false }));
  } finally {
    if (id) await prisma.emailAuthChallenge.deleteMany({ where: { id } });
    await prisma.$disconnect();
  }
}
main().catch(() => { console.error('Delivery check failed; inbox delivery is not verified.'); process.exitCode = 1; });
