'use client';

/**
 * Bulk "Find details" for the referral contacts list.
 * Shows a select toggle, the "Find details for N selected" action and a
 * progress strip that keeps the queue moving while the page is open.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Search, CheckSquare, X } from 'lucide-react';
import { toast } from 'sonner';

export const MAX_BULK = 100;

interface Counts { queued: number; waitingForTomorrow: number; running: number; doneLast24h: number; failedLast24h: number }
interface Quota { limit: number | null; used: number; remaining: number | null; resetsAt: string }

export function BulkFindDetails({
  selectMode,
  onToggleSelectMode,
  selectedIds,
  onSelectMissingEmail,
  onClearSelection,
  onProgress,
}: {
  selectMode: boolean;
  onToggleSelectMode: () => void;
  selectedIds: string[];
  /** Select every real contact that has no email yet (up to the bulk limit). */
  onSelectMissingEmail: () => void;
  onClearSelection: () => void;
  /** Called whenever a batch of contacts finished, so the list can refresh. */
  onProgress: () => void;
}) {
  const [starting, setStarting] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [polling, setPolling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPolling(false);
  }, []);

  const tickRef = useRef<(() => Promise<void>) | null>(null);
  const tick = useCallback(async () => {
    try {
      const res = await fetch('/api/referral-contacts/enrich-bulk?process=1', { cache: 'no-store' });
      if (!res.ok) { stop(); return; }
      const body = await res.json();
      setCounts(body.counts ?? null);
      setQuota(body.quota ?? null);
      if ((body.processed ?? 0) > 0) onProgress();
      if ((body.counts?.queued ?? 0) > 0 || (body.counts?.running ?? 0) > 0) {
        timer.current = setTimeout(() => tickRef.current?.(), 6000);
      } else {
        stop();
        onProgress();
      }
    } catch (err) {
      console.error('[bulk-find] progress failed', err);
      stop();
    }
  }, [onProgress, stop]);
  useEffect(() => { tickRef.current = tick; }, [tick]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const start = async () => {
    if (!selectedIds.length) return;
    setStarting(true);
    try {
      const res = await fetch('/api/referral-contacts/enrich-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactIds: selectedIds.slice(0, MAX_BULK) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(body?.error || 'Could not start the search.'); return; }
      setCounts(body.counts ?? null);
      setQuota(body.quota ?? null);
      const n = (body.queued ?? 0) + (body.alreadyQueued ?? 0);
      toast.success(`Searching ${n} contact${n === 1 ? '' : 's'}. Results appear as they finish.`);
      onClearSelection();
      onProgress();
      if ((body.counts?.queued ?? 0) > 0 || (body.counts?.running ?? 0) > 0) {
        setPolling(true);
        timer.current = setTimeout(tick, 6000);
      }
    } catch (err) {
      console.error('[bulk-find] start failed', err);
      toast.error('Could not start the search.');
    } finally {
      setStarting(false);
    }
  };

  const active = counts && (counts.queued > 0 || counts.running > 0 || counts.waitingForTomorrow > 0);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={selectMode ? 'secondary' : 'outline'} size="sm" className="gap-1.5 text-xs" onClick={onToggleSelectMode}>
          {selectMode ? <X className="w-3.5 h-3.5" /> : <CheckSquare className="w-3.5 h-3.5" />}
          {selectMode ? 'Done selecting' : 'Select contacts'}
        </Button>
        {selectMode && (
          <>
            <Button variant="outline" size="sm" className="text-xs" onClick={onSelectMissingEmail}>Select all missing an email</Button>
            <Button
              size="sm"
              className="gap-1.5 text-xs bg-[#23864f] hover:bg-[#1c6d41] text-white"
              disabled={!selectedIds.length || starting}
              onClick={start}
            >
              {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              Find details for {selectedIds.length} selected
            </Button>
            {selectedIds.length > MAX_BULK && (
              <span className="text-[11px] text-amber-700">Only the first {MAX_BULK} will be searched.</span>
            )}
          </>
        )}
      </div>
      {active && counts && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[#23864f]/5 border border-[#23864f]/15 px-3 py-2 text-[11px] text-muted-foreground">
          {polling && <Loader2 className="w-3 h-3 animate-spin text-[#23864f]" />}
          {counts.running > 0 && <span>{counts.running} searching now</span>}
          {counts.queued > 0 && <span>{counts.queued} waiting</span>}
          {counts.waitingForTomorrow > 0 && <span>{counts.waitingForTomorrow} will run tomorrow (daily allowance used)</span>}
          {counts.doneLast24h > 0 && <span>{counts.doneLast24h} finished today</span>}
          {quota && quota.limit !== null && <span>{quota.remaining} of {quota.limit} searches left today</span>}
        </div>
      )}
    </div>
  );
}
