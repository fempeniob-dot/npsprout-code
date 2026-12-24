import { z } from 'zod';

export class LeadGenerationError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
export function workerConfigured() { return !!(process.env.LEADGEN_WORKER_URL && process.env.LEADGEN_WORKER_TOKEN); }
export async function workerRequest(path: string, body?: unknown, timeout = 25000): Promise<any> {
  if (!workerConfigured()) throw new LeadGenerationError('This optional repository integration is not connected. Built-in registry search, website extraction and email-domain checks run on the app server.', 503);
  const url = new URL(process.env.LEADGEN_WORKER_URL!);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new LeadGenerationError('Worker configuration requires an HTTPS origin without credentials or query parameters.', 503);
  try {
    const response = await fetch(new URL(path, url.origin), { method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${process.env.LEADGEN_WORKER_TOKEN}`, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(timeout) });
    if (!response.ok) throw new LeadGenerationError(`Worker request failed (${response.status}). No result was marked successful.`, response.status === 429 ? 429 : 502);
    const text = await response.text();
    if (text.length > 4_000_000) throw new LeadGenerationError('Worker result exceeds the allowed page size.');
    return JSON.parse(text);
  } catch (e) {
    if (e instanceof LeadGenerationError) throw e;
    console.error('[lead-generation] Worker request failed', e instanceof Error ? e.name : 'unknown');
    throw new LeadGenerationError('The repository worker did not respond successfully. Check its connection and job status before retrying.');
  }
}
export const WorkerJob = z.object({ id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/), status: z.enum(['queued', 'running', 'completed', 'failed', 'interrupted']) });
