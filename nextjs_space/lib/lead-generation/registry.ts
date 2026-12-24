import { SearchFilters, RegistryLead, normalizeRegistryRecord } from './core';
import { LeadGenerationError, workerRequest } from './worker';

export async function searchRegistry(filters: SearchFilters, fetchImpl: typeof fetch = fetch) {
  let rows: any[];
  if (filters.source !== 'cms') {
    const data = await workerRequest('/v1/npi/search', filters, 90000);
    if (!Array.isArray(data.results)) throw new LeadGenerationError('NPI worker returned an invalid result.');
    rows = data.results;
  } else {
    const params = new URLSearchParams({ version: '2.1', taxonomy_description: 'Psych/Mental Health', enumeration_type: filters.entityType,
      state: filters.state, address_purpose: 'LOCATION', limit: '200', skip: String(filters.skip) });
    if (filters.city) params.set('city', filters.city);
    if (filters.postalCode) params.set('postal_code', filters.postalCode);
    let response: Response;
    try { response = await fetchImpl(`https://npiregistry.cms.hhs.gov/api/?${params}`, { cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json' } }); }
    catch { throw new LeadGenerationError('The official NPI registry is unavailable. No results have been invented or saved.'); }
    if (!response.ok) throw new LeadGenerationError(`NPI registry returned ${response.status}. Please try later.`, response.status === 429 ? 429 : 502);
    let data: any;
    try { data = await response.json(); } catch { throw new LeadGenerationError('NPI registry returned a non-JSON response.'); }
    if (data.Errors?.length) throw new LeadGenerationError('NPI registry rejected the search. Check the state, city, and ZIP.', 400);
    if (!Array.isArray(data.results) && data.result_count !== 0) throw new LeadGenerationError('NPI registry returned an unexpected result format.');
    rows = data.results ?? [];
  }
  const unique = new Map<string, RegistryLead>();
  for (const raw of rows) { const lead = normalizeRegistryRecord(raw, filters); if (lead) unique.set(lead.npi, lead); }
  const fullPage = rows.length >= 200;
  return { leads: [...unique.values()], rawCount: rows.length, nextSkip: fullPage && filters.skip < 1000 ? filters.skip + 200 : null,
    limited: fullPage && filters.skip === 1000,
    coverage: 'Registry search is limited to 1,200 raw results per query. This is not a complete national snapshot; same-server national importing is not implemented. Results are active records with the PMHNP taxonomy, not a certification or ownership check.' };
}
