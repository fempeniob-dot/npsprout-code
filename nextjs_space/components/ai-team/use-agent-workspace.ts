'use client';
import { useCallback, useEffect, useReducer, useState } from 'react';
import { initialWorkspace, restoreWorkspace, workspaceKey, workspaceReducer, type AgentId } from '@/lib/ai-team/workspace-layout';
/** Workspace manager: owns visibility/layout only. Mounted chats and the root execution manager outlive it. */
export function useAgentWorkspace(userId: string, initial: AgentId) {
  const [layout, dispatch] = useReducer(workspaceReducer, initial, initialWorkspace);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let restored = initialWorkspace(initial);
    try { restored = restoreWorkspace(localStorage.getItem(workspaceKey(userId)), initial); } catch { /* optional storage */ }
    dispatch({ type: 'restore', state: workspaceReducer(restored, { type: 'open', id: initial }) });
    setReady(true);
    // Account changes remount TeamPanel; initial is only the entry point, not the persisted arrangement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  useEffect(() => { if (ready) try { localStorage.setItem(workspaceKey(userId), JSON.stringify(layout)); } catch { /* optional storage */ } }, [layout, userId, ready]);
  const open = useCallback((id: AgentId) => {
    dispatch({ type: 'open', id, at: Date.now() });
    requestAnimationFrame(() => { const panel = document.getElementById(`agent-panel-${id}`); panel?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); panel?.focus({ preventScroll: true }); });
  }, []);
  return { layout, dispatch, open, ready };
}
