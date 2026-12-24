'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronDown, FileText, ShieldCheck } from 'lucide-react';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import { Button } from '@/components/ui/button';
import { contentStudioRoadmap, roadmapReview } from '@/lib/content-studio-roadmap';

export function ContentStudioRoadmapClient() {
  const [expanded, setExpanded] = useState<string[]>(['foundation']);
  const covered = roadmapReview.filter((check) => contentStudioRoadmap.some((section) => section.id === check.section && section.acceptance && section.items.length));
  const allOpen = expanded.length === contentStudioRoadmap.length;

  function reveal(id: string) {
    setExpanded((current) => current.includes(id) ? current : [...current, id]);
    document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  return (
    <div className="space-y-6 text-foreground">
      <header className="rounded-2xl bg-card p-5 shadow-sm md:p-7" data-coach="cs-roadmap-intro">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-primary">Future roadmaps · Proposed feature improvement</p>
            <h1 className="font-display text-3xl font-bold tracking-tight">Content Studio</h1>
            <p className="mt-3 text-base text-muted-foreground">Build on what we already have: a reliable, clinician-reviewed content workspace from the first idea to an honest publishing record.</p>
          </div>
          <GuideMeButton tourId="admin-content-studio-roadmap" />
        </div>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
          <span className="rounded-full bg-primary/10 px-3 py-2 text-primary">Implementation in progress · admin-only manual pilot</span>
          <span className="rounded-full bg-muted px-3 py-2 text-foreground">Existing code reviewed · October 17, 2026</span>
          <span className="rounded-full bg-muted px-3 py-2 text-foreground">Manual posting first</span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">The admin-only workspace now builds on the existing review components with persistent drafts, grounded generation, version-bound review and manual-post records. Member access remains parked. Social accounts, automated publishing, reminders and media delivery are not enabled.</p>
        <div className="mt-4 flex flex-wrap gap-3"><Button asChild className="min-h-11"><Link href="/admin/future-roadmaps/content-studio/workspace">Open Content Studio workspace</Link></Button><GuideMeButton tourId="content-studio-live" /></div>
      </header>

      <section className="rounded-2xl bg-primary/5 p-5 md:p-6" aria-labelledby="roadmap-review-title" data-coach="cs-roadmap-review">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 id="roadmap-review-title" className="font-display text-xl font-semibold">{covered.length}/{roadmapReview.length} planning criteria covered</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Internal planning-completeness review, not an independent product rating or a claim of production readiness. Each criterion links to its requirements and acceptance evidence. Actual feature quality must be earned during implementation and testing.</p>
          </div>
        </div>
        <details className="mt-4 rounded-xl bg-card p-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Review checklist and refinement log</summary>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Pass 1 grounded the plan in existing code, reusable review logic and phased delivery. Pass 2 added explicit privacy and retention requirements, measurable outcomes, risk ownership, a dispatch stop and rollback. Final review checks each criterion against a named section and its acceptance gate.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {roadmapReview.map((check) => (
              <button key={check.criterion} type="button" onClick={() => reveal(check.section)} className="flex min-h-11 gap-3 rounded-xl bg-muted/60 p-3 text-left hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span><span className="block text-sm font-semibold">{check.criterion}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{check.evidence}</span></span>
              </button>
            ))}
          </div>
        </details>
      </section>

      <section aria-labelledby="roadmap-plan-title" data-coach="cs-roadmap-plan">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="roadmap-plan-title" className="font-display text-xl font-semibold">Implementation plan</h2>
          <Button variant="outline" className="min-h-11" onClick={() => setExpanded(allOpen ? [] : contentStudioRoadmap.map((section) => section.id))}>{allOpen ? 'Collapse all sections' : 'Expand all sections'}</Button>
        </div>
        <div className="space-y-3">
          {contentStudioRoadmap.map((section) => (
            <details key={section.id} id={section.id} open={expanded.includes(section.id)} className="group scroll-mt-6 overflow-hidden rounded-2xl bg-card shadow-sm">
              <summary onClick={(event) => { event.preventDefault(); setExpanded((current) => current.includes(section.id) ? current.filter((id) => id !== section.id) : [...current, section.id]); }} className="flex min-h-16 cursor-pointer list-none items-center gap-3 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                <FileText className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <h3 className="flex-1 font-display text-base font-semibold md:text-lg">{section.title}</h3>
                <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <div className="space-y-5 p-5 md:p-6">
                <p className="text-sm leading-relaxed text-muted-foreground">{section.summary}</p>
                <div className="grid gap-5 lg:grid-cols-2">
                  {section.items.map((item) => (
                    <article key={item.title} className="min-w-0">
                      <h4 className="text-sm font-semibold">{item.title}</h4>
                      <p className="mt-2 break-words text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
                    </article>
                  ))}
                </div>
                <div className="rounded-xl bg-primary/5 p-4">
                  <h4 className="text-sm font-semibold text-primary">Acceptance gate</h4>
                  <p className="mt-2 text-sm leading-relaxed">{section.acceptance}</p>
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>
      <aside className="rounded-2xl bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Implementation and remaining release gates</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">P0–P3 foundations are implemented for an admin-only manual-posting pilot; clinical evaluation, mobile acceptance and cohort approval are still required before member release. Legacy calendar imports are explicit, repeatable copies, never automatic migration. P4 durable scheduling/reminders, P5 provider publishing, P6 media/owned-site handoff and P7 member rollout remain gated. No phase is accepted merely because the code builds.</p>
      </aside>
      <CoachTour tourId="admin-content-studio-roadmap" />
      <CoachTour tourId="content-studio-live" />
    </div>
  );
}
