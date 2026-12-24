export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { mailWalletSummary } from '@/lib/mail/credit-wallet';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { HANDWRITE_HANDWRITING, HANDWRITE_STATIONERY, MAIL_TIERS } from '@/lib/postcards';
import { INTRO_STATIONERY_IDS, isMailSandbox, keyIsTest } from '@/lib/mail/handwrite';

/**
 * GET /api/mail/options
 * Tier availability plus the Premium (Handwrite.io) handwriting + stationery choices.
 * When a Handwrite.io key is present the live lists are fetched; otherwise the built-in fallbacks are returned.
 * Part of the bulk MailCampaign (Postcard Studio) system — not the Card Creator.
 */

const HANDWRITE_BASE = 'https://api.handwrite.io/v1';

interface Option { id: string; name: string; previewUrl?: string | null; description?: string; accent?: string }

async function fetchHandwriteList(path: string, apiKey: string): Promise<Option[] | null> {
  try {
    const res = await fetch(`${HANDWRITE_BASE}${path}`, {
      headers: { authorization: apiKey, 'content-type': 'application/json' },
      next: { revalidate: 0 },
    });
    if (!res.ok) return null;
    const data: any = await res.json().catch(() => null);
    if (!Array.isArray(data)) return null;
    const list = data
      .map((row: any) => ({
        id: String(row?._id ?? row?.id ?? ''),
        name: String(row?.name ?? 'Style'),
        // Handwrite returns most previews as http:// — upgrade so they load on the https app.
        previewUrl: typeof row?.preview_url === 'string' ? row.preview_url.replace(/^http:\/\//i, 'https://') : null,
      }))
      .filter((o: Option) => o.id);
    return list.length ? list : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const thanksReady = Boolean(process.env.THANKSIO_API_KEY);
  const handwriteKey = process.env.HANDWRITE_API_KEY || '';
  const handwriteReady = Boolean(handwriteKey);

  let handwriting: Option[] = HANDWRITE_HANDWRITING.map((h) => ({ id: h.id, name: h.name }));
  // Launch stationery is limited to the two introduction cards (Calm Thank You is parked, see lib/postcards.ts).
  const isIntroCard = (id: string) => (INTRO_STATIONERY_IDS as readonly string[]).includes(id);
  let stationery: Option[] = HANDWRITE_STATIONERY.filter((s) => isIntroCard(s.id)).map((s) => ({
    id: s.id, name: s.name, description: s.description, accent: s.accent,
  }));
  let live = false;

  if (handwriteReady) {
    const [hw, st] = await Promise.all([
      fetchHandwriteList('/handwriting', handwriteKey),
      fetchHandwriteList('/stationery', handwriteKey),
    ]);
    if (hw) { handwriting = hw; live = true; }
    if (st) {
      // Keep our friendly descriptions/accents where the ids match, and list those practice-friendly cards first.
      const rank = (id: string) => {
        const i = HANDWRITE_STATIONERY.findIndex((k) => k.id === id);
        return i === -1 ? HANDWRITE_STATIONERY.length : i;
      };
      const filtered = st.filter((o) => isIntroCard(o.id));
      stationery = (filtered.length ? filtered : st.filter((o) => HANDWRITE_STATIONERY.some((k) => k.id === o.id)))
        .map((o) => {
          const known = HANDWRITE_STATIONERY.find((k) => k.id === o.id);
          return { ...o, description: known?.description, accent: known?.accent };
        })
        .sort((a, b) => rank(a.id) - rank(b.id));
      live = true;
    }
  }

  const sandbox = handwriteReady ? (keyIsTest(handwriteKey) || (await isMailSandbox())) : false;

  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, plan: true } });
  if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  const wallet = await mailWalletSummary(user.id);
  return NextResponse.json({
    welcomeRemaining: wallet.welcome,
    includedRemaining: wallet.included,
    wallet,
    sandbox,
    tiers: MAIL_TIERS.map((t) => ({
      id: t.id,
      ready: t.id === 'premium' ? handwriteReady : thanksReady,
    })),
    premium: { handwriting, stationery, live },
  });
}
