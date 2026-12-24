'use client';

export function PrefilledAnswer({ source }: { source?: string }) {
  if (!source) return null;
  return <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-[#047857] dark:bg-emerald-950 dark:text-emerald-200" title="Already filled in. Edit only if something has changed.">{source}</span>;
}
