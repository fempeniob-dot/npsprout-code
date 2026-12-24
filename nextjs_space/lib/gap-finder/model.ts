// Shared, client-safe model + helpers for the admin Gap Finder.
// Data: bundled county snapshot in data/gap-finder (CMS NPI file + CDC PLACES).

export type PracticeAuthority = 'Independent' | 'Partial' | 'Physician required';

export type County = {
  f: string; s: string; n: string; t: string; p: number; cp: number; r: string;
  np: number; md: number; phd: number; sw: number; co: number;
  rx: number; rxc: number; tx: number; txc: number; d: number; dep: number | null;
  dpr: number; dpt: number; u: number | null; inc: number | null;
  o: number; ol: number; orf: number; tpr: number; rxe: number; txe: number;
  gr: number; gt: number; pa: PracticeAuthority; nf: string;
};

export type GapMeta = {
  pa: Record<string, [string, string]>;
  nat: { rx: number; tx: number; d: number; dpr: number; dpt: number; tpr: number };
  mapAliases: Record<string, string>;
  vintage: string;
  refW: number[];
};

export type GapGeo = { viewBox: [number, number, number, number]; counties: [string, string][]; stateMesh: string };

export type GapDataset = { counties: County[]; meta: GapMeta; geo: GapGeo };

export type ViewId = 'rx' | 'tx' | 'ref';
export type ScoreKey = 'o' | 'ol' | 'orf';

export const VIEWS: Record<ViewId, {
  label: string; score: ScoreKey; map: string; short: string; table: string; cols: [string, string, string];
}> = {
  rx: { label: 'PMHNP / prescriber', score: 'o', map: 'Office opportunity score, PMHNP', short: 'Office opportunity', table: 'Counties ranked for a PMHNP office', cols: ['County per 100k', 'Catchment per 100k', 'Distressed per clinician'] },
  tx: { label: 'LCSW / therapist', score: 'ol', map: 'Opportunity score, LCSW / therapist', short: 'LCSW opportunity', table: 'Counties ranked for an LCSW / therapy practice', cols: ['County per 100k', 'Catchment per 100k', 'Distressed per clinician'] },
  ref: { label: 'PMHNP referral pool', score: 'orf', map: 'Referral opportunity score, PMHNP', short: 'Referral opportunity', table: 'Counties ranked by therapist referral pool for a PMHNP', cols: ['Prescribers per 100k', 'Therapists per 100k', 'Therapists per prescriber'] },
};

export const RAMP = ['#cde2fb', '#9ec5f4', '#5598e7', '#256abf', '#0d366b'] as const;
export const OFF = '#e6e9ec';
export const SEL = '#d9480f';

export const PA_STYLE: Record<string, string> = {
  Independent: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Partial: 'bg-amber-50 text-amber-700 ring-amber-200',
  'Physician required': 'bg-rose-50 text-rose-700 ring-rose-200',
};

export type Filters = { view: ViewId; pa: 'all' | PracticeAuthority; st: string; minpop: number; rur: '' | 'metro' | 'non'; q: string };
export const DEFAULT_FILTERS: Filters = { view: 'rx', pa: 'all', st: '', minpop: 25000, rur: '', q: '' };

export const DASH = '–';
export const fmt = (n: number | null | undefined) => (n == null ? DASH : Math.round(n).toLocaleString('en-US'));
export const f1 = (n: number | null | undefined) => (n == null ? DASH : (+n).toFixed(1));
export const money = (n: number | null | undefined) => (n == null ? DASH : `$${Math.round(n / 1000)}k`);

export function passes(d: County, F: Filters): boolean {
  if (F.pa !== 'all' && d.pa !== F.pa) return false;
  if (F.st && d.s !== F.st) return false;
  if (d.p < F.minpop) return false;
  const metro = /^Metro/.test(d.r);
  if (F.rur === 'metro' && !metro) return false;
  if (F.rur === 'non' && metro) return false;
  if (F.q) {
    const q = F.q.toLowerCase();
    if (!(d.n.toLowerCase().includes(q) || (d.t || '').toLowerCase().includes(q) || d.s.toLowerCase() === q)) return false;
  }
  return true;
}

/** Quintile breaks per score key across all counties (matches the original tool). */
export function quintileBreaks(rows: County[]): Record<ScoreKey, number[]> {
  const b = (k: ScoreKey) => {
    const v = rows.map((d) => d[k]).sort((a, c) => a - c);
    return [0.2, 0.4, 0.6, 0.8].map((p) => v[Math.floor(p * (v.length - 1))]);
  };
  return { o: b('o'), ol: b('ol'), orf: b('orf') };
}

export function quintile(v: number, breaks: number[]): number {
  let i = 0;
  while (i < 4 && v > breaks[i]) i++;
  return i;
}

export type SortKey = 'n' | 'pa' | 'SCORE' | 'p' | 'R1' | 'R2' | 'd' | 'G' | 'u' | 'inc';

export function valueOf(d: County, k: SortKey, view: ViewId): number | string | null {
  if (k === 'SCORE') return d[VIEWS[view].score];
  if (k === 'R1') return view === 'rx' ? d.rx : view === 'tx' ? d.tx : d.rxe;
  if (k === 'R2') return view === 'rx' ? d.rxc : view === 'tx' ? d.txc : d.txe;
  if (k === 'G') return view === 'rx' ? d.dpr : view === 'tx' ? d.dpt : d.tpr;
  return d[k];
}

export function quadrant(d: County, nat: GapMeta['nat']): { label: string; tone: 'good' | 'mid' | 'low' } {
  const hiT = d.txe >= nat.tx;
  const loR = d.rxe < nat.rx;
  if (hiT && loR) return { label: 'Referral-rich, prescriber-poor', tone: 'good' };
  if (hiT) return { label: 'Referral-rich, prescriber-rich', tone: 'mid' };
  if (loR) return { label: 'Few therapists, few prescribers', tone: 'low' };
  return { label: 'Few therapists, prescriber-rich', tone: 'low' };
}

/** "Phoenix (1665k), Mesa (513k)" → ["Phoenix", "Mesa"]. Falls back to the county name. */
export function townsOf(d: County): string[] {
  const towns = (d.t || '')
    .split(',')
    .map((s) => s.replace(/\s*\(.*$/, '').trim())
    .filter(Boolean);
  if (towns.length) return towns;
  const base = d.n.replace(/\s+(County|Parish|Borough|Census Area|City and Borough|Municipality|Planning Region|city)$/i, '').trim();
  return base ? [base] : [];
}

export const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine',
  MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
  NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

// ---- Live NPI feed (shared shape between API route and client)

export type LiveKind = 'rx' | 'tx';

export type LiveProvider = {
  npi: string;
  name: string;
  credential: string;
  role: string;
  taxonomy: string;
  city: string;
  zip: string;
  phone: string;
  enumeratedAt: string; // YYYY-MM-DD
  updatedAt: string; // YYYY-MM-DD
};

export type LiveFeed = {
  state: string;
  city: string;
  kind: LiveKind;
  fetchedAt: string; // ISO
  providers: LiveProvider[];
  truncated: boolean;
  partial: boolean;
  cached: boolean;
};
