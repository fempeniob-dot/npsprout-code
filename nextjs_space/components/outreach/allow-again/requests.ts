// The three calls of the dialog. Nothing is kept here: a partner's words stay only in the open dialog.
export interface Requests {
  partner: { id: string; name: string };
  optedOutAt: string | null;
  allowed: boolean;
  blockedForEveryone: boolean;
  emails: Array<{ id: string; from: string; receivedAt: string }>;
}
export interface OpenedEmail { id: string; from: string; fromEmail: string; subject: string; text: string; receivedAt: string }

export type Answer<T> = { ok: true; data: T } | { ok: false; code: string; error: string };

const BASE = '/api/outreach/allow-again';

/** `fallback` is used only when the server gave no words of its own. */
async function call<T>(url: string, fallback: string, body?: object): Promise<Answer<T>> {
  try {
    const response = await fetch(url, body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' }
      : { cache: 'no-store' });
    const data = await response.json().catch(() => null);
    if (response.ok && data) return { ok: true, data: data as T };
    // 'failed' is a server fault: the dialog's own words name the partner.
    const code = data?.code || 'failed';
    return { ok: false, code, error: (code !== 'failed' && data?.error) || fallback };
  } catch {
    return { ok: false, code: 'network', error: fallback };
  }
}

export const findRequests = (contactId: string, fallback: string) => call<Requests>(`${BASE}?contactId=${encodeURIComponent(contactId)}`, fallback);
export const readRequest = (contactId: string, replyId: string, fallback: string) => call<{ email: OpenedEmail; ticket: string }>(`${BASE}/read`, fallback, { contactId, replyId });
export const saveRequest = (body: object, fallback: string) => call<{ allowed: boolean }>(BASE, fallback, body);
