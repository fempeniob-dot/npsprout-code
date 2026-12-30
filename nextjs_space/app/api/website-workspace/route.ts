export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { plainError, publishDraft } from '@/lib/ai-team/website-actions';
import { beginStart, stopStart } from '@/lib/ai-team/website-start';
import { authorizeBuilder, authorizeMember, BuilderError, readBody } from '@/lib/visual-builder/server';
import type { ActionAnswer, ActionCode, WorkspaceSite } from '@/lib/website-workspace/contract';
import { takeOffline } from '@/lib/website-workspace/live';
import { closeChecks, moveWebsite } from '@/lib/website-workspace/move';
import { MissingParts } from '@/lib/website-workspace/publishing';
import { readSite } from '@/lib/website-workspace/site';

const headers = { 'Cache-Control': 'private, no-store' };
const reply = (body: WorkspaceSite | { error: string } | { unchanged: true }, status = 200) => NextResponse.json(body, { status, headers });

/** GET: the website for the builder screens, with what would change for visitors. Reads only. */
export async function GET(req: NextRequest) {
  const userId = (await auth())?.user?.id;
  if (!userId) return reply({ error: 'Please sign in' }, 401);
  try {
    const query = req.nextUrl.searchParams, site = await readSite(userId, query.get('pageId'), query.get('since'));
    return 'busy' in site ? reply({ error: 'Your website is being saved. Try again in a moment.' }, 409) : reply(site);
  } catch (e) {
    console.error('[website-workspace]', e instanceof Error ? e.message : e);
    return reply({ error: "I couldn't load your website." }, 500);
  }
}

const STATUS: Record<ActionCode, number> = { changed: 409, exists: 409, missing: 422, practice: 422, invalid: 400, failed: 500 };
const answer = (body: ActionAnswer, status = body.ok ? 200 : STATUS[body.code]) => NextResponse.json(body, { status, headers });
const no = (code: ActionCode, error: string, status?: number) => answer({ ok: false, code, error }, status);
const FAILED: Record<string, string> = {
  start: 'Your draft was not made. Try again.', stop: "I couldn't stop it. Try again.", move: "I couldn't confirm that the copy was saved. Your older website has not changed. Reload the page to check.", checked: "I couldn't close the list. Try again.",
  publish: "I couldn't confirm that your website is live. Open it to check, then try again.", offline: "I couldn't confirm that your website is offline. Open it to check, then try again.",
};

/** POST: one step on the member's own website. What each step needs is in lib/website-workspace/contract.ts. */
export async function POST(req: NextRequest) {
  const wrong = () => no('invalid', 'That request was not complete, so nothing was changed. Reload the page and try again.');
  let action = '';
  try {
    const userId = (await auth())?.user?.id;
    if (!userId) return no('failed', 'Sign in to continue.', 401);
    // A copy of a whole website is large. Everything else is short.
    const body = await readBody(req, 8_100_000);
    if (!body || typeof body !== 'object' || typeof body.action !== 'string' || !Object.keys(FAILED).includes(body.action)) return wrong();
    action = body.action;
    // Both check the session, account previews and that the request came from this app.
    if (action === 'start' || action === 'stop') {
      const member = await authorizeMember(req);
      if (member.id !== userId) return wrong();
      return answer(action === 'stop' ? await stopStart(member.id) : await beginStart(member.id, member, body.choice));
    }
    const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true } });
    if (!website) return no('invalid', 'There is no website on this account yet.');
    const { user } = await authorizeBuilder(req, website.id);
    if ((action === 'publish' || action === 'offline') && (body.websiteId !== website.id || body.confirm !== true)) return wrong();

    if (action === 'publish') {
      if (!Number.isInteger(body.revision)) return wrong();
      const state = () => prisma.visualWebsite.findFirst({ where: { id: website.id, userId: user.id }, select: { revision: true, publishedRevision: true, publishedAt: true } });
      const now = await state();
      if (!now) return no('invalid', 'There is no draft to put live yet.');
      if (now.revision !== body.revision) return no('changed', CHANGED);
      // The same yes a second time, for example after a lost connection: it is live already.
      if (now.publishedAt && now.publishedRevision === body.revision) return answer({ ok: true });
      try { await publishDraft(user.id, user, body.revision); } catch (e) {
        if (e instanceof BuilderError && e.status === 409) return no('changed', CHANGED);
        throw e;
      }
      return answer({ ok: true });
    }
    if (action === 'offline') return answer(await takeOffline(website.id, user));
    if (action === 'move') {
      if (typeof body.stamp !== 'string' || body.stamp.length > 100 || !body.document || typeof body.document !== 'object') return wrong();
      return answer(await moveWebsite(website.id, user, { stamp: body.stamp, document: body.document }));
    }
    return answer(await closeChecks(website.id));
  } catch (e) {
    if (e instanceof MissingParts) return answer({ ok: false, code: 'missing', error: e.message, missing: e.missing });
    if (e instanceof BuilderError && e.status < 500 && !action) return no('invalid', e.message, e.status);
    const message = plainError(e);
    if (!message) console.error('[website-workspace]', action, e instanceof Error ? e.message : e);
    return no('failed', message || FAILED[action] || 'Something went wrong. Nothing was changed.', (e as { status?: number })?.status || (message ? 409 : 500));
  }
}
const CHANGED = 'Your website changed since you saw this list. Look at the list again before you put it live.';
