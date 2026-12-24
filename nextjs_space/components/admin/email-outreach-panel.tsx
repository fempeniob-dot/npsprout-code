'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Ban, Loader2, Send, Trash2 } from 'lucide-react';

interface Suppression {
  id: string;
  email: string;
  reason: string | null;
  scope: 'member' | 'global';
  member: string | null;
  createdAt: string;
}

interface AdminOutreach {
  sandbox: boolean;
  inboundLive: boolean;
  suppressions: Suppression[];
  last30Days: Record<string, number>;
  sequenceRuns: Record<string, number>;
}

const STATUS_ORDER = ['sent', 'delivered', 'opened', 'clicked', 'replied', 'bounced', 'unsubscribed', 'failed', 'skipped', 'scheduled', 'test'];

function fmtD(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** Admin controls for the Email Outreach pillar: sandbox switch, 30-day totals and the global suppression list. */
export function EmailOutreachPanel() {
  const [data, setData] = useState<AdminOutreach | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [confirmLive, setConfirmLive] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/outreach', { cache: 'no-store' });
      if (!res.ok) { setError('Could not load email outreach settings.'); return; }
      setData(await res.json());
      setError(null);
    } catch (e) {
      console.error('[admin/outreach] load failed', e);
      setError('Could not load email outreach settings.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const act = async (payload: Record<string, unknown>, key: string, okMsg?: string) => {
    setBusy(key);
    try {
      const res = await fetch('/api/admin/outreach', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d.error || 'Action failed'); return false; }
      if (okMsg) toast.success(okMsg);
      await load();
      return true;
    } finally { setBusy(null); }
  };

  const toggleSandbox = async (confirm = false) => {
    if (!data) return;
    if (data.sandbox && !data.inboundLive && !confirm) { setConfirmLive(true); return; }
    const ok = await act({ action: 'sandbox', enabled: !data.sandbox, ...(confirm ? { confirm: true } : {}) }, 'sandbox', data.sandbox ? 'Email outreach is now live.' : 'Email outreach is back in sandbox.');
    if (ok) setConfirmLive(false);
  };

  const suppress = async () => {
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { toast.error('Enter a valid email address.'); return; }
    const ok = await act({ action: 'suppress', email: value, reason: reason.trim() || undefined }, 'suppress', `${value} will never receive outreach again.`);
    if (ok) { setEmail(''); setReason(''); }
  };

  const totals = data ? STATUS_ORDER.filter((s) => data.last30Days[s]).map((s) => [s, data.last30Days[s]] as const) : [];
  const runs = data ? Object.entries(data.sequenceRuns) : [];

  return (
    <section className="rounded-xl border border-[#181e25]/10 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#181e25]/5 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#181e25]"><Send className="h-4 w-4 text-[#23864f]" /> Email outreach</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/60">Introduction emails members send to nearby practices. Sandbox routes every send to the member&apos;s own inbox and marks it as a test.</p>
        </div>
        {data && (
          <Button type="button" size="sm" variant="outline" className="gap-1.5 border-[#181e25]/15" disabled={busy === 'sandbox'}
            onClick={() => toggleSandbox()}>
            {busy === 'sandbox' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {data.sandbox ? 'Sandbox on — switch live' : 'Live — switch to sandbox'}
          </Button>
        )}
      </div>

      <div className="space-y-4 px-5 py-4">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
        {data && (
          <p className={`flex items-center gap-2 text-xs ${data.inboundLive ? 'text-emerald-800' : 'text-[#181e25]/70'}`}>
            <span className={`h-2 w-2 shrink-0 rounded-full ${data.inboundLive ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden />
            {data.inboundLive
              ? 'Incoming mail is working: replies land in members’ Inbox.'
              : 'Incoming mail is not set up yet (Forward Email, see the card above). Replies go to members’ own email until it is.'}
          </p>
        )}
        {confirmLive && data?.sandbox && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-3 text-xs text-amber-950">
            <p className="font-semibold">Go live before incoming mail works?</p>
            <p className="mt-1">Emails will reach real practices now, but their replies go to each member’s own email and the in-app Inbox stays empty. Directory sign-up addresses can&apos;t receive codes yet either. Finish the Forward Email setup first if you can.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button type="button" size="sm" className="h-8 gap-1.5 bg-amber-600 text-white hover:bg-amber-700" disabled={busy === 'sandbox'} onClick={() => toggleSandbox(true)}>
                {busy === 'sandbox' && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Go live anyway
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-8 border-amber-300" onClick={() => setConfirmLive(false)}>Keep sandbox on</Button>
            </div>
          </div>
        )}
        {data?.sandbox && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Sandbox mode: nothing reaches a real referral partner. Members see a test-mode banner in the composer and every email is logged with status <span className="font-mono">test</span>.</p>
        )}
        {data && !data.sandbox && (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">Live: emails go to the real recipients, with the member as the sender name and their address as reply-to.</p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#181e25]/10 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#181e25]/50">Last 30 days</p>
            {totals.length === 0 ? <p className="mt-1 text-xs text-[#181e25]/55">No outreach emails yet.</p> : (
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#181e25]/75">
                {totals.map(([s, n]) => <li key={s}><span className="tabular-nums font-semibold text-[#181e25]">{n}</span> {s}</li>)}
              </ul>
            )}
          </div>
          <div className="rounded-lg border border-[#181e25]/10 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#181e25]/50">Sequence runs</p>
            {runs.length === 0 ? <p className="mt-1 text-xs text-[#181e25]/55">No sequences running.</p> : (
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#181e25]/75">
                {runs.map(([s, n]) => <li key={s}><span className="tabular-nums font-semibold text-[#181e25]">{n}</span> {s}</li>)}
              </ul>
            )}
          </div>
        </div>

        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#181e25]"><Ban className="h-3.5 w-3.5" /> Suppression list</p>
          <p className="mt-0.5 text-xs text-[#181e25]/60">Addresses that must never be emailed again. Members&apos; own unsubscribes and bounces appear here automatically; add a global block for complaints.</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@practice.com" type="email" className="h-9 text-sm" />
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" className="h-9 text-sm" />
            <Button type="button" size="sm" className="h-9 shrink-0" disabled={busy === 'suppress' || !email.trim()} onClick={suppress}>
              {busy === 'suppress' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Block address'}
            </Button>
          </div>
          {data && data.suppressions.length > 0 && (
            <ul className="mt-3 divide-y divide-[#181e25]/5 rounded-lg border border-[#181e25]/10">
              {data.suppressions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#181e25]">{s.email}</p>
                    <p className="text-[#181e25]/55">{s.scope === 'global' ? 'Global' : `Member: ${s.member || 'unknown'}`}{s.reason ? ` · ${s.reason}` : ''} · {fmtD(s.createdAt)}</p>
                  </div>
                  <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 text-red-700 hover:bg-red-50" disabled={busy === s.id}
                    onClick={() => act({ action: 'unsuppress', id: s.id }, s.id, `${s.email} can be emailed again.`)}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
