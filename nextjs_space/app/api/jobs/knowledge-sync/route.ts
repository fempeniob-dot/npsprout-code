export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { upsertTextSource, type KnowledgeSyncDoc } from '@/lib/support/knowledge-sync';

const MAX_DOCS = 10;

/**
 * POST /api/jobs/knowledge-sync — called by the knowledge-base automation after it
 * regenerates the app knowledge base. Body: { docs: [{ title, text, fileName? }] }.
 * Each doc replaces the Ava Knowledge Source with the same title and is re-chunked.
 * Guarded by JOBS_SECRET (x-jobs-secret header), like every /api/jobs route.
 */
export async function POST(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { docs?: KnowledgeSyncDoc[] } | null;
  const docs = Array.isArray(body?.docs) ? body!.docs.slice(0, MAX_DOCS) : [];
  if (!docs.length) return NextResponse.json({ error: 'Provide docs: [{ title, text }]' }, { status: 400 });

  const results: Array<{ title: string; action: string; status?: string; chunkCount?: number; error?: string | null }> = [];
  for (const doc of docs) {
    try {
      results.push(await upsertTextSource({ title: String(doc?.title || ''), text: String(doc?.text || ''), fileName: doc?.fileName }));
    } catch (e) {
      results.push({ title: doc?.title ?? '', action: 'failed', error: e instanceof Error ? e.message : 'failed' });
    }
  }
  const ok = results.every((r) => r.status === 'ready');
  return NextResponse.json({ ok, results }, { status: ok ? 200 : 207 });
}
