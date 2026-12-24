'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Globe, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Item = {
  id: string;
  slug: string;
  published: boolean;
  customDomain: string;
  customDomainStatus: 'requested' | 'verified' | 'connected';
  customDomainRequestedAt: string | null;
  customDomainCheckedAt: string | null;
  customDomainVerifiedAt: string | null;
  customDomainCheck: { cname: boolean; txt: boolean; foundCname: string | null } | null;
  user: { email: string; name: string | null; plan: string | null };
};

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) + ' UTC' : '—');
const LABEL: Record<Item['customDomainStatus'], string> = { requested: 'Waiting for records', verified: 'Verified — activate', connected: 'Live' };

export function CustomDomainsClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/custom-domains', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setItems(data.items || []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (item: Item, action: 'check' | 'activate' | 'deactivate') => {
    if (action === 'activate' && !window.confirm(`Activate ${item.customDomain}?\n\nOnly do this after the hostname has been added at the host and HTTPS is issued. The member's site links will switch to this domain.`)) return;
    setBusy(item.id + action);
    try {
      const res = await fetch('/api/admin/custom-domains', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id, action }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setItems((prev) => prev.map((p) => (p.id === item.id ? data.item : p)));
      if (action === 'check') toast.message(data.item.customDomainStatus === 'verified' || data.item.customDomainStatus === 'connected' ? 'Records found' : 'Records not found yet');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 text-foreground">
      <header className="rounded-2xl bg-card p-5 shadow-sm">
        <h1 className="flex items-center gap-3 font-display text-2xl font-bold"><Globe className="text-primary" />Custom Domains</h1>
        <p className="mt-1 text-sm text-muted-foreground">Member domains move from Waiting to Verified on their own as DNS resolves (checked hourly). Activate once the hostname is added at the host.</p>
      </header>

      {loading ? (
        <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading</p>
      ) : items.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">No member has added a domain yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl bg-card shadow-sm">
          {items.map((it) => {
            const c = it.customDomainCheck;
            return (
              <li key={it.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`https://${it.customDomain}`} target="_blank" rel="noreferrer" className="font-mono text-sm font-medium hover:underline">{it.customDomain}</a>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${it.customDomainStatus === 'connected' ? 'bg-primary/10 text-primary' : it.customDomainStatus === 'verified' ? 'bg-amber-100 text-amber-800' : 'bg-muted text-muted-foreground'}`}>{LABEL[it.customDomainStatus]}</span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {it.user.name || it.user.email} · {it.user.email} · {it.user.plan || 'free'} · <a href={`/practice/${it.slug}`} target="_blank" rel="noreferrer" className="hover:underline">/practice/{it.slug}</a>{it.published ? '' : ' (unpublished)'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    CNAME {c ? (c.cname ? 'ok' : `missing${c.foundCname ? ` (found ${c.foundCname})` : ''}`) : 'unchecked'} · TXT {c ? (c.txt ? 'ok' : 'missing') : 'unchecked'} · checked {fmt(it.customDomainCheckedAt)} · added {fmt(it.customDomainRequestedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={busy === it.id + 'check'} onClick={() => act(it, 'check')}>Check DNS</Button>
                  {it.customDomainStatus === 'verified' && <Button size="sm" disabled={busy === it.id + 'activate'} onClick={() => act(it, 'activate')}>Activate</Button>}
                  {it.customDomainStatus === 'connected' && <Button size="sm" variant="ghost" disabled={busy === it.id + 'deactivate'} onClick={() => act(it, 'deactivate')}>Deactivate</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
