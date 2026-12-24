import assert from 'node:assert/strict';
import { prisma } from '../lib/db';
import { isMailSandbox, keyIsTest } from '../lib/mail/handwrite';

async function main() {
  if (process.argv[2] === 'safety') {
    const sandbox = await isMailSandbox();
    const live = process.env.HANDWRITE_API_KEY;
    const key = sandbox ? process.env.HANDWRITE_TEST_API_KEY || (keyIsTest(live) ? live : undefined) : live;
    console.log(JSON.stringify({ sandbox, testKey: Boolean(key?.startsWith('test_hw_')), keyPresent: Boolean(key) }));
    return;
  }
  const emails = [process.env.MAIL_RECIPIENT_QA_EMAIL || '', process.env.MAIL_RECIPIENT_QA_OTHER_EMAIL || ''];
  assert(emails.every(e => /^mail-recipient-qa-[a-f0-9]+@example\.invalid$/.test(e)) && emails[0] !== emails[1]);
  const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true, email: true, cardCredits: true } });
  if (process.argv[2] === 'cleanup') {
    // Exact, run-scoped isolated fixtures only. Related rows cascade with these QA users.
    await prisma.user.deleteMany({ where: { id: { in: users.map(u => u.id) }, email: { in: emails } } });
    assert.equal(await prisma.user.count({ where: { email: { in: emails } } }), 0);
    console.log('PASS: isolated mail QA accounts cleaned up');
    return;
  }
  assert.equal(users.length, 2);
  for (const u of users) {
    const manual = await prisma.referralContact.findMany({ where: { userId: u.id, source: 'manual_mail' }, select: { id: true } });
    assert.equal(await prisma.enrichmentRun.count({ where: { contactId: { in: manual.map(c => c.id) } } }), 0);
    assert.equal(u.cardCredits, 3);
  }
  console.log('PASS: direct recipients have no enrichment jobs; purchased balances unchanged');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
