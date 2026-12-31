import assert from 'node:assert/strict';
import Module from 'node:module';

// A reply with an open gap such as "[add: wait time]" may not go out, also when something other than the screen asks for it. Made-up data, nothing is sent.
const out: string[] = []; let optedOut = false;
const loader = Module as any, original = loader._load;
const contact = { id: 'c1', name: 'David Morales', email: 'david@cedar.example', zipCode: '97201' };
loader._load = function (id: string, ...rest: any[]) {
  if (id === '@/lib/outreach/session') return { requireSender: async () => ({ user: { id: 'u1', plan: 'pro', email: 'maya@example.com' } }) };
  if (id === '@/lib/db') return { prisma: { outreachReply: { findFirst: async () => ({ id: 'r1', contactId: 'c1', fromEmail: contact.email }), update: async () => ({}), updateMany: async () => ({ count: 1 }) }, referralContact: { findMany: async () => [contact], findFirst: async () => contact }, user: { findUnique: async () => ({ email: 'maya@example.com' }) } } };
  if (id === '@/lib/outreach/send') return {
    deliverToContact: async (mail: any) => { out.push(mail.body); return { kind: 'sent', emailId: 'e1', status: 'sent' }; }, sendTestToMe: async (mail: any) => { out.push(mail.body); return { ok: true, decision: {} }; },
    sendViaPlatform: async (mail: any) => { out.push(mail.html); return { ok: true }; }, addressOptedOut: async () => optedOut, identityFor: () => ({ postalAddress: '1 Example Street, Portland, OR 97201' }), isEmailSandbox: async () => false,
    publicBaseUrl: () => 'http://x', remainingFor: async () => 10, decideFormat: () => ({}), newTrackingToken: () => 't' };
  if (id === '@/lib/outreach/render') return { lintEmail: () => ({ errors: [] }), renderOutreachEmail: () => ({}) };
  if (id === '@/lib/np-inbox/mailbox') return { getNpMailbox: async () => ({ live: true, address: 'maya@npsprout.example' }) };
  return original.call(this, id, ...rest);
};
const { POST } = require('../app/api/outreach/emails/send/route'), { sendNpReply } = require('../lib/np-inbox/reply');
loader._load = original;

const send = async (body: string, extra: object = {}) => { const response = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ contactIds: ['c1'], subject: 'Re: Wait times', body, inReplyToReplyId: 'r1', requestId: 'q1', ...extra }) })); return { status: response.status, ...(await response.json()) }; };
async function main() {
  for (const body of ['Our wait is [add: wait time].', 'Our wait is [ADD: days] days.']) for (const extra of [{}, { inReplyToReplyId: undefined }, { inReplyToReplyId: undefined, mode: 'schedule' }]) {
    const got = await send(body, extra); assert.equal(got.status, 422); assert.match(got.error, /^Fill in the part in brackets first: \[add:/i);
  }
  assert.equal((await send('Our wait is 7 days.', { subject: '[add: subject]' })).status, 422);
  const mail = { userId: 'u1', to: 'rooms@library.example', subject: 'Re: Room', body: 'We come at [add: time].' };
  assert.equal((await sendNpReply(mail)).ok, false); assert.equal(out.length, 0, 'nothing left');
  // A complete reply still goes out, and an opt-out still blocks it.
  assert.equal((await send('Our wait is 7 days.')).status, 200); assert.equal(out.length, 1);
  assert.equal((await sendNpReply({ ...mail, body: 'We come at 9 [main door].' })).ok, true); assert.equal(out.length, 2);
  optedOut = true; assert.match((await sendNpReply({ ...mail, body: 'Hello' })).error, /opted out/); assert.equal(out.length, 2);
  console.log('reply-gaps: ok');
}
main().catch(error => { console.error(error); process.exit(1); });
