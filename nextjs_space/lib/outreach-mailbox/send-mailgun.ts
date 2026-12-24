/**
 * Outbound sending through the Mailgun Messages API.
 *
 * Used by the Outreach send engine ONLY when a user has an active provisioned
 * mailbox on a sending-eligible domain (resolved by `resolveSendingDomainForUser`).
 * The sending identity (FROM address + Mailgun domain + API base URL) is always
 * supplied by the caller from the user's own mailbox — this module never reads a
 * global MAILGUN_DOMAIN and never derives the domain from the recipient.
 *
 * Authentication uses the account-wide MAILGUN_API_KEY (Basic `api:<key>`). The
 * key is read from the environment here and NEVER logged or returned.
 */

export type MailgunSendArgs = {
  apiBaseUrl: string; // e.g. https://api.mailgun.net
  mailgunDomain: string; // e.g. lynkaro.com
  from: string; // bare address or `"Name" <addr@domain>`
  to: string;
  subject: string;
  html: string;
  text?: string | null;
  replyTo?: string | null;
  /** Mailgun o:tag values (analytics only); optional. */
  tags?: string[];
};

export type MailgunSendResult =
  | { ok: true; id: string }
  | { ok: false; error: string; status?: number };

/** Strip CR/LF and stray quotes from a display name to prevent header injection. */
function sanitizeName(name: string): string {
  return name.replace(/[\r\n"]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}

/** Build a safe `"Name" <addr>` FROM header, or just the address when no name. */
export function formatFrom(name: string | null | undefined, address: string): string {
  const n = sanitizeName(String(name || ''));
  return n ? `${n} <${address}>` : address;
}

/**
 * Send one message via Mailgun. Returns the provider Message-Id (verbatim, with
 * angle brackets) on success so inbound In-Reply-To/References threading works.
 */
export async function sendMailgunMessage(a: MailgunSendArgs): Promise<MailgunSendResult> {
  const key = (process.env.MAILGUN_API_KEY || '').trim();
  if (!key) return { ok: false, error: 'Mailgun API key is not configured.' };
  if (!a.mailgunDomain) return { ok: false, error: 'Mailgun sending domain is missing.' };

  const base = a.apiBaseUrl.replace(/\/$/, '');
  const url = `${base}/v3/${encodeURIComponent(a.mailgunDomain)}/messages`;

  const form = new URLSearchParams();
  form.set('from', a.from);
  form.set('to', a.to);
  form.set('subject', a.subject);
  form.set('html', a.html);
  if (a.text) form.set('text', a.text);
  if (a.replyTo) form.set('h:Reply-To', a.replyTo);
  // We render our own tracking pixel + links; disable Mailgun's so it never
  // rewrites our links or injects a second pixel.
  form.set('o:tracking', 'no');
  form.set('o:tracking-clicks', 'no');
  form.set('o:tracking-opens', 'no');
  for (const t of a.tags || []) {
    const tag = String(t || '').trim().slice(0, 128);
    if (tag) form.append('o:tag', tag);
  }

  const auth = Buffer.from(`api:${key}`).toString('base64');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    const data = await res.json().catch(() => ({} as Record<string, unknown>));
    if (res.ok && typeof (data as any)?.id === 'string') {
      return { ok: true, id: (data as any).id as string };
    }
    const msg = (data as any)?.message || (data as any)?.error || `Mailgun returned HTTP ${res.status}`;
    return { ok: false, error: String(msg).slice(0, 500), status: res.status };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Mailgun unreachable' };
  }
}
