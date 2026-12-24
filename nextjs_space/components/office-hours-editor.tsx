'use client';

/**
 * OfficeHoursEditor — a day-by-day office-hours grid (like Google Business / Calendly).
 *
 * It is backward-compatible with the single free-text `officeHours` string used across
 * the website, directory listings and the AI builder: it SERIALIZES the grid to a clean,
 * human-readable string and PARSES that same format back on load. Any value it cannot
 * parse (legacy free text) is preserved in a "free text" fallback so nothing is ever lost.
 */

import { useEffect, useMemo, useState } from 'react';
import { Clock, Copy, Type as TypeIcon, LayoutGrid } from 'lucide-react';

type Status = 'open' | 'closed' | 'appointment' | '24h';
interface DayHours {
  status: Status;
  open: string; // 'HH:MM' (24h)
  close: string; // 'HH:MM' (24h)
}

const DASH = '–'; // en-dash, defined once to avoid literal-escape pitfalls in JSX

const DAYS: { key: string; short: string; long: string; weekday: boolean }[] = [
  { key: 'mon', short: 'Mon', long: 'Monday', weekday: true },
  { key: 'tue', short: 'Tue', long: 'Tuesday', weekday: true },
  { key: 'wed', short: 'Wed', long: 'Wednesday', weekday: true },
  { key: 'thu', short: 'Thu', long: 'Thursday', weekday: true },
  { key: 'fri', short: 'Fri', long: 'Friday', weekday: true },
  { key: 'sat', short: 'Sat', long: 'Saturday', weekday: false },
  { key: 'sun', short: 'Sun', long: 'Sunday', weekday: false },
];

const DEFAULT_DAY: DayHours = { status: 'closed', open: '09:00', close: '17:00' };

// 15-minute increments, 00:00 .. 23:45
const TIME_OPTIONS: { value: string; label: string }[] = (() => {
  const out: { value: string; label: string }[] = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 15) {
      const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      out.push({ value, label: to12h(value) });
    }
  }
  return out;
})();

function to12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  let h = Number(hStr);
  const m = mStr ?? '00';
  const period = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${m} ${period}`;
}

function from12h(label: string): string | null {
  const m = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2];
  const period = m[3].toUpperCase();
  if (h < 1 || h > 12) return null;
  if (period === 'AM') h = h === 12 ? 0 : h;
  else h = h === 12 ? 12 : h + 12;
  return `${String(h).padStart(2, '0')}:${min}`;
}

function dayLabel(d: DayHours): string {
  if (d.status === 'closed') return 'Closed';
  if (d.status === 'appointment') return 'By appointment';
  if (d.status === '24h') return 'Open 24 hours';
  return `${to12h(d.open)}${DASH}${to12h(d.close)}`;
}

/** Group consecutive days with identical hours into "Mon-Fri: ..." ranges. */
function serialize(state: Record<string, DayHours>): string {
  const groups: { days: string[]; label: string }[] = [];
  for (const day of DAYS) {
    const label = dayLabel(state[day.key]);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.days.push(day.short);
    else groups.push({ days: [day.short], label });
  }
  const nonClosed = groups.filter(g => g.label !== 'Closed');
  if (nonClosed.length === 0) return '';
  return groups
    .map(g => {
      const days = g.days.length === 1 ? g.days[0] : `${g.days[0]}${DASH}${g.days[g.days.length - 1]}`;
      return `${days}: ${g.label}`;
    })
    .join('; ');
}

const SHORT_TO_KEY: Record<string, string> = Object.fromEntries(DAYS.map(d => [d.short.toLowerCase(), d.key]));
const ORDER = DAYS.map(d => d.key);
const DASH_SPLIT = /–|-/; // split on en-dash or hyphen

function parseValueLabel(raw: string): DayHours | null {
  const v = raw.trim();
  if (/^closed$/i.test(v)) return { status: 'closed', open: '09:00', close: '17:00' };
  if (/^by appointment$/i.test(v)) return { status: 'appointment', open: '09:00', close: '17:00' };
  if (/^open 24 hours$/i.test(v) || /^24 hours$/i.test(v)) return { status: '24h', open: '00:00', close: '23:45' };
  const parts = v.split(DASH_SPLIT).map(s => s.trim());
  if (parts.length === 2) {
    const open = from12h(parts[0]);
    const close = from12h(parts[1]);
    if (open && close) return { status: 'open', open, close };
  }
  return null;
}

/** Parse our serialized format back into a 7-day state. Returns null if nothing parses. */
function parse(value: string): Record<string, DayHours> | null {
  if (!value || !value.trim()) return null;
  const state: Record<string, DayHours> = {};
  for (const d of DAYS) state[d.key] = { ...DEFAULT_DAY };
  let matched = 0;
  for (const chunk of value.split(';')) {
    const idx = chunk.indexOf(':');
    if (idx === -1) continue;
    const daysPart = chunk.slice(0, idx).trim();
    const valuePart = chunk.slice(idx + 1).trim();
    const parsed = parseValueLabel(valuePart);
    if (!parsed) continue;
    const keys: string[] = [];
    for (const seg of daysPart.split(',')) {
      const range = seg.split(DASH_SPLIT).map(s => s.trim().toLowerCase());
      if (range.length === 2 && SHORT_TO_KEY[range[0]] && SHORT_TO_KEY[range[1]]) {
        const a = ORDER.indexOf(SHORT_TO_KEY[range[0]]);
        const b = ORDER.indexOf(SHORT_TO_KEY[range[1]]);
        if (a !== -1 && b !== -1 && a <= b) for (let i = a; i <= b; i++) keys.push(ORDER[i]);
      } else {
        const k = SHORT_TO_KEY[seg.trim().toLowerCase()];
        if (k) keys.push(k);
      }
    }
    for (const k of keys) {
      state[k] = { ...parsed };
      matched++;
    }
  }
  return matched > 0 ? state : null;
}

const selectClass =
  'rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f] disabled:opacity-50';

export function OfficeHoursEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  // Decide initial mode: grid when empty or parseable, text when legacy free text.
  const initialParsed = useMemo(() => parse(value), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [mode, setMode] = useState<'grid' | 'text'>(value && !initialParsed ? 'text' : 'grid');
  const [state, setState] = useState<Record<string, DayHours>>(() => {
    const base: Record<string, DayHours> = {};
    for (const d of DAYS) base[d.key] = { ...DEFAULT_DAY };
    return initialParsed ?? base;
  });

  // Push serialized grid value upward whenever the grid changes (grid mode only).
  useEffect(() => {
    if (mode !== 'grid') return;
    const next = serialize(state);
    if (next !== value) onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode]);

  const setDay = (key: string, patch: Partial<DayHours>) =>
    setState(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const applyTo = (scope: 'weekdays' | 'all') => {
    const source = state.mon;
    setState(prev => {
      const next = { ...prev };
      for (const d of DAYS) {
        if (scope === 'all' || d.weekday) next[d.key] = { ...source };
      }
      return next;
    });
  };

  if (mode === 'text') {
    return (
      <div className="space-y-2">
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={`e.g. Mon${DASH}Fri 9am${DASH}5pm, Sat by appointment`}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]"
        />
        <button
          type="button"
          onClick={() => {
            const parsed = parse(value);
            if (parsed) setState(parsed);
            setMode('grid');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#23864f] hover:underline"
        >
          <LayoutGrid className="h-3.5 w-3.5" /> Use the day-by-day grid instead
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-input bg-background/60 divide-y divide-border">
        {DAYS.map(day => {
          const d = state[day.key];
          return (
            <div key={day.key} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-24 shrink-0 text-sm font-medium text-foreground">{day.long}</span>
              <select
                aria-label={`${day.long} status`}
                value={d.status}
                onChange={e => setDay(day.key, { status: e.target.value as Status })}
                className={selectClass}
              >
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="appointment">By appointment</option>
                <option value="24h">Open 24 hours</option>
              </select>
              {d.status === 'open' && (
                <div className="flex items-center gap-1.5">
                  <select aria-label={`${day.long} opening time`} value={d.open} onChange={e => setDay(day.key, { open: e.target.value })} className={selectClass}>
                    {TIME_OPTIONS.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                  <span className="text-sm text-muted-foreground">to</span>
                  <select aria-label={`${day.long} closing time`} value={d.close} onChange={e => setDay(day.key, { close: e.target.value })} className={selectClass}>
                    {TIME_OPTIONS.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <button type="button" onClick={() => applyTo('weekdays')} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#23864f] hover:underline">
          <Copy className="h-3.5 w-3.5" /> Apply Monday to weekdays
        </button>
        <button type="button" onClick={() => applyTo('all')} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#23864f] hover:underline">
          <Copy className="h-3.5 w-3.5" /> Apply Monday to every day
        </button>
        <button type="button" onClick={() => setMode('text')} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
          <TypeIcon className="h-3.5 w-3.5" /> Enter as free text
        </button>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>Shown on your website and listings as: <span className="font-medium text-foreground">{serialize(state) || 'Closed all week'}</span></span>
      </p>
    </div>
  );
}
