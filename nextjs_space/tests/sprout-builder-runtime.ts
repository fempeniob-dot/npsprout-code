import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { encode } from 'next-auth/jwt';
import { prisma } from '../lib/db';
import { sanitizeBuilderHtml } from '../lib/sprout-builder-html';
import { sproutBuilderStageEnabled } from '../lib/sprout-builder-stage';

async function main() {
  const command = process.argv[2];
  if (command === 'setup') {
    const id = `sprout-builder-qa-${randomUUID()}`;
    const user = await prisma.user.create({ data: {
      id, email: `${id}@example.invalid`, name: 'Stage Builder QA', onboardingStage: 'completed',
      websiteSettings: { create: { slug: id, heroTitle: 'Preserved existing draft', published: false } },
    }, include: { websiteSettings: true } });
    const tokenData = { id, sub: id, email: user.email, role: 'user', plan: 'free', onboardingStage: 'completed', signupSource: 'direct' };
    const secret = process.env.NEXTAUTH_SECRET!;
    const token = await encode({ secret, token: tokenData, maxAge: 900 });
    const previewToken = await encode({ secret, token: { ...tokenData, previewActor: 'free_new_user' }, maxAge: 900 });
    // Captured only by the browser test subprocess; never logged or stored.
    process.stdout.write(JSON.stringify({ userId: id, websiteId: user.websiteSettings!.id, token, previewToken }));
    return;
  }
  if (command === 'verify' || command === 'cleanup') {
    const id = process.env.SPROUT_QA_USER_ID!;
    assert(id?.startsWith('sprout-builder-qa-'));
    if (command === 'cleanup') {
      await prisma.user.deleteMany({ where: { id, email: `${id}@example.invalid` } });
      console.log('PASS isolated QA fixture removed; no existing member data changed');
      return;
    }
    const site = await prisma.websiteSettings.findUniqueOrThrow({ where: { userId: id } });
    assert(site.builderHtml?.includes('Stage builder saved heading'));
    const classes = [...site.builderHtml!.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/));
    assert(classes.length && classes.every(c => c.startsWith('sprout-')));
    assert(!/contenteditable|draggable|sprout-selected|sprout-drag-handle/.test(site.builderHtml!));
    assert.equal(site.heroTitle, 'Preserved existing draft');
    assert.equal(site.published, false);
    assert.equal(site.publishedContent, null);
    console.log('PASS database builderHtml contains edited heading, sprout-only classes, no editing chrome; existing draft/publication fields unchanged');
    return;
  }
  const context: any = { window: {} };
  runInNewContext(readFileSync('public/builder/sprout-sections.js', 'utf8'), context);
  assert.equal(Object.keys(context.window.SPROUT_SECTIONS).length, 10);
  for (const section of Object.values(context.window.SPROUT_SECTIONS) as any[]) {
    const clean = sanitizeBuilderHtml(section.html);
    assert(clean.includes('sprout-section'));
    assert([...clean.matchAll(/class="([^"]*)"/g)].every(m => m[1].split(/\s+/).every(c => c.startsWith('sprout-'))));
    assert.equal(sanitizeBuilderHtml(clean), clean);
    if (section.label === 'Image + Text') assert(clean.includes('data:image/png;base64,'));
  }
  const unsafe = sanitizeBuilderHtml('<div class="section sprout-section evil" onclick="alert(1)"><script>alert(1)</script><img src="javascript:alert(1)" onerror="alert(2)"><a href="javascript:alert(1)">X</a><div style="background:url(https://bad.test);color:red;position:fixed">text</div></div>');
  assert(!/script|onclick|onerror|javascript|evil|url\(|position:fixed/.test(unsafe));
  assert.equal(sanitizeBuilderHtml(''), '');
  console.log('PASS all 10 sections sanitize idempotently; unsafe markup removed; empty canvas supported');
  const original = { ...process.env };
  Object.assign(process.env, { NODE_ENV: 'production' });
  delete process.env.NEXT_PUBLIC_STAGE;
  assert.equal(sproutBuilderStageEnabled(), false);
  const { POST } = await import('../app/api/website-builder/[id]/save/route');
  const { NextRequest } = await import('next/server');
  const response = await POST(new NextRequest('http://localhost:3000/api/website-builder/test/save', { method: 'POST' }), { params: Promise.resolve({ id: 'test' }) });
  assert.equal(response.status, 404);
  const { default: proxy } = await import('../proxy');
  const gate = await proxy(new NextRequest('http://localhost:3000/website-builder/test/stage'), {} as any);
  assert.equal(gate.status, 404);
  process.env.NEXT_PUBLIC_STAGE = 'true';
  assert.equal(sproutBuilderStageEnabled(), false);
  const approvedHost = 'npc-marketing-webbuilder.abacusai.app';
  assert.equal(sproutBuilderStageEnabled(new Headers({ host: approvedHost })), true);
  assert.equal(sproutBuilderStageEnabled(new Headers({ host: 'localhost:3000', 'x-forwarded-host': approvedHost })), true);
  for (const approved of ['beta.npsprout.com', 'npsprout.com']) {
    assert.equal(sproutBuilderStageEnabled(new Headers({ host: approved })), true);
    assert.equal(sproutBuilderStageEnabled(new Headers({ host: 'localhost:3000', 'x-forwarded-host': approved })), true);
  }
  for (const host of ['npc-marketing-preview.abacusai.app', 'npc-marketing-preview-19953106a.abacusai.app', 'npc-marketing-preview-138b5a5e51.abacusai.app', `${approvedHost}.evil.test`, `${approvedHost},beta.npsprout.com`]) {
    assert.equal(sproutBuilderStageEnabled(new Headers({ host })), false);
    const blockedRequest = new NextRequest(`https://${host.split(',')[0]}/api/website-builder/test/save`, { method: 'POST', headers: { host } });
    assert.equal((await POST(blockedRequest, { params: Promise.resolve({ id: 'test' }) })).status, 404);
    assert.equal((await proxy(new NextRequest(`https://${host.split(',')[0]}/website-builder/test/stage`, { headers: { host } }), {} as any)).status, 404);
  }
  assert.equal(sproutBuilderStageEnabled(new Headers({ host: approvedHost, 'x-forwarded-host': 'npc-marketing-preview.abacusai.app' })), false);
  Object.assign(process.env, original);
  console.log('PASS production host gate: approved hostname allowed; the three other deployments, missing host and lookalikes blocked; API/proxy return 404 on excluded hosts');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
