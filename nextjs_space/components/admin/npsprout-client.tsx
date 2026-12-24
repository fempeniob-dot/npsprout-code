'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Sprout, AlertTriangle, RefreshCw, Star, MapPin, FileText, ShieldCheck, Home,
  CheckCircle2, XCircle, Lock, Sparkles, TrendingUp, TrendingDown,
} from 'lucide-react';

type Delta = { value: number; prev: number };
type Overview = any;

const ACCENT = '#23864f';

function pct(a: number, b: number): number {
  if (!b) return a > 0 ? 100 : 0;
  return Math.round(((a - b) / b) * 100);
}

function DeltaPill({ d, invert = false, suffix = '' }: { d: Delta; invert?: boolean; suffix?: string }) {
  const change = pct(d.value, d.prev);
  const good = invert ? change < 0 : change > 0;
  const flat = change === 0;
  const Icon = change >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${flat ? 'text-muted-foreground' : good ? 'text-emerald-600' : 'text-red-600'}`}>
      <Icon className="h-3.5 w-3.5" />
      {change > 0 ? '+' : ''}{change}%{suffix}
    </span>
  );
}

function Kpi({ label, value, d, invert, hint }: { label: string; value: string; d?: Delta; invert?: boolean; hint?: string }) {
  return (
    <Card className="border-[#23864f]/10">
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="mt-1 flex items-end justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight">{value}</span>
          {d ? <DeltaPill d={d} invert={invert} /> : null}
        </div>
        {d ? <p className="mt-0.5 text-[11px] text-muted-foreground">vs {d.prev}{hint ? ` ${hint}` : ''} last period</p> : null}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    connected: 'bg-emerald-100 text-emerald-700',
    disconnected: 'bg-slate-100 text-slate-600',
    error: 'bg-red-100 text-red-700',
    blocked_external: 'bg-amber-100 text-amber-800',
  };
  const label: Record<string, string> = {
    connected: 'Connected', disconnected: 'Not connected', error: 'Error', blocked_external: 'Blocked · external approval',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${map[status] || map.disconnected}`}>{status === 'blocked_external' ? <Lock className="h-3 w-3" /> : null}{label[status] || status}</span>;
}

const PIN_BG: Record<string, string> = { green: '#16a34a', yellow: '#eab308', orange: '#f97316', red: '#dc2626', grey: '#cbd5e1' };

export function NpsproutClient() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/admin/npsprout/overview', { cache: 'no-store' });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      setData(await res.json());
    } catch (e: any) {
      setError(e?.message || 'Could not load NPSprout.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${ACCENT}1a` }}>
            <Sprout className="h-5 w-5" style={{ color: ACCENT }} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">NPSprout</h1>
            <p className="text-sm text-muted-foreground">Growth console for NP practices · Google Business, Local Rank, Content Studio</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">Demo mode</Badge>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh</Button>
        </div>
      </header>

      <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <strong>Admin-only · Demo data.</strong> This console is parked inside the Admin Hub with no member-facing UI. Numbers below come from a sample practice (Sample Family &amp; Psychiatric NP Clinic, Tampa FL). Live Google / Maps / WordPress data turns on once the integrations below are approved and connected. NPSprout places no tracking code on any website.
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : error ? (
        <Card className="border-red-200"><CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertTriangle className="h-8 w-8 text-red-500" />
          <p className="font-medium">{error}</p>
          <Button onClick={load}><RefreshCw className="mr-1.5 h-4 w-4" />Try again</Button>
        </CardContent></Card>
      ) : data ? (
        <Console data={data} />
      ) : null}
    </div>
  );
}

function Console({ data }: { data: Overview }) {
  return (
    <Tabs defaultValue="home">
      <TabsList className="mb-4 flex h-auto flex-wrap gap-1">
        <TabsTrigger value="home"><Home className="mr-1.5 h-4 w-4" />Home</TabsTrigger>
        <TabsTrigger value="gbp"><Star className="mr-1.5 h-4 w-4" />GBP &amp; Reviews</TabsTrigger>
        <TabsTrigger value="rank"><MapPin className="mr-1.5 h-4 w-4" />Local Rank</TabsTrigger>
        <TabsTrigger value="content"><FileText className="mr-1.5 h-4 w-4" />Content Studio</TabsTrigger>
        <TabsTrigger value="compliance"><ShieldCheck className="mr-1.5 h-4 w-4" />Compliance</TabsTrigger>
      </TabsList>

      <TabsContent value="home"><HomeTab data={data} /></TabsContent>
      <TabsContent value="gbp"><GbpTab data={data} /></TabsContent>
      <TabsContent value="rank"><RankTab data={data} /></TabsContent>
      <TabsContent value="content"><ContentTab data={data} /></TabsContent>
      <TabsContent value="compliance"><ComplianceTab /></TabsContent>
    </Tabs>
  );
}

function HomeTab({ data }: { data: Overview }) {
  const k = data.kpis;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="New-patient actions" value={String(k.newPatientActions.value)} d={k.newPatientActions} />
        <Kpi label="Average Google rating" value={k.rating.value.toFixed(1)} d={k.rating} />
        <Kpi label="Average Maps rank" value={k.avgMapsRank.value.toFixed(1)} d={k.avgMapsRank} invert hint="(lower is better)" />
        <Kpi label="Search Console clicks" value={String(k.gscClicks.value)} d={k.gscClicks} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Your 3 next actions</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {data.nextActions.map((a: any) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div>
                <p className="font-medium">{a.label}</p>
                <p className="text-sm text-muted-foreground">{a.detail}</p>
              </div>
              <Button size="sm" variant="outline">{a.cta}</Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">This week in plain English</CardTitle></CardHeader>
        <CardContent className="text-sm leading-relaxed text-muted-foreground">
          Over the last 28 days your practice drew <strong className="text-foreground">{k.newPatientActions.value} new-patient actions</strong> (calls, directions, website clicks and bookings), up {pct(k.newPatientActions.value, k.newPatientActions.prev)}% from the period before. You earned <strong className="text-foreground">{k.newReviews.value} new reviews</strong> and your average Maps rank improved to {k.avgMapsRank.value.toFixed(1)}. Your biggest opportunity this week is weak visibility north of the clinic and a missing weight-management page.
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Integrations</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {data.integrations.map((i: any) => (
            <div key={i.provider} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div><p className="font-medium">{i.label}</p><p className="text-xs text-muted-foreground">{i.note}</p></div>
              <StatusBadge status={i.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function GbpTab({ data }: { data: Overview }) {
  const p = data.practice;
  const g = data.gbp;
  const dist = g.ratingDistribution as Record<string, number>;
  const maxDist = Math.max(...Object.values(dist));
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle className="text-base">Profile</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><p className="text-muted-foreground">Name</p><p className="font-medium">{p.name}</p></div>
          <div><p className="text-muted-foreground">Rating</p><p className="font-medium">{p.rating} ★ ({p.reviewCount} reviews)</p></div>
          <div><p className="text-muted-foreground">Primary category</p><p className="font-medium">{p.primaryCategory}</p></div>
          <div><p className="text-muted-foreground">Phone</p><p className="font-medium">{p.phone}</p></div>
          <div><p className="text-muted-foreground">Address</p><p className="font-medium">{p.addressLine}</p></div>
          <div><p className="text-muted-foreground">Photos</p><p className="font-medium">{p.photoCount}</p></div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Calls" value={String(data.kpis.calls.value)} d={data.kpis.calls} />
        <Kpi label="Direction requests" value={String(data.kpis.directionRequests.value)} d={data.kpis.directionRequests} />
        <Kpi label="Website clicks" value={String(data.kpis.websiteClicks.value)} d={data.kpis.websiteClicks} />
        <Kpi label="Bookings" value={String(data.kpis.bookings.value)} d={data.kpis.bookings} />
        <Kpi label="Reply rate" value={`${data.kpis.replyRate.value}%`} d={data.kpis.replyRate} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Search keywords that showed your profile</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Keyword</TableHead><TableHead className="text-right">Impressions</TableHead><TableHead className="text-right">MoM</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {g.searchKeywords.map((kw: any) => (
                <TableRow key={kw.keyword}>
                  <TableCell className="font-medium">{kw.keyword}</TableCell>
                  <TableCell className="text-right">{kw.impressions}</TableCell>
                  <TableCell className={`text-right ${kw.changePct >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{kw.changePct > 0 ? '+' : ''}{kw.changePct}%</TableCell>
                  <TableCell className="text-right"><Button size="sm" variant="ghost">Track this keyword</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">Rating distribution</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {[5, 4, 3, 2, 1].map((s) => (
              <div key={s} className="flex items-center gap-2 text-sm">
                <span className="w-8">{s}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(dist[String(s)] / maxDist) * 100}%`, background: ACCENT }} /></div>
                <span className="w-6 text-right text-muted-foreground">{dist[String(s)]}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="lg:col-span-2"><ReviewsInbox reviews={g.reviews} templates={g.replyTemplates} /></div>
      </div>
    </div>
  );
}

function ReviewsInbox({ reviews, templates }: { reviews: any[]; templates: any[] }) {
  const [filter, setFilter] = useState<'all' | 'needs_reply' | 'replied'>('all');
  const shown = reviews.filter((r) => filter === 'all' || r.replyStatus === filter);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Reviews inbox</CardTitle>
        <div className="flex gap-1">
          {(['all', 'needs_reply', 'replied'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-2.5 py-1 text-xs font-medium ${filter === f ? 'text-white' : 'bg-muted text-muted-foreground'}`} style={filter === f ? { background: ACCENT } : undefined}>
              {f === 'all' ? 'All' : f === 'needs_reply' ? 'Needs reply' : 'Replied'}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No reviews in this filter.</p>
        ) : shown.map((r) => <ReviewRow key={r.id} review={r} templates={templates} />)}
      </CardContent>
    </Card>
  );
}

function ReviewRow({ review, templates }: { review: any; templates: any[] }) {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [compliance, setCompliance] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  async function draft() {
    setBusy(true); setErr(null); setCompliance(null);
    try {
      const res = await fetch('/api/admin/npsprout/reviews/draft-reply', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: review.rating, reviewText: review.text }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Draft failed');
      setReply(j.reply); setCompliance(j.compliance);
    } catch (e: any) { setErr(e?.message || 'Could not draft a reply.'); }
    finally { setBusy(false); }
  }

  async function check(text: string) {
    setReply(text);
    if (!text.trim()) { setCompliance(null); return; }
    const res = await fetch('/api/admin/npsprout/compliance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'reply', text }) });
    setCompliance(await res.json());
  }

  const canPost = compliance?.pass && reply.trim();
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-medium">{review.reviewer}</span>
          <span className="text-amber-500">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
        </div>
        <Badge variant="outline" className="text-[11px]">{review.replyStatus === 'replied' ? 'Replied' : 'Needs reply'}</Badge>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{review.text || <em>No text (rating only)</em>}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={draft} disabled={busy} style={{ background: ACCENT }}>
          <Sparkles className="mr-1.5 h-3.5 w-3.5" />{busy ? 'Drafting…' : 'Draft reply (AI)'}
        </Button>
        {templates.map((t) => <Button key={t.id} size="sm" variant="ghost" onClick={() => check(t.body)} className="text-xs">{t.name}</Button>)}
      </div>
      {err ? <p className="mt-2 text-xs text-red-600">{err}</p> : null}

      {(reply || busy) && (
        <div className="mt-3">
          <Textarea value={reply} onChange={(e) => check(e.target.value)} rows={3} placeholder="AI draft appears here…" />
          {compliance ? (
            <div className={`mt-2 rounded-md px-3 py-2 text-xs ${compliance.pass ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
              <div className="flex items-center gap-1.5 font-semibold">{compliance.pass ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}{compliance.pass ? 'HIPAA check passed' : 'Blocked — fix before posting'}</div>
              {compliance.flags?.length ? <ul className="mt-1 list-disc pl-4">{compliance.flags.map((f: any, i: number) => <li key={i}>{f.message}</li>)}</ul> : null}
            </div>
          ) : null}
          <div className="mt-2 flex gap-2">
            <Button size="sm" disabled={!canPost} title={canPost ? 'Posting is wired to the Google API once connected' : 'Reply must pass the HIPAA check first'}>Post reply</Button>
            <Button size="sm" variant="outline" disabled={!reply.trim()}>Save draft</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function RankTab({ data }: { data: Overview }) {
  const r = data.rank;
  const [chip, setChip] = useState<'all' | '3pack' | 'top10' | 'notranked' | 'improving' | 'declining'>('all');
  const rows = useMemo(() => r.rows.filter((row: any) => {
    const delta = (row.prevMapsRank ?? 99) - (row.mapsRank ?? 99);
    if (chip === '3pack') return row.in3pack;
    if (chip === 'top10') return row.mapsRank != null && row.mapsRank <= 10;
    if (chip === 'notranked') return row.mapsRank == null;
    if (chip === 'improving') return delta > 0;
    if (chip === 'declining') return delta < 0;
    return true;
  }), [r.rows, chip]);

  const chips: { id: typeof chip; label: string }[] = [
    { id: 'all', label: 'All' }, { id: '3pack', label: 'In 3-pack' }, { id: 'top10', label: 'Top 10' },
    { id: 'notranked', label: 'Not ranked' }, { id: 'improving', label: 'Improving' }, { id: 'declining', label: 'Declining' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="Average rank (grid)" value={String(r.grid.kpis.arp)} invert />
        <Kpi label="Share of top-3 pins" value={`${r.grid.kpis.shareTop3}%`} />
        <Kpi label="% pins in top 10" value={`${r.grid.kpis.pctTop10}%`} />
        <Kpi label="% pins in top 20" value={`${r.grid.kpis.pctTop20}%`} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Keyword rank tracking</CardTitle></CardHeader>
        <CardContent>
          <div className="mb-3 flex flex-wrap gap-1">
            {chips.map((c) => <button key={c.id} onClick={() => setChip(c.id)} className={`rounded-full px-2.5 py-1 text-xs font-medium ${chip === c.id ? 'text-white' : 'bg-muted text-muted-foreground'}`} style={chip === c.id ? { background: ACCENT } : undefined}>{c.label}</button>)}
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Keyword</TableHead><TableHead>Service</TableHead><TableHead className="text-center">Maps</TableHead><TableHead className="text-center">3-pack</TableHead><TableHead className="text-center">Organic</TableHead><TableHead className="text-center">Change</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-6 text-center text-muted-foreground">No keywords match this filter.</TableCell></TableRow>
                ) : rows.map((row: any) => {
                  const delta = (row.prevMapsRank ?? 99) - (row.mapsRank ?? 99);
                  return (
                    <TableRow key={row.keyword}>
                      <TableCell className="font-medium">{row.keyword}</TableCell>
                      <TableCell className="text-muted-foreground">{row.serviceGroup}</TableCell>
                      <TableCell className="text-center">{row.mapsRank ?? '—'}</TableCell>
                      <TableCell className="text-center">{row.in3pack ? <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" /> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="text-center">{row.organicRank ?? '—'}</TableCell>
                      <TableCell className={`text-center font-semibold ${delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-red-600' : 'text-muted-foreground'}`}>{delta > 0 ? `+${delta}` : delta}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Geo-grid — “anxiety treatment near me” (5×5)</CardTitle></CardHeader>
          <CardContent>
            <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
              {r.grid.pins.map((pin: any) => (
                <div key={pin.id} title={`Rank ${pin.rank ?? 'not in top 20'}`} className="flex aspect-square items-center justify-center rounded-md text-xs font-bold text-white" style={{ background: PIN_BG[pin.color] }}>
                  {pin.rank ?? ''}
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {Object.entries({ 'Top 3': 'green', 'Top 10': 'yellow', 'Top 20': 'orange', '20+': 'red', 'No data': 'grey' }).map(([label, c]) => (
                <span key={label} className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: PIN_BG[c] }} />{label}</span>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Who’s in the 3-pack</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {r.packCompetitors.map((c: any) => (
              <div key={c.name} className={`flex items-center justify-between rounded-lg border p-2.5 text-sm ${c.isYou ? 'border-[#23864f]/40 bg-[#23864f]/5' : ''}`}>
                <span className="font-medium">{c.name}{c.isYou ? ' (you)' : ''}</span>
                <span className="text-muted-foreground">{c.rating}★ · {c.reviews} reviews</span>
              </div>
            ))}
            <p className="pt-1 text-xs text-muted-foreground">Review gap to #1 competitor: <strong className="text-foreground">164 reviews</strong>.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Plain-English insights</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {r.insights.map((ins: any) => (
            <div key={ins.group} className="rounded-lg border p-3">
              <p className="mb-1 font-medium">{ins.group}</p>
              <ul className="list-disc pl-5 text-sm text-muted-foreground">{ins.bullets.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline">{ins.action === 'create_article' ? 'Create article' : 'Request more reviews'}</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ContentTab({ data }: { data: Overview }) {
  const c = data.content;
  const k = c.gsc.kpis;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="Clicks" value={String(k.clicks.value)} d={k.clicks} />
        <Kpi label="Impressions" value={k.impressions.value.toLocaleString()} d={k.impressions} />
        <Kpi label="CTR" value={`${k.ctr.value}%`} d={k.ctr} />
        <Kpi label="Avg position" value={k.position.value.toFixed(1)} d={k.position} invert />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Content opportunities</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {c.opportunities.map((o: any) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2"><p className="font-medium">{o.title}</p><Badge variant="outline" className="text-[11px]">{o.impact} impact</Badge></div>
                <p className="text-sm text-muted-foreground">{o.reason}</p>
              </div>
              <Button size="sm" variant="outline">{o.action.startsWith('Refresh') ? 'Improve existing page' : 'Create article'}</Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Top queries</CardTitle></CardHeader>
          <CardContent><Table><TableHeader><TableRow><TableHead>Query</TableHead><TableHead className="text-right">Clicks</TableHead><TableHead className="text-right">Pos</TableHead></TableRow></TableHeader><TableBody>{c.gsc.queries.map((q: any) => <TableRow key={q.query}><TableCell className="font-medium">{q.query}</TableCell><TableCell className="text-right">{q.clicks}</TableCell><TableCell className="text-right">{q.position}</TableCell></TableRow>)}</TableBody></Table></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Top pages</CardTitle></CardHeader>
          <CardContent><Table><TableHeader><TableRow><TableHead>Page</TableHead><TableHead className="text-right">Clicks</TableHead><TableHead className="text-right">Pos</TableHead></TableRow></TableHeader><TableBody>{c.gsc.pages.map((pg: any) => <TableRow key={pg.page}><TableCell className="font-medium">{pg.page}</TableCell><TableCell className="text-right">{pg.clicks}</TableCell><TableCell className="text-right">{pg.position}</TableCell></TableRow>)}</TableBody></Table></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Articles</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead className="text-center">SEO</TableHead><TableHead className="text-center">Compliance</TableHead><TableHead>Provider</TableHead></TableRow></TableHeader>
            <TableBody>
              {c.articles.map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.title}</TableCell>
                  <TableCell className="text-muted-foreground">{a.type.replace(/_/g, ' ')}</TableCell>
                  <TableCell><Badge variant="outline" className="capitalize text-[11px]">{a.status.replace(/_/g, ' ')}</Badge></TableCell>
                  <TableCell className="text-center">{a.seoScore}</TableCell>
                  <TableCell className="text-center">{a.compliancePass ? <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" /> : <XCircle className="mx-auto h-4 w-4 text-red-500" />}</TableCell>
                  <TableCell className="text-muted-foreground">{a.provider}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function ComplianceTab() {
  const [text, setText] = useState('');
  const [res, setRes] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const r = await fetch('/api/admin/npsprout/compliance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'reply', text }) });
    setRes(await r.json()); setBusy(false);
  }
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-base">HIPAA review-reply guardrail — live check</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">The same guardrail that gates every AI reply. It blocks any text that confirms the reviewer is a patient or mentions a condition, treatment, visit or medication. Paste a reply to test it.</p>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="e.g. Thanks for trusting us with your ADHD treatment…" />
          <Button onClick={run} disabled={busy || !text.trim()} style={{ background: ACCENT }}>{busy ? 'Checking…' : 'Run check'}</Button>
          {res ? (
            <div className={`rounded-md px-3 py-2 text-sm ${res.pass ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
              <div className="flex items-center gap-1.5 font-semibold">{res.pass ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{res.pass ? 'Passed — safe to post' : 'Blocked'}</div>
              {res.flags?.length ? <ul className="mt-1 list-disc pl-5">{res.flags.map((f: any, i: number) => <li key={i}><span className="font-medium capitalize">{f.severity}</span>: {f.message}{f.match ? ` (“${f.match}”)` : ''}</li>)}</ul> : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
