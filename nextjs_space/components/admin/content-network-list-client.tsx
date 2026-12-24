'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Send, Archive, ArchiveRestore, RefreshCw, AlertTriangle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

const ACCENT = '#23864f';

type NetworkRow = {
  id: string;
  name: string;
  enabledCount: number;
  latestCampaign: string | null;
  planningDate: string | null;
  updatedAt: string;
};

export function ContentNetworkListClient() {
  const { toast } = useToast();
  const [rows, setRows] = useState<NetworkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async (archived: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/content-network/networks?archived=${archived ? '1' : '0'}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      setRows(data.networks || []);
    } catch (e: any) {
      setError(e?.message || 'Could not load networks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(showArchived);
  }, [load, showArchived]);

  async function createNetwork(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const res = await fetch('/api/admin/content-network/networks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || 'Could not create network.');
      setName('');
      toast({ title: 'Distribution created', description: trimmed });
      await load(false);
      setShowArchived(false);
    } catch (e: any) {
      toast({ title: 'Could not create', description: e?.message, variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  }

  async function setArchived(id: string, archived: boolean) {
    try {
      const res = await fetch(`/api/admin/content-network/networks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      });
      if (!res.ok) throw new Error('Update failed');
      toast({ title: archived ? 'Archived' : 'Restored' });
      await load(showArchived);
    } catch (e: any) {
      toast({ title: 'Action failed', description: e?.message, variant: 'destructive' });
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: ACCENT }}>
            <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: ACCENT }} />
            Distribution
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900">Content Network</h1>
          <p className="mt-2 max-w-2xl text-sm text-gray-600">
            One article. Fresh perspectives across your networks. Each platform gets a distinct angle, a unique
            perspective and a length suited to its audience &mdash; all grounded in your original article. This is
            not article spinning.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)} className="shrink-0">
          {showArchived ? <ArchiveRestore className="mr-1.5 h-4 w-4" /> : <Archive className="mr-1.5 h-4 w-4" />}
          {showArchived ? 'Show active' : 'Show archived'}
        </Button>
      </div>

      {!showArchived && (
        <form
          onSubmit={createNetwork}
          className="mt-6 rounded-xl border p-5"
          style={{ borderColor: `${ACCENT}33`, background: `${ACCENT}0a` }}
        >
          <label className="text-sm font-medium text-gray-900">New Distribution</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Send className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Spring product launch"
                className="pl-9"
                maxLength={120}
              />
            </div>
            <Button type="submit" disabled={creating || !name.trim()} style={{ background: ACCENT }}>
              {creating ? <RefreshCw className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
              Create Distribution
            </Button>
          </div>
        </form>
      )}

      <div className="mt-6">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-44 w-full rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-8 text-center">
            <AlertTriangle className="h-6 w-6 text-red-500" />
            <p className="text-sm text-red-700">{error}</p>
            <Button variant="outline" size="sm" onClick={() => load(showArchived)}>
              <RefreshCw className="mr-1.5 h-4 w-4" /> Try again
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center text-sm text-gray-500">
            {showArchived ? 'No archived networks.' : 'No networks yet. Create your first distribution above.'}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((n) => (
              <div key={n.id} className="flex flex-col rounded-xl border bg-white p-5" style={{ borderColor: `${ACCENT}22` }}>
                <h3 className="text-base font-semibold" style={{ color: ACCENT }}>{n.name}</h3>
                <p className="mt-0.5 text-xs text-gray-500">{n.enabledCount} destination{n.enabledCount === 1 ? '' : 's'} enabled</p>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-gray-500">Latest campaign</dt>
                    <dd className="truncate text-gray-900">{n.latestCampaign || 'None yet'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-gray-500">Planning date (no dispatch)</dt>
                    <dd className="text-gray-900">
                      {n.planningDate ? new Date(n.planningDate).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' }) : 'Not set'}
                    </dd>
                  </div>
                </dl>
                <div className="mt-4 flex gap-2">
                  <Button asChild size="sm" className="flex-1" style={{ background: ACCENT }}>
                    <Link href={`/admin/future-roadmaps/content-network/networks/${n.id}`}>Open</Link>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setArchived(n.id, !showArchived)}>
                    {showArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
