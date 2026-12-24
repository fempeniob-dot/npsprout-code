'use client';
import { ArrowRight } from 'lucide-react';
import { websiteChecks } from '@/lib/website-experience';
import { sectionName } from '@/lib/website-editor-targets';

/** Compact list of quality & factual checks. Each row jumps to the section to fix. */
export function WebsiteSafetyChecks({ form, profile, onSelect }: { form: any; profile: any; onSelect: (section: string) => void }) {
  const issues = websiteChecks(form, profile);
  if (!issues.length) return <p className="text-sm text-emerald-800 dark:text-emerald-300">No issues found by these checks. Review your facts and appointment link before publishing.</p>;
  return (
    <div>
      <ul className="divide-y overflow-hidden rounded-xl border bg-background">
        {issues.map(issue => {
          const error = issue.severity === 'error';
          return (
            <li key={issue.id}>
              <button type="button" className="flex min-h-11 w-full items-start gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/60" onClick={() => onSelect(issue.section)}>
                <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${error ? 'bg-destructive' : 'bg-amber-500'}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[11px] font-semibold uppercase tracking-wide ${error ? 'text-destructive' : 'text-amber-800 dark:text-amber-300'}`}>
                    {error ? 'Needs attention' : 'Worth checking'} · {issue.section === 'search' ? 'Search appearance' : sectionName(issue.section)}
                  </span>
                  <span className="block text-foreground/90">{issue.message}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 self-center text-xs font-semibold text-[#23864f]">Go to section <ArrowRight className="h-3 w-3" /></span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-muted-foreground">These checks flag common issues, not every medical or legal claim. Link checks validate the address format, not whether the scheduling provider is available.</p>
    </div>
  );
}
