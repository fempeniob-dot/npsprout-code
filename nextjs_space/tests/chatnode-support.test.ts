import assert from 'node:assert/strict';
import Module from 'node:module';
import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { askChatnode, chatnodeSession, chatnodeStatus, maySendToChatnode } from '../lib/support/chatnode';

// Exercise the actual route handlers with isolated auth/DB/provider boundaries.
// No real accounts, provider calls, training uploads or database writes.
const previousEnv = { key: process.env.CHATNODE_API_KEY, bot: process.env.CHATNODE_BOT_ID, provider: process.env.SUPPORT_AI_PROVIDER, llm: process.env.ABACUSAI_API_KEY };
const originalFetch = globalThis.fetch;
const loader = Module as unknown as { _load: (id: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;
let userId: string | null = 'qa-member-a';
let isAdmin = true;
let throttled = false;
let calls: { url: string; body: Record<string, unknown> }[] = [];
let writes: Record<string, unknown>[] = [];
let failure: 'http' | 'timeout' | 'malformed' | null = null;
const stubs: Record<string, unknown> = {
  '@/auth': { auth: async () => userId ? { user: { id: userId } } : null },
  '@/lib/db': { prisma: {
    user: { findUnique: async () => ({ firstName: 'Private name', name: 'Private name', plan: 'pro' }) },
    supportAiTurn: { findFirst: async () => null, create: async (input: { data: Record<string, unknown> }) => { writes.push(input.data); return { id: 'test-turn' }; } },
    supportArticle: { findMany: async (input: { where: unknown }) => { assert.deepEqual(input.where, { published: true, audience: 'all' }); return [{ title: 'Website help', body: 'Open My Website.', relatedPath: '/website-builder' }]; } },
  } },
  '@/lib/admin/auth': { requireAdmin: async () => isAdmin ? { admin: { id: 'qa-admin' } } : { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) } },
  '@/lib/support/shared': { allowMessage: () => !throttled, cleanBody: (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '' },
  '@/lib/support/matcher': { matchArticles: async () => [], confidenceFor: () => 'none', needsHuman: () => false },
  '@/lib/support/source-matcher': { matchSourceChunks: async () => [], sourceConfidence: () => 'none', citationsFor: () => [], citedSourceIds: () => [] },
  '@/lib/support/settings': { getSupportSettings: async () => ({ avaIntro: 'Help' }) },
  '@/lib/support/ava': { buildHelperPrompt: () => 'Local help', callAva: async () => 'Local fallback', parseAvaReply: () => ({ answer: 'Local fallback', link: null, sources: [] }) },
  '@/lib/concierge-knowledge': { buildConciergeSystemPrompt: () => 'Local product help' },
  '@/lib/request-throttle': { clientIp: () => 'test', isThrottled: async () => throttled },
};
loader._load = function (id, ...args) { return id in stubs ? stubs[id] : originalLoad.call(this, id, ...args); };
const member = require('../app/api/support/ask/route');
const visitor = require('../app/api/concierge/chat/route');
const admin = require('../app/api/admin/support/chatnode/route');
const provider = require('../app/api/support/provider/route');
loader._load = originalLoad;

function req(path: string, body?: unknown, cookie?: string) {
  return new NextRequest(`https://support.example${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { cookie } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
function enable() { process.env.CHATNODE_API_KEY = randomBytes(24).toString('hex'); process.env.CHATNODE_BOT_ID = 'qa-agent'; process.env.SUPPORT_AI_PROVIDER = 'chatnode'; }
async function main() {
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(String(init?.body || '{}'));
    calls.push({ url: String(url), body });
    if (String(url).startsWith('https://api.public.chatnode.ai/')) {
      assert.equal(init?.cache, 'no-store');
      if (failure === 'http') return new Response('Provider unavailable', { status: 503 });
      if (failure === 'timeout') throw new Error('Timeout');
      if (failure === 'malformed') return new Response('{broken');
      return Response.json({ message: 'Open My Website.', urls: ['https://npsprout.com/help', 'javascript:alert(1)', 'https://npsprout.com/help?token=private', 'https://other.example/private'], docs: ['https://private.example/document'] });
    }
    return Response.json({ choices: [{ message: { content: 'Local visitor fallback' } }] });
  };
  delete process.env.CHATNODE_API_KEY;
  delete process.env.CHATNODE_BOT_ID;
  process.env.SUPPORT_AI_PROVIDER = 'chatnode';
  assert.equal(chatnodeStatus().provider, 'builtin');
  let response = await member.POST(req('/api/support/ask', { question: 'How do I build my website?' }));
  assert.equal((await response.json()).answer, 'Local fallback');
  assert.equal(calls.length, 0);
  assert.equal((await (await provider.GET()).json()).provider, 'builtin');
  enable();
  assert.equal(chatnodeStatus().provider, 'chatnode');
  const cookie = 'np_support_chatnode=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const request = req('/api/support/ask', undefined, cookie);
  assert.equal(chatnodeSession(request, 'a').id, chatnodeSession(request, 'a').id);
  assert.notEqual(chatnodeSession(request, 'a').id, chatnodeSession(request, 'b').id);
  assert.notEqual(chatnodeSession(request).id, chatnodeSession(request, 'a').id);
  assert.notEqual(chatnodeSession(req('/api/support/ask'), 'a').id, chatnodeSession(req('/api/support/ask'), 'a').id);
  assert.equal(chatnodeSession(request).cookie.httpOnly, true);
  assert.equal(chatnodeSession(request).cookie.secure, true);
  assert(maySendToChatnode('How do I edit my website?'));
  assert(!maySendToChatnode('My patient has a diagnosis.'));
  assert(!maySendToChatnode('Contact me at person@example.com'));
  const sensitiveRequest = { question: 'My patient has a diagnosis.', chatnodeConsent: true };
  response = await member.POST(req('/api/support/ask', sensitiveRequest));
  assert.equal(response.status, 400);
  response = await member.POST(req('/api/support/ask', { question: 'Website help' }));
  assert.equal(response.status, 400);
  assert.equal(calls.length, 0);
  userId = null;
  assert.equal((await member.POST(req('/api/support/ask', { question: 'Help' }))).status, 401);
  userId = 'qa-member-a'; throttled = true;
  assert.equal((await member.POST(req('/api/support/ask', { question: 'Help' }))).status, 429);
  throttled = false;
  response = await member.POST(req('/api/support/ask', { question: 'How do I build my website?', chatnodeConsent: true, history: [{ role: 'user', content: 'old private transcript' }], chat_session_id: 'attacker-session' }, cookie));
  const answer = await response.json();
  assert.equal(answer.provider, 'chatnode');
  assert.equal(answer.offerHuman, true);
  assert.equal(answer.turnId, 'test-turn');
  assert.equal(answer.citations.length, 2);
  assert.deepEqual(answer.citations[1], { title: 'ChatNode knowledge document', url: null });
  assert.match(response.headers.get('set-cookie') || '', /HttpOnly/);
  assert.deepEqual(Object.keys(calls[0].body).sort(), ['chat_session_id', 'message', 'streaming']);
  assert.equal(calls[0].body.message, 'How do I build my website?');
  assert.notEqual(calls[0].body.chat_session_id, 'attacker-session');
  assert(!JSON.stringify(calls).includes('Private name'));
  assert(!JSON.stringify(calls).includes('old private transcript'));
  assert.deepEqual(writes.at(-1)?.sourceIds, []);
  for (const problem of ['http', 'timeout', 'malformed'] as const) {
    failure = problem;
    response = await member.POST(req('/api/support/ask', { question: 'Website help', chatnodeConsent: true }));
    const fallback = await response.json();
    assert.equal(fallback.provider, 'builtin-fallback');
    assert.equal(fallback.answer, 'Local fallback');
    assert(fallback.offerHuman);
  }
  failure = null;
  const count = calls.length;
  response = await visitor.POST(req('/api/concierge/chat', { messages: [{ role: 'user', content: 'Website help' }] }));
  assert.equal(response.status, 400); assert.equal(calls.length, count);
  response = await visitor.POST(req('/api/concierge/chat', { messages: [{ role: 'user', content: 'Website help' }], chatnodeConsent: true }, cookie));
  assert.equal((await response.json()).reply, 'Open My Website.');
  assert.notEqual(calls.at(-1)?.body.chat_session_id, calls[0].body.chat_session_id);
  process.env.ABACUSAI_API_KEY = randomBytes(24).toString('hex'); failure = 'http';
  response = await visitor.POST(req('/api/concierge/chat', { messages: [{ role: 'user', content: 'Website help' }], chatnodeConsent: true }));
  assert.equal((await response.json()).provider, 'builtin-fallback'); failure = null;
  isAdmin = false;
  assert.equal((await admin.GET(req('/api/admin/support/chatnode?export=articles'))).status, 403);
  assert.equal((await admin.POST(req('/api/admin/support/chatnode', { question: 'Help' }))).status, 403);
  isAdmin = true;
  response = await admin.GET(req('/api/admin/support/chatnode?export=articles'));
  assert.match(response.headers.get('content-disposition') || '', /attachment/);
  assert.match(await response.text(), /Website help/);
  assert.equal((await admin.POST(req('/api/admin/support/chatnode', { question: 'Website help', chatnodeConsent: true }))).status, 200);
  delete process.env.CHATNODE_API_KEY;
  assert.equal((await admin.POST(req('/api/admin/support/chatnode', { question: 'Website help', chatnodeConsent: true }))).status, 409);
  await assert.rejects(askChatnode('Help', 'session'), /not configured/);
  console.log('PASS: real member/visitor/admin handlers with mocked boundaries: missing configuration, auth, rate limits, consent, sensitive-text guard, account/session isolation, payload minimization, safe citations, persistence, provider failures and protected knowledge export. No live provider calls or DB writes.');
}
main().finally(() => {
  globalThis.fetch = originalFetch; loader._load = originalLoad;
  for (const [key, value] of Object.entries({ CHATNODE_API_KEY: previousEnv.key, CHATNODE_BOT_ID: previousEnv.bot, SUPPORT_AI_PROVIDER: previousEnv.provider, ABACUSAI_API_KEY: previousEnv.llm })) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
}).catch((error) => { console.error(error); process.exitCode = 1; });
