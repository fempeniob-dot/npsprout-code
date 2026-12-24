/**
 * One-off / local loader: publishes the generated knowledge-base files into Ava's
 * Knowledge Sources through the same code path as /api/jobs/knowledge-sync.
 *
 *   yarn tsx --require dotenv/config scripts/sync-knowledge-base.ts <folder>
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { upsertTextSource } from '../lib/support/knowledge-sync';
import { prisma } from '../lib/db';

const DOCS: Array<{ title: string; file: string }> = [
  { title: 'NP Sprout member knowledge base (Ava)', file: 'ava-knowledge-base.md' },
  { title: 'NP Sprout app & architecture knowledge base', file: 'architecture-knowledge-base.md' },
  { title: 'NP Sprout routes appendix', file: 'appendix-routes.md' },
];

async function main() {
  const folder = process.argv[2];
  if (!folder) throw new Error('usage: sync-knowledge-base.ts <folder>');
  for (const d of DOCS) {
    const text = readFileSync(join(folder, d.file), 'utf8');
    const r = await upsertTextSource({ title: d.title, text, fileName: d.file });
    console.log(`${r.action} ${r.title}: ${r.status}, ${r.chunkCount} chunks${r.error ? ` (${r.error})` : ''}`);
  }
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
