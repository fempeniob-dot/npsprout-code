// Store only edited fields, never a whole stale profile. A newer server edit
// wins over an old browser draft; an intentional empty value is still an edit.
export type PracticeDraft = Record<string, { base: unknown; value: unknown }>;
const READ_ONLY = new Set(['hasPracticeProfile', 'fullName', 'serviceCities', 'onboardingAnswers', 'accountEmail', 'internalSitePublished', 'internalSiteSlug']);
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function practiceChanges(current: object, saved: object): Record<string, unknown> {
  const baseline = saved as Record<string, unknown>;
  const values = current as Record<string, unknown>;
  const changes = Object.fromEntries(Object.entries(current).filter(([key, value]) => !READ_ONLY.has(key) && !equal(value, baseline[key])));
  // These two fields are one answer: never restore/save uncertainty separately
  // from its plans, especially after an edit made from another browser.
  if (('insurances' in changes || 'insuranceNotSure' in changes) && 'insuranceNotSure' in values) {
    changes.insurances = values.insurances;
    changes.insuranceNotSure = values.insuranceNotSure;
  }
  return changes;
}

export function makePracticeDraft(current: object, saved: object): PracticeDraft {
  const baseline = saved as Record<string, unknown>;
  return Object.fromEntries(Object.entries(practiceChanges(current, saved)).map(([key, value]) => [key, { base: baseline[key], value }]));
}

export function restorePracticeDraft<T extends object>(saved: T, draft: unknown): T {
  const restored = { ...saved };
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return restored;
  const insuranceKeys = ['insurances', 'insuranceNotSure'];
  const entries = draft as PracticeDraft;
  const insuranceConflict = insuranceKeys.some(key => {
    const entry = entries[key];
    return entry && typeof entry === 'object' && 'base' in entry && !equal((saved as Record<string, unknown>)[key], entry.base);
  });
  for (const [key, entry] of Object.entries(draft)) {
    if (insuranceConflict && insuranceKeys.includes(key)) continue;
    if (READ_ONLY.has(key) || !(key in saved) || !entry || typeof entry !== 'object' || !('base' in entry) || !('value' in entry)) continue;
    const field = key as keyof T;
    if (equal(saved[field], entry.base)) restored[field] = entry.value;
  }
  return restored;
}
