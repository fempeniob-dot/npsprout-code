'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { memberListingStage } from '@/lib/listings/submission-packet';
import { type QueueRow } from './shared';

export function AssistedTab({ rows, onOpen }: { rows: QueueRow[]; onOpen: (row: QueueRow) => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('open');
  const filtered = rows.filter(r => r.lane === 'assisted').filter(r => {
    const stage = memberListingStage(r.status, r.packet?.missing);
    return (filter === 'all' || (filter === 'open' ? !['Live', 'Paused'].includes(stage) : stage === filter)) &&
      `${r.np.name} ${r.np.practiceName || ''} ${r.publisherName}`.toLowerCase().includes(search.toLowerCase());
  });
  return <section className="space-y-4">
    <div className="rounded-2xl bg-card p-5 text-card-foreground shadow-sm">
      <h2 className="text-lg font-semibold">Assisted submissions</h2>
      <p className="mt-1 text-sm text-muted-foreground">A member’s Yes toggle creates one request here. Profile packets use saved Practice Information and the designated listings email. Staff reviews eligibility, consent and fees, completes registration, then confirms submission and the live profile URL.</p>
      <p className="mt-2 text-xs text-muted-foreground">No unattended external registration. Assignment follows your existing Settings rules; unassigned requests remain available in Queue.</p>
    </div>
    <div className="flex flex-wrap gap-3">
      <Input aria-label="Search assisted submissions" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search practice or directory" className="max-w-sm" />
      <select aria-label="Filter assisted submissions" value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm text-foreground">
        {['open', 'all', 'Queued', 'Needs information', 'Preparing', 'Submitted', 'Live', 'Paused'].map(f => <option key={f} value={f}>{f === 'open' ? 'Open requests' : f === 'all' ? 'All requests' : f}</option>)}
      </select>
    </div>
    {!filtered.length && <p className="rounded-xl bg-card p-6 text-sm text-muted-foreground">No matching requests. Members can request assistance by turning a directory on.</p>}
    <div className="grid gap-3 lg:grid-cols-2">
      {filtered.map(row => <article key={row.id} className="rounded-2xl bg-card p-5 text-card-foreground shadow-sm">
        <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{row.publisherName}</h3><span className="text-sm text-primary">{memberListingStage(row.status, row.packet?.missing)}</span></div>
        <p className="mt-1 text-sm">{row.np.name} · {row.np.practiceName || 'Practice name missing'}</p>
        <p className="mt-2 text-xs text-muted-foreground">Assigned to {row.assistAssignee || 'the shared team queue'}</p>
        <p className="mt-1 break-all text-xs text-muted-foreground">Registration email: <span suppressHydrationWarning>{row.accountEmail || 'Team setup needed'}</span></p>
        {!!row.packet?.missing.length && <p className="mt-2 text-xs text-amber-900">Missing: {row.packet.missing.join(', ')}</p>}
        <Button className="mt-4" size="sm" variant="outline" onClick={() => onOpen(row)}>Open submission packet</Button>
      </article>)}
    </div>
  </section>;
}
