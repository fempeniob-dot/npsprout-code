'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useHomeData } from '@/hooks/use-home-data';
import { ShareMoment } from '@/components/share-moment';

interface Win {
  key: string;
  label: string;
  blurb: string;
}

const STORAGE_KEY = 'npmh_celebrated_wins';

/**
 * WinsCelebration — the "celebrate + share" half of the momentum loop.
 *
 * On the dashboard it quietly compares the user's earned wins against the set it
 * has already celebrated in this browser. The first time it ever runs it seeds
 * the set silently (so we never spam someone with a backlog of historical wins).
 * After that, whenever a NEW win lands it pops a celebratory, Facebook-first
 * share moment — turning every real achievement into organic peer referral.
 */
export function WinsCelebration() {
  const [open, setOpen] = useState(false);
  const [win, setWin] = useState<Win | null>(null);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const firedRef = useRef(false);
  const home = useHomeData();
  const homeSummary = home.available ? home.data?.summary ?? null : null;
  const homeReady = home.available && !home.loading;

  const detect = useCallback(async (seed?: { wins?: unknown } | null) => {
    if (firedRef.current) return;
    try {
      // Prefer the shared /api/home summary; only fetch the route when no provider exists.
      const [sumRes, refRes] = await Promise.all([
        seed ? null : fetch('/api/dashboard-summary').catch(() => null),
        fetch('/api/referrals').catch(() => null),
      ]);
      if (refRes && refRes.ok) {
        const r = await refRes.json();
        if (r?.referralCode) setReferralCode(r.referralCode);
      }
      let data: { wins?: unknown } | null = seed ?? null;
      if (!data) {
        if (!sumRes?.ok) return;
        data = await sumRes.json();
      }
      const rawWins = data?.wins;
      const wins: Win[] = Array.isArray(rawWins) ? (rawWins as Win[]) : [];
      const currentKeys = wins.map((w) => w.key);

      let stored: string[] | null = null;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        stored = raw ? JSON.parse(raw) : null;
      } catch {
        stored = null;
      }

      if (stored === null) {
        // First run in this browser — seed silently, celebrate only future wins.
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(currentKeys)); } catch {}
        return;
      }

      // Keep the stored set current so this never surprises the user later, but do
      // NOT auto-open a share modal on load. Per the product's manual-control, no
      // on-load-interruptions philosophy, celebrations are not pushed unrequested.
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(currentKeys)); } catch {}
    } catch {
      /* non-blocking */
    }
  }, []);

  useEffect(() => {
    // Small delay so it lands after the dashboard paints, not competing with it.
    if (home.available && !homeReady) return; // wait for the shared payload
    const t = setTimeout(() => detect(homeSummary as { wins?: unknown } | null), 1400);
    return () => clearTimeout(t);
  }, [detect, home.available, homeReady, homeSummary]);

  if (!win) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = `${origin}/academy${referralCode ? `?ref=${encodeURIComponent(referralCode)}` : ''}`;

  const messages = {
    facebook: `Big win for my practice today: ${win.label}! \uD83C\uDF89 I'm growing my psychiatric NP practice with NP Sprout \u2014 free marketing training and tools built specifically for PMHNPs. Fellow psych NPs, come grow with me \u2192`,
    linkedin: `Milestone reached: ${win.label}. I'm building my psychiatric nurse practitioner practice with NP Sprout, a program designed specifically for PMHNPs. Grateful for the momentum \u2014 highly recommend it to fellow psych NPs growing a private practice.`,
    twitter: `Just hit a milestone: ${win.label}! \uD83C\uDF89 Growing my PMHNP practice with @NPMarketingHub. #PMHNP #PrivatePractice #PracticeGrowth`,
  };

  return (
    <ShareMoment
      open={open}
      onOpenChange={setOpen}
      headline={`\uD83C\uDF89 ${win.label}`}
      subline={`${win.blurb} Share the moment \u2014 it inspires a fellow PMHNP and grows the whole community.`}
      shareUrl={shareUrl}
      messages={messages}
      shareType="win_share"
      entityTitle={win.label}
      metadata={{ winKey: win.key, source: 'wins_celebration' }}
    />
  );
}

export default WinsCelebration;
