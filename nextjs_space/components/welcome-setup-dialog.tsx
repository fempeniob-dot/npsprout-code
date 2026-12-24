'use client';

import { useRef } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Sparkles, Clock, ShieldCheck, ArrowRight, Globe, Send, LayoutDashboard } from 'lucide-react';

interface Props {
  open: boolean;
  firstName?: string;
  onSetup: () => void;
  onSkip: () => void;
}

/**
 * First-run welcome prompt shown the very first time an NP opens the app.
 * Explains why we ask for practice information up-front (website, referrals,
 * personalization) and reassures them it is a one-time ask. Fully skippable.
 */
export function WelcomeSetupDialog({ open, firstName, onSetup, onSkip }: Props) {
  const ctaRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onSkip(); }}>
      <DialogContent
        className="sm:max-w-lg p-0 overflow-hidden border-0 shadow-2xl"
        // Keep initial focus on the primary CTA (a11y best practice). Doing it
        // programmatically means no focus RING appears on a mouse-opened dialog;
        // the ring only shows for keyboard users via :focus-visible below.
        // Radix still provides the focus trap and Esc-to-close.
        onOpenAutoFocus={(e) => { e.preventDefault(); ctaRef.current?.focus(); }}
      >
        {/* Brand band */}
        <div className="glass-hero-band text-white px-6 pt-7 pb-6 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-[#23864f]/40 blur-2xl" aria-hidden />
          <div className="relative">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase">
              <Sparkles className="w-3 h-3" /> Built for Nurse Practitioners
            </div>
            <DialogTitle className="font-display text-2xl sm:text-[26px] font-bold tracking-tight mt-3 leading-tight">
              Welcome to NP Sprout{firstName ? `, ${firstName}` : ''} 👋
            </DialogTitle>
            <DialogDescription className="text-white/80 text-sm mt-2 leading-relaxed">
              We built this platform specifically for you — Nurse Practitioners growing an independent
              practice. Before anything else, let&apos;s set up your practice.
            </DialogDescription>
          </div>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-foreground leading-relaxed">
            We need a few details about you and your practice so we can build your practice website,
            write your referral outreach, and customize the whole app around you.
          </p>

          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <li className="rounded-lg bg-[#e3f4ea] p-3 flex flex-col gap-1.5">
              <Globe className="w-4 h-4 text-[#23864f]" />
              <span className="font-semibold text-[#14362a]">Your website</span>
              <span className="text-muted-foreground">Name, address, insurance and bio fill it in.</span>
            </li>
            <li className="rounded-lg bg-[#e3f4ea] p-3 flex flex-col gap-1.5">
              <Send className="w-4 h-4 text-[#23864f]" />
              <span className="font-semibold text-[#14362a]">Referral outreach</span>
              <span className="text-muted-foreground">Emails to colleagues use your real details.</span>
            </li>
            <li className="rounded-lg bg-[#e3f4ea] p-3 flex flex-col gap-1.5">
              <LayoutDashboard className="w-4 h-4 text-[#23864f]" />
              <span className="font-semibold text-[#14362a]">A customized app</span>
              <span className="text-muted-foreground">Listings, moves and tips tuned to you.</span>
            </li>
          </ul>

          <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 flex items-start gap-2 text-xs text-green-900">
            <ShieldCheck className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Don&apos;t worry — this is the only time we&apos;ll ask for your information.</strong>{' '}
              Everything is saved to your Home page, and you can edit it anytime.
            </span>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onSkip}
              className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline text-left rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f] focus-visible:ring-offset-2"
            >
              Skip for now — I&apos;ll do this later
            </button>
            <Button ref={ctaRef} onClick={onSetup} className="bg-[#23864f] hover:bg-[#1c6d41] text-white h-11 px-5">
              Set up my practice
              <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-medium opacity-90">
                <Clock className="w-3 h-3" /> ~3 min
              </span>
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
