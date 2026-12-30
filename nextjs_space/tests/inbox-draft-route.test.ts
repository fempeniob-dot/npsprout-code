import assert from 'node:assert/strict';
import Module from 'node:module';

// The route behind "Suggest a reply", with a made-up database and a made-up AI. Checks who may ask, what the AI is given and that nothing is sent or saved.
const asked: { system: string; user: string }[] = [], looked: any[] = [];
let row: any, signedIn = true, blocked = false, busy = false, broken = false;
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...rest: any[]) {
  if (id === '@/lib/outreach/session') return { requireSender: async () => (signedIn ? { user: { id: 'u1' } } : { response: new Response('{}', { status: 401 }) }) };
  // Only reading is possible here: any write would throw.
  if (id === '@/lib/db') return { prisma: { outreachReply: { findFirst: async (query: any) => { looked.push(query.where); return query.where.userId === 'u1' && query.where.id === row?.id ? row : null; } }, user: { findUnique: async () => ({ name: 'Maya Chen', firstName: 'Maya', lastName: 'Chen', practiceProfile: null }) } } };
  if (id === '@/lib/outreach/inbox') return { isAddressSuppressed: async () => blocked, splitQuoted: (text: string) => ({ main: text.split('\nOn ')[0], quoted: '' }) };
  if (id === '@/lib/request-throttle') return { isThrottled: async (_: string, key: string) => { assert.equal(key, 'u1'); return busy; } };
  if (id === '@/lib/ai/structured') return { generateStructured: async (_: any, system: string, user: string) => { asked.push({ system, user }); if (broken) throw new Error('down'); return { data: { reply: ' Hi David, thank you. ' } }; } };
  return original.call(this, id, ...rest);
};
const { POST } = require('../app/api/inbox/draft/route');
loader._load = original;
process.env.ABACUSAI_API_KEY = 'made-up';
const post = async (body: object) => { const response = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) })); return { status: response.status, ...(await response.json()) }; };
const fresh = () => { row = { id: 'r1', textBody: 'How long is your wait?\nOn Monday Maya wrote: old words', subject: 'Wait times', intent: 'reply', fromName: 'David', fromEmail: 'david@cedar.example', contact: { name: 'David Morales', practiceName: 'Cedar Ridge', email: null } }; asked.length = 0; };

async function main() {
  const quiet = console.error; console.error = () => {};
  fresh(); const good = await post({ replyId: 'r1', instruction: 'Be brief' });
  assert.equal(good.status, 200); assert.equal(good.draft, 'Hi David, thank you.'); assert(asked[0].user.includes('How long is your wait?') && !asked[0].user.includes('old words')); assert(asked[0].user.includes('Be brief')); assert.equal(looked[0].userId, 'u1');
  const no = async (status: number, body: object = { replyId: 'r1' }) => { asked.length = 0; const got = await post(body); assert.equal(got.status, status); if (status !== 502) assert.equal(asked.length, 0, 'the AI is not asked'); };
  signedIn = false; await no(401); signedIn = true;
  await no(404, { replyId: 'someone-elses' }); await no(400, {}); await no(400, { replyId: 'r1', to: 'x@y.example' });
  blocked = true; await no(409); blocked = false; busy = true; await no(429); busy = false;
  row.contact = null; await no(409); fresh(); row.textBody = 'My patient told me about it'; await no(422); fresh(); row.textBody = ''; await no(409); fresh();
  await no(422, { replyId: 'r1', instruction: 'mention DOB 1/2/1980' }); broken = true; await no(502); broken = false;
  delete process.env.ABACUSAI_API_KEY; await no(503);
  console.error = quiet; console.log('inbox-draft-route: ok');
}
main().catch(error => { console.error(error); process.exit(1); });
