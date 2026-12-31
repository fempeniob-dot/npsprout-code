export class CompletionError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
const RETRYABLE_STATUS = new Set([502, 503, 504]);
/** Network failures thrown by fetch or while reading a response stream. */
export const isBrokenConnection = (error: unknown): boolean =>
  error instanceof TypeError || /fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN/i.test(error instanceof Error ? error.message : String(error));
/** True when the work stopped because the AI gave no usable answer, not because of the work itself. */
export const aiGaveNoAnswer = (error: unknown): boolean => error instanceof CompletionError || (error instanceof Error && error.name === 'TimeoutError');
/** `fetch` reports a broken connection as a TypeError. Every other fault keeps its own reason. */
const brokenLine = (error: unknown): never => { throw isBrokenConnection(error) ? new CompletionError('The AI service could not be reached. Please try again shortly.') : error; };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Retry once after 1.5s on 502/503/504, broken connection, or unreadable/empty completion. Never retries 429 (busy). */
export async function completionResponse(request: () => Promise<Response>, retryDelayMs = 1500): Promise<any> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let response: Response;
    try {
      response = await request();
    } catch (error) {
      if (attempt === 0 && isBrokenConnection(error)) { await wait(retryDelayMs); continue; }
      brokenLine(error);
      throw error;
    }
    if (!response.ok) {
      if (attempt === 0 && RETRYABLE_STATUS.has(response.status)) { await wait(retryDelayMs); continue; }
      throw new CompletionError(
        response.status === 429 ? 'The AI service is busy. Please try again shortly.' : `The AI service could not complete the request (HTTP ${response.status}).`,
        response.status === 429 ? 429 : 502,
      );
    }
    let text: string;
    try {
      text = await response.text();
    } catch (error) {
      if (attempt === 0 && isBrokenConnection(error)) { await wait(retryDelayMs); continue; }
      brokenLine(error);
      throw error;
    }
    let data: any;
    try { data = JSON.parse(text); } catch { /* Bounded retry of a read-only model call below. */ }
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    const tools = choice?.message?.tool_calls;
    if (choice?.finish_reason !== 'length' && (typeof content === 'string' && content.trim() || Array.isArray(tools) && tools.length)) return data;
    console.error('[agent/model-response]', { attempt: attempt + 1, status: response.status, reason: choice?.finish_reason === 'length' ? 'truncated' : text.trim() ? 'invalid_or_empty_completion' : 'empty_body' });
    if (attempt === 0) await wait(retryDelayMs);
  }
  throw new CompletionError('The AI service returned an empty or incomplete answer twice. Please try again shortly.');
}
