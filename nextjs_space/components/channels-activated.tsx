'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2, Circle, ChevronDown, ChevronUp, ArrowRight, Compass, X, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Channel {
  id: string;
  label: string;
  blurb: string;
  cta: string;
  href: string;
  active: boolean;
}

export function ChannelsActivated() {
  const { data: session } = useSession() || {};
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [total, setTotal] = useState(5);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/channels-status');
      if (res.ok) {
        const data = await res.json();
        setChannels(data?.channels || []);
        setActiveCount(data?.activeCount || 0);
        setTotal(data?.total || 5);
      }
    } catch {
      // fail silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('channels_card_dismissed')) {
      setDismissed(true);
    }
    if (session) load();
    else setLoading(false);
  }, [session, load]);

  // Hide once fully activated, or if user dismissed, or while loading with no data.
  if (dismissed || loading || channels.length === 0) return null;
  const allDone = activeCount >= total;
  if (allDone) return null;

  const pct = Math.round((activeCount / total) * 100);
  const nextChannel = channels.find((c) => !c.active);

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== 'undefined') localStorage.setItem('channels_card_dismissed', 'true');
  };

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="border-2 border-primary/15 overflow-hidden">
        <CardContent className="p-4 sm:p-5">
          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Compass className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">Your growth channels</h3>
                <span className="text-xs font-semibold text-primary bg-primary/10 rounded-full px-2 py-0.5">
                  {activeCount} of {total} active
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Turn on each channel once — the system keeps it working for you.
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setExpanded((v) => !v)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label={expanded ? 'Collapse' : 'Expand'}
              >
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <button
                onClick={handleDismiss}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>

          {/* Next best action (always visible, even when collapsed) */}
          {nextChannel && !expanded && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground truncate">
                Next: <span className="font-medium text-foreground">{nextChannel.label}</span>
              </span>
              <Link href={nextChannel.href}>
                <Button size="sm" className="gap-1.5 h-8">
                  {nextChannel.cta} <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          )}

          {/* Channel list */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 space-y-2">
                  {channels.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 ${c.active ? 'bg-emerald-50/60 dark:bg-emerald-950/15 border-emerald-200/60 dark:border-emerald-900/40' : 'bg-muted/30 border-border'}`}
                    >
                      {c.active ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-muted-foreground/50 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${c.active ? '' : 'text-foreground'}`}>{c.label}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {c.active ? 'Active — working for you' : c.blurb}
                        </p>
                      </div>
                      {!c.active && (
                        <Link href={c.href} className="flex-shrink-0">
                          <Button size="sm" variant="outline" className="gap-1 h-8 text-xs">
                            {c.cta} <ArrowRight className="w-3 h-3" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
                {allDone === false && activeCount > 0 && (
                  <p className="mt-3 text-xs text-center text-muted-foreground inline-flex items-center gap-1.5 w-full justify-center">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    Nice momentum — each channel you activate compounds your visibility.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  );
}
