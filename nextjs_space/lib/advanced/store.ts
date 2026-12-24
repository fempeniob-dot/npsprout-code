// Preview persistence: every Advanced preview keeps its sample state in
// localStorage so flows survive a refresh. Call only from effects / handlers.
// When the real plumbing lands these keys are replaced by API routes.

export const STORE_KEYS = {
  launch: 'adv_preview_launch_v1',
  content: 'adv_preview_content_v1',
  contentSettings: 'adv_preview_content_settings_v1',
  rotation: 'adv_preview_rotation_v1',
  viewAs: 'adv_preview_view_as',
  facts: 'adv_preview_facts_v1', // sample Practice Info shared by all three previews
  reviewCount: 'adv_preview_review_count',
  planner: 'adv_preview_planner_v1', // Content Studio Planner (Meta-style calendar)
} as const;

export const ALL_PREVIEW_KEYS = [
  'adv_preview_launch_v1',
  'adv_preview_content_v1',
  'adv_preview_content_settings_v1',
  'adv_preview_rotation_v1',
  'adv_preview_facts_v1',
  'adv_preview_review_count',
  'adv_preview_launch_fixes_v1',
  'adv_preview_planner_v1',
];

// Fired whenever a preview changes shared state (facts, review count) so other
// mounted previews (and the sidebar badge) can refresh.
export const PREVIEW_EVENT = 'adv-preview:changed';

export function emitPreviewChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PREVIEW_EVENT));
}

export function loadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked — preview simply won't persist
  }
}

export function clearJson(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

// Cross-feature hand-off: Launch Center "Fix it for me" on copy creates an item
// in the Content Studio review queue (AI-written public words need approval).
export const PENDING_LAUNCH_FIXES_KEY = 'adv_preview_launch_fixes_v1';

export interface PendingLaunchFix {
  id: string;
  checkId: string;
  title: string;
  body: string;
  createdAt: string;
  channel?: 'website' | 'gbp'; // default website; 'gbp' for Google profile answers
}
