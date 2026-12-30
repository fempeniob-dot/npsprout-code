export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { appendExecutionEvent } from '@/lib/ai-team/execution-ledger';
import { executionRefs } from '@/lib/ai-team/execution-context';
import { publicChange, storedChanges } from '@/lib/ai-team/direct-changes';
import { ownAuthor, plainError, turnWebsiteChange } from '@/lib/ai-team/website-actions';
import { turnRecordChange } from '@/lib/ai-team/record-actions';

/**
 * POST /api/ai-team/actions/undo { messageId, changeId, action: 'UNDO' | 'REDO' }
 * Takes one thing an agent did back, or puts it back. Owner-only, one press at a time, and it never
 * overwrites work done on the same spot since.
 */
export async function POST(req: NextRequest) {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'Not allowed from another site.' }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { messageId?: unknown; changeId?: unknown; action?: unknown };
  const { messageId, changeId, action } = body;
  if (typeof messageId !== 'string' || typeof changeId !== 'string' || (action !== 'UNDO' && action !== 'REDO')) {
    return NextResponse.json({ error: 'messageId, changeId and action (UNDO|REDO) required.' }, { status: 400 });
  }

  const load = () => prisma.copilotMessage.findFirst({ where: { id: messageId, conversation: { userId } }, select: { id: true, meta: true, conversation: { select: { id: true, agentId: true } } } });
  const msg = await load();
  const meta = (msg?.meta as Record<string, any> | null) || {};
  const change = storedChanges(meta).find(item => item.id === changeId);
  if (!msg || !change) return NextResponse.json({ error: 'That change was not found.' }, { status: 404 });
  const from = action === 'UNDO' ? 'done' : 'undone', to = action === 'UNDO' ? 'undone' : 'done';
  if (change.status !== from) return NextResponse.json({ error: action === 'UNDO' ? 'That was already undone.' : 'That is already back in place.', change: publicChange(change) }, { status: 409 });

  // Claim it first, so a double tap can only turn it once.
  const withChange = (base: Record<string, any>, next: object) => ({ ...base, changes: storedChanges(base).map(item => (item.id === changeId ? { ...item, ...next } : item)) });
  const claimed = await prisma.copilotMessage.updateMany({ where: { id: msg.id, meta: { equals: msg.meta as any } }, data: { meta: withChange(meta, { status: to }) as any } });
  if (!claimed.count) return NextResponse.json({ error: 'Someone just changed this. Try again.' }, { status: 409 });

  let failure = '', undo = change.undo;
  try {
    const author = await ownAuthor(userId);
    if (change.kind === 'website') await turnWebsiteChange(change, author, action);
    else undo = await turnRecordChange(userId, change, action);
  } catch (e) {
    failure = plainError(e) || "I couldn't do that just now. Nothing was changed.";
    if (!plainError(e)) console.error('[ai-team] undo failed', e instanceof Error ? e.message : e);
  }
  const latest = ((await load())?.meta as Record<string, any> | null) || meta;
  const next = failure ? { status: from } : { status: to, undo };
  await prisma.copilotMessage.update({ where: { id: msg.id }, data: { meta: withChange(latest, next) as any } });
  await appendExecutionEvent({
    userId, conversationId: msg.conversation.id, agentId: msg.conversation.agentId, ...executionRefs(meta), messageId: msg.id,
    actor: 'user', tool: action === 'UNDO' ? 'undo_change' : 'redo_change', params: { changeId, kind: change.kind },
    outcome: failure ? 'failed' : 'ok', summary: failure || `${action === 'UNDO' ? 'Undone' : 'Put back'}: ${change.title}`,
  });
  if (failure) return NextResponse.json({ error: failure, change: publicChange(change) }, { status: 409 });
  return NextResponse.json({ ok: true, change: publicChange({ ...change, status: to, undo }) });
}
