'use client';

/**
 * Cascading US address picker: State → City → ZIP.
 * - State: searchable dropdown of all states (stores the USPS abbreviation).
 * - City: searchable dropdown auto-populated with every city in the chosen state.
 * - ZIP: searchable dropdown of every ZIP within the chosen city.
 * Order (left → right): State, City, ZIP.
 *
 * Values are controlled by the parent. `onChange` receives a partial patch and
 * the component clears dependent fields when a parent field changes
 * (new state clears city + zip; new city clears zip).
 */
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { US_STATES, toStateCode, stateName } from '@/lib/us-states';

export type AddressValue = { state?: string; city?: string; zip?: string };

type Option = { value: string; label: string };

function Combo({
  value,
  onSelect,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  loading,
  allowCustom,
  display,
  onSearch,
  customPattern,
  defaultOpen = false,
}: {
  value: string;
  onSelect: (v: string) => void;
  options: Option[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  loading?: boolean;
  allowCustom?: boolean;
  display?: string; // overrides the button label when value isn't an option
  onSearch?: (query: string) => void;
  customPattern?: RegExp;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const filtered = (q
    ? options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
    : options
  ).slice(0, 80);

  const selected = options.find((o) => o.value === value);
  const label = selected?.label || display || value || '';
  const showCustom =
    !!allowCustom && q.length > 0 && (!customPattern || customPattern.test(query.trim())) && !options.some((o) => o.label.toLowerCase() === q || o.value.toLowerCase() === q);

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(''); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={searchPlaceholder.replace('Search ', '').replace('…', '')}
          disabled={disabled}
          className={cn(
            'flex min-h-11 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
            'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
            !label && 'text-muted-foreground',
          )}
        >
          <span className="truncate text-left">{label || placeholder}</span>
          {loading ? (
            <Loader2 className="ml-2 h-4 w-4 shrink-0 animate-spin opacity-50" />
          ) : (
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[200px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder={searchPlaceholder} value={query} onValueChange={(q) => { setQuery(q); onSearch?.(q); }} />
          <CommandList>
            {filtered.length === 0 && !showCustom && <CommandEmpty>{emptyText}</CommandEmpty>}
            {showCustom && (
              <CommandGroup>
                <CommandItem
                  value={`__custom__${query}`}
                  onSelect={() => { onSelect(query.trim()); setOpen(false); setQuery(''); }}
                >
                  Use &ldquo;{query.trim()}&rdquo;
                </CommandItem>
              </CommandGroup>
            )}
            {filtered.length > 0 && (
              <CommandGroup>
                {filtered.map((o) => (
                  <CommandItem
                    key={o.value}
                    value={o.value}
                    onSelect={() => { onSelect(o.value); setOpen(false); setQuery(''); }}
                  >
                    <Check className={cn('mr-2 h-4 w-4', value === o.value ? 'opacity-100' : 'opacity-0')} />
                    {o.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function AddressCascade({ value, onChange, className, labels = true, disabled = false, fields = ['state', 'city', 'zip'], onZipValidity }: {
  value: AddressValue; onChange: (patch: AddressValue) => void; className?: string; labels?: boolean; disabled?: boolean;
  fields?: ('state' | 'city' | 'zip')[];
  /** Reports whether the current ZIP belongs to the selected state (false = mismatch shown inline). */
  onZipValidity?: (ok: boolean) => void;
}) {
  const state = toStateCode(value.state) || value.state || '';
  const city = value.city || '';
  const zip = value.zip || '';
  const [cities, setCities] = useState<string[]>([]);
  const [zips, setZips] = useState<string[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingZips, setLoadingZips] = useState(false);
  const [error, setError] = useState('');
  const [zipError, setZipError] = useState('');
  // Once the ZIP is filled from the city list it shows as a plain value; "Change" brings the search back.
  const [showZipPicker, setShowZipPicker] = useState(false);
  useEffect(() => { setShowZipPicker(false); }, [state, city]);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const validityRef = useRef(onZipValidity);
  validityRef.current = onZipValidity;
  useEffect(() => { validityRef.current?.(!zipError); }, [zipError]);
  const valueRef = useRef(value);
  valueRef.current = value;
  useEffect(() => {
    setCities([]);
    if (!toStateCode(state)) return;
    const controller = new AbortController();
    setLoadingCities(true); setError('');
    fetch(`/api/geo/cities?state=${encodeURIComponent(state)}`, { signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error('City lookup failed'); return r.json(); })
      .then(d => { if (!controller.signal.aborted) setCities(d.cities || []); })
      .catch(e => { if (!controller.signal.aborted) { console.error('[Location cities]', e); setError('City suggestions unavailable. You can enter a city manually.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoadingCities(false); });
    return () => controller.abort();
  }, [state]);
  useEffect(() => {
    setZips([]);
    if (!toStateCode(state) || !city) return;
    const controller = new AbortController();
    setLoadingZips(true);
    fetch(`/api/geo/zips?${new URLSearchParams({ state, city })}`, { signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error('ZIP lookup failed'); return r.json(); })
      .then(d => {
        if (controller.signal.aborted) return;
        setZips(d.zips || []);
        // Auto-fill the primary (first) ZIP for the chosen city; the member can still pick another ZIP in this state.
        // Also auto-correct a stale/pasted ZIP that does not belong to the chosen state+city (e.g. an out-of-state
        // ZIP left over from a saved profile) so the field always holds a valid ZIP for the selection — no error.
        const cur = valueRef.current;
        // The endpoint is state-scoped; assert it really answered for the selected state before
        // auto-filling, so a stale/incorrect response can never write a cross-state ZIP.
        if (d.zips?.length >= 1 && d.state === state && cur.city === city && toStateCode(cur.state) === state) {
          const curZip = (cur.zip || '').slice(0, 5);
          if (!curZip || !d.zips.includes(curZip)) changeRef.current({ zip: d.zips[0] });
        }
      })
      .catch(e => { if (!controller.signal.aborted) { console.error('[Location ZIPs]', e); setError('ZIP suggestions unavailable. You can enter a ZIP manually.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoadingZips(false); });
    return () => controller.abort();
  }, [state, city]);
  // Hydrate an existing ZIP as well as a newly selected ZIP. Never overwrite a valid city alias.
  useEffect(() => {
    if (!/^\d{5}(-\d{4})?$/.test(zip)) { setZipError(''); return; }
    const controller = new AbortController();
    fetch(`/api/geo/zips?zip=${zip.slice(0, 5)}`, { signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error('ZIP autofill failed'); return r.json(); })
      .then(d => {
        if (controller.signal.aborted) return;
        const current = valueRef.current;
        if (current.zip !== zip) return;
        const currentState = toStateCode(current.state);
        if (!d.lookup) {
          setZipError(currentState ? `We could not find ZIP ${zip.slice(0, 5)} in ${stateName(currentState) || currentState}. Pick a ZIP from the list for your city.` : '');
          return;
        }
        if (!currentState) {
          // ZIP entered first: fill in its city and state.
          setZipError('');
          changeRef.current({ ...d.lookup, zip });
          return;
        }
        if (d.lookup.state !== currentState) {
          // Keep the chosen state as the source of truth; the ZIP must belong to it.
          setZipError(`ZIP ${zip.slice(0, 5)} is in ${stateName(d.lookup.state) || d.lookup.state}, not ${stateName(currentState) || currentState}. Choose a ZIP within ${stateName(currentState) || currentState}.`);
          return;
        }
        setZipError('');
        if (!current.city) changeRef.current({ city: d.lookup.city });
      })
      .catch(e => { if (!controller.signal.aborted) console.error('[Location autofill]', e); });
    return () => controller.abort();
  }, [zip]);
  return <div className={className}>
    <div className={cn('grid grid-cols-1 gap-3', fields.length === 3 ? 'sm:grid-cols-3' : fields.length === 2 ? 'sm:grid-cols-2' : '')}>
      {fields.includes('state') && <div className="min-w-0">
        {labels && <p className="text-xs font-medium mb-1">State</p>}
        <StateSelect value={state} disabled={disabled} onChange={state => onChange({ state, city: '', zip: '' })} />
      </div>}
      {fields.includes('city') && <div className="min-w-0">
        {labels && <p className="text-xs font-medium mb-1">City</p>}
        <Combo value={city} onSelect={city => onChange({ city, zip: '' })} options={cities.map(c => ({ value: c, label: c }))}
          placeholder={state ? 'Select city' : 'Choose a state first'} searchPlaceholder="Search cities…" emptyText={loadingCities ? 'Loading cities…' : 'No city found. Type a city to add it.'}
          disabled={disabled || !state} loading={loadingCities} allowCustom />
      </div>}
      {fields.includes('zip') && <div className="min-w-0">
        {labels && <p className="text-xs font-medium mb-1">ZIP code</p>}
        {city && zip && zips.includes(zip) && !zipError && !showZipPicker ? <>
          <div role="group" aria-label="ZIP code" data-testid="zip-filled" className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <span className="inline-flex min-w-0 items-center gap-2 font-medium"><Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden /><span className="truncate">{zip}</span></span>
            <button type="button" disabled={disabled} onClick={() => setShowZipPicker(true)} aria-label="Change ZIP code" className="-my-1 rounded px-2 py-1 text-xs font-medium text-primary hover:underline disabled:opacity-50">Change</button>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">{zips.length > 1 ? `Filled in from ${city}. Use Change if your office has a different ZIP.` : `Filled in from ${city}.`}</p>
        </> : <ZipSelect value={zip} disabled={disabled} options={zips} loading={loadingZips} defaultOpen={showZipPicker} state={state} onChange={zip => { setShowZipPicker(false); onChange({ zip }); }} />}
      </div>}
    </div>
    {zipError && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{zipError}</p>}
    {error && <p role="status" className="text-xs text-muted-foreground mt-2">{error}</p>}
  </div>;
}
/** Standalone searchable state dropdown (stores the USPS abbreviation). */
export function StateSelect({
  value,
  onChange,
  placeholder = 'Select state',
  disabled = false,
  className,
}: {
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const code = toStateCode(value) || (value || '').toUpperCase();
  const options: Option[] = US_STATES.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }));
  return (
    <div className={className}>
      <Combo
        value={code}
        disabled={disabled}
        display={code ? `${stateName(code)} (${code})` : ''}
        onSelect={(v) => onChange(toStateCode(v) || v.toUpperCase())}
        options={options}
        placeholder={placeholder}
        searchPlaceholder="Search states…"
        emptyText="No state found."
      />
    </div>
  );
}

/** ZIP-only forms use the same searchable dropdown without adding unused address fields. */
export function ZipSelect({ value, onChange, options = [], disabled = false, loading = false, placeholder = 'Select or search ZIP', className, defaultOpen = false, state }: {
  value: string; onChange: (zip: string) => void; options?: string[]; disabled?: boolean; loading?: boolean; placeholder?: string; className?: string; defaultOpen?: boolean; state?: string;
}) {
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<Option[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const local = options.length > 0;
  useEffect(() => {
    if (local) return;
    const controller = new AbortController();
    setRemote([]); setBusy(true); setError(false);
    const timer = setTimeout(() => {
      fetch(`/api/geo/zips?${new URLSearchParams({ q: query, ...(state ? { state } : {}) })}`, { signal: controller.signal })
        .then(async r => { if (!r.ok) throw new Error('ZIP search failed'); return r.json(); })
        .then(d => { if (!controller.signal.aborted) setRemote((d.suggestions || []).map((r: {zip: string; city: string; state: string}) => ({ value: r.zip, label: `${r.zip} — ${r.city}, ${r.state}` }))); })
        .catch(e => { if (!controller.signal.aborted) { console.error('[ZIP search]', e); setError(true); } })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, local, state]);
  return <div className={className}><Combo value={value} onSelect={onChange} options={local ? options.map(z => ({ value: z, label: z })) : remote}
    placeholder={placeholder} searchPlaceholder="Search ZIP codes…" onSearch={setQuery} disabled={disabled} loading={loading || (!local && busy)}
    emptyText={error ? 'Suggestions unavailable. Enter a ZIP manually.' : busy ? 'Loading ZIP codes…' : 'No ZIP found. Enter a five-digit ZIP.'} allowCustom customPattern={/^\d{5}(-\d{4})?$/} defaultOpen={defaultOpen} /></div>;
}

export function StateMultiSelect({ value, onChange }: { value: string; onChange: (states: string) => void }) {
  const selected = value.split(',').map(s => s.trim()).filter(Boolean);
  return <div className="space-y-2">
    <StateSelect value="" placeholder="Add a licensed state…" onChange={state => { if (!selected.includes(state)) onChange([...selected, state].join(', ')); }} />
    <div className="flex flex-wrap gap-2">{selected.map((state, i) => <button key={`${state}-${i}`} type="button" aria-label={`Remove ${state}`} className="min-h-11 rounded-full bg-muted text-foreground px-3 text-sm hover:bg-accent" onClick={() => onChange(selected.filter((_, index) => i !== index).join(', '))}>{stateName(state) || state} <span aria-hidden>×</span></button>)}</div>
  </div>;
}

/** Retain additional states/cities when changing the primary profile location. */
export function replacePrimaryLocation(list: string, primary: string): string {
  const rest = list.split(',').map(s => s.trim()).filter(Boolean).slice(1).filter(s => s !== primary);
  return [primary, ...rest].filter(Boolean).join(', ');
}

export function CityMultiSelect({ value, states, onChange }: { value: string; states: string; onChange: (cities: string) => void }) {
  const selected = value.split(',').map(s => s.trim()).filter(Boolean);
  const [options, setOptions] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const codes = states.split(',').map(s => toStateCode(s.trim())).filter(Boolean);
    Promise.all(codes.map(code => fetch(`/api/geo/cities?state=${code}`, {signal: controller.signal}).then(r => { if (!r.ok) throw new Error('City lookup failed'); return r.json(); })))
      .then(all => { if (!controller.signal.aborted) setOptions(Array.from(new Set<string>(all.flatMap(d => d.cities || []))).sort()); })
      .catch(e => { if (!controller.signal.aborted) { console.error('[Service cities]', e); setOptions([]); } });
    return () => controller.abort();
  }, [states]);
  return <div className="space-y-2"><Combo value="" onSelect={city => { if (!selected.includes(city)) onChange([...selected, city].join(', ')); }} options={options.map(c => ({ value: c, label: c }))} placeholder="Add a service city…" searchPlaceholder="Search cities…" emptyText="Select a state or type a city." allowCustom />
    <div className="flex flex-wrap gap-2">{selected.map((city, i) => <button key={`${city}-${i}`} type="button" aria-label={`Remove ${city}`} className="min-h-11 rounded-full bg-muted text-foreground px-3 text-sm" onClick={() => onChange(selected.filter((_, index) => i !== index).join(', '))}>{city} <span aria-hidden>×</span></button>)}</div>
  </div>;
}

/** Primary location is resolved from ZIP; geography never adds/removes professional licenses. */
export function ProfileLocationFields({ states, cities, zipCode, onChange }: { states: string; cities: string; zipCode: string; onChange: (v: { states: string; cities: string; zipCode: string }) => void }) {
  const [primaryState, setPrimaryState] = useState(states.split(',')[0]?.trim() || '');
  return <AddressCascade value={{ state: primaryState, city: cities.split(',')[0]?.trim(), zip: zipCode }} onChange={p => {
    if (p.state !== undefined) setPrimaryState(p.state);
    const additionalCities = cities.split(',').slice(1).map(c => c.trim()).filter(c => c && c !== p.city);
    onChange({
      states,
      cities: p.city !== undefined ? [p.city, ...additionalCities].join(', ') : cities,
      zipCode: p.zip ?? zipCode,
    });
  }} />;
}
