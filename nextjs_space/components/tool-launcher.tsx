'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface LauncherPath {
  /** Stable id used to route to the matching working surface. */
  id: string;
  icon: LucideIcon;
  /** Intent-framed title — what the user wants to DO, not the feature name. */
  title: string;
  description: string;
  /** Optional short time/effort hint, e.g. "30 sec". */
  est?: string;
  /** Optional small badge, e.g. "Most used". */
  badge?: string;
}

interface ToolLauncherProps {
  /** Small eyebrow label above the title, e.g. "REVIEWS". */
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  /** The one-line promise. */
  title: string;
  subtitle?: string;
  paths: LauncherPath[];
  onSelect: (id: string) => void;
  /** Optional quiet escape hatch rendered under the cards (e.g. "show everything"). */
  footer?: React.ReactNode;
  className?: string;
  /**
   * Skip the purple hero banner. Use when the page already renders a
   * ToolHeader, so the promise isn't stated twice (and there's one h1).
   */
  hideHero?: boolean;
}

/**
 * ToolLauncher — a calm, reusable "front door" for a tool.
 *
 * Leads with one promise, then a small grid of intent-framed journey cards.
 * Picking a card reveals just that working surface (the parent owns that state),
 * so a first-time visitor is never dumped into the full workshop at once.
 *
 * Mobile-first: cards stack on phones, sit 2-up on larger screens.
 */
export function ToolLauncher({
  eyebrow,
  eyebrowIcon: EyebrowIcon = Sparkles,
  title,
  subtitle,
  paths,
  onSelect,
  footer,
  className,
  hideHero = false,
}: ToolLauncherProps) {
  return (
    <div className={cn('space-y-6', className)}>
      {/* Hero — outcome first, machinery hidden */}
      {!hideHero && (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl border border-[#23864f]/10 bg-gradient-to-br from-[#23864f] to-[#1c6d41] px-6 py-8 text-white sm:px-10 sm:py-10"
      >
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/5" />
        <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-white/5" />
        <div className="relative max-w-2xl">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <EyebrowIcon className="h-3.5 w-3.5" /> {eyebrow}
            </span>
          )}
          <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 text-sm text-white/80 sm:text-base">{subtitle}</p>
          )}
        </div>
      </motion.div>
      )}

      {/* Journey path cards */}
      <div>
        <h2 className="mb-3 font-display text-lg font-bold text-foreground">What would you like to do?</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {paths.map((p, i) => {
            const Icon = p.icon;
            return (
              <motion.button
                key={p.id}
                type="button"
                data-coach={`tl-${p.id}`}
                onClick={() => onSelect(p.id)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.05 * i }}
                className="group flex w-full items-start gap-4 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-all hover:border-[#23864f]/40 hover:shadow-md sm:p-5"
              >
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[#23864f]/10 text-[#23864f] transition-colors group-hover:bg-[#23864f] group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">{p.title}</span>
                    {p.badge && (
                      <span className="rounded-full bg-[#23864f]/10 px-2 py-0.5 text-xs font-medium text-[#23864f]">
                        {p.badge}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">{p.description}</span>
                  {p.est && (
                    <span className="mt-1.5 block text-xs font-medium text-[#23864f]/70">{p.est}</span>
                  )}
                </span>
                <ArrowRight className="mt-1 h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#23864f]" />
              </motion.button>
            );
          })}
        </div>
        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </div>
  );
}
