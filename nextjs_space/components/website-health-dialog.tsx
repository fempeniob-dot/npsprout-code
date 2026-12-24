'use client';

/**
 * Site health dialog: shows the latest monthly report (score + findings) and
 * lets the member run a fresh check or hand a finding to the assistant
 * ("Fix with AI" -> prefill event; the assistant previews, nothing auto-applies).
 */
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, Info, Loader2, RefreshCw, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { askWebsiteAssistant } from '@/components/website-voice-panel';
import type { HealthFinding } from '@/lib/website-health-report';

type Report = { id: string; createdAt: string; score: number; findings: HealthFinding[]; source: string };

const scoreTone = (s: number) => (s >= 85 ? 'text-green-700' : s >= 60 ? 'text-amber-700' : 'text-red-700');

export function WebsiteHealthDialog({ open, onOpenChange, canUseAi, onFix }: { open: boolean; onOpenChange: (o: boolean) => void; canUseAi: boolean; onFix?: () => void }) {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website-health-report', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not load the report.');
      setReport(data.report || null);
      setError(null);
    } catch (e: any) {
      setError(e?.message || 'Could not load the report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (open) void load(); }, [open, load]);

  const run = async () => {
    setRunning(true);
    try {
      const res = await fetch('/api/website-health-report', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not run the check.');
      setReport(data.report);
      setError(null);
    } catch (e: any) {
      setError(e?.message || 'Could not run the check.');
    } finally {
      setRunning(false);
    }
  };

  const fix = (f: HealthFinding) => {
    const text = f.fix || `${f.message} Please fix this.`;
    onFix?.();
    setTimeout(() => askWebsiteAssistant(text, false), 500);
  };

  const Icon = ({ s }: { s: HealthFinding['severity'] }) => s === 'error'
    ? <AlertCircle className="h-4 w-4 text-red-600 shrink-0" aria-label="Needs attention" />
    : s === 'warning' ? <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-label="Worth fixing" />
    : <Info className="h-4 w-4 text-sky-600 shrink-0" aria-label="Suggestion" />;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Site health</DialogTitle>
          <DialogDescription>A monthly check of your website: missing pieces, broken booking links and copy that is going stale. Fixes are previewed by the assistant — nothing changes until you keep it.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
        ) : report ? (
          <div className="space-y-3">
            <div className="flex items-end justify-between gap-3 rounded-xl border bg-muted/40 p-3">
              <div>
                <p className={`text-3xl font-semibold ${scoreTone(report.score)}`}>{report.score}<span className="text-sm font-normal text-muted-foreground">/100</span></p>
                <p className="text-xs text-muted-foreground">Checked {new Date(report.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}{report.source === 'scheduled' ? ' · automatic monthly check' : ''}</p>
              </div>
              <Button size="sm" variant="outline" className="min-h-[44px]" onClick={() => void run()} disabled={running}>
                {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Run again
              </Button>
            </div>
            {report.findings.length ? (
              <ul className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
                {report.findings.map(f => (
                  <li key={f.id} className="flex items-start gap-2 rounded-lg border p-3 text-sm">
                    <Icon s={f.severity} />
                    <div className="min-w-0 flex-1">
                      <p>{f.message}</p>
                      <p className="text-xs text-muted-foreground capitalize">{f.section}</p>
                    </div>
                    {canUseAi && (
                      <Button size="sm" variant="ghost" className="min-h-[44px] shrink-0 text-[#1c6d41] hover:bg-[#23864f]/10" onClick={() => fix(f)}>
                        <Wand2 className="mr-1.5 h-4 w-4" />Fix with AI
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-green-700">Nothing to fix right now. Nice work.</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">No report yet. Run your first check now; it takes about ten seconds.</p>
            <Button className="min-h-[44px]" style={{ backgroundColor: '#23864f' }} onClick={() => void run()} disabled={running}>
              {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Run health check
            </Button>
          </div>
        )}
        {error ? <p className="text-xs text-red-600" role="alert">{error}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
