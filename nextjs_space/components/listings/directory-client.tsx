'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { CoachTour, emitCoachEvent } from '@/components/coach-tour';
import { ToolHeader } from '@/components/tool-header';
import { Segmented } from '@/components/advanced/preview-kit';
import { SmartRotationClient } from '@/components/advanced/smart-rotation-client';
import { GetFoundOnGoogleClient } from '@/components/get-found-on-google-client';
import { FeatureGate } from '@/components/feature-gate';
import { cn } from '@/lib/utils';
import { refreshJourney, useFeatureAccess } from '@/hooks/use-feature-access';
import {
  ListChecks,
  Lock,
  ShieldCheck,
  Globe,
  Crown,
  Share2,
  ArrowRight,
  Sparkles,
  ExternalLink,
  Check,
  Clock,
  ChevronLeft,
  Shuffle,
} from 'lucide-react';
import { FREE_PREMIUM_SLUGS, type DirectoryTier } from '@/lib/listings/directory-channels';
import { memberListingStage } from '@/lib/listings/submission-packet';

interface Channel {
  slug: string;
  name: string;
  category: string;
  tier: DirectoryTier;
  description: string;
  priceNote?: string;
  visible: boolean;
  domain?: string;
  status?: string | null;
  missingInformation?: string[];
  progressLabel?: string;
  profileUrl?: string | null;
  markedLiveAt?: string | null;
  lastAuditAt?: string | null;
  requestedAt?: string | null;
  teamUpdate?: string | null;
  history?: HistoryEvent[];
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  napScore?: number | null;
  lastAuditFound?: boolean | null;
  visits30d?: number;
  completeness?: { percent: number; missing: string[] } | null;
  accountEmail?: string | null;
  accountModel?: 'email' | 'agency_transfer' | 'self_serve';
  handedOver?: boolean;
  handedOverAt?: string | null;
  handoverReadyAt?: string | null;
}

interface HistoryEvent {
  id: string;
  kind: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorType: string;
  note: string | null;
  createdAt: string;
}

const HISTORY_STATUS_LABEL: Record<string, string> = {
  assist_requested: 'Request received',
  assist_in_progress: 'Our team is preparing your listing',
  submitted: 'Submitted to the directory',
  needs_np_action: 'We need a quick detail from you',
  live: 'Listing is live',
  not_started: 'Request closed',
  requested: 'Request received',
  in_progress: 'Listing preparation started',
};

function describeHistory(e: HistoryEvent): string {
  if (e.kind === 'requested') return e.actorType === 'np' ? 'You asked our team to handle this listing' : 'Our team queued this listing';
  if (e.kind === 'cancelled') return 'Request withdrawn';
  if (e.kind === 'np_update') return 'Update from our team';
  if (e.kind === 'live_url') return 'Profile link added';
  if (e.kind === 'live') return 'Listing is live';
  if (e.kind === 'status' && e.toStatus) return HISTORY_STATUS_LABEL[e.toStatus] || e.toStatus.replace(/_/g, ' ');
  return e.kind.replace(/_/g, ' ');
}

/** Member-facing history of a request: what our team did and when. Internal rep notes are never included. */
function ListingHistory({ events }: { events: HistoryEvent[] }) {
  const [open, setOpen] = useState(false);
  if (!events.length) return null;
  const shown = open ? events : events.slice(0, 3);
  return (
    <div className="mt-2 rounded-lg border border-black/5 bg-white/80 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#181e25]/50">History</span>
        {events.length > 3 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="min-h-[32px] px-1 text-xs font-medium text-[#23864f] underline-offset-2 hover:underline"
          >
            {open ? 'Show less' : `Show all ${events.length}`}
          </button>
        )}
      </div>
      <ol className="mt-1.5 space-y-2 border-l border-black/10 pl-3">
        {shown.map((e) => (
          <li key={e.id} className="relative text-xs">
            <span
              className={cn(
                'absolute -left-[17px] top-1 h-2 w-2 rounded-full border-2 border-white',
                e.actorType === 'np' ? 'bg-amber-400' : e.toStatus === 'live' || e.kind === 'live' ? 'bg-emerald-500' : 'bg-[#23864f]',
              )}
            />
            <div className="font-medium text-[#181e25]">{describeHistory(e)}</div>
            {e.note && (e.kind === 'np_update' || e.kind === 'requested') && (
              <p className="mt-0.5 whitespace-pre-wrap text-[#181e25]/70">{e.note}</p>
            )}
            <div className="mt-0.5 text-[11px] text-[#181e25]/45">{fmtDate(e.createdAt)}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Collapses the ops-queue status into the 3 steps an NP actually cares about.
function stepIndex(status?: string | null): 0 | 1 | 2 {
  if (status === 'live') return 2;
  if (status === 'submitted') return 1;
  return 0;
}

function fmtDate(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

const STEP_LABELS = ['Queued', 'Submitted', 'Live'] as const;

// Compact always-visible status pill (works on touch / at-a-glance); the full
// pipeline is revealed on hover.
function StatusChip({ channel, className }: { channel: Channel; className?: string }) {
  const idx = stepIndex(channel.status);
  const label = memberListingStage(channel.status, channel.missingInformation);
  const cls =
    idx === 2
      ? 'bg-green-100 text-green-700'
      : idx === 1
        ? 'bg-amber-100 text-amber-700'
        : 'bg-[#e3f4ea] text-[#23864f]';
  const Icon = idx === 2 ? ShieldCheck : Clock;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        cls,
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

// "What happens next" pipeline shown on every opted-in card.
function ListingProgress({ channel, compactMobile = false }: { channel: Channel; compactMobile?: boolean }) {
  const idx = stepIndex(channel.status);
  const live = idx === 2;
  // "Verified live" is only claimed when an automated or staff check actually saw the page.
  const checkedLive = Boolean(channel.verifiedAt) && channel.lastAuditFound !== false;
  const verified = checkedLive ? fmtDate(channel.verifiedAt) : fmtDate(channel.markedLiveAt);
  const visits = channel.visits30d ?? 0;
  const requested = fmtDate(channel.requestedAt);

  return (
    <div className={cn('mt-3 rounded-xl border border-[#23864f]/15 bg-white/70 p-3', compactMobile && 'max-sm:mt-0 max-sm:p-2.5')}>
      <ol className="flex items-center gap-1.5" aria-label="Listing progress">
        {STEP_LABELS.map((label, i) => {
          const done = i < idx || live;
          const current = i === idx && !live;
          return (
            <li key={label} className={cn('flex min-w-0 flex-1 items-center gap-1.5', compactMobile && 'max-sm:flex-col max-sm:gap-1')}>
              <span
                className={cn(
                  'grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-bold',
                  done && 'bg-[#23864f] text-white',
                  current && 'border-2 border-[#23864f] bg-white text-[#23864f]',
                  !done && !current && 'border border-black/15 bg-white text-[#181e25]/40',
                )}
                aria-current={current ? 'step' : undefined}
              >
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              <span
                className={cn(
                  'truncate text-xs font-medium',
                  done || current ? 'text-[#181e25]' : 'text-[#181e25]/45',
                )}
              >
                {label}
              </span>
              {i < STEP_LABELS.length - 1 && (
                <span
                  className={cn(
                    'h-px min-w-2 flex-1',
                    compactMobile && 'max-sm:hidden',
                    i < idx ? 'bg-[#23864f]' : 'bg-black/10',
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        {live ? (
          <>
            <span className="inline-flex items-center gap-1 text-[#181e25]/65">
              <ShieldCheck className="h-3.5 w-3.5 text-[#23864f]" />
              {checkedLive
                ? `Verified live${verified ? ` · ${verified}` : ''}`
                : verified
                  ? `Marked live by our team · ${verified}`
                  : 'Marked live by our team'}
              {visits > 0 && (
                <span className="text-[#181e25]/50">
                  {' '}· sent {visits} {visits === 1 ? 'visit' : 'visits'} this month
                </span>
              )}
            </span>
            {channel.profileUrl && (
              <a
                href={channel.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-[#23864f] hover:text-[#1c6d41]"
              >
                View listing <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1 text-[#181e25]/65">
              <Clock className="h-3.5 w-3.5 text-[#23864f]" />
              {memberListingStage(channel.status, channel.missingInformation) === 'Needs information'
                ? 'Please complete the missing details below'
                : idx === 0 ? 'Our team will review your profile and submit it manually'
                  : 'Submitted — awaiting directory approval'}
            </span>
            <span className="text-[#181e25]/50">
              {requested ? `Requested ${requested} · ` : ''}Approval timing depends on the directory
            </span>
          </>
        )}
      </div>
      {!live && !!channel.missingInformation?.length && (
        <div className="mt-2 text-xs text-amber-900">
          Missing: {channel.missingInformation.join(', ')}.{' '}
          <Link href="/practice-info" className="font-semibold underline">Update Practice Information</Link>
        </div>
      )}
      {channel.teamUpdate && !live && (
        <div className="mt-2 rounded-lg bg-[#f6f3ee] px-3 py-2 text-xs text-[#181e25]/80">
          <span className="font-semibold uppercase tracking-wider text-[#181e25]/50">From our team</span>
          <p className="mt-0.5 whitespace-pre-wrap">{channel.teamUpdate}</p>
        </div>
      )}
      {!live && channel.history && channel.history.length > 0 && <ListingHistory events={channel.history} />}
      <AccountOwnership channel={channel} />
    </div>
  );
}

/** Shows the member which account their listing was registered under, that it stays in their name,
 *  and the secure-handover state. For agency-managed directories (GBP/Apple/Bing) we never register
 *  a password on the member's behalf, so we explain the transfer model instead. */
function AccountOwnership({ channel }: { channel: Channel }) {
  const model = channel.accountModel ?? 'email';
  const handedOn = fmtDate(channel.handedOverAt);

  if (channel.handedOver) {
    return (
      <div className="mt-2 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
        <div>
          <span className="font-semibold">This account is now fully yours{handedOn ? ` · handed over ${handedOn}` : ''}.</span>
          {channel.accountEmail && (
            <span className="block text-emerald-900/80">Registered under {channel.accountEmail}. You hold the login and password.</span>
          )}
        </div>
      </div>
    );
  }

  if (model === 'agency_transfer') {
    return (
      <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#23864f]/15 bg-[#f6f3ee] px-3 py-2 text-xs text-[#181e25]/80">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#23864f]" />
        <div>
          <span className="font-semibold text-[#181e25]">Managed in your name.</span>{' '}
          Our team maintains this listing through our partner access. The profile always belongs to your practice, and we transfer primary ownership to you on request.
        </div>
      </div>
    );
  }

  if (!channel.accountEmail) return null;

  return (
    <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#23864f]/15 bg-[#f6f3ee] px-3 py-2 text-xs text-[#181e25]/80">
      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#23864f]" />
      <div>
        <span className="font-semibold text-[#181e25]">Designated registration email</span>: {' '}
        <span className="font-medium text-[#181e25]">{channel.accountEmail}</span> — managed by NP Sprout. This account is always yours.
        {channel.handoverReadyAt ? (
          <span className="mt-1 block font-medium text-[#23864f]">Ready to hand the login over to you — we'll email you a secure one-time link.</span>
        ) : (
          <span className="mt-1 block text-[#181e25]/55">We'll offer you the login once the listing is live and verified.</span>
        )}
      </div>
    </div>
  );
}

// Renders a listing's real brand logo, sourced from a logo service at runtime,
// with graceful fallback: Clearbit logo -> Google favicon -> letter monogram.
function ChannelLogo({ name, domain, compact }: { name: string; domain?: string; compact?: boolean }) {
  const sources = domain
    ? [
        `https://logo.clearbit.com/${domain}`,
        `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
      ]
    : [];
  const [stage, setStage] = useState(0);
  const showMonogram = sources.length === 0 || stage >= sources.length;

  return (
    <div className={cn('grid shrink-0 place-items-center overflow-hidden rounded-xl border border-black/5 bg-white', compact ? 'h-9 w-9' : 'h-11 w-11')}>
      {showMonogram ? (
        <span className={cn('grid h-full w-full place-items-center bg-[#e3f4ea] font-bold text-[#23864f]', compact ? 'text-xs' : 'text-sm')}>
          {name.charAt(0).toUpperCase()}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={sources[stage]}
          alt={`${name} logo`}
          className={cn('object-contain', compact ? 'h-6 w-6' : 'h-8 w-8')}
          loading="lazy"
          onError={() => setStage((s) => s + 1)}
        />
      )}
    </div>
  );
}

interface DirectoryState {
  plan: 'free' | 'starter' | 'pro';
  isAdmin?: boolean;
  isPaid: boolean;
  freeCap: number;
  freeEnabled: number;
  channels: Channel[];
}

const SECTION_META: Record<
  DirectoryTier,
  { title: string; blurb: string; icon: typeof Globe; accent: string }
> = {
  free: {
    title: 'Free tier',
    blurb: 'Standard listings managed and verified by our team.',
    icon: Globe,
    accent: 'text-[#23864f]',
  },
  paid: {
    title: 'Paid options',
    blurb: "High-intent networks where patients actively search for care. Prices shown are each directory's own listing fee (approximate — they set their own rates).",
    icon: Crown,
    accent: 'text-[#23864f]',
  },
  social: {
    title: 'Social media',
    blurb: 'Grow your presence on the platforms patients already use.',
    icon: Share2,
    accent: 'text-[#23864f]',
  },
};

// A floating, zoom-in status bubble rendered in a portal so it is never clipped
// by the card's boundaries. Positioned above the card (or below when there is no
// room), with a little caret pointing back to it.
function StatusBubble({
  channel,
  rect,
  onEnter,
  onLeave,
}: {
  channel: Channel;
  rect: DOMRect;
  onEnter: () => void;
  onLeave: () => void;
}) {
  const WIDTH = 320;
  const margin = 8;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const centerX = rect.left + rect.width / 2;
  const left = Math.min(Math.max(margin, centerX - WIDTH / 2), vw - WIDTH - margin);
  // Prefer placing above the card; drop below if there isn't enough headroom.
  const placeBelow = rect.top < 240;
  const arrowLeft = Math.min(Math.max(16, centerX - left), WIDTH - 16);

  const style: CSSProperties = placeBelow
    ? { position: 'fixed', top: rect.bottom + 10, left, width: WIDTH, zIndex: 60 }
    : { position: 'fixed', bottom: vh - rect.top + 10, left, width: WIDTH, zIndex: 60 };

  return (
    <div style={style} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        style={{ transformOrigin: placeBelow ? 'top center' : 'bottom center' }}
        className="relative rounded-2xl border border-[#23864f]/25 bg-white p-3 shadow-xl shadow-[#14362a]/20"
      >
        <div className="flex items-center gap-2">
          <ChannelLogo name={channel.name} domain={channel.domain} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[#181e25]">{channel.name}</div>
            <div className="mt-0.5">
              <StatusChip channel={channel} />
            </div>
          </div>
        </div>
        <ListingProgress channel={channel} />
        {/* caret */}
        <span
          className={cn(
            'absolute h-3 w-3 rotate-45 border-[#23864f]/25 bg-white',
            placeBelow
              ? '-top-1.5 border-l border-t'
              : '-bottom-1.5 border-b border-r',
          )}
          style={{ left: arrowLeft - 6 }}
        />
      </motion.div>
    </div>
  );
}

// "Get Found on Google" lives inside Directory Listings: a tappable card that
// opens the Google Business Profile setup in place.
function GoogleSetupCard({ locked, onOpen }: { locked: boolean; onOpen: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      data-coach="dl-google-card"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      aria-label={locked ? 'Get Found on Google (locked until your first listing request)' : 'Open Get Found on Google setup'}
      className={cn(
        'group relative flex w-full items-center justify-between gap-3 rounded-xl border border-[#23864f]/25 bg-gradient-to-br from-white to-[#e3f4ea]/70 px-3 py-2.5 text-left transition-colors hover:border-[#23864f]/45 hover:bg-[#e3f4ea]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f] motion-reduce:transition-none',
        locked && 'opacity-80',
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <ChannelLogo name="Google" domain="google.com" compact />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-semibold leading-tight text-[#181e25]">Get Found on Google</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">Free</span>
          </span>
          <span className="mt-0.5 block text-xs font-medium text-[#181e25]/55">Google Search &amp; Maps</span>
        </span>
      </span>
      <span className="shrink-0">
        {locked ? (
          <Lock className="h-5 w-5 text-[#181e25]/30" />
        ) : (
          <ArrowRight className="h-5 w-5 text-[#23864f] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        )}
      </span>
    </motion.button>
  );
}

// One directory card. Tapping anywhere on the card toggles the request (the
// switch stays as the accessible control). On desktop, hovering reveals a
// zoom-in status popover in a portal (never clipped); on touch/mobile the
// pipeline stays inline.
function DirectoryCard({
  c,
  locked,
  disabled,
  disabledByCap,
  onToggle,
  onBlocked,
  coachId,
}: {
  c: Channel;
  locked: boolean;
  disabled: boolean;
  disabledByCap: boolean;
  onToggle: (channel: Channel, next: boolean) => void;
  onBlocked: (reason: 'locked' | 'cap') => void;
  coachId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openPop = useCallback(() => {
    if (!c.visible || window.matchMedia('(max-width: 639px)').matches) return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (cardRef.current) setRect(cardRef.current.getBoundingClientRect());
    setOpen(true);
  }, [c.visible]);

  const scheduleClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 100);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  // Whole-row tap target toggles the request. The switch, links and buttons keep
  // their own clicks via the closest() guard below.
  const handleCardClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target || !cardRef.current?.contains(target)) return;
    if (target.closest('a,button,summary,details,input,label,[data-no-card-toggle]')) return;
    if (locked) return onBlocked('locked');
    if (disabledByCap) return onBlocked('cap');
    if (disabled) return;
    onToggle(c, !c.visible);
  };

  return (
    <motion.div
      ref={cardRef}
      data-coach={coachId}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      onMouseEnter={openPop}
      onMouseLeave={scheduleClose}
      onClick={handleCardClick}
      className={cn(
        'group relative flex flex-wrap cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]',
        c.visible
          ? 'border-[#23864f]/40 bg-[#e3f4ea]/50 hover:bg-[#e3f4ea]/70'
          : 'border-black/5 bg-white hover:border-[#23864f]/30 hover:bg-[#e3f4ea]/20',
        (locked || disabledByCap) && 'opacity-70',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ChannelLogo name={c.name} domain={c.domain} compact />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h4 className="truncate text-sm font-semibold leading-tight text-[#181e25]">{c.name}</h4>
            {c.visible && <StatusChip channel={c} />}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
            <span className="font-medium text-[#181e25]/55">{c.category}</span>
            {c.priceNote && (
              FREE_PREMIUM_SLUGS.includes(c.slug) ? (
                <span className="font-medium text-[#23864f]">
                  · Normally {c.priceNote} — free on your plan
                </span>
              ) : (
                <span className="font-medium text-[#181e25]/55">· {c.priceNote}</span>
              )
            )}
            {disabledByCap && (
              <span className="font-medium text-[#23864f]">· Free limit reached — upgrade to add more</span>
            )}
          </div>
        </div>
      </div>
      <div data-no-card-toggle className="relative z-10 shrink-0">
        {locked ? (
          <Lock className="h-5 w-5 text-[#181e25]/30" />
        ) : (
          <Switch
            checked={c.visible}
            disabled={disabled}
            onCheckedChange={(v) => onToggle(c, v)}
            aria-label={`List me on ${c.name}`}
            className="relative after:absolute after:-inset-2.5 after:content-['']"
          />
        )}
      </div>

      {c.visible && <div data-no-card-toggle className="w-full sm:hidden"><ListingProgress channel={c} compactMobile /></div>}
      {typeof document !== 'undefined' &&
        (createPortal(
          (
            <AnimatePresence>
              {open && rect && c.visible && (
                <StatusBubble
                  channel={c}
                  rect={rect}
                  onEnter={openPop}
                  onLeave={scheduleClose}
                />
              )}
            </AnimatePresence>
          ) as unknown as Parameters<typeof createPortal>[0],
          document.body,
        ) as unknown as ReactNode)}
    </motion.div>
  );
}

type DirectoryView = 'directories' | 'rotation' | 'google';

function viewFromTab(tab: string | null | undefined): DirectoryView {
  return tab === 'rotation' ? 'rotation' : tab === 'google' ? 'google' : 'directories';
}

// Smart Rotation is a Pro feature. Free/Starter members see this upgrade screen on the
// rotation tab instead of the live tool.
function RotationUpsell() {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl bg-gradient-to-br from-[#e3f4ea] to-white p-6 shadow-sm ring-1 ring-black/5 sm:p-8">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#23864f] text-white">
            <Shuffle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#181e25]">Smart Rotation</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#23864f]/10 px-2 py-0.5 text-xs font-semibold text-[#23864f]"><Crown className="h-3 w-3" aria-hidden="true" /> Pro</span>
            </div>
            <p className="mt-1 text-sm text-[#181e25]/75">
              Smart Rotation moves your directory listing areas toward the ZIP codes where patients are searching and few NPs are listed — one tested change per cycle, with your real results deciding what stays.
            </p>
          </div>
        </div>
        <ul className="mt-5 space-y-2 text-sm text-[#181e25]/80">
          <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />Finds high-demand, low-competition ZIP codes from live directory data</li>
          <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />Tests one new area per cycle and tracks real views, clicks and inquiries</li>
          <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />Tells you plainly whether to keep the change or revert — your call</li>
        </ul>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link href="/pricing" className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#23864f] px-5 text-sm font-semibold text-white hover:bg-[#1c6d41]">
            <Crown className="h-4 w-4" aria-hidden="true" /> Upgrade to Pro <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/pricing" className="text-sm font-medium text-[#23864f] underline-offset-4 hover:underline">See plans and pricing</Link>
        </div>
      </div>
    </div>
  );
}

export function DirectoryClient() {
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get('tab') ?? null;
  const { isJourneyLocked } = useFeatureAccess();
  const googleLocked = isJourneyLocked('google-visibility');
  const [state, setState] = useState<DirectoryState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [view, setView] = useState<DirectoryView>(() => viewFromTab(tabParam));
  const pushedGoogle = useRef(false);
  const mutationVersion = useRef(0);
  const activeMutations = useRef(new Set<string>());

  // Smart Rotation and Get Found on Google open from ?tab=rotation / ?tab=google
  // (the old /get-found-on-google route redirects here with ?tab=google).
  useEffect(() => {
    setView(viewFromTab(tabParam));
    if (tabParam !== 'google') pushedGoogle.current = false;
  }, [tabParam]);

  const changeView = (v: DirectoryView) => {
    setView(v);
    const url = new URL(window.location.href);
    if (v === 'directories') url.searchParams.delete('tab');
    else url.searchParams.set('tab', v);
    // Opening Google adds a history entry so the phone/browser Back button returns to the list.
    if (v === 'google') {
      pushedGoogle.current = true;
      window.history.pushState(null, '', url.pathname + url.search + url.hash);
    } else window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    window.scrollTo({ top: 0 });
  };

  const openGoogle = () => {
    if (googleLocked) {
      toast.info('Get Found on Google unlocks after your first listing request. Tap any directory card to request one.');
      return;
    }
    changeView('google');
  };

  const backToDirectories = () => {
    if (pushedGoogle.current) {
      pushedGoogle.current = false;
      setView('directories');
      window.history.back();
      return;
    }
    changeView('directories');
  };

  const onBlocked = (reason: 'locked' | 'cap') => {
    if (!state) return;
    toast.error(
      reason === 'cap'
        ? `Free plans can manage up to ${state.freeCap} free listings. Upgrade for unlimited.`
        : 'Premium directories are available on paid plans.',
      { action: { label: 'Upgrade', onClick: () => (window.location.href = '/settings?tab=subscription') } },
    );
  };

  const load = async (silent = false) => {
    if (silent && activeMutations.current.size) return;
    const version = mutationVersion.current;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/directory', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load');
      const data = (await res.json()) as DirectoryState;
      if (version === mutationVersion.current && !activeMutations.current.size) setState(data);
    } catch (e) {
      console.error('[directory] load failed', e);
      setError('We could not load your directories. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(true); };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);

  const groups = useMemo(() => {
    const g: Record<DirectoryTier, Channel[]> = { free: [], paid: [], social: [] };
    if (state) for (const c of state.channels) if (!FREE_PREMIUM_SLUGS.includes(c.slug)) g[c.tier].push(c);
    return g;
  }, [state]);

  // "Premium listings for free" — premium directories included on every plan, shown first.
  const featured = useMemo(
    () =>
      state
        ? FREE_PREMIUM_SLUGS.map((s) => state.channels.find((c) => c.slug === s)).filter((c): c is Channel => Boolean(c))
        : [],
    [state],
  );

  const setChannelVisible = (
    slug: string,
    visible: boolean,
    extra: Partial<Channel> = {},
  ) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            channels: prev.channels.map((c) =>
              c.slug === slug ? { ...c, visible, ...extra } : c,
            ),
            freeEnabled: prev.channels
              .map((c) => (c.slug === slug ? { ...c, visible } : c))
              .filter((c) => c.tier === 'free' && c.visible).length,
          }
        : prev,
    );
  };

  const toggle = async (channel: Channel, next: boolean) => {
    if (!state || activeMutations.current.has(channel.slug)) return;
    activeMutations.current.add(channel.slug);
    mutationVersion.current += 1;
    const prevVisible = channel.visible;
    // optimistic
    setChannelVisible(channel.slug, next);
    setPending((p) => ({ ...p, [channel.slug]: true }));
    try {
      const res = await fetch('/api/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelSlug: channel.slug, visible: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChannelVisible(channel.slug, prevVisible);
        if (data?.error === 'upgrade' || data?.error === 'cap') {
          toast.error(data.message ?? 'Upgrade required', {
            action: { label: 'Upgrade', onClick: () => (window.location.href = '/settings?tab=subscription') },
          });
        } else if (data?.error === 'paused') {
          toast.error(data.message ?? 'This directory is temporarily unavailable.');
        } else {
          toast.error('Could not update that listing. Please try again.');
        }
        return;
      }
      if (typeof data?.freeEnabled === 'number') {
        setState((prev) => (prev ? { ...prev, freeEnabled: data.freeEnabled } : prev));
      }
      setChannelVisible(channel.slug, next, {
        status: typeof data?.status === 'string' ? data.status : channel.status,
        requestedAt: data?.requestedAt ?? channel.requestedAt,
        missingInformation: data?.missingInformation ?? [],
        progressLabel: data?.progressLabel,
        accountEmail: data?.accountEmail ?? null,
        teamUpdate: data?.teamUpdate ?? null,
      });
      if (next) {
        emitCoachEvent('listing-requested');
        void refreshJourney(0, 'listing'); // setup ladder: first listing request completes stage 3
      }
      if (next) toast.success(`${channel.name}: ${data.progressLabel || 'Queued'} — our team will handle the submission`);
      else
        // A whole-card tap can remove a listing, so removal always offers an Undo.
        toast.success(`Request paused for ${channel.name}. Existing external listings are not removed.`, {
          action: { label: 'Undo', onClick: () => void toggle({ ...channel, visible: false }, true) },
        });
    } catch {
      setChannelVisible(channel.slug, prevVisible);
      toast.error('Could not update that listing. Please try again.');
    } finally {
      activeMutations.current.delete(channel.slug);
      setPending((p) => ({ ...p, [channel.slug]: false }));
    }
  };

  const capReached = state ? !state.isPaid && state.freeEnabled >= state.freeCap : false;

  // First directory the member can still request — anchor for the "Guide me" walkthrough.
  const firstRequestableSlug = useMemo(() => {
    if (!state) return undefined;
    return [
      ...featured,
      ...(['social', 'free', 'paid'] as DirectoryTier[]).flatMap((t) => groups[t]),
    ].find((c) => !c.visible)?.slug;
  }, [state, groups, featured]);

  const renderTierSection = (tier: DirectoryTier) => {
    if (!state) return null;
    const meta = SECTION_META[tier];
    const SectionIcon = meta.icon;
    const channels = groups[tier];
    if (channels.length === 0) return null;
    return (
      <section key={tier} className="space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e3f4ea]">
            <SectionIcon className={cn('h-5 w-5', meta.accent)} />
          </span>
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#181e25]">
              {meta.title}
              <span className="rounded-full bg-[#e3f4ea] px-2 py-0.5 text-xs font-medium text-[#23864f]">
                {channels.length}
              </span>
            </h3>
            <p className="text-xs text-[#181e25]/55">{meta.blurb}</p>
          </div>
        </div>
        <div className="grid gap-2 lg:grid-cols-2">
          {channels.map((c) => {
            const disabledByCap =
              tier === 'free' && !state.isPaid && !c.visible && capReached;
            const disabled = disabledByCap || !!pending[c.slug];
            return (
              <DirectoryCard
                key={c.slug}
                c={c}
                locked={false}
                disabled={disabled}
                disabledByCap={disabledByCap}
                onToggle={toggle}
                onBlocked={onBlocked}
                coachId={c.slug === firstRequestableSlug ? 'dl-first-switch' : undefined}
              />
            );
          })}
        </div>
      </section>
    );
  };

  if (view === 'google') {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-4 px-4 pb-16 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            onClick={backToDirectories}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#23864f] transition-colors hover:bg-[#e3f4ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            Back to Directory Listings
          </button>
          <span className="text-xs text-[#181e25]/50">Directory Listings · Premium listings for free</span>
        </div>
        <FeatureGate feature="google-visibility">
          <GetFoundOnGoogleClient />
        </FeatureGate>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-16 sm:px-6">
      <CoachTour tourId="listings-first-request" />
      <CoachTour tourId="listings-smart-rotation" />

      <ToolHeader
        title="Directory Listings"
        description="Turn a directory on to request help. We prepare your saved profile for our team to review and submit manually. Track missing information, submission, and confirmed live listings here."
        icon={ListChecks}
        tourId={view === 'rotation' ? 'smart-rotation' : 'listings'}
        guideId={view === 'rotation' ? 'listings-smart-rotation' : 'listings-first-request'}
        guideLabel={view === 'rotation' ? 'Guide me: set up rotation' : 'Guide me: request my first listing'}
        whyItMatters={
          view === 'rotation'
            ? {
                title: 'Why Smart Rotation',
                body: 'Most patients search locally, so where you appear decides who finds you. Smart Rotation keeps testing new nearby areas on Psychology Today and keeps only the ones that bring real inquiries — so you reach more patients without moving your practice.',
              }
            : {
                title: 'Why directory listings matter',
                body: 'Most patients find a provider by searching online or browsing a directory. Every listing is another place you show up — more directories mean more ways to be found. We write and submit each profile for you, and every account stays in your name.',
              }
        }
        learnHref="/learning"
      />

      <Segmented
        label="Directory Listings sections"
        value={view}
        onChange={changeView}
        options={[
          { value: 'directories', label: <><ListChecks className="h-4 w-4" aria-hidden="true" />Directories</> },
          { value: 'rotation', label: <><Shuffle className="h-4 w-4" aria-hidden="true" />Smart Rotation</>, coach: 'dl-tab-rotation' },
        ]}
      />

      {view === 'rotation' ? (
        state == null ? (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        ) : state.plan === 'pro' || state.isAdmin ? (
          <SmartRotationClient />
        ) : (
          <RotationUpsell />
        )
      ) : (
      <>
      {/* Free-plan allowance — one slim strip instead of a second hero banner */}
      {state && !state.isPaid && (
        <div className="flex flex-col gap-3 rounded-2xl bg-[#e3f4ea] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2 text-sm font-medium text-[#14362a]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#23864f]" />
            Get found by more patients — your plan includes {state.freeCap} free listings.
          </div>
          <div className="flex items-center gap-3">
            <div
              className="h-2 w-28 overflow-hidden rounded-full bg-white"
              role="progressbar"
              aria-label="Free listings used"
              aria-valuemin={0}
              aria-valuemax={state.freeCap}
              aria-valuenow={state.freeEnabled}
            >
              <div
                className="h-full rounded-full bg-[#23864f] transition-all"
                style={{ width: `${Math.min(100, Math.round((state.freeEnabled / Math.max(1, state.freeCap)) * 100))}%` }}
              />
            </div>
            <span className="text-sm font-semibold tabular-nums text-[#14362a]">
              {state.freeEnabled}/{state.freeCap} used
            </span>
          </div>
        </div>
      )}

      {loading && (
        <div className="grid gap-2 lg:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}{' '}
          <button className="ml-2 underline" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {state && !loading && (
        <div className="space-y-8">
          {renderTierSection('free')}

          <section className="space-y-3" data-coach="dl-premium-free">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e3f4ea]">
                <Crown className="h-5 w-5 text-[#23864f]" />
              </span>
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-[#181e25]">
                  Free with paid option
                  <span className="rounded-full bg-[#e3f4ea] px-2 py-0.5 text-xs font-medium text-[#23864f]">
                    {featured.length + 1}
                  </span>
                </h3>
                <p className="text-xs text-[#181e25]/55">
                  Premium listings included free on every plan{!state.isPaid ? ' — they don’t use your free listing allowance' : ''}, with optional paid upgrades.
                </p>
              </div>
            </div>
            <div className="grid gap-2 lg:grid-cols-2">
              <GoogleSetupCard locked={googleLocked} onOpen={openGoogle} />
              {featured.map((c) => (
                <DirectoryCard
                  key={c.slug}
                  c={c}
                  locked={false}
                  disabled={!!pending[c.slug]}
                  disabledByCap={false}
                  onToggle={toggle}
                  onBlocked={onBlocked}
                  coachId={c.slug === firstRequestableSlug ? 'dl-first-switch' : undefined}
                />
              ))}
            </div>
          </section>

          {renderTierSection('paid')}
          {renderTierSection('social')}
        </div>
      )}
      </>
      )}
    </div>
  );
}
