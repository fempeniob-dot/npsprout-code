'use client';

// Blog Best editorial review: badge + verdict panel shared by Content Studio and Content Network.
import { useState } from 'react';
import { Loader2, ShieldAlert, ShieldCheck, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { EngineReport } from '@/lib/content-engine/types';

export function engineTone(report: EngineReport) {
  if (report.status === 'reviewing') return { label: 'Reviewing…', className: 'bg-amber-100 text-amber-900' };
  if (report.status === 'failed') return { label: 'Review failed', className: 'bg-destructive/10 text-destructive' };
  if (report.status === 'skipped') return { label: report.blocking ? 'Checks: issue found' : 'Checks passed', className: report.blocking ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground' };
  const score = typeof report.score === 'number' ? `${report.score}/100` : 'Scored';
  return report.blocking ? { label: `${score} · blocked`, className: 'bg-destructive/10 text-destructive' } : { label: `${score} · passed`, className: 'bg-emerald-100 text-emerald-900' };
}

export function EngineBadge({ report, className = '' }: { report?: EngineReport | null; className?: string }) {
  if (!report) return null;
  const tone = engineTone(report);
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${tone.className} ${className}`} title="Blog Best editorial review">
    {report.status === 'reviewing' ? <Loader2 className="h-3 w-3 animate-spin"/> : report.blocking ? <ShieldAlert className="h-3 w-3"/> : <ShieldCheck className="h-3 w-3"/>}
    {tone.label}
  </span>;
}

export function EnginePanel({ report, onRerun, busy }: { report?: EngineReport | null; onRerun?: () => void; busy?: boolean }) {
  const [openDetails, setOpenDetails] = useState(false);
  if (!report) return null;
  const verdict = report.verdict;
  const hard = report.mechanical.filter(m => m.hard);
  const models = [report.models.brief && `brief ${report.models.brief}`, report.models.draft && `writer ${report.models.draft}`, report.models.review && `reviewer ${report.models.review}`].filter(Boolean).join(' · ');
  return <section className="space-y-2 rounded-xl bg-muted/60 p-3 text-sm" aria-label="Editorial review">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">Editorial review</span><EngineBadge report={report}/>{report.rating && report.status !== 'reviewing' && <span className="text-xs text-muted-foreground">{report.rating}</span>}</div>
      {onRerun && report.status !== 'reviewing' && <Button size="sm" variant="outline" disabled={busy} onClick={onRerun}><RefreshCw className="mr-2 h-3.5 w-3.5"/>Re-run review</Button>}
    </div>
    {report.status === 'reviewing' && <p className="text-muted-foreground">The reviewer is scoring this draft and may repair it (up to 3 rounds). You can keep reading; the text updates when the review finishes.</p>}
    {report.reason && report.status !== 'reviewing' && <p className={report.blocking ? 'text-destructive' : 'text-muted-foreground'}>{report.reason}</p>}
    {report.note && <p className="text-xs text-muted-foreground">{report.note}</p>}
    {!!report.postingNotes?.length && <div className="text-xs text-muted-foreground"><p className="font-semibold text-foreground">Notes for you. They are not copied with your text.</p><ul className="list-disc pl-4">{report.postingNotes.map((n, i) => <li key={i}>{n}</li>)}</ul></div>}
    {report.blocking && <p className="text-xs text-muted-foreground">A blocked review is a warning, not a lock: fix the listed items, edit the draft, or dismiss the warning with a reason before approval.</p>}
    {(verdict || hard.length > 0) && <button type="button" className="text-xs font-semibold text-primary underline-offset-2 hover:underline" onClick={() => setOpenDetails(v => !v)}>{openDetails ? 'Hide details' : 'Show details'}</button>}
    {openDetails && <div className="space-y-2 text-xs">
      {hard.length > 0 && <div><p className="font-semibold">Mechanical checks</p><ul className="list-disc pl-4">{hard.map((m, i) => <li key={i}>{m.message}</li>)}</ul></div>}
      {verdict && verdict.p0_open.length > 0 && <div><p className="font-semibold">Must fix (P0)</p><ul className="list-disc pl-4">{verdict.p0_open.map((p, i) => <li key={i}><span className="font-mono">{p.code}</span>: {p.evidence} → {p.fix}</li>)}</ul></div>}
      {verdict && verdict.top_3_priorities.length > 0 && <div><p className="font-semibold">Top priorities</p><ol className="list-decimal pl-4">{verdict.top_3_priorities.map((p, i) => <li key={i}>{p}</li>)}</ol></div>}
      {verdict && verdict.issues.length > 0 && <div><p className="font-semibold">Issues</p><ul className="list-disc pl-4">{verdict.issues.slice(0, 12).map((it, i) => <li key={i}><span className="font-semibold">{it.severity}</span> · {it.location}: {it.problem} <span className="text-muted-foreground">Fix: {it.fix}</span></li>)}</ul></div>}
      {verdict && Object.keys(verdict.categories).length > 0 && <p className="text-muted-foreground">{Object.entries(verdict.categories).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(' · ')}</p>}
      <p className="text-muted-foreground">{report.tier} tier · {report.rounds} repair round{report.rounds === 1 ? '' : 's'}{models ? ` · ${models}` : ''} · scrub: {report.scrub.emdashesReplaced} em dashes, {report.scrub.aiPhrasesReplaced} phrases, {report.scrub.invisibleRemoved} invisible chars</p>
    </div>}
  </section>;
}
