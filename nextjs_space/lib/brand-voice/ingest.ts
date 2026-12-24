// Knowledge ingestion for a Brand Voice Agent: FAQ pairs, pasted text, a web page or whole site,
// and uploaded files (text, Word, PDF). Only extracted text is stored; uploaded bytes are never kept.
import mammoth from 'mammoth';
import { prisma } from '@/lib/db';
import { chunkText } from '@/lib/support/sources';
import { crawlWebsite } from '@/lib/support/crawl';
import { tokensFor } from './retrieval';

export const SOURCE_KINDS = ['faq', 'text', 'url', 'site', 'file'] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_SOURCE_CHARS = 200_000;
export const MAX_CHUNKS_PER_SOURCE = 400;
export const SITE_CRAWL_PAGES = 25;

export interface FaqPair { question: string; answer: string }

export function faqToText(pairs: FaqPair[]): string {
  return pairs
    .map((p) => ({ q: p.question.trim(), a: p.answer.trim() }))
    .filter((p) => p.q && p.a)
    .map((p) => `Q: ${p.q}\nA: ${p.a}`)
    .join('\n\n');
}

/** Each FAQ pair becomes its own chunk so retrieval returns the whole answer with its question. */
export function splitFaq(text: string): string[] {
  return text.split(/\n\s*\n(?=Q:)/).map((s) => s.trim()).filter((s) => /^Q:[\s\S]+\nA:\s*\S/.test(s));
}

const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';

async function extractPdf(buf: Buffer, fileName: string): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('AI reading is not configured, so PDFs cannot be read.');
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      max_tokens: 8000,
      temperature: 0,
      messages: [{
        role: 'user',
        content: [
          { type: 'file', file: { filename: fileName, file_data: `data:application/pdf;base64,${buf.toString('base64')}` } },
          { type: 'text', text: 'Transcribe the full text content of this document exactly, in reading order. Keep headings, lists and table rows (use " | " between cells). Do not summarize or add commentary. Plain text only.' },
        ],
      }],
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`Could not read the PDF (${res.status}).`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('The PDF had no readable text.');
  return text;
}

/** Returns plain text for a supported upload, or throws a readable error. */
export async function extractFileText(buf: Buffer, fileName: string, contentType: string): Promise<string> {
  if (buf.length > MAX_FILE_BYTES) throw new Error('File is larger than 10 MB.');
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const ct = (contentType || '').toLowerCase();
  if (ext === 'pdf' || ct === 'application/pdf') return extractPdf(buf, fileName);
  if (ext === 'docx' || ct === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return value;
  }
  if (['txt', 'md', 'markdown', 'csv'].includes(ext) || ct.startsWith('text/')) return buf.toString('utf8');
  throw new Error('Unsupported file type. Use PDF, Word (.docx), .txt, .md or .csv.');
}

/** (Re)builds the chunks for one source. Never throws: failures are stored on the source row. */
export async function processSource(sourceId: string): Promise<{ ok: boolean; chunkCount: number; error?: string }> {
  const source = await prisma.brandVoiceSource.findUnique({ where: { id: sourceId } });
  if (!source) return { ok: false, chunkCount: 0, error: 'Source not found' };
  try {
    let text = source.content;
    let pieces: string[];
    if (source.kind === 'url' || source.kind === 'site') {
      const site = source.kind === 'site';
      const result = await crawlWebsite(source.origin, site ? 'site' : 'page', site ? SITE_CRAWL_PAGES : 1);
      if (!result.pages.length) throw new Error(result.skipped[0]?.reason || 'No readable text was found at that address.');
      text = result.pages.map((p) => `${p.title}\n${p.url}\n${p.text}`).join('\n\n');
      pieces = result.pages.flatMap((p) => chunkText(p.text).map((c) => `${p.title} (${p.url})\n${c}`));
    } else if (source.kind === 'faq') {
      pieces = splitFaq(text);
    } else {
      pieces = chunkText(text);
    }
    text = text.slice(0, MAX_SOURCE_CHARS);
    pieces = pieces.map((p) => p.trim()).filter(Boolean).slice(0, MAX_CHUNKS_PER_SOURCE);
    if (!pieces.length) throw new Error('There was no text to learn from.');
    await prisma.$transaction([
      prisma.brandVoiceChunk.deleteMany({ where: { sourceId } }),
      prisma.brandVoiceChunk.createMany({
        data: pieces.map((content, position) => ({ sourceId, agentId: source.agentId, content, tokens: tokensFor(`${source.title} ${content}`), position })),
      }),
      prisma.brandVoiceSource.update({ where: { id: sourceId }, data: { status: 'ready', error: null, content: text, chunkCount: pieces.length } }),
    ]);
    return { ok: true, chunkCount: pieces.length };
  } catch (error) {
    const message = (error instanceof Error ? error.message : 'Processing failed').slice(0, 500);
    await prisma.brandVoiceSource.update({ where: { id: sourceId }, data: { status: 'error', error: message } }).catch(() => undefined);
    return { ok: false, chunkCount: 0, error: message };
  }
}
