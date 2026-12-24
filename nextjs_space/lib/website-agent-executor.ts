'use client';

/**
 * Site Agent — client executor.
 *
 * Takes the ordered action list the /api/website-agent route returns and carries
 * it out in the editor: it groups every field change into ONE undo entry, drives
 * free navigation (scroll + glow a section, open a Settings panel, switch view),
 * runs the confirm-gated side effects (AI photo, publish, service pages), and
 * implements the "find a way" recovery — if an embedded calendar never loads in
 * 6s it posts a followUp to the agent and applies the button fallback it returns.
 *
 * It deliberately holds NO policy: what may be written, which hosts may be
 * embedded and which plan unlocks what all live in the capability registry and
 * are already enforced server-side. This file only orchestrates.
 */

import type { AgentAction } from '@/lib/website-agent-capabilities';

export interface AgentResponse {
  actions?: AgentAction[];
  ask?: string;
  /** Short answer choices shown as chips under a clarifying question. */
  options?: string[];
  explain?: string;
  warnings?: string[];
  summary?: string;
  path?: string;
  error?: string;
}

export interface AgentHandlers {
  /** Merge a patch into the form in ONE setForm call (one undo entry). */
  applyPatch: (patch: Record<string, any>) => void;
  /** Glow + scroll to the given form field keys. */
  glow: (fields: string[]) => void;
  /** Free navigation: 'section:<id>' | 'panel:<id>' | 'view:<id>' | 'video:<id>'. */
  navigate: (to: string) => void;
  /** Generate / edit an AI photo (handler owns the confirm + allowance + commit). */
  runPhoto: (a: { tool: string; target: string; mode: 'new' | 'edit'; prompt: string }) => Promise<{ ok: boolean; status?: number; note: string }>;
  /** Create / update / show / hide / reorder a service page via /api/service-pages. */
  runPage: (a: { op: 'create' | 'update' | 'show' | 'hide' | 'up' | 'down' | 'top' | 'bottom' | 'seo'; id?: string; title?: string; heroHeadline?: string; content?: string; seoTitle?: string; seoDescription?: string }) => Promise<{ ok: boolean; note: string }>;
  /** Publish / unpublish (handler owns the one confirmation). */
  runPublish: (op: 'publish' | 'unpublish') => Promise<{ ok: boolean; note: string }>;
  /** Open the reviews manager / run the improvement review. */
  runReview: () => void;
  /** POST a followUp back to the agent and get the recovery actions. */
  postFollowUp: (fu: any) => Promise<AgentResponse | null>;
  /** Toast. */
  notify: (kind: 'success' | 'error' | 'message', text: string) => void;
}

export interface ExecResult {
  changes: Record<string, never>;
  summary: string;
  notes: string;
  ok: boolean;
  ask?: string;
  options?: string[];
}

/** Best-effort check that an embed URL actually renders (no X-Frame-Options block). */
function watchIframe(url: string, ms = 6000): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') return resolve(true);
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-99999px;top:0;width:480px;height:360px;border:0;opacity:0;pointer-events:none;';
    let done = false;
    const finish = (v: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { document.body.removeChild(frame); } catch { /* ignore */ }
      resolve(v);
    };
    // A framed page that loads fires `load`; an X-Frame-Options/CSP block does not.
    frame.addEventListener('load', () => finish(true));
    const timer = setTimeout(() => finish(false), ms);
    try {
      frame.src = url;
      document.body.appendChild(frame);
    } catch {
      finish(false);
    }
  });
}

/** Collect every form key touched by the patch actions (for the glow). */
function patchKeys(actions: AgentAction[]): string[] {
  const keys = new Set<string>();
  for (const a of actions) if (a.kind === 'patch') Object.keys(a.patch).forEach((k) => keys.add(k));
  return Array.from(keys);
}

/** Merge every patch action into one object. */
function mergePatches(actions: AgentAction[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const a of actions) if (a.kind === 'patch') Object.assign(out, a.patch);
  return out;
}

export async function executeAgentActions(resp: AgentResponse, h: AgentHandlers, depth = 0): Promise<ExecResult> {
  const actions = Array.isArray(resp?.actions) ? resp.actions : [];
  const messages: string[] = [];
  const warnings: string[] = Array.isArray(resp?.warnings) ? resp.warnings.slice() : [];
  let appliedAny = false;

  // 1) Apply every field change at once → a single undo entry.
  const merged = mergePatches(actions);
  const keys = patchKeys(actions);
  if (keys.length) {
    h.applyPatch(merged);
    appliedAny = true;
  }

  // 2) Run the rest in order (navigation, media, pages, publish, recovery, messages).
  for (const a of actions) {
    switch (a.kind) {
      case 'patch':
        break; // already applied together above
      case 'navigate':
        h.navigate(a.to);
        break;
      case 'photo': {
        const r = await h.runPhoto({ tool: a.tool, target: a.target, mode: a.mode, prompt: a.prompt });
        if (r.ok) { appliedAny = true; messages.push(r.note); }
        else {
          const fu = await h.postFollowUp({ kind: 'photoFailed', status: r.status });
          messages.push(fu?.explain || r.note);
        }
        break;
      }
      case 'page': {
        const r = await h.runPage({ op: a.op, id: a.id, title: a.title, heroHeadline: a.heroHeadline, content: a.content, seoTitle: a.seoTitle, seoDescription: a.seoDescription });
        if (r.ok) appliedAny = true;
        messages.push(r.note);
        break;
      }
      case 'publish': {
        const r = await h.runPublish(a.op);
        if (r.ok) appliedAny = true;
        messages.push(r.note);
        break;
      }
      case 'review':
        h.runReview();
        appliedAny = true;
        break;
      case 'watchEmbed': {
        const loaded = await watchIframe(a.embedUrl);
        if (!loaded && depth < 1) {
          const fu = await h.postFollowUp({ kind: 'embedFailed', fallbackUrl: a.fallbackUrl });
          if (fu) {
            const rec = await executeAgentActions(fu, h, depth + 1);
            if (rec.ok) appliedAny = true;
            if (rec.summary) messages.push(rec.summary);
            else if (rec.notes) messages.push(rec.notes);
          }
        }
        break;
      }
      case 'message':
        if (a.text) messages.push(a.text);
        break;
      default:
        break;
    }
  }

  if (keys.length) h.glow(keys);

  const ask = typeof resp?.ask === 'string' ? resp.ask.trim() : '';
  const explain = typeof resp?.explain === 'string' ? resp.explain.trim() : '';
  const summaryParts = [explain, ...messages].filter(Boolean);
  const summary = summaryParts.join(' ').trim();
  const noteParts = [...warnings];
  if (ask) noteParts.push(ask);
  // When nothing applied, surface the explanation/messages as the (amber) note.
  const notes = (appliedAny ? noteParts : [summary, ...noteParts].filter(Boolean)).join('\n').trim();
  const ok = appliedAny || (!ask && summaryParts.length > 0);

  if (summary && appliedAny) h.notify('success', summary);
  else if (ask) h.notify('message', ask);

  const options = ask && Array.isArray(resp?.options)
    ? resp.options.filter((o): o is string => typeof o === 'string' && !!o.trim()).slice(0, 4)
    : [];
  return { changes: {}, summary, notes: notes || summary, ok, ask: ask || undefined, options: options.length ? options : undefined };
}
