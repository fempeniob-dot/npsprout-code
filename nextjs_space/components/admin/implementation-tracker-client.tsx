'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  SCREENS,
  ALL_TICKETS,
  STATUS_ORDER,
  STATUS_LABEL,
  AREA_LABEL,
  PHASE_LABEL,
  CODE_STATE,
  CODE_SYNCED,
  type Screen,
  type Ticket,
  type TicketStatus,
} from '@/lib/implementation/tracker-data';

const STORAGE_KEY = 'np_impl_tracker_v2';
const LEGACY_KEY = 'np_impl_tracker_v1';

/** Manual overrides only; a ticket without a saved status follows CODE_STATE. */
type Saved = Record<string, { status?: TicketStatus; note?: string }>;

const PROGRESS: Record<TicketStatus, number> = { backlog: 0, ready: 1, blocked: 1, in_progress: 2, in_review: 3, done: 4 };
const codeStatus = (id: string): TicketStatus => CODE_STATE[id]?.status ?? 'backlog';

const STATUS_DOT: Record<TicketStatus, string> = {
  backlog: 'bg-neutral-300',
  ready: 'bg-neutral-500',
  in_progress: 'bg-amber-500',
  in_review: 'bg-sky-500',
  blocked: 'bg-red-500',
  done: 'bg-primary',
};

function loadSaved(): Saved {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Saved;
    // First load after the code sync: keep v1 notes, and v1 statuses only when further along than the code.
    const legacy = window.localStorage.getItem(LEGACY_KEY);
    if (!legacy) return {};
    const old = JSON.parse(legacy) as Record<string, { status?: TicketStatus; note?: string }>;
    const next: Saved = {};
    for (const [id, v] of Object.entries(old)) {
      const keep = v.status && PROGRESS[v.status] > PROGRESS[codeStatus(id)] ? v.status : undefined;
      if (keep || v.note) next[id] = { ...(keep ? { status: keep } : {}), ...(v.note ? { note: v.note } : {}) };
    }
    return next;
  } catch {
    return {};
  }
}

export function ImplementationTrackerClient() {
  const [saved, setSaved] = useState<Saved>({});
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<string>(SCREENS[0].slug);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    setSaved(loadSaved());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* storage unavailable */
    }
  }, [saved, loaded]);

  const statusOf = (id: string): TicketStatus => saved[id]?.status ?? codeStatus(id);

  // Picking the code status again clears the override so later code syncs apply.
  const setStatus = (id: string, status: TicketStatus) =>
    setSaved((s) => ({ ...s, [id]: { ...s[id], status: status === codeStatus(id) ? undefined : status } }));
  const setNote = (id: string, note: string) => setSaved((s) => ({ ...s, [id]: { ...s[id], note } }));

  const doneCount = (tickets: Ticket[]) => tickets.filter((t) => statusOf(t.id) === 'done').length;

  const totals = useMemo(() => {
    const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<TicketStatus, number>;
    for (const t of ALL_TICKETS) counts[statusOf(t.id)] += 1;
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const screen: Screen = SCREENS.find((s) => s.slug === active) ?? SCREENS[0];
  const overallDone = totals.done;
  const overallPct = Math.round((overallDone / ALL_TICKETS.length) * 100);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Implementation</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Patient communication &amp; growth features — {SCREENS.length} screens, {ALL_TICKETS.length} tickets.
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Statuses synced with the code on {CODE_SYNCED}. Changes you make here stay in this browser.
          </p>
        </div>
        <div className="min-w-[220px]">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">{overallPct}% done</span>
            <span className="text-muted-foreground">
              {overallDone}/{ALL_TICKETS.length}
            </span>
          </div>
          <Progress tickets={ALL_TICKETS} statusOf={statusOf} className="mt-1.5 h-1.5" />
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {STATUS_ORDER.filter((s) => s !== 'backlog' && totals[s] > 0).map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[s]}`} />
                {totals[s]} {STATUS_LABEL[s].toLowerCase()}
              </span>
            ))}
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <nav className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {SCREENS.map((s) => {
              const d = doneCount(s.tickets);
              const isActive = s.slug === active;
              return (
                <li key={s.slug} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActive(s.slug);
                      setOpen(null);
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-left transition-colors ${
                      isActive ? 'bg-white shadow-soft' : 'hover:bg-white/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className={isActive ? 'font-medium' : ''}>{s.name}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {d}/{s.tickets.length}
                      </span>
                    </div>
                    <Progress tickets={s.tickets} statusOf={statusOf} className="mt-1.5 h-1" />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="space-y-5">
          <div className="overflow-hidden rounded-[20px] border border-line bg-white shadow-soft">
            {screen.mockup ? (
              <div className="relative aspect-[1650/1146] bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/implementation/${screen.mockup}`}
                  alt={`${screen.name} mockup`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[1650/400] items-center justify-center bg-[#14362a] px-6 text-center text-sm text-white/70">
                No screen — shared plumbing the other screens depend on.
              </div>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-semibold">{screen.name}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{screen.job}</p>
              </div>
              <span className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {screen.link ? (
                  <a href={screen.link.href} className="underline underline-offset-4 hover:text-foreground">
                    {screen.link.label}
                  </a>
                ) : null}
                {screen.doc ? (
                  <a href={`/implementation/${screen.doc.file}`} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
                    {screen.doc.label}
                  </a>
                ) : null}
                {PHASE_LABEL[screen.phase]}
              </span>
            </div>
          </div>

          <ol className="divide-y divide-line rounded-[20px] border border-line bg-white shadow-soft">
            {screen.tickets.map((t) => {
              const status = statusOf(t.id);
              const isOpen = open === t.id;
              return (
                <li key={t.id}>
                  <div className="flex items-center gap-3 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : t.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} />
                      <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">{t.id}</span>
                      <span
                        className={`min-w-0 flex-1 truncate text-sm ${
                          status === 'done' ? 'text-muted-foreground line-through decoration-line' : ''
                        }`}
                      >
                        {t.title}
                      </span>
                      <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{AREA_LABEL[t.area]}</span>
                    </button>
                    <select
                      value={status}
                      onChange={(e) => setStatus(t.id, e.target.value as TicketStatus)}
                      aria-label={`Status for ${t.id}`}
                      className="h-8 shrink-0 rounded-full border border-line bg-transparent px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  {isOpen && (
                    <div className="space-y-3 bg-paper/60 px-4 pb-4 pt-3 text-sm sm:pl-[4.25rem]">
                      <p>
                        <span className="text-muted-foreground">Done when · </span>
                        {t.accepts}
                      </p>
                      {CODE_STATE[t.id] && (
                        <p>
                          <span className="text-muted-foreground">In the code · </span>
                          {CODE_STATE[t.id].note}
                          {saved[t.id]?.status && saved[t.id]?.status !== codeStatus(t.id) && (
                            <>
                              {' '}
                              <button
                                type="button"
                                onClick={() => setStatus(t.id, codeStatus(t.id))}
                                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                              >
                                Use code status ({STATUS_LABEL[codeStatus(t.id)]})
                              </button>
                            </>
                          )}
                        </p>
                      )}
                      {t.dependsOn && t.dependsOn.length > 0 && (
                        <p className="text-muted-foreground">
                          Waits on ·{' '}
                          {t.dependsOn.map((d, i) => (
                            <span key={d}>
                              {i > 0 && ', '}
                              <span className="font-mono text-xs">{d}</span>
                              <span className={`ml-1 inline-block h-1.5 w-1.5 rounded-full align-middle ${STATUS_DOT[statusOf(d)]}`} />
                            </span>
                          ))}
                        </p>
                      )}
                      <textarea
                        value={saved[t.id]?.note ?? ''}
                        onChange={(e) => setNote(t.id, e.target.value)}
                        placeholder="Note"
                        rows={2}
                        className="w-full resize-y rounded-xl border border-line bg-white px-3 py-2 text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}

function Progress({
  tickets,
  statusOf,
  className = '',
}: {
  tickets: Ticket[];
  statusOf: (id: string) => TicketStatus;
  className?: string;
}) {
  const n = tickets.length || 1;
  const done = tickets.filter((t) => statusOf(t.id) === 'done').length;
  const active = tickets.filter((t) => ['in_progress', 'in_review'].includes(statusOf(t.id))).length;
  return (
    <div className={`flex w-full overflow-hidden rounded-full bg-neutral-200/70 ${className}`}>
      <div className="bg-primary" style={{ width: `${(done / n) * 100}%` }} />
      <div className="bg-amber-400" style={{ width: `${(active / n) * 100}%` }} />
    </div>
  );
}
