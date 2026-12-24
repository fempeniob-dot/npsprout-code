'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Gauge, Star, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

type PageSpeed = { ok: boolean; performance?: number; seo?: number; accessibility?: number; bestPractices?: number; lcpSeconds?: number; error?: string };
type Reviews = { ok: boolean; rating?: number; count?: number; mapsUrl?: string; error?: string };
type Snapshot = { checkedAt: string; url: string; pagespeed: PageSpeed; reviews: Reviews };

function scoreTone(v?: number) {
  if (v === undefined) return 'text-muted-foreground';
  if (v >= 90) return 'text-emerald-700';
  if (v >= 50) return 'text-amber-700';
  return 'text-red-700';
}

export function WebsiteHealthPanel({ published }: { published: boolean }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    fetch('/api/website-health', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(h => { if (h) setSnap(h.snapshot); })
      .catch(e => console.error('[website-health-panel]', e))
      .finally(() => setLoading(false));
  }, []);

  const runCheck = async () => {
    setRunning(true);
    try {
      const res = await fetch('/api/website-health', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Check failed');
      setSnap(data.snapshot);
      if (data.cached) toast.info('Showing your check from the last few minutes.');
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : 'Check failed');
    } finally { setRunning(false); }
  };

  const ps = snap?.pagespeed;
  const rv = snap?.reviews;

  return (
    <section className="rounded-xl border bg-background p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><Gauge className="h-5 w-5 text-primary" />Site health</h2>
          <p className="mt-1 text-sm text-muted-foreground">Google mobile speed and your Google rating.</p>
        </div>
        <Button size="sm" variant="outline" onClick={runCheck} disabled={!published || running}>
          {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}{running ? 'Checking...' : 'Run check'}
        </Button>
      </div>
      {loading ? <p role="status" className="text-sm text-muted-foreground">Loading...</p> : !snap ? (
        <p className="text-sm text-muted-foreground">{published ? 'Run a check to see your speed scores and Google rating. It can take up to a minute.' : 'Publish your website to run a health check.'}</p>
      ) : (
        <>
          {ps?.ok ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['performance', 'Speed'], ['seo', 'SEO'], ['accessibility', 'Accessibility'], ['bestPractices', 'Best practices']] as const).map(([k, label]) => (
                <div key={k} className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 text-2xl font-semibold tabular-nums ${scoreTone(ps[k])}`}>{ps[k] ?? '—'}</p></div>
              ))}
            </div>
          ) : <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{ps?.error || 'Speed check unavailable.'}</p>}
          {ps?.ok && ps.lcpSeconds !== undefined && <p className="text-xs text-muted-foreground">Main content appears in about {ps.lcpSeconds}s on mobile.</p>}
          <div className="flex items-center gap-3 rounded-lg border p-3">
            <Star className="h-5 w-5 text-amber-500" />
            {rv?.ok ? (
              <p className="text-sm"><strong>{rv.rating ?? '—'}</strong> on Google from {(rv.count ?? 0).toLocaleString('en-US')} reviews{rv.mapsUrl && <> · <a href={rv.mapsUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">View</a></>}</p>
            ) : <p className="text-sm text-muted-foreground">{rv?.error || 'Rating unavailable.'} <Link href="/reviews" className="text-primary underline">Reviews</Link></p>}
          </div>
          <p className="text-xs text-muted-foreground">Last checked {new Date(snap.checkedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })} UTC</p>
        </>
      )}
    </section>
  );
}
