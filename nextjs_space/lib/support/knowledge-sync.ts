/**
 * Knowledge sync — lets an automation (or a one-off script) publish a Markdown/text
 * document straight into Ava's Knowledge Sources, replacing the previous version of
 * the same document in place so Ava keeps answering while it is re-read.
 *
 * One SupportSource row per document title; the file is stored in cloud storage
 * under knowledge-sync/<slug>.md and re-chunked through the normal processSource path.
 */
import { prisma } from '@/lib/db';
import { putObject } from '@/lib/s3';
import { MAX_SOURCE_BYTES, processSource } from '@/lib/support/sources';

export interface KnowledgeSyncDoc {
  /** Stable title; the row with this exact title is replaced. */
  title: string;
  /** Plain text or Markdown body. */
  text: string;
  /** Optional file name shown in Admin → Knowledge (defaults to a slug of the title). */
  fileName?: string;
}

export interface KnowledgeSyncResult {
  id: string;
  title: string;
  action: 'created' | 'updated';
  status: string;
  chunkCount: number;
  error: string | null;
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'document';
}

/** Create or replace one text source by title, then (re)process it so Ava can use it. */
export async function upsertTextSource(doc: KnowledgeSyncDoc, uploadedById?: string | null): Promise<KnowledgeSyncResult> {
  const title = doc.title.trim().slice(0, 160);
  const text = (doc.text || '').trim();
  if (!title) throw new Error('title is required');
  if (text.length < 20) throw new Error(`"${title}": text is too short`);
  const buf = Buffer.from(text, 'utf8');
  if (buf.length > MAX_SOURCE_BYTES) throw new Error(`"${title}": text is larger than 25 MB`);

  const fileName = (doc.fileName || `${slugify(title)}.md`).replace(/[^\w.-]+/g, '-').slice(0, 120);
  const cloud_storage_path = `knowledge-sync/${slugify(title)}.md`;
  await putObject(buf, cloud_storage_path, 'text/markdown; charset=utf-8');

  const existing = await prisma.supportSource.findFirst({ where: { title, kind: 'text' }, orderBy: { createdAt: 'asc' } });
  const data = { fileName, contentType: 'text/markdown', kind: 'text', cloud_storage_path, isPublic: false, sizeBytes: buf.length, avaEnabled: true };
  const row = existing
    ? await prisma.supportSource.update({ where: { id: existing.id }, data })
    : await prisma.supportSource.create({ data: { title, ...data, uploadedById: uploadedById ?? null } });

  await processSource(row.id);
  const fresh = await prisma.supportSource.findUnique({ where: { id: row.id }, select: { status: true, chunkCount: true, error: true } });
  return {
    id: row.id,
    title,
    action: existing ? 'updated' : 'created',
    status: fresh?.status ?? 'unknown',
    chunkCount: fresh?.chunkCount ?? 0,
    error: fresh?.error ?? null,
  };
}
