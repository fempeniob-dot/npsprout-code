'use client';
import { readToolResults } from '@/lib/ai-team/data-work';

/** Saved receipts use the existing conversation; expanding them performs no requests. */
export default function DataWorkResults({ results }: { results: unknown }) {
  const steps = readToolResults(results).flatMap(t => t.data ? [t.data] : []);
  if (!steps.length) return null;
  return <section data-data-work className="mt-2 space-y-1 text-xs text-foreground" aria-label="Saved data operations">
    {steps.map((step, i) => <details key={`${step.tool}:${i}`} data-data-operation={step.tool} data-data-status={step.status} className="rounded-lg bg-muted p-2">
      <summary className="min-h-9 cursor-pointer py-1 font-medium">{step.label} · {step.status === 'needs_approval' ? 'Prepared for approval' : step.status === 'failed' ? 'Failed' : 'Result returned'}</summary>
      <p>{step.summary}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">Data operation, not browser activity. Listed websites came from returned records and were not inspected in this step; query/fragment omitted.</p>
      {!!step.rows.length && <ol className="mt-2 space-y-2">{step.rows.map((row, index) => <li key={index} className="break-words">
        <span className="font-medium">{row.name}</span>{row.detail && <p>{row.detail}</p>}
        {row.url && <a className="block break-all underline underline-offset-2" href={row.url} target="_blank" rel="noopener noreferrer">{row.url}</a>}
      </li>)}</ol>}
    </details>)}
  </section>;
}
