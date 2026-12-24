// Server-only helpers for US city/ZIP lookups, backed by the `zipcodes` dataset.
// Do NOT import this from client components — it pulls in the full ZIP database.
import zipcodes from 'zipcodes';
import { US_STATES, toStateCode, stateName } from './us-states';

type ZipRow = { zip: string; city: string; state: string };

/** Unique, alphabetically sorted list of city names for a state (abbreviation or full name). */
export function citiesForState(stateInput: string): string[] {
  const code = toStateCode(stateInput);
  if (!code) return [];
  const rows = (zipcodes.lookupByState(code) || []) as ZipRow[];
  const set = new Set<string>();
  for (const r of rows) {
    if (r?.city) set.add(r.city.trim());
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

/** Sorted list of ZIP codes within a given city of a state. */
export function zipsForCity(stateInput: string, cityInput: string): string[] {
  const code = toStateCode(stateInput);
  const city = (cityInput || '').trim().toLowerCase();
  if (!code || !city) return [];
  const rows = (zipcodes.lookupByState(code) || []) as ZipRow[];
  const set = new Set<string>();
  for (const r of rows) {
    if (r?.city && r.city.trim().toLowerCase() === city && r.zip) set.add(r.zip);
  }
  return Array.from(set).sort();
}

/** Reverse lookup: given a 5-digit ZIP, return its city + state code (or null). */
export function lookupZip(zip: string): { city: string; state: string } | null {
  const z = (zip || '').trim().slice(0, 5);
  if (!/^\d{5}$/.test(z)) return null;
  const row = zipcodes.lookup(z) as ZipRow | undefined;
  if (!row?.city || !row?.state) return null;
  return { city: row.city, state: row.state };
}

/** Bounded prefix/city search for standalone ZIP dropdowns; keeps the dataset server-side.
 *  Pass `stateInput` to scope results to one state — a ZIP field that already knows its
 *  state must never offer a ZIP from another state. */
export function searchZips(query: string, stateInput?: string | null): ZipRow[] {
  const q = query.trim().toLowerCase();
  const scoped = toStateCode(stateInput || '');
  const codes = scoped ? [scoped] : US_STATES.map(s => s.code);
  const rows: ZipRow[] = [];
  for (const code of codes) {
    for (const row of (zipcodes.lookupByState(code) || []) as ZipRow[]) {
      if (!q || row.zip.startsWith(q) || row.city.toLowerCase().includes(q)) rows.push({ zip: row.zip, city: row.city, state: row.state });
      if (rows.length >= 80) return rows;
    }
  }
  return rows;
}

/** Shared, member-facing wording for a state/ZIP mismatch (client and server use the same sentence). */
export function zipStateMismatchMessage(zip: string, stateInput?: string | null): string | null {
  const code = toStateCode(stateInput || '');
  if (!code) return null;
  const found = lookupZip(zip);
  if (!found || found.state === code) return null;
  const wanted = stateName(code) || code;
  return `ZIP ${(zip || '').trim().slice(0, 5)} is in ${stateName(found.state) || found.state}, not ${wanted}. Choose a ZIP within ${wanted}.`;
}
