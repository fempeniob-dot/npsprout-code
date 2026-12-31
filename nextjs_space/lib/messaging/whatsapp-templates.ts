import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { obj, str, type Json } from '@/lib/brand-voice/meta';
import { openSecret } from '@/lib/listings/vault';
import { accountMeta, needsConnectingAgain } from './channels';
import type { WhatsAppTemplateView } from './channel-contracts';
import { isPretendId, pretendTemplates } from './providers/simulated-meta';
import { metaCode, whatsAppAuth, whatsAppGraph, whatsAppProblem } from './whatsapp';
import { renderTemplate } from './window';

/**
 * Approved WhatsApp templates. We offer only utility templates of the practice's own WhatsApp account, and only kinds we can send
 * completely: text with numbered blanks. Pictures, named blanks, and buttons that need a value are left out.
 */

export type TemplateAccount = { id: string; userId: string | null; externalId: string | null; tokenSealed: string | null; meta: unknown };
/** `approvedBody` is the part with the blanks. The view also shows the header, the footer and the buttons, because the person gets them too. */
export type SendableTemplate = { view: WhatsAppTemplateView; name: string; approvedBody: string; wabaId: string };

const BLANK = /\{\{(\d+)\}\}/g;
/** Meta's limit for the body. Its pages do not say whether filled-in words count, so we count them. */
const BODY_LIMIT = 1024;

function readTemplate(raw: Json, wabaId: string, sample: boolean): SendableTemplate | null {
  const parts = Array.isArray(raw.components) ? raw.components.map(obj) : [];
  const id = str(raw.id), name = str(raw.name), language = str(raw.language);
  const typeOf = (p: Json) => str(p.type).toUpperCase();
  if (!id || !name || !language || str(raw.status).toUpperCase() !== 'APPROVED' || str(raw.category).toUpperCase() !== 'UTILITY') return null;
  if (raw.parameter_format && str(raw.parameter_format).toUpperCase() !== 'POSITIONAL') return null;
  if (parts.some((p) => !['HEADER', 'BODY', 'FOOTER', 'BUTTONS'].includes(typeOf(p)))) return null;
  const only = (type: string) => parts.find((p) => typeOf(p) === type);
  const header = only('HEADER'), footer = str(only('FOOTER')?.text), approvedBody = str(only('BODY')?.text);
  if (!approvedBody || (header && (str(header.format).toUpperCase() !== 'TEXT' || str(header.text).includes('{{')))) return null;
  const listed = only('BUTTONS')?.buttons, buttons = Array.isArray(listed) ? listed.map(obj) : [];
  if (buttons.some((b) => !['QUICK_REPLY', 'PHONE_NUMBER', 'URL'].includes(typeOf(b)) || str(b.url).includes('{{'))) return null;
  // The blanks must be 1, 2, 3 and so on, with nothing else in double brackets.
  const blanks = new Set([...approvedBody.matchAll(BLANK)].map((m) => Number(m[1])));
  if (approvedBody.replace(BLANK, '').includes('{{') || [...blanks].some((n) => n < 1 || n > blanks.size)) return null;
  const body = [str(header?.text), approvedBody, footer, buttons.map((b) => `[${str(b.text)}]`).join(' ')].filter(Boolean).join('\n\n');
  const words = name.replace(/_+/g, ' ').trim();
  // The text is part of the id: when Meta approves another text, the one the member chose is gone.
  const viewId = `${id}-${crypto.createHash('sha256').update(body).digest('hex').slice(0, 12)}`;
  return { name, approvedBody, wabaId, view: { id: viewId, title: words.charAt(0).toUpperCase() + words.slice(1), language, body, paramCount: blanks.size, ...(sample ? { sample: true } : {}) } };
}

/** Null when Meta gave no answer. */
async function askMeta(account: TemplateAccount, wabaId: string): Promise<Json[] | 'auth' | null> {
  if (isPretendId(account.externalId)) return pretendTemplates(account.externalId!).map(obj);
  const token = openSecret(account.tokenSealed);
  if (!token) return 'auth';
  const { proof, headers } = whatsAppAuth(token), found: Json[] = [];
  let after = '';
  try {
    for (let page = 0; page < 10; page++) {
      const query = new URLSearchParams({ ...proof, fields: 'id,name,language,status,category,components,parameter_format', limit: '100', ...(after ? { after } : {}) });
      const res = await fetch(`${whatsAppGraph()}/${encodeURIComponent(wabaId)}/message_templates?${query}`, { headers, cache: 'no-store', signal: AbortSignal.timeout(15000) });
      const data = obj(await res.json());
      if (!res.ok || data.error) return whatsAppProblem(metaCode(data), res.status) === 'auth' ? 'auth' : null;
      if (!Array.isArray(data.data)) return null;
      found.push(...data.data.map(obj));
      // Only the place in the list is used, never Meta's ready-made next address: that one holds a token.
      after = obj(data.paging).next ? str(obj(obj(data.paging).cursors).after) : '';
      if (!after) break;
    }
    return found;
  } catch {
    return null;
  }
}

/** A short memory, so opening the screen again does not ask Meta each time. The key names our account row and the WhatsApp account, so it is never shared. */
const MEMORY_MS = 60_000;
type Memory = Map<string, { at: number; templates: SendableTemplate[] }>;
const memory = (): Memory => ((globalThis as unknown as { npWaTemplates?: Memory }).npWaTemplates ??= new Map());

type Listed = { ok: true; templates: SendableTemplate[] } | { ok: false; why: 'auth' | 'no_answer' };
/** `fresh`: ask Meta now, whatever we remember. */
async function currentTemplates(account: TemplateAccount, fresh: boolean): Promise<Listed> {
  const { wabaId } = accountMeta(account.meta);
  if (!wabaId || !account.userId) return { ok: false, why: 'auth' };
  const key = `${account.id}:${wabaId}`, known = memory().get(key), pretend = isPretendId(account.externalId);
  if (!fresh && !pretend && known && Date.now() - known.at < MEMORY_MS) return { ok: true, templates: known.templates };
  const answer = await askMeta(account, wabaId);
  if (answer === 'auth') {
    // Only when this is still the token we used: a new connection from this very moment stays good.
    await prisma.brandVoiceChannel.updateMany({ where: { id: account.id, status: 'active', tokenSealed: account.tokenSealed }, data: { status: 'error', lastError: needsConnectingAgain('whatsapp') } });
    return { ok: false, why: 'auth' };
  }
  if (!answer) return { ok: false, why: 'no_answer' };
  const templates = answer.map((raw) => readTemplate(raw, wabaId, pretend)).filter((t): t is SendableTemplate => !!t);
  memory().set(key, { at: Date.now(), templates });
  await saveTemplates(account.userId, key, templates);
  return { ok: true, templates };
}

/** Kept only for the moment that Meta does not answer. Nothing is ever sent from this list. */
async function saveTemplates(userId: string, key: string, templates: SendableTemplate[]) {
  try {
    await prisma.$transaction([
      prisma.msgWaTemplate.deleteMany({ where: { userId } }),
      ...templates.map((t) => prisma.msgWaTemplate.create({ data: { userId, name: t.name, language: t.view.language, category: 'UTILITY', body: t.view.body, status: 'approved', externalId: `${key}:${t.view.id}` } })),
    ]);
  } catch (e) {
    console.error('[messaging] templates not kept', e instanceof Error ? e.name : 'error');
  }
}
async function savedTemplates(account: TemplateAccount): Promise<WhatsAppTemplateView[] | null> {
  const key = `${account.id}:${accountMeta(account.meta).wabaId}`, known = memory().get(key);
  if (known) return known.templates.map((t) => t.view);
  const rows = await prisma.msgWaTemplate.findMany({ where: { userId: account.userId!, status: 'approved', externalId: { startsWith: `${key}:` } }, orderBy: { name: 'asc' } });
  if (!rows.length) return null;
  return rows.map((r) => ({ id: r.externalId!.slice(key.length + 1), title: r.name.replace(/_+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase()), language: r.language, body: r.body, paramCount: new Set([...r.body.matchAll(BLANK)].map((m) => m[1])).size }));
}

/** For the template screen. `stale`: Meta did not answer just now, so this is the list we saved before. */
export async function listTemplates(account: TemplateAccount): Promise<{ ok: true; templates: WhatsAppTemplateView[]; stale?: true } | { ok: false; why: 'auth' | 'no_answer' }> {
  const now = await currentTemplates(account, false);
  if (now.ok) return { ok: true, templates: now.templates.map((t) => t.view) };
  const saved = now.why === 'no_answer' ? await savedTemplates(account) : null;
  return saved ? { ok: true, templates: saved, stale: true } : now;
}

export const TEMPLATE_GONE = 'This template is not approved for your WhatsApp account. Choose another one.';
type Filled = { ok: true; template: SendableTemplate; params: string[]; text: string } | { ok: false; error: string };

/** Asks Meta again, because a template can lose its approval at any time. Then fills in the words. */
export async function templateToSend(account: TemplateAccount, templateId: string, words: unknown[]): Promise<Filled> {
  const now = await currentTemplates(account, true);
  if (!now.ok) return { ok: false, error: now.why === 'auth' ? needsConnectingAgain('whatsapp') : 'WhatsApp did not answer, so this template was not sent. Try again.' };
  const template = now.templates.find((t) => t.view.id === templateId);
  if (!template) return { ok: false, error: TEMPLATE_GONE };
  const params = words.map((w) => (typeof w === 'string' ? w.trim() : ''));
  if (params.length > template.view.paramCount) return { ok: false, error: TEMPLATE_GONE };
  if (params.length < template.view.paramCount || params.some((p) => !p)) return { ok: false, error: 'Fill in every blank of this template.' };
  if (params.some((p) => /[\p{Cc}\u2028\u2029]| {5,}/u.test(p))) return { ok: false, error: 'Write each blank on one line, without tabs or long gaps.' };
  if (renderTemplate(template.approvedBody, params).length > BODY_LIMIT) return { ok: false, error: 'Your words are too long for this template. Use fewer words.' };
  return { ok: true, template, params, text: renderTemplate(template.view.body, params) };
}
