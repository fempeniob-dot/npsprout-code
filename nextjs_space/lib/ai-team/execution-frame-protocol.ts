import { allowedPage } from '@/lib/browser-vision/policy';
export const FRAME_PROTOCOL = 'np-agent-frame-v1';
export function executionFramePath(path: string, id: string): string {
  if (!path.startsWith('/') || path.startsWith('//') || /[?#\\]/.test(path) || !allowedPage(path)) throw new Error('Invalid work-area destination.');
  return `${path}?agent-execution=${encodeURIComponent(id)}`;
}
/** A different document must never silently restart/replay an already-started task. */
export function frameReadiness(current: string | undefined, incoming: unknown): 'start' | 'duplicate' | 'interrupted' | 'invalid' {
  if (typeof incoming !== 'string' || !incoming || incoming.length > 100) return 'invalid';
  if (!current) return 'start';
  return current === incoming ? 'duplicate' : 'interrupted';
}
