'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Check, Loader2, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { refreshJourney } from '@/hooks/use-feature-access';
import { useHomeData } from '@/hooks/use-home-data';
import { FREE_PREMIUM_SLUGS } from '@/lib/listings/directory-channels';

interface Channel {
  slug: string;
  name: string;
  category: string;
  tier: 'free' | 'paid' | 'social';
  description: string;
  visible: boolean;
}

interface DirectoryState {
  isPaid: boolean;
  channels: Channel[];
}

/** The usual first directories for a PMHNP, in order. Google is excluded: it has its own setup flow. */
const RECOMMENDED = ['psychology-today', 'healthgrades', 'webmd', 'therapyden', 'doctor-com', 'vitals'];
const EXCLUDED = ['google', 'google-maps'];
const MAX_OPTIONS = 5;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Listings this setup step needs in total. */
  target: number;
  /** Listings already requested toward the step. */
  current: number;
}

/**
 * Focused, in-place request for the Home setup step: the usual first
 * directories are pre-selected and one button sends them to the team.
 * The full Directory Listings workspace stays one link away.
 */
export function ListingQuickRequest({ open, onOpenChange, target, current }: Props) {
  const home = useHomeData();
  const [state, setState] = useState<DirectoryState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const needed = Math.max(1, target - current);

  const options = useMemo(() => {
    if (!state) return [];
    const requestable = state.channels.filter(
      (c) =>
        !c.visible &&
        !EXCLUDED.includes(c.slug) &&
        c.tier !== 'social',
    );
    const rank = (c: Channel) => {
      const i = RECOMMENDED.indexOf(c.slug);
      return i === -1 ? RECOMMENDED.length : i;
    };
    return [...requestable].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_OPTIONS);
  }, [state]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch('/api/directory', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Directory load failed (${res.status})`);
        return (await res.json()) as DirectoryState;
      })
      .then((data) => {
        if (!cancelled) setState(data);
      })
      .catch((err) => {
        console.error('[listing-quick-request] load', err);
        if (!cancelled) setError('We could not load the directories. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Pre-select just enough of the recommended directories to finish the step.
  useEffect(() => {
    setSelected(options.slice(0, needed).map((c) => c.slug));
  }, [options, needed]);

  const toggle = (slug: string) =>
    setSelected((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));

  const submit = async () => {
    if (!selected.length || submitting) return;
    setSubmitting(true);
    const names = (slugs: string[]) =>
      slugs.map((s) => options.find((c) => c.slug === s)?.name ?? s).join(', ');
    const done: string[] = [];
    const failed: string[] = [];
    for (const slug of selected) {
      try {
        const res = await fetch('/api/directory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channelSlug: slug, visible: true }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          console.error('[listing-quick-request] request failed', slug, res.status, data);
          failed.push(slug);
        } else done.push(slug);
      } catch (err) {
        console.error('[listing-quick-request] request error', slug, err);
        failed.push(slug);
      }
    }
    setSubmitting(false);
    if (done.length) {
      toast.success(`Requested ${names(done)} — we submit within 1 business day.`);
      void refreshJourney(0, 'listing'); // setup ladder: first listing request completes stage 3
      void home.refresh();
    }
    if (failed.length) {
      toast.error(`Could not request ${names(failed)}. Try again or pick another directory.`);
      setState((prev) =>
        prev ? { ...prev, channels: prev.channels.map((c) => (done.includes(c.slug) ? { ...c, visible: true } : c)) } : prev,
      );
      return;
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-md" data-testid="listing-quick-request">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {target > 1 ? `Request ${target} directory listings` : 'Request your first directory listing'}
          </DialogTitle>
          <DialogDescription>
            {needed > 1 ? `We picked the usual first ${needed} for you.` : 'We picked the usual first one for you.'} We write and submit your profile within 1 business day — nothing else to fill in.
          </DialogDescription>
        </DialogHeader>

        {current > 0 && (
          <p className="rounded-lg bg-[#e3f4ea] px-3 py-2 text-sm font-medium text-[#14362a]">
            {current} of {target} already requested — {needed} to go.
          </p>
        )}

        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading directories…
          </div>
        )}

        {error && !loading && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

        {!loading && !error && state && options.length === 0 && (
          <p className="text-sm text-muted-foreground">
            You have requested every directory available on your plan. Track them in Directory Listings.
          </p>
        )}

        {!loading && options.length > 0 && (
          <ul className="space-y-2" aria-label="Directories to request">
            {options.map((c) => {
              const on = selected.includes(c.slug);
              return (
                <li key={c.slug}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(c.slug)}
                    disabled={submitting}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left ring-1 transition',
                      on ? 'bg-[#23864f]/[0.06] ring-[#23864f]' : 'bg-white ring-border hover:ring-[#23864f]/50',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                        on ? 'border-[#23864f] bg-[#23864f] text-white' : 'border-[#181e25]/25',
                      )}
                      aria-hidden
                    >
                      {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#181e25]">{c.name}</span>
                      <span className="block truncate text-xs text-[#181e25]/60">{c.description || c.category}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/listings"
            onClick={() => onOpenChange(false)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 text-sm font-medium text-[#23864f] hover:text-[#1c6d41]"
          >
            See all directories <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
          <Button
            type="button"
            onClick={submit}
            disabled={!selected.length || submitting || loading}
            className="min-h-[44px]"
            data-testid="listing-quick-request-submit"
          >
            {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {selected.length > 1 ? `Request ${selected.length} listings` : 'Request listing'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default ListingQuickRequest;
