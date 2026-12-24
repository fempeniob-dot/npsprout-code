'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Stats { days: number; sent: number; delivered: number; opened: number; replied: number; bounced: number; failed: number; openRate: number | null; campaigns: Array<{ id: string; name: string }> }

/** Sent · Delivered · Opened (open rate) · Replied · Bounced for the last 30 days, from OutreachEmail rows only. */
export function OutreachStatsStrip({ refreshKey = 0 }: { refreshKey?: number }) {
  const [campaign, setCampaign] = useState('all');
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/referral-contacts/outreach-stats?days=30${campaign !== 'all' ? `&campaign=${encodeURIComponent(campaign)}` : ''}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d) setStats(d); })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [campaign, refreshKey]);

  if (!stats || (stats.sent === 0 && stats.failed === 0 && campaign === 'all' && stats.campaigns.length === 0)) return null;

  const cells: Array<{ label: string; value: string; tone: string }> = [
    { label: 'Sent', value: String(stats.sent), tone: 'text-forest' },
    { label: 'Delivered', value: String(stats.delivered), tone: 'text-violet-700 dark:text-violet-300' },
    { label: 'Opened', value: stats.openRate === null ? String(stats.opened) : `${stats.opened} · ${stats.openRate}%`, tone: 'text-emerald-700 dark:text-emerald-300' },
    { label: 'Replied', value: String(stats.replied), tone: 'text-emerald-800 dark:text-emerald-200' },
    { label: 'Bounced', value: String(stats.bounced), tone: stats.bounced ? 'text-red-700 dark:text-red-300' : 'text-muted-foreground' },
  ];
  if (stats.failed > 0) cells.push({ label: 'Failed to send', value: String(stats.failed), tone: 'text-red-700 dark:text-red-300' });

  return (
    <div data-coach="outreach-stats" className="mb-4 flex flex-col gap-3 rounded-[20px] border border-line bg-white p-4 shadow-soft dark:bg-card sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Last 30 days</span>
        {cells.map((c) => (
          <span key={c.label} className="flex items-baseline gap-1.5">
            <span className={`text-lg font-semibold tabular-nums ${c.tone}`}>{c.value}</span>
            <span className="text-xs text-muted-foreground">{c.label}</span>
          </span>
        ))}
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
      </div>
      {(stats.campaigns.length > 0 || campaign !== 'all') && (
        <Select value={campaign} onValueChange={setCampaign}>
          <SelectTrigger className="h-8 w-full rounded-full text-xs sm:w-56" aria-label="Filter by campaign"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All emails</SelectItem>
            <SelectItem value="one_off">One-off emails</SelectItem>
            {stats.campaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
