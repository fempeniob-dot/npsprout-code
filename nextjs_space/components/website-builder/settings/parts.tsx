'use client';
// The pieces every row of the settings page is made of.
import { useId, type ReactNode, type Ref } from 'react';
import { PILL_GO, PILL_QUIET } from '@/components/ai-team/change-card';
import { SETTINGS } from '@/lib/ai-team/builder-words';

export const ROW = 'flex flex-wrap items-center gap-2', MUTED = 'text-[14px] text-[#6b655c]', LONG = '[overflow-wrap:anywhere]';
const FOCUS = 'focus:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[#7db794]';

/** Sends one change and reads the answer. `data` is null when the app could not be reached. */
export async function send(url: string, method: string, body?: unknown): Promise<{ ok: boolean; data: any }> {
  try {
    const response = await fetch(url, { method, cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    return { ok: response.ok && data?.ok !== false && !data?.error, data };
  } catch { return { ok: false, data: null }; }
}

/** One setting: its name, what it is now, and what pressing it does. With `children` it opens in place. */
export function Row({ title, value, action, open = false, danger = false, head, onPress, children }: {
  title: string; value: string; action: string; open?: boolean; danger?: boolean; head?: Ref<HTMLButtonElement>; onPress: () => void; children?: ReactNode;
}) {
  const opens = children !== undefined;
  return <div className="border-t border-[#e7e1d6] first:border-t-0">
    <button ref={head} type="button" aria-expanded={opens ? open : undefined} onClick={onPress} className={`flex min-h-[68px] w-full items-center gap-3 px-3.5 py-2.5 text-left lg:px-[18px] ${FOCUS}`}>
      <span className="min-w-0 flex-1"><span className="block font-medium text-[#14362a]">{title}</span> <span className={`block ${MUTED} ${LONG}`}>{value}</span></span>{' '}
      <span className={`shrink-0 text-[15px] font-medium ${danger ? 'text-[#b42318]' : 'text-[#1c6d41]'}`}>{open ? SETTINGS.close : action}</span>
    </button>
    {opens && open && <div className="grid gap-3 px-3.5 pb-4 lg:px-[18px]">{children}</div>}
  </div>;
}

export function Field({ label, value, onChange, error, invalid, hint, prefix, lines, maxLength, type = 'text', capitals }: {
  label: string; value: string; onChange: (value: string) => void; error?: string; invalid?: boolean; hint?: string; prefix?: string; lines?: number; maxLength?: number; type?: string; capitals?: boolean;
}) {
  const id = useId(), bad = !!error || invalid;
  const described = [prefix ? `${id}-prefix` : '', error ? `${id}-error` : '', hint ? `${id}-hint` : ''].filter(Boolean).join(' ') || undefined;
  const shared = { id, value, maxLength, 'aria-invalid': bad || undefined, 'aria-describedby': described, className: 'min-w-[9ch] flex-1 bg-transparent py-2.5 text-[16px] text-[#2b2824] outline-none' };
  return <div>
    <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
    <div className={`flex min-h-[48px] flex-wrap items-center rounded-xl bg-white px-3.5 focus-within:ring-[3px] focus-within:ring-[#7db794] ${bad ? 'border-2 border-[#b42318]' : 'border border-[#6b7a73]'}`}>
      {prefix && <span id={`${id}-prefix`} className={`text-[#6b655c] ${LONG}`}>{prefix}</span>}
      {lines ? <textarea {...shared} rows={lines} onChange={event => onChange(event.target.value)} /> : <input {...shared} type={type} autoCapitalize={capitals ? 'characters' : 'none'} spellCheck={false} onChange={event => onChange(event.target.value)} />}
    </div>
    {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-[14px] font-medium text-[#b42318]">{error}</p>}
    {hint && <p id={`${id}-hint`} className={`mt-1.5 ${MUTED}`}>{hint}</p>}
  </div>;
}

/** The two buttons under a form. */
export function Buttons({ main, disabled, onCancel }: { main: string; disabled: boolean; onCancel: () => void }) {
  return <div className={ROW}><button type="submit" disabled={disabled} className={PILL_GO}>{main}</button><button type="button" onClick={onCancel} className={PILL_QUIET}>{SETTINGS.cancel}</button></div>;
}

export function Tiles({ items }: { items: { number: number; label: string }[] }) {
  return <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">{items.map(item => <div key={item.label} className="flex flex-col rounded-[14px] bg-[#f2f6f2] p-3">
    <dt className={`order-2 leading-snug ${MUTED}`}>{item.label}</dt><dd className="font-display text-[26px] font-medium text-[#14362a]">{item.number}</dd>
  </div>)}</dl>;
}
