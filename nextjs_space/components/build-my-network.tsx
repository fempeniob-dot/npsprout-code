'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Sparkles, Loader2, CheckCircle2, Circle, ChevronDown, Users2,
  Compass, Copy, PartyPopper, MapPin,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import Link from 'next/link';
import { refreshJourney } from '@/hooks/use-feature-access';

interface Suggestion {
  name: string;
  specialty: string;
  reason: string;
  draftMessage: string;
}

const LOADING_STEPS = [
  'Scanning provider types near you…',
  'Matching partners who refer to PMHNPs…',
  'Writing your outreach drafts…',
];

export function BuildMyNetwork({ onCommitted }: { onCommitted?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [committing, setCommitting] = useState(false);
  const [committedCount, setCommittedCount] = useState<number | null>(null);
  const [noZip, setNoZip] = useState(false);

  const discover = async () => {
    setLoading(true);
    setSuggestions(null);
    setCommittedCount(null);
    setNoZip(false);
    setStepIdx(0);
    const ticker = setInterval(() => setStepIdx((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 1500);
    try {
      const res = await fetch('/api/referral-bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'discover' }),
      });
      const data = await res.json();
      if (res.status === 400 && data?.error === 'no_zip') {
        setNoZip(true);
        return;
      }
      if (!res.ok || data?.error) throw new Error(data?.error || 'failed');
      const sugg: Suggestion[] = data.suggestions || [];
      setSuggestions(sugg);
      const all: Record<number, boolean> = {};
      sugg.forEach((_, i) => { all[i] = true; });
      setSelected(all);
      toast.success(`Found ${sugg.length} referral partners to reach out to`);
    } catch {
      toast.error('Could not build your network right now. Please try again.');
    } finally {
      clearInterval(ticker);
      setLoading(false);
    }
  };

  const selectedCount = Object.values(selected).filter(Boolean).length;

  const commit = async () => {
    if (!suggestions) return;
    const chosen = suggestions.filter((_, i) => selected[i]);
    if (!chosen.length) { toast.error('Select at least one partner'); return; }
    setCommitting(true);
    try {
      const res = await fetch('/api/referral-bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'commit', contacts: chosen }),
      });
      const data = await res.json();
      if (res.status === 403) { toast.error(data?.message || 'Plan limit reached'); return; }
      if (!res.ok || data?.error) throw new Error(data?.error || 'failed');
      setCommittedCount(data.createdCount);
      setSuggestions(null);
      toast.success(`${data.createdCount} partners added to your pipeline`);
      onCommitted?.();
      void refreshJourney(0, 'contact');
    } catch {
      toast.error('Could not add partners. Please try again.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <Card id="easy-start" className="scroll-mt-24 border-primary/25 bg-gradient-to-br from-primary/[0.06] to-emerald-500/[0.05] overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
            <Users2 className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px] leading-tight">Build my referral network for me</h3>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              We’ll find local provider types who refer to PMHNPs and write your outreach drafts —
              add them all to your pipeline in one tap.
            </p>
          </div>
        </div>

        {/* No ZIP state */}
        {noZip && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 p-3.5">
            <p className="text-[13px] text-amber-800 dark:text-amber-300">
              Add your ZIP code so we can find providers near you.
            </p>
            <Link href="/settings" className="text-xs font-semibold text-primary inline-flex items-center gap-1 mt-1.5">
              <MapPin className="w-3.5 h-3.5" /> Add ZIP in Practice Profile
            </Link>
          </div>
        )}

        {/* Idle CTA */}
        {!suggestions && committedCount === null && (
          <Button onClick={discover} disabled={loading} className="w-full mt-4 h-12 text-[15px] font-semibold">
            {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Compass className="w-5 h-5 mr-2" />}
            {loading ? 'Building…' : 'Build my network'}
          </Button>
        )}

        {loading && (
          <div className="mt-3 space-y-1.5">
            {LOADING_STEPS.map((s, i) => (
              <div key={i} className={`flex items-center gap-2 text-xs transition-opacity ${i <= stepIdx ? 'opacity-100' : 'opacity-40'}`}>
                {i < stepIdx ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                  : i === stepIdx ? <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  : <Circle className="w-3.5 h-3.5 text-muted-foreground" />}
                <span>{s}</span>
              </div>
            ))}
          </div>
        )}

        {/* Committed success */}
        {committedCount !== null && (
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mt-4 rounded-xl bg-card border p-4 text-center">
            <PartyPopper className="w-7 h-7 text-primary mx-auto" />
            <p className="text-sm font-semibold mt-2">{committedCount} partners added to your pipeline</p>
            <p className="text-[12px] text-muted-foreground mt-1">
              Each has a ready-to-send outreach draft. Practices that contact 10+ partners build a steady referral stream within 90 days.
            </p>
            <Button variant="outline" size="sm" className="mt-3 h-9 text-xs" onClick={discover}>
              <Compass className="w-3.5 h-3.5 mr-1" /> Find more partners
            </Button>
          </motion.div>
        )}

        {/* Suggestions list */}
        <AnimatePresence>
          {suggestions && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
                {suggestions.map((s, i) => (
                  <div key={i} className="rounded-xl border bg-card p-3">
                    <div className="flex items-start gap-2.5">
                      <button onClick={() => setSelected((p) => ({ ...p, [i]: !p[i] }))} className="mt-0.5 flex-shrink-0">
                        {selected[i]
                          ? <CheckCircle2 className="w-5 h-5 text-primary" />
                          : <Circle className="w-5 h-5 text-muted-foreground" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-semibold leading-tight">{s.name}</span>
                          <span className="text-[10px] text-primary bg-primary/10 rounded-full px-2 py-0.5 whitespace-nowrap">{s.specialty}</span>
                        </div>
                        <p className="text-[11.5px] text-muted-foreground mt-0.5">{s.reason}</p>
                        <button
                          onClick={() => setExpanded((p) => ({ ...p, [i]: !p[i] }))}
                          className="text-[11px] font-medium text-primary inline-flex items-center gap-0.5 mt-1"
                        >
                          Preview outreach draft
                          <ChevronDown className={`w-3 h-3 transition-transform ${expanded[i] ? 'rotate-180' : ''}`} />
                        </button>
                        {expanded[i] && (
                          <div className="mt-1.5 rounded-lg bg-muted/50 p-2.5">
                            <p className="text-[12px] leading-relaxed text-foreground/80 whitespace-pre-wrap">{s.draftMessage}</p>
                            <Button
                              size="sm" variant="outline" className="mt-2 h-7 text-[11px]"
                              onClick={() => { navigator.clipboard.writeText(s.draftMessage); toast.success('Draft copied'); }}
                            >
                              <Copy className="w-3 h-3 mr-1" /> Copy draft
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Sticky commit */}
              <div className="sticky bottom-0 pt-3 mt-1 bg-gradient-to-t from-card via-card to-transparent">
                <Button onClick={commit} disabled={committing || selectedCount === 0} className="w-full h-12 text-[15px] font-semibold">
                  {committing ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Sparkles className="w-5 h-5 mr-2" />}
                  {committing ? 'Adding…' : `Add all & start outreach (${selectedCount})`}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
