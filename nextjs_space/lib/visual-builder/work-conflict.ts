/** Same-document bridge from the existing revision UI to its assigned execution controller.
 * This is not a write lock: the server's revision check + row lock remain authoritative. */
export const WEBSITE_CONFLICT_EVENT = 'np:website-save-conflict';
export const WEBSITE_CONFLICT_NOTE = 'Shared draft changed. Take control, resolve the save conflict by preserving your work and loading the latest draft, then Resume. No conflicting save was applied.';
const conflicts = new Set<string>();
export function setWebsiteConflict(websiteId: string, active: boolean) {
  if (active) conflicts.add(websiteId); else conflicts.delete(websiteId);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(WEBSITE_CONFLICT_EVENT, { detail: { websiteId, active } }));
}
export function websiteConflictAt(path: string) {
  const id = /^\/website-builder\/([A-Za-z0-9_-]+)\/stage$/.exec(path)?.[1];
  return !!id && conflicts.has(id);
}
/** Recovery copies in another active work document are never imported or cleared. */
export function recoveryScope(websiteId: string) {
  const task = typeof window !== 'undefined' ? new URLSearchParams(window.location?.search || '').get('agent-execution') : null;
  const base = `visual-recovery:${websiteId}:`;
  return task ? `${base}agent:${encodeURIComponent(task)}:` : base;
}
export function recoveryBelongsTo(key: string, websiteId: string, scope: string) {
  const base = `visual-recovery:${websiteId}:`;
  if (scope !== base) return key.startsWith(scope);
  return (key.startsWith(base) && !key.startsWith(`${base}agent:`)) || key === `visual-draft:${websiteId}`;
}
