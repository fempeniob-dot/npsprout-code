export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { plainError } from '@/lib/ai-team/website-actions';
import { authorizeBuilder, authorizeMember, BuilderError } from '@/lib/visual-builder/server';
import { beginVersions, keepMine, useVersion } from '@/lib/website-tasks/run';
import type { TaskAnswer, VersionAnswer } from '@/lib/website-workspace/contract';

const id = z.string().min(1).max(100);
const Request = z.discriminatedUnion('action', [
  z.object({ action: z.literal('make'), websiteId: id, ref: z.string().min(1).max(300), revision: z.number().int() }),
  z.object({ action: z.literal('use'), messageId: id, versionId: id }),
  z.object({ action: z.literal('keep'), messageId: id }),
]);

/** POST: ask for two other versions of a part, use one of them, or keep the part as it is. */
export async function POST(req: NextRequest) {
  const answer = (body: TaskAnswer | VersionAnswer, status = body.ok ? 200 : body.code === 'changed' ? 409 : 400) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
  try {
    const author = await authorizeMember(req), read = Request.safeParse(await req.json().catch(() => null));
    if (!read.success) return answer({ ok: false, code: 'failed', error: 'That request was not complete, so nothing was changed. Reload the page and try again.' });
    const asked = read.data;
    if (asked.action === 'use') return answer(await useVersion(author.id, author, asked.messageId, asked.versionId));
    if (asked.action === 'keep') return answer(await keepMine(author.id, asked.messageId));
    await authorizeBuilder(req, asked.websiteId);
    return answer(await beginVersions(author.id, asked));
  } catch (e) {
    const message = plainError(e);
    if (!message) console.error('[website-versions]', e instanceof Error ? e.message : e);
    return answer({ ok: false, code: 'failed', error: message || "I couldn't confirm that. Check your draft, then try again." }, e instanceof BuilderError ? e.status : message ? 409 : 500);
  }
}
