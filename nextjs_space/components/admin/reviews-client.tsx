'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Star } from 'lucide-react';

type Review = {
  id: string;
  authorName: string | null;
  rating: number;
  text: string | null;
  publishedAt: string;
  replyDraft: string | null;
  replyText: string | null;
  replyStatus: 'needs_reply' | 'drafted' | 'approved' | 'posted' | 'skipped';
  repliedAt: string | null;
};

type Request = {
  id: string;
  recipientName: string;
  email: string | null;
  phone: string | null;
  channel: 'email' | 'sms';
  status: 'sent' | 'reminded' | 'reviewed' | 'failed';
  sentAt: string;
  remindedAt: string | null;
  error: string | null;
};

type Data = {
  connected: boolean;
  placeId: string | null;
  place: { name: string; rating: number | null; count: number; mapsUrl: string | null } | null;
  syncError: string | null;
  practiceName: string;
  reviewLink: string | null;
  reminderAfterDays: number;
  metrics: {
    avgRating: number | null;
    total: number;
    newThisMonth: number;
    requestsSent: number;
    requestsReviewedPct: number | null;
    medianReplyHours: number | null;
    needsReply: number;
  };
  reviews: Review[];
  requests: Request[];
};

type PlaceHit = { placeId: string; name: string; address: string; rating?: number; count?: number };

const DAY = 86_400_000;

function ago(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  if (m < 12) return m <= 1 ? 'a month ago' : `${m} months ago`;
  const y = Math.floor(d / 365);
  return y <= 1 ? 'a year ago' : `${y} years ago`;
}

function hours(h: number | null) {
  if (h == null) return '—';
  if (h < 1) return '< 1 hour';
  if (h < 36) return `${Math.round(h)} hours`;
  return `${Math.round(h / 24)} days`;
}

function Stars({ n, size = 13 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-px text-amber-500" aria-label={`${n} stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= n ? 'fill-current' : 'text-neutral-300'} strokeWidth={1.5} />
      ))}
    </span>
  );
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Something went wrong.');
  return data as T;
}

const pill = 'inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors disabled:opacity-50';
const primary = `${pill} bg-primary text-white hover:bg-brand-700`;
const quiet = `${pill} border border-line bg-white text-foreground hover:bg-paper`;
const link = 'text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50';
const field = 'h-10 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none placeholder:text-neutral-400 focus:border-primary';

export function AdminReviewsClient() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');

  const load = useCallback(async (sync = false) => {
    try {
      if (sync) setSyncing(true);
      const d = await api<Data>(`/api/admin/reviews${sync ? '?sync=1' : ''}`);
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load reviews.');
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patchReview = (r: Review) => setData((d) => (d ? { ...d, reviews: d.reviews.map((x) => (x.id === r.id ? r : x)) } : d));
  const upsertRequest = (r: Request) =>
    setData((d) => {
      if (!d) return d;
      const exists = d.requests.some((x) => x.id === r.id);
      return { ...d, requests: exists ? d.requests.map((x) => (x.id === r.id ? r : x)) : [r, ...d.requests] };
    });
  const dropRequest = (id: string) => setData((d) => (d ? { ...d, requests: d.requests.filter((x) => x.id !== id) } : d));

  const visible = useMemo(() => {
    if (!data) return [];
    if (filter === 'open') return data.reviews.filter((r) => r.replyStatus === 'needs_reply' || r.replyStatus === 'drafted');
    if (filter === 'done') return data.reviews.filter((r) => r.replyStatus === 'approved' || r.replyStatus === 'posted');
    return data.reviews;
  }, [data, filter]);

  if (error && !data) {
    return <div className="mx-auto max-w-6xl p-4 text-sm text-muted-foreground">{error}</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Reviews</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {!data ? 'Loading…' : data.connected ? (
              <>
                Google · {data.place?.name || data.practiceName}
                {data.syncError ? ` · ${data.syncError}` : ''}
              </>
            ) : (
              'Connect your Google listing to pull in reviews and send requests.'
            )}
          </p>
        </div>
        {data?.connected && (
          <div className="flex items-center gap-4">
            <button type="button" className={link} disabled={syncing} onClick={() => void load(true)}>
              {syncing ? 'Syncing…' : 'Sync now'}
            </button>
            {data.place?.mapsUrl && (
              <a className={link} href={data.place.mapsUrl} target="_blank" rel="noreferrer">
                Open on Google
              </a>
            )}
            <button
              type="button"
              className={link}
              onClick={async () => {
                if (!window.confirm('Disconnect this listing? Saved reviews and requests stay.')) return;
                await api('/api/admin/reviews/connect', { method: 'DELETE' });
                void load();
              }}
            >
              Change listing
            </button>
          </div>
        )}
      </header>

      {data && !data.connected && <ConnectPanel onConnected={() => void load()} />}

      {data?.connected && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Average rating" value={data.metrics.avgRating != null ? data.metrics.avgRating.toFixed(1) : '—'} star note={`${data.metrics.total} on Google`} />
            <Tile label="New this month" value={String(data.metrics.newThisMonth)} note={data.metrics.needsReply ? `${data.metrics.needsReply} waiting for a reply` : 'All replied'} />
            <Tile
              label="Requests sent"
              value={String(data.metrics.requestsSent)}
              note={data.metrics.requestsReviewedPct != null ? `${data.metrics.requestsReviewedPct}% left a review` : 'None yet'}
            />
            <Tile label="Median reply time" value={hours(data.metrics.medianReplyHours)} note={data.metrics.medianReplyHours == null ? 'No replies yet' : 'From review to reply'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Latest reviews</h2>
                <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-8 rounded-full border border-line bg-white px-3 text-xs">
                  <option value="all">All</option>
                  <option value="open">Needs reply</option>
                  <option value="done">Replied</option>
                </select>
              </div>
              {visible.length === 0 ? (
                <div className="rounded-[20px] border border-line bg-white p-8 text-center text-sm text-muted-foreground shadow-soft">
                  {data.reviews.length === 0 ? 'No reviews on this listing yet. Send a few requests to get started.' : 'Nothing here.'}
                </div>
              ) : (
                visible.map((r) => <ReviewCard key={r.id} review={r} mapsUrl={data.place?.mapsUrl || null} onChange={patchReview} />)
              )}
              <p className="px-1 text-xs text-muted-foreground">
                Google shows the five most recent reviews publicly. Approved replies are copied and posted on Google until Business Profile access is granted.
              </p>
            </section>

            <aside className="space-y-6">
              <AskPanel reminderAfterDays={data.reminderAfterDays} onSent={upsertRequest} />
              <RequestList requests={data.requests} reminderAfterDays={data.reminderAfterDays} onChange={upsertRequest} onDelete={dropRequest} />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note, star }: { label: string; value: string; note: string; star?: boolean }) {
  return (
    <div className="rounded-[20px] border border-line bg-white p-4 shadow-soft">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5 font-display text-2xl font-bold tabular-nums">
        {value}
        {star && <Star size={16} className="fill-current text-amber-500" strokeWidth={1.5} />}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{note}</div>
    </div>
  );
}

function ConnectPanel({ onConnected }: { onConnected: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const search = async () => {
    if (!q.trim()) return;
    setBusy('search');
    try {
      const d = await api<{ places: PlaceHit[] }>(`/api/admin/reviews/connect?q=${encodeURIComponent(q)}`);
      setHits(d.places);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Search failed.');
    } finally {
      setBusy(null);
    }
  };

  const connect = async (p: PlaceHit) => {
    setBusy(p.placeId);
    try {
      const d = await api<{ added: number; place: string }>('/api/admin/reviews/connect', { method: 'POST', body: JSON.stringify({ placeId: p.placeId }) });
      toast.success(`Connected ${d.place}`);
      onConnected();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not connect.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mx-auto max-w-xl rounded-[20px] border border-line bg-white p-6 shadow-soft">
      <h2 className="font-display text-lg font-semibold">Find your practice on Google</h2>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Practice name and city" autoFocus />
        <button type="submit" className={primary} disabled={busy === 'search'}>
          {busy === 'search' ? 'Searching…' : 'Search'}
        </button>
      </form>
      {hits && (
        <ul className="mt-4 divide-y divide-line">
          {hits.length === 0 && <li className="py-3 text-sm text-muted-foreground">No listings matched. Try adding the city or street.</li>}
          {hits.map((p) => (
            <li key={p.placeId} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{p.name}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {p.address}
                  {p.rating != null ? ` · ${p.rating.toFixed(1)}★ (${p.count ?? 0})` : ''}
                </div>
              </div>
              <button type="button" className={quiet} disabled={busy === p.placeId} onClick={() => void connect(p)}>
                {busy === p.placeId ? 'Connecting…' : 'Connect'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({ review, mapsUrl, onChange }: { review: Review; mapsUrl: string | null; onChange: (r: Review) => void }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.replyDraft || '');
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) setText(review.replyDraft || '');
  }, [review.replyDraft, editing]);

  const act = async (body: Record<string, unknown>, done?: () => void) => {
    setBusy(true);
    setWarning(null);
    try {
      const d = await api<{ review: Review; compliance?: { pass: boolean; flags: { message: string }[] } }>(`/api/admin/reviews/${review.id}`, { method: 'POST', body: JSON.stringify(body) });
      onChange(d.review);
      if (d.compliance && !d.compliance.pass) setWarning(d.compliance.flags[0]?.message || 'Check this draft for patient details.');
      done?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Something went wrong.';
      if (body.action === 'approve') setWarning(msg);
      else toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy');
    }
  };

  const s = review.replyStatus;
  const replied = s === 'approved' || s === 'posted';

  return (
    <article className="rounded-[20px] border border-line bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Stars n={review.rating} />
          <span className="text-sm font-medium">{review.authorName || 'Google user'}</span>
        </div>
        <span className="text-xs text-muted-foreground">Google · {ago(review.publishedAt)}</span>
      </div>
      {review.text ? <p className="mt-2 text-sm leading-relaxed">{review.text}</p> : <p className="mt-2 text-sm italic text-muted-foreground">Rating only.</p>}

      <div className="mt-4 border-t border-line pt-4">
        {s === 'needs_reply' && (
          <div className="flex items-center gap-4">
            <button type="button" className={quiet} disabled={busy} onClick={() => void act({ action: 'draft' })}>
              {busy ? 'Drafting…' : 'Draft a reply'}
            </button>
            <button type="button" className={link} disabled={busy} onClick={() => void act({ action: 'skip' })}>
              Skip
            </button>
          </div>
        )}

        {s === 'drafted' && (
          <div className="space-y-3">
            <div className="text-xs text-muted-foreground">Draft reply · hides patient details</div>
            {editing ? (
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className="w-full rounded-xl border border-line bg-paper p-3 text-sm leading-relaxed outline-none focus:border-primary" />
            ) : (
              <p className="rounded-xl bg-paper p-3 text-sm leading-relaxed">{review.replyDraft}</p>
            )}
            {warning && <p className="text-xs text-red-600">{warning}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={primary} disabled={busy} onClick={() => void act({ action: 'approve', text: editing ? text : review.replyDraft }, () => setEditing(false))}>
                Approve
              </button>
              <button type="button" className={quiet} disabled={busy} onClick={() => setEditing((v) => !v)}>
                {editing ? 'Cancel' : 'Edit'}
              </button>
              <button type="button" className={link} disabled={busy} onClick={() => void act({ action: 'draft' })}>
                Redraft
              </button>
              <button type="button" className={link} disabled={busy} onClick={() => void act({ action: 'skip' })}>
                Skip
              </button>
            </div>
          </div>
        )}

        {replied && (
          <div className="space-y-3">
            <div className="text-xs text-muted-foreground">{s === 'posted' ? 'Replied on Google' : 'Approved · post it on Google'}</div>
            <p className="rounded-xl bg-paper p-3 text-sm leading-relaxed">{review.replyText}</p>
            <div className="flex flex-wrap items-center gap-3">
              {s === 'approved' && (
                <>
                  <button
                    type="button"
                    className={primary}
                    disabled={busy}
                    onClick={() => {
                      void copy(review.replyText || '');
                      if (mapsUrl) window.open(mapsUrl, '_blank', 'noopener');
                    }}
                  >
                    Copy and open Google
                  </button>
                  <button type="button" className={link} disabled={busy} onClick={() => void act({ action: 'posted' })}>
                    Mark as posted
                  </button>
                </>
              )}
              {s === 'posted' && (
                <button type="button" className={link} onClick={() => void copy(review.replyText || '')}>
                  Copy reply
                </button>
              )}
              <button type="button" className={link} disabled={busy} onClick={() => void act({ action: 'reopen' })}>
                Undo
              </button>
            </div>
          </div>
        )}

        {s === 'skipped' && (
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            Skipped
            <button type="button" className={link} disabled={busy} onClick={() => void act({ action: 'reopen' })}>
              Undo
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function AskPanel({ reminderAfterDays, onSent }: { reminderAfterDays: number; onSent: (r: Request) => void }) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [busy, setBusy] = useState(false);
  const [smsText, setSmsText] = useState<string | null>(null);

  useEffect(() => {
    if (contact.includes('@')) setChannel('email');
    else if (/^[\d\s()+-]{7,}$/.test(contact)) setChannel('sms');
  }, [contact]);

  const send = async () => {
    setBusy(true);
    setSmsText(null);
    try {
      const d = await api<{ request: Request; message?: string }>('/api/admin/reviews/requests', {
        method: 'POST',
        body: JSON.stringify({ recipientName: name, contact, channel }),
      });
      onSent(d.request);
      if (d.message) {
        setSmsText(d.message);
        try {
          await navigator.clipboard.writeText(d.message);
          toast.success('Text copied — paste it into your messaging app');
        } catch {
          /* clipboard blocked; message shown below */
        }
      } else toast.success(`Request sent to ${name.split(' ')[0]}`);
      setName('');
      setContact('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[20px] border border-line bg-white p-5 shadow-soft">
      <h2 className="font-display text-lg font-semibold">Ask for a review</h2>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Patient name" required />
        <input className={field} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Mobile or email" required />
        <div className="flex items-center gap-2">
          <select value={channel} onChange={(e) => setChannel(e.target.value as 'email' | 'sms')} className="h-10 flex-1 rounded-xl border border-line bg-white px-3 text-sm">
            <option value="email">Send by email</option>
            <option value="sms">Text message · copy to send</option>
          </select>
          <button type="submit" className={primary} disabled={busy}>
            {busy ? 'Sending…' : channel === 'sms' ? 'Prepare text' : 'Send request'}
          </button>
        </div>
      </form>
      {smsText && (
        <div className="mt-3 space-y-2">
          <p className="rounded-xl bg-paper p-3 text-sm leading-relaxed">{smsText}</p>
          <button type="button" className={link} onClick={() => navigator.clipboard.writeText(smsText).then(() => toast.success('Copied'))}>
            Copy again
          </button>
        </div>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Every patient gets the same Google review link. One reminder after {reminderAfterDays} days. Texts are copied for now; automatic sending comes with the messaging number.
      </p>
    </section>
  );
}

function RequestList({
  requests,
  reminderAfterDays,
  onChange,
  onDelete,
}: {
  requests: Request[];
  reminderAfterDays: number;
  onChange: (r: Request) => void;
  onDelete: (id: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (id: string, action: 'remind' | 'reviewed' | 'delete') => {
    setBusy(id);
    try {
      const d = await api<{ request?: Request; message?: string }>('/api/admin/reviews/requests', { method: 'PATCH', body: JSON.stringify({ id, action }) });
      if (action === 'delete') onDelete(id);
      else if (d.request) onChange(d.request);
      if (d.message) {
        await navigator.clipboard.writeText(d.message).catch(() => undefined);
        toast.success('Reminder text copied');
      } else if (action === 'remind') toast.success('Reminder sent');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  if (requests.length === 0) return null;

  return (
    <section className="rounded-[20px] border border-line bg-white p-5 shadow-soft">
      <h2 className="font-display text-lg font-semibold">Requests</h2>
      <ul className="mt-3 divide-y divide-line">
        {requests.slice(0, 25).map((r) => {
          const days = (Date.now() - new Date(r.sentAt).getTime()) / DAY;
          const due = r.status === 'sent' && days >= reminderAfterDays;
          const word = r.status === 'reviewed' ? 'Reviewed' : r.status === 'failed' ? 'Failed' : r.status === 'reminded' ? 'Reminded' : due ? 'Reminder due' : 'Sent';
          return (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-sm">{r.recipientName}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {r.channel === 'sms' ? 'Text' : 'Email'} · {ago(r.sentAt)} · {word}
                  {r.status === 'failed' && r.error ? ` — ${r.error}` : ''}
                </div>
              </div>
              {r.status !== 'reviewed' && r.status !== 'failed' && (
                <div className="flex shrink-0 items-center gap-3">
                  {r.status === 'sent' && (
                    <button type="button" className={link} disabled={busy === r.id} onClick={() => void act(r.id, 'remind')}>
                      Remind
                    </button>
                  )}
                  <button type="button" className={link} disabled={busy === r.id} onClick={() => void act(r.id, 'reviewed')}>
                    Reviewed
                  </button>
                </div>
              )}
              {r.status === 'failed' && (
                <button type="button" className={link} disabled={busy === r.id} onClick={() => void act(r.id, 'delete')}>
                  Remove
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
