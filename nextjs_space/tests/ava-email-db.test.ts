import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import { PrismaClient } from '@prisma/client';

// Read the explicitly selected account. All pending/run writes are rolled back.
// No fixtures/users/contacts are inserted and no external mail/model call is allowed.
// AVA_QA_EMAIL=<own-account> yarn tsx --require dotenv/config tests/ava-email-db.test.ts
const requireTest = createRequire(__filename);
const actual = new PrismaClient();
const loader = Module as unknown as { _load: (id: string, ...args: any[]) => any };
const originalLoad = loader._load;
const originalFetch = global.fetch;
let transaction: any;
const transactionalDb = new Proxy({}, { get: (_target, key) => key === '$transaction' ? async (fn: any) => fn(transaction) : transaction[key] });
const rollback = new Error('AVA_QA_ROLLBACK_ONLY');
async function main() {
  if (!process.env.AVA_QA_EMAIL) throw new Error('Set AVA_QA_EMAIL to your own existing account.');
  const user = await actual.user.findUnique({ where: { email: process.env.AVA_QA_EMAIL }, select: { id: true, email: true, name: true } });
  if (!user) throw new Error('The selected account was not found.');
  const contact = await actual.referralContact.findFirst({ where: { userId: user.id, isSample: false, email: { not: null } }, select: { id: true } });
  if (!contact) throw new Error('The selected account has no saved non-sample email contact to test.');
  const before = await actual.avaPendingAction.count({ where: { userId: user.id } });
  loader._load = function (id, ...args) { return id === '@/lib/db' ? { prisma: transactionalDb } : originalLoad.call(this, id, ...args); };
  const { prepareEmail } = requireTest('../lib/support/ava-actions/email');
  const { confirmPending } = requireTest('../lib/support/ava-actions/runner');
  loader._load = originalLoad;
  global.fetch = async () => { throw new Error('Network calls forbidden in rollback-only verification'); };
  let passed = false;
  try {
    await actual.$transaction(async tx => {
      transaction = tx;
      const actor = { userId: user.id, email: user.email, name: user.name, audience: 'member' };
      const result = await prepareEmail(actor, { contactId: contact.id, instruction: 'Draft a short professional introduction.' }, async () => ({ subject: 'Professional introduction', body: 'Hello,\n\nI would like to connect about professional referrals. Would you be open to a brief conversation?' }));
      assert.equal(result.status, 'pending', `Draft did not reach confirmation: ${result.summary}`);
      const p = await tx.avaPendingAction.findUnique({ where: { id: result.pendingId } });
      assert(p && p.userId === user.id && p.tool === 'email.send');
      const cancelled = await confirmPending(actor, p.id, false);
      assert.equal(cancelled.cards[0].status, 'cancelled');
      assert((await tx.avaPendingAction.findUnique({ where: { id: p.id } }))?.consumedAt);
      passed = true;
      throw rollback;
    }, { timeout: 20000 });
  } catch (e) { if (e !== rollback) throw e; }
  assert(passed);
  const after = await actual.avaPendingAction.count({ where: { userId: user.id } });
  assert.equal(after, before, 'No QA pending records remain');
  console.log('ava-email DB verification: existing account/contact → saved preview → cancellation passed; transaction rolled back; no outgoing email.');
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'DB verification failed'); process.exitCode = 1; }).finally(async () => { loader._load = originalLoad; global.fetch = originalFetch; await actual.$disconnect(); });
