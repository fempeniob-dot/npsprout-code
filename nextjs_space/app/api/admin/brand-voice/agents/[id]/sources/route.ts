import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { bad } from '@/lib/brand-voice/admin';
import { assertPublicHost, normalizeStartUrl } from '@/lib/support/crawl';
import { extractFileText, faqToText, MAX_FILE_BYTES, MAX_SOURCE_CHARS, processSource } from '@/lib/brand-voice/ingest';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const schema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('faq'), title: z.string().trim().max(160).optional(),
    pairs: z.array(z.object({ question: z.string().trim().max(1000), answer: z.string().trim().max(4000) })).min(1, 'Add at least one question and answer').max(300),
  }),
  z.object({ kind: z.literal('text'), title: z.string().trim().min(1, 'Give the text a title').max(160), content: z.string().trim().min(20, 'Paste at least a sentence or two').max(MAX_SOURCE_CHARS) }),
  z.object({ kind: z.literal('url'), url: z.string().trim().min(1).max(500) }),
  z.object({ kind: z.literal('site'), url: z.string().trim().min(1).max(500) }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const agent = await prisma.brandVoiceAgent.findUnique({ where: { id }, select: { id: true } });
  if (!agent) return bad('Agent not found', 404);

  if ((req.headers.get('content-type') || '').includes('multipart/form-data')) {
    const form = await req.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string') return bad('Choose a file to upload.');
    if (file.size > MAX_FILE_BYTES) return bad('File is larger than 10 MB.');
    let text: string;
    try {
      text = await extractFileText(Buffer.from(await file.arrayBuffer()), file.name, file.type);
    } catch (error) {
      return bad(error instanceof Error ? error.message : 'Could not read that file.', 422);
    }
    if (!text.trim()) return bad('That file had no readable text.', 422);
    const source = await prisma.brandVoiceSource.create({
      data: { agentId: id, kind: 'file', title: file.name.slice(0, 160), origin: file.name.slice(0, 300), content: text.slice(0, MAX_SOURCE_CHARS), status: 'processing' },
    });
    const result = await processSource(source.id);
    return NextResponse.json({ sourceId: source.id, ...result }, { status: result.ok ? 201 : 422 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const input = parsed.data;

  if (input.kind === 'url' || input.kind === 'site') {
    let start: URL;
    try {
      start = normalizeStartUrl(input.url);
      await assertPublicHost(start.hostname);
    } catch (error) {
      return bad(error instanceof Error ? error.message : 'That address cannot be read.');
    }
    const source = await prisma.brandVoiceSource.create({
      data: { agentId: id, kind: input.kind, title: start.hostname + (input.kind === 'url' ? start.pathname.replace(/\/$/, '') : ''), origin: start.toString(), content: '', status: 'processing' },
    });
    // Crawling can take a while; the admin page polls the source status.
    after(() => processSource(source.id));
    return NextResponse.json({ sourceId: source.id, status: 'processing' }, { status: 202 });
  }

  const content = input.kind === 'faq' ? faqToText(input.pairs) : input.content;
  if (!content.trim()) return bad('Add at least one question with an answer.');
  const title = input.kind === 'faq' ? input.title || 'FAQ' : input.title;
  const source = await prisma.brandVoiceSource.create({ data: { agentId: id, kind: input.kind, title, origin: '', content, status: 'processing' } });
  const result = await processSource(source.id);
  return NextResponse.json({ sourceId: source.id, ...result }, { status: result.ok ? 201 : 422 });
}
