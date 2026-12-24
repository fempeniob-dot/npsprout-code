'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Globe, ArrowRight, X, Clock } from 'lucide-react';

const DISMISS_KEY = 'launch-site-nudge-dismissed';

/**
 * A3 activation nudge: gently prompts providers who haven't published a
 * website yet to launch one — the single highest-impact activation action.
 * Self-contained: fetches website settings and hides itself once published
 * or dismissed. Kept intentionally simple so the dashboard stays uncluttered.
 */
export function LaunchSiteNudge() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem(DISMISS_KEY) === '1') return;
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/website-settings');
        if (!res.ok) return;
        const data = await res.json();
        if (active && !data?.published) setShow(true);
      } catch {
        /* non-blocking */
      }
    })();
    return () => { active = false; };
  }, []);

  if (!show) return null;

  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-xl border border-[#23864f]/15 bg-gradient-to-r from-[#23864f]/5 to-transparent p-4 sm:p-5"
    >
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute right-3 top-3 text-muted-foreground/60 hover:text-muted-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10">
            <Globe className="h-5 w-5 text-[#23864f]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              You haven&apos;t launched your website yet
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              It&apos;s the #1 thing patients check before booking — and you can have one live in about 5 minutes.
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#23864f]">
              <Clock className="h-3 w-3" /> ~5 minutes, pre-filled from your profile
            </p>
          </div>
        </div>
        <Link href="/website-builder" className="shrink-0">
          <Button size="sm" className="gap-1.5">
            Build my website <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </motion.div>
  );
}
