'use client';
import { readResearchEvidence } from '@/lib/browser-vision/research-evidence';

/** Compact source observations shared by the current work view and saved chat replies. */
export default function ResearchSources({ evidence, executionId, agentId }: { evidence: unknown; executionId?: string; agentId: string }) {
  const research = readResearchEvidence(evidence, executionId, agentId);
  if (!research?.sources.length) return null;
  return <section data-research-sources data-research-execution={research.executionId} className="mt-2 space-y-2 text-xs text-foreground" aria-label="Research sources and findings">
    <p className="font-semibold">Research sources</p>
    <p className="text-[11px] text-muted-foreground">Observed excerpts, not independent fact-checks. Incomplete sources are not findings.</p>
    <ol className="space-y-2">{research.sources.map(source => <li key={source.url} data-source-status={source.status} className="rounded-lg bg-background p-2 shadow-sm">
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="block break-words font-semibold underline underline-offset-2">{source.title || source.url}</a>
      <p className="mt-0.5 break-all text-[10px] text-muted-foreground">{source.url}{source.queryOmitted ? ' · query/fragment omitted for privacy' : ''}</p>
      {source.status === 'inspected' ? <p className="mt-1 break-words">Observed: “{source.excerpt}”</p> : <p role="status" className="mt-1 font-medium">Incomplete — {source.reason}</p>}
      <time className="text-[10px] text-muted-foreground" dateTime={source.at}>{source.status === 'inspected' ? 'Inspected' : 'Attempted'} {source.at.slice(0, 19).replace('T', ' ')} UTC</time>
    </li>)}</ol>
  </section>;
}
