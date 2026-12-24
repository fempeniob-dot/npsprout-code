import { GetObjectCommand } from '@aws-sdk/client-s3';
import { prisma } from '@/lib/db';
import { createS3Client, getBucketConfig } from '@/lib/aws-config';
import { getFileUrl } from '@/lib/s3';
import { tokenize } from './matcher';
import { crawlWebsite, type CrawlMode } from './crawl';

const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';

export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
/** Videos are larger than documents; they stay under the single-upload limit and are capped by length below. */
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 30 * 60;
/** Audio longer than this (after extraction) would not fit a single transcription request. */
const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
const FFMPEG_CREATE = 'https://apps.abacus.ai/api/createRunFfmpegCommandRequest';
const FFMPEG_STATUS = 'https://apps.abacus.ai/api/getRunFfmpegCommandStatus';

/** Sources that are processed in the background (the panel polls the row until it is ready or failed). */
export function isBackgroundKind(kind: string): boolean {
  return kind === 'web' || kind === 'video';
}

export type SourceKind = 'pdf' | 'text' | 'docx' | 'sheet' | 'image' | 'video' | 'web';

/** Map an upload's MIME type / file name to a source kind. Returns null when unsupported. */
export function sourceKindFor(contentType: string, fileName: string): SourceKind | null {
  const ct = (contentType || '').toLowerCase();
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (ct === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (ct === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === 'docx') return 'docx';
  if (
    ct === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    ct === 'application/vnd.ms-excel' ||
    ['xlsx', 'xls'].includes(ext)
  ) return 'sheet';
  if (ct === 'text/csv' || ext === 'csv') return 'sheet';
  if (ct.startsWith('text/') || ['txt', 'md', 'markdown'].includes(ext)) return 'text';
  if (ct.startsWith('image/') && ct !== 'image/svg+xml') return 'image';
  if (ct.startsWith('video/')) return 'video';
  return null;
}

async function readObject(cloud_storage_path: string): Promise<Buffer> {
  const s3 = createS3Client();
  const { bucketName } = getBucketConfig();
  const res = await s3.send(new GetObjectCommand({ Bucket: bucketName, Key: cloud_storage_path }));
  const bytes = await res.Body?.transformToByteArray();
  if (!bytes) throw new Error('Could not read the uploaded file from storage.');
  return Buffer.from(bytes);
}

async function llmText(messages: unknown[], model = 'gpt-5.4-mini', maxTokens = 8000): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('AI reading is not configured.');
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, max_tokens: maxTokens, temperature: 0, messages }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`AI reading failed (${res.status}) ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string') throw new Error('AI returned no text.');
  return text;
}

const EXTRACT_INSTRUCTION =
  'Transcribe the full text content of this document exactly, in reading order. Keep headings, lists and table rows (use " | " between table cells). Do not summarize, do not add commentary. If a page is empty, skip it. Output plain text only.';

async function extractPdf(buf: Buffer, fileName: string): Promise<string> {
  return llmText([
    {
      role: 'user',
      content: [
        { type: 'file', file: { filename: fileName, file_data: `data:application/pdf;base64,${buf.toString('base64')}` } },
        { type: 'text', text: EXTRACT_INSTRUCTION },
      ],
    },
  ]);
}

async function extractImage(buf: Buffer, contentType: string): Promise<string> {
  return llmText(
    [
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:${contentType};base64,${buf.toString('base64')}` } },
          {
            type: 'text',
            text: 'Describe this image for a support knowledge base. First transcribe every piece of visible text exactly. Then, in a short paragraph, describe what the image shows (screens, diagrams, steps, charts and their values). Plain text only.',
          },
        ],
      },
    ],
    'gpt-5.4-mini',
    3000,
  );
}

/** Pull the spoken audio out of an uploaded video with the video-processing service and return the audio bytes. */
async function extractAudioTrack(sourceId: string, cloud_storage_path: string, contentType: string): Promise<Buffer> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('Video processing is not configured.');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
  const inputUrl = await getFileUrl(cloud_storage_path, contentType || 'video/mp4', false);
  const create = await fetch(FFMPEG_CREATE, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      input_files: { in_1: inputUrl },
      output_files: { out_1: 'audio.mp3' },
      ffmpeg_command: `-i {{in_1}} -vn -map 0:a:0 -ac 1 -ar 16000 -b:a 32k -t ${MAX_VIDEO_SECONDS} {{out_1}}`,
      max_command_run_seconds: 600,
    }),
  });
  if (!create.ok) {
    const t = await create.text().catch(() => '');
    throw new Error(`Could not start audio extraction (${create.status}) ${t.slice(0, 160)}`);
  }
  const { request_id } = await create.json();
  if (!request_id) throw new Error('Audio extraction did not start.');

  const deadline = Date.now() + 9 * 60 * 1000;
  let audioUrl = '';
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = await fetch(FFMPEG_STATUS, { method: 'POST', headers, body: JSON.stringify({ request_id }) });
    const j = await st.json().catch(() => ({}));
    const status = j?.status || 'FAILED';
    if (status === 'SUCCESS') {
      audioUrl = j?.result?.result?.out_1 || '';
      break;
    }
    if (status === 'FAILED') {
      const err = String(j?.result?.error || 'audio extraction failed');
      if (/does not contain any stream|Stream map .* matches no streams|0:a:0/i.test(err)) throw new Error('This video has no audio track, so there is nothing to transcribe.');
      throw new Error(`Audio extraction failed: ${err.slice(0, 200)}`);
    }
  }
  if (!audioUrl) throw new Error('Audio extraction timed out. Try a shorter video.');
  // Stage 2 of 2 for the progress pill.
  await prisma.supportSource.update({ where: { id: sourceId }, data: { crawlProgress: 2 } }).catch(() => {});

  const audio = await fetch(audioUrl);
  if (!audio.ok) throw new Error('Could not download the extracted audio.');
  const buf = Buffer.from(await audio.arrayBuffer());
  if (buf.length < 2000) throw new Error('This video has no audible speech to transcribe.');
  if (buf.length > MAX_AUDIO_BYTES) throw new Error('The spoken audio is too long to transcribe. Keep videos under 30 minutes.');
  return buf;
}

const TRANSCRIBE_INSTRUCTION =
  'Transcribe everything spoken in this audio verbatim, in the original language. Write it as readable paragraphs, starting a new paragraph when the topic or speaker changes, and prefix each paragraph with its approximate start time like [03:45]. Do not summarize, translate or add commentary. If nothing is spoken, output exactly NO_SPEECH.';

/** Turn extracted audio into a transcript with a speech-capable model (second model as a fallback). */
async function transcribeAudio(buf: Buffer): Promise<string> {
  const messages = [
    {
      role: 'user',
      content: [
        { type: 'text', text: TRANSCRIBE_INSTRUCTION },
        { type: 'input_audio', input_audio: { data: buf.toString('base64'), format: 'mp3' } },
      ],
    },
  ];
  let text: string;
  try {
    text = await llmText(messages, 'gemini-3.1-flash-lite', 16000);
  } catch (e) {
    console.warn('[support/sources] primary transcription failed, retrying with fallback model', e instanceof Error ? e.message : e);
    text = await llmText(messages, 'gemini-3.8-flash', 16000);
  }
  if (/^\s*NO_SPEECH\s*$/i.test(text)) throw new Error('No speech was detected in this video.');
  return text;
}

async function extractVideo(src: { id: string; cloud_storage_path: string; contentType: string }): Promise<string> {
  const audio = await extractAudioTrack(src.id, src.cloud_storage_path, src.contentType);
  return transcribeAudio(audio);
}

async function extractDocx(buf: Buffer): Promise<string> {
  const mammoth = await import('mammoth');
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return value;
}

async function extractSheet(buf: Buffer, kindHint: string): Promise<string> {
  if (kindHint === 'csv') return buf.toString('utf8');
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buf, { type: 'buffer' });
  return wb.SheetNames.map((name) => {
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name], { blankrows: false });
    return `## Sheet: ${name}\n${csv}`;
  }).join('\n\n');
}

function normalize(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Split text into ~900-character passages on paragraph/sentence boundaries with light overlap. */
export function chunkText(text: string, target = 900, overlap = 120): string[] {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = '';
  const push = () => {
    if (cur.trim()) chunks.push(cur.trim());
    cur = '';
  };
  for (const p of paras) {
    if (p.length > target * 1.5) {
      push();
      const sentences = p.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        if ((cur + ' ' + s).length > target) {
          const tail = cur.slice(-overlap);
          push();
          cur = tail + ' ' + s;
        } else cur = cur ? cur + ' ' + s : s;
      }
      push();
      continue;
    }
    if ((cur + '\n\n' + p).length > target) {
      const tail = cur.slice(-overlap);
      push();
      cur = tail ? tail + '\n\n' + p : p;
    } else cur = cur ? cur + '\n\n' + p : p;
  }
  push();
  return chunks.filter((c) => c.length > 20);
}

async function summarize(title: string, text: string): Promise<string> {
  try {
    const out = await llmText(
      [
        {
          role: 'user',
          content: `In one or two plain sentences, say what this document ("${title}") covers so a support agent knows when to use it. No preamble.\n\n${text.slice(0, 6000)}`,
        },
      ],
      'gpt-5.4-mini',
      200,
    );
    return out.trim().slice(0, 500);
  } catch {
    return '';
  }
}

/** Crawl a website source, store one set of passages per page (tagged with the page address). */
async function processWebSource(src: { id: string; title: string; sourceUrl: string | null; crawlMode: string | null; maxPages: number; excludePaths: string[] }): Promise<void> {
  if (!src.sourceUrl) throw new Error('This website source has no address.');
  const mode: CrawlMode = src.crawlMode === 'site' ? 'site' : 'page';
  let lastWrite = 0;
  const onProgress = (pagesRead: number) => {
    // Keep the progress line fresh without a write per page: at most one update every 1.5s.
    const now = Date.now();
    if (now - lastWrite < 1500) return;
    lastWrite = now;
    void prisma.supportSource.update({ where: { id: src.id }, data: { crawlProgress: pagesRead } }).catch(() => {});
  };
  const { pages, skipped } = await crawlWebsite(src.sourceUrl, mode, src.maxPages || 25, { excludePaths: src.excludePaths, onProgress });
  if (!pages.length) {
    const why = skipped.slice(0, 3).map((s) => `${s.url} — ${s.reason}`).join('; ');
    throw new Error(`No readable pages were found.${why ? ` ${why}` : ''}`);
  }

  const rows: { idx: number; text: string; url: string }[] = [];
  for (const page of pages) {
    const body = normalize(page.text);
    for (const c of chunkText(body)) {
      rows.push({ idx: rows.length, text: page.title ? `${page.title}\n${c}` : c, url: page.url });
    }
  }
  if (!rows.length) throw new Error('The pages had no readable text.');

  const extractedText = pages.map((p) => `## ${p.title || p.url}\n${p.url}\n\n${normalize(p.text)}`).join('\n\n');
  const summary = await summarize(src.title, extractedText);
  const host = new URL(src.sourceUrl).host;
  const keepTitle = src.title && src.title !== src.sourceUrl && !src.title.startsWith(host);
  const title = keepTitle ? src.title : (pages[0].title || src.title).slice(0, 160);

  await prisma.$transaction([
    prisma.supportSourceChunk.deleteMany({ where: { sourceId: src.id } }),
    prisma.supportSourceChunk.createMany({
      data: rows.map((r) => ({ sourceId: src.id, idx: r.idx, text: r.text, url: r.url, keywords: Array.from(new Set(tokenize(r.text))).slice(0, 200) })),
    }),
    prisma.supportSource.update({
      where: { id: src.id },
      data: {
        status: 'ready', error: null, title, summary, extractedText: extractedText.slice(0, 200_000), chunkCount: rows.length,
        pageCount: pages.length, lastCrawledAt: new Date(), sizeBytes: extractedText.length, crawlStartedAt: null, crawlProgress: pages.length,
      },
    }),
  ]);
}

/** Read the uploaded file (or crawl the website), extract its text, split into passages and mark the source ready (or failed). */
export async function processSource(sourceId: string): Promise<void> {
  const src = await prisma.supportSource.findUnique({ where: { id: sourceId } });
  if (!src) return;
  // A source that already has passages stays usable by Ava while it is re-read / re-crawled.
  const hadPassages = src.status === 'ready' && src.chunkCount > 0;
  const background = isBackgroundKind(src.kind);
  if (!hadPassages || background) {
    await prisma.supportSource.update({
      where: { id: sourceId },
      data: { ...(hadPassages ? {} : { status: 'processing', error: null }), ...(background ? { crawlStartedAt: new Date(), crawlProgress: src.kind === 'video' ? 1 : 0 } : {}) },
    });
  }
  try {
    if (src.kind === 'web') {
      await processWebSource(src);
      return;
    }
    if (!src.cloud_storage_path) throw new Error('The uploaded file is missing from storage.');
    const buf = src.kind === 'video' ? Buffer.alloc(0) : await readObject(src.cloud_storage_path);
    let text = '';
    const ext = (src.fileName.split('.').pop() || '').toLowerCase();
    if (src.kind === 'video') text = await extractVideo({ id: src.id, cloud_storage_path: src.cloud_storage_path, contentType: src.contentType });
    else if (src.kind === 'pdf') text = await extractPdf(buf, src.fileName);
    else if (src.kind === 'docx') text = await extractDocx(buf);
    else if (src.kind === 'sheet') text = await extractSheet(buf, ext);
    else if (src.kind === 'image') text = await extractImage(buf, src.contentType);
    else text = buf.toString('utf8');

    text = normalize(text);
    if (text.length < 20) throw new Error('No readable text was found in this file.');

    const chunks = chunkText(text);
    const summary = await summarize(src.title, text);

    await prisma.$transaction([
      prisma.supportSourceChunk.deleteMany({ where: { sourceId } }),
      prisma.supportSourceChunk.createMany({
        data: chunks.map((c, idx) => ({ sourceId, idx, text: c, keywords: Array.from(new Set(tokenize(c))).slice(0, 200) })),
      }),
      prisma.supportSource.update({
        where: { id: sourceId },
        data: { status: 'ready', error: null, extractedText: text.slice(0, 200_000), summary, chunkCount: chunks.length, crawlStartedAt: null, crawlProgress: 0 },
      }),
    ]);
  } catch (e) {
    const message = e instanceof Error ? e.message : src.kind === 'web' ? 'Could not crawl this website.' : src.kind === 'video' ? 'Could not transcribe this video.' : 'Could not read this file.';
    console.error('[support/sources] process failed', sourceId, message);
    await prisma.supportSource.update({
      where: { id: sourceId },
      data: {
        ...(hadPassages
          ? { error: `Last ${src.kind === 'web' ? 're-crawl' : src.kind === 'video' ? 're-transcription' : 're-read'} failed, so Ava keeps the previous version: ${message}`.slice(0, 500) }
          : { status: 'failed', error: message.slice(0, 500) }),
        crawlStartedAt: null,
      },
    }).catch(() => {});
  }
}

/** A crawl that has run longer than this was cut off (server restart) — the row is marked so the admin can retry. */
export const CRAWL_STALE_MS = 6 * 60 * 1000;
/** Video transcription (audio extraction + speech model) is allowed longer before it counts as interrupted. */
export const VIDEO_STALE_MS = 15 * 60 * 1000;

export function staleMsFor(kind: string): number {
  return kind === 'video' ? VIDEO_STALE_MS : CRAWL_STALE_MS;
}

/** Start a website crawl or video transcription without waiting for it; the panel polls the row for progress. */
export function startBackgroundCrawl(sourceId: string): void {
  void processSource(sourceId).catch((e) => console.error('[support/sources] background crawl failed', sourceId, e));
}

/** Mark crawls that stopped reporting (crawlStartedAt older than CRAWL_STALE_MS) as interrupted so they do not spin forever. */
export async function clearStaleCrawls(): Promise<number> {
  const now = Date.now();
  const candidates = await prisma.supportSource.findMany({
    where: { kind: { in: ['web', 'video'] }, crawlStartedAt: { lt: new Date(now - CRAWL_STALE_MS) } },
    select: { id: true, kind: true, status: true, chunkCount: true, crawlStartedAt: true },
  });
  const stale = candidates.filter((s) => s.crawlStartedAt && now - s.crawlStartedAt.getTime() > staleMsFor(s.kind));
  for (const s of stale) {
    const keep = s.status === 'ready' && s.chunkCount > 0;
    const what = s.kind === 'video' ? 'transcription' : 'crawl';
    const retry = s.kind === 'video' ? 'Re-read' : 'Re-crawl';
    await prisma.supportSource.update({
      where: { id: s.id },
      data: keep
        ? { crawlStartedAt: null, error: `The last re-${what} was interrupted, so Ava keeps the previous version. Use ${retry} to try again.` }
        : { crawlStartedAt: null, status: 'failed', error: `The ${what} was interrupted before it finished. Use ${retry} to try again.` },
    });
  }
  return stale.length;
}
