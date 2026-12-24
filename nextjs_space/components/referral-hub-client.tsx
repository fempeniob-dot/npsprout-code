'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { GatedPage } from '@/components/gated-page';
import { ReferralBuilderClient } from '@/components/referral-builder-client';
import { ToolHeader } from '@/components/tool-header';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Compass, Mail, ArrowRight, Handshake, TrendingUp, Heart } from 'lucide-react';

const NETWORK_TABS = ['discover', 'list', 'pipeline', 'follow-ups'];

export function ReferralHubClient({ focus }: { focus?: 'discover' | 'send' | 'pipeline' } = {}) {
  const searchParams = useSearchParams();
  const raw = searchParams?.get('tab');
  const inbox = searchParams?.get('inbox') || searchParams?.get('insert');
  const mail = searchParams?.get('mail');
  const tab = focus
    ? focus
    : inbox || ['cards', 'send', 'outreach', 'postcards'].includes(raw || '') ? 'send' : NETWORK_TABS.includes(raw || '') ? raw! : 'discover';
  const channel = inbox || raw === 'outreach' || mail === 'email' ? 'email' : raw === 'cards' || raw === 'postcards' || mail === 'handwritten' ? 'handwritten' : null;

  const header = focus === 'discover'
    ? { title: 'Discover Referral Partners', description: 'Find the right referral partners near you and add them to your network.', icon: Compass }
    : focus === 'send'
      ? { title: 'Mail Outreach', description: 'Reach out to your referral partners by email or handwritten mail.', icon: Mail }
      : focus === 'pipeline'
        ? { title: 'Referral Pipeline', description: 'Track every referral relationship as it moves from first contact to an active referral partner.', icon: TrendingUp }
        : { title: 'My Referral Network', description: 'Find the right partners, build the relationship, then choose how to reach out.', icon: Users };

  // One "Guide me" per page. On the focused pages the generic launcher is
  // replaced by that page's own guide so there is never a second button below.
  const guide = focus === 'discover'
    ? { id: 'referrals-discover-tab', label: 'Guide me: this tab' }
    : focus === 'send'
      ? { id: 'referrals-send-tab', label: 'Guide me: mail options' }
      : focus === 'pipeline'
        ? { id: 'referrals-pipeline-tab', label: 'Guide me: this tab' }
        : { id: 'referrals-launcher', label: undefined as string | undefined };

  return (
    <div className="space-y-6">
      <ToolHeader title={header.title} description={header.description} icon={header.icon} tourId="referrals" guideId={guide.id} guideLabel={guide.label} learnHref="/learning" learnLabel="Learn how referrals grow your practice" eduSlug="referral-builder" />
      {focus ? (
        <GatedPage feature="referrals">
          <ReferralBuilderClient initialTab={tab} initialMailSub={channel} initialExpanded={Boolean(focus || raw || inbox)} navigationKey={searchParams?.toString() ?? ''} focus={focus} />
        </GatedPage>
      ) : (
        <ReferralOverview />
      )}
    </div>
  );
}

/**
 * Overview / hub shown at /referrals (no focus). Explains what the Referral
 * Network does and why it benefits the practice, then routes out to the two
 * dedicated workspaces — Discover and Mail Outreach — each with its own
 * definition and a link to its page.
 */
function ReferralOverview() {
  return (
    <div className="space-y-6">
      {/* What it does + why it benefits */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-purple-500/5 px-5 py-6 sm:px-7">
          <h2 className="font-display text-xl font-bold tracking-tight">Grow your practice through trusted referrals</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            Your Referral Network is where you build the relationships that send new
            patients your way. Find the right partners near you, keep track of where
            each relationship stands, and reach out in a way that feels personal — all
            in one place.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Benefit icon={<Handshake className="h-5 w-5 text-primary" aria-hidden />} title="Build real relationships" text="Connect with nearby providers who serve the patients you care for." />
            <Benefit icon={<TrendingUp className="h-5 w-5 text-primary" aria-hidden />} title="A steady stream of patients" text="Referrals are the warmest, most reliable way to grow your practice." />
            <Benefit icon={<Heart className="h-5 w-5 text-primary" aria-hidden />} title="Stay top of mind" text="Thoughtful, consistent outreach keeps your practice front and center." />
          </div>
        </div>
      </Card>

      {/* Two tools */}
      <OverviewCard
        icon={<Compass className="h-5 w-5 text-primary" aria-hidden />}
        title="Discover Referral Partners"
        description="Search for the right referral partners near you — practices and providers whose patients are a natural fit for your care — and add them to your network so you can start building the relationship."
        href="/referrals/discover"
        cta="Discover partners"
      />
      <OverviewCard
        icon={<TrendingUp className="h-5 w-5 text-primary" aria-hidden />}
        title="Referral Pipeline"
        description="See every partner in one place and track where each relationship stands — from first contact to an active referral partner — so nothing falls through the cracks."
        href="/referrals/pipeline"
        cta="View pipeline"
      />
      <OverviewCard
        icon={<Mail className="h-5 w-5 text-primary" aria-hidden />}
        title="Mail Outreach"
        description="Reach out to the partners in your network by email or handwritten mail. Send a warm introduction, follow up, and keep your practice front of mind with a personal touch."
        href="/referrals/outreach"
        cta="Start outreach"
      />
    </div>
  );
}

function Benefit({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary/15">{icon}</div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

function OverviewCard({ icon, title, description, href, cta }: { icon: React.ReactNode; title: string; description: string; href: string; cta: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/15">{icon}</div>
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight">{title}</h3>
            <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        <Button asChild className="min-h-11 flex-shrink-0 self-start bg-[#23864f] hover:bg-[#1c6d41] text-white sm:min-h-9 sm:self-center">
          <Link href={href}>
            {cta}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}
