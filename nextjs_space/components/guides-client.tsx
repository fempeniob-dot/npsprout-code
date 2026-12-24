'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, Lock, MousePointerClick, PlayCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { guideHref, guidedHref, listGuides } from '@/components/coach-tour';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { journeyNextActionFor, journeyUnlockHint } from '@/lib/journey';
import { masteryFeatureForGuide } from '@/lib/mastery';
import { cn } from '@/lib/utils';

type Progress = { tourId: string; stepIndex: number; status: 'started' | 'completed' | 'stopped'; updatedAt: string };

const BRAND = '#23864f';

export function GuidesClient() {
  const router = useRouter();
  const guides = useMemo(() => listGuides('member'), []);
  const { journey, isJourneyLocked } = useFeatureAccess();
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/guides/progress')
      .then((r) => (r.ok ? r.json() : {}))
      .then((data: { progress?: Progress[] } | Progress[]) => {
        if (!alive) return;
        const rows = Array.isArray(data) ? data : (data?.progress ?? []);
        const map: Record<string, Progress> = {};
        for (const row of rows) map[row.tourId] = row;
        setProgress(map);
      })
      .catch(() => undefined)
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  const completed = guides.filter((g) => progress[g.tourId]?.status === 'completed').length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <MousePointerClick className="h-4 w-4" style={{ color: BRAND }} />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Guides</span>
          </div>
          <h1 className="font-display text-xl font-bold leading-tight text-gray-900 sm:text-2xl">Step-by-step walkthroughs</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-gray-600">
            Each guide points at the exact button and waits for you to click it — nothing happens without you. Stop any time; your place is saved so you can pick up later on any device.
          </p>
        </div>
        {loaded && guides.length > 0 && (
          <div className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700">
            {completed} of {guides.length} completed
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map((g, i) => {
          const p = progress[g.tourId];
          const status = p?.status;
          const resumeStep = status === 'completed' ? 0 : (p?.stepIndex ?? 0);
          const cta = status === 'completed' ? 'Replay' : status ? 'Continue' : 'Start guide';
          const CtaIcon = status === 'completed' ? RotateCcw : PlayCircle;
          const feature = masteryFeatureForGuide(g.tourId);
          const locked = !!journey && !!feature && isJourneyLocked(feature);
          // onboarding_v2: an onboarding guide's status reflects the SELECTOR step
          // (did they do the real action?), not whether they watched the tour.
          // Tour completion is shown separately as "Tour watched". Flag OFF ->
          // liveSteps undefined -> status stays tour-based exactly as today.
          const liveStep = journey?.liveSteps && feature ? journey.liveSteps.find((s) => s.feature === feature) ?? null : null;
          const selectorStatus: Progress['status'] | undefined = liveStep
            ? (liveStep.live ? 'completed' : liveStep.status === 'current' || liveStep.status === 'attention' ? 'started' : undefined)
            : undefined;
          const effectiveStatus = liveStep ? selectorStatus : status;
          const tourWatched = status === 'completed';
          if (locked && journey && feature) {
            const gate = journeyNextActionFor(feature, journey.stage);
            return (
              <div
                key={g.tourId}
                aria-label={`${g.label} (locked)`}
                className="flex flex-col rounded-2xl border border-dashed border-gray-200 bg-gray-50/80 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gray-200 text-sm font-bold text-gray-500">
                      {i + 1}
                    </span>
                    <h2 className="text-base font-semibold leading-snug text-gray-500">{g.label}</h2>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-600">
                    <Lock className="h-3.5 w-3.5" /> Locked
                  </span>
                </div>
                {g.summary && <p className="mt-3 text-sm leading-relaxed text-gray-500">{g.summary}</p>}
                <p className="mt-3 text-xs leading-relaxed text-gray-600">{journeyUnlockHint(feature, journey.stage)}</p>
                <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-gray-500">
                    {g.steps} {g.steps === 1 ? 'step' : 'steps'} · about {Math.max(1, Math.round(g.steps * 0.75))} min
                  </span>
                  <Link
                    href={guidedHref(gate.href)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#23864f]/30 bg-white px-4 text-sm font-semibold text-[#23864f] hover:bg-[#23864f]/5"
                  >
                    {gate.cta} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          }
          return (
            <div
              key={g.tourId}
              className={cn(
                'flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md',
                effectiveStatus === 'completed' ? 'border-emerald-200' : 'border-gray-200',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: BRAND }}
                  >
                    {i + 1}
                  </span>
                  <h2 className="text-base font-semibold leading-snug text-gray-900">{g.label}</h2>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusPill status={effectiveStatus} step={p?.stepIndex} total={g.steps} loaded={loaded} />
                  {liveStep && tourWatched && selectorStatus !== 'completed' && (
                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">Tour watched</span>
                  )}
                </div>
              </div>
              {g.summary && <p className="mt-3 text-sm leading-relaxed text-gray-600">{g.summary}</p>}
              <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-gray-500">
                  {g.steps} {g.steps === 1 ? 'step' : 'steps'} · about {Math.max(1, Math.round(g.steps * 0.75))} min
                </span>
                <Button
                  size="sm"
                  onClick={() => router.push(guideHref(g.tourId, resumeStep))}
                  className="min-h-[44px] gap-1.5 rounded-xl px-4 font-semibold text-white"
                  style={{ backgroundColor: BRAND }}
                  aria-label={`${cta}: ${g.label}`}
                >
                  <CtaIcon className="h-4 w-4" /> {cta}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-gray-500">
        Tip: every tool that has a guide also shows a <span className="font-semibold" style={{ color: BRAND }}>Guide me</span> button in its header, so you can start one right where you are.
      </p>
    </div>
  );
}

function StatusPill({ status, step, total, loaded }: { status?: Progress['status']; step?: number; total: number; loaded: boolean }) {
  if (!loaded) return <span className="h-6 w-20 animate-pulse rounded-full bg-gray-100" aria-hidden />;
  if (status === 'completed') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" /> Completed
      </span>
    );
  }
  if (status === 'started' || status === 'stopped') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
        <Clock className="h-3.5 w-3.5" /> {status === 'stopped' ? 'Paused' : 'In progress'} · step {Math.min((step ?? 0) + 1, total)} of {total}
      </span>
    );
  }
  return <span className="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">Not started</span>;
}
