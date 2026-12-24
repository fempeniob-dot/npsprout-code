'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ScrollText, ChevronDown, ChevronUp, Wrench, AlertTriangle, ShieldCheck, Tag, CalendarDays,
} from 'lucide-react';
import {
  RELEASE_NOTES, RELEASE_AREAS, RELEASE_NOTES_COVERED_THROUGH, latestRelease, type ReleaseArea, type ReleaseNote,
} from '@/lib/release-notes';

const NAVY = '#23864f';

function AreaBadge({ area }: { area: ReleaseArea }) {
  return (
    <Badge variant="secondary" className="text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-100">
      {area}
    </Badge>
  );
}

function ReleaseCard({ note, open, onToggle, areaFilter }: {
  note: ReleaseNote;
  open: boolean;
  onToggle: () => void;
  areaFilter: ReleaseArea | 'All';
}) {
  const visibleChanges = areaFilter === 'All'
    ? note.changes
    : note.changes.filter((c) => c.area === areaFilter);
  const hiddenCount = note.changes.length - visibleChanges.length;

  return (
    <Card className="border-0 shadow-md overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full text-left p-5 sm:p-6 hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
            style={{ backgroundColor: NAVY }}
          >
            <Tag className="h-3 w-3" />
            v{note.version}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            {note.date ? (
              <>
                {note.date}
                {note.dateApprox && <span className="italic">(approx.)</span>}
              </>
            ) : (
              <span className="italic">Date not set</span>
            )}
          </span>
          <span className="ml-auto text-muted-foreground">
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </div>
        <h3 className="font-display text-lg font-semibold tracking-tight">{note.title}</h3>
        <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{note.summary}</p>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {note.areas.map((a) => <AreaBadge key={a} area={a} />)}
        </div>
        {!open && note.highlights.length > 0 && (
          <ul className="mt-4 space-y-1.5">
            {note.highlights.map((h) => (
              <li key={h} className="text-sm flex gap-2">
                <span className="mt-[7px] h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: NAVY }} />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        )}
      </button>

      {open && (
        <CardContent className="pt-0 px-5 pb-6 sm:px-6 space-y-6">
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Changes in depth
              {areaFilter !== 'All' && hiddenCount > 0 && (
                <span className="ml-2 normal-case font-normal">
                  (showing {visibleChanges.length} of {note.changes.length} — filtered to {areaFilter})
                </span>
              )}
            </h4>
            {visibleChanges.length === 0 && (
              <p className="text-sm text-muted-foreground">No {areaFilter} changes in this release.</p>
            )}
            {visibleChanges.map((c) => (
              <div key={c.title} className="rounded-xl bg-slate-50 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <AreaBadge area={c.area} />
                  <h5 className="font-semibold text-sm sm:text-base">{c.title}</h5>
                </div>
                <dl className="grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)] text-sm">
                  <dt className="font-medium text-slate-900">What changed</dt>
                  <dd className="text-slate-700 leading-relaxed">{c.what}</dd>
                  <dt className="font-medium text-slate-900">Why it matters</dt>
                  <dd className="text-slate-700 leading-relaxed">{c.why}</dd>
                  {c.how && (
                    <>
                      <dt className="font-medium text-slate-900">How to use it</dt>
                      <dd className="text-slate-700 leading-relaxed">{c.how}</dd>
                    </>
                  )}
                </dl>
              </div>
            ))}
          </div>

          {note.fixes && note.fixes.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5 mb-2">
                <Wrench className="h-3.5 w-3.5" /> Fixes
              </h4>
              <ul className="space-y-1.5">
                {note.fixes.map((f) => (
                  <li key={f} className="text-sm flex gap-2">
                    <span className="mt-[7px] h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-slate-700">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {note.knownLimits && note.knownLimits.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5 mb-2">
                <AlertTriangle className="h-3.5 w-3.5" /> Known limits
              </h4>
              <ul className="space-y-1.5">
                {note.knownLimits.map((k) => (
                  <li key={k} className="text-sm flex gap-2">
                    <span className="mt-[7px] h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span className="text-slate-700">{k}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {note.verified && (
            <div className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
              <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <span className="font-medium">How it was verified: </span>
                {note.verified}
              </div>
            </div>
          )}

          <div>
            <Button variant="ghost" size="sm" onClick={onToggle} className="text-muted-foreground">
              <ChevronUp className="h-4 w-4 mr-1" /> Collapse
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export function ReleaseNotes() {
  const latest = latestRelease();
  const [openVersions, setOpenVersions] = useState<Set<string>>(() => new Set([latest.version]));
  const [areaFilter, setAreaFilter] = useState<ReleaseArea | 'All'>('All');

  const notes = useMemo(() => (
    areaFilter === 'All' ? RELEASE_NOTES : RELEASE_NOTES.filter((n) => n.areas.includes(areaFilter))
  ), [areaFilter]);

  const toggle = (version: string) => {
    setOpenVersions((prev) => {
      const next = new Set(prev);
      if (next.has(version)) next.delete(version); else next.add(version);
      return next;
    });
  };

  const allOpen = notes.length > 0 && notes.every((n) => openVersions.has(n.version));
  const toggleAll = () => {
    setOpenVersions(allOpen ? new Set() : new Set(notes.map((n) => n.version)));
  };

  const approxCount = RELEASE_NOTES.filter((n) => n.date && n.dateApprox).length;
  const undatedCount = RELEASE_NOTES.filter((n) => !n.date).length;

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-md">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${NAVY}14` }}>
              <ScrollText className="h-5 w-5" style={{ color: NAVY }} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-semibold tracking-tight">Release Notes</h2>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                An in-depth log of every change shipped to the app — what changed, why it matters to your practice, and how to use it.
                Every new release adds an entry here and a matching item in the Feature Tracker.
              </p>
              <div className="flex flex-wrap gap-2 mt-3 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-white" style={{ backgroundColor: NAVY }}>
                  Latest: v{latest.version}
                </span>
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  {RELEASE_NOTES.length} releases
                </span>
                {approxCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-amber-900">
                    {approxCount} earlier releases dated to the month (marked approx.)
                  </span>
                )}
                {undatedCount > 0 && (
                  <span className="inline-flex items-center rounded-lg bg-[#e3f4ea] px-2.5 py-1 text-[#14362a]">
                    {undatedCount} {undatedCount === 1 ? 'release' : 'releases'} awaiting a date
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Covers changes through v{RELEASE_NOTES_COVERED_THROUGH.version} (checkpoint: “{RELEASE_NOTES_COVERED_THROUGH.checkpoint}”).
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['All', ...RELEASE_AREAS] as (ReleaseArea | 'All')[]).map((a) => {
            const active = a === areaFilter;
            return (
              <button
                key={a}
                type="button"
                onClick={() => setAreaFilter(a)}
                aria-pressed={active}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active ? 'text-white shadow-sm' : 'bg-white text-slate-700 shadow-sm hover:bg-slate-50'
                }`}
                style={active ? { backgroundColor: NAVY } : undefined}
              >
                {a}
              </button>
            );
          })}
        </div>
        <Button variant="outline" size="sm" onClick={toggleAll} className="self-start sm:self-auto">
          {allOpen ? 'Collapse all' : 'Expand all'}
        </Button>
      </div>

      <div className="space-y-4">
        {notes.map((note) => (
          <ReleaseCard
            key={note.version}
            note={note}
            open={openVersions.has(note.version)}
            onToggle={() => toggle(note.version)}
            areaFilter={areaFilter}
          />
        ))}
        {notes.length === 0 && (
          <p className="text-sm text-muted-foreground">No releases touched {areaFilter} yet.</p>
        )}
      </div>
    </div>
  );
}
