'use client';

/**
 * Post-publish next steps — shown once right after the first publish.
 * Connects the live website to the other focused-MVP pillars (referral network,
 * Academy) and is honest about what is still coming (Google visibility tool).
 */

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Users, GraduationCap, Search, ArrowRight, X, Clock } from 'lucide-react';

interface Props {
  onDismiss: () => void;
}

const STEPS = [
  {
    href: '/referrals',
    icon: Users,
    title: 'Pair it with your referral network',
    body: 'Your site is now the destination for every intro email and handwritten card. Find nearby providers and start the pipeline.',
    cta: 'Open My Referral Network',
    soon: false,
  },
  {
    href: '/academy/practice-website',
    icon: GraduationCap,
    title: 'Learn what makes a practice site convert',
    body: 'The Growth Academy course on practice websites — local SEO basics, trust signals, and what to change after your first month.',
    cta: 'Open the course',
    soon: false,
  },
  {
    href: '/get-found-on-google',
    icon: Search,
    title: 'Get found on Google',
    body: 'A live site is step one of local search. The guided Google Business Profile setup is coming soon — tap to get notified and learn the manual steps now.',
    cta: 'See what’s coming',
    soon: true,
  },
];

export function WebsiteNextSteps({ onDismiss }: Props) {
  return (
    <section className="relative rounded-2xl border border-[#23864f]/15 bg-gradient-to-br from-[#23864f]/[0.05] to-transparent p-4 sm:p-5">
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss next steps"
        className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      <h2 className="font-display text-lg font-bold">Your website is live. What now?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Three things that make a new site start working for you.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {STEPS.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group flex flex-col rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md dark:bg-card"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]">
                <s.icon className="h-4.5 w-4.5" />
              </span>
              {s.soon && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  <Clock className="h-3 w-3" /> Coming soon
                </span>
              )}
            </div>
            <h3 className="mt-3 text-sm font-semibold">{s.title}</h3>
            <p className="mt-1 flex-1 text-xs text-muted-foreground">{s.body}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#23864f]">
              {s.cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-3 text-right">
        <Button variant="ghost" size="sm" onClick={onDismiss} className="text-muted-foreground">Keep editing my site</Button>
      </div>
    </section>
  );
}
