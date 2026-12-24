export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { getKnowledgeStatus, runKnowledgeAgent, setKnowledgeAutoRefresh } from '@/lib/admin/sitebot/knowledge-agent';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** GET — status of the Knowledge Agent (latest release vs last sync, Ava sources, run history). */
export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    return NextResponse.json(await getKnowledgeStatus(), { headers: NO_STORE });
  } catch (e) {
    console.error('[sitebot] knowledge status error:', e);
    return NextResponse.json({ error: 'Failed to load knowledge status' }, { status: 500, headers: NO_STORE });
  }
}

/** POST — run the agent now. Body: { force?: boolean, trigger?: 'manual'|'auto' }. */
export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const actor = gate.admin.name || gate.admin.email;
  try {
    const body = await request.json().catch(() => ({}));
    const trigger = body?.trigger === 'auto' ? 'auto' : 'manual';
    const outcome = await runKnowledgeAgent({ trigger, actorName: actor, force: trigger === 'manual' ? body?.force !== false : false, uploadedById: gate.admin.id });
    const status = await getKnowledgeStatus();
    return NextResponse.json({ outcome, status }, { headers: NO_STORE });
  } catch (e) {
    console.error('[sitebot] knowledge run error:', e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Run failed' }, { status: 500, headers: NO_STORE });
  }
}

/** PATCH — settings. Body: { autoRefresh: boolean }. */
export async function PATCH(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const body = await request.json().catch(() => ({}));
    if (typeof body?.autoRefresh !== 'boolean') return NextResponse.json({ error: 'autoRefresh must be a boolean' }, { status: 400, headers: NO_STORE });
    await setKnowledgeAutoRefresh(body.autoRefresh);
    return NextResponse.json(await getKnowledgeStatus(), { headers: NO_STORE });
  } catch (e) {
    console.error('[sitebot] knowledge settings error:', e);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500, headers: NO_STORE });
  }
}
