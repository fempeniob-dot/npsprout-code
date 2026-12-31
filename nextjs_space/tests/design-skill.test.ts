import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import JSZip from 'jszip';
import { memoryKnowledge } from './knowledge-memory';
/** The skill must fit the app's own learning limits: one file, one piece, and the right pieces found for everyday requests. */
const memory = memoryKnowledge(), loader = Module as any, original = loader._load;
loader._load = function (id: string, ...args: any[]) {
  if (id === '@/lib/db') return { prisma: memory.db };
  if (id === '@/lib/aws-config') return { createS3Client: () => ({}), getBucketConfig: () => ({ bucketName: 'test', folderPrefix: '' }) };
  if (id === '@aws-sdk/client-s3') return { GetObjectCommand: class {}, PutObjectCommand: class {}, DeleteObjectCommand: class {} };
  if (id === '@/lib/enrichment/safe-fetch') return { fetchPageOnce: async () => { throw Error('offline'); }, fetchPublicTextOnce: async () => { throw Error('offline'); }, toSiteUrl: () => null };
  return original.call(this, id, ...args);
};
const { KnowledgeService } = require('../lib/ai-team/knowledge-service');
const { extractKnowledge } = require('../lib/ai-team/knowledge-extract');
const { chunkKnowledge } = require('../lib/ai-team/knowledge-policy');
loader._load = original;
const root = path.join(__dirname, '../reference-materials/design-skills/webster-skill');
const files = ['SKILL.md', ...fs.readdirSync(path.join(root, 'reference')).sort().map((f) => 'reference/' + f)];
/** The builder reads the same words from lib/visual-builder/design-guide.ts. Run with UPDATE=1 after changing the skill. */
const guideFile = path.join(__dirname, '../lib/visual-builder/design-guide.ts');
const body = (f: string) => fs.readFileSync(path.join(root, f), 'utf8').replace(/^---[\s\S]*?---\n/, '').trim();
function guideSource() {
  const core = body('SKILL.md').replace(/\nSources:[\s\S]*$/, '').replace(/^# .*\n/, '').replace(/^Use when[^\n]*\n+/, '').trim();
  const guides = files.slice(1).map((f) => { const text = body(f), use = /Use for: ([^\n]*)\n/.exec(text)![1]; return { id: f.replace(/^reference\/\d+-|\.md$/g, ''), words: use.replace(/\.$/, ''), text: text.replace(/Use for: [^\n]*\n+/, '') }; });
  return `/** Webster's design skill, copied from reference-materials/design-skills/webster-skill. Do not edit here: change the skill, then run UPDATE=1 npx tsx tests/design-skill.test.ts */
export const DESIGN_WORKFLOW = ${JSON.stringify(core)};
export type Guide = { id: string; words: string; text: string };
export const GUIDES: Guide[] = [
${guides.map((g) => '  ' + JSON.stringify(g)).join(',\n')},
];
/** Finds a guide by its number, its name or one of its words. */
export function findGuide(topic: string): Guide | undefined {
  const key = topic.toLowerCase().trim(), n = Number(key.replace(/^guide\\s*/, ''));
  if (n >= 1 && n <= GUIDES.length) return GUIDES[n - 1];
  const words = key.split(/[^a-z]+/).filter((w) => w.length > 2), score = (g: Guide) => words.reduce((s, w) => s + (g.id === w ? 5 : g.id.includes(w) ? 3 : 0) + (g.words.toLowerCase().split(/[^a-z]+/).includes(w) ? 2 : 0), 0);
  const best = [...GUIDES].sort((a, b) => score(b) - score(a))[0];
  return score(best) ? best : undefined;
}
`;
}
if (process.env.UPDATE) fs.writeFileSync(guideFile, guideSource());
const own = { userId: 'member', agentId: 'webster' };
const REQUESTS: [string, RegExp][] = [
  ['Build my website', /SKILL/], ['Make my homepage better', /SKILL|07-improving/], ['My website looks boring and plain', /SKILL|01-direction|07-improving/],
  ['Create a landing page for ADHD evaluations', /SKILL|12-page-structure/], ['Redesign my home page', /SKILL|01-direction/], ['Change the fonts and colors', /02-color|03-building|01-direction/],
  ['Rewrite the text on my services page', /05-words|10-copywriting|11-copy-editing/], ['Check my website on mobile', /03-building|08-final-check/],
  ['Review my website', /07-improving|08-final-check/], ['Fix the headline and the booking button', /03-building|05-words/], ['What is missing from my practice website', /09-healthcare|08-final-check/],
  ['Add a gradient to my homepage', /02-color/], ['What colors go well together', /02-color/], ['Use a complementary palette', /02-color/],
  ['I want frosted glass', /01-direction/], ['Make it clean and minimalist', /01-direction/], ['Add gentle motion or animation', /04-motion/],
  ['Is my website ready to go live', /08-final-check/], ['Do the monthly check of my website', /08-final-check/], ['Something is broken on my website', /08-final-check|06-editing/],
  ['Help my site show up on Google', /13-search|14-structured-data|15-ai-search/], ['Change one phone number on my site', /06-editing/],
];
async function main() {
  const zip = new JSZip();
  for (const f of files) zip.file('practice-website-design/' + f, fs.readFileSync(path.join(root, f), 'utf8'));
  const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const out = await extractKnowledge(bytes, 'webster-design-skill.zip'), chunks = chunkKnowledge(out.parts);
  assert.deepEqual(out.warnings, []); assert(chunks.length >= files.length && chunks.length <= 160, `chunk count out of range: ${chunks.length}`);
  assert.equal(fs.readFileSync(guideFile, 'utf8'), guideSource(), 'design-guide.ts is behind the skill. Run with UPDATE=1.');
  // Section 8 checks: idea library cap and every recipe passes cleanPageCss.
  const { cleanPageCss } = require('../lib/visual-builder/page-code');
  const { RECIPES, SITE_IDEAS } = require('../lib/visual-builder/idea-library');
  assert(SITE_IDEAS.length <= 60, `idea library has ${SITE_IDEAS.length} entries (max 60)`);
  for (const [name, recipe] of Object.entries(RECIPES) as [string, { css: string }][]) {
    const cleaned = cleanPageCss(recipe.css);
    assert(cleaned.css.length > 10 && cleaned.left.length === 0, `recipe ${name} failed cleaning: ${cleaned.left.join('; ')}`);
  }
  const service = new KnowledgeService(memory.db, memory.storage, extractKnowledge);
  const row = await service.create(own, { kind: 'file', title: 'Practice website design', name: 'webster-design-skill.zip', bytes, mime: 'application/zip' });
  await service.process(own, row.id); const detail = await service.detail(own, row.id); assert.equal(detail.status, 'review');
  await service.transition(own, row.id, detail.revision, 'approve');
  let most = 0;
  for (const [ask, want] of REQUESTS) {
    const hits = await service.search(own, ask), names = hits.map((h: any) => h.location.replace(/.*\/|\s·.*/g, '')), size = hits.reduce((n: number, h: any) => n + h.text.length, 0);
    most = Math.max(most, size); if (process.env.SHOW) console.log(ask.padEnd(44), String(Math.round(size / 4)).padStart(5), 'tokens |', names.join(', '));
    assert(names.some((n: string) => want.test(n)), `"${ask}" should find ${want}, got ${names.join(', ')}`);
  }
  const all = chunks.reduce((n: number, c: any) => n + c.text.length, 0);
  console.log(`PASS design skill: ${files.length} files, about ${Math.round(all / 4)} tokens in all, at most ${Math.round(most / 4)} per chat message, ${bytes.length} byte zip.`);
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
