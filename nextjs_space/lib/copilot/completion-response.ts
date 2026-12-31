export class CompletionError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
/** True when the work stopped because the AI gave no usable answer, not because of the work itself. */
export const aiGaveNoAnswer = (error: unknown): boolean => error instanceof CompletionError || (error instanceof Error && error.name === 'TimeoutError');
/** `fetch` reports a broken connection as a TypeError. Every other fault keeps its own reason. */
const brokenLine = (error: unknown): never => { throw error instanceof TypeError ? new CompletionError('The AI service could not be reached. Please try again shortly.') : error; };
/** Retry only an unreadable/empty model completion, never an app action or a whole turn. */
export async function completionResponse(request: () => Promise<Response>): Promise<any> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await request().catch(brokenLine);
    if (!response.ok) throw new CompletionError(response.status === 429 ? 'The AI service is busy. Please try again shortly.' : `The AI service could not complete the request (HTTP ${response.status}).`, response.status === 429 ? 429 : 502);
    const text = await response.text().catch(brokenLine);
    let data: any;
    try { data = JSON.parse(text); } catch { /* Bounded retry of a read-only model call below. */ }
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    const tools = choice?.message?.tool_calls;
    if (choice?.finish_reason !== 'length' && (typeof content === 'string' && content.trim() || Array.isArray(tools) && tools.length)) return data;
    console.error('[agent/model-response]', { attempt: attempt + 1, status: response.status, reason: choice?.finish_reason === 'length' ? 'truncated' : text.trim() ? 'invalid_or_empty_completion' : 'empty_body' });
  }
  throw new CompletionError('The AI service returned an empty or incomplete answer twice. Please try again shortly.');
}
