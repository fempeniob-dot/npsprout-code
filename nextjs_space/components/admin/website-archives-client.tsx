'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Archive, Loader2, RefreshCw, RotateCcw, Globe, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type ArchiveItem = {
  id: string;
  label: string;
  slug: string;
  wasPublished: boolean;
  archivedAt: string;
  restoredAt: string | null;
  restoredBy: string | null;
  ownerEmail: string;
  ownerName: string;
  servicePageCount: number;
};

const fmt = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) + ' UTC';

export function WebsiteArchivesClient() {
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const load = useCallback(async (query = '') => {
    setLoading(true); setError('');
    try {
      const res = await fetch(`/api/admin/website-archives${query ? `?q=${encodeURIComponent(query)}` : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load archives');
      setItems(data.items || []);
    } catch (e) { const m = e instanceof Error ? e.message : 'Failed to load archives'; setError(m); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const restore = async (item: ArchiveItem) => {
    if (!window.confirm(`Restore “${item.label}” for ${item.ownerEmail}?\n\nThis replaces that user's CURRENT website (draft, published copy and service pages) with this archived version.`)) return;
    setRestoringId(item.id); setError('');
    try {
      const res = await fetch('/api/admin/website-archives', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Restore failed');
      toast.success(`Restored “${item.label}”`);
      await load(q);
    } catch (e) { const m = e instanceof Error ? e.message : 'Restore failed'; setError(m); toast.error(m); }
    finally { setRestoringId(null); }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 text-foreground">
      <header className="rounded-2xl bg-card p-5 shadow-sm">
        <h1 className="flex items-center gap-3 font-display text-2xl font-bold"><Archive className="text-primary" />Website Archives</h1>
        <p className="mt-2 text-sm text-muted-foreground">When a user deletes their website, the whole site is snapshotted here. Restore one to put that user's site back — draft, published copy and service pages.</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by practice, owner email or address" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') load(q); }} />
        </div>
        <Button variant="outline" onClick={() => load(q)} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Reload</Button>
      </div>

      {error && <div role="alert" className="rounded-xl bg-destructive/10 p-4 text-destructive">{error}</div>}
      {loading && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Loading archives…</p>}

      {!loading && !items.length && <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">No archived websites yet.</p>}

      <ul className="space-y-3">
        {items.map(item => (
          <li key={item.id} className="rounded-xl bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold"><Globe className="h-4 w-4 text-primary" />{item.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.ownerName ? `${item.ownerName} · ` : ''}{item.ownerEmail}</p>
                <p className="mt-1 text-xs text-muted-foreground">Address: /{item.slug} · {item.servicePageCount} service page{item.servicePageCount === 1 ? '' : 's'} · {item.wasPublished ? 'was published' : 'draft only'}</p>
                <p className="mt-1 text-xs text-muted-foreground">Archived {fmt(item.archivedAt)}{item.restoredAt ? ` · last restored ${fmt(item.restoredAt)}${item.restoredBy ? ` by ${item.restoredBy}` : ''}` : ''}</p>
              </div>
              <Button onClick={() => restore(item)} disabled={restoringId === item.id}>
                {restoringId === item.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
                Restore
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
