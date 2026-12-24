'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { AtSign, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';

interface FeStatus {
  configured: boolean;
  webhookKeySet: boolean;
  sharedKeySet: boolean;
  domain: string;
  webhookUrl: string | null;
  webhookProblem: string | null;
  inboundLive: boolean;
  counts: { listings: number; listingsAliased: number; replies: number; repliesAliased: number };
  domainAdded?: boolean;
  domainInfo?: { plan: string | null; hasMx: boolean | null; hasTxt: boolean | null; zoneFile: string | null };
  catchAll?: { present: boolean; enabled?: boolean; toApp?: boolean; otherRecipients?: string[] };
  apiError?: string;
}

function Row({ ok, label, hint }: { ok: boolean | null | undefined; label: string; hint?: string }) {
  const color = ok ? 'bg-emerald-500' : ok === false ? 'bg-amber-500' : 'bg-[#181e25]/25';
  return (
    <li className="flex items-start gap-2 text-xs text-[#181e25]/80">
      <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${color}`} aria-hidden />
      <span>{label}{hint && <span className="block text-[#181e25]/55">{hint}</span>}</span>
    </li>
  );
}

/** Admin card for Forward Email: catch-all + one alias per member address on the listings domain. */
export function ForwardEmailPanel() {
  const [data, setData] = useState<FeStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/forward-email', { cache: 'no-store' });
      if (!res.ok) { setError('Could not load Forward Email status.'); return; }
      setData(await res.json());
      setError(null);
    } catch (e) {
      console.error('[admin/forward-email] load failed', e);
      setError('Could not load Forward Email status.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (action: 'sync' | 'verify') => {
    setBusy(action);
    try {
      const res = await fetch('/api/admin/forward-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      const d = await res.json().catch(() => ({}));
      if (action === 'verify') {
        if (d.ok) toast.success(d.message || 'DNS records look good.');
        else toast.error(d.error || 'DNS records are not verified yet.');
      } else if (!res.ok) {
        toast.error(d.error || 'Sync failed');
      } else {
        const parts = [`Catch-all ready`, `${d.created} address${d.created === 1 ? '' : 'es'} registered`];
        if (d.remaining) parts.push(`${d.remaining} left (run again)`);
        if (d.failed) toast.warning(`${parts.join(' · ')}. ${d.failed} failed: ${d.firstError}`);
        else toast.success(parts.join(' · '));
      }
      await load();
    } catch (e) {
      console.error('[admin/forward-email] action failed', e);
      toast.error('Could not reach the server.');
    } finally { setBusy(null); }
  };

  const c = data?.counts;
  const total = c ? c.listings + c.replies : 0;
  const aliased = c ? c.listingsAliased + c.repliesAliased : 0;

  return (
    <section className="rounded-xl border border-[#181e25]/10 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#181e25]/5 px-5 py-4">
        <div className="max-w-xl">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#181e25]"><AtSign className="h-4 w-4 text-[#23864f]" /> Listings email (Forward Email)</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/60">
            Every address on <span className="font-mono">@{data?.domain || 'npcollaborator.io'}</span> is delivered into the app by a catch-all, and each member&apos;s sign-up and reply address is registered as its own alias so the team can sign directories up for them.
          </p>
        </div>
        {data?.configured && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" className="min-h-[44px] gap-1.5 border-[#181e25]/15 sm:min-h-0" disabled={!!busy} onClick={() => run('verify')}>
              {busy === 'verify' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Check DNS
            </Button>
            <Button type="button" size="sm" className="min-h-[44px] gap-1.5 sm:min-h-0" disabled={!!busy || !!data.webhookProblem} onClick={() => run('sync')}>
              {busy === 'sync' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Sync now
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3 px-5 py-4">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
        {!data && !error && <p className="flex items-center gap-2 text-xs text-[#181e25]/60"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking…</p>}
        {data && !data.configured && (
          <div className="rounded-lg bg-amber-50 px-3 py-3 text-xs text-amber-950">
            <p className="font-semibold">Not connected yet</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-4">
              <li>Create a Forward Email account on a paid plan (Enhanced Protection or higher; API access needs it).</li>
              <li>Add <span className="font-mono">{data.domain}</span> and set its MX records to <span className="font-mono">mx1.forwardemail.net</span> and <span className="font-mono">mx2.forwardemail.net</span> (priority 10) plus the verification TXT record.</li>
              <li>Save the API token (My Account → Security) and the webhook key (Domains → Settings) in the app settings, then press Sync now on the published site.</li>
            </ol>
          </div>
        )}
        {data?.configured && (
          <ul className="space-y-2">
            {data.apiError && <Row ok={false} label="Forward Email API error" hint={data.apiError} />}
            <Row ok={data.domainAdded ?? null} label={data.domainAdded ? `${data.domain} is added to Forward Email` : `${data.domain} is not added yet`} hint={data.domainAdded ? (data.domainInfo?.plan ? `Plan: ${data.domainInfo.plan}` : undefined) : 'Sync now adds it for you.'} />
            {data.domainAdded && <Row ok={data.domainInfo?.hasMx ?? null} label={data.domainInfo?.hasMx ? 'MX records point to Forward Email' : 'MX records not detected yet'} hint={data.domainInfo?.hasMx ? undefined : 'Add the DNS records below, then press Check DNS.'} />}
            <Row ok={data.catchAll ? !!(data.catchAll.present && data.catchAll.toApp && data.catchAll.enabled) : null}
              label={data.catchAll?.present ? (data.catchAll.toApp ? 'Catch-all (*) delivers to the app' : 'Catch-all exists but does not point to the app') : 'Catch-all not created yet'}
              hint={data.catchAll?.otherRecipients?.length ? `Also forwards to: ${data.catchAll.otherRecipients.join(', ')}` : undefined} />
            <Row ok={total === 0 ? null : aliased === total} label={`${aliased} of ${total} member addresses registered as aliases`} hint={c ? `${c.listingsAliased}/${c.listings} sign-up · ${c.repliesAliased}/${c.replies} reply addresses` : undefined} />
            <Row ok={data.webhookKeySet || data.sharedKeySet} label={data.webhookKeySet ? 'Webhook signatures are checked' : data.sharedKeySet ? 'Webhook protected by a shared key' : 'Webhook is not protected'} />
            <Row ok={data.inboundLive} label={data.inboundLive ? 'Mail has arrived: inbound is live' : 'No mail received yet'} />
          </ul>
        )}
        {data?.configured && data.webhookProblem && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{data.webhookProblem}</p>}
        {data?.configured && data.domainInfo?.zoneFile && !data.domainInfo.hasMx && (
          <details className="rounded-lg border border-[#181e25]/10 p-3">
            <summary className="cursor-pointer text-xs font-semibold text-[#181e25]">DNS records to add</summary>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-[#181e25]/80">{data.domainInfo.zoneFile}</pre>
          </details>
        )}
        {data?.webhookUrl && <p className="break-all text-[11px] text-[#181e25]/50">Webhook: <span className="font-mono">{data.webhookUrl}</span></p>}
      </div>
    </section>
  );
}
