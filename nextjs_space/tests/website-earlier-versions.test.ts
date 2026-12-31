import assert from 'node:assert/strict';
import Module from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { memoryDatabase } from './fixtures/website-memory';

// "Earlier versions" on My Website, with a pretend database. Nothing real is read.
const rows = Array.from({ length: 33 }, (_, n) => ({ id: `v${n}`, websiteId: 'w', name: `Version ${n}`, type: 'automatic', createdAt: new Date(1_000_000 + n * 1000), document: { secret: true } }));
const tables: Record<string, any[]> = {
  user: [{ id: 'me', email: 'me@example.com', name: 'Robin' }, { id: 'other', email: 'other@example.com', name: 'Dana' }],
  websiteSettings: [{ id: 'w', userId: 'me' }], visualWebsite: [{ id: 'w', userId: 'me', publishedVersionId: 'v30' }],
  visualWebsiteRevision: [...rows, { ...rows[0], id: 'theirs', websiteId: 'w2' }],
};
let email: string | null = 'me@example.com';
const loader = Module as any, original = loader._load, pretend: Record<string, any> = {
  '@/lib/db': { prisma: memoryDatabase(tables) }, '@/auth': { auth: async () => (email ? { user: { email } } : null) },
  '@/lib/preview-actor': { freeUserPreviewActive: () => false }, '@/lib/sprout-builder-stage': { sproutBuilderStageEnabled: () => true },
};
loader._load = (name: string, ...rest: unknown[]) => pretend[name] ?? original(name, ...rest);

(async () => {
  const file = 'app/api/visual-builder/[id]/versions/route.ts';
  assert.ok(existsSync(file) && readFileSync('components/website-builder/builder-cards.tsx', 'utf8').includes('${url}/versions'), 'the address the screen asks for exists');
  const { GET } = require('../app/api/visual-builder/[id]/versions/route');
  const get = async (id: string, query = '') => { const response = await GET(new NextRequest(`http://localhost/api/visual-builder/${id}/versions${query}`), { params: Promise.resolve({ id }) }); return { status: response.status, body: await response.json() }; };
  const first = await get('w');
  assert.equal(first.status, 200); assert.equal(first.body.versions.length, 30); assert.equal(first.body.versions[0].id, 'v32', 'newest first');
  assert.deepEqual([first.body.nextCursor, first.body.publishedVersionId], ['v3', 'v30']);
  const rest = await get('w', '?cursor=v3'); assert.deepEqual([rest.body.versions.map((item: any) => item.id), rest.body.nextCursor], [['v2', 'v1', 'v0'], null]);
  assert.equal((await get('w', '?cursor=theirs')).status, 400, 'a version of another website is no starting point');
  email = 'other@example.com'; assert.equal((await get('w')).status, 404, 'nobody sees the versions of someone else');
  email = null; assert.equal((await get('w')).status, 401);
  console.log('website-earlier-versions: ok'); process.exit(0);
})().catch(e => { console.log(e); process.exit(1); });
