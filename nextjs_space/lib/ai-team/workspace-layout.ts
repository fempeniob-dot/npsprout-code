import { AI_AGENTS, type AiAgent } from './agents';
export type AgentId = AiAgent['id'];
export type PanelVisibility = 'visible' | 'minimized' | 'closed';
export type WorkspacePanel = { id: AgentId; visibility: PanelVisibility; lastActivity: number };
/** Presentation only. Never contains task handles, messages, or cancellation callbacks. */
export type WorkspaceLayout = { panels: WorkspacePanel[]; focused: AgentId; maximized: AgentId | null; rowHeight: number; split: number };
export type WorkspaceAction =
  | { type: 'open' | 'focus' | 'minimize' | 'close' | 'maximize'; id: AgentId; at?: number }
  | { type: 'swap'; id: AgentId; target: AgentId }
  | { type: 'size'; rowHeight?: number; split?: number }
  | { type: 'restore'; state: WorkspaceLayout };
export const workspaceKey = (userId: string) => `np:agent-workspace:v1:${userId}`;
export function initialWorkspace(id: AgentId): WorkspaceLayout { return { panels: [{ id, visibility: 'visible', lastActivity: 0 }], focused: id, maximized: null, rowHeight: 420, split: 50 }; }
export function workspaceReducer(state: WorkspaceLayout, action: WorkspaceAction): WorkspaceLayout {
  if (action.type === 'restore') return action.state;
  if (action.type === 'size') return { ...state, rowHeight: Math.min(800, Math.max(360, action.rowHeight ?? state.rowHeight)), split: Math.min(65, Math.max(35, action.split ?? state.split)) };
  if (action.type === 'swap') {
    const from = state.panels.findIndex(p => p.id === action.id), to = state.panels.findIndex(p => p.id === action.target);
    if (from < 0 || to < 0 || from === to) return state;
    const panels = [...state.panels]; [panels[from], panels[to]] = [panels[to], panels[from]];
    return { ...state, panels, focused: action.id };
  }
  if (action.type === 'open') return { ...state, focused: action.id, maximized: null, panels: state.panels.some(p => p.id === action.id) ? state.panels.map(p => p.id === action.id ? { ...p, visibility: 'visible', lastActivity: action.at ?? p.lastActivity } : p) : [...state.panels, { id: action.id, visibility: 'visible', lastActivity: action.at ?? 0 }] };
  if (action.type === 'focus') return state.focused === action.id ? state : { ...state, focused: action.id };
  if (action.type === 'maximize') return { ...state, focused: action.id, maximized: state.maximized === action.id ? null : action.id };
  const panels = state.panels.map(p => p.id === action.id ? { ...p, visibility: action.type === 'close' ? 'closed' as const : 'minimized' as const } : p);
  return { ...state, panels, maximized: state.maximized === action.id ? null : state.maximized, focused: state.focused === action.id ? panels.find(p => p.visibility === 'visible')?.id ?? state.focused : state.focused };
}
export function restoreWorkspace(raw: string | null, initial: AgentId): WorkspaceLayout {
  const fallback = initialWorkspace(initial);
  try {
    const saved = JSON.parse(raw || 'null');
    if (!saved || !Array.isArray(saved.panels)) return fallback;
    const seen = new Set<string>();
    const panels: WorkspacePanel[] = saved.panels.filter((p: WorkspacePanel) => {
      if (!p || !AI_AGENTS.some(a => a.id === p.id) || seen.has(p.id) || !['visible', 'minimized', 'closed'].includes(p.visibility)) return false;
      seen.add(p.id); return true;
    }).map((p: WorkspacePanel) => ({ id: p.id, visibility: p.visibility, lastActivity: Number.isFinite(p.lastActivity) ? p.lastActivity : 0 }));
    const focused = panels.some(p => p.id === saved.focused) ? saved.focused : initial;
    return { panels, focused, maximized: panels.some(p => p.id === saved.maximized && p.visibility === 'visible') ? saved.maximized : null, rowHeight: Math.min(800, Math.max(360, Number(saved.rowHeight) || 420)), split: Math.min(65, Math.max(35, Number(saved.split) || 50)) };
  } catch { return fallback; }
}
export function workspaceGrid(count: number, width: number, height: number, _preferredHeight: number) {
  const maxColumns = Math.max(1, Math.floor((width + 12) / 352));
  const columns = Math.max(1, Math.min(count, maxColumns, count === 4 ? 2 : 3));
  const rows = Math.max(1, Math.ceil(count / columns));
  const available = Math.max(1, height);
  const fitted = (available - (rows - 1) * 12) / rows;
  // Fit all rows only when each remains useful. Otherwise scroll whole,
  // viewport-sized rows, never a persisted height that hides the composer.
  const rowHeight = rows > 1 && fitted >= 480 ? fitted : available;
  return { columns, rows, rowHeight };
}
export const HOLD_DURATION = 1200;
export const TAP_DURATION = 250;
export function avatarRelease(duration: number, moved: boolean, completed: boolean) {
  return moved || completed || duration >= TAP_DURATION ? 'suppress' : 'click';
}
