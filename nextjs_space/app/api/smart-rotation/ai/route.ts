export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { draftRotationCopy, explainRotation, rankShortlist, trendNudge, type RotationAiDecision, type RotationAiProfile } from '@/lib/advanced/rotation-ai';
import { prisma } from '@/lib/db';
import { looksLikeRotState, trendFacts } from '@/lib/advanced/rotation-live';
import { rotationEntitled } from '@/lib/advanced/rotation-access';

const ZIP_RE = /^\d{5}$/;
const hits = new Map<string, { n: number; at: number }>();
function rateLimited(key: string, max = 20) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.at > 60_000) { hits.set(key, { n: 1, at: now }); return false; }
  h.n += 1;
  return h.n > max;
}

/**
 * POST /api/smart-rotation/ai
 * action 'explain' → plain-English "why these areas" (+ cycle result) grounded on the engine's numbers.
 * action 'rank'    → orders the engine's top-5 shortlist for this practice (tie-breaker); pick must be in the list.
 * action 'copy'    → localized service-area line, listing blurb and ad blurb for the test ZIP.
 * action 'trend'   → Phase 4: mid-cycle nudge phrased from REAL tracked-link facts (live mode only; facts computed server-side).
 * The model never scores or decides anything; it only interprets and drafts.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (rateLimited(session.user.email)) return NextResponse.json({ error: 'Too many requests — try again in a minute.' }, { status: 429 });
    if (!(await rotationEntitled(session.user as { id?: string; email?: string }))) return NextResponse.json({ error: 'Smart Rotation is a Pro feature.' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const action = body.action === 'copy' ? 'copy' : body.action === 'rank' ? 'rank' : body.action === 'trend' ? 'trend' : 'explain';

    if (action === 'trend') {
      const uid = (session.user as { id?: string }).id;
      const program = uid ? await prisma.rotationProgram.findUnique({ where: { userId: uid } }) : null;
      const st = program && looksLikeRotState(program.state) ? program.state : null;
      if (!uid || !st || !program?.live) return NextResponse.json({ error: 'Turn on live tracking first.' }, { status: 400 });
      if (st.phase !== 'running' || typeof st.liveAt !== 'string') return NextResponse.json({ error: 'No cycle is running right now.' }, { status: 400 });
      const facts = await trendFacts({ userId: uid, cycle: Number(st.cycle) || 1, anchorZip: String(st.anchorZip), testZip: String(st.testZip), liveAt: st.liveAt, cycleLen: Number(st.cycleLen) || 60 });
      if (!facts) return NextResponse.json({ error: 'No cycle is running right now.' }, { status: 400 });
      const labels = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : undefined);
      const nudge = await trendNudge(facts, labels(body.anchorLabel), labels(body.testLabel));
      return NextResponse.json({ ...nudge, facts });
    }
    const licensedStates: string[] = Array.isArray(body.licensedStates)
      ? body.licensedStates.map((s: unknown) => String(s).toUpperCase().trim()).filter(Boolean) : [];
    if (licensedStates.length === 0) return NextResponse.json({ error: 'Add at least one licensed state first.' }, { status: 400 });
    const strArr = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, 12) : undefined);
    const profile: RotationAiProfile = {
      zip: typeof body.zip === 'string' ? body.zip.trim() : '',
      licensedStates,
      visitMode: body.visitMode === 'office' || body.visitMode === 'telehealth' ? body.visitMode : 'both',
      practiceName: typeof body.practiceName === 'string' ? body.practiceName.slice(0, 120) : undefined,
      specialties: strArr(body.specialties),
      insurances: strArr(body.insurances),
      acceptsInsurance: typeof body.acceptsInsurance === 'boolean' ? body.acceptsInsurance : undefined,
    };
    const anchorZip = typeof body.anchorZip === 'string' ? body.anchorZip.trim() : '';
    const testZip = typeof body.testZip === 'string' ? body.testZip.trim() : '';

    if (action === 'rank') {
      const zips = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter((x) => ZIP_RE.test(x)).slice(0, 5) : []);
      const shortlist = zips(body.shortlist);
      if (shortlist.length === 0) return NextResponse.json({ error: 'Shortlist is empty' }, { status: 400 });
      const r = await rankShortlist(profile, shortlist, zips(body.triedSimilar));
      return NextResponse.json(r);
    }

    if (action === 'copy') {
      if (!ZIP_RE.test(testZip)) return NextResponse.json({ error: 'Invalid test ZIP' }, { status: 400 });
      const r = await draftRotationCopy(profile, testZip);
      return NextResponse.json({ ...r, testZip });
    }

    if (!ZIP_RE.test(anchorZip) || !ZIP_RE.test(testZip)) return NextResponse.json({ error: 'Invalid ZIPs' }, { status: 400 });
    const d = body.decision;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
    const metrics = (m: any) => (m && typeof m === 'object' ? { views: num(m.views), clicks: num(m.clicks), inquiries: num(m.inquiries), days: num(m.days) } : undefined);
    const decision: RotationAiDecision | null = d && typeof d === 'object' && metrics(d.anchor)
      ? {
          outcome: String(d.outcome ?? '').slice(0, 20),
          headline: String(d.headline ?? '').slice(0, 200),
          reason: String(d.reason ?? '').slice(0, 400),
          confidence: String(d.confidence ?? '').slice(0, 20),
          cycle: num(d.cycle),
          anchor: metrics(d.anchor)!,
          test: metrics(d.test),
        }
      : null;
    const r = await explainRotation(profile, anchorZip, testZip, decision);
    return NextResponse.json({ ...r, anchorZip, testZip, cycle: decision?.cycle ?? null });
  } catch (error) {
    console.error('Smart Rotation AI error:', error);
    return NextResponse.json({ error: 'The explanation could not be generated right now.' }, { status: 502 });
  }
}
