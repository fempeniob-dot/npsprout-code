import { createHmac, randomUUID } from 'node:crypto';

const API = 'https://api.public.chatnode.ai/v1';
const COOKIE = 'np_support_chatnode';
export const CHATNODE_SENSITIVE_NOTICE = 'Please remove personal, patient, medical, or financial details. ChatNode is only for NP Sprout product help. You can use our support team for help with the app, without including patient information.';

export function chatnodeStatus() {
  const configured = !!process.env.CHATNODE_API_KEY?.trim() && !!process.env.CHATNODE_BOT_ID?.trim();
  const selected = process.env.SUPPORT_AI_PROVIDER === 'chatnode';
  return { provider: selected && configured ? 'chatnode' as const : 'builtin' as const, selected, configured };
}

/** A conservative guard, not a PHI classifier. Consent and public-help-only knowledge remain required. */
export function maySendToChatnode(question: string): boolean {
  return !/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}[- .]\d{2}[- .]\d{4}\b|\b(?:\d[ -]?){10,19}\b|\b(?:my|our|the|a)\s+patient\b|\b(?:diagnosed|diagnosis|suicid\w*|kill myself|medical record|date of birth|dob|ssn|credit card|medication|prescription|symptoms)\b)/i.test(question);
}

/** Never accept a provider session ID from the browser. Bind opaque sessions to the account and surface. */
export function chatnodeSession(request: Request, userId?: string) {
  const existing = request.headers.get('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const seed = existing && /^[a-f0-9-]{36}$/i.test(existing) ? existing : randomUUID();
  const key = process.env.CHATNODE_API_KEY?.trim();
  if (!key) throw new Error('ChatNode is not configured');
  const id = createHmac('sha256', key).update(JSON.stringify([process.env.CHATNODE_BOT_ID, userId ? 'member' : 'visitor', userId ?? '', seed])).digest('hex');
  return { id, cookie: { name: COOKIE, value: seed, httpOnly: true, sameSite: 'lax' as const, secure: new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https', path: '/', maxAge: 60 * 60 * 24 } };
}

export type ChatnodeAnswer = { answer: string; citations: { title: string; url: string | null }[] };

export async function askChatnode(question: string, sessionId: string): Promise<ChatnodeAnswer> {
  const key = process.env.CHATNODE_API_KEY?.trim();
  const bot = process.env.CHATNODE_BOT_ID?.trim();
  if (!key || !bot) throw new Error('ChatNode is not configured');
  if (!maySendToChatnode(question)) throw new Error('ChatNode sensitive-content guard');
  const response = await fetch(`${API}/${encodeURIComponent(bot)}`, {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: question, chat_session_id: sessionId, streaming: false }),
  });
  // Never log the response body: it may contain user content or provider diagnostics.
  if (!response.ok) throw new Error(`ChatNode HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 256_000) throw new Error('ChatNode response too large');
  let data: { message?: unknown; urls?: unknown; docs?: unknown };
  try { data = JSON.parse(text); } catch { throw new Error('ChatNode returned invalid JSON'); }
  if (!data || typeof data.message !== 'string' || !data.message.trim()) throw new Error('ChatNode returned an empty answer');
  const citations: ChatnodeAnswer['citations'] = [];
  const seen = new Set<string>();
  // Document URLs are never exposed. Public web citations are restricted to our own help site.
  for (const item of Array.isArray(data.urls) ? data.urls.slice(0, 8) : []) {
    if (typeof item !== 'string') continue;
    try {
      const url = new URL(item);
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.port || !['npsprout.com', 'www.npsprout.com'].includes(url.hostname) || seen.has(url.href)) continue;
      seen.add(url.href);
      citations.push({ title: `${url.hostname}${url.pathname}`.slice(0, 160), url: url.href });
    } catch { /* Ignore malformed provider citations. */ }
  }
  if (Array.isArray(data.docs) && data.docs.some((doc) => typeof doc === 'string' && doc.trim())) {
    citations.push({ title: 'ChatNode knowledge document', url: null });
  }
  return { answer: data.message.trim().slice(0, 12_000), citations };
}
