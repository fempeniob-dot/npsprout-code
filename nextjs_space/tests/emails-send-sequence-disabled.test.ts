import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import path from 'node:path';

let dbCalls = 0;
let sendCalls = 0;
const failIfCalled = (name: string) => new Proxy({}, {
  get(_t, prop) {
    return () => {
      if (name === 'db') dbCalls += 1;
      else sendCalls += 1;
      throw new Error(`Unexpected ${name}.${String(prop)} call for disabled mode: sequence`);
    };
  },
});

const loader = Module as any;
const originalLoad = loader._load;
loader._load = function (id: string, ...rest: any[]) {
  if (id === '@/lib/db') return { prisma: new Proxy({}, { get: () => failIfCalled('db') }) };
  if (id === '@/lib/outreach/session') {
    return {
      requireSender: async () => ({
        user: { id: 'u1', email: 'member@example.com', plan: 'pro', outreachPreference: null },
        response: null,
      }),
    };
  }
  if (id === '@/lib/outreach/send') return failIfCalled('send');
  if (id === '@/lib/outreach/render') return { renderOutreachEmail: () => { throw new Error('Should not render'); }, lintEmail: () => { throw new Error('Should not lint'); } };
  if (id === '@/lib/outreach/sequences') return { listSequencesFor: () => { throw new Error('Should not list sequences'); }, parseSteps: () => [] };
  if (id === '@/lib/plan-limits') return { getPlanLimits: () => { throw new Error('Should not read plan limits'); } };
  if (id === '@/lib/inbox-draft') return { gapProblem: () => null };
  return originalLoad.call(this, id, ...rest);
};

const { POST } = require('../app/api/outreach/emails/send/route');
loader._load = originalLoad;

async function main() {
  const req = new Request('https://np.test/api/outreach/emails/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      mode: 'sequence',
      sequenceId: 'seq-1',
      contactIds: ['c1'],
      subject: 'Hello',
      body: 'Body text',
    }),
  });
  const res = await POST(req);
  const data = await res.json();
  assert.equal(res.status, 410);
  assert.equal(data.code, 'review_required');
  assert.equal(data.error, 'Starting a sequence from here is temporarily turned off until each email can be reviewed first.');
  assert.equal(dbCalls, 0, 'no database calls allowed');
  assert.equal(sendCalls, 0, 'no send calls allowed');

  const composer = readFileSync(path.join(__dirname, '../components/outreach/email-composer.tsx'), 'utf8');
  assert.ok(!composer.includes('Start a sequence'), 'composer hides Start a sequence');
  assert.ok(!composer.includes("v: 'sequence'"), 'composer removes sequence mode option');
  assert.ok(composer.includes('data-agent-send="choice-only" onClick={() => setMode(o.v)}'), 'preserves agent-send choice marker');

  const tour = readFileSync(path.join(__dirname, '../components/coach-tour.tsx'), 'utf8');
  assert.ok(!tour.toLowerCase().includes('start a sequence'), 'coach tour drops Start a sequence mention');

  console.log('emails-send sequence disabled: ok');
}

main().catch((err) => { console.error(err); process.exit(1); });
