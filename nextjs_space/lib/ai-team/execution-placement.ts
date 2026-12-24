import { AI_AGENTS } from './agents';
import { normalizeAppPath } from '@/lib/browser-vision/policy';

type Placement = 'inline' | 'iframe';
type TaskDestination = { agentId: string; initialPath?: string };
/** Active team work always uses its assigned document, regardless of destination or preference. */
export function isolatedTeamTask(task?: TaskDestination): boolean {
  return !!task && AI_AGENTS.some(a => a.copilotAgentId === task.agentId && a.available && !a.standby);
}
/** Website-specific classification retained for consumers that need the website capability. */
export function isolatedWebsiteTask(task?: TaskDestination): boolean {
  if (!task || !isolatedTeamTask(task)) return false;
  const path = normalizeAppPath(task.initialPath || '');
  return path === '/website-builder' || path.startsWith('/website-builder/');
}
/** Preserve non-team consumers; active team agents can never select the parent document. */
export function executionPlacement(preferred: Placement, runningModes: Placement[], task?: TaskDestination): Placement {
  if (isolatedTeamTask(task)) return 'iframe';
  return preferred === 'inline' && !runningModes.includes('inline') ? 'inline' : 'iframe';
}
