'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Globe2, ListChecks, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { useHomeData } from '@/hooks/use-home-data';
import { useSetupHeroActive } from '@/components/activation-checklist';

interface WebsiteSettings {
  published?: boolean;
  slug?: string | null;
}

/**
 * Full-width recap sections summarising the member's Practice Website, Directory
 * Listings and Referral Network, shown underneath the Practice Information card so
 * Home reads top-to-bottom as one stacked summary: Practice Information → Practice
 * Website → Directory Listings → Referral Network. Each matches the blue Practice
 * Information styling, with a one-line status and a quick way back into the tool.
 *
 * Two audiences:
 *  - Onboarding members (have a setup ladder / `journey`): a section appears once
 *    its step is done, and the whole block disappears once setup is complete (the
 *    Growth Score band takes over).
 *  - Exempt members (Pro / admin / Academy — no ladder): all three sections always
 *    show, driven by their real data, with status-based badges.
 */
export function OnboardingSummaries() {
  const { journey } = useFeatureAccess();
  const home = useHomeData();
  const heroActive = useSetupHeroActive();
  const [website, setWebsite] = useState<WebsiteSettings | null>(null);

  // Exempt members (Pro / admin / Academy) have no setup ladder.
  const exempt = !journey;

  const websiteDone = !!journey?.websiteBuilt; // Step 2 complete
  const listingDone = !!journey?.listingRequested; // Step 3 complete
  // Referral network is the final step (its "done" flag flips exactly as setup
  // completes and the block hides), so surface it as soon as it is unlocked
  // — i.e. once listings are done — with a live status of its own.
  const networkUnlocked = listingDone;
  const networkDone = !!journey?.networkStarted; // Step 4 complete

  // Fetch the real website status for exempt members and for members past step 2.
  const needWebsite = exempt || websiteDone;
  useEffect(() => {
    if (!needWebsite) return;
    let cancelled = false;
    fetch('/api/website-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: WebsiteSettings | null) => {
        if (!cancelled) setWebsite(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [needWebsite]);

  if (!journey) {
    // Exempt members: show the sections regardless of the onboarding hero.
  } else {
    // Onboarding members: part of the guided flow only — hide once setup is done,
    // and show nothing until at least one step is finished.
    if (!heroActive) return null;
    if (!websiteDone && !listingDone && !networkUnlocked) return null;
  }

  const progress = home.available ? home.data?.referralProgress : null;
  const listingsOn = progress?.listingsOn ?? 0;
  const contactCount = progress?.contactCount ?? 0;

  const showWebsite = exempt || websiteDone;
  const showListings = exempt || listingDone;
  const showNetwork = exempt || networkUnlocked;

  const published = !!website?.published;

  return (
    <div className="space-y-4" data-testid="onboarding-summaries">
      {showWebsite && (
        <SummarySection
          icon={<Globe2 className="h-5 w-5 text-primary" aria-hidden />}
          step={exempt ? (published ? 'Published' : 'Draft') : 'Step 2 complete'}
          complete={exempt ? published : true}
          title="Practice Website"
          status={
            published
              ? website?.slug
                ? `Published and live at /practice/${website.slug}`
                : 'Published and live'
              : 'Draft saved — not published yet'
          }
          href="/my-website"
          cta="Edit website"
          secondaryHref="/practice-brand-kit"
          secondaryCta="Open Brand Kit"
        />
      )}
      {showListings && (
        <SummarySection
          icon={<ListChecks className="h-5 w-5 text-primary" aria-hidden />}
          step={exempt ? (listingsOn > 0 ? `${listingsOn} live` : 'None yet') : 'Step 3 complete'}
          complete={exempt ? listingsOn > 0 : true}
          title="Directory Listings"
          status={
            listingsOn > 0
              ? `${listingsOn} listing${listingsOn === 1 ? '' : 's'} requested or live`
              : exempt
                ? 'No listings requested yet'
                : 'Your first listing is requested'
          }
          href="/listings"
          cta={listingsOn > 0 ? 'Manage listings' : 'Request a listing'}
        />
      )}
      {showNetwork && (
        <SummarySection
          icon={<Users className="h-5 w-5 text-primary" aria-hidden />}
          step={
            exempt
              ? contactCount > 0
                ? `${contactCount} contact${contactCount === 1 ? '' : 's'}`
                : 'None yet'
              : networkDone
                ? 'Step 4 complete'
                : 'Step 4 unlocked'
          }
          complete={exempt ? contactCount > 0 : networkDone}
          title="Referral Network"
          status={
            contactCount > 0
              ? `${contactCount} referral contact${contactCount === 1 ? '' : 's'} added`
              : 'No referral contacts yet — add your first'
          }
          href="/referrals"
          cta={contactCount > 0 ? 'Manage referrals' : 'Add a referral contact'}
        />
      )}
    </div>
  );
}

function SummarySection({
  icon,
  step,
  title,
  status,
  href,
  cta,
  complete = true,
  secondaryHref,
  secondaryCta,
}: {
  icon: React.ReactNode;
  step: string;
  title: string;
  status: string;
  href: string;
  cta: string;
  complete?: boolean;
  secondaryHref?: string;
  secondaryCta?: string;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-purple-500/5 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
              {icon}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
                {complete ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2c7d5b]/10 px-2 py-0.5 text-xs font-semibold text-[#2c7d5b]">
                    <Check className="h-3 w-3" strokeWidth={3} /> {step}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                    {step}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-0.5 max-w-2xl">{status}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 self-start">
            {secondaryHref && secondaryCta && (
              <Button asChild variant="outline" className="min-h-11 sm:min-h-9 text-sm">
                <Link href={secondaryHref}>
                  {secondaryCta}
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Link>
              </Button>
            )}
            <Button asChild className="min-h-11 flex-shrink-0 bg-[#23864f] hover:bg-[#1c6d41] text-white sm:min-h-9">
              <Link href={href}>
                {cta}
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default OnboardingSummaries;
