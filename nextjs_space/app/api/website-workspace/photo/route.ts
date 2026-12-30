export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { plainError } from '@/lib/ai-team/website-actions';
import { authorizeBuilder, authorizeMember, BuilderError } from '@/lib/visual-builder/server';
import { TOO_BIG, WRONG_TYPE } from '@/lib/website-tasks/picture';
import { beginPhoto, describeAgain } from '@/lib/website-tasks/run';
import { PHOTO_MAX_BYTES, type DescribeAnswer, type TaskAnswer } from '@/lib/website-workspace/contract';

const headers = { 'Cache-Control': 'private, no-store' };
const Place = z.union([z.object({ ref: z.string().min(1).max(300), revision: z.number().int() }).strict(), z.object({ place: z.string().min(1).max(200) }).strict(), z.object({ whole: z.literal(true) }).strict()]);
const Request = z.object({ websiteId: z.string().min(1).max(100), use: z.enum(['website', 'example']), at: Place });
const Describe = z.object({ messageId: z.string().min(1).max(100), changeId: z.string().min(1).max(100), description: z.string().max(2000) });

/** POST: a photo for the website, or a picture to take ideas from. The work goes on when the page is closed. */
export async function POST(req: NextRequest) {
  const answer = (body: TaskAnswer, status = body.ok ? 200 : body.code === 'changed' ? 409 : body.code === 'failed' ? 500 : 400) => NextResponse.json(body, { status, headers });
  try {
    if (Number(req.headers.get('content-length')) > PHOTO_MAX_BYTES + 100_000) return answer({ ok: false, code: 'big', error: TOO_BIG });
    const { id } = await authorizeMember(req);
    const form = await req.formData().catch(() => null), photo = form?.get('photo'), raw = form?.get('request');
    let sent: unknown; try { sent = JSON.parse(typeof raw === 'string' ? raw : ''); } catch { /* checked below */ }
    const read = Request.safeParse(sent);
    if (!read.success || !photo || typeof photo === 'string') return answer({ ok: false, code: 'failed', error: 'That request was not complete, so nothing was changed. Reload the page and try again.' }, 400);
    await authorizeBuilder(req, read.data.websiteId);
    if (photo.size > PHOTO_MAX_BYTES) return answer({ ok: false, code: 'big', error: TOO_BIG });
    if (!photo.size) return answer({ ok: false, code: 'type', error: WRONG_TYPE });
    return answer(await beginPhoto(id, read.data, Buffer.from(await photo.arrayBuffer())));
  } catch (e) {
    if (e instanceof BuilderError) return answer({ ok: false, code: 'failed', error: e.message }, e.status);
    console.error('[website-photo]', e instanceof Error ? e.message : e);
    return answer({ ok: false, code: 'failed', error: 'Your photo was not added. Your website has not changed. Try again.' });
  }
}

/** PATCH: the member's own description of a photo Webster added. */
export async function PATCH(req: NextRequest) {
  const answer = (body: DescribeAnswer, status = body.ok ? 200 : 409) => NextResponse.json(body, { status, headers });
  try {
    const author = await authorizeMember(req), read = Describe.safeParse(await req.json().catch(() => null));
    if (!read.success) return answer({ ok: false, error: 'That request was not complete, so nothing was changed.' }, 400);
    return answer(await describeAgain(author.id, author, read.data));
  } catch (e) {
    const message = plainError(e);
    if (!message) console.error('[website-photo]', e instanceof Error ? e.message : e);
    return answer({ ok: false, error: message || 'The description was not saved. Try again.' }, e instanceof BuilderError ? e.status : message ? 409 : 500);
  }
}
