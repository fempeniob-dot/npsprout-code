/** The server itself said no. Any other error leaves open what happened there. */
export class AnsweredError extends Error {}
/** Decode app responses without exposing parser errors or treating an interrupted turn as success. */
export async function readApiResponse<T = any>(response: Response, onEvent?: (event: any) => void): Promise<T> {
  const interrupted = 'The connection ended before the agent returned a result. Reopen the conversation to check its status before trying again.';
  const decode = (text: string) => {
    if (!text.trim()) throw new Error(`The server returned an empty response (HTTP ${response.status}). Please try again.`);
    try { return JSON.parse(text); }
    catch { throw new Error('The server returned an incomplete or unreadable response. Please try again.'); }
  };
  const unwrap = (data: any, status: number): T => {
    if (status === 401 || response.redirected) throw new Error('Your session has expired. Please sign in again, then reopen the conversation.');
    if (status < 200 || status >= 300 || data?.error) {
      const message = typeof data?.error === 'string' ? data.error : data?.error?.message;
      throw new AnsweredError(message || `The request could not finish (HTTP ${status}). Please try again.`);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('The server returned an invalid response. Please try again.');
    return data as T;
  };
  if (response.status === 401 || response.redirected) return unwrap(null, 401);
  if (!response.headers.get('content-type')?.includes('text/event-stream')) return unwrap(decode(await response.text()), response.status);
  if (!response.ok) return unwrap(null, response.status);
  const reader = response.body?.getReader();
  if (!reader) throw new Error(interrupted);
  const decoder = new TextDecoder();
  let pending = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      let newline: number;
      while ((newline = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, newline).trimEnd(); pending = pending.slice(newline + 1);
        if (!line.startsWith('data:')) continue; // comment heartbeats carry no result
        const event = decode(line.slice(5));
        if (event.type === 'result') return unwrap(event.data, event.status);
        onEvent?.(event);
      }
      if (done) throw new Error(interrupted);
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
