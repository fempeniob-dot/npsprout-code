import assert from 'node:assert/strict';
import Module from 'node:module';

// How a member wants to sound, and the limits on pictures Webster makes. No network, no real AI.
type Row = Record<string, any>;
let session: Row = { user: { id: 'u1' } }, plan = 'free', settings: Row | null = { assistantMemory: null }, events: Row[] = [], files: Row[] = [], sent: Row[] = [], picture = true, locks = 0;
const db: Row = {
  user: { findUnique: async () => ({ id: 'u1', name: 'Jane Doe', firstName: 'Jane', lastName: 'Doe', plan }) },
  websiteSettings: { findUnique: async () => settings, update: async ({ data }: Row) => { settings = { ...settings, ...data }; } },
  userEvent: { count: async ({ where }: Row) => events.filter(e => e.userId === where.userId && e.eventName === where.eventName && e.createdAt >= where.createdAt.gte).length, create: async ({ data }: Row) => { const e = { id: `e${events.length}-${Math.random()}`, createdAt: new Date(), ...data }; events.push(e); return e; }, delete: async ({ where }: Row) => { events = events.filter(e => e.id !== where.id); } },
  $queryRaw: async () => { locks++; return []; },
};
db.$transaction = async (work: any) => work(db);
const loader = Module as any, original = loader._load;
const stubs: Row = { '@/lib/db': { prisma: db }, '@/auth': { auth: async () => session }, '@/lib/preview-actor': { freeUserPreviewActive: (s: Row) => !!s?.previewing },
  './files': { saveGeneratedFile: async (userId: string, name: string, bytes: Buffer, source: string) => { files.push({ userId, name, source }); return { id: `f${files.length}`, name }; } } };
loader._load = function (id: string, parent: any, ...rest: any[]) { return id in stubs && (id !== './files' || /website-photo/.test(parent?.filename || '')) ? stubs[id] : original.call(this, id, parent, ...rest); };
const { runServerTool } = require('../lib/copilot/tools');
const { showsMember, NOT_YOU } = require('../lib/ai-team/website-photo');
const { voiceFor, nextVoice } = require('../lib/ai-team/website-voice');
const { parseVoiceProfile } = require('../lib/website-voice-memory');
process.env.ABACUSAI_API_KEY = 'test-only';
(globalThis as any).fetch = async (_url: string, init: Row) => { sent.push(JSON.parse(init.body)); return picture ? { ok: true, json: async () => ({ choices: [{ message: { images: [{ image_url: { url: 'data:image/png;base64,iVBORw0KGgo=' } }] } }] }) } : { ok: false, status: 500 }; };
const make = (prompt: string) => runServerTool('u1', 'generate_image', { prompt }, { agentId: 'team-webster' });

async function main() {
  assert.equal(await voiceFor('u1'), '');
  const first = await runServerTool('u1', 'np_set_voice', { tone: 'warm and direct', avoidWords: ['Journey', 'holistic'] });
  assert.equal(first.ok, true); assert.match(await voiceFor('u1'), /Never use these words: journey, holistic/);
  await runServerTool('u1', 'np_set_voice', { forgetWords: ['holistic'], preferWords: ['care'] });
  const now = parseVoiceProfile(settings!.assistantMemory); assert.deepEqual([now.tone, now.avoidWords, now.preferWords], ['warm and direct', ['journey'], ['care']]);
  assert.deepEqual([nextVoice(now, { preferWords: 'journey' }).avoidWords, nextVoice(now, { preferWords: 'journey' }).preferWords], [[], ['journey', 'care']], 'never on both lists');
  assert.match((await runServerTool('u1', 'np_set_voice', { avoidWords: ['journey'] })).error, /already says that/);
  settings = null; assert.match((await runServerTool('u1', 'np_set_voice', { tone: 'x' })).error, /no website yet/);

  for (const text of ['a headshot for my about page', 'a photo of me in my office', 'my face, smiling', 'Jane Doe at a desk', 'portrait of the provider']) assert(showsMember(text, ['Jane Doe']), text);
  for (const text of ['a quiet office with plants', 'a picture of the office', 'two people walking, seen from behind', 'my office at sunrise']) assert(!showsMember(text, ['Jane Doe']), text);
  assert.equal((await make('A headshot of me')).error, NOT_YOU); assert.equal(sent.length + events.length, 0);
  const one = await make('A quiet office with plants'); assert.equal(one.leftThisMonth, 0); assert.equal(one.placedOnWebsite, false); assert.equal(one.artifact.id, 'f1'); assert.equal(sent[0].model, 'nano_banana_pro'); assert.match(sent[0].messages[0].content, /STRICT RULES/); assert.equal(locks, 1);
  const over = await make('A calm lake'); assert.match(over.error, /used your 1 AI picture/); assert.equal(sent.length, 1);
  events[0].createdAt = new Date(2020, 1, 1); picture = false;
  const broke = await make('A calm lake'); assert.match(broke.error, /did not count/); assert.equal(events.length, 1, 'given back');
  picture = true; plan = 'pro'; assert.equal('leftThisMonth' in await make('A calm lake'), false);
  session = { user: { id: 'u1' }, previewing: true }; assert.equal((await make('A calm lake')).ok, false);
  console.log('website voice and pictures: ok');
}
main().catch(e => { console.error(e); process.exit(1); });
