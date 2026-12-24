import type { AgentId } from './workspace-layout';
export type MascotOrigin = 'dock' | 'panel';
export type MascotTarget = 'workspace' | 'dock' | null;
export const MASCOT_DROP_EVENT = 'np:mascot-drop';
export type MascotDrop = { id: AgentId; action: 'open' | 'return' };
export function mascotDropAction(origin: MascotOrigin, target: MascotTarget): MascotDrop['action'] | null {
  if (target === 'workspace') return 'open';
  if (origin === 'panel' && target === 'dock') return 'return';
  return null;
}
export function hasMascotMoved(dx: number, dy: number) { return Math.hypot(dx, dy) > 3; }
