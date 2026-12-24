'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GoogleReadinessJourney } from '@/components/google-readiness-journey';
import { MapPin, X, ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';

const NAVY = '#23864f';

// Short, tool-specific hooks so the card feels relevant wherever it appears.
const CONTEXT_COPY: Record<string, { title: string; blurb: string }> = {
  reviews: {
    title: 'Before you collect reviews — is Google set up right?',
    blurb:
      'Google reviews only work once your Business Profile is live and verified. Many home-office practices think they can’t do this. You can. Answer 4 quick questions and we’ll build your plan.',
  },
  website: {
    title: 'Want this website to help you get found on Google?',
    blurb:
      'A website works best alongside a Google Business Profile. Not sure if yours is set up right — or how to do it from a home office? Take the 4-question check.',
  },
  gbp: {
    title: 'New to Google Business Profile? Start here.',
    blurb:
      'Posting to Google only helps once your profile is live and verified. If you run a home office and think you can’t, this quick check clears it up.',
  },
  default: {
    title: 'Is your Google Business Profile set up right?',
    blurb:
      'Answer 4 quick questions and we’ll build a plain-English plan tailored to your practice — including how to stay private if you work from home.',
  },
};

interface Props {
  context?: 'reviews' | 'website' | 'gbp' | 'default';
  className?: string;
}

export function GoogleReadinessGate({ context = 'default', className }: Props) {
  const { data: session } = useSession() || {};
  const [loading, setLoading] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(false);
  const [recTitle, setRecTitle] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/google-readiness');
      if (!res.ok) { setLoading(false); return; }
      const data = await res.json();
      setCompleted(!!data?.readiness?.completed);
      setDismissed(!!data?.readiness?.dismissed);
      setRecTitle(data?.recommendation?.title || null);
    } catch {
      /* fail silent — never block the tool */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.user) load();
    else setLoading(false);
  }, [session, load]);

  const dismiss = useCallback(async () => {
    setDismissed(true);
    try {
      await fetch('/api/google-readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss' }),
      });
    } catch { /* ignore */ }
  }, []);

  if (loading || !session?.user) return null;

  const copy = CONTEXT_COPY[context] || CONTEXT_COPY.default;

  // Completed: show a slim "your plan is ready" strip they can revisit. Not dismissible-away since it's tiny.
  if (completed) {
    return (
      <>
        <div className={cn('rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center justify-between gap-3', className)}>
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
            <p className="text-xs text-emerald-900 truncate">
              <span className="font-medium">Your Google plan:</span> {recTitle || 'ready'}
            </p>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="text-[11px] font-medium text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 flex-shrink-0"
          >
            <RefreshCw className="h-3 w-3" /> Redo
          </button>
        </div>
        <GoogleReadinessJourney open={open} onOpenChange={setOpen} onCompleted={() => load()} />
      </>
    );
  }

  // Not completed + dismissed: show nothing (they can still reach it from the hub / nav).
  if (dismissed) return null;

  // The main prompt.
  return (
    <>
      <div className={cn('relative rounded-xl border p-4 sm:p-5', className)} style={{ borderColor: '#23864f', backgroundColor: 'rgba(7,68,105,0.04)' }}>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="absolute top-2.5 right-2.5 text-gray-400 hover:text-gray-600"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3 pr-5">
          <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: NAVY }}>
            <MapPin className="h-4.5 w-4.5 text-white" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-gray-900">{copy.title}</h4>
            <p className="text-xs text-gray-600 mt-1 leading-relaxed">{copy.blurb}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setOpen(true)} className="text-white" style={{ backgroundColor: NAVY }}>
                Take the 4-question check <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
              <button onClick={dismiss} className="text-xs text-gray-500 hover:text-gray-700">
                Not now
              </button>
            </div>
          </div>
        </div>
      </div>
      <GoogleReadinessJourney open={open} onOpenChange={setOpen} onCompleted={() => load()} />
    </>
  );
}
