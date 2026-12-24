// Exercises the gateway with local fixtures, not the external repositories.
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const cache = path.resolve(root, '../../.cache');
await fs.mkdir(cache, { recursive: true });
const dir = await fs.mkdtemp(path.join(cache, 'leadgen-test-'));
const secret = randomBytes(32).toString('hex');
const id = 'fixture';
await fs.mkdir(path.join(dir, id));
const lines = Array.from({ length: 201 }, (_, i) => JSON.stringify({ npi: `fixture-${i}`, name: 'José' }) + '\n');
await fs.writeFile(path.join(dir, id, 'results.jsonl'), lines.join(''));
await fs.writeFile(path.join(dir, `${id}.json`), JSON.stringify({ id, kind: 'bulk', status: 'completed', createdAt: Date.now(), count: 201, pages: [0, Buffer.byteLength(lines.slice(0, 200).join(''))] }));
await fs.writeFile(path.join(dir, 'interrupted.json'), JSON.stringify({ id: 'interrupted', kind: 'maps', status: 'running', createdAt: Date.now() }));
const child = fork(path.join(root, 'worker.mjs'), [], { env: { ...process.env, LEADGEN_DATA_DIR: dir, LEADGEN_PORT: '0', LEADGEN_WORKER_TOKEN: secret, REACHER_TOKEN: '' }, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
try {
  const [ready] = await Promise.race([once(child, 'message'), once(child, 'exit').then(() => { throw new Error('Worker exited before readiness.'); }), new Promise((_, reject) => { const t = setTimeout(() => reject(new Error('Worker startup timeout')), 10000); t.unref(); })]);
  const base = `http://127.0.0.1:${ready.port}`;
  const headers = { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' };
  let checks = 0;
  const unauth = await fetch(`${base}/v1/jobs/${id}`); assert.equal(unauth.status, 401); checks++;
  const first = await fetch(`${base}/v1/jobs/${id}?cursor=0`, { headers }).then(r => r.json()); assert.equal(first.results.length, 200); assert.equal(first.hasMore, true); checks++;
  const last = await fetch(`${base}/v1/jobs/${id}?cursor=200`, { headers }).then(r => r.json()); assert.equal(last.results.length, 1); assert.equal(last.results[0].npi, 'fixture-200'); assert.equal(last.results[0].name, 'José'); assert.equal(last.hasMore, false); checks++;
  const interrupted = await fetch(`${base}/v1/jobs/interrupted`, { headers }).then(r => r.json()); assert.equal(interrupted.status, 'interrupted'); checks++;
  const duplicate = await fetch(`${base}/v1/jobs`, { method: 'POST', headers, body: JSON.stringify({ requestId: id, kind: 'bulk' }) }).then(r => r.json()); assert.equal(duplicate.id, id); assert.equal(duplicate.status, 'completed'); checks++;
  const missingId = await fetch(`${base}/v1/jobs`, { method: 'POST', headers, body: JSON.stringify({ kind: 'bulk' }) }); assert.equal(missingId.status, 400); checks++;
  const injection = await fetch(`${base}/v1/jobs`, { method: 'POST', headers, body: JSON.stringify({ requestId: '../bad', kind: 'bulk' }) }); assert.equal(injection.status, 400); checks++;
  const newline = await fetch(`${base}/v1/jobs`, { method: 'POST', headers, body: JSON.stringify({ requestId: 'bad-query', kind: 'maps', keyword: 'a\nb' }) }); assert.equal(newline.status, 400); checks++;
  const badPage = await fetch(`${base}/v1/jobs/${id}?cursor=199`, { headers }); assert.equal(badPage.status, 502); checks++;
  const noVerifier = await fetch(`${base}/v1/verify`, { method: 'POST', headers, body: JSON.stringify({ email: 'test@example.com' }) }); assert.equal(noVerifier.status, 503); checks++;
  console.log(`Worker gateway: ${checks} fixture-based checks passed. External repository execution not tested.`);
} finally {
  const exit = once(child, 'exit'); child.kill('SIGTERM'); await exit;
  await fs.rm(dir, { recursive: true, force: true });
}
