'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Globe, Users, GraduationCap, ArrowRight, CheckCircle2, Circle, PenTool } from 'lucide-react';
import { useFeatureAccess } from '@/hooks/use-feature-access';

interface WebsiteState {
  exists: boolean;
  published: boolean;
  slug: string | null;
  practiceName: string | null;
}

interface ReferralState {
  total: number;
  contacted: number;
  responding: number; // warm + referring
  referring: number;
}

/**
 * Focused-release home: the two things a member can do right now, side by side,
 * with a live status line for each and one obvious next step. Renders nothing
 * when the app is in full mode so the classic dashboard is untouched.
 */
export function FocusPillars() {
  const { access } = useFeatureAccess();
  const focused = access ? access.mvpMode === 'focused' : false;
  const [site, setSite] = useState<WebsiteState | null>(null);
  const [refs, setRefs] = useState<ReferralState | null>(null);

  useEffect(() => {
    if (!focused) return;
    let active = true;
    (async () => {
      try {
        const [wRes, rRes] = await Promise.all([
          fetch('/api/website-settings'),
          fetch('/api/referral-contacts'),
        ]);
        if (!active) return;
        if (wRes.ok) {
          const w = await wRes.json();
          setSite({
            exists: !!w,
            published: !!w?.published,
            slug: w?.slug ?? null,
            practiceName: w?.practiceName ?? null,
          });
        } else {
          setSite({ exists: false, published: false, slug: null, practiceName: null });
        }
        if (rRes.ok) {
          const list = await rRes.json();
          const arr: any[] = Array.isArray(list) ? list : [];
          const stage = (s: string) => arr.filter((c) => c?.stage === s).length;
          setRefs({
            total: arr.length,
            contacted: stage('contacted') + stage('warm') + stage('referring'),
            responding: stage('warm') + stage('referring'),
            referring: stage('referring'),
          });
        } else {
          setRefs({ total: 0, contacted: 0, responding: 0, referring: 0 });
        }
      } catch {
        if (active) {
          setSite({ exists: false, published: false, slug: null, practiceName: null });
          setRefs({ total: 0, contacted: 0, responding: 0, referring: 0 });
        }
      }
    })();
    return () => { active = false; };
  }, [focused]);

  if (!focused) return null;

  // --- Website pillar copy ---
  const siteStep = !site
    ? null
    : site.published
      ? { label: 'Your site is live', cta: 'Edit or share my site', href: '/my-website', done: true }
      : site.exists
        ? { label: 'Draft started, not published yet', cta: 'Finish and publish', href: '/my-website', done: false }
        : { label: 'Not started', cta: 'Make my website', href: '/my-website', done: false };

  // --- Referral pillar copy ---
  const refStep = !refs
    ? null
    : refs.total === 0
      ? { label: 'No providers yet', cta: 'Find 3 providers near me', href: '/referrals?tab=discover', done: false }
      : refs.contacted === 0
        ? { label: `${refs.total} provider${refs.total === 1 ? '' : 's'} added, none contacted yet`, cta: 'Send my first intro', href: '/referrals?tab=pipeline', done: false }
        : refs.responding === 0
          ? { label: `${refs.contacted} contacted, waiting on replies`, cta: 'Follow up or mail a card', href: '/referrals?tab=pipeline', done: false }
          : { label: `${refs.responding} responding · ${refs.referring} referring`, cta: 'Keep the momentum going', href: '/referrals?tab=pipeline', done: refs.referring > 0 };

  return (
    <section aria-label="Your two growth pillars" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#23864f]/70">Focused release</p>
          <h2 className="font-display text-lg font-bold leading-tight sm:text-xl">Two things that grow a practice. Both live today.</h2>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <PillarCard
          icon={Globe}
          title="My Website"
          blurb="A clean, HIPAA-aware practice site patients trust before they book."
          status={siteStep}
          accent="from-[#23864f] to-[#1c6d41]"
        />
        <PillarCard
          icon={Users}
          title="My Referral Network"
          blurb="Find therapists and PCPs near you, reach out, and mail a real handwritten card."
          status={refStep}
          accent="from-[#1c6d41] to-[#0e6fa8]"
          secondary={{ label: 'Send a card', href: '/referrals?tab=cards', icon: PenTool }}
        />
      </div>

      <Link
        href="/learning"
        className="group flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-[#23864f]/40"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Growth Academy — all 10 courses open</p>
          <p className="truncate text-xs text-muted-foreground">
            Start with Referral Relationships and Your Practice Website; the rest prepares you for tools arriving soon.
          </p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  );
}

function PillarCard({
  icon: Icon, title, blurb, status, accent, secondary,
}: {
  icon: any;
  title: string;
  blurb: string;
  status: { label: string; cta: string; href: string; done: boolean } | null;
  accent: string;
  secondary?: { label: string; href: string; icon: any };
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className={`h-1.5 w-full bg-gradient-to-r ${accent}`} />
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#23864f]/10 text-[#23864f]">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold">{title}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{blurb}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs">
          {status === null ? (
            <span className="h-4 w-40 animate-pulse rounded bg-muted" />
          ) : (
            <>
              {status.done
                ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                : <Circle className="h-4 w-4 shrink-0 text-muted-foreground/60" />}
              <span className={status.done ? 'font-medium text-emerald-700' : 'text-foreground'}>{status.label}</span>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href={status?.href ?? '#'}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#23864f] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#063a5a]"
          >
            {status?.cta ?? 'Loading…'} <ArrowRight className="h-4 w-4" />
          </Link>
          {secondary && (
            <Link
              href={secondary.href}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:border-[#23864f]/40 hover:text-[#23864f]"
            >
              <secondary.icon className="h-4 w-4" /> {secondary.label}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
