'use client';

/**
 * Admin Gmail-style reader for ONE user's combined inbound mail.
 * Left: message list. Right: reading pane. Merges the user's listings mailbox
 * (verification codes) and their provisioned outreach mailbox (real replies).
 * Read-only — admins find the email they need themselves.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ArrowLeft, RefreshCw, Inbox, Search, Mail, Tag, Copy } from 'lucide-react';

const ACCENT = '#23864f';
const INK = '#14362a';

type Msg = {
  id: string;
  source: 'listings' | 'outreach';
  fromName: string | null;
  fromEmail: string;
  toAddress: string;
  subject: string;
  snippet: string;
  body: string;
  html: string | null;
  codes: string[];
  receivedAt: string;
  readAt: string | null;
};
type Data = {
  user: { id: string; name: string | null; email: string };
  listingsAddress: string | null;
  provisionedAddress: string | null;
  provisionedStatus: string | null;
  messages: Msg[];
};

function fmt(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
function initials(name: string | null, email: string) {
  const base = (name || email || '?').trim();
  const parts = base.split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || base[0]?.toUpperCase() || '?';
}

export default function EmailInboxViewer({ userId }: { userId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/admin/outreach/inbox?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || 'Failed to load inbox');
      setData(j);
      setSelected((s) => s || j.messages?.[0]?.id || null);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load inbox');
    } finally {
      setLoading(false);
    }
  }, [userId]);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const list = data?.messages || [];
    const term = q.trim().toLowerCase();
    if (!term) return list;
    return list.filter((m) =>
      [m.fromName, m.fromEmail, m.subject, m.snippet].filter(Boolean).some((v) => v!.toLowerCase().includes(term)),
    );
  }, [data, q]);

  const current = useMemo(() => (data?.messages || []).find((m) => m.id === selected) || null, [data, selected]);

  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); toast.success('Copied'); } catch { toast.error('Copy failed'); }
  };

  const who = data?.user ? (data.user.name || data.user.email) : '';

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link href="/admin/email?view=outreach"><ArrowLeft className="h-4 w-4" /> Back to Email Settings</Link>
        </Button>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: ACCENT }}>
          <Inbox className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold" style={{ color: INK }}>{who ? `${who}'s inbox` : 'Inbox'}</h1>
          <p className="truncate text-sm text-slate-500">
            {data?.provisionedAddress && <span className="font-mono">{data.provisionedAddress}</span>}
            {data?.provisionedAddress && data?.listingsAddress && <span className="mx-1.5 text-slate-300">·</span>}
            {data?.listingsAddress && <span className="font-mono">{data.listingsAddress}</span>}
            {!data?.provisionedAddress && !data?.listingsAddress && (loading ? 'Loading…' : 'No mailboxes for this user')}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} className="ml-auto"><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(280px,360px)_1fr]">
        {/* Message list */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="relative border-b border-slate-100 p-2.5">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input placeholder="Search mail…" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#23864f]" />
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {loading ? (
              <div className="space-y-2 p-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : filtered.length === 0 ? (
              <div className="px-4 py-16 text-center text-sm text-slate-400">No messages{q ? ' match your search' : ' yet'}.</div>
            ) : (
              <ul className="divide-y divide-slate-50">
                {filtered.map((m) => {
                  const active = m.id === selected;
                  const unread = !m.readAt;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(m.id)}
                        className={`flex w-full items-start gap-3 px-3 py-3 text-left transition hover:bg-slate-50 ${active ? 'bg-[#23864f]/[0.06]' : ''}`}
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white" style={{ background: m.source === 'outreach' ? ACCENT : '#0ea5a4' }}>
                          {initials(m.fromName, m.fromEmail)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className={`truncate text-sm ${unread ? 'font-bold text-[#14362a]' : 'font-medium text-slate-700'}`}>{m.fromName || m.fromEmail}</span>
                            <span className="ml-auto shrink-0 text-[11px] text-slate-400">{fmt(m.receivedAt)}</span>
                          </span>
                          <span className={`block truncate text-sm ${unread ? 'font-semibold text-[#14362a]' : 'text-slate-600'}`}>{m.subject}</span>
                          <span className="block truncate text-xs text-slate-400">{m.snippet}</span>
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium" style={{ background: m.source === 'outreach' ? '#ecf8f1' : '#e6fbfa', color: m.source === 'outreach' ? ACCENT : '#0f766e' }}>
                            <Tag className="h-2.5 w-2.5" /> {m.source === 'outreach' ? 'Outreach' : 'Listings'}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Reading pane */}
        <div className="min-h-[60vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {!current ? (
            <div className="flex h-full flex-col items-center justify-center p-10 text-center text-slate-400">
              <Mail className="mb-3 h-10 w-10" />
              <p className="text-sm">{loading ? 'Loading…' : 'Select a message to read it.'}</p>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="border-b border-slate-100 p-5">
                <div className="mb-2 flex items-start gap-2">
                  <h2 className="text-lg font-bold" style={{ color: INK }}>{current.subject}</h2>
                  <span className="ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: current.source === 'outreach' ? '#ecf8f1' : '#e6fbfa', color: current.source === 'outreach' ? ACCENT : '#0f766e' }}>{current.source === 'outreach' ? 'Outreach' : 'Listings'}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">{current.fromName || current.fromEmail}</span>
                  <span className="text-slate-400">&lt;{current.fromEmail}&gt;</span>
                  <span className="ml-auto text-xs text-slate-400">{new Date(current.receivedAt).toLocaleString('en-US')}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">to <span className="font-mono">{current.toAddress}</span></p>
                {current.codes.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {current.codes.map((c) => (
                      <button key={c} type="button" onClick={() => copy(c)} className="inline-flex items-center gap-2 rounded-lg border border-[#23864f]/30 bg-[#23864f]/[0.07] px-3 py-1.5 font-mono text-lg font-semibold tracking-[0.2em] text-[#14362a] hover:bg-[#23864f]/15" aria-label={`Copy code ${c}`}>
                        {c} <Copy className="h-3.5 w-3.5 text-[#23864f]" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {current.html ? (
                  <iframe title="email" sandbox="" className="h-[55vh] w-full rounded-md border border-slate-100 bg-white" srcDoc={current.html} />
                ) : (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">{current.body || current.snippet}</pre>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
