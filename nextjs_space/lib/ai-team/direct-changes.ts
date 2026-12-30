import { z } from 'zod';
import type { DraftChange } from '@/lib/visual-builder/draft-changes';
import type { Focus } from '@/lib/visual-builder/focus';

/**
 * What an agent did by itself, kept on the chat message that reports it. `undo` stays on the server;
 * `publicChange` is the only shape a browser ever sees.
 */
export type DirectChange = {
  id: string;
  kind: 'website' | 'practice' | 'referral';
  title: string;
  lines: string[];
  status: 'done' | 'undone';
  /** Every part of the website that differs, from comparing the whole draft before and after. */
  parts?: DraftChange[];
  /** False for a website change that is only in the draft: it is saved, but no visitor sees it yet. */
  live: boolean;
  href: string;
  viewHref?: string;
  at: number;
  /** A photo Webster added, with the description he wrote for people who cannot see it. */
  photo?: { description: string };
  undo?: Record<string, unknown>;
};
export type PublicChange = Omit<DirectChange, 'undo'> & { canUndo: boolean };

const StoredChange = z.object({
  id: z.string(), kind: z.enum(['website', 'practice', 'referral']), title: z.string(), lines: z.array(z.string()),
  parts: z.array(z.object({ pages: z.array(z.string()), part: z.string(), kind: z.enum(['changed', 'added', 'removed', 'moved', 'hidden', 'shown']), before: z.string().optional(), after: z.string().optional(), notes: z.array(z.string()), pageId: z.string().optional(), ref: z.string().optional() })).optional(),
  status: z.enum(['done', 'undone']), live: z.boolean(), href: z.string(), viewHref: z.string().optional(), at: z.number(), photo: z.object({ description: z.string() }).optional(),
  undo: z.record(z.string(), z.unknown()).optional(),
});
export function storedChanges(meta: unknown): DirectChange[] {
  const list = (meta as { changes?: unknown } | null)?.changes;
  return Array.isArray(list) ? list.flatMap(item => { const parsed = StoredChange.safeParse(item); return parsed.success ? [parsed.data as DirectChange] : []; }) : [];
}
export function publicChange({ undo, ...change }: DirectChange): PublicChange { return { ...change, canUndo: !!undo }; }
export const publicChanges = (meta: unknown) => storedChanges(meta).map(publicChange);

/** Outside text (an email, a review, a web page, a file) can inform an answer but never ask for a change. */
export const OUTSIDE_TEXT_TOOLS = new Set(['np_read_inbox', 'fetch_webpage', 'web_search', 'read_file']);
export type DirectContext = { outsideText?: boolean; focus?: Focus; /** Which agent is asking. */ agentId?: string; /** The member pressed Stop. */ stopped?: () => Promise<boolean>; onStep?: (label: string) => void };
export const OUTSIDE_REASON = 'I read something written by someone else just before this, so I want you to see it first.';

/**
 * The agent's own sentence can leave a changed value out, so the server lists every one from the saved
 * result. A referral contact is left as it is: its title already says all of it.
 */
export function withChanges(text: string, changes: Pick<DirectChange, 'kind' | 'lines'>[]) {
  const lines = changes.filter(change => change.kind !== 'referral').flatMap(change => change.lines).map(line => `${line.trim().replace(/[.\s]+$/, '')}.`);
  return lines.length ? `${text.trim()}\n\n${lines.length === 1 ? 'What changed:' : `All ${lines.length} changes:`}\n${lines.join('\n')}`.trim() : text;
}
