/**
 * One-off: take the INTERACTIVE Mailgun outreach composer live (sandbox off) while
 * keeping the SCHEDULED sequence/follow-up job safely sandboxed on its own flag.
 * Run: yarn tsx --require dotenv/config scripts/outreach-go-live.ts
 */
import { prisma } from '@/lib/db';
import { SANDBOX_KEY, SEQUENCE_SANDBOX_KEY, isEmailSandbox, isSequenceSandbox } from '@/lib/outreach/send';

async function main() {
  // Interactive composer -> production (real mail from provisioned @lynkaro.com mailboxes).
  await prisma.adminConfig.upsert({
    where: { key: SANDBOX_KEY },
    update: { value: false },
    create: { key: SANDBOX_KEY, value: false, category: 'outreach', label: 'Email outreach sandbox (emails go only to the member’s own inbox)' },
  });

  // Scheduled sequence/follow-up job -> explicitly kept in sandbox, separate feature.
  await prisma.adminConfig.upsert({
    where: { key: SEQUENCE_SANDBOX_KEY },
    update: { value: true },
    create: { key: SEQUENCE_SANDBOX_KEY, value: true, category: 'outreach', label: 'Scheduled sequence/follow-up sandbox (separate from interactive outreach)' },
  });

  const [interactive, sequence] = await Promise.all([isEmailSandbox(), isSequenceSandbox()]);
  console.log('interactive sandbox (composer):', interactive, '(expect false = LIVE)');
  console.log('sequence sandbox (scheduled job):', sequence, '(expect true = SAFE)');
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
