export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { authorizeBuilder, BuilderError, readBody } from '@/lib/visual-builder/server';
import type { SettingsProblem, SettingsView } from '@/lib/website-workspace/contract';
import { changeSettings, NOT_CONFIRMED, readSettings } from '@/lib/website-workspace/settings';

const headers = { 'Cache-Control': 'private, no-store' };
const reply = (body: { settings: SettingsView } | { ok: true; settings: SettingsView } | SettingsProblem | { error: string }, status = 200) => NextResponse.json(body, { status, headers });
const NONE = 'There is no website in this builder yet.';
const STATUS: Record<SettingsProblem['code'], number> = { invalid: 400, taken: 409, changed: 409, failed: 500 };

export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return reply({ error: 'Please sign in' }, 401);
  try {
    const settings = await readSettings(userId);
    return settings ? reply({ settings }) : reply({ error: NONE }, 404);
  } catch (e) {
    console.error('[website-settings]', e instanceof Error ? e.message : e);
    return reply({ error: "I couldn't load your website settings." }, 500);
  }
}

export async function PATCH(req: NextRequest) {
  let field: SettingsProblem['field'] = 'address';
  const failed = (error: string, status: number) => reply({ ok: false, field, code: status < 500 ? 'invalid' : 'failed', error }, status);
  try {
    const userId = (await auth())?.user?.id;
    if (!userId) return reply({ error: 'Please sign in' }, 401);
    const body = await readBody(req, 20_000);
    if (body?.booking !== undefined) field = 'booking'; else if (body?.search !== undefined) field = 'search'; else if (body?.websiteChat !== undefined) field = 'websiteChat';
    const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true } });
    if (!website || !(await prisma.visualWebsite.findFirst({ where: { id: website.id, userId }, select: { id: true } }))) return failed(NONE, 404);
    // Checks the session, the owner, account previews and that the request came from this app.
    const { user } = await authorizeBuilder(req, website.id);
    const problem = await changeSettings(website.id, user, body);
    if (problem) return reply(problem, STATUS[problem.code]);
    const settings = await readSettings(userId);
    return settings ? reply({ ok: true, settings }) : failed(NOT_CONFIRMED, 500);
  } catch (e) {
    if (e instanceof BuilderError && e.status < 500) return failed(e.message, e.status);
    console.error('[website-settings]', e instanceof Error ? e.message : e);
    return failed(NOT_CONFIRMED, 500);
  }
}
