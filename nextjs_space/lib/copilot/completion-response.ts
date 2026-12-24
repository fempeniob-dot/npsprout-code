export class CompletionError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
/** Retry only an unreadable/empty model completion, never an app action or a whole turn. */
export async function completionResponse(request: () => Promise<Response>): Promise<any> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await request();
    if (!response.ok) throw new CompletionError(response.status === 429 ? 'The AI service is busy. Please try again shortly.' : `The AI service could not complete the request (HTTP ${response.status}).`, response.status === 429 ? 429 : 502);
    const text = await response.text();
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
