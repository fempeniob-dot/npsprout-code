'use client';

import { Clock, TrendingUp, Eye, Users, Sparkles, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * In-Context Proof & Forecasts.
 * A compact, plain-language strip that explains "what this does for you" right
 * where the work happens. Framing is intentionally conservative and HIPAA-safe:
 * it describes typical, realistic outcomes and the effort saved — never a
 * guarantee, a patient-volume promise, or an invented testimonial.
 */

interface ForecastStat {
  iconKey: string;
  value: string;
  label: string;
}

const ICONS: Record<string, any> = {
  clock: Clock, trend: TrendingUp, eye: Eye, users: Users, sparkles: Sparkles,
};

const FORECASTS: Record<string, { headline: string; stats: ForecastStat[] }> = {
  'bio-generator': {
    headline: 'What this does for you',
    stats: [
      { iconKey: 'clock', value: '~3 min', label: 'vs. an afternoon writing it yourself' },
      { iconKey: 'eye', value: 'Every profile', label: 'one bio powers PT, LinkedIn, GBP & your site' },
      { iconKey: 'sparkles', value: 'Condition-led', label: 'phrasing patients actually search for' },
    ],
  },
  'website-builder': {
    headline: 'What this does for you',
    stats: [
      { iconKey: 'clock', value: '~5 min', label: 'to a live, professional site' },
      { iconKey: 'eye', value: 'A place to land', label: 'referrers & patients can verify you' },
      { iconKey: 'trend', value: 'SEO-ready', label: 'structured data helps you get found' },
    ],
  },
  'psych-today': {
    headline: 'Why this matters',
    stats: [
      { iconKey: 'eye', value: '#1 source', label: 'of new-patient inquiries for most PMHNPs' },
      { iconKey: 'trend', value: 'Fresh listings', label: 'tend to surface more often in searches' },
      { iconKey: 'clock', value: 'Minutes', label: 'to refresh vs. rebuilding from scratch' },
    ],
  },
  'reviews': {
    headline: 'Why this matters',
    stats: [
      { iconKey: 'trend', value: '2nd factor', label: 'patients weigh when choosing a provider' },
      { iconKey: 'sparkles', value: 'Even 1–2', label: 'reviews make a measurable difference' },
      { iconKey: 'clock', value: 'Ready-to-send', label: 'HIPAA-safe request templates' },
    ],
  },
  'referrals': {
    headline: 'Why this matters',
    stats: [
      { iconKey: 'users', value: '#1 driver', label: 'of steady patient volume' },
      { iconKey: 'trend', value: '~7 touches', label: 'typical before a provider refers consistently' },
      { iconKey: 'clock', value: 'Guided queue', label: 'never wonder who to follow up with' },
    ],
  },
  'social-content': {
    headline: 'What this does for you',
    stats: [
      { iconKey: 'eye', value: 'Compounds', label: 'each post makes you more discoverable' },
      { iconKey: 'clock', value: 'Seconds', label: 'to a platform-ready draft' },
      { iconKey: 'sparkles', value: 'HIPAA-safe', label: 'appropriate framing built in' },
    ],
  },
};

export function ProofForecast({ feature, className }: { feature: string; className?: string }) {
  const data = FORECASTS[feature];
  if (!data) return null;

  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-gradient-to-r from-primary/[0.04] to-purple-500/[0.04] p-3 sm:p-4',
        className
      )}
    >
      <div className="flex items-center gap-1.5 mb-3">
        <TrendingUp className="w-3.5 h-3.5 text-primary" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{data.headline}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {data.stats.map((s, i) => {
          const Icon = ICONS[s.iconKey] ?? Sparkles;
          return (
            <div key={i} className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground leading-tight">{s.value}</p>
                <p className="text-[11px] text-foreground/75 leading-snug mt-0.5">{s.label}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-border/60">
        <ShieldCheck className="w-3 h-3 text-muted-foreground flex-shrink-0" />
        <span className="text-[10px] text-foreground/70 leading-tight">
          Realistic, typical outcomes — not a guarantee. Your results depend on your market and effort.
        </span>
      </div>
    </div>
  );
}
