'use client';

/**
 * Unlock celebration for the setup ladder.
 *
 * When the member's journey stage goes up (website published → first referral
 * contact → first listing requested) this fires a confetti burst and a
 * congratulations card naming the tool(s) that just unlocked, with a
 * "Go to <next tool>" button and Back. It fires once per unlock (the last stage
 * the member saw is kept in localStorage), never on a first view, and respects
 * prefers-reduced-motion (card only — lib/confetti skips the burst).
 *
 * The achievement bar shows the member's overall mastery animating from the
 * last value they saw to the new one, and announces a new rank when a
 * threshold was crossed.
 */

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, PartyPopper, Trophy } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { fireConfetti, fireConfettiBurst } from '@/lib/confetti';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { useMastery } from '@/hooks/use-mastery';
import { MasteryTrack } from '@/components/mastery-bar';
import { JOURNEY_DONE_STAGE, JOURNEY_STEPS, JOURNEY_FEATURE_LABELS, journeyCurrentStep, type JourneyStage } from '@/lib/journey';
import { rankFor } from '@/lib/mastery';
import { guidedHref, startGuideHere } from '@/components/coach-tour';
import { SiteLinkShare, useLiveSiteLink } from '@/components/site-link-share';

const STAGE_KEY = 'journey_stage_seen_v2';
const PCT_KEY = 'journey_mastery_seen';

/**
 * Call right before an action that completes a ladder stage (e.g. publishing
 * the website) so the celebration fires even if this browser never recorded
 * the member's previous stage (first session, cleared storage).
 */
export function primeUnlockCelebration(currentStage: number | null | undefined) {
  if (!currentStage) return;
  try {
    if (!localStorage.getItem(STAGE_KEY)) localStorage.setItem(STAGE_KEY, String(currentStage));
  } catch {
    /* ignore */
  }
}

interface Celebration {
  stage: JourneyStage;
  completedStage: number;
  headline: string;
  unlocked: string;
  nextHref: string;
  nextLabel: string;
  fromPct: number;
  prevRank: string;
}

function headlineFor(completedStage: number): string {
  switch (completedStage) {
    case 1: return 'Your practice information is ready!';
    case 2: return 'You published your website!';
    case 3: return 'You requested your first directory listing!';
    case 4: return 'You added your first referral contact!';
    default: return 'Nice work!';
  }
}

export function UnlockCelebration({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const { journey } = useFeatureAccess();
  const mastery = useMastery();
  const stage = journey?.stage ?? null;
  const pct = mastery?.pct ?? null;
  const [open, setOpen] = useState<Celebration | null>(null);
  const firedFor = useRef<number | null>(null);
  // Publishing the website (stage 2) shows the live link so members can copy/share it right away.
  const siteLink = useLiveSiteLink(open?.completedStage === 2);

  useEffect(() => {
    if (stage === null || disabled) return;
    try {
      const seen = Number(localStorage.getItem(STAGE_KEY) || 0);
      if (seen && stage > seen && firedFor.current !== stage) {
        firedFor.current = stage;
        // Name the action the member just took (the stage they were on), and list
        // every tool that opened between that stage and the new one — several can
        // unlock at once when earlier data already satisfied later steps.
        const completedSteps = JOURNEY_STEPS.filter((s) => s.stage >= seen && s.stage < stage);
        const completed = completedSteps[0] ?? JOURNEY_STEPS.find((s) => s.stage === stage - 1);
        // Step 1 (Practice Information) hands off straight to My Website — no confirmation dialog.
        if ((completed?.stage ?? stage - 1) === 1 && stage === 2) {
          localStorage.setItem(STAGE_KEY, String(stage));
          void fireConfetti({ particleCount: 90, spread: 70, startVelocity: 40, origin: { x: 0.5, y: 0.6 }, colors: ['#23864f', '#1c6d41', '#f59e0b', '#10b981'] });
          return;
        }
        const unlockedFeatures = Array.from(new Set(completedSteps.flatMap((s) => s.unlocks)));
        const unlockedLabels = unlockedFeatures.map((f) => JOURNEY_FEATURE_LABELS[f] ?? f);
        const unlocked = unlockedLabels.length > 1
          ? `${unlockedLabels.slice(0, -1).join(', ')} and ${unlockedLabels[unlockedLabels.length - 1]}`
          : (unlockedLabels[0] ?? '');
        const next = journeyCurrentStep(stage);
        const firstUnlocked = unlockedFeatures[0];
        const nextHref = next?.href ?? (firstUnlocked === 'google-visibility' ? '/get-found-on-google' : firstUnlocked === 'referrals' ? '/referrals' : '/dashboard');
        const nextLabel = next ? JOURNEY_FEATURE_LABELS[next.feature] ?? next.title : (unlockedLabels[0] || 'Home');
        const fromPct = Number(localStorage.getItem(PCT_KEY) || 0) || 0;
        setOpen({
          stage,
          completedStage: completed?.stage ?? stage - 1,
          headline: headlineFor(completed?.stage ?? stage - 1),
          unlocked,
          nextHref,
          nextLabel,
          fromPct,
          prevRank: rankFor(fromPct),
        });
        void fireConfetti({ particleCount: 140, spread: 80, startVelocity: 45, origin: { x: 0.5, y: 0.6 }, colors: ['#23864f', '#1c6d41', '#f59e0b', '#10b981', '#ffffff'] });
        fireConfettiBurst(1600, 350, () => ({
          particleCount: 40,
          spread: 70,
          startVelocity: 35,
          origin: { x: Math.random() * 0.6 + 0.2, y: Math.random() * 0.3 + 0.2 },
          colors: ['#23864f', '#f59e0b', '#10b981'],
        }));
      }
      if (stage !== seen) localStorage.setItem(STAGE_KEY, String(stage));
    } catch {
      /* localStorage unavailable — skip the celebration quietly */
    }
  }, [stage, disabled]);

  // Remember the overall % the member last saw so the next celebration animates from it.
  useEffect(() => {
    if (pct === null || open) return;
    try {
      localStorage.setItem(PCT_KEY, String(pct));
    } catch {
      /* ignore */
    }
  }, [pct, open]);

  if (!open) return null;
  const newRank = mastery?.rank ?? rankFor(pct ?? open.fromPct);
  const rankUp = newRank !== open.prevRank;
  const allDone = open.stage >= JOURNEY_DONE_STAGE;

  const close = () => setOpen(null);

  return (
    <Dialog open onOpenChange={(v) => { if (!v) close(); }}>
      <DialogContent className="max-w-md overflow-hidden p-0" data-testid="unlock-celebration">
        <div className="bg-gradient-to-br from-[#23864f] to-[#1c6d41] px-6 pt-7 pb-6 text-white">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <PartyPopper className="h-6 w-6" />
          </div>
          <DialogTitle className="mt-4 font-display text-2xl font-bold leading-tight text-white">
            🎉 {open.headline}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-white/85">
            {allDone
              ? `${open.unlocked ? `${open.unlocked} ${open.unlocked.includes(' and ') ? 'are' : 'is'} now unlocked. ` : ''}Your four-step setup path is complete. Your plan’s access limits still apply.`
              : `${open.unlocked} ${open.unlocked.includes(' and ') ? 'are' : 'is'} now unlocked. Want to continue to ${open.nextLabel}? The remaining steps stay locked until you finish each one.`}
          </DialogDescription>
        </div>

        {open.completedStage === 2 && (
          <SiteLinkShare
            url={siteLink.url}
            pending={siteLink.pending}
            loading={siteLink.loading}
            className="px-6 pt-5"
          />
        )}

        {/* Achievement title bar */}
        {mastery && (
          <div className="px-6 pt-5" data-testid="celebration-achievement">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#23864f]" />
                <span className="text-sm font-semibold">{rankUp ? `You're now a ${newRank}!` : newRank}</span>
              </div>
              <span className="text-xs tabular-nums text-muted-foreground">{open.fromPct}% → {mastery.pct}%</span>
            </div>
            <MasteryTrack pct={mastery.pct} from={open.fromPct} complete={mastery.pct >= 100} className="mt-2" height="h-2.5" />
            {mastery.nextRank && (
              <p className="mt-1.5 text-xs text-muted-foreground">{mastery.nextRank.min - mastery.pct}% to {mastery.nextRank.title}</p>
            )}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 px-6 pb-6 pt-5 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="min-h-[44px] gap-1.5" onClick={close}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button
            type="button"
            className="min-h-[44px] gap-1.5 bg-[#23864f] text-white hover:bg-[#1c6d41]"
            onClick={() => {
              close();
              // Land on the next tool with its Guide me walkthrough already running.
              if (!startGuideHere(open.nextHref)) router.push(guidedHref(open.nextHref));
            }}
          >
            {allDone ? `Go to ${open.nextLabel}` : `Yes, go to ${open.nextLabel}`} <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
