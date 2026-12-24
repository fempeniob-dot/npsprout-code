/**
 * Ordering for "Found details" lists: field (email first) → status (applied,
 * verified, review, rejected) → confidence (high → low). Pure, so the check
 * script can exercise it without a database.
 */
const FIELD_ORDER: Record<string, number> = { email: 0, phone: 1, website: 2, address: 3, npi: 4 };
const CONF_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };
const STATUS_ORDER: Record<string, number> = { applied: 0, verified: 1, review: 2, rejected: 3 };

export interface SortableField { field: string; status: string; confidence: string }

export function compareEnrichmentFields(a: SortableField, b: SortableField): number {
  return (FIELD_ORDER[a.field] ?? 9) - (FIELD_ORDER[b.field] ?? 9)
    || (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
    || (CONF_ORDER[a.confidence] ?? 9) - (CONF_ORDER[b.confidence] ?? 9);
}
