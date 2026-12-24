import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { promises as fs, createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.LEADGEN_DATA_DIR || '/data';
const token = process.env.LEADGEN_WORKER_TOKEN;
if (!token || token.length < 32) throw new Error('Configure a worker token with at least 32 characters.');
const digest = v => createHash('sha256').update(v).digest();
const authDigest = digest(`Bearer ${token}`);
const ID = /^[a-zA-Z0-9_-]{1,100}$/;
let busy = false;
let lastVerify = 0;
let foreground = false;
await fs.mkdir(dataDir, { recursive: true });
const jobs = new Map();
async function persist(job) { await fs.writeFile(path.join(dataDir, `${job.id}.json.tmp`), JSON.stringify(job)); await fs.rename(path.join(dataDir, `${job.id}.json.tmp`), path.join(dataDir, `${job.id}.json`)); }
for (const name of await fs.readdir(dataDir)) {
  if (!/^[a-zA-Z0-9_-]+\.json$/.test(name)) continue;
  const job = JSON.parse(await fs.readFile(path.join(dataDir, name), 'utf8'));
  if (!ID.test(job.id)) continue;
  if (job.status === 'running') { job.status = 'interrupted'; await persist(job); }
  jobs.set(job.id, job);
}
function execute(command, args, { input = '', timeout = 60000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env: { PATH: process.env.PATH, HOME: process.env.HOME, PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH, PLAYWRIGHT_DRIVER_PATH: process.env.PLAYWRIGHT_DRIVER_PATH }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; let tooLarge = false; let blocked = false; let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeout);
    child.stdout.on('data', chunk => { if (out.length + chunk.length > 4_000_000) { tooLarge = true; child.kill('SIGKILL'); } else out += chunk.toString(); });
    child.stderr.on('data', chunk => { if (/\b(403|429)\b|captcha|access denied/i.test(chunk.toString())) { blocked = true; child.kill('SIGKILL'); } });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => { clearTimeout(timer); if (code !== 0 || tooLarge || blocked || timedOut) reject(new Error(blocked ? 'Provider blocked this request; no automatic retry.' : `Worker process failed (${code ?? 'signal'}).`)); else resolve(out); });
    child.stdin.on('error', () => {}); child.stdin.end(input);
  });
}
async function indexLines(filename) {
  const pages = [0]; let bytes = 0; let count = 0;
  for await (const line of createInterface({ input: createReadStream(filename), crlfDelay: Infinity })) {
    if (!line.trim()) throw new Error('Unexpected blank line in normalized results.');
    JSON.parse(line); count++; bytes += Buffer.byteLength(line) + 1;
    if (count % 200 === 0) pages.push(bytes);
  }
  return { pages, count };
}
async function runJob(job) {
  const dir = path.join(dataDir, job.id); await fs.mkdir(dir, { recursive: true });
  if (job.kind === 'bulk') {
    await execute('python3', [path.join(root, 'bulk-filter.py'), dir], { timeout: 4 * 60 * 60 * 1000 });
    await execute('npsprout-nppes', [path.join(dir, 'pmhnp.csv'), path.join(dir, 'results.jsonl')], { timeout: 30 * 60 * 1000 });
    await fs.unlink(path.join(dir, 'pmhnp.csv'));
    job.snapshot = JSON.parse(await fs.readFile(path.join(dir, 'snapshot.json'), 'utf8'));
  } else {
    await fs.writeFile(path.join(dir, 'queries.txt'), job.keyword + '\n');
    const output = path.join(dir, 'maps.json');
    await execute('google-maps-scraper', ['-input', path.join(dir, 'queries.txt'), '-results', output, '-json', '-email', '-c', '1', '-depth', '1', '-exit-on-inactivity', '3m'], { timeout: 12 * 60 * 1000 });
    const stat = await fs.stat(output); if (stat.size > 20_000_000) throw new Error('Maps result exceeded the safety limit.');
    const text = (await fs.readFile(output, 'utf8')).trim();
    const rows = text ? (text.startsWith('[') ? JSON.parse(text) : text.split('\n').filter(Boolean).map(line => JSON.parse(line))) : [];
    if (!Array.isArray(rows)) throw new Error('Invalid Maps output.');
    await fs.writeFile(path.join(dir, 'results.jsonl'), rows.slice(0, 200).map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
    await fs.unlink(output);
  }
  Object.assign(job, await indexLines(path.join(dir, 'results.jsonl')));
}
async function pump() {
  if (busy) return;
  const job = [...jobs.values()].find(j => j.status === 'queued'); if (!job) return;
  busy = true; job.status = 'running'; await persist(job);
  try { await runJob(job); job.status = 'completed'; }
  catch (e) { job.status = 'failed'; job.error = e.message; console.error('[leadgen-worker]', job.id, job.error); }
  finally { await persist(job); busy = false; void pump(); }
}
async function resultPage(job, cursor) {
  if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor % 200 !== 0 || cursor > (job.count || 0)) throw new Error('Invalid result cursor.');
  if (cursor === job.count) return { results: [], nextCursor: cursor, hasMore: false };
  const input = createReadStream(path.join(dataDir, job.id, 'results.jsonl'), { start: job.pages[cursor / 200] });
  const lines = createInterface({ input, crlfDelay: Infinity }); const results = [];
  try { for await (const line of lines) { results.push(JSON.parse(line)); if (results.length === 200) break; } }
  finally { lines.close(); input.destroy(); }
  return { results, nextCursor: cursor + results.length, hasMore: cursor + results.length < job.count };
}
async function body(req) {
  let text = ''; for await (const chunk of req) { text += chunk; if (text.length > 20000) throw new Error('Request too large.'); }
  return JSON.parse(text || '{}');
}
function send(res, status, value) { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); }
const server = http.createServer(async (req, res) => {
  if (!timingSafeEqual(authDigest, digest(String(req.headers.authorization || '')))) return send(res, 401, { error: 'Unauthorized' });
  try {
    const u = new URL(req.url, 'http://worker');
    if (req.method === 'GET' && u.pathname === '/v1/health') {
      const available = (bin, args) => spawnSync(bin, args, { timeout: 15000, stdio: 'ignore' }).status === 0;
      return send(res, 200, { capabilities: { npi: available('Rscript', ['-e', 'library(npi);library(jsonlite)']), ruby: available('ruby', ['-e', 'require "nppes_api"']), bulk: available('test', ['-x', '/usr/local/bin/npsprout-nppes']), maps: available('test', ['-x', '/usr/local/bin/google-maps-scraper']), reacher: false, legacy: false }, reacherConfigured: !!process.env.REACHER_TOKEN, note: 'Capabilities are installation checks, not successful provider queries or SMTP reachability.' });
    }
    if (req.method === 'POST' && u.pathname === '/v1/npi/search') {
      if (foreground) return send(res, 429, { error: 'Another foreground operation is running.' });
      const b = await body(req);
      if (!['ropensci', 'ruby'].includes(b.source) || !['NPI-1', 'NPI-2'].includes(b.entityType) || !/^[A-Z]{2}$/.test(b.state) || !Number.isInteger(b.skip) || b.skip < 0 || b.skip > 1000 || b.skip % 200 !== 0 || typeof b.city !== 'string' || b.city.length > 80 || !/^(\d{5})?$/.test(b.postalCode)) return send(res, 400, { error: 'Invalid search.' });
      foreground = true;
      try {
        const text = await execute(b.source === 'ruby' ? 'ruby' : 'Rscript', [path.join(root, b.source === 'ruby' ? 'npi-search.rb' : 'npi-search.R')], { input: JSON.stringify(b), timeout: 85000 });
        const data = JSON.parse(text); if (data.Errors?.length) throw new Error('Registry rejected search.');
        if (!Array.isArray(data.results) && data.result_count !== 0) throw new Error('Unexpected registry result.');
        return send(res, 200, { results: data.results || [] });
      } finally { foreground = false; }
    }
    if (req.method === 'POST' && u.pathname === '/v1/verify') {
      if (foreground || Date.now() - lastVerify < 3000) return send(res, 429, { error: 'Verification is rate limited.' });
      const b = await body(req);
      if (typeof b.email !== 'string' || b.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return send(res, 400, { error: 'Invalid email.' });
      if (!process.env.REACHER_TOKEN) return send(res, 503, { error: 'Reacher is not configured.' });
      foreground = true; lastVerify = Date.now();
      try {
        const r = await fetch('http://reacher:8080/v0/check_email', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-reacher-secret': process.env.REACHER_TOKEN }, body: JSON.stringify({ to_email: b.email }), signal: AbortSignal.timeout(55000), redirect: 'error' });
        if (!r.ok) throw new Error(`Reacher returned ${r.status}.`);
        const d = await r.json(); return send(res, 200, { is_reachable: d.is_reachable, smtp: d.smtp, misc: d.misc });
      } finally { foreground = false; }
    }
    if (req.method === 'POST' && u.pathname === '/v1/jobs') {
      const b = await body(req);
      if (typeof b.requestId !== 'string' || !ID.test(b.requestId) || !['maps', 'bulk'].includes(b.kind)) return send(res, 400, { error: 'Invalid job.' });
      if (jobs.has(b.requestId)) { const j = jobs.get(b.requestId); return send(res, 200, { id: j.id, status: j.status }); }
      if ([...jobs.values()].filter(j => ['queued', 'running'].includes(j.status)).length >= 10) return send(res, 429, { error: 'Queue is full.' });
      if (b.kind === 'maps' && (typeof b.keyword !== 'string' || b.keyword.length > 300 || /[\r\n]/.test(b.keyword))) return send(res, 400, { error: 'Invalid keyword.' });
      // Only this worker's expired artifacts are removed; app prospect records are never deleted.
      for (const [id, old] of jobs) if (['completed', 'failed', 'interrupted'].includes(old.status) && Date.now() - old.createdAt > 30 * 86400000) { await fs.rm(path.join(dataDir, id), { recursive: true, force: true }); await fs.rm(path.join(dataDir, `${id}.json`), { force: true }); jobs.delete(id); }
      if (jobs.size >= 1000) return send(res, 409, { error: 'Worker job retention capacity reached.' });
      const job = { id: b.requestId, kind: b.kind, keyword: b.keyword, createdAt: Date.now(), status: 'queued' }; jobs.set(job.id, job); await persist(job); void pump(); return send(res, 202, { id: job.id, status: job.status });
    }
    if (req.method === 'GET' && u.pathname.startsWith('/v1/jobs/')) {
      const id = u.pathname.slice('/v1/jobs/'.length); if (!ID.test(id) || !jobs.has(id)) return send(res, 404, { error: 'Job not found.' });
      const j = jobs.get(id); const result = j.status === 'completed' ? await resultPage(j, Number(u.searchParams.get('cursor') || 0)) : {};
      return send(res, 200, { id: j.id, status: j.status, snapshot: j.snapshot, ...result });
    }
    return send(res, 404, { error: 'Not found.' });
  } catch (e) { console.error('[leadgen-worker] request failed', e.message); return send(res, 502, { error: 'Worker operation failed; no automatic retry.' }); }
});
server.requestTimeout = 100000;
server.listen(Number(process.env.LEADGEN_PORT || 8095), '0.0.0.0', () => {
  if (process.send) process.send({ ready: true, port: server.address().port });
});
void pump();
