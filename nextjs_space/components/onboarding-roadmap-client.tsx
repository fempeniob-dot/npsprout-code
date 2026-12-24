'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  PHASES,
  ALL_ITEMS,
  STATUS_ORDER,
  STATUS_LABEL,
  STATUS_DOT,
  ONBOARDING_TIMELINE,
  type ItemStatus,
  type RoadmapItem,
  type RoadmapPhase,
} from '@/lib/onboarding-roadmap/roadmap-data';
import {
  UserCheck,
  Globe,
  MapPin,
  Search,
  Star,
  FileText,
  Users,
  MessageSquare,
  Flame,
  Rocket,
  ChevronDown,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';

const STORAGE_KEY = 'np_onboarding_roadmap_v1';

const ICONS: Record<string, LucideIcon> = {
  UserCheck,
  Globe,
  MapPin,
  Search,
  Star,
  FileText,
  Users,
  MessageSquare,
  Flame,
};

type Saved = Record<string, { status?: ItemStatus; note?: string }>;

function loadSaved(): Saved {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : {};
  } catch {
    return {};
  }
}

export function OnboardingRoadmapClient() {
  const [saved, setSaved] = useState<Saved>({});
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<string>(PHASES[0].slug);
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

  const statusOf = (id: string): ItemStatus => saved[id]?.status ?? 'todo';
  const setStatus = (id: string, status: ItemStatus) =>
    setSaved((s) => ({ ...s, [id]: { ...s[id], status } }));
  const setNote = (id: string, note: string) => setSaved((s) => ({ ...s, [id]: { ...s[id], note } }));

  // An item counts toward progress when it's done or explicitly N/A.
  const isComplete = (id: string) => ['done', 'na'].includes(statusOf(id));
  const doneCount = (items: RoadmapItem[]) => items.filter((i) => isComplete(i.id)).length;

  const overall = useMemo(() => {
    const total = ALL_ITEMS.length;
    const done = ALL_ITEMS.filter((i) => isComplete(i.id)).length;
    return { total, done, pct: Math.round((done / total) * 100) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const phase: RoadmapPhase = PHASES.find((p) => p.slug === active) ?? PHASES[0];
  const PhaseIcon = ICONS[phase.icon] ?? Rocket;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 text-neutral-900">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Rocket className="h-6 w-6 text-emerald-600" />
            <h1 className="text-2xl font-bold">Onboarding Roadmap</h1>
          </div>
          <p className="mt-1 text-sm text-neutral-600">
            The path we take a beta tester through — from signup to a marketing engine that produces
            referrals. {PHASES.length} phases, {ALL_ITEMS.length} steps.
          </p>
          <p className="mt-0.5 text-xs text-neutral-400">
            Based on our in-app journey &amp; roadmap. Your progress is saved in this browser.
          </p>
        </div>
        <div className="min-w-[240px]">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">{overall.pct}% complete</span>
            <span className="text-neutral-500">
              {overall.done}/{overall.total}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-200">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${overall.pct}%` }} />
          </div>
        </div>
      </header>

      {/* Onboarding timeline */}
      <section className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
          Beta tester onboarding timeline
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ONBOARDING_TIMELINE.milestones.map((m, idx) => (
            <div key={m.key} className="relative rounded-xl border border-emerald-100 bg-white p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <span className="text-xs font-semibold text-emerald-700">{m.time}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-neutral-900">{m.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">{m.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Phases + items */}
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Phase nav */}
        <nav className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {PHASES.map((p) => {
              const d = doneCount(p.items);
              const Icon = ICONS[p.icon] ?? Rocket;
              const isActive = p.slug === active;
              const pct = Math.round((d / p.items.length) * 100);
              return (
                <li key={p.slug} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActive(p.slug);
                      setOpen(null);
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-left transition-colors ${
                      isActive ? 'bg-white shadow-sm ring-1 ring-emerald-200' : 'hover:bg-white/70'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm">
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-emerald-600' : 'text-neutral-400'}`} />
                      <span className={`min-w-0 flex-1 truncate ${isActive ? 'font-medium' : ''}`}>{p.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-neutral-500">
                        {d}/{p.items.length}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-neutral-200">
                      <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Active phase */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
                  <PhaseIcon className="h-5 w-5 text-emerald-600" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">{phase.name}</h2>
                  <p className="mt-0.5 max-w-xl text-sm text-neutral-600">{phase.goal}</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 text-xs">
                <span className="rounded-full bg-neutral-100 px-2.5 py-1 font-medium text-neutral-700">{phase.window}</span>
                <span className="text-neutral-400">{phase.effort}</span>
              </div>
            </div>
          </div>

          <ol className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {phase.items.map((item) => {
              const status = statusOf(item.id);
              const isOpen = open === item.id;
              const complete = isComplete(item.id);
              return (
                <li key={item.id}>
                  <div className="flex items-center gap-3 px-4 py-3">
                    {/* Checkbox toggles done */}
                    <button
                      type="button"
                      aria-label={complete ? 'Mark not done' : 'Mark done'}
                      onClick={() => setStatus(item.id, status === 'done' ? 'todo' : 'done')}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        status === 'done'
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-neutral-300 hover:border-emerald-400'
                      }`}
                    >
                      {status === 'done' && (
                        <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                          <path
                            fillRule="evenodd"
                            d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 011.4-1.4l3.3 3.29 6.8-6.8a1 1 0 011.4 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : item.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} />
                      <span className={`min-w-0 flex-1 truncate text-sm ${complete ? 'text-neutral-400 line-through' : ''}`}>
                        {item.title}
                      </span>
                      {item.time && (
                        <span className="hidden shrink-0 text-xs text-neutral-400 sm:inline">{item.time}</span>
                      )}
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
                      )}
                    </button>

                    <select
                      value={status}
                      onChange={(e) => setStatus(item.id, e.target.value as ItemStatus)}
                      aria-label={`Status for ${item.title}`}
                      className="h-8 shrink-0 rounded-full border border-neutral-200 bg-transparent px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-300"
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {isOpen && (
                    <div className="space-y-3 bg-neutral-50/70 px-4 pb-4 pt-3 text-sm sm:pl-12">
                      <p className="text-neutral-700">{item.detail}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                        {item.where && (
                          <span>
                            <span className="text-neutral-400">Where · </span>
                            {item.where}
                          </span>
                        )}
                        {item.time && (
                          <span>
                            <span className="text-neutral-400">Time · </span>
                            {item.time}
                          </span>
                        )}
                      </div>
                      <textarea
                        value={saved[item.id]?.note ?? ''}
                        onChange={(e) => setNote(item.id, e.target.value)}
                        placeholder="Note (e.g. which tester, blockers, next action)"
                        rows={2}
                        className="w-full resize-y rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-300"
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
